/* Lista de espera: leitura e CSV para o admin. Montado DEPOIS do adminAuth (exige login). */
const fs = require('fs');
const path = require('path');

const CAMPAIGN_LIMIT = 500;

module.exports = function mount(app, dir = __dirname) {
  const FILE = path.join(dir, 'waitlist.json');
  const read = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { return []; } };

  app.get('/admin/waitlist', (req, res) => {
    const list = read();
    res.set('Cache-Control', 'no-store');
    res.json({
      total: list.length,
      campaignLimit: CAMPAIGN_LIMIT,
      items: list.map((x, i) => ({ ...x, position: i + 1, inCampaign: i < CAMPAIGN_LIMIT })),
    });
  });

  app.get('/admin/waitlist.csv', (req, res) => {
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['posicao', 'nome', 'email', 'telefone', 'cadastrado_em', 'campanha_500'].join(';')];
    read().forEach((x, i) => rows.push([i + 1, q(x.name), q(x.email), q(x.phone), q(x.at), i < CAMPAIGN_LIMIT ? 'sim' : 'nao'].join(';')));
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="lista-de-espera.csv"');
    res.send('\uFEFF' + rows.join('\r\n'));
  });
};
