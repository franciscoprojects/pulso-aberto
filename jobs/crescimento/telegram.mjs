// Envia o resumo curto da análise de crescimento para o Telegram do responsável. Uso: node telegram.mjs <ficheiro>. Segredos: TELEGRAM_BOT_TOKEN, APROVACAO_API_KEY (nunca impressos).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, worker } from '../aprovacao/src/cliente.mjs';

const texto = readFileSync(process.argv[2], 'utf8').trim();
if (!texto) { console.log('resumo vazio: nada a enviar'); process.exit(0); }
const cfg = config(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'aprovacao'));
const { chat } = await worker(cfg, 'GET', '/api/chat');
const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text: texto.slice(0, 4000) }), signal: AbortSignal.timeout(30000) });
if (!r.ok) { console.error(`Telegram HTTP ${r.status}`); process.exit(1); }
console.log('resumo enviado para o Telegram');
