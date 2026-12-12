import { ordenarPartidos } from '@pulso/shared';
import { datasParaIndice } from './percurso.js';
// Converte a iniciativa normalizada no formato consumido pelo site estático.
export const URL_OFICIAL = (iniId) => `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=${encodeURIComponent(iniId)}`;

export function paraSite(raw, n) {
  const { ini } = n;
  const v = n.votacoes.find((x) => x.vot_id === ini.votacao_decisiva_id) ?? null;
  const por = {};
  if (v) for (const l of n.votacoes_partido.filter((x) => x.vot_id === v.vot_id)) (por[l.partido] ??= []).push(l);
  const gps = (raw.IniAutorGruposParlamentares ?? []).map((g) => g.GP).filter(Boolean);
  return {
    id: ini.ini_id, tipo: ini.tipo_desc, numero: ini.numero, titulo: ini.titulo, sessao: ini.sessao,
    autor_tipo: ini.autor_tipo, gps, autor_outro: raw.IniAutorOutros?.nome ?? null,
    data_entrada: ini.data_entrada, fase_atual: ini.fase_atual, data_ultima_fase: ini.data_ultima_fase,
    marco: ini.marco, decisao: ini.decisao, decisao_data: ini.decisao_data,
    comissao: n.comissao,
    texto: ini.url_texto ? { url: ini.url_texto, formato: ini.url_texto_fmt } : null,
    fases: n.fases.map((f) => ({ fase: f.fase, data: f.data })),
    votacao: v ? {
      fase: v.fase, data: v.data, resultado: v.resultado, unanime: !!v.unanime, parse_estado: v.parse_estado,
      partidos: ordenarPartidos(Object.entries(por), ([partido]) => partido).map(([partido, ls]) => ({
        partido,
        posicoes: ls.map((l) => ({ posicao: l.posicao, n_deputados: l.n_deputados, inferido: !!l.inferido })),
        dividido: ls.length > 1 || ls.some((l) => l.n_deputados != null),
      })),
    } : null,
    url_oficial: URL_OFICIAL(ini.ini_id),
  };
}

/** Índice compacto para filtros no browser. */
export function paraIndice(p) {
  const pos = {};
  for (const x of p.votacao?.partidos ?? []) pos[x.partido] = [...new Set(x.posicoes.map((q) => q.posicao))];
  return {
    id: p.id, t: p.tipo, n: p.numero, ti: p.titulo, m: p.marco, d: p.decisao,
    a: p.autor_tipo === 'GP' ? p.gps : [p.autor_outro ?? p.autor_tipo],
    e: p.data_entrada, u: p.data_ultima_fase, v: p.votacao?.data ?? null, c: p.comissao?.nome ?? null, p: pos,
    et: datasParaIndice(p), // datas por etapa (Entrada, Comissão, Debate, Votação, Fim) para as bolinhas dos cartões
  };
}
