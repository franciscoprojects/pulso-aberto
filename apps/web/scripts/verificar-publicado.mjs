// Uso: node scripts/verificar-publicado.mjs https://pulsoaberto.pt
// Compara o que está ONLINE (rodapé, /versao e cada texto legal) com content/versoes.json.
import { readFileSync } from 'node:fs';
import { MAPA } from '../src/lib/textos.js';
const base = (process.argv[2] ?? 'https://pulsoaberto.pt').replace(/\/$/, '');
const reg = JSON.parse(readFileSync('content/versoes.json', 'utf8'));
const fmt = (iso) => iso.split('-').reverse().join('/');
const falhas = [];
async function obter(p) {
  for (let i = 0; i < 4; i++) {
    try { const r = await fetch(base + p, { headers: { 'cache-control': 'no-cache' } }); if (r.ok) return await r.text(); } catch { /* repetir */ }
    await new Promise((r) => setTimeout(r, 5000 * (i + 1)));
  }
  falhas.push(`${p}: não respondeu 200`); return '';
}
const s = reg.site.at(-1);
for (const p of ['/', '/sobre/', '/versao/']) {
  const h = await obter(p);
  if (h && !h.includes(`Versão ${s.versao} · ${fmt(s.data)}`)) falhas.push(`${p}: rodapé não mostra "Versão ${s.versao} · ${fmt(s.data)}"`);
}
const v = await obter('/versao/');
for (const e of reg.site) if (v && !v.includes(e.resumo.slice(0, 40).replace(/&/g, '&amp;'))) falhas.push(`/versao/: falta a entrada do site ${e.versao}`);
for (const [chave, slug] of Object.entries(MAPA)) {
  const u = reg.textos[chave].at(-1);
  const h = await obter(`/${slug}/`);
  if (h && !h.includes(`<strong>Versão ${u.versao}</strong> · atualizada em ${fmt(u.data)}`)) falhas.push(`/${slug}/: não mostra a versão ${u.versao} (${fmt(u.data)})`);
}
if (falhas.length) { console.error('Versões online incoerentes:\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log(`versões online coerentes com versoes.json (site ${s.versao})`);
