/**
 * Login do Painel Gerencial (AppAdmin).
 *
 * - Senha guardada so como hash scrypt em admin_auth.json (fora do git).
 * - O login devolve um token assinado (HMAC) valido por 12 h, enviado no cabecalho Authorization: Bearer.
 * - Protege /admin/* e /api/audience/*. Ficam abertas as rotas usadas por outros apps:
 *   GET /admin/layouts (app mobile e AppDash) e /admin/products (AppDash).
 * - Limite de tentativas: 8 erros por IP a cada 15 min.
 *
 * Recuperacao sem e-mail: o painel gera 8 codigos de uso unico (mostrados uma vez; o servidor guarda so o hash).
 * Na tela de login, "Esqueci a senha" aceita um codigo e define a nova senha.
 *
 * Definir ou trocar a senha pelo terminal do servidor:
 *   node adminAuth.js set-password      (le a senha da variavel BEEP_ADMIN_PASS ou da entrada padrao)
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, 'admin_auth.json');
const TTL_MS = 12 * 3600 * 1000;
const MAX_FAILS = 8;
const FAIL_WIN_MS = 15 * 60 * 1000;

function load() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { return null; }
}
function save(a) { fs.writeFileSync(FILE, JSON.stringify(a, null, 2), { mode: 0o600 }); }

function hashPass(pass, salt) { return crypto.scryptSync(String(pass), salt, 64).toString('hex'); }

function setPassword(pass, user = 'admin') {
  if (!pass || String(pass).length < 10) throw new Error('A senha precisa ter pelo menos 10 caracteres.');
  const prev = load() || {};
  const salt = crypto.randomBytes(16).toString('hex');
  // trocar a senha gera um novo segredo de assinatura: todos os logins antigos caem
  save({ user, salt, hash: hashPass(pass, salt), secret: crypto.randomBytes(32).toString('hex'), changedAt: new Date().toISOString(), createdAt: prev.createdAt || new Date().toISOString(), recovery: prev.recovery || [] });
}

// codigos de recuperacao: 8 codigos XXXX-XXXX-XXXX, guardados so como hash
const RC_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const normCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const hashCode = (c) => crypto.createHash('sha256').update('beep-rc:' + normCode(c)).digest('hex');
function newRecoveryCodes() {
  const a = load();
  const codes = [];
  for (let i = 0; i < 8; i++) {
    let c = '';
    for (const b of crypto.randomBytes(12)) c += RC_ABC[b % RC_ABC.length];
    codes.push(c.match(/.{4}/g).join('-'));
  }
  a.recovery = codes.map(hashCode);
  a.recoveryAt = new Date().toISOString();
  save(a);
  return codes;
}
function useRecoveryCode(code) {
  const a = load();
  if (!a || !Array.isArray(a.recovery) || normCode(code).length !== 12) return false;
  const h = hashCode(code);
  const i = a.recovery.indexOf(h);
  if (i < 0) return false;
  a.recovery.splice(i, 1);
  save(a);
  return true;
}

function checkPass(a, user, pass) {
  if (!a || !a.hash) return false;
  const h = Buffer.from(hashPass(pass || '', a.salt), 'hex');
  const ok = crypto.timingSafeEqual(h, Buffer.from(a.hash, 'hex'));
  return ok && String(user || '').trim().toLowerCase() === String(a.user).toLowerCase();
}

const b64 = (s) => Buffer.from(s).toString('base64url');
function sign(a, user) {
  const body = b64(JSON.stringify({ u: user, exp: Date.now() + TTL_MS }));
  const sig = crypto.createHmac('sha256', a.secret).update(body).digest('base64url');
  return body + '.' + sig;
}
function verify(token) {
  const a = load();
  if (!a || !a.secret || !token) return null;
  const [body, sig] = String(token).split('.');
  if (!body || !sig) return null;
  const want = crypto.createHmac('sha256', a.secret).update(body).digest('base64url');
  if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return p.exp > Date.now() ? p : null;
  } catch (e) { return null; }
}

const fails = new Map(); // ip -> [horarios]
const ipOf = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
function tooMany(ip) {
  const now = Date.now();
  const l = (fails.get(ip) || []).filter((t) => now - t < FAIL_WIN_MS);
  fails.set(ip, l);
  return l.length >= MAX_FAILS;
}

const OPEN = [
  (req) => req.path === '/admin/login' || req.path === '/admin/recover',
  (req) => req.path === '/admin/layouts' && req.method === 'GET',
  (req) => req.path === '/admin/products' || req.path.startsWith('/admin/products/'),
];
const PROTECTED = (path) => { const p = path.toLowerCase(); return p === '/admin' || p.startsWith('/admin/') || p.startsWith('/api/audience'); }; // o Express ignora maiusculas nas rotas

function mount(app) {
  app.use((req, res, next) => {
    if (req.method === 'OPTIONS' || !PROTECTED(req.path) || OPEN.some((f) => f(req))) return next();
    const h = req.headers.authorization || '';
    const tok = h.startsWith('Bearer ') ? h.slice(7) : '';
    const p = verify(tok);
    if (!p) return res.status(401).json({ error: 'login necessario' });
    req.adminUser = p.u;
    next();
  });

  app.post('/admin/login', (req, res) => {
    const ip = ipOf(req);
    if (tooMany(ip)) return res.status(429).json({ error: 'Muitas tentativas. Aguarde 15 minutos.' });
    const a = load();
    if (!a) return res.status(503).json({ error: 'Senha do painel ainda nao definida no servidor.' });
    const { user, password } = req.body || {};
    if (!checkPass(a, user, password)) {
      fails.get(ip).push(Date.now());
      return res.status(401).json({ error: 'Usuario ou senha invalidos.' });
    }
    fails.delete(ip);
    res.json({ token: sign(a, a.user), user: a.user, expiresInSec: TTL_MS / 1000 });
  });

  app.get('/admin/session', (req, res) => { const a = load() || {}; res.json({ ok: true, user: req.adminUser, recoveryLeft: (a.recovery || []).length }); });

  // gera novos codigos (invalida os anteriores); exige login e a senha atual
  app.post('/admin/recovery-codes', (req, res) => {
    const a = load();
    if (!checkPass(a, a && a.user, (req.body || {}).current)) return res.status(400).json({ error: 'Senha atual incorreta.' });
    res.json({ codes: newRecoveryCodes() });
  });

  // "Esqueci a senha": codigo de recuperacao + nova senha (sem login)
  app.post('/admin/recover', (req, res) => {
    const ip = ipOf(req);
    if (tooMany(ip)) return res.status(429).json({ error: 'Muitas tentativas. Aguarde 15 minutos.' });
    const { code, next: nova } = req.body || {};
    if (!nova || String(nova).length < 10) return res.status(400).json({ error: 'A nova senha precisa ter pelo menos 10 caracteres.' });
    if (!useRecoveryCode(code)) { fails.get(ip).push(Date.now()); return res.status(401).json({ error: 'Código de recuperação inválido ou já usado.' }); }
    fails.delete(ip);
    const a = load();
    setPassword(nova, a.user);
    const b = load();
    res.json({ ok: true, user: b.user, token: sign(b, b.user), recoveryLeft: b.recovery.length });
  });

  app.post('/admin/password', (req, res) => {
    const a = load();
    const { current, next: nova } = req.body || {};
    if (!checkPass(a, a && a.user, current)) return res.status(400).json({ error: 'Senha atual incorreta.' });
    try { setPassword(nova, a.user); } catch (e) { return res.status(400).json({ error: e.message }); }
    const b = load();
    res.json({ ok: true, token: sign(b, b.user) });
  });

  console.log(load() ? '[admin] login do painel ativo' : '[admin] ATENCAO: senha do painel nao definida (node adminAuth.js set-password)');
}

module.exports = mount;

if (require.main === module && process.argv[2] === 'set-password') {
  const go = (p) => { try { setPassword(p.trim()); console.log('Senha do painel definida.'); } catch (e) { console.error(e.message); process.exit(1); } };
  if (process.env.BEEP_ADMIN_PASS) go(process.env.BEEP_ADMIN_PASS);
  else { let s = ''; process.stdin.on('data', (d) => { s += d; }); process.stdin.on('end', () => go(s)); }
}
