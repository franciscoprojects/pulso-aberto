import { norm } from './texto.js';

/**
 * Derivação de estado em dois eixos (marco, decisao). Secção 6.2 do plano.
 *
 * @typedef {{vot_id:string, data:string, resultado:string}} Votacao
 * @typedef {{evt_id:string, fase:string, data:string, votacoes?:Votacao[]}} Evento
 * @param {{tipo_desc:string, eventos:Evento[]}} ini
 * @returns {{marco:string, decisao:string|null, decisao_data:string|null, votacao_decisiva_id:string|null, regra:string}}
 */
const FASES_VOTO_UNICO = new Set(['votacao deliberacao', 'votacao final', 'votacao global']);

const ePublicacaoDR = (e) => e.n.includes('publicacao dr');

export function derivarEstado(ini) {
  const eventos = [...ini.eventos].sort((a, b) => (a.data ?? '').localeCompare(b.data ?? ''));
  const fases = eventos.map((e) => ({ ...e, n: norm(e.fase) }));

  const resultadoDecisao = { aprovado: 'aprovada', rejeitado: 'rejeitada', prejudicado: 'prejudicada' };
  const votosDe = (pred) =>
    fases.filter(pred).flatMap((e) => (e.votacoes ?? []).map((v) => ({ ...v, data: v.data ?? e.data })))
      .sort((a, b) => (a.data ?? '').localeCompare(b.data ?? ''));
  const ultima = (arr) => (arr.length ? arr[arr.length - 1] : null);

  // Só conta a publicação no Diário da República ("Lei (Publicação DR)", "Resolução da AR (Publicação DR)").
  // "Decreto (Publicação)", "Publicação" e "(Publicação DAR)" são publicações no DAR, não entrada em vigor.
  const publicada = fases.some(ePublicacaoDR);
  const fecho = (r, marco, decisao, voto) => ({
    marco: publicada && marco !== 'encerrada' && decisao !== null ? 'publicada' : marco,
    decisao,
    decisao_data: voto?.data ?? null,
    votacao_decisiva_id: voto?.vot_id ?? null,
    regra: r,
  });

  // R1: retirada
  const retirada = fases.find((e) => e.n.includes('retirada da iniciativa'));
  if (retirada) return { marco: 'encerrada', decisao: 'retirada', decisao_data: retirada.data ?? null, votacao_decisiva_id: null, regra: 'R1' };

  const vfg = ultima(votosDe((e) => e.n.includes('votacao final global')));
  // R3 (confirmada com dados reais 2026-11-29): Projetos de Resolução, Deliberação, Inquéritos e Propostas de
  // Resolução são decididos numa só votação, cuja fase se chama "Votação Deliberação", "Votação final" ou "Votação global".
  const vd = ultima(votosDe((e) => FASES_VOTO_UNICO.has(e.n)));
  const vg = ultima(votosDe((e) => e.n.includes('votacao na generalidade')));

  const mapa = (v) => resultadoDecisao[norm(v.resultado)] ?? null;

  // R2 / R6: votação final global
  if (vfg) {
    const d = mapa(vfg);
    if (d === 'prejudicada') return fecho('R6', 'encerrada', d, vfg);
    if (d) return fecho('R2', d === 'rejeitada' ? 'encerrada' : 'votada_final', d, vfg);
  }
  // R3: tipos decididos numa só votação
  if (vd) {
    const d = mapa(vd);
    if (d) return fecho(d === 'prejudicada' ? 'R6' : 'R3', d === 'aprovada' ? 'votada_final' : 'encerrada', d, vd);
  }
  // R4 / R5 / R6: generalidade
  if (vg) {
    const d = mapa(vg);
    if (d === 'rejeitada') return fecho('R4', 'encerrada', d, vg);
    if (d === 'prejudicada') return fecho('R6', 'encerrada', d, vg);
    if (d === 'aprovada') {
      // Nunca "aprovada": só a generalidade foi votada (R5).
      return { marco: publicada ? 'publicada' : 'votada_generalidade', decisao: null, decisao_data: null, votacao_decisiva_id: vg.vot_id, regra: 'R5' };
    }
  }
  // R8: sem votação decisiva → marco pela última fase
  return { marco: marcoPelaUltimaFase(fases), decisao: null, decisao_data: null, votacao_decisiva_id: null, regra: 'R8' };
}

function marcoPelaUltimaFase(fases) {
  const tem = (s) => fases.some((e) => e.n.includes(s));
  if (fases.some(ePublicacaoDR)) return 'publicada';
  if (tem('discussao') ) return 'debate';
  if (tem('baixa comissao') || tem('comissao')) return 'em_comissao';
  if (tem('admissao') || tem('anuncio')) return 'admitida';
  return 'entrada';
}
