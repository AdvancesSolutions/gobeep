/* Lista de espera do lançamento: só o cadastro público (POST /api/waitlist).
   Leitura e CSV ficam para o admin com login. */
const fs = require('fs');
const path = require('path');
const express = require('express');
const mailer = require('./mailer');

const DIGEST_TO = 'contato@gobeep.com.br'; // resumo diário dos cadastros novos
const DIGEST_HOUR = 8; // horário de Brasília

module.exports = function mount(app, dir = __dirname) {
  const FILE = path.join(dir, 'waitlist.json');
  const DIGEST_FILE = path.join(dir, 'waitlist-digest.json');
  const read = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { return []; } };
  const save = (l) => fs.writeFileSync(FILE, JSON.stringify(l, null, 2));

  // resumo diário: manda os cadastros novos desde o último envio, uma vez por dia às 8h de Brasília
  const readDigest = () => { try { return JSON.parse(fs.readFileSync(DIGEST_FILE, 'utf8')); } catch (e) { return null; } };
  const brNow = () => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false,
    }).formatToParts(new Date()).map((p) => [p.type, p.value]));
    return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) % 24 };
  };
  let digestRunning = false;
  const sendDigest = async () => {
    if (digestRunning || !mailer.ready()) return;
    const { day, hour } = brNow();
    if (hour < DIGEST_HOUR) return;
    const state = readDigest();
    if (state && state.lastDay === day) return;
    const list = read();
    // primeira execução: começa do total atual, para não mandar a lista inteira de uma vez
    if (!state) { fs.writeFileSync(DIGEST_FILE, JSON.stringify({ lastDay: day, sentUpTo: list.length })); return; }
    const from = Math.min(state.sentUpTo || 0, list.length);
    const fresh = list.slice(from);
    digestRunning = true;
    try {
      if (fresh.length) {
        const lines = fresh.map((x) => `- ${x.name} <${x.email}>${x.phone ? ' tel ' + x.phone : ''} (${x.at})`).join('\n');
        await mailer.send({
          to: DIGEST_TO,
          subject: `Lista de espera Beep: ${fresh.length} cadastro(s) novo(s)`,
          text: `Cadastros novos desde o último resumo (total na lista: ${list.length}):\n\n${lines}\n`,
        });
      }
      fs.writeFileSync(DIGEST_FILE, JSON.stringify({ lastDay: day, sentUpTo: list.length }));
    } catch (e) {
      console.error('[lista de espera] falha no resumo diário:', e.code || e.message);
    } finally { digestRunning = false; }
  };
  setInterval(() => { sendDigest(); }, 5 * 60 * 1000).unref();
  const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const hits = new Map();
  const tooMany = (ip) => {
    const now = Date.now();
    const l = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
    l.push(now); hits.set(ip, l);
    return l.length > 10;
  };

  app.post('/api/waitlist', express.json({ limit: '4kb' }), (req, res) => {
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    if (tooMany(ip)) return res.status(429).json({ error: 'Muitas tentativas. Tente de novo em alguns minutos.' });
    const b = req.body || {};
    const name = clean(b.name, 80);
    const email = clean(b.email, 120).toLowerCase();
    const phone = clean(b.phone, 20).replace(/\D/g, '');
    if (name.length < 2) return res.status(400).json({ error: 'Informe seu nome.' });
    if (!EMAIL.test(email)) return res.status(400).json({ error: 'Informe um e-mail válido.' });
    if (phone && (phone.length < 10 || phone.length > 13)) return res.status(400).json({ error: 'Telefone inválido.' });
    if (b.consent !== true) return res.status(400).json({ error: 'Aceite o contato para entrar na lista.' });
    const list = read();
    if (list.some((x) => x.email === email)) return res.json({ ok: true });
    list.push({ id: Date.now().toString(36), name, email, phone, at: new Date().toISOString() });
    save(list);
    res.json({ ok: true });
  });
};
