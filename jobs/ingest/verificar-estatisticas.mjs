// Verificações de consistência dos JSON de estatísticas gerados (bloqueante no deploy).
//  A. Partição: a soma dos meses tem de dar o total da legislatura (decisão, posições, concordância).
//  B. Contenção: nenhum período tem mais do que a legislatura inteira.
//  C. Privacidade: nenhum campo com nomes/identificadores de deputados.
// Uso: node verificar-estatisticas.mjs [pasta]   (omissão: apps/web/src/data/estatisticas)
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const D = process.argv[2] ?? 'apps/web/src/data/estatisticas';
const ler = (f) => JSON.parse(readFileSync(join(D, f), 'utf8'));
const falhas = []; let verificacoes = 0;
const igual = (nome, a, b) => { verificacoes++; if (a !== b) falhas.push(`${nome}: soma dos meses ${a} ≠ legislatura ${b}`); };
const soma = (xs) => xs.reduce((a, b) => a + (b ?? 0), 0);

const meses = existsSync(join(D, 'mensal')) ? readdirSync(join(D, 'mensal')).filter((f) => f.endsWith('.json')).sort() : [];
const M = meses.map((f) => ler(join('mensal', f)));
// A1: decisão (base: data de entrada)
if (M.length && existsSync(join(D, 'decisao.json'))) {
  const L = ler('decisao.json').dados; const ms = M.map((m) => m.blocos.decisao).filter((e) => e && !e.oculto && e.dados);
  for (const k of ['n', 'aprovada', 'rejeitada', 'retirada', 'em_curso', 'outros']) igual(`decisao global ${k}`, soma(ms.map((e) => e.dados.global?.[k])), L.global[k]);
  for (const a of L.autores) for (const k of ['n', 'aprovada', 'rejeitada', 'retirada', 'em_curso']) igual(`decisao ${a.autor} ${k}`, soma(ms.map((e) => e.dados.autores.find((x) => x.autor === a.autor)?.[k])), a[k]);
}
// A2: posições (base: data da votação)
if (M.length && existsSync(join(D, 'posicoes.json'))) {
  const L = ler('posicoes.json').dados; const ms = M.map((m) => m.blocos.posicoes).filter((e) => e && !e.oculto && e.dados);
  for (const k of ['n_votacoes_principais', 'explicitas', 'unanimes']) igual(`posicoes ${k}`, soma(ms.map((e) => e.dados[k])), L[k]);
  for (const p of L.partidos) {
    for (const k of ['favor', 'contra', 'abstencao']) igual(`posicoes ${p.partido} ${k}`, soma(ms.map((e) => e.dados.partidos.find((x) => x.partido === p.partido)?.contagens?.[k])), p.contagens[k]);
    igual(`posicoes ${p.partido} sem_registo`, soma(ms.map((e) => e.dados.partidos.find((x) => x.partido === p.partido)?.sem_registo)), p.sem_registo);
  }
}
// A3: concordância (n por par; o nº de coincidências pode diferir ±1 por mês por arredondamento da %)
if (M.length && existsSync(join(D, 'concordancia.json'))) {
  const L = ler('concordancia.json').dados; const ms = M.map((m) => m.blocos.concordancia).filter((e) => e && !e.oculto && e.dados);
  for (const p of L.pares) {
    const por = ms.map((e) => e.dados.pares.find((x) => x.a === p.a && x.b === p.b)).filter(Boolean);
    igual(`concordancia ${p.a}|${p.b} n`, soma(por.map((x) => x.n)), p.n);
    const coincid = soma(por.map((x) => Math.round((x.coincide * x.n) / 100))); const esperado = Math.round((p.coincide * p.n) / 100);
    verificacoes++; if (Math.abs(coincid - esperado) > por.length) falhas.push(`concordancia ${p.a}|${p.b} coincidências: meses ${coincid} vs legislatura ${esperado}`);
  }
}
// B: contenção por período
const ficheiros = readdirSync(D).filter((f) => f.endsWith('.json') && f.includes('@'));
const primeiro = (e) => Object.values(e.n ?? {}).find((v) => typeof v === 'number');
for (const f of ficheiros) {
  const [bloco] = f.split('@'); const e = ler(f); const L = ler(`${bloco}.json`);
  if (e.oculto || L.oculto) continue;
  verificacoes++; if (primeiro(e) > primeiro(L)) falhas.push(`${f}: n do período (${primeiro(e)}) > legislatura (${primeiro(L)})`);
  for (const a of e.dados?.autores ?? []) { const l = L.dados.autores?.find((x) => x.autor === a.autor); const v = a.total ?? a.n; const t = l?.total ?? l?.n; verificacoes++; if (l && v > t) falhas.push(`${f}: ${a.autor} ${v} > ${t}`); }
}
// C: privacidade
const proibidas = /"(idCadastro|deputadosOradores|orador|oradores|deputado|deputados_nomes|relator_nome)"\s*:/i;
for (const f of readdirSync(D).filter((x) => x.endsWith('.json'))) { verificacoes++; if (proibidas.test(readFileSync(join(D, f), 'utf8'))) falhas.push(`${f}: contém campos de pessoas`); }
for (const f of meses) { verificacoes++; if (proibidas.test(readFileSync(join(D, 'mensal', f), 'utf8'))) falhas.push(`mensal/${f}: contém campos de pessoas`); }

console.log(`verificar-estatisticas: ${verificacoes} verificações, ${falhas.length} falhas`);
if (falhas.length) { for (const f of falhas.slice(0, 40)) console.error(' -', f); process.exit(1); }
