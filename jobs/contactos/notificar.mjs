// Avisa o responsável no Telegram (bot @pulsoaberto_bot, chat autorizado do Worker) de que um lote de contactos foi enviado com sucesso.
// Uso: node notificar.mjs <lote.json> <enviados>. Segredos: TELEGRAM_BOT_TOKEN, APROVACAO_API_KEY (nunca impressos).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, worker } from '../aprovacao/src/cliente.mjs';

/** Texto do aviso (função pura). */
export function mensagem(lote, enviados) {
  const nomes = lote.contactos.map((c) => `• ${c.nome} <${c.para}>`).join('\n');
  return `✉️ Lote de contactos enviado: ${lote.lote}\n${enviados} email(s) enviados de contacto@pulsoaberto.pt.\n${nomes}\nAs respostas chegam a contacto@ (e-mail geral). A vigia do Brevo avisa se houver devoluções ou queixas.`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [ficheiro, enviados] = process.argv.slice(2);
  const lote = JSON.parse(readFileSync(ficheiro, 'utf8'));
  const cfg = config(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'aprovacao'));
  const { chat } = await worker(cfg, 'GET', '/api/chat');
  const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text: mensagem(lote, Number(enviados)).slice(0, 4000) }), signal: AbortSignal.timeout(30000) });
  if (!r.ok) { console.error(`Telegram HTTP ${r.status}`); process.exit(1); }
  console.log('aviso enviado para o Telegram');
}
