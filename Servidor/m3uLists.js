// Listas M3U do Painel Gerencial. Ficam no servidor (m3u_lists.json) e aparecem em
// /channels?target=... somente nos destinos escolhidos em cada lista:
//   app   = grade do app mobile
//   web   = pagina /tv do site
//   webos = app da TV (IPK webOS)
// Sem ?target, /channels devolve so os canais de sempre (clientes antigos nao mudam).
const fs = require('fs');
const path = require('path');
const express = require('express');

const FILE = path.join(__dirname, 'm3u_lists.json');
const TARGETS = ['app', 'web', 'webos'];
const DEFAULT_GROUP = 'Listas M3U';
const MAX_DOWNLOAD = 20 * 1024 * 1024;
const MAX_CHANNELS = 10000;

let lists = load();

function load() {
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, 'utf8') || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch (e) {
    return [];
  }
}

function save() {
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(lists, null, 2));
  fs.renameSync(tmp, FILE);
}

/** Primeira virgula fora de aspas separa os atributos do nome. */
function splitExtinf(line) {
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line.charAt(i);
    if (ch === '"') inQuote = !inQuote;
    else if (ch === ',' && !inQuote) return [line.slice(0, i), line.slice(i + 1)];
  }
  return [line, ''];
}

/** Quebra o texto .m3u em canais. Ignora linhas que nao sao URL http(s). */
function parseM3u(text) {
  const out = [];
  let pending = null;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (/^#extinf:/i.test(line)) {
      const [attrs, name] = splitExtinf(line);
      const logo = (attrs.match(/tvg-logo="([^"]*)"/) || [])[1] || '';
      const group = (attrs.match(/group-title="([^"]*)"/) || [])[1] || '';
      pending = { name: name.trim(), url: '', group: group.split(';')[0].trim() || DEFAULT_GROUP, logo };
    } else if (line.charAt(0) !== '#') {
      if (pending && pending.name && /^https?:\/\//i.test(line)) {
        pending.url = line;
        out.push(pending);
      }
      pending = null;
    }
  }
  return out.slice(0, MAX_CHANNELS);
}

function normTargets(v) {
  const arr = Array.isArray(v) ? v : [];
  return [...new Set(arr.map(String).filter((t) => TARGETS.includes(t)))];
}

function nameFromUrl(url) {
  try {
    const u = new URL(url);
    return u.pathname.split('/').filter(Boolean).pop() || u.hostname;
  } catch (e) {
    return 'Lista M3U';
  }
}

function summary(l) {
  return { id: l.id, name: l.name, url: l.url, addedAt: l.addedAt, count: l.channels.length, targets: l.targets, enabled: l.enabled !== false };
}

async function download(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'BeepApp-Admin/1.0' } });
    if (!r.ok) throw new Error(`A URL respondeu ${r.status}.`);
    const text = await r.text();
    if (text.length > MAX_DOWNLOAD) throw new Error('Lista grande demais (mais de 20 MB).');
    return text;
  } catch (e) {
    if (e.message && e.message.startsWith('A URL') || e.message.startsWith('Lista grande')) throw e;
    throw new Error('Nao consegui baixar a URL. Confira o endereco ou cole o conteudo.');
  } finally {
    clearTimeout(timer);
  }
}

/** Canais das listas escolhidas para um destino, no mesmo formato de /channels. */
function listChannels(target, baseUrl) {
  const out = [];
  for (const l of lists) {
    if (l.enabled === false) continue; // lista desligada no painel
    if (!Array.isArray(l.targets) || !l.targets.includes(target)) continue;
    for (const c of l.channels) {
      if (c.enabled === false) continue; // canal desligado na lista
      let url = c.url;
      // app e TV webOS tocam http direto na origem (sem o salto pelo servidor).
      // /tv do site e uma pagina https, entao la o http continua pelo proxy.
      const direct = target === 'app' || target === 'webos';
      if (url.startsWith('http://') && !direct) url = `${baseUrl}/api/stream-proxy.m3u8?url=${encodeURIComponent(url)}`;
      // Categoria propria "Lista M3U · <nome>": fica separada das categorias do projeto (que vem antes na grade)
      const cat = `Lista M3U · ${l.name}`;
      out.push({ name: c.name, url, group: cat, category: cat, logo: c.logo, active: true, enabled: true, source: 'm3u', listId: l.id });
    }
  }
  return out;
}

/* ---- Teste de canais das listas (em segundo plano, sem desligar nada) ---- */
const TEST_CONCURRENCY = 40;
const TEST_TIMEOUT_MS = 4000;
const testResults = new Map(); // "listId:index" -> { ok, at }
let testJob = { running: false, total: 0, done: 0, ok: 0, fail: 0, startedAt: 0, finishedAt: 0 };

async function checkUrl(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TEST_TIMEOUT_MS);
  try {
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (SmartHub; SMART-TV; Linux/SmartTV)' },
    });
    const ok = r.status >= 200 && r.status < 400;
    try { if (r.body && r.body.cancel) r.body.cancel(); } catch (e) { /* ignora */ }
    return ok;
  } catch (e) {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function runTest(listIds) {
  const items = [];
  for (const l of lists) {
    if (listIds.length && !listIds.includes(l.id)) continue;
    l.channels.forEach((c, index) => items.push({ l, c, index }));
  }
  testJob = { running: true, total: items.length, done: 0, ok: 0, fail: 0, startedAt: Date.now(), finishedAt: 0 };
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const it = items[next++];
      const ok = await checkUrl(it.c.url);
      testResults.set(`${it.l.id}:${it.index}`, { ok, at: Date.now() });
      testJob.done++;
      if (ok) testJob.ok++; else testJob.fail++;
    }
  };
  await Promise.all(Array.from({ length: TEST_CONCURRENCY }, worker));
  testJob.running = false;
  testJob.finishedAt = Date.now();
}

function mount(app) {
  app.get('/admin/m3u', (req, res) => res.json(lists.map(summary)));

  // Inicia o teste das listas (todas, ou só a listId). Não desliga canais.
  app.post('/admin/m3u/test', (req, res) => {
    if (testJob.running) return res.status(409).json({ error: 'Já existe um teste em andamento.' });
    const { listId } = req.body || {};
    const ids = listId ? [String(listId)] : [];
    const total = lists.filter((l) => !ids.length || ids.includes(l.id)).reduce((n, l) => n + l.channels.length, 0);
    if (!total) return res.status(400).json({ error: 'Nenhum canal para testar.' });
    runTest(ids); // em segundo plano
    res.json({ started: true, total });
  });

  // Progresso do teste
  app.get('/admin/m3u/test', (req, res) => res.json(testJob));

  // Desliga os canais de uma lista que falharam no último teste
  app.post('/admin/m3u/channels-off-failed', (req, res) => {
    const item = lists.find((l) => l.id === String((req.body || {}).listId));
    if (!item) return res.status(404).json({ error: 'Lista nao encontrada.' });
    let count = 0;
    item.channels.forEach((c, index) => {
      const r = testResults.get(`${item.id}:${index}`);
      if (r && r.ok === false && c.enabled !== false) { c.enabled = false; count++; }
    });
    save();
    res.json({ ok: true, count });
  });

  // Canais das listas ligadas, para o bloco de leitura na aba Canais IPTV do painel
  app.get('/admin/m3u/channels', (req, res) => {
    const out = [];
    for (const l of lists) {
      if (l.enabled === false) continue;
      l.channels.forEach((c, index) => out.push({
        name: c.name, logo: c.logo, group: c.group, listId: l.id, listName: l.name,
        index, enabled: c.enabled !== false,
        ok: testResults.has(`${l.id}:${index}`) ? testResults.get(`${l.id}:${index}`).ok : null,
      }));
    }
    res.json(out);
  });

  // Liga ou desliga um canal de uma lista (index = posicao na lista)
  app.post('/admin/m3u/channel', (req, res) => {
    const { listId, index, enabled } = req.body || {};
    const item = lists.find((l) => l.id === String(listId));
    if (!item) return res.status(404).json({ error: 'Lista nao encontrada.' });
    const ch = item.channels[Number(index)];
    if (!ch) return res.status(404).json({ error: 'Canal nao encontrado.' });
    ch.enabled = !!enabled;
    save();
    res.json({ ok: true, enabled: ch.enabled });
  });

  // Liga ou desliga todos os canais de uma lista
  app.post('/admin/m3u/channels-all', (req, res) => {
    const { listId, enabled } = req.body || {};
    const item = lists.find((l) => l.id === String(listId));
    if (!item) return res.status(404).json({ error: 'Lista nao encontrada.' });
    item.channels.forEach((c) => { c.enabled = !!enabled; });
    save();
    res.json({ ok: true, count: item.channels.length });
  });

  app.post('/admin/m3u', async (req, res) => {
    try {
      const b = req.body || {};
      const url = String(b.url || '').trim();
      let text = String(b.content || '').trim();
      if (!text) {
        if (!/^https?:\/\//i.test(url)) return res.status(400).json({ error: 'Informe uma URL http(s) ou cole o conteudo da lista.' });
        text = await download(url);
      }
      const channels = parseM3u(text);
      if (!channels.length) return res.status(400).json({ error: 'Nenhum canal encontrado (precisa ser .m3u com #EXTINF).' });
      const item = {
        id: 'm3u' + Date.now().toString(36),
        name: String(b.name || '').trim() || (url ? nameFromUrl(url) : 'Lista colada'),
        url,
        addedAt: Date.now(),
        targets: normTargets(b.targets),
        channels,
      };
      lists.push(item);
      save();
      res.status(201).json(summary(item));
    } catch (e) {
      res.status(400).json({ error: e.message || 'Falha ao importar.' });
    }
  });

  app.post('/admin/m3u/targets', (req, res) => {
    const { id, targets } = req.body || {};
    const item = lists.find((l) => l.id === String(id));
    if (!item) return res.status(404).json({ error: 'Lista nao encontrada.' });
    item.targets = normTargets(targets);
    save();
    res.json(summary(item));
  });

  app.post('/admin/m3u/rename', (req, res) => {
    const { id, name } = req.body || {};
    const item = lists.find((l) => l.id === String(id));
    if (!item) return res.status(404).json({ error: 'Lista nao encontrada.' });
    const clean = String(name || '').trim().slice(0, 120);
    if (!clean) return res.status(400).json({ error: 'Digite um nome para a lista.' });
    item.name = clean;
    save();
    res.json(summary(item));
  });

  app.post('/admin/m3u/enabled', (req, res) => {
    const { id, enabled } = req.body || {};
    const item = lists.find((l) => l.id === String(id));
    if (!item) return res.status(404).json({ error: 'Lista nao encontrada.' });
    item.enabled = !!enabled;
    save();
    res.json(summary(item));
  });

  app.post('/admin/m3u/refresh', async (req, res) => {
    try {
      const item = lists.find((l) => l.id === String((req.body || {}).id));
      if (!item) return res.status(404).json({ error: 'Lista nao encontrada.' });
      if (!item.url) return res.status(400).json({ error: 'Essa lista foi colada, nao tem URL para atualizar.' });
      const channels = parseM3u(await download(item.url));
      if (!channels.length) return res.status(400).json({ error: 'A nova versao nao tem canais. Lista mantida.' });
      item.channels = channels;
      for (const k of [...testResults.keys()]) if (k.startsWith(item.id + ':')) testResults.delete(k);
      save();
      res.json(summary(item));
    } catch (e) {
      res.status(400).json({ error: e.message || 'Falha ao atualizar.' });
    }
  });

  app.delete('/admin/m3u/:id', (req, res) => {
    const before = lists.length;
    lists = lists.filter((l) => l.id !== req.params.id);
    if (lists.length === before) return res.status(404).json({ error: 'Lista nao encontrada.' });
    save();
    res.json({ ok: true });
  });
}

module.exports = { mount, listChannels, parseM3u, TARGETS };
