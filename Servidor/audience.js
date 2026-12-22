'use strict';
/**
 * Medicao de audiencia por amostragem (estilo "people meter").
 *
 * Cada TV do Beep (Android TV, web e LG) e um aparelho da amostra. A TV envia "audience_ping"
 * a cada 30 s e na troca de canal: id anonimo do aparelho, emissora, logo, categoria, plataforma e estado.
 * O servidor guarda so o ultimo estado de cada aparelho e, a cada minuto, grava uma amostra agregada.
 *
 * Privacidade: o IP nao e guardado. Ele so serve para estimar a cidade numa base offline (GeoLite2,
 * via geoip-lite), sem enviar o IP a terceiros. O id do aparelho e aleatorio e o painel mostra so o inicio dele.
 *
 * Metricas (por minuto):
 * - amostra ativa: aparelhos com o app aberto (assistindo ou nos menus);
 * - audiencia da emissora (rat%): aparelhos na emissora / amostra ativa;
 * - share (shr%): aparelhos na emissora / aparelhos assistindo algum canal;
 * - projecao: rat% x universo (domicilios), quando o universo e configurado no painel.
 */
const fs = require('fs');
const path = require('path');
const https = require('https');

let geoip = null;
try { geoip = require('geoip-lite'); } catch (e) { console.warn('[audiencia] geoip-lite ausente: sem localizacao'); }

const DIR = __dirname;
const SAMPLES = path.join(DIR, 'audience_samples.jsonl');
const CFG = path.join(DIR, 'audience_config.json');
const ACTIVE_MS = 75 * 1000;          // sem ping ha mais que isso: aparelho fora da amostra
const KEEP_MIN = 24 * 60;             // historico em memoria: 24 h
const ID_RE = /^[a-z0-9]{8,40}$/i;
const PLATS = new Set(['androidtv', 'web', 'lgtv', 'outro']);

const devices = new Map();            // id -> estado atual
const geoCache = new Map();           // ip -> local (so em memoria)
let samples = [];                     // amostras por minuto
let cfg = { universe: 0 };
let serverGeo = null;                 // local do proprio servidor (para TVs na rede local)

try { cfg = { ...cfg, ...JSON.parse(fs.readFileSync(CFG, 'utf8')) }; } catch (e) { /* padrao */ }
try {
  const since = Date.now() - KEEP_MIN * 60000;
  samples = fs.readFileSync(SAMPLES, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } })
    .filter((s) => s && s.t >= since);
} catch (e) { /* sem historico */ }

const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
const isPrivate = (ip) => !ip || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|fc|fd|fe80)/i.test(ip);

function lookup(ip) {
  if (!geoip || !ip) return null;
  const g = geoip.lookup(ip);
  if (!g || !g.ll) return null;
  return { city: g.city || '', region: g.region || '', country: g.country || '', lat: g.ll[0], lon: g.ll[1] };
}

// IP publico do servidor (consulta unica), para localizar TVs que estao na mesma rede local
function loadServerGeo() {
  https.get('https://api.ipify.org', { timeout: 8000 }, (r) => {
    let s = ''; r.on('data', (d) => { s += d; });
    r.on('end', () => { const ip = s.trim(); if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) serverGeo = lookup(ip); });
  }).on('error', () => {});
}
loadServerGeo(); setInterval(loadServerGeo, 6 * 3600 * 1000).unref();

function clientIp(socket) {
  const h = socket.handshake || {};
  const xf = h.headers && (h.headers['x-forwarded-for'] || h.headers['x-real-ip']);
  let ip = (xf ? String(xf).split(',')[0] : h.address || '').trim();
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  return ip;
}

function geoOf(socket) {
  const ip = clientIp(socket);
  if (isPrivate(ip)) return serverGeo ? { ...serverGeo, local: true } : null;
  if (geoCache.has(ip)) return geoCache.get(ip);
  const g = lookup(ip);
  if (geoCache.size > 20000) geoCache.clear();
  geoCache.set(ip, g);
  return g;
}

// Cidade definida no painel para um aparelho (tem prioridade sobre a deteccao por IP)
function overrideOf(id) {
  const o = (cfg.overrides || {})[id];
  if (!o) return null;
  return { city: o.city || '', region: o.region || '', country: o.country || 'Brasil', lat: o.lat, lon: o.lon, local: false, manual: true };
}

function onPing(socket, d) {
  if (!d || typeof d !== 'object' || !ID_RE.test(d.dev || '')) return;
  const now = Date.now();
  const id = String(d.dev).toLowerCase();
  const prev = devices.get(id);
  const st = d.st === 'watching' && d.ch ? 'watching' : (d.st === 'off' ? 'off' : 'menu');
  if (st === 'off') { devices.delete(id); return; }
  const ch = st === 'watching' ? clip(d.ch, 120) : '';
  devices.set(id, {
    id,
    ch,
    logo: st === 'watching' ? clip(d.logo, 400) : '',
    cat: st === 'watching' ? clip(d.cat, 60) : '',
    plat: PLATS.has(d.plat) ? d.plat : 'outro',
    st,
    since: prev && prev.ch === ch && prev.st === st ? prev.since : now,
    seen: now,
    geo: overrideOf(id) || ((prev && prev.geo && !prev.geo.manual && prev.sock === socket.id) ? prev.geo : geoOf(socket)),
    sock: socket.id,
  });
}

function active(now = Date.now()) {
  const out = [];
  for (const [id, d] of devices) {
    if (now - d.seen > ACTIVE_MS) { devices.delete(id); continue; }
    out.push(d);
  }
  return out;
}

const cityKey = (g) => (g ? [g.city || '?', g.region, g.country].join('|') : 'desconhecida');

function snapshot() {
  const now = Date.now();
  const list = active(now);
  const watching = list.filter((d) => d.st === 'watching');
  const byCh = new Map();
  for (const d of watching) {
    let c = byCh.get(d.ch);
    if (!c) { c = { name: d.ch, logo: d.logo, cat: d.cat, viewers: 0 }; byCh.set(d.ch, c); }
    c.viewers++; if (!c.logo && d.logo) c.logo = d.logo;
  }
  const n = list.length; const w = watching.length;
  const channels = [...byCh.values()].map((c) => ({
    ...c,
    rating: n ? +(100 * c.viewers / n).toFixed(2) : 0,
    share: w ? +(100 * c.viewers / w).toFixed(2) : 0,
    projected: cfg.universe && n ? Math.round(cfg.universe * c.viewers / n) : null,
  })).sort((a, b) => b.viewers - a.viewers || a.name.localeCompare(b.name));
  const byCity = new Map();
  for (const d of list) {
    const k = cityKey(d.geo);
    let c = byCity.get(k);
    if (!c) {
      c = { city: d.geo ? (d.geo.city || 'Cidade nao identificada') : 'Localizacao desconhecida', region: d.geo ? d.geo.region : '', country: d.geo ? d.geo.country : '',
        lat: d.geo ? d.geo.lat : null, lon: d.geo ? d.geo.lon : null, devices: 0, watching: 0, top: {} };
      byCity.set(k, c);
    }
    c.devices++;
    if (d.st === 'watching') { c.watching++; c.top[d.ch] = (c.top[d.ch] || 0) + 1; }
  }
  const cities = [...byCity.values()].map((c) => {
    const t = Object.entries(c.top).sort((a, b) => b[1] - a[1])[0];
    return { city: c.city, region: c.region, country: c.country, lat: c.lat, lon: c.lon, devices: c.devices, watching: c.watching, topChannel: t ? t[0] : null };
  }).sort((a, b) => b.devices - a.devices);
  const plats = {};
  for (const d of list) plats[d.plat] = (plats[d.plat] || 0) + 1;
  return {
    at: now,
    sample: { active: n, watching: w, menu: n - w, tvOnPct: n ? +(100 * w / n).toFixed(1) : 0 },
    universe: cfg.universe || 0,
    channels,
    cities,
    platforms: plats,
    devices: list.sort((a, b) => b.seen - a.seen).slice(0, 200).map((d) => ({
      id: d.id.slice(0, 6), key: d.id, manual: !!(d.geo && d.geo.manual), ch: d.ch || null, st: d.st, plat: d.plat,
      city: d.geo ? [d.geo.city, d.geo.region].filter(Boolean).join(' - ') || d.geo.country : null,
      sinceSec: Math.round((now - d.since) / 1000),
    })),
  };
}

// amostra por minuto (no inicio de cada minuto)
function takeSample() {
  const s = snapshot();
  const top = {};
  for (const c of s.channels) top[c.name] = c.viewers;
  const logos = {};
  for (const c of s.channels.slice(0, 30)) if (c.logo) logos[c.name] = c.logo;
  const row = { t: Math.floor(s.at / 60000) * 60000, active: s.sample.active, watching: s.sample.watching, ch: top, logos };
  samples.push(row);
  const since = Date.now() - KEEP_MIN * 60000;
  while (samples.length && samples[0].t < since) samples.shift();
  if (row.active > 0) fs.appendFile(SAMPLES, JSON.stringify(row) + '\n', () => {});
}
function scheduleSample() {
  const ms = 60000 - (Date.now() % 60000) + 200;
  setTimeout(() => { try { takeSample(); } catch (e) { console.warn('[audiencia] amostra falhou', e.message); } scheduleSample(); }, ms).unref();
}
scheduleSample();

/** Resumo de um periodo: audiencia media (aparelhos por minuto), share, alcance aproximado e minutos assistidos. */
function summary(minutes) {
  const since = Date.now() - minutes * 60000;
  const rows = samples.filter((r) => r.t >= since);
  const per = new Map(); let sumActive = 0; let sumWatching = 0;
  const logos = {};
  for (const r of rows) {
    sumActive += r.active; sumWatching += r.watching;
    Object.assign(logos, r.logos || {});
    for (const [ch, v] of Object.entries(r.ch || {})) {
      const p = per.get(ch) || { name: ch, minutes: 0, peak: 0 };
      p.minutes += v; p.peak = Math.max(p.peak, v); per.set(ch, p);
    }
  }
  const nMin = rows.length || 1;
  const channels = [...per.values()].map((p) => ({
    name: p.name, logo: logos[p.name] || '',
    avgViewers: +(p.minutes / nMin).toFixed(2),
    rating: sumActive ? +(100 * p.minutes / sumActive).toFixed(2) : 0,
    share: sumWatching ? +(100 * p.minutes / sumWatching).toFixed(2) : 0,
    minutesWatched: p.minutes, peak: p.peak,
  })).sort((a, b) => b.minutesWatched - a.minutesWatched);
  return { minutes, samples: rows.length, avgActive: +(sumActive / nMin).toFixed(2), avgWatching: +(sumWatching / nMin).toFixed(2), channels };
}

module.exports = function mount(app, io) {
  io.on('connection', (socket) => {
    socket.on('audience_ping', (d) => { try { onPing(socket, d); } catch (e) { /* ignora */ } });
    socket.on('disconnect', () => {
      for (const [id, d] of devices) if (d.sock === socket.id) devices.delete(id);
    });
  });

  // publico (mapa do app): so canal e total, sem aparelho nem localizacao
  app.get('/api/onair', (req, res) => {
    const s = snapshot();
    res.json({ watching: s.sample.watching, channels: s.channels.map((c) => ({ name: c.name, cat: c.cat, viewers: c.viewers })) });
  });

  app.get('/api/audience/live', (req, res) => res.json(snapshot()));

  // Painel da emissora (rádio ou TV): mesma medição, para conta corp de emissora. Sem lista de aparelhos.
  const accounts = require('./accounts');
  const contaEmissora = (req) => {
    const h = req.headers.authorization || '';
    const u = accounts.verify(h.startsWith('Bearer ') ? h.slice(7) : '');
    return !!(u && u.corp && (u.corp.panel === 'radio' || u.corp.panel === 'tv'));
  };
  app.get('/api/emissora/audience/live', (req, res) => {
    if (!contaEmissora(req)) return res.status(403).json({ error: 'conta de emissora necessaria' });
    const { devices, ...resto } = snapshot();
    res.json(resto);
  });
  app.get('/api/emissora/audience/history', (req, res) => {
    if (!contaEmissora(req)) return res.status(403).json({ error: 'conta de emissora necessaria' });
    const min = Math.max(5, Math.min(KEEP_MIN, parseInt(req.query.min, 10) || 60));
    const since = Date.now() - min * 60000;
    res.json({ min, rows: samples.filter((r) => r.t >= since).map((r) => ({ t: r.t, active: r.active, watching: r.watching, ch: r.ch })) });
  });

  app.get('/api/audience/history', (req, res) => {
    const min = Math.max(5, Math.min(KEEP_MIN, parseInt(req.query.min, 10) || 60));
    const since = Date.now() - min * 60000;
    res.json({ min, rows: samples.filter((r) => r.t >= since).map((r) => ({ t: r.t, active: r.active, watching: r.watching, ch: r.ch })) });
  });

  app.get('/api/audience/summary', (req, res) => {
    const min = Math.max(5, Math.min(KEEP_MIN, parseInt(req.query.min, 10) || 60));
    res.json(summary(min));
  });

  app.get('/admin/audience/config', (req, res) => res.json(cfg));
  app.post('/admin/audience/config', (req, res) => {
    const u = parseInt((req.body || {}).universe, 10);
    cfg.universe = Number.isFinite(u) && u >= 0 ? Math.min(u, 1e9) : 0;
    fs.writeFile(CFG, JSON.stringify(cfg, null, 2), () => {});
    res.json(cfg);
  });

  // ajusta a cidade de um aparelho (ou volta para a deteccao automatica)
  app.post('/admin/audience/device-city', (req, res) => {
    const b = req.body || {};
    const id = String(b.id || '').toLowerCase();
    if (!ID_RE.test(id)) return res.status(400).json({ error: 'aparelho invalido' });
    cfg.overrides = cfg.overrides || {};
    if (b.clear) {
      delete cfg.overrides[id];
    } else {
      const lat = parseFloat(b.lat), lon = parseFloat(b.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return res.status(400).json({ error: 'coordenadas invalidas' });
      cfg.overrides[id] = { city: clip(b.city, 80) || 'Local definido', region: clip(b.region, 40), country: clip(b.country, 40) || 'Brasil', lat, lon };
    }
    fs.writeFile(CFG, JSON.stringify(cfg, null, 2), () => {});
    const d = devices.get(id);
    if (d) d.geo = b.clear ? null : overrideOf(id);
    res.json({ ok: true, manual: !b.clear });
  });

  console.log('[audiencia] medicao ativa (amostra por minuto)');
};

module.exports.snapshot = snapshot;
