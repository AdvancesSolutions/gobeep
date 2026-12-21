/* BeepApp — Backend central (HTTP + Socket.io) na porta 3002.
 *
 * Este arquivo é a implementação do contrato de eventos documentado em
 * ../Servidor/README.md. Ele fecha o ciclo de comunicação entre:
 *   - AppMobile (Expo)  → pareamento PIN, controle remoto, chat, enquetes,
 *     favoritos, Beepix, FX coletivo, anúncios, Shop-the-Look, estações.
 *   - AppWeb/AppTV (Tizen, webOS, Android TV, navegador) → TV client.
 *   - Dashboards (broadcaster/advertiser) → alertas, enquetes, promoções.
 *
 * Modelo de salas: cada TV tem um PIN estável de 6 dígitos; a sala
 * "tv:<pin>" abriga a TV e todos os celulares pareados com ela. Todo
 * evento com campo { pin } é roteado apenas para essa sala (isolamento
 * multi-TV). Eventos sem pin (dashboards) são globais.
 */

const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json({ limit: '8mb' }));
require('./adminAuth')(app);
require('./ads')(app); // publicidade ao vivo: /admin/ads (protegido pelo login) e /api/ads/active
require('./waitlist')(app); // lista de espera do lançamento: POST /api/waitlist (público) e /admin/waitlist (protegido)
require('./accounts')(app); // cadastro de usuarios (app e site) // login do Painel Gerencial: protege /admin/* e /api/audience/*

const PORT = process.env.PORT || 3002;

/* ========================================================================== *
 * 1. Estado volátil e persistido
 * ========================================================================== */

const PIN_RE = /^\d{6}$/;
/** TV é considerada offline sem heartbeat por este tempo (ping a cada 15s). */
const TV_OFFLINE_MS = 45000;
/** Frequência da varredura de TVs ociosas. */
const SWEEP_MS = 10000;

// Permite isolar o estado em testes (DATA_FILE=/tmp/x.json node server.js).
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data.json');

/** Persistência por PIN: beepix, favoritos e estatísticas. */
let db = { version: 1, pins: {} };
try {
  if (fs.existsSync(DATA_FILE)) {
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (raw && typeof raw === 'object') {
      db = { version: 1, pins: raw.pins || raw || {} };
    }
  }
} catch (e) {
  console.warn('[state] data.json ilegível, iniciando vazio:', e.message);
}

let saveTimer = null;
function persistNow() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
  } catch (e) {
    console.warn('[state] falha ao gravar data.json:', e.message);
  }
}
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persistNow, 300);
}
process.on('SIGINT', () => { persistNow(); process.exit(0); });
process.on('SIGTERM', () => { persistNow(); process.exit(0); });

/** Estado persistido de um PIN (lazy, com defaults). */
function pinState(pin) {
  if (!db.pins[pin]) {
    db.pins[pin] = {
      beepix: 0,
      favorites: [],
      watched: [],
      stats: { reactionCount: 0, channelsWatched: 0, watchMs: 0 },
    };
  }
  const s = db.pins[pin];
  if (typeof s.beepix !== 'number') s.beepix = Number(s.beepix) || 0;
  if (!Array.isArray(s.favorites)) s.favorites = [];
  if (!Array.isArray(s.watched)) s.watched = [];
  if (!s.stats || typeof s.stats !== 'object') s.stats = {};
  s.stats.reactionCount = Number(s.stats.reactionCount) || 0;
  s.stats.channelsWatched = Number(s.stats.channelsWatched) || s.watched.length;
  s.stats.watchMs = Number(s.stats.watchMs) || 0;
  return s;
}

/** Estado volátil por sala (não persistido). */
const rooms = new Map(); // pin -> { poll, reactions, history, nowWatching, channels, fx, lastKey, lastWatchAt }
function roomState(pin) {
  if (!rooms.has(pin)) {
    rooms.set(pin, {
      poll: null,
      reactions: [],
      history: [],
      nowWatching: null,
      channels: null,
      fx: { current: 0, goal: 200, activeFx: null, timer: null },
      lastKey: null,
      lastWatchAt: null,
    });
  }
  return rooms.get(pin);
}

/** Registro de TVs: pin -> { socketId, online, lastSeen, awaiting } */
const tvs = new Map();

/** Anúncios ativos em memória (tv_ad_start/tv_ad_end). */
let activeAds = [];

/** Enquetes globais do home tab (poll_vote). */
const globalPolls = new Map();

/** Registro opcional de chave de usuário (transfer_beepix) + pendências. */
const userKeys = new Map(); // key -> socket.id
const pendingTransfers = new Map(); // key -> [transfer]

const roomOf = (pin) => `tv:${pin}`;

function isTvOnline(pin) {
  const e = tvs.get(pin);
  if (!e || !e.online) return false;
  return Date.now() - e.lastSeen <= TV_OFFLINE_MS;
}

/** Resolve o PIN alvo: payload {pin|room} primeiro, depois o vínculo do socket. */
function resolvePin(socket, data) {
  if (data && typeof data === 'object') {
    const asked = (typeof data.pin === 'string' && data.pin) ? data.pin
      : (typeof data.room === 'string' && data.room) ? data.room : null;
    if (asked) {
      // PIN antigo/sem TV online (ex.: pareamento de teste): cai para a TV pareada que está ativa.
      if (tvs.has(asked)) return asked;
      const pins = socket.data.pins ? [...socket.data.pins].reverse() : [];
      const live = (socket.data.pin ? [socket.data.pin] : []).concat(pins).find((p) => tvs.has(p));
      return live || asked;
    }
  }
  if (socket.data.pin) return socket.data.pin;
  const pins = socket.data.pins;
  if (pins && pins.size) return [...pins][pins.size - 1];
  return null;
}

function randomPin() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/** Sockets de TV conectados que ainda não têm PIN atribuído (modo legado). */
function unclaimedTvSockets() {
  const out = [];
  for (const [, s] of io.of('/').sockets) {
    if (s.data.role === 'tv' && !s.data.pin) out.push(s);
  }
  return out;
}

/* ========================================================================== *
 * 2. HTTP (saúde, canais, proxy, saldo, QR)
 * ========================================================================== */

app.get('/', (req, res) => {
  res.status(200).json({
    status: 'online',
    service: 'beepapp-backend',
    timestamp: new Date().toISOString(),
  });
});

app.get('/health', (req, res) => {
  let tv = 0;
  let mobile = 0;
  for (const [, s] of io.of('/').sockets) {
    if (s.data.role === 'tv') tv++;
    else if (s.data.role === 'mobile') mobile++;
  }
  res.status(200).json({ status: 'OK', ok: true, uptime: process.uptime(), tv, mobile });
});

// Endpoint de canais - serve canais reais do channels.json
const channelsPath = fs.existsSync(path.join(__dirname, 'channels.json'))
  ? path.join(__dirname, 'channels.json')
  : fs.existsSync(path.join(__dirname, '..', 'Servidor', 'channels.json'))
    ? path.join(__dirname, '..', 'Servidor', 'channels.json')
    : path.join(__dirname, '..', 'channels.json');

app.get('/channels', (req, res) => {
  try {
    const raw = fs.readFileSync(channelsPath, 'utf8');
    const channels = JSON.parse(raw || '[]');
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const mapped = channels
      .filter((c) => c.active !== false && c.enabled !== false)
      .map((c) => {
        if (c.url && c.url.startsWith('http://')) {
          return { ...c, url: `${baseUrl}/api/stream-proxy?url=${encodeURIComponent(c.url)}` };
        }
        return c;
      });
    res.json(mapped);
  } catch (e) {
    res.json([]);
  }
});

// Diagnóstico remoto do player HLS na TV (chamado pelo watchdog do TVPlayer)
// Aceita GET (query params) e POST (JSON) — GET evita CORS preflight em Tizen
app.get('/api/tv-diag', (req, res) => {
  console.log('[tv-diag]', req.query.evt, req.query.data || '');
  res.json({ ok: true });
});
app.post('/api/tv-diag', (req, res) => {
  console.log('[tv-diag]', JSON.stringify(req.body));
  res.json({ ok: true });
});

// Eventos de reprodução de TV (anônimos). Só chegam se o usuário aceitou no app.
const PLAYBACK_LOG = path.join(__dirname, 'playback_events.jsonl');
app.post('/api/events/playback', (req, res) => {
  const b = req.body || {};
  if (b.kind !== 'tv' || typeof b.channel !== 'string' || !b.channel) {
    return res.status(400).json({ ok: false });
  }
  const line = JSON.stringify({
    kind: 'tv',
    channel: b.channel.slice(0, 120),
    category: String(b.category || '').slice(0, 60),
    ts: Number(b.ts) || Date.now(),
    at: new Date().toISOString(),
  }) + '\n';
  fs.appendFile(PLAYBACK_LOG, line, (err) => {
    if (err) console.warn('[events] falha ao gravar playback:', err.message);
  });
  res.json({ ok: true });
});

// Reconhecimento de áudio (AudD). A chave fica em AUDD_API_TOKEN no servidor.
app.post('/api/recognize-audio', express.raw({ type: 'audio/*', limit: '10mb' }), async (req, res) => {
  const token = process.env.AUDD_API_TOKEN;
  if (!token) return res.status(503).json({ status: 'error', error: 'AUDD_API_TOKEN não configurado no servidor' });
  if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ status: 'error', error: 'áudio vazio' });
  try {
    const form = new FormData();
    form.append('api_token', token);
    form.append('file', new Blob([req.body], { type: req.headers['content-type'] || 'audio/m4a' }), 'sample.m4a');
    const r = await fetch('https://api.audd.io/', { method: 'POST', body: form });
    res.status(r.status).json(await r.json());
  } catch (e) {
    console.warn('[audd] falha:', e.message);
    res.status(502).json({ status: 'error', error: 'falha ao consultar o AudD' });
  }
});

// Reconhecimento de logo de emissora (Beep Cam). Ver logo_match.js.
const { identifyLogo } = require('./logo_match');
app.post('/api/recognize-logo', async (req, res) => {
  try {
    const raw = String((req.body && req.body.imageBase64) || '');
    const b64 = raw.includes(',') ? raw.split(',')[1] : raw;
    if (!b64) return res.status(400).json({ success: false, error: 'imagem ausente' });
    const match = await identifyLogo(b64);
    if (!match) return res.json({ success: false });
    res.json({
      success: true,
      channelId: match.id,
      channelName: match.name,
      logoUrl: match.logoUrl,
      confidence: match.confidence,
    });
  } catch (e) {
    console.warn('[logo] erro:', e.message);
    res.status(500).json({ success: false, error: 'falha no reconhecimento' });
  }
});

// Proxy de stream HLS para contornar CORS (usado pelo TVPlayer)
app.get('/api/stream-proxy', async (req, res) => {
  const targetUrl = req.query.url;
  if (!targetUrl) {
    return res.status(400).json({ error: 'Missing url parameter' });
  }
  const t0 = Date.now();
  const short = targetUrl.substring(targetUrl.lastIndexOf('/') + 1, 80);
  console.log(`[proxy] ${new Date().toISOString()} ${req.ip} -> ${short}`);

  try {
    const response = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (SMART-TV; Linux; Tizen 6.0) AppleWebKit/537.36',
        Accept: '*/*',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
      },
      signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) {
      console.log(`[proxy] UPSTREAM ${response.status} em ${Date.now() - t0}ms para ${short}`);
      return res.status(response.status).json({ error: 'Upstream error', status: response.status });
    }

    const contentType = response.headers.get('content-type') || '';
    const isPlaylist = contentType.includes('mpegurl') || contentType.includes('m3u8')
      || targetUrl.includes('.m3u8');

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range');

    // PLAYLISTS (m3u8): precisa reescrever URLs relativas. Sem isso o hls.js
    // resolve as URLs relativas do playlist contra a URL do PROXY (que tem
    // caminho /api/stream-proxy) e acaba pedindo /api/tracks-... → 404.
    // Por isso os canais não abriam na TV (Tizen roda tudo via proxy).
    if (isPlaylist && response.body) {
      const text = await response.text();
      const rewritten = rewritePlaylistUrls(text, targetUrl, `${req.protocol}://${req.get('host')}`);
      const buf = Buffer.from(rewritten, 'utf8');
      const firstLine = rewritten.split('\n')[0].substring(0, 40);
      console.log(`[proxy] PLAYLIST ${buf.length}B em ${Date.now() - t0}ms | "${firstLine}" | UA=${req.headers['user-agent'] ? req.headers['user-agent'].substring(0, 50) : 'none'}`);
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
      res.setHeader('Content-Length', buf.length);
      return res.end(buf);
    }

    const cacheControl = response.headers.get('cache-control');
    if (cacheControl) res.setHeader('Cache-Control', cacheControl);
    if (contentType) res.setHeader('Content-Type', contentType);

    // Passa o Content-Length do upstream quando disponível (importante para
    // hls.js calcular o progresso e não entrar em loop de retry).
    const contentLength = response.headers.get('content-length');
    if (contentLength) res.setHeader('Content-Length', contentLength);

    console.log(`[proxy] MEDIA ${contentLength || '?'}B ${contentType.substring(0, 30)} em ${Date.now() - t0}ms`);

    const nodeStream = require('stream');
    const webStream = response.body;
    if (!webStream) {
      return res.status(500).json({ error: 'No response body' });
    }
    nodeStream.Readable.fromWeb(webStream).pipe(res);
  } catch (error) {
    console.error(`[proxy] ERRO em ${Date.now() - t0}ms:`, error.message);
    if (!res.headersSent) {
      res.status(502).json({ error: 'Proxy error', message: error.message });
    }
  }
});

/**
 * Reescreve URLs de um playlist HLS para passar inteiramente pelo proxy.
 * - URLs absolutas (http/https) viram /api/stream-proxy?url=<absoluta>.
 * - URLs relativas são resolvidas contra a URL original do playlist e
 *   também passam pelo proxy.
 * - URLs de extensão (?key=value, key=URI="...") também são cobertas.
 */
function rewritePlaylistUrls(text, playlistUrl, proxyBase) {
  const proxied = (absoluteUrl) =>
    `${proxyBase}/api/stream-proxy?url=${encodeURIComponent(absoluteUrl)}`;
  const resolve = (u) => new URL(u, playlistUrl).href;

  return text.split('\n').map((line) => {
    const trimmed = line.trim();
    if (!trimmed) return line;
    // Comentários/diretivas: só reescreve as partes URI="..." (EXT-X-KEY, EXT-X-MAP...).
    if (trimmed.startsWith('#')) {
      return line.replace(/URI="([^"]+)"/g, (m, uri) => {
        try { return `URI="${proxied(resolve(uri))}"`; } catch { return m; }
      });
    }
    // Linha de URL de segmento/playlist filho.
    try { return proxied(resolve(trimmed)); } catch { return line; }
  }).join('\n');
}

/* ---- Saldo Beepix (mesmo contrato do Servidor de referência) ---- */
// Rota publica: nunca revela o PIN de uma TV (o app web so usa o campo "saldo").
app.get('/saldo', (req, res) => res.json({ pin: null, saldo: 0 }));

// Ler ou mudar o saldo de um PIN por HTTP exige o login do painel gerencial.
const { requireAdmin } = require('./adminAuth');

app.get('/saldo/:pin', requireAdmin, (req, res) => {
  const { pin } = req.params;
  if (!PIN_RE.test(pin)) return res.status(400).json({ error: 'PIN inválido (6 dígitos)' });
  res.json({ pin, saldo: db.pins[pin] ? db.pins[pin].beepix : 0 });
});

app.post('/saldo/:pin/add', requireAdmin, (req, res) => {
  const { pin } = req.params;
  if (!PIN_RE.test(pin)) return res.status(400).json({ error: 'PIN inválido (6 dígitos)' });
  const amount = req.body && req.body.amount;
  if (!Number.isInteger(amount)) return res.status(400).json({ error: 'amount inteiro obrigatório' });
  const s = pinState(pin);
  s.beepix = Math.max(0, s.beepix + amount);
  persist();
  io.to(roomOf(pin)).emit('beepix_sync', { beepix: s.beepix });
  res.json({ pin, saldo: s.beepix });
});

/* ---- QR local da TV (pareamento sem depender de API externa) ---- */
app.get('/qr.png', async (req, res) => {
  try {
    const data = String(req.query.data || '');
    if (!data) return res.status(400).json({ error: 'Parâmetro data obrigatório' });
    const QRCode = require('qrcode');
    const svg = await QRCode.toString(data, { type: 'svg', margin: 1, width: 240 });
    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'no-store');
    res.send(svg);
  } catch (e) {
    res.status(500).json({ error: 'Falha ao gerar QR', message: e.message });
  }
});

/* ---- Banners da TV (mesmo contrato do AppAdmin e do Servidor de referência) ---- */
const BANNERS_FILE = process.env.BANNERS_FILE || path.join(__dirname, 'banners.json');
const BANNERS_FALLBACK = path.join(__dirname, '..', 'Servidor', 'banners.json');

function readBanners() {
  try {
    const file = fs.existsSync(BANNERS_FILE) ? BANNERS_FILE
      : (fs.existsSync(BANNERS_FALLBACK) ? BANNERS_FALLBACK : null);
    if (!file) return [];
    const raw = JSON.parse(fs.readFileSync(file, 'utf8') || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch (e) {
    console.warn('[banners] arquivo ilegível:', e.message);
    return [];
  }
}

function writeBanners(list) {
  try {
    fs.writeFileSync(BANNERS_FILE, JSON.stringify(list, null, 2));
  } catch (e) {
    console.warn('[banners] falha ao gravar:', e.message);
  }
}

/** Janela de exibição: startDate/endDate (YYYY-MM-DD) são opcionais. */
function bannerInWindow(b) {
  const today = new Date().toISOString().slice(0, 10);
  if (b.startDate && today < b.startDate) return false;
  if (b.endDate && today > b.endDate) return false;
  return true;
}

const activeBanners = () => readBanners()
  .filter((b) => b && b.active !== false && b.imageUrl && bannerInWindow(b));

/** Rota PÚBLICA usada pela TV (TVHome.fetchActiveBanners). */
app.get('/banners/active', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(activeBanners());
});

/** Painel AppAdmin: lista completa. */
app.get('/admin/banners', (req, res) => {
  res.json(readBanners());
});

/** Cria ou atualiza (payload com id) e publica na TV via banners_updated. */
app.post('/admin/banners', (req, res) => {
  const body = req.body || {};
  if (!body.name || !body.imageUrl) {
    return res.status(400).json({ error: 'name e imageUrl são obrigatórios' });
  }
  const list = readBanners();
  const id = body.id || `bn_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const record = {
    id,
    name: String(body.name),
    imageUrl: String(body.imageUrl),
    linkUrl: body.linkUrl ? String(body.linkUrl) : '',
    slot: body.slot || 'below_hero',
    startDate: body.startDate || '',
    endDate: body.endDate || '',
    active: body.active !== false,
    createdAt: body.createdAt || Date.now(),
  };
  const idx = list.findIndex((b) => String(b.id) === String(id));
  if (idx >= 0) list[idx] = { ...list[idx], ...record, createdAt: list[idx].createdAt };
  else list.push(record);
  writeBanners(list);
  io.emit('banners_updated', list); // TV filtra ativos; Admin guarda a lista completa
  res.status(idx >= 0 ? 200 : 201).json(record);
});

/** Alterna ativo/inativo. */
app.patch('/admin/banners/:id/toggle', (req, res) => {
  const list = readBanners();
  const b = list.find((x) => String(x.id) === String(req.params.id));
  if (!b) return res.status(404).json({ error: 'Banner não encontrado' });
  b.active = b.active === false;
  writeBanners(list);
  io.emit('banners_updated', list);
  res.json(b);
});

/** Remove. */
app.delete('/admin/banners/:id', (req, res) => {
  const list = readBanners();
  const next = list.filter((x) => String(x.id) !== String(req.params.id));
  if (next.length === list.length) return res.status(404).json({ error: 'Banner não encontrado' });
  writeBanners(next);
  io.emit('banners_updated', next);
  res.json({ ok: true, id: req.params.id });
});

/* ---- Painel AppAdmin: config, logs, comandos remotos, canais, usuários ---- */

const CONFIG_FILE = process.env.CONFIG_FILE || path.join(__dirname, 'admin_config.json');
const DEFAULT_ADMIN_CONFIG = {
  debugLogEnabled: false,
  tvVisibility: { chat: true, qrCode: true, ads: true, polls: true, watermark: true, theme: 'dark' },
  secretFeatures: { matrixMode: false, turboLatency: false },
};

let adminConfig = { ...DEFAULT_ADMIN_CONFIG };
try {
  if (fs.existsSync(CONFIG_FILE)) {
    const raw = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    if (raw && typeof raw === 'object') adminConfig = { ...DEFAULT_ADMIN_CONFIG, ...raw };
  }
} catch (e) {
  console.warn('[admin] config ilegível, usando padrão:', e.message);
}

app.get('/admin/config', (req, res) => res.json(adminConfig));

app.post('/admin/config', (req, res) => {
  const body = req.body || {};
  adminConfig = {
    ...adminConfig,
    ...body,
    tvVisibility: { ...adminConfig.tvVisibility, ...(body.tvVisibility || {}) },
    secretFeatures: { ...adminConfig.secretFeatures, ...(body.secretFeatures || {}) },
  };
  try { fs.writeFileSync(CONFIG_FILE, JSON.stringify(adminConfig, null, 2)); } catch (e) { console.warn('[admin] config não persistida:', e.message); }
  io.emit('tv_config_update', adminConfig);
  res.json(adminConfig);
});

/** Log em memória (relatórios de erro vindos da TV via tv_error_reported). */
let adminLogs = [];
const pushLog = (entry) => {
  adminLogs.unshift({ ts: Date.now(), ...entry });
  if (adminLogs.length > 200) adminLogs.length = 200;
};

app.get('/admin/logs', (req, res) => res.json(adminLogs));

app.delete('/admin/logs', (req, res) => {
  adminLogs = [];
  io.emit('logs_cleared');
  res.json({ ok: true });
});

/**
 * Comandos remotos do painel → TV (evento tv_remote_command).
 * ações usadas pelo AppAdmin: toast_message, reload_tv, force_channel,
 * reaction_storm, add_beepix_pin.
 */
app.post('/admin/command', (req, res) => {
  const { action, payload, pin } = req.body || {};
  if (!action) return res.status(400).json({ error: 'action obrigatória' });
  const cmd = { action, payload: payload || {} };

  if (action === 'add_beepix_pin') {
    const target = String(payload.pin || '').trim();
    const amount = Number(payload.amount) || 0;
    if (!PIN_RE.test(target)) return res.status(400).json({ error: 'PIN inválido (6 dígitos)' });
    const s = pinState(target);
    s.beepix = Math.max(0, s.beepix + amount);
    persist();
    io.to(roomOf(target)).emit('beepix_sync', { beepix: s.beepix, pin: target });
    return res.json({ ok: true, action, pin: target, saldo: s.beepix });
  }

  if (pin && PIN_RE.test(String(pin))) io.to(roomOf(String(pin))).emit('tv_remote_command', cmd);
  else io.emit('tv_remote_command', cmd); // sem PIN: todas as TVs
  res.json({ ok: true, action });
});

app.get('/admin/users', (req, res) => res.json([]));
app.get('/admin/layouts', (req, res) => res.json([]));

/* Canais (leitura/gravação em channels.json, mesmo contrato do Servidor) */
const adminChannelsFile = channelsPath;
const readChannelList = () => {
  try { const raw = JSON.parse(fs.readFileSync(adminChannelsFile, 'utf8') || '[]'); return Array.isArray(raw) ? raw : []; }
  catch { return []; }
};
const writeChannelList = (list) => fs.writeFileSync(adminChannelsFile, JSON.stringify(list, null, 2));

app.get('/admin/channels', (req, res) => res.json(readChannelList()));

app.post('/admin/channels', (req, res) => {
  try {
    const list = readChannelList();
    const record = { id: Date.now(), enabled: true, active: true, ...(req.body || {}) };
    list.push(record);
    writeChannelList(list);
    io.emit('channels_updated');
    res.status(201).json(record);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/admin/channels/toggle', (req, res) => {
  try {
    const { id, enabled } = req.body || {};
    const list = readChannelList().map((c) => String(c.id) === String(id)
      ? { ...c, enabled: !!enabled, active: !!enabled } : c);
    writeChannelList(list);
    io.emit('channels_updated');
    res.json({ ok: true, id, enabled: !!enabled });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/admin/channels/set-all', (req, res) => {
  try {
    const { enabled, group, ids } = req.body || {};
    const list = readChannelList();
    let count = 0;
    const next = list.map((c) => {
      const hit = (Array.isArray(ids) && ids.length)
        ? ids.map(String).includes(String(c.id))
        : (!group || group === 'Todos') ? true : (c.group === group || c.category === group);
      if (!hit) return c;
      count++;
      return { ...c, enabled: !!enabled, active: !!enabled };
    });
    writeChannelList(next);
    io.emit('channels_updated');
    res.json({ ok: true, count });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/** Testa streams em lotes (usado pelo botão "selecionar só funcionais"). */
app.post('/admin/channels/test-streams', async (req, res) => {
  try {
    const { ids, autoFilter } = req.body || {};
    const list = readChannelList();
    const targets = (Array.isArray(ids) && ids.length)
      ? list.filter((c) => ids.map(String).includes(String(c.id)))
      : list;

    const check = async (url) => {
      if (!url || !String(url).startsWith('http')) return false;
      // URLs http:// passam pelo proxy do próprio servidor (evita mixed content).
      const probe = String(url).startsWith('http://')
        ? `${req.protocol}://${req.get('host')}/api/stream-proxy?url=${encodeURIComponent(url)}`
        : url;
      try {
        const r = await fetch(probe, {
          method: 'GET',
          headers: { 'User-Agent': 'Mozilla/5.0 (SmartHub; SMART-TV; Linux/SmartTV)' },
          signal: AbortSignal.timeout(3500),
        });
        const ok = r.status >= 200 && r.status < 400;
        if (r.body && typeof r.body.cancel === 'function') r.body.cancel().catch(() => {});
        return ok;
      } catch { return false; }
    };

    const results = {};
    const BATCH = 25;
    for (let i = 0; i < targets.length; i += BATCH) {
      const chunk = targets.slice(i, i + BATCH);
      const out = await Promise.all(chunk.map((c) => check(c.url)));
      chunk.forEach((c, idx) => { results[String(c.id)] = out[idx]; });
    }

    if (autoFilter) {
      writeChannelList(list.map((c) => results[String(c.id)] === false
        ? { ...c, enabled: false, active: false } : c));
      io.emit('channels_updated');
    }
    res.json({ ok: true, results });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* ========================================================================== *
 * 3. Pareamento
 * ========================================================================== */

/** Transição: TV online. Envia tv_status para a sala (restaura "pareado"). */
function notifyTvOnline(pin) {
  io.to(roomOf(pin)).emit('tv_status', { online: true, pin });
}

/** Transição: TV offline. Avisa pareados (pair_lost + tv_status offline). */
function notifyTvOffline(pin, reason) {
  const e = tvs.get(pin);
  if (e) e.online = false;
  io.to(roomOf(pin)).emit('pair_lost', { pin, reason: reason || 'tv_offline' });
  io.to(roomOf(pin)).emit('tv_status', { online: false, pin });
}

/**
 * Registra/atualiza a identidade de uma TV no servidor.
 * Retorna false se o PIN estiver em uso por outra TV conectada.
 */
function registerTv(socket, pin, opts = {}) {
  if (!PIN_RE.test(pin)) return false;

  const prev = socket.data.pin;
  if (prev && prev !== pin) {
    socket.leave(roomOf(prev));
    const old = tvs.get(prev);
    if (old && old.socketId === socket.id) notifyTvOffline(prev, 'pin_changed');
  }

  const existing = tvs.get(pin);
  if (
    existing &&
    existing.socketId &&
    existing.socketId !== socket.id &&
    io.of('/').sockets.has(existing.socketId)
  ) {
    socket.emit('pair_error', { message: 'PIN já em uso por outra TV. Gere um novo pareamento na TV.' });
    return false;
  }

  const wasOnline = existing ? existing.online : false;
  tvs.set(pin, {
    socketId: socket.id,
    online: true,
    lastSeen: Date.now(),
    awaiting: opts.awaiting || (existing ? existing.awaiting : false),
  });

  socket.data.role = 'tv';
  socket.data.pin = pin;
  socket.join(roomOf(pin));

  if (!wasOnline) notifyTvOnline(pin);
  fulfillPendingPairs(pin);
  console.log(`[tv] registrada pin=${pin} socket=${socket.id}${opts.awaiting ? ' (aguardando pareamento)' : ''}`);
  return true;
}

/** Envia pair_error + ack apenas para quem pediu. */
function failPair(socket, ack, message) {
  // ack ANTES do evento: o cliente resolve a promise na ordem dos pacotes.
  if (typeof ack === 'function') {
    try { ack({ status: 'error', message }); } catch { /* noop */ }
  }
  socket.emit('pair_error', { message });
}

/* Pareamento pendente: cobre o caso "celular conecta antes da TV registrar
 * o PIN" (ex.: reinício do servidor ou TV ligando junto do app). O pedido fica
 * em espera por PAIR_WAIT_MS; quando a TV registrar o PIN, o pareamento é
 * concluído automaticamente. */
const PAIR_WAIT_MS = 7500;
const pendingPairs = new Map(); // pin -> [{ socketId, ack }]
const pendingTimers = new Map(); // pin -> timeout

function schedulePairWait(pin) {
  if (pendingTimers.has(pin)) return;
  const t = setTimeout(() => {
    pendingTimers.delete(pin);
    const waiting = pendingPairs.get(pin);
    pendingPairs.delete(pin);
    if (!waiting) return;
    for (const w of waiting) {
      const s = io.of('/').sockets.get(w.socketId);
      if (s) failPair(s, w.ack, 'TV não encontrada. Abra o pareamento na TV (menu Vincular) e tente novamente.');
      else if (typeof w.ack === 'function') { try { w.ack({ status: 'error', message: 'Tempo esgotado.' }); } catch { /* noop */ } }
    }
  }, PAIR_WAIT_MS);
  pendingTimers.set(pin, t);
}

function clearPairWait(pin) {
  const t = pendingTimers.get(pin);
  if (t) { clearTimeout(t); pendingTimers.delete(pin); }
  pendingPairs.delete(pin);
}

/** Conclui pedidos que estavam aguardando este PIN (chamado ao registrar TV). */
function fulfillPendingPairs(pin) {
  const waiting = pendingPairs.get(pin);
  if (!waiting || !waiting.length) { clearPairWait(pin); return; }
  pendingPairs.delete(pin);
  clearPairWait(pin);
  for (const w of waiting) {
    const s = io.of('/').sockets.get(w.socketId);
    if (s) pairMobile(s, pin, w.ack);
  }
}

/**
 * Pareia o celular com um PIN (fluxo comum de mobile_pair / pairTV / auto_pair).
 * - PIN inválido         → erro
 * - TV online com PIN    → sucesso (entra na sala)
 * - TV conhecida offline → erro "TV desligada"
 * - PIN desconhecido mas exatamente 1 TV sem PIN → reivindica (compat legado)
 * - sem nenhuma TV       → erro
 */
function pairMobile(socket, pin, ack) {
  if (!PIN_RE.test(pin)) {
    failPair(socket, ack, 'PIN inválido. Use exatamente 6 dígitos numéricos.');
    return false;
  }

  let entry = tvs.get(pin);

  if (!entry) {
    // PIN nunca registrado: modo legado — reivindica a única TV sem PIN.
    const free = unclaimedTvSockets();
    if (free.length === 1) {
      if (!registerTv(free[0], pin)) {
        failPair(socket, ack, 'Não foi possível vincular a TV selecionada.');
        return false;
      }
      entry = tvs.get(pin);
    } else if (free.length > 1) {
      failPair(socket, ack, 'Mais de uma TV aguardando vinculação. Use o PIN exibido na TV desejada.');
      return false;
    } else if (tvs.size === 0) {
      // Nenhuma TV registrada ainda (servidor reiniciou / TV ligando agora):
      // mantém o pedido em espera e conclui quando a TV registrar este PIN.
      const list = pendingPairs.get(pin) || [];
      list.push({ socketId: socket.id, ack });
      pendingPairs.set(pin, list);
      schedulePairWait(pin);
      console.log(`[pair] aguardando TV pin=${pin} (mobile ${socket.id})`);
      return false;
    } else {
      failPair(socket, ack, 'TV não encontrada. Abra o pareamento na TV (menu Vincular) e tente novamente.');
      return false;
    }
  }

  if (!isTvOnline(pin)) {
    failPair(socket, ack, 'A TV está desligada ou fora da rede. Ligue a TV e tente novamente.');
    return false;
  }

  // Sucesso: celular entra na sala.
  socket.data.role = 'mobile';
  if (!socket.data.pins) socket.data.pins = new Set();
  socket.data.pins.add(pin);
  socket.join(roomOf(pin));

  const persisted = pinState(pin);
  const payload = { pin, room: pin, beepix: persisted.beepix };

  if (typeof ack === 'function') {
    try { ack({ status: 'ok', pin, beepix: persisted.beepix }); } catch { /* noop */ }
  }

  // pair_success vai para a sala inteira: a TV mostra "Celular conectado!"
  // e o celular resolve o timeout do pareamento.
  io.to(roomOf(pin)).emit('pair_success', payload);
  socket.emit('paired', { status: 'ok', pin, beepix: persisted.beepix });
  socket.emit('beepix_sync', { beepix: persisted.beepix });
  socket.emit('favorites_list', { favorites: persisted.favorites });
  const st = roomState(pin);
  if (st.channels) socket.emit('channels_list', { channels: st.channels });

  const e = tvs.get(pin);
  if (e) e.awaiting = false;

  console.log(`[pair] mobile ${socket.id} pareou com TV pin=${pin}`);
  return true;
}

/* ========================================================================== *
 * 4. Helpers de sala
 * ========================================================================== */

/** Registra consumo de canal (estatísticas) sem contagem duplicada. */
function noteWatch(pin, key) {
  if (!key) return;
  const s = pinState(pin);
  const st = roomState(pin);
  const now = Date.now();
  if (st.lastWatchAt && now - st.lastWatchAt > 1500) {
    s.stats.watchMs += now - st.lastWatchAt;
  }
  st.lastWatchAt = now;
  if (st.lastKey !== key) {
    st.lastKey = key;
    if (!s.watched.includes(key)) {
      s.watched.push(key);
      if (s.watched.length > 500) s.watched.shift();
      s.stats.channelsWatched = s.watched.length;
    }
    persist();
  }
}

function statsSnapshot(pin) {
  const s = pinState(pin);
  const st = roomState(pin);
  let watchMs = s.stats.watchMs;
  if (st.lastWatchAt) watchMs += Date.now() - st.lastWatchAt;
  return {
    reactionCount: s.stats.reactionCount,
    channelsWatched: s.stats.channelsWatched,
    watchSeconds: Math.round(watchMs / 1000),
    beepix: s.beepix,
  };
}

/** Envia progresso da Energia FX para a sala. */
function emitFxProgress(pin) {
  const st = roomState(pin);
  const fx = st.fx;
  const percent = Math.max(0, Math.min(100, Math.round((fx.current / fx.goal) * 100)));
  io.to(roomOf(pin)).emit('fx_energy_progress', {
    current: fx.current,
    goal: fx.goal,
    percent,
    activeFx: fx.activeFx,
  });
}

const FX_LIST = [
  { fx: 'fire_border', name: 'Borda de Fogo' },
  { fx: 'confetti', name: 'Confete Beep' },
  { fx: 'matrix', name: 'Matrix' },
  { fx: 'cyberpunk_neon', name: 'Neon Cyberpunk' },
  { fx: 'golden_glow', name: 'Brilho Dourado' },
];
let fxCycle = 0;

function addFxEnergy(pin, amount) {
  const st = roomState(pin);
  const fx = st.fx;
  fx.current = Math.max(0, fx.current + (Number(amount) || 0));

  if (fx.current >= fx.goal && !fx.activeFx) {
    const tpl = FX_LIST[fxCycle++ % FX_LIST.length];
    const active = { ...tpl, duration: 15000, startedAt: Date.now() };
    fx.activeFx = active;
    fx.current = 0;
    io.to(roomOf(pin)).emit('activate_tv_fx', active);
    clearTimeout(fx.timer);
    fx.timer = setTimeout(() => {
      fx.activeFx = null;
      emitFxProgress(pin);
    }, active.duration);
  }
  emitFxProgress(pin);
}

function relayActiveAds() {
  io.emit('active_ads_update', activeAds);
}

/* ========================================================================== *
 * 5. Socket.io
 * ========================================================================== */

/* ========================================================================== *
 * Camera IP de 3 lentes (XMEye/DVRIP): fotos JPEG por lente + PTZ.
 * Fotos (nao video) => nao usam o decodificador da TV.
 * Credenciais so por variavel de ambiente: CAMERA_HOST, CAMERA_USER, CAMERA_PASS.
 * ========================================================================== */
const { XMEye } = require('./xmeye');
const CAM_LENSES = 3;
let camFrameBuf = null; const camWaiters = []; const camSeen = new Map();

const cam = { seq: 0, client: null, connecting: false, running: false, lens: 0, frame: null, frameLens: -1, lastPing: 0, err: '', fps: 0 };

/* ---- Registro de cameras (Beep Cam): arquivo local, senha nunca volta para o app ---- */
const CAM_FILE = require('path').join(__dirname, 'cameras.json');
let camList = [];
try { camList = JSON.parse(fs.readFileSync(CAM_FILE, 'utf8')); } catch (e) { camList = []; }
if (!camList.length && process.env.CAMERA_HOST) {
  camList = [{ id: 'cam1', name: 'Câmera 1', host: process.env.CAMERA_HOST, user: process.env.CAMERA_USER || 'admin', pass: process.env.CAMERA_PASS || '' }];
}
function camSave() { try { fs.writeFileSync(CAM_FILE, JSON.stringify(camList, null, 2)); } catch (e) { console.log('[cam] salvar falhou', e.message); } }
camSave();
let camActive = camList[0] ? camList[0].id : null;
function camCreds() {
  const c = camList.find((x) => x.id === camActive) || camList[0];
  if (c) return c;
  return { host: process.env.CAMERA_HOST || '192.168.15.48', user: process.env.CAMERA_USER || 'admin', pass: process.env.CAMERA_PASS || '' };
}
const camPublic = (c) => ({ id: c.id, name: c.name, host: c.host, user: c.user, active: c.id === camActive });


Object.defineProperty(cam, 'frame', { get() { return camFrameBuf; }, set(v) { camFrameBuf = v; if (v) { cam.seq++; if (camStreams.length) { cam.lastPing = Date.now(); camSend(v); } while (camWaiters.length) camWaiters.shift()(); } } });
function camSend(v, only) {
  const h = Buffer.from('--f\r\nContent-Type: image/jpeg\r\nContent-Length: ' + v.length + '\r\n\r\n');
  (only ? [only] : camStreams).forEach((r) => { try { r.write(h); r.write(v); r.write('\r\n'); } catch (e) { /* ignora */ } });
}

async function camConnect() {
  if (cam.client || cam.connecting) return;
  cam.connecting = true;
  try {
    const c = new XMEye(camCreds().host, camCreds().user, camCreds().pass);
    await c.connect();
    await c.login();
    c.sock.on('close', () => { if (cam.client === c) cam.client = null; });
    cam.client = c;
    cam.err = '';
  } catch (e) {
    cam.err = 'camera: ' + e.message;
    cam.client = null;
  } finally { cam.connecting = false; }
}

const { spawn } = require('child_process');
const SOI = Buffer.from([0xff, 0xd8]);
const EOI = Buffer.from([0xff, 0xd9]);
function camFfStop() { if (cam.ff) { try { cam.ff.kill('SIGKILL'); } catch (e) { /* ignora */ } cam.ff = null; } try { if (cam.ffClient) cam.ffClient.close(); } catch (e) { /* ignora */ } cam.ffClient = null; }
const camStreams = [];
const CAM_HLS_DIR = require('path').join(require('os').tmpdir(), 'beepcam');
function camWipeHls() { try { fs.rmSync(CAM_HLS_DIR, { recursive: true, force: true }); fs.mkdirSync(CAM_HLS_DIR, { recursive: true }); } catch (e) { /* ignora */ } }
/** Separa o fluxo de midia da camera (marcadores 00 00 01 FC/FD/FA/F9) em video H.265 puro. */
function camMediaParser(onVideo) {
  let gotI = false;
  let b = Buffer.alloc(0);
  return (chunk) => {
    b = Buffer.concat([b, chunk]);
    for (;;) {
      if (b.length < 8) return;
      if (!(b[0] === 0 && b[1] === 0 && b[2] === 1)) { const i = b.indexOf(Buffer.from([0, 0, 1]), 1); if (i < 0) { b = Buffer.alloc(0); return; } b = b.slice(i); continue; }
      const t = b[3];
      if (t === 0xfc) { if (b.length < 16) return; const n = b.readUInt32LE(12); if (b.length < 16 + n) return; gotI = true; onVideo(b.slice(16, 16 + n)); b = b.slice(16 + n); }
      else if (t === 0xfd) { const n = b.readUInt32LE(4); if (b.length < 8 + n) return; if (gotI) onVideo(b.slice(8, 8 + n)); b = b.slice(8 + n); }
      else if (t === 0xfa || t === 0xf9) { const n = b.readUInt16LE(6); if (b.length < 8 + n) return; b = b.slice(8 + n); }
      else { b = b.slice(4); }
    }
  };
}
/** Video ao vivo pelo protocolo da camera (uma conexao por lente) -> ffmpeg: MJPEG (TV) + HLS H.264 (celular). */
async function camFfStart(lens) {
  if (cam.ff || cam.ffBusy) return;
  cam.ffBusy = true;
  camWipeHls();
  let c = null;
  try {
    const cr = camCreds();
    c = new XMEye(cr.host, cr.user, cr.pass);
    await c.connect(); await c.login();
    if (cam.lens !== lens) { c.close(); cam.ffBusy = false; return; }
    const ff = spawn(process.env.FFMPEG_PATH || 'ffmpeg', ['-hide_banner', '-loglevel', 'error', '-fflags', 'nobuffer', '-probesize', '32768', '-analyzeduration', '0', '-f', 'hevc', '-framerate', '12', '-i', 'pipe:0',
      '-an', '-vf', 'scale=720:-2', '-q:v', '8', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-',
      '-an', '-vf', 'scale=640:-2', '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'zerolatency', '-g', '12', '-pix_fmt', 'yuv420p',
      '-f', 'hls', '-hls_time', '1', '-hls_list_size', '3', '-hls_flags', 'delete_segments+independent_segments+omit_endlist',
      require('path').join(CAM_HLS_DIR, 'live.m3u8')], { windowsHide: true });
    cam.ff = ff; cam.ffLens = lens; cam.ffStarted = Date.now(); cam.ffAt = 0; cam.ffClient = c;
    ff.stdin.on('error', () => {});
    const stop = () => { if (cam.ff === ff) { cam.ff = null; cam.ffAt = 0; cam.ffClient = null; } try { c.close(); } catch (e) { /* ignora */ } };
    let buf = Buffer.alloc(0);
    ff.stdout.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      for (;;) {
        const s = buf.indexOf(SOI);
        if (s < 0) { buf = Buffer.alloc(0); break; }
        const e = buf.indexOf(EOI, s + 2);
        if (e < 0) { if (s > 0) buf = buf.slice(s); break; }
        if (cam.ff === ff && cam.lens === lens) { cam.frame = buf.slice(s, e + 2); cam.frameLens = lens; cam.ffAt = Date.now(); cam.err = ''; }
        buf = buf.slice(e + 2);
      }
    });
    ff.stderr.on('data', (d) => { cam.err = 'video: ' + String(d).slice(0, 200); });
    ff.on('close', stop); ff.on('error', (e) => { cam.err = 'ffmpeg: ' + e.message; stop(); });
    c.sock.on('close', () => { try { ff.kill('SIGKILL'); } catch (e) { /* ignora */ } });
    const feed = camMediaParser((v) => { try { ff.stdin.write(v); } catch (e) { /* ignora */ } });
    await c.monitor(lens, 'Extra1', feed);
  } catch (e) {
    cam.err = 'camera: ' + e.message;
    try { if (c) c.close(); } catch (x) { /* ignora */ }
  } finally { cam.ffBusy = false; }
}

/** Foto instantanea da lente enquanto o video ainda espera o primeiro quadro completo. */
async function camQuickSnap(lens) {
  if (cam.snapBusy) return;
  cam.snapBusy = true;
  try {
    if (!cam.client) await camConnect();
    if (cam.client && !cam.frame && cam.lens === lens) {
      const j = await cam.client.snapshot(lens, 4000);
      if (!cam.frame && cam.lens === lens) { cam.frame = j; cam.frameLens = lens; }
    }
  } catch (e) { try { if (cam.client) cam.client.close(); } catch (x) { /* ignora */ } cam.client = null; }
  cam.snapBusy = false;
}

async function camLoop() {
  if (cam.running) return;
  cam.running = true;
  let ok = 0; let t0 = Date.now();
  while (cam.running) {
    if (Date.now() - cam.lastPing > 45000) break;
    const lens = cam.lens;
    if (cam.ff && cam.ffLens !== lens) { camFfStop(); cam.ffAt = 0; }
    if (!cam.frame) camQuickSnap(lens);
    camFfStart(lens);
    if (cam.ffBusy) { await new Promise((r) => setTimeout(r, 250)); continue; }
    // ffmpeg entrega os quadros; se ficar mudo por mais de 8 s, cai para fotos pelo canal de controle
    if (cam.ffAt && Date.now() - cam.ffAt < 6000) { cam.fps = 12; await new Promise((r) => setTimeout(r, 250)); continue; }
    if (cam.ff && Date.now() - cam.ffStarted < 8000) { await new Promise((r) => setTimeout(r, 250)); continue; }
    if (!cam.client) { await camConnect(); if (!cam.client) { await new Promise((r) => setTimeout(r, 2000)); continue; } }
    try {
      const jpg = await cam.client.snapshot(lens, 4000);
      if (lens === cam.lens) { cam.frame = jpg; cam.frameLens = lens; }
      cam.err = ''; ok++;
      if (Date.now() - t0 >= 3000) { cam.fps = Math.round(((ok * 1000) / (Date.now() - t0)) * 10) / 10; ok = 0; t0 = Date.now(); }
    } catch (e) {
      cam.err = 'camera: ' + e.message;
      try { if (cam.client) cam.client.close(); } catch (x) { /* ignora */ }
      cam.client = null;
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  cam.running = false;
  camFfStop(); cam.ffAt = 0; cam.ffStarted = 0;
  try { if (cam.client) cam.client.close(); } catch (x) { /* ignora */ }
  cam.client = null;
}

function camStart() { cam.lastPing = Date.now(); if (!cam.running) camLoop(); }
function camStop() { cam.lastPing = 0; cam.running = false; camFfStop(); camStreams.splice(0).forEach((r) => { try { r.end(); } catch (e) { /* ignora */ } }); }
function camState() { return { ok: true, running: cam.running, lens: cam.lens, lenses: CAM_LENSES, fps: cam.fps, error: cam.err || null }; }

const CAM_PTZ = { up: 'DirectionUp', down: 'DirectionDown', left: 'DirectionLeft', right: 'DirectionRight', zoomin: 'ZoomTile', zoomout: 'ZoomWide' };
let camPtzBusy = false;
async function camPtz(dir, ms) {
  const cmd = CAM_PTZ[dir];
  if (!cmd) return { ok: false, error: 'comando invalido' };
  if (camPtzBusy) return { ok: false, error: 'ocupado' };
  camPtzBusy = true;
  try {
    // conexao propria: o laco de fotos continua rodando
    const c = new XMEye(camCreds().host, camCreds().user, camCreds().pass);
    await c.connect(); await c.login();
    const r = await c.ptzMove(cmd, Math.max(100, Math.min(1500, Number(ms) || 350)), { channel: cam.lens });
    c.close();
    return { ok: r.start === 100, ret: r };
  } catch (e) { return { ok: false, error: e.message }; } finally { camPtzBusy = false; }
}

function camSelect(id) {
  if (!camList.find((x) => x.id === id) || id === camActive) return;
  camActive = id; cam.lens = 0; cam.frame = null; cam.fps = 0; cam.err = ''; cam.ffAt = 0; cam.ffStarted = 0;
  camFfStop();
  try { if (cam.client) cam.client.close(); } catch (e) { /* ignora */ }
  cam.client = null;
}
app.get('/cameras', (req, res) => res.json({ ok: true, cameras: camList.map(camPublic) }));
app.post('/cameras', (req, res) => {
  const b = req.body || {};
  const host = String(b.host || '').trim();
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return res.status(400).json({ ok: false, error: 'IP invalido' });
  const ex = camList.find((x) => x.host === host);
  const c = ex || { id: 'cam' + Date.now().toString(36), host };
  c.name = String(b.name || ('Câmera ' + (camList.length + 1))).slice(0, 40);
  c.user = String(b.user || 'admin').slice(0, 40);
  c.pass = String(b.pass || '').slice(0, 80);
  if (!ex) camList.push(c);
  camSave();
  if (ex && ex.id === camActive) { camActive = null; camSelect2(c.id); }
  if (!camActive) camActive = c.id;
  res.json({ ok: true, cameras: camList.map(camPublic) });
});
function camSelect2(id) { const keep = camActive; camActive = keep === id ? '__x' : keep; camSelect(id); camActive = id; }
app.delete('/cameras/:id', (req, res) => {
  const i = camList.findIndex((x) => x.id === req.params.id);
  if (i >= 0) {
    const wasActive = camList[i].id === camActive;
    camList.splice(i, 1); camSave();
    if (wasActive) { camStop(); camActive = null; if (camList[0]) camSelect2(camList[0].id); cam.frame = null; }
  }
  res.json({ ok: true, cameras: camList.map(camPublic) });
});
app.get('/camera/select', (req, res) => { camSelect(String(req.query.id || '')); res.json({ ...camState(), cameras: camList.map(camPublic) }); });
/** Procura cameras XMEye/iCSee (porta 34567) na sub-rede do servidor. */
app.get('/cameras/scan', async (req, res) => {
  const net = require('net'); const os = require('os');
  const bases = new Set();
  Object.values(os.networkInterfaces()).flat().forEach((a) => { if (a && a.family === 'IPv4' && !a.internal && /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) bases.add(a.address.split('.').slice(0, 3).join('.')); });
  const probe = (ip) => new Promise((ok) => { const s = net.connect({ host: ip, port: 34567, timeout: 900 }); s.on('connect', () => { s.destroy(); ok(ip); }); s.on('timeout', () => { s.destroy(); ok(null); }); s.on('error', () => ok(null)); });
  const ips = []; bases.forEach((b) => { for (let i = 1; i < 255; i++) ips.push(b + '.' + i); });
  const found = [];
  for (let k = 0; k < ips.length; k += 64) { (await Promise.all(ips.slice(k, k + 64).map(probe))).forEach((x) => x && found.push(x)); }
  res.json({ ok: true, found: found.map((ip) => ({ host: ip, added: !!camList.find((c) => c.host === ip) })) });
});

app.get('/camera/stream.mjpg', (req, res) => {
  cam.lastPing = Date.now(); if (!cam.running) camLoop();
  res.writeHead(200, { 'Content-Type': 'multipart/x-mixed-replace; boundary=f', 'Cache-Control': 'no-store', Connection: 'close', 'Access-Control-Allow-Origin': '*' });
  camStreams.push(res);
  if (cam.frame) camSend(cam.frame, res);
  req.on('close', () => { const i = camStreams.indexOf(res); if (i >= 0) camStreams.splice(i, 1); });
});
app.use('/camera/live', (req, res, next) => { res.set({ 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }); next(); }, express.static(CAM_HLS_DIR));
app.get('/camera/start', (req, res) => { camStart(); res.json(camState()); });
app.get('/camera/ping', (req, res) => { cam.lastPing = Date.now(); if (!cam.running) camLoop(); res.json(camState()); });
app.get('/camera/stop', (req, res) => { camStop(); res.json({ ok: true }); });
app.get('/camera/lens', (req, res) => {
  const n = Number(req.query.n);
  if (Number.isInteger(n) && n >= 0 && n < CAM_LENSES) { cam.lens = n; cam.frame = null; }
  res.json(camState());
});
app.get('/camera/ptz', async (req, res) => { res.json(await camPtz(String(req.query.dir || ''), req.query.ms)); });
app.get('/camera/hls/snap.jpg', async (req, res) => {
  // entrega so quadro novo para cada cliente: espera ate 1,2 s pelo proximo em vez de repetir o mesmo
  const who = req.ip || 'x';
  if (cam.frame && camSeen.get(who) === cam.seq) await new Promise((ok) => { const t = setTimeout(ok, 1200); camWaiters.push(() => { clearTimeout(t); ok(); }); });
  if (!cam.frame) return res.status(404).end();
  camSeen.set(who, cam.seq);
  res.set({ 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' });
  res.end(cam.frame);
});

require('./tsproxy')(app);
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
require('./audience')(app, io); // medicao de audiencia por amostragem
require('./portal')(app, { verify: require('./accounts').verify, sign: require('./accounts').sign, snapshot: require('./audience').snapshot }); // portal web do usuario

// A TV solta de 10 a 50 Beepix a cada 1 a 3 min; o celular, 1 por vez.
const SCORE_MAX_EVENT = 50;
const SCORE_MAX_MINUTE = 100;
const scoreWindow = new Map(); // pin -> { start, total }
function allowScore(pin, amount) {
  const now = Date.now();
  let w = scoreWindow.get(pin);
  if (!w || now - w.start >= 60000) { w = { start: now, total: 0 }; scoreWindow.set(pin, w); }
  if (w.total + amount > SCORE_MAX_MINUTE) return false;
  w.total += amount;
  return true;
}

io.on('connection', (socket) => {
  socket.data = { role: null, pin: null, pins: null };
  console.log('[Socket] Cliente conectado:', socket.id);

  /* ------------------------- Registro / heartbeat ------------------------ */

  socket.on('register_tv', (data) => {
    const pin = typeof data === 'string' ? data : data && data.pin;
    if (PIN_RE.test(pin || '')) {
      registerTv(socket, pin);
    } else {
      socket.data.role = 'tv';
      console.log('[tv] registrada sem PIN (modo legado):', socket.id);
    }
  });

  // TV gera/abre o PIN de pareamento na tela.
  socket.on('tv_pair_request', (data) => {
    const pin = data && data.pin;
    if (PIN_RE.test(pin || '')) {
      registerTv(socket, pin, { awaiting: true });
      io.to(roomOf(pin)).emit('tv_status', { online: true, pin });
      console.log(`[pair] TV abriu pareamento pin=${pin}`);
    }
  });

  socket.on('register_mobile', () => {
    socket.data.role = 'mobile';
  });

  // Registro opcional de chave de usuário (transferências P2P de Beepix).
  socket.on('register_user', (data) => {
    const key = data && data.key;
    if (!key) return;
    userKeys.set(String(key), socket.id);
    const pending = pendingTransfers.get(String(key));
    if (pending && pending.length) {
      pending.forEach((t) => socket.emit('receive_beepix', t));
      pendingTransfers.delete(String(key));
    }
  });

  socket.on('ping_tv', (payload) => {
    const ts = Date.now();
    if (socket.data.role === 'tv' && socket.data.pin) {
      const pin = socket.data.pin;
      const e = tvs.get(pin);
      if (e) {
        const wasOffline = !e.online;
        e.lastSeen = ts;
        e.online = true;
        if (wasOffline) notifyTvOnline(pin);
      } else {
        registerTv(socket, pin);
      }
      socket.emit('pong_tv', { ts });
      return;
    }
    // Celular: verifica se a TV da sala está viva.
    const pin = payload && (payload.room || payload.pin);
    if (pin && PIN_RE.test(pin)) {
      if (isTvOnline(pin)) {
        socket.emit('pong_tv', { ts });
        socket.emit('tv_status', { online: true, pin });
      } else {
        socket.emit('tv_status', { online: false, pin });
      }
      return;
    }
    socket.emit('pong_tv', { ts });
  });

  /* ------------------------------ Pareamento ----------------------------- */

  const doPair = (data, ack) => {
    const pin = typeof data === 'string' ? data : data && data.pin;
    pairMobile(socket, pin, ack);
  };
  socket.on('mobile_pair', doPair);
  socket.on('pairTV', doPair); // compat (Servidor/test_client.js)

  socket.on('auto_pair', (data, ack) => {
    const online = [...tvs.entries()].filter(([pin]) => isTvOnline(pin));
    if (online.length > 0) {
      // Preferência: TV aguardando pareamento; senão a mais recente.
      online.sort((a, b) => {
        const aw = a[1].awaiting ? 1 : 0;
        const bw = b[1].awaiting ? 1 : 0;
        if (aw !== bw) return bw - aw;
        return b[1].lastSeen - a[1].lastSeen;
      });
      pairMobile(socket, online[0][0], ack);
      return;
    }
    const free = unclaimedTvSockets();
    if (free.length >= 1) {
      let pin = randomPin();
      while (tvs.has(pin)) pin = randomPin();
      if (registerTv(free[0], pin)) {
        pairMobile(socket, pin, ack);
        return;
      }
    }
    failPair(socket, ack, 'Nenhuma TV na mesma rede encontrada. Vincule pela TV.');
  });

  socket.on('pair_lost', (data) => {
    const pin = resolvePin(socket, data);
    if (!pin) return;
    const reason = (data && data.reason) || 'pair_revoked';
    io.to(roomOf(pin)).emit('pair_lost', { pin, reason });
    console.log(`[pair] pair_lost explícito pin=${pin} reason=${reason}`);
  });

  /* ------------------------ Comandos mobile → TV ------------------------- */

  // Encaminham apenas para a sala da TV (exclui o remetente).
  const relayToRoom = (event) => (data) => {
    const pin = resolvePin(socket, data);
    if (!pin) return;
    socket.to(roomOf(pin)).emit(event, data);
  };

  socket.on('tv_keypress', relayToRoom('tv_keypress'));
  socket.on('tv_mouse', relayToRoom('tv_mouse'));
  socket.on('tv_mouse_click', relayToRoom('tv_mouse_click'));
  // Camera: celular -> servidor (PTZ e troca de lente).
  socket.on('camera_ptz', async (data) => { if (data && data.dir) { camStart(); await camPtz(String(data.dir), data.ms); } });
  socket.on('camera_lens', (data) => {
    const n = Number(data && data.lens);
    if (Number.isInteger(n) && n >= 0 && n < CAM_LENSES) { cam.lens = n; cam.frame = null; }
  });

  socket.on('tv_control', (data) => {
    console.log(`[ctl] tv_control action=${data && data.action} role=${socket.data.role} pin=${(data && data.pin) || socket.data.pin || '-'}`);
    relayToRoom('tv_control')(data);
  });
  socket.on('tv_trigger_share_text', relayToRoom('tv_trigger_share_text'));
  socket.on('tv_trigger_share_image', relayToRoom('tv_trigger_share_image'));
  socket.on('request_channels', (data) => {
    const pin = resolvePin(socket, data);
    if (!pin) return;
    socket.to(roomOf(pin)).emit('request_channels', { from: socket.id });
  });

  // Troca de canal: funciona nos dois sentidos (mobile→TV e TV→mobiles),
  // sempre excluindo o remetente (evita eco/loop na TV).
  socket.on('tv_channel_changed', (data) => {
    const pin = resolvePin(socket, data);
    if (!pin) return;
    const key = (data && (data.channelId || data.channelName)) || null;
    noteWatch(pin, key);
    socket.to(roomOf(pin)).emit('tv_channel_changed', data);
  });

  // "Agora assistindo": a TV emite ao selecionar um canal. O relay exclui o
  // remetente para não realimentar o próprio handler da TV (loop infinito).
  socket.on('now_watching', (data) => {
    const pin = resolvePin(socket, data);
    if (!pin) return;
    const st = roomState(pin);
    st.nowWatching = { ...(data || {}), ts: Date.now() };
    noteWatch(pin, (data && (data.channelId || data.name)) || null);
    if (socket.data.role === 'tv') {
      socket.to(roomOf(pin)).emit('now_watching', st.nowWatching);
    } else {
      io.to(roomOf(pin)).emit('now_watching', st.nowWatching);
    }
  });

  /* --------------------------------- Chat -------------------------------- */

  socket.on('chat_message', (data) => {
    if (!data || typeof data !== 'object') return;

    // Chat de estação (social): sala "station:<id>".
    if (data.stationId) {
      const msg = {
        ...data,
        id: data.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        ts: data.ts || Date.now(),
        stationId: String(data.stationId),
      };
      io.to(`station:${msg.stationId}`).emit('chat_message', msg);
      return;
    }

    // Chat da TV pareada.
    const pin = resolvePin(socket, data);
    if (!pin || !data.text) return;
    const msg = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      from: socket.data.role === 'tv' ? 'tv' : 'mobile',
      text: String(data.text).slice(0, 500),
      ts: Date.now(),
      pin,
    };
    const st = roomState(pin);
    st.history.push(msg);
    if (st.history.length > 50) st.history.shift();
    // Remetente e destinatários recebem (ambos os UIs renderizam só o listener).
    io.to(roomOf(pin)).emit('chat_message', msg);
  });

  socket.on('join_station_chat', (stationId) => {
    if (stationId) socket.join(`station:${String(stationId)}`);
  });
  socket.on('leave_station_chat', (stationId) => {
    if (stationId) socket.leave(`station:${String(stationId)}`);
  });
  socket.on('send_buzz', (data) => {
    io.emit('receive_buzz', { ...(data || {}), ts: Date.now() });
  });

  /* ------------------------------ Favoritos ------------------------------ */

  socket.on('favorites_get', (data) => {
    const pin = resolvePin(socket, data);
    if (!pin) {
      socket.emit('favorites_list', { favorites: [] });
      return;
    }
    socket.emit('favorites_list', { favorites: pinState(pin).favorites });
  });

  socket.on('favorite_toggle', (data) => {
    const pin = resolvePin(socket, data);
    const item = data && data.item;
    if (!pin || !item || !item.id) return;
    const s = pinState(pin);
    const idx = s.favorites.findIndex((f) => f.id === item.id);
    if (idx >= 0) s.favorites.splice(idx, 1);
    else s.favorites.push({ id: item.id, name: item.name, logo: item.logo, group: item.group });
    persist();
    // Lista completa volta para TV + celular (ambos atualizam pelo listener).
    io.to(roomOf(pin)).emit('favorites_list', { favorites: s.favorites });
  });

  /* ------------------------ Canais (TV é a fonte) ------------------------ */

  socket.on('channels_list', (data) => {
    const pin = resolvePin(socket, data);
    if (!pin) return;
    const channels = (data && Array.isArray(data.channels)) ? data.channels : [];
    roomState(pin).channels = channels;
    socket.to(roomOf(pin)).emit('channels_list', { from: socket.id, channels });
  });

  /* ------------------------------- Reações ------------------------------- */

  const handleReaction = (emoji, meta) => {
    const pin = resolvePin(socket, typeof meta === 'object' && meta !== null ? meta : null);
    if (!pin || !emoji) return;
    const s = pinState(pin);
    s.stats.reactionCount += 1;
    const st = roomState(pin);
    st.reactions.push({ emoji: String(emoji).slice(0, 8), ts: Date.now() });
    if (st.reactions.length > 100) st.reactions.shift();
    persist();
    io.to(roomOf(pin)).emit('tv_reaction', emoji);
    io.to(roomOf(pin)).emit('reaction_feed', st.reactions.slice(-50));
  };
  socket.on('tv_reaction', handleReaction);
  socket.on('sendReaction', handleReaction); // compat (Servidor/test_client.js)
  socket.on('send_reaction', handleReaction); // telas de reconhecimento IA

  /* ------------------------------- Enquetes ------------------------------ */

  const storePoll = (pin, poll) => {
    const st = roomState(pin);
    st.poll = poll;
    return poll;
  };

  socket.on('vote_start', (data) => {
    const pin = resolvePin(socket, data);
    if (!pin || !data || !Array.isArray(data.options)) return;
    const poll = storePoll(pin, {
      id: data.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      question: String(data.question || ''),
      options: data.options.map(String),
      tally: data.options.map(() => 0),
      open: true,
    });
    io.to(roomOf(pin)).emit('vote_start', poll);
    // Home tab do celular também acompanha enquetes da TV.
    io.to(roomOf(pin)).emit('new_poll', poll);
  });

  socket.on('vote_close', (data) => {
    const pin = resolvePin(socket, data);
    if (!pin) return;
    const st = roomState(pin);
    if (!st.poll) return;
    st.poll.open = false;
    io.to(roomOf(pin)).emit('vote_results', st.poll);
  });

  socket.on('vote_cast', (data) => {
    const pin = resolvePin(socket, data);
    const idx = data && data.optionIndex;
    if (!pin || typeof idx !== 'number') return;
    const st = roomState(pin);
    if (!st.poll || !st.poll.open) return;
    if (idx < 0 || idx >= st.poll.options.length) return;
    st.poll.tally[idx] += 1;
    io.to(roomOf(pin)).emit('vote_results', st.poll);
    io.emit('poll_vote', { pollId: st.poll.id, option: st.poll.options[idx], pin });
  });

  // Enquete do home tab (global, sem TV): { pollId, option (texto) }.
  socket.on('poll_vote', (data) => {
    if (!data || !data.pollId) return;
    const poll = globalPolls.get(String(data.pollId));
    if (poll && Array.isArray(poll.tally)) {
      const idx = poll.options.indexOf(String(data.option));
      if (idx >= 0) poll.tally[idx] += 1;
    }
    io.emit('poll_vote', data); // dashboards de anunciante contam a interação
  });

  /* -------------------------------- Beepix ------------------------------- */

  socket.on('tv_score', (data) => {
    const pin = resolvePin(socket, data);
    const amount = data && Number(data.amount);
    // So a TV desse PIN ou um celular pareado com ela pode pontuar, com teto por evento e por minuto.
    const member = pin && (socket.data.pin === pin || (socket.data.pins && socket.data.pins.has(pin)));
    if (!member || !Number.isInteger(amount) || amount < 1 || amount > SCORE_MAX_EVENT) return;
    if (!allowScore(pin, amount)) return;
    const s = pinState(pin);
    s.beepix = Math.max(0, s.beepix + amount);
    persist();
    // Relay do drop para os celulares (TV que gerou fica de fora do eco).
    socket.to(roomOf(pin)).emit('tv_score', { amount });
    io.to(roomOf(pin)).emit('beepix_sync', { beepix: s.beepix });
  });

  socket.on('get_stats', (data) => {
    const pin = resolvePin(socket, data);
    socket.emit('stats', pin ? statsSnapshot(pin) : { reactionCount: 0, channelsWatched: 0, watchSeconds: 0, beepix: 0 });
  });

  socket.on('beepix_get', (data) => {
    const pin = resolvePin(socket, data);
    socket.emit('beepix_sync', { beepix: pin ? pinState(pin).beepix : 0 });
  });

  socket.on('transfer_beepix', (data) => {
    const toKey = data && data.toKey != null ? String(data.toKey) : '';
    const amount = data && Number(data.amount);
    if (!toKey || !Number.isFinite(amount) || amount <= 0) return;
    const transfer = {
      fromUser: (data && data.fromUser) || 'Usuário BEEP',
      amount,
      ts: Date.now(),
    };
    const targetId = userKeys.get(toKey);
    const target = targetId ? io.of('/').sockets.get(targetId) : null;
    if (target && target.data.role === 'mobile') {
      target.emit('receive_beepix', transfer);
    } else {
      // Destinatário offline: guarda por 10 min (entregue no register_user).
      const list = pendingTransfers.get(toKey) || [];
      list.push(transfer);
      pendingTransfers.set(toKey, list.slice(-20));
      setTimeout(() => {
        const cur = pendingTransfers.get(toKey);
        if (cur) {
          const i = cur.indexOf(transfer);
          if (i >= 0) cur.splice(i, 1);
        }
      }, 10 * 60 * 1000);
    }
    console.log(`[beepix] transferência ${amount} de ${transfer.fromUser} → ${toKey}`);
  });

  socket.on('redeem_voucher', (data) => {
    console.log('[wallet] resgate de voucher:', JSON.stringify(data || {}));
  });

  /* --------------------------------- FX ---------------------------------- */

  socket.on('send_fx_energy', (data) => {
    const pin = resolvePin(socket, data);
    if (!pin) return;
    addFxEnergy(pin, (data && data.amount) || 35);
  });

  /* ------------------------- Reconhecimento (IA) ------------------------- */

  socket.on('audio_recognized', (data) => {
    // Painéis de anunciante ouvem 'new_recognition'; social ouve 'new_feed_post'.
    io.emit('new_recognition', data);
    io.emit('new_feed_post', {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      user: (data && data.user && data.user.name) || 'Usuário BEEP',
      text: (data && data.title) || 'Reconheceu um programa na TV',
      city: (data && data.city) || '',
      ts: Date.now(),
      type: 'recognition',
    });
  });

  /* -------------------------------- Anúncios ----------------------------- */

  socket.on('tv_ad_start', (data) => {
    if (!data) return;
    activeAds = activeAds.filter(
      (a) => a.campaignId !== data.campaignId || (data.layout && a.layout !== data.layout)
    );
    activeAds.push(data);
    io.emit('tv_ad_start', data);
    relayActiveAds();
  });

  socket.on('tv_ad_end', (data) => {
    if (data && data.campaignId) {
      activeAds = activeAds.filter((a) => a.campaignId !== data.campaignId);
    } else if (data && data.advertiserId) {
      activeAds = activeAds.filter((a) => a.advertiserId !== data.advertiserId);
    } else {
      activeAds = [];
    }
    io.emit('tv_ad_end', data);
    relayActiveAds();
  });

  socket.on('get_active_ads', () => {
    socket.emit('active_ads_update', activeAds);
  });

  /* -------------------- Eventos globais de dashboard --------------------- */

  socket.on('tv_config_update', (data) => io.emit('tv_config_update', data));
  socket.on('tv_remote_command', (data) => io.emit('tv_remote_command', data));
  socket.on('banners_updated', (data) => io.emit('banners_updated', data));
  socket.on('channels_updated', (data) => io.emit('channels_updated', data));
  socket.on('new_lead', (data) => io.emit('new_lead', data));
  socket.on('campaign_status_sync', (data) => io.emit('campaign_status_sync', data));
  socket.on('layouts_updated', (data) => io.emit('layouts_updated', data));
  socket.on('new_feed_post', (data) => io.emit('new_feed_post', data));

  /* -------- Logs da TV no painel (AppAdmin: /admin/logs + tv_error_reported) */
  socket.on('tv_error_reported', (data) => {
    pushLog({ role: socket.data.role || 'tv', pin: socket.data.pin || null, ...(data || {}) });
    io.emit('tv_error_reported', adminLogs[0]);
  });

  socket.on('trigger_tv_alert', (data) => {
    io.emit('tv_alert', data);
  });
  socket.on('tv_alert', (data) => {
    const pin = resolvePin(socket, data);
    if (pin) io.to(roomOf(pin)).emit('tv_alert', data);
    else io.emit('tv_alert', data);
  });

  socket.on('start_multiplier', (data) => {
    io.emit('start_multiplier', data);
    io.emit('multiplier_active', {
      duration: (data && data.duration) || 180,
      active: true,
      ts: Date.now(),
    });
  });

  socket.on('broadcast_poll', (data) => {
    if (!data || !Array.isArray(data.options)) return;
    const poll = {
      id: data.id || `${Date.now()}`,
      question: String(data.question || ''),
      options: data.options.map(String),
      tally: data.options.map(() => 0),
      open: true,
    };
    globalPolls.set(poll.id, poll);
    if (globalPolls.size > 50) globalPolls.delete([...globalPolls.keys()][0]);

    io.emit('new_poll', poll);
    // TVs (player) esperam o formato enriquecido de tv_poll_start.
    io.emit('tv_poll_start', {
      pollId: poll.id,
      title: poll.question,
      candidates: poll.options.map((o) => ({ nome: o })),
      expiresIn: data.expiresIn,
    });
    io.emit('vote_start', poll);
  });

  socket.on('broadcast_promo', (data) => {
    if (!data) return;
    io.emit('new_promo', data);
    // Segunda tela + vitrine da TV (Shop-the-Look).
    const banner = {
      id: data.id,
      name: data.title || 'Oferta Beep',
      imageUrl: data.imageUrl,
      price: data.price || '',
      description: data.description,
      affiliateUrl: data.link || data.affiliateUrl,
    };
    if (banner.imageUrl && banner.name) io.emit('show_product_banner', banner);
  });

  socket.on('dismiss_product_banner', () => {
    io.emit('dismiss_product_banner');
  });

  /* ------------------------------ Desconexão ----------------------------- */

  socket.on('disconnect', () => {
    if (socket.data.role === 'tv' && socket.data.pin) {
      const pin = socket.data.pin;
      const e = tvs.get(pin);
      if (e && e.socketId === socket.id && e.online) {
        notifyTvOffline(pin, 'tv_offline');
      } else if (e && e.socketId === socket.id) {
        e.socketId = null;
      }
      console.log(`[tv] desconectada pin=${pin}`);
    }
    for (const [key, id] of userKeys) {
      if (id === socket.id) userKeys.delete(key);
    }
    console.log('[Socket] Cliente desconectado:', socket.id);
  });
});

/* Varredura: marca TVs sem heartbeat (ex.: TV desligada sem aviso). */
setInterval(() => {
  const now = Date.now();
  for (const [pin, e] of tvs) {
    if (e.online && now - e.lastSeen > TV_OFFLINE_MS) {
      console.log(`[tv] timeout de heartbeat pin=${pin}`);
      notifyTvOffline(pin, 'tv_offline');
    }
  }
}, SWEEP_MS);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[beepapp-backend] Servidor HTTP + Socket.io na porta ${PORT}`);
});
