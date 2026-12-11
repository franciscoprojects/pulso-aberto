// Passa os comentários do Telegram para issues do GitHub (etiqueta revisao-post) e marca-os como tratados. Corre de hora a hora.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, worker } from './src/cliente.mjs';

const cfg = config(path.dirname(fileURLToPath(import.meta.url)));
if (!cfg.ativo) { console.log('aprovacao inativa'); process.exit(0); }
const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8' });
try { gh('label', 'create', 'revisao-post', '--color', 'D93F0B', '--description', 'Comentário do responsável a um post do Instagram (post em espera)'); } catch { /* já existe */ }
for (const c of await worker(cfg, 'GET', '/api/comentarios') ?? []) {
  const corpo = `Comentário enviado pelo Telegram antes da publicação.\n\n> ${c.texto.replace(/\n/g, '\n> ')}\n\nPost: \`${c.slug}\` (previsto ${c.hora_prevista}). O post está **em espera**: não publica até estar resolvido. Quando a correção estiver feita, executar o workflow instagram-previa com reenviar=true para voltar a pedir aprovação.\n\n---\n_Gerado por jobs/aprovacao_`;
  const url = gh('issue', 'create', '--title', `Post em espera: ${c.slug}`, '--label', 'revisao-post', '--body', corpo).trim();
  await worker(cfg, 'POST', '/api/comentarios/ack', { id: c.id, n: c.n });
  console.log(`issue criada: ${url}`);
}
