import { iniciativas } from '../lib/dados.js';
import { ids } from '../lib/estatisticas.js';
export function GET({ site }) {
  const base = (site?.href ?? 'https://pulsoaberto.pt/').replace(/\/$/, '');
  const fixas = ['/', '/sobre/', '/metodologia/', '/privacidade/', '/neutralidade-e-financiamento/', '/fontes-e-reutilizacao-de-dados/', '/enquadramento-legal/', '/o-que-vai-mudar/', '/partidos-em-numeros/', '/metodologia-estatisticas/', '/contacto/', '/versao/'];
  const urls = [...fixas, ...ids.map((b) => `/partidos-em-numeros/${b}/`), ...iniciativas.map((p) => `/p/${p.id}/`)];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${base}${u}</loc></url>`).join('\n')}\n</urlset>\n`, { headers: { 'content-type': 'application/xml' } });
}
