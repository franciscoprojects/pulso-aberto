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
// Tema alternado por publicação: nº de publicações par (a próxima é a 1.ª, 3.ª...) = claro; ímpar = escuro.
async function mediaCount() {
  const { IG_TOKEN: tk, IG_USER: us } = process.env;
  if (!tk || !us) return posts.length;
  const r = await fetch(`https://graph.facebook.com/v21.0/${us}?fields=media_count&access_token=${encodeURIComponent(tk)}`);
  if (!r.ok) throw new Error(`Instagram media_count HTTP ${r.status}`);
  return (await r.json()).media_count;
}
const tema = (await mediaCount()) % 2 === 0 ? 'claro' : 'escuro';
console.log('Tema desta publicação:', tema);
// Pacotes agendados (ex.: anúncio de uma secção nova): saem quando a página existir e o pacote estiver verificado, uma só vez.
const SITE = process.env.SITE || 'https://pulsoaberto.pt';
const agendados = existsSync(path.join(AQUI, 'agendados.json')) ? JSON.parse(readFileSync(path.join(AQUI, 'agendados.json'), 'utf8')) : [];
async function agendadoPronto() {
  if (posts.filter((p) => dataLisboa(new Date(p.timestamp)) === hoje).length >= config.max_por_dia) { console.log('agendado: já houve publicação hoje'); return null; }
  for (const a of agendados) {
    if (!a.verificado) { console.log(`agendado ${a.pacote}: aguarda verificação`); continue; }
    const primeira = readFileSync(path.join(a.pacote, 'legenda.txt'), 'utf8').split('\n')[0].trim();
    if (posts.some((p) => (p.caption ?? '').trim().startsWith(primeira))) continue;
    try { const r = await fetch(SITE + a.requer, { method: 'GET' }); if (r.status === 200) return a; console.log(`agendado ${a.pacote}: ${a.requer} -> ${r.status}`); } catch (e) { console.log(`agendado: erro a verificar ${a.requer}: ${e.message}`); }
  }
  return null;
}
const ag = config.modo_eleitoral ? null : await agendadoPronto();
if (ag) {
  console.log(`PLANO ${hoje}: agendado — ${ag.pacote}`);
  saidaGH('acao', 'agendado'); saidaGH('motivo', `pacote agendado ${ag.pacote}`); saidaGH('pacote', ag.pacote);
  process.exit(0);
}
const plano = planear({ itens, hoje, postsIG: posts, publicadosIds, config });
console.log(`PLANO ${hoje}: ${plano.acao} — ${plano.motivo}`);
saidaGH('acao', plano.acao); saidaGH('motivo', plano.motivo.replace(/\n/g, ' '));
if (plano.acao === 'nada') { saidaGH('pacote', ''); process.exit(0); }
const ctx = { consultadoEm: meta.consultado_em, tema };
const pacote = plano.acao === 'individual' ? carrosselLei(plano.item, ctx) : carrosselResumo(plano.semana, ctx);
const pasta = path.join(saida, pacote.slug);
await escrever(pacote, pasta);
console.log('Pacote:', pasta);
saidaGH('pacote', pasta);
