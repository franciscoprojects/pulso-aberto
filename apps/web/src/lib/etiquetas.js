export const ESTADO_FILTRO = [
  ['em_curso', 'Em curso'], ['aprovada', 'Aprovada'], ['rejeitada', 'Rejeitada'], ['retirada', 'Retirada'], ['prejudicada', 'Prejudicada'],
];
const MARCO = {
  entrada: 'Entrada', admitida: 'Admitida', em_comissao: 'Em comissão', debate: 'Em debate',
  votada_generalidade: 'Aprovada na generalidade, ainda em processo', votada_final: 'Votada', publicada: 'Publicada', encerrada: 'Encerrada',
};
export const chaveEstado = (m, d) => (d ? d : 'em_curso');
export function rotuloEstado(m, d) {
  if (d === 'aprovada') return m === 'publicada' ? 'Aprovada e publicada' : 'Aprovada';
  if (d === 'rejeitada') return 'Rejeitada';
  if (d === 'retirada') return 'Retirada';
  if (d === 'prejudicada') return 'Prejudicada';
  return MARCO[m] ?? 'Em curso';
}
export const POSICAO = { favor: 'A favor', contra: 'Contra', abstencao: 'Abstenção', ausente: 'Ausente' };
const AUTOR = { GOVERNO: 'Governo', PAR: 'Presidente da Assembleia da República', REGIAO: 'Assembleia Legislativa regional', COMISSAO: 'Comissão', CIDADAOS: 'Cidadãos', DEPUTADOS: 'Deputados' };
export const rotuloProponentes = (p) => (p.autor_tipo === 'GP' ? p.gps.join(', ') : (p.autor_outro ?? AUTOR[p.autor_tipo] ?? p.autor_tipo));
export const fmtData = (s) => (s ? s.split('-').reverse().join('/') : '');
export const FORMATO = { pdf: 'PDF', docx: 'Word', doc: 'Word' };
