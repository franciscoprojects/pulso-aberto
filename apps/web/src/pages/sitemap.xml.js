import { iniciativas } from '../lib/dados.js';
import { agruparPorComissao } from '../lib/comissoes.js';
import { ids, LUGARES } from '../lib/estatisticas.js';
export function GET({ site }) {
  const base = (site?.href ?? 'https://pulsoaberto.pt/').replace(/\/$/, '');
  const fixas = ['/', '/sobre/', '/metodologia/', '/privacidade/', '/neutralidade-e-financiamento/', '/fontes-e-reutilizacao-de-dados/', '/enquadramento-legal/', '/o-que-vai-mudar/', '/partidos-em-numeros/', '/metodologia-estatisticas/', '/como-funciona-o-parlamento/', '/contacto/', '/versao/', '/comissoes/', '/novidades/'];
  const comissoes = [...agruparPorComissao(iniciativas).keys()].map((i) => [`/comissoes/${i}/`, null]);
  const dia = (d) => (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : null);
const urls = [...fixas, ...Object.keys(LUGARES).map((g) => `/partidos/${g}/`), ...ids.map((b) => `/partidos-em-numeros/${b}/`)].map((u) => [u, null]).concat(comissoes).concat(iniciativas.map((p) => [`/p/${p.id}/`, dia(p.data_ultima_fase)]));
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, d]) => `<url><loc>${base}${u}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`, { headers: { 'content-type': 'application/xml' } });
}
