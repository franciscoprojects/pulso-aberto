// Exploração (só leitura): fontes oficiais da composição por grupo parlamentar.
import { UA } from './src/descobrir.js';
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#38;/g, '&');
const get = async (u) => { const r = await fetch(u, { headers: { 'user-agent': UA } }); if (!r.ok) throw new Error(`${u.slice(0, 90)} HTTP ${r.status}`); return r; };
const texto = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const B = 'https://www.parlamento.pt';

const idx = await (await get(`${B}/Cidadania/Paginas/DadosAbertos.aspx`)).text();
const todos = [...idx.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => [decode(m[1]), texto(m[2])]);
console.log('LINKS_BASE', JSON.stringify(todos.filter(([h, t]) => /informa[cç][aã]o.?base|InformacaoBase|agenda|deputad/i.test(h + t)).slice(0, 30)));

for (const p of ['/DeputadoGP/Paginas/GruposParlamentaresI.aspx', '/DeputadoGP/Paginas/AlteracoesComposicaoPlenario.aspx']) {
  const h = await (await get(B + p)).text();
  console.log('PAGINA', p, 'TEXTO', texto(h).slice(0, 2500));
  console.log('FICH', p, JSON.stringify([...h.matchAll(/href="([^"]*(?:fich=|\.json|\.xml|\.txt)[^"]*)"/gi)].map((m) => decode(m[1])).slice(0, 10)));
}
