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
// Data e hora (ao minuto) da consulta à Assembleia, em hora de Lisboa. Sem instante guardado, só a data.
export function consulta(meta) {
  const iso = meta.descarregado_em ?? meta.gerado_em;
  if (!iso) return { data: fmtData(meta.consultado_em), hora: null, texto: fmtData(meta.consultado_em) };
  const p = Object.fromEntries(new Intl.DateTimeFormat('pt-PT', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  const data = `${p.day}/${p.month}/${p.year}`, hora = `${p.hour}:${p.minute}`;
  return { data, hora, texto: `${data} às ${hora} (hora de Lisboa)` };
}

const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** «quarta-feira, 16 de dezembro» a partir de AAAA-MM-DD. */
export const diaPt = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${SEMANA[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${d} de ${MESES[m - 1]}`; };
