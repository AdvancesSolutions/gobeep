#!/usr/bin/env node
/**
 * build_channels.js — Monta o channels.json a partir de playlists M3U públicas.
 *
 * Uso:
 *   node build_channels.js            # só Brasil
 *   node build_channels.js br news    # Brasil + Noticias
 *   node build_channels.js --test     # (padrao) testa a vida de cada stream
 *   node build_channels.js --no-test  # gera sem testar (rapido, mas inclui canais mortos)
 *   node build_channels.js --keep-dead
 *   node build_channels.js --revalidate  # audita channels.json existente e desliga os mortos
 *
 * O channels.json existente e preservado; os novos canais sao anexados,
 * sem duplicar por URL. Apenas streams que responderem sao adicionados
 * (a menos que --keep-dead).
 */

const fs = require('fs');
const http = require('http');
const https = require('https');
const path = require('path');

const CHANNELS_PATH = path.join(__dirname, 'channels.json');
const CACHE_DIR = path.join(__dirname, '.iptv-cache');

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
const BASE = 'https://iptv-org.github.io/iptv';
const SOURCES = {
  br: `${BASE}/countries/br.m3u`,
  news: `${BASE}/categories/news.m3u`,
  sports: `${BASE}/categories/sports.m3u`,
  movies: `${BASE}/categories/movies.m3u`,
  kids: `${BASE}/categories/kids.m3u`,
  music: `${BASE}/categories/music.m3u`,
  documentary: `${BASE}/categories/documentary.m3u`,
  entertainment: `${BASE}/categories/entertainment.m3u`,
};

const CONCURRENCY = 25;
const TIMEOUT_MS = 6000;
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

// group-title do iptv-org (ingles, pode ser "A;B") -> categoria em portugues
// (mesmos nomes ja usados no channels.json atual)
const CATEGORY_MAP = {
  general: 'Variedades',
  undefined: 'Variedades',
  shop: 'Variedades',
  entertainment: 'Entretenimento',
  movies: 'Filmes',
  series: 'Séries',
  religious: 'Religioso',
  news: 'Notícias',
  kids: 'Infantil',
  animation: 'Animação',
  education: 'Educativo',
  music: 'Música',
  documentary: 'Documentários',
  sports: 'Esportes',
  culture: 'Cultura',
  comedy: 'Comédia',
  outdoor: 'Natureza',
  classic: 'Clássicos',
  legislative: 'Político',
  cooking: 'Culinária',
  lifestyle: 'Lifestyle',
  travel: 'Travel',
  business: 'Business',
  family: 'Family',
  auto: 'Auto',
  public: 'Cultura',
  weather: 'Notícias',
  health: 'Educativo',
  science: 'Educativo',
  technology: 'Educativo',
  travel_and_adventure: 'Travel',
  adult: null, // descartado
};

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------
const argv = process.argv.slice(2);
const flags = new Set(argv.filter(a => a.startsWith('--')));
const selected = argv.filter(a => !a.startsWith('--'));
const wantTest = !flags.has('--no-test');
const keepDead = flags.has('--keep-dead');
const revalidate = flags.has('--revalidate');
const sources = selected.length ? selected : ['br'];

for (const s of sources) {
  if (!SOURCES[s] && !revalidate) {
    console.error(`Fonte desconhecida: "${s}". Disponiveis: ${Object.keys(SOURCES).join(', ')}`);
    process.exit(1);
  }
}

// ---------------------------------------------------------------------------
// M3U
// ---------------------------------------------------------------------------
function parseM3U(text) {
  const lines = text.split(/\r?\n/);
  const out = [];
  let pending = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF')) {
      // O nome vem DEPOIS do ultimo atributo. Cortar pela primeira virgula
      // quebra quando algum valor de atributo contem virgula (ex.: user-agent
      // com "KHTML, like Gecko").
      const lastQuote = line.lastIndexOf('"');
      const name = (lastQuote >= 0 ? line.slice(lastQuote + 1).replace(/^,/, '') : '').trim();
      const attr = {};
      for (const m of line.matchAll(/([a-zA-Z0-9_-]+)="([^"]*)"/g)) attr[m[1]] = m[2];
      pending = {
        name: name || attr['tvg-name'] || 'Sem nome',
        logo: attr['tvg-logo'] || '',
        groups: (attr['group-title'] || '').split(';').map(g => g.trim()).filter(Boolean),
      };
    } else if (!line.startsWith('#') && pending) {
      out.push({ ...pending, url: line });
      pending = null;
    }
  }
  return out;
}

function mapCategory(groups) {
  for (const g of groups) {
    const key = g.toLowerCase().replace(/\s+/g, '_');
    if (key in CATEGORY_MAP) {
      const c = CATEGORY_MAP[key];
      if (c) return c;
      return null; // explicitamente descartado (ex.: adult)
    }
  }
  // fallback: primeiro grupo conhecido, senao Variedades
  for (const g of groups) {
    const key = g.toLowerCase().replace(/\s+/g, '_');
    if (CATEGORY_MAP[key]) return CATEGORY_MAP[key];
  }
  return 'Variedades';
}

// ---------------------------------------------------------------------------
// Download com cache
// ---------------------------------------------------------------------------
function fetchText(url) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https:') ? https : http;
    const req = client.get(url, { headers: { 'User-Agent': USER_AGENT }, timeout: 30000 }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return resolve(fetchText(new URL(res.headers.location, url).href));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode} em ${url}`));
      }
      let body = '';
      res.setEncoding('utf8');
      res.on('data', c => (body += c));
      res.on('end', () => resolve(body));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

async function loadSource(key) {
  const url = SOURCES[key];
  const cacheFile = path.join(CACHE_DIR, `${key}.m3u`);
  try {
    const text = await fetchText(url);
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    fs.writeFileSync(cacheFile, text);
    console.log(`  baixado ${key}: ${text.split('\n').filter(l => l.startsWith('#EXTINF')).length} canais`);
    return text;
  } catch (e) {
    if (fs.existsSync(cacheFile)) {
      console.warn(`  AVISO: falha ao baixar ${key} (${e.message}); usando cache`);
      return fs.readFileSync(cacheFile, 'utf8');
    }
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Teste de vida do stream
// ---------------------------------------------------------------------------
// Um stream so e considerado vivo se devolver HTTP 200 E um corpo que realmente
// seja playlist (#EXTM3U / #EXT-X-). Aceitar 403/405 "porque o servidor
// respondeu" deixava canais mortos entrando no channels.json e quebrando o
// player com manifestParsingError.
function probe(url, depth = 0) {
  return new Promise(resolve => {
    let settled = false;
    const done = ok => {
      if (!settled) {
        settled = true;
        resolve(ok);
      }
    };
    try {
      const u = new URL(url);
      const client = u.protocol === 'https:' ? https : http;
      const req = client.get(
        url,
        {
          headers: {
            'User-Agent': USER_AGENT,
            'Accept': '*/*',
            'Referer': u.origin + '/',
          },
          timeout: TIMEOUT_MS,
        },
        res => {
          if ((res.statusCode || 0) >= 300 && (res.statusCode || 0) < 400 && res.headers.location) {
            res.resume();
            res.destroy();
            // Redirect: segue ate 3 vezes; muitos CDNs fazem isso legitimamente.
            if (depth < 3) {
              try {
                return resolve(probe(new URL(res.headers.location, url).href, depth + 1));
              } catch { /* cai no done(false) abaixo */ }
            }
            return done(false);
          }
          if (res.statusCode !== 200) {
            res.resume();
            return done(false);
          }

          // Le o inicio do corpo para conferir que e playlist de verdade.
          let head = '';
          res.setEncoding('utf8');
          res.on('data', chunk => {
            head += chunk;
            if (head.length >= 256) {
              res.destroy();
              done(/^[\s\uFEFF]*#(EXTM3U|EXT-X-)/.test(head));
            }
          });
          res.on('end', () => done(/^[\s\uFEFF]*#(EXTM3U|EXT-X-)/.test(head)));
          res.on('error', () => done(false));
        }
      );
      req.on('timeout', () => {
        req.destroy();
        done(false);
      });
      req.on('error', () => done(false));
    } catch {
      done(false);
    }
  });
}

async function probeAll(items, label) {
  const results = new Array(items.length);
  let idx = 0;
  let alive = 0;
  const workers = Array.from({ length: CONCURRENCY }, async () => {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await probe(items[i].url);
      if (results[i]) alive++;
      if ((i + 1) % 100 === 0) {
        console.log(`  ${label}: ${i + 1}/${items.length} testados, ${alive} vivos`);
      }
    }
  });
  await Promise.all(workers);
  return results;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
(async () => {
  // --- Modo revalidacao: audita o channels.json existente e desliga os mortos.
  // Nada e apagado; mortos viram enabled:false (filtrados do /channels).
  if (revalidate) {
    const existing = JSON.parse(fs.readFileSync(CHANNELS_PATH, 'utf8') || '[]');
    console.log(`Revalidando ${existing.length} canais (concorrencia=${CONCURRENCY}, timeout=${TIMEOUT_MS}ms)...`);

    const ok = await probeAll(existing, 'revalidar');

    let revived = 0, newlyDead = 0, stillDead = 0;
    const updated = existing.map((c, i) => {
      if (ok[i]) {
        if (c.enabled === false) revived++;
        return { ...c, enabled: true, active: true };
      }
      if (c.enabled === false) stillDead++;
      else newlyDead++;
      return { ...c, enabled: false, active: false };
    });

    fs.copyFileSync(CHANNELS_PATH, `${CHANNELS_PATH}.bak`);
    fs.writeFileSync(CHANNELS_PATH, JSON.stringify(updated, null, 2));

    const alive = updated.filter(c => c.enabled !== false).length;
    console.log(`\nVivos: ${alive} | Desligados agora: ${newlyDead} | Ja desligados: ${stillDead} | Reanimados: ${revived}`);
    process.exit(0);
  }

  console.log(`Fontes: ${sources.join(', ')} | testar=${wantTest} | manter-mortos=${keepDead}`);

  // 1. baixa e parseia
  const seen = new Set();
  const collected = [];
  let geoBlocked = 0;
  for (const key of sources) {
    const text = await loadSource(key);
    for (const ch of parseM3U(text)) {
      if (seen.has(ch.url)) continue;
      // Canais marcados como geo-bloqueados nao abrem fora da regiao de origem.
      if (/\[geo-?blocked\]/i.test(ch.name)) {
        geoBlocked++;
        continue;
      }
      const category = mapCategory(ch.groups);
      if (!category) continue; // descartado (ex.: adulto)
      seen.add(ch.url);
      collected.push({ ...ch, category });
    }
  }
  console.log(`\nTotal unico apos mapeamento: ${collected.length} (descartados ${geoBlocked} geo-bloqueados)`);

  // 2. carrega existente (preserva), removendo entradas corrompidas
  let existing = [];
  if (fs.existsSync(CHANNELS_PATH)) {
    existing = JSON.parse(fs.readFileSync(CHANNELS_PATH, 'utf8') || '[]');
  }
  const corrupted = existing.filter(c => /like Gecko|group-title=/.test(c.name || ''));
  if (corrupted.length) {
    console.log(`Removendo ${corrupted.length} entrada(s) corrompida(s) do channels.json`);
    existing = existing.filter(c => !/like Gecko|group-title=/.test(c.name || ''));
  }
  const existingUrls = new Set(existing.map(c => c.url));
  const fresh = collected.filter(c => !existingUrls.has(c.url));
  console.log(`Ja existentes preservados: ${existing.length} | Novos candidatos: ${fresh.length}`);

  // 3. testa vida
  let accepted = fresh;
  if (wantTest && fresh.length) {
    console.log(`\nTestando ${fresh.length} streams (concorrencia=${CONCURRENCY}, timeout=${TIMEOUT_MS}ms)...`);
    const ok = await probeAll(fresh, 'teste');
    accepted = fresh.filter((_, i) => ok[i]);
    console.log(`Vivos: ${accepted.length} | Mortos descartados: ${fresh.length - accepted.length}`);
  }

  // 4. monta ids sequenciais
  let nextId = existing.reduce((m, c) => Math.max(m, Number(c.id) || 0), 0) + 1;
  const added = accepted.map(c => ({
    name: c.name,
    logo: c.logo,
    url: c.url,
    group: c.category,
    category: c.category,
    active: true,
    enabled: true,
    id: String(nextId++),
  }));

  const merged = [...existing, ...added];

  // 5. grava com backup
  if (fs.existsSync(CHANNELS_PATH)) {
    fs.copyFileSync(CHANNELS_PATH, `${CHANNELS_PATH}.bak`);
  }
  fs.writeFileSync(CHANNELS_PATH, JSON.stringify(merged, null, 2));

  // 6. resumo por categoria
  const byCat = {};
  for (const c of merged) byCat[c.category] = (byCat[c.category] || 0) + 1;
  console.log(`\nchannels.json: ${merged.length} canais (${added.length} adicionados)`);
  console.log('Por categoria:');
  Object.entries(byCat)
    .sort((a, b) => b[1] - a[1])
    .forEach(([k, v]) => console.log(`  ${String(v).padStart(4)}  ${k}`));
  console.log(`\nBackup salvo em channels.json.bak`);

  // Sondagens podem deixar sockets abertos; encerra explicitamente.
  process.exit(0);
})().catch(e => {
  console.error('ERRO:', e.message);
  process.exit(1);
});