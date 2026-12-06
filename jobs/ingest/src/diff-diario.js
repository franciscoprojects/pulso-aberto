// Comparação diária entre o índice publicado no site e o que a AR publica agora.
// Funções puras (sem rede), para testes. Campos do índice: id, t(ipo), n, ti, m(arco), d(ecisão), u(ltima fase), v(otação).

const CAMPOS = ['m', 'd', 'u', 'v'];
const rotulo = (x) => `${x.t ?? '?'} ${x.n ?? '?'}/XVII`;

/** @returns {{novas:object[], alteradas:object[], desaparecidas:object[]}} */
export function compararIndices(anterior, atual) {
  const antes = new Map(anterior.map((x) => [String(x.id), x]));
  const novas = []; const alteradas = []; const vistos = new Set();
  for (const x of atual) {
    const id = String(x.id); vistos.add(id);
    const a = antes.get(id);
    if (!a) { novas.push(x); continue; }
    const campos = CAMPOS.filter((c) => (a[c] ?? null) !== (x[c] ?? null));
    if (campos.length) alteradas.push({ id, rotulo: rotulo(x), titulo: x.ti, campos, de: Object.fromEntries(campos.map((c) => [c, a[c] ?? null])), para: Object.fromEntries(campos.map((c) => [c, x[c] ?? null])), nova_votacao: campos.includes('v') && !!x.v });
  }
  const desaparecidas = anterior.filter((x) => !vistos.has(String(x.id)));
  return { novas, alteradas, desaparecidas };
}

const dias = (a, b) => Math.floor((Date.parse(b) - Date.parse(a)) / 864e5);

/**
 * Avisos de frescura. Recessos parlamentares são normais, por isso só avisa (não falha).
 * @param {{maxDataFase:string|null, hoje:string, descarregadoEmSite:string|null, agora:string}} p
 */
export function avisosFrescura({ maxDataFase, hoje, descarregadoEmSite, agora, limiteDias = 10, limiteSiteHoras = 36 }) {
  const avisos = [];
  if (!maxDataFase) avisos.push('Sem data de última fase nos dados da AR.');
  else if (dias(maxDataFase, hoje) > limiteDias) avisos.push(`A AR não regista atividade há ${dias(maxDataFase, hoje)} dias (última: ${maxDataFase}). Pode ser pausa parlamentar; confirmar.`);
  if (descarregadoEmSite && (Date.parse(agora) - Date.parse(descarregadoEmSite)) / 36e5 > limiteSiteHoras) avisos.push(`O site publicado tem dados com mais de ${limiteSiteHoras} h (descarregados em ${descarregadoEmSite}).`);
  return avisos;
}

const tem = (r) => r.novas.length || r.alteradas.length;
export const haMudancas = tem;

export function digestMarkdown({ data, r, avisos, total }) {
  const L = [`# Acompanhamento da AR — ${data}`, '', `Iniciativas da XVII Legislatura: ${total}. Novas: ${r.novas.length}. Alteradas (fase, decisão ou votação): ${r.alteradas.length}.`, ''];
  if (r.desaparecidas.length) L.push(`**Atenção:** ${r.desaparecidas.length} iniciativa(s) do site já não constam nos dados da AR.`, '');
  const lim = 25;
  if (r.novas.length) { L.push('## Novas'); for (const x of r.novas.slice(0, lim)) L.push(`- ${rotulo(x)} — ${x.ti}`); if (r.novas.length > lim) L.push(`- … e mais ${r.novas.length - lim}`); L.push(''); }
  if (r.alteradas.length) { L.push('## Alteradas'); for (const x of r.alteradas.slice(0, lim)) L.push(`- ${x.rotulo} — ${x.titulo} (${x.campos.join(', ')})${x.nova_votacao ? ' · nova votação' : ''}`); if (r.alteradas.length > lim) L.push(`- … e mais ${r.alteradas.length - lim}`); L.push(''); }
  if (avisos.length) { L.push('## Avisos'); for (const a of avisos) L.push(`- ${a}`); L.push(''); }
  if (!tem(r) && !avisos.length) L.push('Sem alterações desde a última publicação do site.');
  return L.join('\n');
}
