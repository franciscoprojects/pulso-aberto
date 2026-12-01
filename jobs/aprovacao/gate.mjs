// Uso: node gate.mjs <pacote> [--publicado]. Escreve permitir=true|false em $GITHUB_OUTPUT (sem aprovação ativa: sempre true).
// Falha fechada: se o Worker não responder, não publica (pode ter sido cancelado); o workflow abre issue e as repetições da ronda tentam de novo.
import { appendFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, worker } from './src/cliente.mjs';
import { decidir } from './src/estado.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const cfg = config(AQUI);
const [pacote, flag] = process.argv.slice(2);
const out = (k, v) => { console.log(`${k}=${v}`); if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`); };
if (!cfg.ativo) { out('permitir', 'true'); process.exit(0); }
const slug = path.basename(pacote);
if (flag === '--publicado') { await worker(cfg, 'POST', '/api/publicado', { slug }).catch((e) => console.warn(`::warning::não consegui marcar publicado: ${e.message}`)); process.exit(0); }
const rec = await worker(cfg, 'GET', `/api/estado?slug=${encodeURIComponent(slug)}`); // lança se o Worker estiver em baixo
const d = decidir(rec, new Date(), cfg.tolerancia_min);
console.log(`APROVACAO ${slug}: ${d.acao} — ${d.motivo}`);
if (d.aviso) console.log(`::warning::${d.motivo}`);
out('permitir', d.acao === 'publicar' ? 'true' : 'false');
out('motivo', d.motivo);
