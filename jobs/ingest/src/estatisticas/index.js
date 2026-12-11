// Estatísticas por grupo parlamentar (Fase A): envelope JSON, CSV gémeo, flags e modo eleitoral.
import { ORDEM_PARTIDOS, LUGARES_XVII } from '@pulso/shared';
import { BLOCOS, OUTROS_AUTORES } from './blocos.js';
import { classeTipo } from './extrair.js';
import { periodosPadrao, filtrarPeriodo, LEGISLATURA, mesesDe, limitesMes } from './periodos.js';

export const SCHEMA = 'pulso.estatistica/1';
export const CONFIG_OMISSAO = Object.freeze({
  blocos: { concordancia: { ativo: false }, apoio: { ativo: false } }, // até confirmação do responsável
  periodo_eleitoral: { ativo: false, ate: null },
  contexto_governo: null, // { partidos: [...], fonte_url, consultado_em } só com fonte oficial
});

const ativo = (cfg, id) => cfg.blocos?.[id]?.ativo !== false;

/** Período redundante: dados iguais, ou cobre pelo menos 99 % da base da legislatura inteira. */
const quaseIgual = (e, leg) => {
  if (!leg || leg.oculto) return false;
  if (JSON.stringify(e.dados) === JSON.stringify(leg.dados)) return true;
  const a = Object.values(e.n)[0], b = Object.values(leg.n)[0];
  return typeof a === 'number' && typeof b === 'number' && b > 0 && a / b >= 0.99;
};

/** Calcula um bloco para um período; `vazio` quando não há dados no período. */
function envelopeDe(id, b, itens, meta, cfg, periodo) {
  const base = { schema: SCHEMA, id, titulo: b.titulo, legislatura: meta.legislatura ?? 'XVII', dados_ate: meta.dadosAte, calculado_em: meta.calculadoEm ?? new Date().toISOString(), comparativo: b.comparativo, periodo: { id: periodo.id, rotulo: periodo.rotulo, de: periodo.de, ate: periodo.ate, base: b.base } };
  if (b.comparativo && cfg.periodo_eleitoral?.ativo) return { env: { ...base, oculto: true, ate: cfg.periodo_eleitoral.ate ?? null }, csv: null };
  const vista = filtrarPeriodo(itens, periodo, b.base);
  const { n, dados } = b.fn(vista, { dadosAte: meta.dadosAte });
  const vazio = Object.values(n).every((v) => !v);
  const env = {
    ...base, fonte: { nome: 'Assembleia da República, dados abertos', ficheiro: `Iniciativas${meta.legislatura ?? 'XVII'}`, sha256: meta.sha256 ?? null },
    versoes: { estado_regras: 'R1-R8', parser_votacao: '1', esquema: '2' },
    ordem: [...ORDEM_PARTIDOS, ...OUTROS_AUTORES], lugares: LUGARES_XVII, n, vazio, dados: vazio ? null : dados,
  };
  return { env, csv: vazio ? null : paraCsv(id, dados) };
}

/**
 * @param {{raw:object,n:object}[]} itens
 * @param {{dadosAte:string, sha256?:string, calculadoEm?:string, legislatura?:string}} meta
 * Chaves: `<bloco>` (legislatura inteira) e `<bloco>@<periodo>`.
 */
export function calcularEstatisticas(itens, meta, config = CONFIG_OMISSAO) {
  const cfg = { ...CONFIG_OMISSAO, ...config };
  const envelopes = {}; const csv = {};
  const periodos = periodosPadrao(meta.dadosAte, cfg.contexto_governo);
  for (const periodo of periodos) {
    for (const [id, b] of Object.entries(BLOCOS)) {
      if (!ativo(cfg, id)) continue;
      if (periodo.id !== LEGISLATURA && !b.base) continue; // blocos sem base de datas só para a legislatura inteira
      const { env, csv: c } = envelopeDe(id, b, itens, meta, cfg, periodo);
      const chave = periodo.id === LEGISLATURA ? id : `${id}@${periodo.id}`;
      // sem opções redundantes: se o período dá exatamente o mesmo que a legislatura inteira, não se publica
      if (periodo.id !== LEGISLATURA && !env.oculto && quaseIgual(env, envelopes[id])) continue;
      envelopes[chave] = env; if (c) csv[chave] = c;
    }
  }
  return { envelopes, csv, contexto_governo: cfg.contexto_governo, periodos };
}

/** Decisões finais tomadas no período (data da decisão no período), por tipo de iniciativa. Base diferente de `decisao` (que parte da data de entrada). */
export function decisoesNoMes(itens, p) {
  const t = {};
  for (const { n } of itens) {
    const d = n.ini.decisao; const dd = n.ini.decisao_data;
    if (!d || !dd || dd < p.de || dd > p.ate) continue;
    const c = (t[classeTipo(n.ini.tipo_desc)] ??= { aprovada: 0, rejeitada: 0, retirada: 0, prejudicada: 0 });
    c[d] = (c[d] ?? 0) + 1;
  }
  return { definicao: 'iniciativas cuja decisão final tem data no período, por tipo (lei, resolução, outros)', por_tipo: t };
}

/** Resumo por mês (para reutilização, p.ex. publicações mensais): decisões, posições e coincidência. */
export function calcularMensal(itens, meta, config = CONFIG_OMISSAO, desde = '2025-06') {
  const cfg = { ...CONFIG_OMISSAO, ...config };
  const out = {};
  for (const ym of mesesDe(desde, meta.dadosAte)) {
    const { de, ate } = limitesMes(ym);
    const periodo = { id: ym, rotulo: ym, de, ate: ate < meta.dadosAte ? ate : meta.dadosAte };
    const blocos = {}; const incompleto = ate > meta.dadosAte;
    for (const id of ['decisao', 'posicoes', 'concordancia']) {
      if (!ativo(cfg, id)) continue;
      const { env } = envelopeDe(id, BLOCOS[id], itens, meta, cfg, periodo);
      blocos[id] = env;
    }
    out[ym] = { schema: 'pulso.estatistica.mensal/1', mes: ym, mes_incompleto: incompleto, dados_ate: meta.dadosAte, decisoes_no_mes: decisoesNoMes(itens, periodo), blocos };
  }
  return out;
}

const esc = (v) => (v == null ? '' : /[";\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
const tabela = (cab, linhas) => '﻿' + [cab, ...linhas].map((l) => l.map(esc).join(';')).join('\r\n') + '\r\n';

export function paraCsv(id, d) {
  switch (id) {
    case 'autoria': return tabela(['Autor', 'Lugares', 'Total', 'Leis', 'Resoluções', 'Outros', 'Co-autoria'], d.autores.map((a) => [a.autor, LUGARES_XVII[a.autor] ?? '', a.total, a.lei, a.resolucao, a.outros, a.co_autoria]));
    case 'ritmo': return tabela(['Mês', 'Partido', 'Iniciativas'], Object.entries(d.series).flatMap(([p, s]) => d.meses.map((m, i) => [m, p, s[i]])));
    case 'decisao': return tabela(['Autor', 'Iniciativas', 'Aprovada', 'Rejeitada', 'Retirada', 'Em curso', 'Outros', '% aprovada das decididas'], d.autores.map((a) => [a.autor, a.n, a.aprovada, a.rejeitada, a.retirada, a.em_curso, a.outros, a.aprovada_pct_das_decididas]));
    case 'funil': return tabela(['Tipo', 'Autor', 'Apresentadas', 'Admitidas', 'Votadas', 'Aprovadas 1.ª votação', 'Aprovadas votação final global', 'Publicadas', 'Retiradas'], [['Leis', d.leis], ['Resoluções', d.resolucoes]].flatMap(([t, l]) => l.map((a) => [t, a.autor, a.apresentadas, a.admitidas, a.votadas, a.aprovadas_1a, a.aprovadas_final, a.publicadas, a.retiradas])));
    case 'posicoes': return tabela(['Partido', 'Votações com posição', 'A favor (%)', 'Contra (%)', 'Abstenção (%)', 'A favor', 'Contra', 'Abstenção', 'Sem registo'], d.partidos.map((p) => [p.partido, p.n, p.favor, p.contra, p.abstencao, p.contagens.favor, p.contagens.contra, p.contagens.abstencao, p.sem_registo]));
    case 'concordancia': return tabela(['Partido A', 'Partido B', 'Votações em comum', 'Posição coincidiu (%)'], d.pares.map((p) => [p.a, p.b, p.n, p.coincide]));
    case 'apoio': return tabela(['Autor', 'Iniciativas do autor', 'Partido votante', 'Votações', 'A favor (%)'], d.autores.flatMap((a) => a.votantes.map((v) => [a.autor, a.iniciativas, v.partido, v.n, v.favor])));
    case 'areas': return tabela(['Comissão', 'Iniciativas', 'Aprovada', 'Rejeitada', 'Retirada', 'Em curso', 'Outros'], [...d.comissoes, ...(d.sem_baixa ? [{ nome: 'Sem baixa a comissão', ...d.sem_baixa }] : []), ...(d.multi ? [{ nome: 'Mais de uma comissão', ...d.multi }] : [])].map((c) => [c.nome, c.iniciativas, c.aprovada, c.rejeitada, c.retirada, c.em_curso, c.outros]));
    case 'areas_partido': return tabela(['Partido', 'Comissão', 'Iniciativas', 'Total do partido'], d.partidos.flatMap((p) => d.colunas.filter((c) => p.por_comissao[c.id]).map((c) => [p.partido, c.nome, p.por_comissao[c.id], p.total])));
    case 'tempos': return tabela(['Tipo', 'Marco', 'Iniciativas', 'Mediana (dias)', 'P90 (dias)'], d.tipos.flatMap((t) => [['1.ª votação', t.ate_1a_votacao], ['Votação final global', t.ate_votacao_final_global], ['Publicação', t.ate_publicacao]].filter(([, v]) => v).map(([m, v]) => [t.tipo, m, v.n, v.mediana, v.p90])));
    case 'debates': return tabela(['Medida', 'Grupo', 'Valor'], [...Object.entries(d.intervencoes.por_grupo).map(([g, n]) => ['Intervenções em plenário', g, n]), ['Intervenções em plenário', 'Governo', d.intervencoes.governo], ...Object.entries(d.relatorias).map(([g, n]) => ['Relatorias em comissão', g, n])]);
    default: throw new Error(`bloco sem CSV: ${id}`);
  }
}
