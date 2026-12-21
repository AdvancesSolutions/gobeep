/**
 * Envio de e-mail do Beep por SMTP autenticado.
 * Configuracao em mail_config.json (fora do git, permissao 600):
 *   { "host": "...", "port": 587, "user": "...", "pass": "...", "from": "Beep <nao-responda@gobeep.com.br>" }
 * Sem esse arquivo o envio fica desligado e ready() devolve false.
 */
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');

const FILE = path.join(__dirname, 'mail_config.json');

function config() {
  try {
    const c = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return c.host && c.from ? c : null;
  } catch (e) { return null; }
}

const ready = () => !!config();

async function send({ to, subject, text, html }) {
  const c = config();
  if (!c) throw new Error('e-mail nao configurado');
  const port = Number(c.port) || 587;
  const transport = nodemailer.createTransport({
    host: c.host, port, secure: port === 465, requireTLS: port !== 465 && c.requireTLS !== false,
    auth: c.user ? { user: c.user, pass: c.pass } : undefined,
    // nome no certificado do servidor, quando o host e um IP da rede interna
    tls: { ...(c.servername ? { servername: c.servername } : {}), ...(c.ca ? { ca: c.ca } : {}) },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000,
  });
  try { await transport.sendMail({ from: c.from, to, subject, text, html }); } finally { transport.close(); }
}

module.exports = { ready, send };
