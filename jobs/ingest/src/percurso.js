// Percurso de uma proposta: datas por etapa e próximo evento. Funções puras, partilhadas pelo site e pelo índice.
export const ETAPAS = [['Entrada', ['entrada', 'admitida']], ['Comissão', ['em_comissao']], ['Debate', ['debate']], ['Votação', ['votada_generalidade', 'votada_final']], ['Fim do processo', ['publicada', 'encerrada']]];
const sem = (s) => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Etapa (0 a 4) a que pertence uma fase do registo oficial, pelo nome. A comissão é testada antes da votação
 *  para que «baixa à comissão sem votação» não conte como votação. */
export function etapaDaFase(nome) {
  const n = sem(nome);
  if (/publicac/.test(n)) return 4;
  if (/comiss/.test(n)) return 1;
  if (/discuss|debate/.test(n)) return 2;
  if (/vota/.test(n)) return 3;
  return 0;
}

/** Para cada etapa: estado ('feita' | 'atual' | 'futura'), data (a mais antiga das fases dessa etapa) e marca final.
 *  Só se atribuem datas a etapas já atingidas; o fim leva a data da decisão quando existe. */
export function percurso({ fases = [], atual, decisao = null, decisao_data = null }) {
  const datas = Array(ETAPAS.length).fill(null);
  for (const f of fases) {
    const i = etapaDaFase(f.fase);
    if (i > atual || !f.data) continue;
    if (datas[i] === null || f.data < datas[i]) datas[i] = f.data;
  }
  if (decisao && decisao_data && atual === ETAPAS.length - 1) datas[atual] = decisao_data;
  const marca = atual === ETAPAS.length - 1 ? (decisao === 'aprovada' ? 'aprovada' : decisao === 'rejeitada' ? 'rejeitada' : null) : null;
  return ETAPAS.map(([nome], i) => ({ nome, estado: i < atual ? 'feita' : i === atual ? 'atual' : 'futura', data: datas[i], marca: i === ETAPAS.length - 1 ? marca : null }));
}

/** Próximo evento segundo a Agenda Parlamentar oficial (só reuniões plenárias com a proposta na ordem do dia). */
export function proximoEvento(agenda, id, hoje) {
  if (!agenda?.disponivel) return undefined;
  const d = (agenda.dias ?? []).filter((x) => x.dia >= hoje).find((x) => x.iniciativas.some((i) => String(i.id) === String(id)));
  return d ? { dia: d.dia, votacoes: !!d.votacoes } : null;
}

/** Índice (0 a 4) da etapa em que está uma proposta, a partir do marco; -1 se desconhecido. */
export const etapaAtual = (marco) => ETAPAS.findIndex(([, ms]) => ms.includes(marco));

/** Datas por etapa para o índice do site (vetor de 5 datas ou null), ou null se não houver nenhuma. */
export function datasParaIndice({ fases, marco, decisao, decisao_data }) {
  const atual = etapaAtual(marco);
  if (atual < 0) return null;
  const d = percurso({ fases, atual, decisao, decisao_data }).map((x) => x.data);
  return d.some(Boolean) ? d : null;
}
