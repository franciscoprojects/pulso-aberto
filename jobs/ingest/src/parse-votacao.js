import { norm } from './texto.js';

const POSICOES = [
  [/^a favor$/, 'favor'],
  [/^contra$/, 'contra'],
  [/^abstencao$/, 'abstencao'],
  [/^ausencia$/, 'ausente'],
];

/**
 * Parser do campo `detalhe` (string HTML) de uma votação da AR. Secção 6.3 do plano.
 *
 * @param {string|null|undefined} detalhe
 * @param {{unanime?: string|null, partidos: Set<string>, representados?: string[]}} ctx
 *   `partidos`: siglas conhecidas (tabela partido). `representados`: partidos com
 *   representação na data da votação (para inferir unanimidade).
 * @returns {{estado: 'ok'|'inferido_unanime'|'sem_dados'|'falha',
 *            linhas: {partido:string, posicao:string, n_deputados:number|null, inferido:0|1}[],
 *            individuais: number, desconhecidos: string[]}}
 */
export function parseDetalhe(detalhe, ctx) {
  const partidos = ctx.partidos;
  const raw = (detalhe ?? '').trim();

  if (!raw) {
    if (ctx.unanime === 'unanime' && ctx.representados?.length) {
      return {
        estado: 'inferido_unanime',
        linhas: ctx.representados.map((p) => ({ partido: p, posicao: 'favor', n_deputados: null, inferido: 1 })),
        individuais: 0, desconhecidos: [],
      };
    }
    return { estado: 'sem_dados', linhas: [], individuais: 0, desconhecidos: [] };
  }

  const linhas = [];
  const vistos = new Set();
  const desconhecidos = [];
  let individuais = 0;
  let segmentoReconhecido = false;

  for (const seg of raw.split(/<br\s*\/?>/i)) {
    const m = seg.match(/^\s*([^:<]+?)\s*:\s*([\s\S]*)$/);
    if (!m) continue;
    const label = norm(m[1].replace(/<[^>]*>/g, ''));
    const alvo = POSICOES.find(([re]) => re.test(label));
    if (!alvo) continue;
    segmentoReconhecido = true;
    const posicao = alvo[1];

    for (const it of m[2].matchAll(/<i>([\s\S]*?)<\/i>/gi)) {
      const item = it[1].replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, ' ').trim();
      if (!item) continue;

      let partido = null;
      let n = null;
      const pref = item.match(/^(\d+)\s*-\s*(.+)$/);
      if (partidos.has(item)) {
        partido = item;
      } else if (pref && partidos.has(pref[2].trim())) {
        partido = pref[2].trim();
        n = Number(pref[1]);
      } else if (/\(([^()]+)\)\s*$/.test(item) && partidos.has(item.match(/\(([^()]+)\)\s*$/)[1].trim())) {
        individuais += 1; // deputado individual: não somado ao prefixo N- (plano 6.3, ponto 4)
        continue;
      } else {
        desconhecidos.push(item);
        continue;
      }
      const chave = `${partido}|${posicao}`;
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      linhas.push({ partido, posicao, n_deputados: n, inferido: 0 });
    }
  }

  if (desconhecidos.length > 0 || !segmentoReconhecido) {
    return { estado: 'falha', linhas, individuais, desconhecidos };
  }
  return { estado: 'ok', linhas, individuais, desconhecidos };
}
