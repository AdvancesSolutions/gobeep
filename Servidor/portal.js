/**
 * Portal web do usuario (/api/portal/*). Todas as rotas exigem o token da conta (Bearer).
 * Saldo = soma do extrato em portal.json (fora do git). O saldo da TV (por PIN) e separado.
 *
 * Catalogo do marketplace: portal_catalog.json  [{id, title, desc, cost, active}]
 * Radios do portal:        portal_radios.json   [{id, name, freq, url}]
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, 'portal.json');
const CATALOG = path.join(__dirname, 'portal_catalog.json');
const RADIOS = path.join(__dirname, 'portal_radios.json');

const DAILY_CAP = 60;            // Bips por dia assistindo/ouvindo (1 por minuto)
const DAILY_CAP_TV = 120;        // com TV pareada o limite diario dobra
const BEAT_MAX_MS = 45 * 1000;   // intervalo maior que isso nao conta
const REF_BONUS = 100;           // quem indicou
const REF_WELCOME = 50;          // quem chegou pelo convite
const REF_WINDOW_MS = 24 * 3600 * 1000;

const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
let db = readJson(FILE, { users: {} });
function save() {
  fs.writeFileSync(FILE + '.tmp', JSON.stringify(db, null, 2), { mode: 0o600 });
  fs.renameSync(FILE + '.tmp', FILE);
}
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);

function newCode() {
  let c;
  do { c = crypto.randomBytes(5).toString('hex').slice(0, 8).toUpperCase(); }
  while (Object.values(db.users).some((u) => u.code === c));
  return c;
}
function row(id) {
  let r = db.users[id];
  if (!r) { r = db.users[id] = { code: newCode(), ledger: [], bets: [], redemptions: [], watchSec: 0, pendingSec: 0, day: '', dayBips: 0, tvPin: null, referredBy: null, invited: 0 }; save(); }
  if (r.day !== today()) { r.day = today(); r.dayBips = 0; }
  return r;
}
const balance = (r) => r.ledger.reduce((s, x) => s + x.amount, 0);
function credit(r, amount, label) {
  const last = r.ledger[r.ledger.length - 1];
  // os minutos de sintonia do dia ficam numa linha so do extrato
  if (last && last.label === label && label.startsWith('Sintonia') && last.day === today()) { last.amount += amount; last.at = new Date().toISOString(); return; }
  r.ledger.push({ amount, label, day: today(), at: new Date().toISOString() });
}
const capOf = (r) => (r.tvPin ? DAILY_CAP_TV : DAILY_CAP);

function view(user, r) {
  const settled = r.bets.filter((b) => b.status === 'ganhou' || b.status === 'perdeu');
  const won = settled.filter((b) => b.status === 'ganhou');
  return {
    user: { email: user.email, name: user.name || '', location: user.location || null },
    balance: balance(r),
    watch: { seconds: r.watchSec, todayBips: r.dayBips, dailyCap: capOf(r) },
    ledger: r.ledger.slice(-30).reverse(),
    bets: { list: r.bets.slice(-30).reverse(), total: r.bets.length, hitRate: settled.length ? Math.round((100 * won.length) / settled.length) : null, won: won.reduce((s, b) => s + (b.prize || 0), 0) },
    redemptions: r.redemptions.slice(-20).reverse(),
    referral: { code: r.code, invited: r.invited, bonus: REF_BONUS, welcome: REF_WELCOME },
    tvPin: r.tvPin,
  };
}

function mount(app, { verify, sign, snapshot }) {
  const auth = (req, res, next) => {
    const h = req.headers.authorization || '';
    const user = verify(h.startsWith('Bearer ') ? h.slice(7) : '');
    if (!user) return res.status(401).json({ error: 'login necessário' });
    req.account = user;
    next();
  };

  // renova o token a cada visita: a sessao so termina em "Sair" (ou 30 dias sem usar)
  app.get('/api/portal/me', auth, (req, res) => res.json({ ...view(req.account, row(req.account.id)), token: sign(req.account) }));

  app.get('/api/portal/audience', auth, (req, res) => {
    const s = snapshot();
    const isRadio = (c) => /r[aá]dio/i.test(c.cat || '');
    const top = (list) => list.slice(0, 3).map((c) => ({ name: c.name, logo: c.logo, viewers: c.viewers, share: c.share }));
    res.json({ at: s.at, active: s.sample.active, watching: s.sample.watching, tv: top(s.channels.filter((c) => !isRadio(c))), radio: top(s.channels.filter(isRadio)) });
  });

  app.post('/api/portal/watch', auth, (req, res) => {
    const r = row(req.account.id);
    const now = Date.now();
    const gap = now - (r.lastBeat || 0);
    r.lastBeat = now;
    if (gap > 0 && gap <= BEAT_MAX_MS) {
      const sec = Math.round(gap / 1000);
      r.watchSec += sec;
      r.pendingSec += sec;
      while (r.pendingSec >= 60) {
        r.pendingSec -= 60;
        if (r.dayBips < capOf(r)) { r.dayBips += 1; credit(r, 1, 'Sintonia ao vivo'); }
      }
    }
    save();
    res.json({ balance: balance(r), watch: { seconds: r.watchSec, todayBips: r.dayBips, dailyCap: capOf(r) } });
  });

  app.get('/api/portal/catalog', auth, (req, res) => res.json(readJson(CATALOG, []).filter((i) => i.active !== false)));
  app.get('/api/portal/radios', auth, (req, res) => res.json(readJson(RADIOS, [])));

  app.post('/api/portal/redeem', auth, (req, res) => {
    const item = readJson(CATALOG, []).find((i) => i.id === (req.body || {}).id && i.active !== false);
    if (!item || !(item.cost > 0)) return res.status(404).json({ error: 'Item indisponível.' });
    const r = row(req.account.id);
    if (balance(r) < item.cost) return res.status(400).json({ error: 'Saldo insuficiente.' });
    const code = 'BEEP-' + crypto.randomBytes(4).toString('hex').toUpperCase();
    credit(r, -item.cost, 'Resgate: ' + item.title);
    r.redemptions.push({ id: item.id, title: item.title, cost: item.cost, code, status: 'pendente', at: new Date().toISOString() });
    save();
    res.json({ code, balance: balance(r) });
  });

  app.post('/api/portal/referral', auth, (req, res) => {
    const code = clip((req.body || {}).code, 12).toUpperCase();
    const me = row(req.account.id);
    if (me.referredBy) return res.status(409).json({ error: 'Convite já utilizado.' });
    if (Date.now() - Date.parse(req.account.createdAt) > REF_WINDOW_MS) return res.status(400).json({ error: 'Convite vale só para conta nova.' });
    const owner = Object.entries(db.users).find(([id, u]) => u.code === code && id !== req.account.id);
    if (!owner) return res.status(404).json({ error: 'Código de convite não encontrado.' });
    me.referredBy = owner[0];
    owner[1].invited += 1;
    credit(owner[1], REF_BONUS, 'Indicação de um novo Beeper');
    credit(me, REF_WELCOME, 'Bônus de boas-vindas');
    save();
    res.json({ balance: balance(me), welcome: REF_WELCOME });
  });

  app.put('/api/portal/tv', auth, (req, res) => {
    const pin = (req.body || {}).pin;
    if (pin !== null && !/^\d{6}$/.test(String(pin))) return res.status(400).json({ error: 'O código da TV tem 6 dígitos.' });
    const r = row(req.account.id);
    r.tvPin = pin === null ? null : String(pin);
    save();
    res.json({ tvPin: r.tvPin, watch: { seconds: r.watchSec, todayBips: r.dayBips, dailyCap: capOf(r) } });
  });

  console.log('[portal] portal do usuario ativo');
}

module.exports = mount;
