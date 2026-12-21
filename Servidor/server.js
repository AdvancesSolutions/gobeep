const fs = require("fs");
const express = require('express');
const http = require('http');
const https = require('https');
const zlib = require('zlib');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.set('trust proxy', true);
app.use(cors());
app.use('/admin/ads', express.json({ limit: '5mb' })); // imagem do anuncio
app.use('/admin/m3u', express.json({ limit: '20mb' })); // listas M3U coladas
app.use(express.json());
require('./waitlist-public')(app); // lista de espera do lançamento: cadastro público (POST /api/waitlist)
require('./adminAuth')(app); // login do painel gerencial (/admin e /api/audience)
require('./waitlist-admin')(app); // lista de espera: leitura e CSV para o admin (depois do login)
const m3u = require('./m3uLists');
m3u.mount(app); // listas M3U do painel: depois do login, para /admin/m3u exigir senha
require('./ads')(app); // publicidade no player: depois do login, para /admin/ads exigir senha
require('./accounts')(app); // cadastro de usuarios (app e site)

// Contas do Beep App (login real da TV): /api/auth/register, /login, /me, /logout
require('./auth')(app);

const PORT = process.env.PORT || 3002;
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
require('./audience')(app, io); // medicao de audiencia por amostragem
require('./portal')(app, { verify: require('./accounts').verify, sign: require('./accounts').sign, snapshot: require('./audience').snapshot }); // portal web do usuario

io.on('connection', (socket) => {
  console.log(`[Socket.IO] Cliente conectado: ${socket.id}`);
  socket.on('disconnect', () => console.log(`[Socket.IO] Cliente desconectado: ${socket.id}`));
});

function rewriteM3U8(content, origin, pathname, baseUrlHost) {
  const baseUrl = origin + pathname.substring(0, pathname.lastIndexOf('/') + 1);

  return content.split('\n').map(line => {
    const trimmed = line.trim();
    if (trimmed.startsWith('#') || trimmed === '') return line;
    let absoluteUrl = trimmed;
    if (!trimmed.match(/^https?:\/\//)) {
      try {
        absoluteUrl = new URL(trimmed, baseUrl).href;
      } catch {
        absoluteUrl = baseUrl + trimmed;
      }
    }
    const isSegment = /\.ts(\?|$)/i.test(absoluteUrl) || /\.m4s(\?|$)/i.test(absoluteUrl);
    const endpoint = isSegment ? '/api/stream-proxy/segment.ts?url=' : '/api/stream-proxy.m3u8?url=';
    return `${baseUrlHost}${endpoint}${encodeURIComponent(absoluteUrl)}`;
  }).join('\n');
}

// Endpoint de telemetria / diagnóstico remoto da Smart TV
app.get('/api/tv-diag', (req, res) => {
  const { evt, data } = req.query;
  const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
  console.log(`[TV-DIAG] [${clientIp}] ${evt || 'INFO'}: ${data || ''}`);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.status(200).send('ok');
});

// Proxy HLS / Stream M3U8 com rotas compativeis com decodificadores de Smart TV (Tizen / webOS)
const proxyRoutes = [
  '/api/stream-proxy',
  '/api/stream-proxy.m3u8',
  '/api/stream-proxy/playlist.m3u8',
  '/api/stream-proxy/index.m3u8',
  '/api/stream-proxy/segment.ts'
];

app.get(proxyRoutes, (req, res) => {
  const streamUrl = req.query.url;
  if (!streamUrl) return res.status(400).send('URL missing');

  const forwardedProto = req.headers['x-forwarded-proto'];
  const cfScheme = req.headers['cf-visitor'] ? (() => { try { return JSON.parse(req.headers['cf-visitor']).scheme; } catch { return null; } })() : null;
  const rawProto = forwardedProto ? String(forwardedProto).split(',')[0].trim() : (cfScheme || req.protocol || 'http');
  const forwardedHost = req.headers['x-forwarded-host'];
  const host = (forwardedHost ? String(forwardedHost).split(',')[0].trim() : req.get('host')) || 'api.gobeep.com.br';
  // Em produção (gobeep.com.br) ou quando o proxy externo usa HTTPS, SEMPRE force https://
  // para evitar que o navegador bloqueie os segmentos .ts por Mixed Content
  const proto = (/gobeep\.com\.br$/i.test(host.split(':')[0]) || rawProto === 'https' || req.secure) ? 'https' : 'http';
  const baseUrlHost = `${proto}://${host}`;
  const proxyBase = `${baseUrlHost}/api/stream-proxy.m3u8?url=`;

  const fetchOnce = (url, redirectsLeft) => new Promise((resolve, reject) => {
    let targetUrl;
    try {
      targetUrl = new URL(url);
    } catch (e) {
      return reject(e);
    }
    const client = targetUrl.protocol === 'https:' ? https : http;

    const options = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
        'Accept': '*/*',
        'Referer': targetUrl.origin + '/',
        'Origin': targetUrl.origin,
      },
      timeout: 15000,
    };

    const proxyReq = client.get(url, options, (proxyRes) => {
      // Segue redirect: alguns CDNs de IPTV respondem 302 para o arquivo real.
      if (proxyRes.statusCode >= 300 && proxyRes.statusCode < 400 && proxyRes.headers.location) {
        proxyRes.resume();
        if (redirectsLeft <= 0) return reject(new Error('too many redirects'));
        const next = new URL(proxyRes.headers.location, url).href;
        return resolve(fetchOnce(next, redirectsLeft - 1));
      }
      resolve({ proxyRes, targetUrl });
    });

    proxyReq.on('error', reject);
    proxyReq.on('timeout', () => proxyReq.destroy(new Error('timeout')));
  });

  // Descomprime o corpo quando o upstream manda gzip/deflate/br, mas o Node
  // não faz isso sozinho em pedidos manuais. Sem isso, o m3u8 chega ilegível
  // e o hls.js aborta com manifestParsingError.
  const readBody = (proxyRes) => new Promise((resolve, reject) => {
    const encoding = String(proxyRes.headers['content-encoding'] || '').toLowerCase();
    const stream =
      encoding === 'gzip' ? proxyRes.pipe(zlib.createGunzip()) :
      encoding === 'deflate' ? proxyRes.pipe(zlib.createInflate()) :
      encoding === 'br' ? proxyRes.pipe(zlib.createBrotliDecompress()) :
      proxyRes;

    const chunks = [];
    stream.on('data', c => chunks.push(c));
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
  });

  (async () => {
    const { proxyRes, targetUrl } = await fetchOnce(streamUrl, 5);
    const status = proxyRes.statusCode || 502;

    // Lê só o suficiente para decidir se é playlist. Streams de mídia pura
    // (ts/m4s) são repassados por pipe sem bufferar.
    const contentType = String(proxyRes.headers['content-type'] || '').toLowerCase();
    const looksLikePlaylist =
      contentType.includes('mpegurl') ||
      contentType.includes('application/x-mpegurl') ||
      /\.m3u8?(\?|$)/i.test(targetUrl.pathname + targetUrl.search);

    if (!looksLikePlaylist) {
      res.status(status);
      for (const [key, value] of Object.entries(proxyRes.headers)) {
        if (!['content-length', 'content-security-policy', 'transfer-encoding', 'connection'].includes(key.toLowerCase())) {
          res.setHeader(key, value);
        }
      }
      res.setHeader('Access-Control-Allow-Origin', '*');
      return proxyRes.pipe(res);
    }

    const body = await readBody(proxyRes);
    const text = body.toString('utf8');

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');

    // Propaga o status real do upstream. Devolver 200 com uma página de erro
    // dentro é o que gerava manifestParsingError "silencioso" no player.
    res.status(status);

    // Só reescreve quando o corpo realmente é uma playlist. Um 403/404 com
    // HTML precisa chegar ao cliente como erro, não como m3u8 corrompido.
    const isRealPlaylist = /^\s*#(EXTM3U|EXT-X-)/.test(text);
    if (status >= 200 && status < 300 && isRealPlaylist) {
      const rewritten = rewriteM3U8(text, targetUrl.origin, targetUrl.pathname, baseUrlHost);
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
      return res.send(rewritten);
    }

    // Erro do upstream (ou corpo que não é playlist): devolve o texto cru com
    // o status original para o cliente conseguir diagnosticar.
    res.setHeader('Content-Type', contentType || 'text/plain; charset=utf-8');
    res.send(text);
  })().catch(err => {
    const isTimeout = err && err.message === 'timeout';
    if (!res.headersSent) {
      res.status(isTimeout ? 504 : 502)
        .setHeader('Content-Type', 'text/plain; charset=utf-8')
        .send(isTimeout ? 'Stream timeout' : `Error fetching stream: ${err.message}`);
    } else {
      res.end();
    }
  });
});

const defaultConfig = {
  status: 'ok',
  tvVisibility: { chat: true, qrcode: true, banners: true, score: true },
  chat: { enabled: true, messages: [] },
  banners: [],
  channels: [],
  users: [],
  layouts: []
};

app.get('/admin/config', (req, res) => res.json(defaultConfig));
app.get('/admin/logs', (req, res) => res.json([]));
app.get('/admin/banners', (req, res) => res.json([]));

// Rota PÚBLICA de banners usada pela TV (TVHome.fetchActiveBanners).
// Retorna apenas os banners ativos, no formato da interface Banner do AppWeb.
const bannersPath = __dirname + '/banners.json';
app.get('/banners/active', (req, res) => {
  try {
    const raw = fs.existsSync(bannersPath) ? fs.readFileSync(bannersPath, 'utf8') : '[]';
    const banners = JSON.parse(raw || '[]');
    const active = Array.isArray(banners)
      ? banners.filter(b => b && b.active !== false && b.imageUrl)
      : [];
    res.json(active);
  } catch (e) {
    res.json([]);
  }
});

// Rota PÚBLICA de saldo Beepix usada pela TV (beepixService.fetchBeepixBalance).
// O cliente aceita número ou { balance | saldo }. Sem backend de contabilização,
// devolve 0 — o cliente persiste e degrada para o último valor conhecido.
app.get('/saldo', (req, res) => res.json({ saldo: 0 }));

const channelsPath = __dirname + '/channels.json';
app.get('/admin/channels', (req, res) => {
  const data = fs.readFileSync(channelsPath, 'utf8');
  res.json(JSON.parse(data || '[]'));
});

app.post('/admin/channels', (req, res) => {
  const channels = JSON.parse(fs.readFileSync(channelsPath, 'utf8') || '[]');
  const newChannel = { id: Date.now(), ...req.body };
  channels.push(newChannel);
  fs.writeFileSync(channelsPath, JSON.stringify(channels, null, 2));
  res.status(201).json(newChannel);
});

app.post('/admin/channels/toggle', (req, res) => {
  try {
    const { id, enabled } = req.body;
    const channels = JSON.parse(fs.readFileSync(channelsPath, 'utf8') || '[]');
    const updated = channels.map(c => String(c.id) === String(id) ? { ...c, enabled: !!enabled, active: !!enabled } : c);
    fs.writeFileSync(channelsPath, JSON.stringify(updated, null, 2));
    res.json({ ok: true, id, enabled: !!enabled });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/admin/channels/set-all', (req, res) => {
  try {
    const { enabled, group, ids } = req.body;
    const channels = JSON.parse(fs.readFileSync(channelsPath, 'utf8') || '[]');
    let updated;
    if (Array.isArray(ids) && ids.length > 0) {
      const idSet = new Set(ids.map(String));
      updated = channels.map(c => idSet.has(String(c.id)) ? { ...c, enabled: !!enabled, active: !!enabled } : c);
    } else if (group && group !== 'Todos') {
      updated = channels.map(c => (c.group === group || c.category === group) ? { ...c, enabled: !!enabled, active: !!enabled } : c);
    } else {
      updated = channels.map(c => ({ ...c, enabled: !!enabled, active: !!enabled }));
    }
    fs.writeFileSync(channelsPath, JSON.stringify(updated, null, 2));
    res.json({ ok: true, count: updated.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/admin/channels/test-streams', async (req, res) => {
  try {
    const { ids, autoFilter } = req.body || {};
    const channels = JSON.parse(fs.readFileSync(channelsPath, 'utf8') || '[]');
    
    const targets = (Array.isArray(ids) && ids.length > 0)
      ? channels.filter(c => ids.map(String).includes(String(c.id)))
      : channels;

    const checkUrl = (url) => new Promise((resolve) => {
      if (!url || !url.startsWith('http')) return resolve(false);
      try {
        const u = new URL(url);
        const client = u.protocol === 'https:' ? https : http;
        const request = client.get(url, {
          timeout: 3500,
          headers: { 'User-Agent': 'Mozilla/5.0 (SmartHub; SMART-TV; Linux/SmartTV)' }
        }, (response) => {
          const ok = response.statusCode >= 200 && response.statusCode < 400;
          response.destroy();
          resolve(ok);
        });
        request.on('timeout', () => { request.destroy(); resolve(false); });
        request.on('error', () => { resolve(false); });
      } catch {
        resolve(false);
      }
    });

    const BATCH = 60;
    const testResults = {};
    for (let i = 0; i < targets.length; i += BATCH) {
      const chunk = targets.slice(i, i + BATCH);
      const batchRes = await Promise.all(chunk.map(c => checkUrl(c.url)));
      chunk.forEach((c, idx) => {
        testResults[String(c.id)] = batchRes[idx];
      });
    }

    if (autoFilter) {
      const filtered = channels.map(c => testResults[String(c.id)] === false ? { ...c, enabled: false, active: false } : c);
      fs.writeFileSync(channelsPath, JSON.stringify(filtered, null, 2));
    }

    res.json({ ok: true, results: testResults });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Rota PÚBLICA de canais adaptada com Stream Proxy para URLs HTTP.
// O host do proxy vem do pedido: em dev aponta para localhost:3002 e em prod
// para api.gobeep.com.br. Assim um canal HTTP nunca é buscado direto pelo
// navegador (mixed content) e a mesma lógica vale nos dois ambientes.
app.get('/channels', (req, res) => {
  try {
    const data = fs.readFileSync(channelsPath, 'utf8');
    const channels = JSON.parse(data || '[]');
    const baseUrl = `${req.protocol}://${req.get('host')}`;

    const mapped = channels
      .filter(c => c.active !== false && c.enabled !== false)
      .map(c => {
        if (c.url && c.url.startsWith('http://')) {
          return { ...c, url: `${baseUrl}/api/stream-proxy.m3u8?url=${encodeURIComponent(c.url)}` };
        }
        return c;
      });

    // Listas M3U so entram para o destino pedido (app, web ou webos)
    const target = String(req.query.target || '');
    res.json(target ? [...mapped, ...m3u.listChannels(target, baseUrl)] : mapped);
  } catch (e) {
    res.json([]);
  }
});

app.get('/admin/users', (req, res) => res.json([]));
app.get('/admin/layouts', (req, res) => res.json([]));

app.get('/', (req, res) => res.json({ status: 'online', service: 'projeto-servidor' }));
app.get('/health', (req, res) => res.json({ status: 'OK', uptime: process.uptime() }));

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[projeto-servidor] Servidor rodando na porta ${PORT}`);
});