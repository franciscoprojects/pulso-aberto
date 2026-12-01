// Estatísticas do mês para o resumo mensal (série Explica). Funções puras sobre iniciativas.json.
// Blocos fixos (sem escolha editorial): decisões do mês, voto por partido nas votações finais, coincidência entre partidos.
import { ORDEM_PARTIDOS } from '@pulso/shared';
export const N_MIN_BLOCO = 10; // votações no mês para mostrar voto por partido e coincidência
export const N_MIN_PAR = 10;   // votações comuns para mostrar uma célula da coincidência

// Votação final com votos por partido validados (aprovada em votação final global, ou rejeitada).
const final = (i) => { const v = i.votacao; if (!v || !['ok', 'inferido_unanime'].includes(v.parse_estado)) return false; return /final global/i.test(v.fase) || (i.decisao === 'rejeitada' && /rejeit/i.test(v.resultado)); };

export const mesAnterior = (hoje) => { let [y, m] = hoje.split('-').map(Number); m -= 1; if (m === 0) { m = 12; y -= 1; } return { ano: y, mes: m }; };
export const ultimoDia = ({ ano, mes }) => new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10);
export const primeiroDia = ({ ano, mes }) => `${ano}-${String(mes).padStart(2, '0')}-01`;

/** @returns {{ano,mes,inicio,fim,decisoes:{tipo,aprovadas,rejeitadas}[],totalDecisoes,votacoes:number,porPartido:object,coincidencia:object}} */
export function estatisticasMes(itens, per) {
  const inicio = primeiroDia(per), fim = ultimoDia(per);
  const doMes = itens.filter((i) => ['aprovada', 'rejeitada'].includes(i.decisao) && i.decisao_data >= inicio && i.decisao_data <= fim);
  const tipos = [...new Set(doMes.map((i) => i.tipo))].sort();
  const decisoes = tipos.map((t) => ({ tipo: t, aprovadas: doMes.filter((i) => i.tipo === t && i.decisao === 'aprovada').length, rejeitadas: doMes.filter((i) => i.tipo === t && i.decisao === 'rejeitada').length }));
  const vot = doMes.filter(final);
  const pos = (i, p) => { const x = i.votacao.partidos.find((q) => q.partido === p); return x && !x.dividido ? x.posicoes[0].posicao : null; };
  const porPartido = {};
  for (const p of ORDEM_PARTIDOS) {
    const c = { favor: 0, abstencao: 0, contra: 0, n: 0 };
    for (const i of vot) { const s = pos(i, p); if (s) { c[s]++; c.n++; } }
    porPartido[p] = c;
  }
  const coincidencia = {};
  for (const a of ORDEM_PARTIDOS) for (const b of ORDEM_PARTIDOS) {
    if (a === b) continue;
    let n = 0, ig = 0;
    for (const i of vot) { const x = pos(i, a), y = pos(i, b); if (x && y) { n++; if (x === y) ig++; } }
    coincidencia[`${a}|${b}`] = { n, pct: n ? Math.round(ig / n * 100) : null };
  }
  return { ...per, inicio, fim, decisoes, totalDecisoes: doMes.length, votacoes: vot.length, porPartido, coincidencia };
}

/** Converte o JSON mensal publicado pelo site (pulso.estatistica.mensal/1) no formato usado pelo gerador de cartões. */
export function estatisticasDeSite(j, per) {
  const nomeTipo = { lei: 'Leis (propostas e projetos)', resolucao: 'Projetos de resolução', outros: 'Outras iniciativas' };
  const decisoes = Object.entries(j.decisoes_no_mes?.por_tipo ?? {}).map(([k, v]) => ({ tipo: nomeTipo[k] ?? k, aprovadas: v.aprovada ?? 0, rejeitadas: v.rejeitada ?? 0 }));
  const totalDecisoes = Object.values(j.decisoes_no_mes?.por_tipo ?? {}).reduce((a, v) => a + Object.values(v).reduce((x, y) => x + y, 0), 0);
  const porPartido = {};
  for (const p of ORDEM_PARTIDOS) porPartido[p] = { favor: 0, abstencao: 0, contra: 0, n: 0 };
  for (const x of j.blocos?.posicoes?.dados?.partidos ?? []) if (x.partido in porPartido) porPartido[x.partido] = { favor: x.contagens.favor, abstencao: x.contagens.abstencao, contra: x.contagens.contra, n: x.n };
  const coincidencia = {};
  for (const x of j.blocos?.concordancia?.dados?.pares ?? []) { coincidencia[`${x.a}|${x.b}`] = { n: x.n, pct: Math.round(x.coincide) }; coincidencia[`${x.b}|${x.a}`] = coincidencia[`${x.a}|${x.b}`]; }
  const aut = j.blocos?.decisao?.dados?.autores ?? [];
  const entradas = { total: j.blocos?.decisao?.n?.iniciativas ?? 0, autores: aut.map((a) => ({ autor: a.autor, n: a.n })) };
  return { ...per, inicio: primeiroDia(per), fim: ultimoDia(per), dadosAte: j.dados_ate ?? ultimoDia(per), decisoes, totalDecisoes, votacoes: j.blocos?.posicoes?.dados?.n_votacoes_principais ?? 0, porPartido, coincidencia, entradas, mesIncompleto: !!j.mes_incompleto };
}

/** Iniciativas com decisão final no mês (até à data dos dados), para listar no resumo mensal. */
export function decididasDoMes(itens, per, dadosAte) {
  const inicio = primeiroDia(per), fim = dadosAte && dadosAte < ultimoDia(per) ? dadosAte : ultimoDia(per);
  return itens.filter((i) => ['aprovada', 'rejeitada'].includes(i.decisao) && i.decisao_data >= inicio && i.decisao_data <= fim)
    .sort((a, b) => a.decisao_data.localeCompare(b.decisao_data) || Number(a.numero) - Number(b.numero));
}
