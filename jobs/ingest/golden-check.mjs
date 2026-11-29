// Compara as estatísticas calculadas sobre o ficheiro VIVO com os valores de referência de 2026-11-29.
// Informativo: o ficheiro vivo muda diariamente, por isso pequenas diferenças são esperadas.
import { readFileSync } from 'node:fs';
import { descobrirUrl, UA } from './src/descobrir.js';
import { normalizarIniciativa, PARTIDOS_CONHECIDOS } from './src/normalize.js';
import { BLOCOS } from './src/estatisticas/blocos.js';
const gold = JSON.parse(readFileSync(new URL('./test/golden-values.json', import.meta.url), 'utf8'));
const url = await descobrirUrl('XVII');
const todos = JSON.parse(Buffer.from(await (await fetch(url, { headers: { 'user-agent': UA } })).arrayBuffer()).toString('utf8')).filter((i) => i.IniLeg === 'XVII');
const ctx = { partidos: new Set(PARTIDOS_CONHECIDOS), representados: PARTIDOS_CONHECIDOS, publicarTipo: () => 1 };
const itens = todos.map((raw) => ({ raw, n: normalizarIniciativa(raw, ctx) }));
const R = Object.fromEntries(Object.entries(BLOCOS).map(([id, b]) => [id, b.fn(itens, { dadosAte: '' })]));
let ok = 0; const dif = [];
const cmp = (nome, obtido, esperado) => { if (obtido === esperado || (obtido == null && esperado == null)) ok++; else dif.push(`${nome}: obtido ${obtido} esperado ${esperado}`); };
cmp('total', itens.length, gold.autoria_total_iniciativas);
for (const a of R.autoria.dados.autores) { const g = gold.autoria[a.autor]; if (g) cmp(`autoria ${a.autor}`, a.total, g.total); else dif.push(`autoria ${a.autor}: sem referência`); }
for (const [cl, ch] of [['leis', 'leis'], ['resolucoes', 'resolucoes']]) for (const a of R.funil.dados[ch]) { const g = gold.funil[cl]?.[a.autor === 'GOVERNO' ? 'GOVERNO' : a.autor] ?? gold.funil[cl]?.[a.autor]; if (!g) { dif.push(`funil ${cl} ${a.autor}: sem referência`); continue; } for (const [k, gk] of [['apresentadas', 'n'], ['admitidas', 'admitida'], ['votadas', 'votada'], ['aprovadas_1a', 'aprovada_1a_votacao'], ['aprovadas_final', 'aprovada_votacao_final'], ['publicadas', 'publicada'], ['retiradas', 'retirada']]) cmp(`funil ${cl} ${a.autor} ${k}`, a[k], g[gk] ?? 0); }
cmp('votacoes principais', R.posicoes.dados.n_votacoes_principais, gold.votacoes.votacoes_principais);
cmp('explicitas', R.posicoes.dados.explicitas, gold.votacoes.explicitas_nao_unanimes);
cmp('unanimes', R.posicoes.dados.unanimes, gold.votacoes.unanimes);
for (const p of R.posicoes.dados.partidos) for (const k of ['favor', 'contra', 'abstencao']) cmp(`posicoes ${p.partido} ${k}`, p.contagens[k], gold.posicoes[p.partido]?.[k] ?? 0);
for (const p of R.concordancia.dados.pares) { const k = `${p.a}|${p.b}` in gold.concordancia_n ? `${p.a}|${p.b}` : `${p.b}|${p.a}`; cmp(`concord ${k} n`, p.n, gold.concordancia_n[k]); cmp(`concord ${k} %`, p.coincide, gold.concordancia_pct[k]); }
for (const a of R.apoio.dados.autores) { cmp(`apoio ${a.autor} n_ini`, a.iniciativas, gold.apoio_n_iniciativas[a.autor]); for (const v of a.votantes) cmp(`apoio ${a.autor}->${v.partido} n`, v.n, gold.apoio[a.autor]?.[v.partido]?.n); }
for (const c of R.areas.dados.comissoes) cmp(`area ${c.nome}`, c.iniciativas, gold.comissoes[c.nome]); cmp('sem baixa', R.areas.dados.sem_baixa?.iniciativas, gold.comissoes['Sem baixa a comissão']);
cmp('intervencoes', R.debates.dados.intervencoes.total_unicas, gold.intervencoes.total); cmp('governo', R.debates.dados.intervencoes.governo, gold.intervencoes.governo);
for (const [p, n] of Object.entries(R.debates.dados.intervencoes.por_grupo)) cmp(`interv ${p}`, n, gold.intervencoes.por_gp[p]);
for (const [p, n] of Object.entries(R.debates.dados.relatorias)) cmp(`relat ${p}`, n, gold.relatorias[p]);
for (const t of R.tempos.dados.tipos) { const g = gold.tempos[`${t.tipo}|ate_1a_votacao_generalidade`]; if (g && t.ate_1a_votacao) { cmp(`tempos ${t.tipo} 1a n`, t.ate_1a_votacao.n, g.n); cmp(`tempos ${t.tipo} 1a mediana`, t.ate_1a_votacao.mediana, g.mediana); } }
console.log(`GOLDEN ok=${ok} diferencas=${dif.length}`); for (const d of dif.slice(0, 200)) console.log('DIF', d);
