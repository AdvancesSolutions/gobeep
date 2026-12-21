/* Lista de espera do lançamento: só o cadastro público (POST /api/waitlist).
   Leitura e CSV ficam para o admin com login. */
const fs = require('fs');
const path = require('path');
const express = require('express');

module.exports = function mount(app, dir = __dirname) {
  const FILE = path.join(dir, 'waitlist.json');
  const read = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { return []; } };
  const save = (l) => fs.writeFileSync(FILE, JSON.stringify(l, null, 2));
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
