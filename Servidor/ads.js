/* Publicidade ao vivo no player: o painel (admin) coloca no ar; os players leem /api/ads/active. */
const fs = require('fs');
const path = require('path');
const express = require('express');

module.exports = function mount(app, dir = __dirname) {
  const FILE = path.join(dir, 'ads.json');
  const IMG = path.join(dir, 'ads_img');
  const TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
  const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
  const layouts = () => read(path.join(dir, 'layouts.json'), []);
  const active = () => read(FILE, []);
  const save = (l) => fs.writeFileSync(FILE, JSON.stringify(l, null, 2));
  const resizes = (l) => !!(l && l.videoCss && l.videoCss.width && l.videoCss.width !== '100%');
  const view = () => {
    const all = layouts();
    return active().map((a) => ({ ...a, layoutDef: all.find((l) => l.id === a.layout) })).filter((a) => a.layoutDef);
  };

  app.get('/api/ads/active', (req, res) => { res.set('Cache-Control', 'no-store'); res.json(view()); });
  app.use('/api/ads/img', express.static(IMG, { maxAge: '1d', fallthrough: false }));

  app.get('/admin/ads', (req, res) => res.json({ layouts: layouts(), active: view() }));
  app.post('/admin/ads', express.json({ limit: '5mb' }), (req, res) => {
    const { layout, imageUrl, imageData, linkUrl } = req.body || {};
    const def = layouts().find((l) => l.id === layout);
    if (!def) return res.status(400).json({ error: 'Escolha um formato.' });
    let url = String(imageUrl || '').trim();
    if (imageData) {
      const m = /^data:([a-z/]+);base64,(.+)$/.exec(String(imageData));
      if (!m || !TYPES[m[1]]) return res.status(400).json({ error: 'Use uma imagem PNG, JPG, WEBP ou GIF.' });
      const buf = Buffer.from(m[2], 'base64');
      if (buf.length > 3 * 1024 * 1024) return res.status(400).json({ error: 'A imagem passa de 3 MB.' });
      fs.mkdirSync(IMG, { recursive: true });
      const name = `${Date.now().toString(36)}.${TYPES[m[1]]}`;
      fs.writeFileSync(path.join(IMG, name), buf);
      url = `https://${req.get('host')}/api/ads/img/${name}`;
    }
    if (!/^https:\/\/[^\s"'<>]+$/.test(url)) return res.status(400).json({ error: 'Envie uma imagem ou um endereço https.' });
    const link = /^https?:\/\/[^\s"'<>]+$/.test(String(linkUrl || '')) ? String(linkUrl) : '';
    // um anuncio por formato; so um formato que encolhe o video por vez
    const all = layouts();
    const list = active().filter((a) => a.layout !== layout && !(resizes(def) && resizes(all.find((l) => l.id === a.layout))));
    list.push({ id: Date.now().toString(36), layout, adUrl: url, linkUrl: link, since: new Date().toISOString() });
    save(list);
    res.json({ ok: true });
  });
  app.delete('/admin/ads/:id', (req, res) => {
    save(req.params.id === 'all' ? [] : active().filter((a) => a.id !== req.params.id));
    res.json({ ok: true });
  });
};
