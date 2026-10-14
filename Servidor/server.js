const fs = require("fs");
const express = require('express');
const http = require('http');
const https = require('https');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3002;
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

io.on('connection', (socket) => {
  console.log(`[Socket.IO] Cliente conectado: ${socket.id}`);
  socket.on('disconnect', () => console.log(`[Socket.IO] Cliente desconectado: ${socket.id}`));
});

function rewriteM3U8(content, origin, pathname) {
  const baseUrl = origin + pathname.substring(0, pathname.lastIndexOf('/') + 1);
  const proxyBase = `https://api.gobeep.com.br/api/stream-proxy?url=`;
  
  return content.split('\n').map(line => {
    const trimmed = line.trim();
    if (trimmed.startsWith('#') || trimmed === '') return line;
    if (trimmed.match(/^https?:\/\//)) {
      return proxyBase + encodeURIComponent(trimmed);
    }
    const absoluteUrl = new URL(trimmed, baseUrl).href;
    return proxyBase + encodeURIComponent(absoluteUrl);
  }).join('\n');
}

// Proxy HLS / Stream M3U8 para converter URLs HTTP em HTTPS (evita bloqueio de Mixed Content)
app.get('/api/stream-proxy', (req, res) => {
  const streamUrl = req.query.url;
  if (!streamUrl) return res.status(400).send('URL missing');

  try {
    const targetUrl = new URL(streamUrl);
    const client = targetUrl.protocol === 'https:' ? https : http;

    const options = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': '*/*',
        'Referer': targetUrl.origin
      },
      timeout: 15000
    };

    const proxyReq = client.get(streamUrl, options, (proxyRes) => {
      const contentType = proxyRes.headers['content-type'] || '';
      const isM3U8 = contentType.includes('mpegurl') || streamUrl.includes('.m3u8');
      
      if (isM3U8) {
        let body = '';
        proxyRes.on('data', chunk => body += chunk);
        proxyRes.on('end', () => {
          const rewritten = rewriteM3U8(body, targetUrl.origin, targetUrl.pathname);
          res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', '*');
          res.send(rewritten);
        });
      } else {
        res.status(proxyRes.statusCode);
        for (const [key, value] of Object.entries(proxyRes.headers)) {
          if (!['content-length', 'content-security-policy'].includes(key.toLowerCase())) {
            res.setHeader(key, value);
          }
        }
        res.setHeader('Access-Control-Allow-Origin', '*');
        proxyRes.pipe(res);
      }
    });

    proxyReq.on('error', (err) => {
      if (!res.headersSent) res.status(502).send('Error fetching stream');
    });

    proxyReq.on('timeout', () => {
      proxyReq.destroy();
      if (!res.headersSent) res.status(504).send('Stream timeout');
    });
  } catch (err) {
    res.status(400).send('Invalid URL');
  }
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

    const BATCH = 25;
    const testResults = {};
    for (let i = 0; i < targets.length; i += BATCH) {
      const chunk = targets.slice(i, i + BATCH);
      const batchRes = await Promise.all(chunk.map(c => checkUrl(c.url)));
      chunk.forEach((c, idx) => {
        testResults[String(c.id)] = batchRes[idx];
      });
    }

    let onlineCount = 0;
    let offlineCount = 0;
    Object.values(testResults).forEach(ok => { if (ok) onlineCount++; else offlineCount++; });

    if (autoFilter) {
      const updated = channels.map(c => {
        if (testResults[String(c.id)] !== undefined) {
          const isOk = testResults[String(c.id)];
          return { ...c, enabled: isOk, active: isOk };
        }
        return c;
      });
      fs.writeFileSync(channelsPath, JSON.stringify(updated, null, 2));
    }

    res.json({
      ok: true,
      total: targets.length,
      onlineCount,
      offlineCount,
      autoFiltered: !!autoFilter
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Rota PÚBLICA de canais adaptada com Stream Proxy para URLs HTTP
app.get('/channels', (req, res) => {
  try {
    const data = fs.readFileSync(channelsPath, 'utf8');
    const channels = JSON.parse(data || '[]');
    const baseUrl = 'https://api.gobeep.com.br';

    const mapped = channels
      .filter(c => c.active !== false && c.enabled !== false)
      .map(c => {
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

app.get('/admin/users', (req, res) => res.json([]));
app.get('/admin/layouts', (req, res) => res.json([]));

app.get('/', (req, res) => res.json({ status: 'online', service: 'projeto-servidor' }));
app.get('/health', (req, res) => res.json({ status: 'OK', uptime: process.uptime() }));

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[projeto-servidor] Servidor rodando na porta ${PORT}`);
});