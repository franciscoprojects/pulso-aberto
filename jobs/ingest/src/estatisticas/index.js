// Estatísticas por grupo parlamentar (Fase A): envelope JSON, CSV gémeo, flags e modo eleitoral.
import { ORDEM_PARTIDOS, LUGARES_XVII } from '@pulso/shared';
import { BLOCOS, OUTROS_AUTORES } from './blocos.js';

export const SCHEMA = 'pulso.estatistica/1';
export const CONFIG_OMISSAO = Object.freeze({
  blocos: { concordancia: { ativo: false }, apoio: { ativo: false } }, // até confirmação do Francisco
  periodo_eleitoral: { ativo: false, ate: null },
  contexto_governo: null, // { partidos: [...], fonte_url, consultado_em } só com fonte oficial
});

const ativo = (cfg, id) => cfg.blocos?.[id]?.ativo !== false;

/**
 * @param {{raw:object,n:object}[]} itens
 * @param {{dadosAte:string, sha256?:string, calculadoEm?:string, legislatura?:string}} meta
 * @returns {{ envelopes: Record<string,object>, csv: Record<string,string> }}
 */
export function calcularEstatisticas(itens, meta, config = CONFIG_OMISSAO) {
  const cfg = { ...CONFIG_OMISSAO, ...config };
  const envelopes = {}; const csv = {};
  const eleitoral = cfg.periodo_eleitoral?.ativo;
  for (const [id, b] of Object.entries(BLOCOS)) {
    if (!ativo(cfg, id)) continue;
    const base = { schema: SCHEMA, id, titulo: b.titulo, legislatura: meta.legislatura ?? 'XVII', dados_ate: meta.dadosAte, calculado_em: meta.calculadoEm ?? new Date().toISOString(), comparativo: b.comparativo };
    if (b.comparativo && eleitoral) { envelopes[id] = { ...base, oculto: true, ate: cfg.periodo_eleitoral.ate ?? null }; continue; }
    const { n, dados } = b.fn(itens, { dadosAte: meta.dadosAte });
    envelopes[id] = {
      ...base, fonte: { nome: 'Assembleia da República, dados abertos', ficheiro: `Iniciativas${meta.legislatura ?? 'XVII'}`, sha256: meta.sha256 ?? null },
      versoes: { estado_regras: 'R1-R8', parser_votacao: '1', esquema: '1' },
      ordem: [...ORDEM_PARTIDOS, ...OUTROS_AUTORES], lugares: LUGARES_XVII, n, dados,
    };
    csv[id] = paraCsv(id, dados);
  }
  return { envelopes, csv, contexto_governo: cfg.contexto_governo };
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
