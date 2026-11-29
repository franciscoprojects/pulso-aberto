// Exploração (só leitura): fontes oficiais da composição por grupo parlamentar.
import { UA } from './src/descobrir.js';
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#38;/g, '&');
const get = async (u) => { const r = await fetch(u, { headers: { 'user-agent': UA } }); if (!r.ok) throw new Error(`${u.slice(0, 90)} HTTP ${r.status}`); return r; };
const texto = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const B = 'https://www.parlamento.pt';

const idx = await (await get(`${B}/Cidadania/Paginas/DadosAbertos.aspx`)).text();
const hrefs = [...idx.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => [decode(m[1]), texto(m[2])]);
console.log('DADOSABERTOS_LINKS', JSON.stringify(hrefs.filter(([h]) => /DA[A-Z][A-Za-z]+\.aspx|dados/i.test(h)).slice(0, 40)));

for (const p of ['/DeputadoGP/Paginas/GruposParlamentaresI.aspx', '/DeputadoGP/Paginas/AlteracoesComposicaoPlenario.aspx', '/DeputadoGP/Paginas/Deputados_ef.aspx']) {
  const h = await (await get(B + p)).text();
  const t = texto(h);
  const i = t.indexOf('PSD');
  console.log('PAGINA', p, 'len', t.length, 'iframes', JSON.stringify([...h.matchAll(/<iframe[^>]+src="([^"]+)"/gi)].map((m) => m[1])));
  console.log('CONTEUDO', p, i < 0 ? '(sem PSD)' : t.slice(Math.max(0, i - 600), i + 1800));
}
