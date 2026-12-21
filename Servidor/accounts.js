/**
 * Cadastro de usuarios do Beep (app mobile e site).
 *
 * - Cadastro exige e-mail, senha (min. 8), aceite dos termos e a localizacao inicial (cidade e UF).
 * - Localizacao: mode 'gps' (aparelho, com precisao em metros), 'manual' (cidade escolhida) ou 'cep'.
 * - Senha guardada so como hash scrypt. Login devolve token HMAC valido por 30 dias.
 * - Dados em accounts.json (fora do git). Nao ha rota de listagem de usuarios.
 *
 * Rotas (todas sob /api/account):
 *   POST /signup      {email, password, consent, location}
 *   POST /login       {email, password}
 *   POST /forgot      {email}            manda um codigo de 6 numeros (validade de 15 min, uso unico, 5 tentativas)
 *   POST /reset       {email, code, password}
 *   GET  /me          (Authorization: Bearer)
 *   PUT  /location    (Authorization: Bearer) {location}
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const mailer = require('./mailer');

const FILE = path.join(__dirname, 'accounts.json');
const SECRET_FILE = path.join(__dirname, 'accounts_secret.json');
const TTL_MS = 30 * 24 * 3600 * 1000;
const MAX_FAILS = 8;
const FAIL_WIN_MS = 15 * 60 * 1000;
const RESET_TTL_MS = 15 * 60 * 1000;
const RESET_MAX_TRIES = 5;         // tentativas por codigo, de qualquer IP
const RESET_HOUR_MAX = 3;          // pedidos por e-mail por hora
const RESET_HOUR_MAX_ALL = 60;     // total do servidor por hora (protege a reputacao do envio)
// ID do cliente OAuth (publico). A chave secreta NAO e usada: o token do Google e conferido no tokeninfo.
const GOOGLE_CLIENT_ID = '791725380159-toqha70k5s3e7plup0ebo5fhsaqdh2g1.apps.googleusercontent.com';
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
const UFS = new Set(['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO']);

function readJson(f, dflt) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return dflt; } }
function loadAll() { return readJson(FILE, { users: [] }); }
function saveAll(db) { fs.writeFileSync(FILE, JSON.stringify(db, null, 2), { mode: 0o600 }); }
function secret() {
  let s = readJson(SECRET_FILE, null);
  if (!s || !s.key) { s = { key: crypto.randomBytes(32).toString('hex') }; fs.writeFileSync(SECRET_FILE, JSON.stringify(s), { mode: 0o600 }); }
  return s.key;
}

const hashPass = (pass, salt) => crypto.scryptSync(String(pass), salt, 64).toString('hex');
const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);

function validLocation(loc) {
  if (!loc || typeof loc !== 'object') return { error: 'Informe a localização inicial (cidade e UF).' };
  const mode = ['gps', 'manual', 'cep'].includes(loc.mode) ? loc.mode : null;
  if (!mode) return { error: 'Modo de localização inválido.' };
  const city = clip(loc.city, 80), uf = clip(loc.uf, 2).toUpperCase();
  if (!city) return { error: 'Informe a cidade.' };
  if (!UFS.has(uf)) return { error: 'UF inválida.' };
  const out = { mode, city, uf, updatedAt: new Date().toISOString() };
  if (mode === 'gps') {
    const lat = parseFloat(loc.lat), lon = parseFloat(loc.lon), acc = parseFloat(loc.accuracyM);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return { error: 'Coordenadas inválidas.' };
    out.lat = lat; out.lon = lon;
    if (Number.isFinite(acc)) out.accuracyM = Math.round(acc);
  }
  return { value: out };
}

function sign(user) {
  const body = Buffer.from(JSON.stringify({ u: user.id, exp: Date.now() + TTL_MS })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  return body + '.' + sig;
}
function verify(token) {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig) return null;
  const want = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!(p.exp > Date.now())) return null;
    const u = loadAll().users.find((x) => x.id === p.u);
    // senha trocada depois deste login: o acesso antigo deixa de valer
    if (!u || (u.passwordAt && p.exp - TTL_MS < u.passwordAt)) return null;
    return u;
  } catch (e) { return null; }
}

const fails = new Map();
const ipOf = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
function tooMany(ip) {
  const now = Date.now();
  const l = (fails.get(ip) || []).filter((t) => now - t < FAIL_WIN_MS);
  fails.set(ip, l);
  return l.length >= MAX_FAILS;
}

// Confere o token (credential) do botao Google no servidor do Google.
async function verifyGoogle(credential) {
  if (!credential || String(credential).length > 4000) return null;
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential), { signal: AbortSignal.timeout(8000) });
  if (!r.ok) return null;
  const t = await r.json();
  const emailOk = t.email_verified === true || t.email_verified === 'true';
  if (t.aud !== GOOGLE_CLIENT_ID || !emailOk || !t.sub || !EMAIL_RE.test(String(t.email || '').toLowerCase())) return null;
  if (!(Number(t.exp) * 1000 > Date.now())) return null;
  return { sub: String(t.sub), email: String(t.email).toLowerCase(), name: clip(t.name, 120) };
}

// Pedidos de nova senha na ultima hora, por e-mail e no total.
let resetAsks = [];
function mayAskReset(email) {
  const now = Date.now();
  resetAsks = resetAsks.filter((a) => now - a.at < 3600 * 1000);
  if (resetAsks.length >= RESET_HOUR_MAX_ALL || resetAsks.filter((a) => a.email === email).length >= RESET_HOUR_MAX) return false;
  resetAsks.push({ email, at: now });
  return true;
}
// O codigo e curto: guarda HMAC com a chave do servidor, para o arquivo de contas sozinho nao revelar o codigo.
const codeHash = (user, code) => crypto.createHmac('sha256', secret()).update(`reset:${user.id}:${code}`).digest('hex');

// Sem links: o servico de envio troca todo link por um endereco de rastreamento.
function resetMail(to, code) {
  return {
    to,
    subject: 'Seu código para trocar a senha do Beep',
    text: `Recebemos um pedido para trocar a senha da sua conta no Beep.\n\nSeu código: ${code}\n\nDigite o código na tela de recuperação do Beep. Ele vale por 15 minutos e só funciona uma vez.\n\nNão passe este código para ninguém. Se não foi você, ignore este e-mail. Sua senha continua a mesma.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#15161c"><h1 style="font-size:22px">Seu código do Beep</h1><p>Recebemos um pedido para trocar a senha da sua conta no Beep. Digite este código na tela de recuperação:</p><p style="margin:28px 0;background:#FFF4D6;border-radius:12px;padding:18px;text-align:center;font-size:32px;font-weight:bold;letter-spacing:8px">${code}</p><p>O código vale por 15 minutos e só funciona uma vez.</p><p style="color:#666;font-size:13px">Não passe este código para ninguém. Se não foi você, ignore este e-mail. Sua senha continua a mesma.</p></div>`,
  };
}

const publicUser = (u) => ({ id: u.id, email: u.email, location: u.location || null, createdAt: u.createdAt });
const bearer = (req) => { const h = req.headers.authorization || ''; return h.startsWith('Bearer ') ? h.slice(7) : ''; };

function mount(app) {
  app.post('/api/account/signup', (req, res) => {
    const b = req.body || {};
    const email = clip(b.email, 190).toLowerCase();
    if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'E-mail inválido.' });
    if (String(b.password || '').length < 8) return res.status(400).json({ error: 'A senha precisa ter pelo menos 8 caracteres.' });
    if (b.consent !== true) return res.status(400).json({ error: 'É preciso aceitar os termos para se cadastrar.' });
    const loc = validLocation(b.location);
    if (loc.error) return res.status(400).json({ error: loc.error });
    const db = loadAll();
    if (db.users.some((u) => u.email === email)) return res.status(409).json({ error: 'Já existe um cadastro com este e-mail.' });
    const salt = crypto.randomBytes(16).toString('hex');
    const user = {
      id: crypto.randomUUID(), email, salt, hash: hashPass(b.password, salt),
      createdAt: new Date().toISOString(), consentAt: new Date().toISOString(),
      location: loc.value,
    };
    db.users.push(user);
    saveAll(db);
    res.status(201).json({ token: sign(user), user: publicUser(user) });
  });

  app.post('/api/account/login', (req, res) => {
    const ip = ipOf(req);
    if (tooMany(ip)) return res.status(429).json({ error: 'Muitas tentativas. Aguarde 15 minutos.' });
    const email = clip((req.body || {}).email, 190).toLowerCase();
    const pass = String((req.body || {}).password || '');
    const user = loadAll().users.find((u) => u.email === email);
    const ok = user && user.hash && user.salt && crypto.timingSafeEqual(Buffer.from(hashPass(pass, user.salt), 'hex'), Buffer.from(user.hash, 'hex'));
    if (!ok) { fails.get(ip).push(Date.now()); return res.status(401).json({ error: 'E-mail ou senha inválidos.' }); }
    fails.delete(ip);
    res.json({ token: sign(user), user: publicUser(user) });
  });

  // A resposta e igual com ou sem cadastro, para nao revelar quem tem conta.
  app.post('/api/account/forgot', (req, res) => {
    if (!mailer.ready()) return res.status(503).json({ error: 'A recuperação de senha está fora do ar. Tente mais tarde.' });
    const email = clip((req.body || {}).email, 190).toLowerCase();
    if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'E-mail inválido.' });
    res.json({ ok: true });
    const db = loadAll();
    const user = db.users.find((u) => u.email === email);
    if (!user || !mayAskReset(email)) return;
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    user.reset = { hash: codeHash(user, code), exp: Date.now() + RESET_TTL_MS, tries: 0 };
    saveAll(db);
    mailer.send(resetMail(email, code)).catch((e) => console.error('[contas] falha ao enviar nova senha:', e.code || e.message));
  });

  app.post('/api/account/reset', (req, res) => {
    const ip = ipOf(req);
    if (tooMany(ip)) return res.status(429).json({ error: 'Muitas tentativas. Aguarde 15 minutos.' });
    const b = req.body || {};
    if (typeof b.password !== 'string' || b.password.length < 8) return res.status(400).json({ error: 'A senha precisa ter pelo menos 8 caracteres.' });
    const email = clip(b.email, 190).toLowerCase();
    const code = String(b.code || '').replace(/\D/g, '');
    const db = loadAll();
    const user = db.users.find((u) => u.email === email);
    const r = user && user.reset;
    const live = r && r.exp > Date.now() && (r.tries || 0) < RESET_MAX_TRIES;
    const ok = live && code.length === 6 && crypto.timingSafeEqual(Buffer.from(codeHash(user, code), 'hex'), Buffer.from(r.hash, 'hex'));
    if (!ok) {
      fails.get(ip).push(Date.now());
      if (live) { r.tries = (r.tries || 0) + 1; saveAll(db); }
      // mesma resposta para codigo errado, vencido, bloqueado ou conta que nao existe
      return res.status(400).json({ error: 'Código errado ou vencido. Confira o e-mail ou peça outro código.' });
    }
    user.salt = crypto.randomBytes(16).toString('hex');
    user.hash = hashPass(b.password, user.salt);
    user.passwordAt = Date.now();
    delete user.reset;
    saveAll(db);
    res.json({ token: sign(user), user: publicUser(user) });
  });

  // Entrar ou criar conta com Google. Sem consentimento e localizacao, conta nova responde needsSignup.
  app.post('/api/account/google', async (req, res) => {
    const b = req.body || {};
    const g = await verifyGoogle(b.credential).catch(() => null);
    if (!g) return res.status(401).json({ error: 'Não foi possível confirmar sua conta Google. Tente de novo.' });
    const db = loadAll();
    let user = db.users.find((u) => u.googleSub === g.sub) || db.users.find((u) => u.email === g.email);
    if (user) {
      if (!user.googleSub) { user.googleSub = g.sub; saveAll(db); }
      return res.json({ token: sign(user), user: publicUser(user) });
    }
    if (b.consent !== true) return res.status(409).json({ needsSignup: true, email: g.email, name: g.name, error: 'Falta aceitar os termos.' });
    const loc = validLocation(b.location);
    if (loc.error) return res.status(409).json({ needsSignup: true, email: g.email, name: g.name, error: loc.error });
    user = { id: crypto.randomUUID(), email: g.email, googleSub: g.sub, name: g.name || '', createdAt: new Date().toISOString(), consentAt: new Date().toISOString(), location: loc.value };
    db.users.push(user);
    saveAll(db);
    res.status(201).json({ token: sign(user), user: publicUser(user) });
  });

  app.get('/api/account/me', (req, res) => {
    const u = verify(bearer(req));
    if (!u) return res.status(401).json({ error: 'login necessário' });
    res.json({ user: publicUser(u) });
  });

  app.put('/api/account/location', (req, res) => {
    const db = loadAll();
    const u = verify(bearer(req));
    if (!u) return res.status(401).json({ error: 'login necessário' });
    const loc = validLocation((req.body || {}).location);
    if (loc.error) return res.status(400).json({ error: loc.error });
    const row = db.users.find((x) => x.id === u.id);
    row.location = loc.value;
    saveAll(db);
    res.json({ user: publicUser(row) });
  });

  console.log('[contas] cadastro de usuarios ativo');
}

module.exports = mount;
module.exports.verify = verify;
module.exports.sign = sign;
