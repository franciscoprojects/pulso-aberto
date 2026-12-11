// Exploração (só leitura): encontra o ficheiro aberto da Agenda Parlamentar da AR e mostra estrutura e amostra.
// Uso: node explorar-agenda.mjs [url-do-ficheiro]. Não escreve nada; serve para desenhar o post "vai a votos".
import { UA } from './src/descobrir.js';

const PAGINA = 'https://www.parlamento.pt/Cidadania/Paginas/DABoletimInformativo.aspx';
const get = async (u) => {
  const r = await fetch(u, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(60000) });
  console.log(`GET ${u} -> HTTP ${r.status} ${r.headers.get('content-type')}`);
  return r;
};

let alvo = process.argv[2];
if (!alvo) {
  const h = await (await get(PAGINA)).text();
  const links = [...h.matchAll(/href="([^"]+)"/gi)].map((m) => m[1].replace(/&amp;/g, '&')).filter((x) => /fich=|\.json|\.xml|agenda/i.test(x));
  console.log(`página: ${h.length} bytes; hrefs: ${[...h.matchAll(/href=/gi)].length}`);
  for (const m of h.matchAll(/(json|xml|fich=|agenda)/gi)) { const i = m.index; console.log('ctx:', h.slice(Math.max(0, i - 120), i + 160).replace(/\s+/g, ' ')); if (m.index > 1e9) break; }
  console.log('ligações candidatas:\n' + [...new Set(links)].join('\n'));
  alvo = links.find((x) => /json/i.test(x) && /agenda/i.test(x)) ?? links.find((x) => /json/i.test(x));
  if (!alvo) { console.log('Nenhuma ligação JSON encontrada.'); process.exit(0); }
  alvo = new URL(alvo, PAGINA).toString();
}
const r = await get(alvo);
const txt = await r.text();
console.log(`tamanho: ${txt.length}`);
try {
  const j = JSON.parse(txt);
  const arr = Array.isArray(j) ? j : Object.values(j).find(Array.isArray) ?? [j];
  console.log(`registos: ${arr.length}; chaves do 1.º: ${Object.keys(arr[0] ?? {}).join(', ')}`);
  console.log('amostra:\n' + JSON.stringify(arr.slice(0, 3), null, 1).slice(0, 4000));
  const tipos = {}; for (const a of arr) { const k = a.extendedProps?.sectionName ?? a.SectionTitle ?? '?'; tipos[k] = (tipos[k] ?? 0) + 1; }
  console.log('contagem por tipo/secção:', JSON.stringify(tipos).slice(0, 1500));
  for (const a of arr.filter((x) => /plen/i.test(`${x.extendedProps?.sectionName} ${x.title}`)).slice(0, 30)) console.log('PLENÁRIO:', a.id, a.start, a.title, '|', a.extendedProps?.subtitle, '|', (a.extendedProps?.text ?? '').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').slice(0, Number(process.env.TEXTO_MAX ?? 900)), '| links:', [...(a.extendedProps?.text ?? '').matchAll(/BID=(\d+)/g)].map((m) => m[1]).join(','));
} catch { console.log('não é JSON; HTML: pistas');
  const set = new Set();
  for (const m of txt.matchAll(/(?:href|action|src)="([^"]+)"|(?:url|fetch|ajax|get|post)\s*[:(]\s*['"`]([^'"`]+)['"`]/gi)) { const v = (m[1] ?? m[2]).replace(/&amp;/g, '&'); if (!/\.(css|png|jpg|svg|woff2?|ico)(\?|$)/i.test(v) && !/^(#|mailto|javascript)/i.test(v)) set.add(v); }
  console.log([...set].slice(0, 150).join('\n'));
  for (const m of txt.matchAll(/(vota[cç][^<]{0,80}|json|\.ics|exportar|api\/)/gi)) console.log('ctx:', txt.slice(Math.max(0, m.index - 80), m.index + 120).replace(/\s+/g, ' ')); }
