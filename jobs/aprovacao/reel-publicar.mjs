// Percorre assets/reels/* e escreve em $GITHUB_OUTPUT a lista (separada por vírgulas) dos pacotes aprovados no Telegram (estado "ok") e ainda por publicar.
// Falha fechada: se o Worker não responder, não devolve nada. Reels nunca publicam por tolerância.
import { appendFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, worker } from './src/cliente.mjs';
import { decidir } from './src/estado.mjs';

const cfg = config(path.dirname(fileURLToPath(import.meta.url)));
const raiz = process.argv[2] ?? 'assets/reels';
if (!cfg.ativo) { console.log('aprovacao inativa: nada a publicar'); process.exit(0); }
const aprovados = [];
for (const nome of existsSync(raiz) ? readdirSync(raiz) : []) {
  const rec = await worker(cfg, 'GET', `/api/estado?slug=${encodeURIComponent(nome)}`);
  if (!rec) continue; // nunca enviado para aprovação
  const d = decidir({ ...rec, exigir_ok: true }, new Date(), cfg.tolerancia_min);
  console.log(`REEL ${nome}: ${rec.estado} → ${d.acao} (${d.motivo})`);
  if (rec.estado === 'ok' && d.acao === 'publicar') aprovados.push(path.join(raiz, nome));
}
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `pacotes=${aprovados.join(',')}\n`);
console.log(`a publicar: ${aprovados.join(', ') || '(nenhum)'}`);
