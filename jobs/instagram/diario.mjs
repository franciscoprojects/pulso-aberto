// Ronda diária do Instagram: decide, gera o pacote e escreve as saídas para o workflow. Não publica (isso é do workflow).
// Uso: node jobs/instagram/diario.mjs --dados <pasta com iniciativas.json e meta.json> [--hoje AAAA-MM-DD] [--saida assets/posts]
import { readFileSync, readdirSync, existsSync, appendFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { planear, dataLisboa } from './src/selecao.mjs';
import { carrosselLei, carrosselResumo, escrever } from './src/cartoes.mjs';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const dadosDir = arg('dados'); const saida = arg('saida', 'assets/posts'); const hoje = arg('hoje', dataLisboa(new Date()));
if (!dadosDir) { console.error('falta --dados'); process.exit(2); }
const config = JSON.parse(readFileSync(path.join(AQUI, 'auto.json'), 'utf8'));
const itens = JSON.parse(readFileSync(path.join(dadosDir, 'iniciativas.json'), 'utf8'));
const meta = JSON.parse(readFileSync(path.join(dadosDir, 'meta.json'), 'utf8'));
const saidaGH = (k, v) => { console.log(`${k}=${v}`); if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`); };

// Estado real da conta (idempotência e limites). Em ensaio sem token, assume-se vazio e avisa-se.
async function postsIG() {
  const { IG_TOKEN: t, IG_USER: u } = process.env;
  if (!t || !u) { console.warn('AVISO: sem IG_TOKEN/IG_USER; limites e duplicados não verificados na conta'); return []; }
  const r = await fetch(`https://graph.facebook.com/v21.0/${u}/media?fields=timestamp,caption&limit=100&access_token=${encodeURIComponent(t)}`);
  if (!r.ok) throw new Error(`Instagram media HTTP ${r.status}`);
  return (await r.json()).data ?? [];
}
const publicadosIds = new Set();
if (existsSync(saida)) for (const d of readdirSync(saida)) { const f = path.join(saida, d, 'meta.json'); if (existsSync(f)) { const m = JSON.parse(readFileSync(f, 'utf8')); if (m.ini_id) publicadosIds.add(String(m.ini_id)); } }

const posts = await postsIG();
const plano = planear({ itens, hoje, postsIG: posts, publicadosIds, config });
console.log(`PLANO ${hoje}: ${plano.acao} — ${plano.motivo}`);
saidaGH('acao', plano.acao); saidaGH('motivo', plano.motivo.replace(/\n/g, ' '));
if (plano.acao === 'nada') { saidaGH('pacote', ''); process.exit(0); }
const ctx = { consultadoEm: meta.consultado_em };
const pacote = plano.acao === 'individual' ? carrosselLei(plano.item, ctx) : carrosselResumo(plano.semana, ctx);
const pasta = path.join(saida, pacote.slug);
await escrever(pacote, pasta);
console.log('Pacote:', pasta);
saidaGH('pacote', pasta);
