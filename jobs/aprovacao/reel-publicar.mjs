// Percorre assets/reels/* e escreve em $GITHUB_OUTPUT a lista (separada por vírgulas) dos pacotes aprovados no Telegram (estado "ok") e ainda por publicar.
// Falha fechada: se o Worker não responder, não devolve nada. Reels só publicam por tolerância se o registo tiver exigir_ok=false (derivados de posts já aprovados); os restantes exigem OK.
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
  // exigir_ok vem do registo (false só para Reels derivados de posts já aprovados); sem o campo, exige OK (falha fechada).
  const d = decidir({ ...rec, exigir_ok: rec.exigir_ok !== false }, new Date(), cfg.tolerancia_min);
  console.log(`REEL ${nome}: ${rec.estado} → ${d.acao} (${d.motivo})`);
  if (d.acao === 'publicar') aprovados.push(path.join(raiz, nome));
}
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `pacotes=${aprovados.join(',')}\n`);
console.log(`a publicar: ${aprovados.join(', ') || '(nenhum)'}`);
