/**
 * auth.js — Contas do Beep App (TV) sem dependências externas.
 *
 * Rotas (montadas em um app Express já com express.json()):
 *   POST /api/auth/register  { name, email, password }  -> 201 { token, user }
 *   POST /api/auth/login     { email, password }        -> 200 { token, user }
 *   GET  /api/auth/me        Authorization: Bearer <t>   -> 200 { user }
 *   POST /api/auth/logout    Authorization: Bearer <t>   -> 200 { ok: true }
 *
 * Segurança:
 *   - Senha guardada com scrypt (sal aleatório de 16 bytes, chave de 64 bytes); comparação em tempo constante.
 *   - Token de sessão aleatório (32 bytes); no disco fica só o SHA-256 dele. Validade: 30 dias.
 *   - Limite de tentativas: 10 falhas de login por IP+e-mail em 15 minutos -> 429.
 *   - Mensagem de erro de login é a mesma para e-mail inexistente e senha errada.
 *
 * Dados: AUTH_DATA_DIR (padrão: ./auth_data ao lado deste arquivo) -> users.json e sessions.json,
 * gravados de forma atômica (arquivo temporário + rename) com permissão 0600.
 */
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.AUTH_DATA_DIR || path.join(__dirname, 'auth_data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_FAILS = 10;
const FAIL_WINDOW_MS = 15 * 60 * 1000;
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ensureDir() { fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 }); }
function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8') || '{}'); } catch { return {}; }
}
function writeJson(file, obj) {
  ensureDir();
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 1), { mode: 0o600 });
  fs.renameSync(tmp, file);
}
const normEmail = (e) => String(e || '').trim().toLowerCase();
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email });

function hashPassword(password, saltHex) {
  const salt = saltHex ? Buffer.from(saltHex, 'hex') : crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(password), salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
  return { salt: salt.toString('hex'), hash: hash.toString('hex') };
}
function verifyPassword(password, user) {
  const { hash } = hashPassword(password, user.salt);
  const a = Buffer.from(hash, 'hex'); const b = Buffer.from(user.hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Cria (ou redefine a senha de) uma conta. Usado pela rota de cadastro e pelo script de linha de comando. */
function createOrUpdateUser({ name, email, password }, { overwrite = false } = {}) {
  const users = readJson(USERS_FILE);
  const key = normEmail(email);
  if (users[key] && !overwrite) return { error: 'exists' };
  const { salt, hash } = hashPassword(password);
  users[key] = {
    id: users[key]?.id || crypto.randomUUID(),
    name: String(name || key.split('@')[0]).trim().slice(0, 80),
    email: key, salt, hash,
    createdAt: users[key]?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  writeJson(USERS_FILE, users);
  return { user: users[key] };
}

function newSession(email) {
  const token = crypto.randomBytes(32).toString('base64url');
  const sessions = readJson(SESSIONS_FILE);
  const now = Date.now();
  for (const [k, s] of Object.entries(sessions)) if (!s || s.exp < now) delete sessions[k]; // limpeza
  sessions[sha256(token)] = { email, exp: now + SESSION_TTL_MS, createdAt: new Date(now).toISOString() };
  writeJson(SESSIONS_FILE, sessions);
  return token;
}
function sessionFromReq(req) {
  const m = /^Bearer\s+(.+)$/i.exec(req.get('authorization') || '');
  if (!m) return null;
  const key = sha256(m[1].trim());
  const s = readJson(SESSIONS_FILE)[key];
  if (!s || s.exp < Date.now()) return null;
  const user = readJson(USERS_FILE)[s.email];
  return user ? { key, user } : null;
}

const fails = new Map(); // `${ip}|${email}` -> [timestamps]
function tooManyFails(id) {
  const now = Date.now();
  const list = (fails.get(id) || []).filter((t) => now - t < FAIL_WINDOW_MS);
  fails.set(id, list);
  return list.length >= MAX_FAILS;
}
function addFail(id) { const l = fails.get(id) || []; l.push(Date.now()); fails.set(id, l); }

function mountAuth(app) {
  ensureDir();

  app.post('/api/auth/register', (req, res) => {
    const { name, email, password } = req.body || {};
    const key = normEmail(email);
    if (!String(name || '').trim()) return res.status(400).json({ error: 'name_required', message: 'Informe seu nome.' });
    if (!EMAIL_RE.test(key)) return res.status(400).json({ error: 'invalid_email', message: 'Informe um e-mail válido.' });
    if (String(password || '').length < 8) return res.status(400).json({ error: 'weak_password', message: 'A senha precisa ter pelo menos 8 caracteres.' });
    const r = createOrUpdateUser({ name, email: key, password });
    if (r.error === 'exists') return res.status(409).json({ error: 'email_taken', message: 'Este e-mail já tem uma conta.' });
    return res.status(201).json({ token: newSession(key), user: publicUser(r.user) });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body || {};
    const key = normEmail(email);
    const id = `${req.ip}|${key}`;
    if (tooManyFails(id)) return res.status(429).json({ error: 'too_many_attempts', message: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.' });
    const user = readJson(USERS_FILE)[key];
    const ok = !!user && verifyPassword(String(password || ''), user);
    if (!ok) {
      if (!user) hashPassword(String(password || '')); // mesmo custo de tempo quando o e-mail não existe
      addFail(id);
      return res.status(401).json({ error: 'invalid_credentials', message: 'E-mail ou senha incorretos.' });
    }
    fails.delete(id);
    return res.json({ token: newSession(key), user: publicUser(user) });
  });

  app.get('/api/auth/me', (req, res) => {
    const s = sessionFromReq(req);
    if (!s) return res.status(401).json({ error: 'invalid_session', message: 'Sessão expirada. Entre novamente.' });
    return res.json({ user: publicUser(s.user) });
  });

  app.post('/api/auth/logout', (req, res) => {
    const s = sessionFromReq(req);
    if (s) { const sessions = readJson(SESSIONS_FILE); delete sessions[s.key]; writeJson(SESSIONS_FILE, sessions); }
    return res.json({ ok: true });
  });
}

module.exports = mountAuth;
module.exports.createOrUpdateUser = createOrUpdateUser;
module.exports.DATA_DIR = DATA_DIR;
