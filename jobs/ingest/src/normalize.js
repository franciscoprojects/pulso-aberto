import { createHash } from 'node:crypto';
import { norm } from './texto.js';
import { parseDetalhe } from './parse-votacao.js';
import { derivarEstado } from './derive-estado.js';

export const PARTIDOS_CONHECIDOS = ['PSD', 'PS', 'CH', 'IL', 'L', 'BE', 'PCP', 'PAN', 'JPP', 'CDS-PP'];

const ARRAY = (v) => (Array.isArray(v) ? v : []);
const dia = (s) => (typeof s === 'string' && s ? s.slice(0, 10) : null);

/** JSON dentro de JSON: tolera string, objeto ou lixo. */
export function jsonDuplo(v) {
  if (v == null || v === '') return null;
  if (typeof v !== 'string') return v;
  try { return JSON.parse(v); } catch { return null; }
}

export function autorTipo(raw) {
  if (ARRAY(raw.IniAutorGruposParlamentares).length || ARRAY(raw.IniAutorDeputados).length) return 'GP';
  const n = norm(raw.IniAutorOutros?.nome);
  if (n.startsWith('governo')) return 'GOVERNO';
  if (n === 'par' || n.includes('presidente da assembleia')) return 'PAR';
  if (n.includes('assembleia legislativa')) return 'REGIAO';
  if (n.startsWith('comiss')) return 'COMISSAO';
  if (n.startsWith('cidad')) return 'CIDADAOS';
  if (n.startsWith('deputados')) return 'DEPUTADOS';
  return 'DEPUTADOS';
}

/**
 * Normaliza uma iniciativa crua da AR.
 * @returns {{ini:object, autores:object[], fases:object[], votacoes:object[], votacoes_partido:object[]}}
 */
export function normalizarIniciativa(raw, { partidos, representados, publicarTipo = () => 1, agora = 0 }) {
  const eventos = ARRAY(raw.IniEventos).map((e, i) => ({
    evt_id: String(e.EvtId ?? e.OevId ?? `${raw.IniId}-${i}`),
    fase: e.Fase ?? '',
    codigo_fase: e.CodigoFase ?? null,
    data: dia(e.DataFase),
    ordem: i,
    votacoes: ARRAY(e.Votacao).map((v) => ({
      vot_id: String(v.id), data: dia(v.data), resultado: v.resultado ?? null,
      unanime: v.unanime === 'unanime' ? 1 : 0, detalhe_raw: v.detalhe ?? null, _unanime: v.unanime ?? null,
    })),
  }));

  const estado = derivarEstado({ tipo_desc: raw.IniDescTipo ?? '', eventos });
  const datas = eventos.map((e) => e.data).filter(Boolean).sort();

  const autores = [
    ...ARRAY(raw.IniAutorGruposParlamentares).map((g) => ({ tipo: 'GP', sigla: g.GP ?? '', nome: g.GP ?? '' })),
    ...ARRAY(raw.IniAutorDeputados).map((d) => ({ tipo: 'DEPUTADO', sigla: d.GP ?? '', nome: d.nome ?? '' })),
  ];
  if (raw.IniAutorOutros?.nome) autores.push({ tipo: 'OUTRO', sigla: raw.IniAutorOutros.sigla ?? '', nome: raw.IniAutorOutros.nome });

  const votacoes = [];
  const votacoes_partido = [];
  for (const e of eventos) {
    for (const v of e.votacoes) {
      const p = parseDetalhe(v.detalhe_raw, { partidos, unanime: v._unanime, representados });
      votacoes.push({
        vot_id: v.vot_id, ini_id: String(raw.IniId), evt_id: e.evt_id, fase: e.fase, data: v.data,
        resultado: v.resultado, unanime: v.unanime, detalhe_raw: v.detalhe_raw, parse_estado: p.estado,
        _desconhecidos: p.desconhecidos, _individuais: p.individuais,
      });
      for (const l of p.linhas) votacoes_partido.push({ vot_id: v.vot_id, ...l });
    }
  }

  // Comissão competente (AR): último evento com `Comissao`; preferir Competente='S'.
  let comissao = null;
  for (const e0 of ARRAY(raw.IniEventos)) {
    const lista = ARRAY(jsonDuplo(e0.Comissao));
    if (!lista.length) continue;
    const c = lista.find((x) => x?.Competente === 'S') ?? lista[0];
    if (c?.IdComissao) comissao = { id: String(c.IdComissao), nome: String(c.Nome ?? '').trim() };
  }

  const ini = {
    ini_id: String(raw.IniId), leg: raw.IniLeg ?? '', numero: raw.IniNr ?? null,
    tipo_cod: raw.IniTipo ?? '', tipo_desc: raw.IniDescTipo ?? '',
    sessao: raw.IniSel != null ? Number(raw.IniSel) : null, titulo: raw.IniTitulo ?? '',
    url_texto: raw.IniLinkTexto || null,
    url_texto_fmt: (raw.IniLinkTexto || '').match(/fich=[^&]*\.(pdf|docx|doc)(?:&|$)/i)?.[1]?.toLowerCase() ?? null,
    autor_tipo: autorTipo(raw),
    data_entrada: eventos.find((e) => norm(e.fase) === 'entrada')?.data ?? datas[0] ?? null,
    data_ultima_fase: datas.length ? datas[datas.length - 1] : null,
    marco: estado.marco, decisao: estado.decisao, decisao_data: estado.decisao_data,
    votacao_decisiva_id: estado.votacao_decisiva_id,
    publicada_no_site: publicarTipo(raw.IniDescTipo ?? '') ? 1 : 0,
    fase_atual: eventos.length ? eventos[eventos.length - 1].fase : null,
    comissao_id: comissao?.id ?? null,
    atualizada_em: agora,
  };
  const conteudo = JSON.stringify([ini, autores, eventos.map((e) => [e.evt_id, e.fase, e.data]), votacoes.map((v) => [v.vot_id, v.resultado, v.detalhe_raw])]);
  ini.hash_norm = createHash('sha256').update(conteudo).digest('hex');

  return {
    ini, autores,
    fases: eventos.map(({ evt_id, fase, codigo_fase, data, ordem }) => ({ ini_id: ini.ini_id, evt_id, fase, codigo_fase, data, ordem })),
    votacoes, votacoes_partido, regra: estado.regra, comissao,
  };
}
