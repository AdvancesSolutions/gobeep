#!/usr/bin/env node
/**
 * Cria ou redefine uma conta do Beep App sem expor a senha na linha de comando.
 * Uso:  BEEP_NEW_PASSWORD='...' node create_user.js <email> "<nome>" [--reset]
 * (a senha vem da variável de ambiente; não fica no histórico do shell se for lida de um arquivo/cofre)
 */
'use strict';
const { createOrUpdateUser, DATA_DIR } = require('./auth');
const [email, name, flag] = process.argv.slice(2);
const password = process.env.BEEP_NEW_PASSWORD || '';
if (!email || password.length < 8) {
  console.error('Uso: BEEP_NEW_PASSWORD=<senha com 8+ caracteres> node create_user.js <email> "<nome>" [--reset]');
  process.exit(1);
}
const r = createOrUpdateUser({ name, email, password }, { overwrite: flag === '--reset' });
if (r.error === 'exists') { console.error('Conta já existe. Use --reset para redefinir a senha.'); process.exit(2); }
console.log(`OK: conta ${r.user.email} gravada em ${DATA_DIR}`);
