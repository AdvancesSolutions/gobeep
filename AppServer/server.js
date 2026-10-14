const express = require('express');
const http = require('http');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3003;

// Rota Raiz (GET /)
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'online',
    service: 'projeto-backend',
    timestamp: new Date().toISOString()
  });
});

// Endpoint de Saúde
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', uptime: process.uptime() });
});

const server = http.createServer(app);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[beepapp-backend] iniciando server.js na porta ${PORT}`);
});
