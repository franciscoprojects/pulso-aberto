// Exploração: ficheiros abertos da AR com a composição por grupo parlamentar (só leitura).
import { UA } from './src/descobrir.js';
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#38;/g, '&');
const get = async (u) => { const r = await fetch(u, { headers: { 'user-agent': UA } }); if (!r.ok) throw new Error(`${u.slice(0, 90)} HTTP ${r.status}`); return r; };

// 1. Índice de dados abertos
const IDX = 'https://www.parlamento.pt/Cidadania/Paginas/DadosAbertos.aspx';
const h0 = await (await get(IDX)).text();
const links = [...h0.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => [decode(m[1]), m[2].replace(/<[^>]+>/g, '').trim()]).filter(([, t]) => /informa|base|composi|deputad|XVII/i.test(t)).slice(0, 40);
console.log('LINKS_INDICE', JSON.stringify(links));

// 2. Tentar a página "Informação Base"
const base = links.find(([, t]) => /informa[cç][aã]o base/i.test(t));
console.log('BASE', JSON.stringify(base));
if (base) {
  const u = new URL(base[0], IDX).toString();
  const h1 = await (await get(u)).text();
  const l17 = h1.match(/<a[^>]+href="([^"]+)"[^>]*>\s*(?:<[^>]+>\s*)*XVII\s+Legislatura/i);
  console.log('LINK_XVII', !!l17);
  if (l17) {
    const u2 = new URL(decode(l17[1]), u).toString();
    const h2 = await (await get(u2)).text();
    const fich = [...h2.matchAll(/href="([^"]*fich=([A-Za-z0-9_.\-]+)[^"]*)"/g)].map((m) => [m[2], decode(m[1])]);
    console.log('FICHEIROS', JSON.stringify(fich.map((f) => f[0])));
    const json = fich.find(([n]) => /InformacaoBase.*json/i.test(n));
    if (json) {
      const txt = await (await get(new URL(json[1], u2).toString())).text();
      const d = JSON.parse(txt);
      const chaves = (o, p = '', n = 0) => (n > 3 || o == null || typeof o !== 'object') ? [] : Object.entries(Array.isArray(o) ? { '[0]': o[0] } : o).flatMap(([k, v]) => [`${p}${k}:${Array.isArray(v) ? 'array(' + v.length + ')' : typeof v}`, ...chaves(v, `${p}${k}.`, n + 1)]);
      console.log('ESTRUTURA', JSON.stringify(chaves(d).slice(0, 80)));
      console.log('TAMANHO', txt.length);
      globalThis.__d = d;
    }
  }
}
if (globalThis.__d) {
  const d = globalThis.__d;
  // procurar arrays de deputados
  const achar = (o, n = 0) => { if (!o || typeof o !== 'object' || n > 5) return []; if (Array.isArray(o)) return o.length && typeof o[0] === 'object' && ('DepNomeParlamentar' in o[0] || 'depNomeParlamentar' in o[0]) ? [o] : []; return Object.values(o).flatMap((v) => achar(v, n + 1)); };
  const deps = achar(d)[0] ?? [];
  console.log('DEPUTADOS', deps.length);
  if (deps[0]) console.log('EXEMPLO_DEP', JSON.stringify(deps[0]).slice(0, 1500));
}
