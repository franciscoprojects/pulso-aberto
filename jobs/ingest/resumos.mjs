// Atualiza o cache de resumos oficiais extrativos (data/resumos.json). Só descarrega o que falta ou mudou.
// Uso: node resumos.mjs [--tudo]   (--tudo ignora o cache e refaz)
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { descobrirUrl, UA } from './src/descobrir.js';
import { extrairResumo, REGRA } from './src/resumos/extrair.js';

const CACHE = new URL('./data/resumos.json', import.meta.url);
const tudo = process.argv.includes('--tudo');
const cache = !tudo && existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};
const url = await descobrirUrl('XVII');
const res = await fetch(url, { headers: { 'user-agent': UA } });
const txt = Buffer.from(await res.arrayBuffer()).toString('utf8');
if (txt.trimStart().startsWith('<')) throw new Error('a AR devolveu HTML em vez de JSON');
const todos = JSON.parse(txt).filter((i) => i.IniLeg === 'XVII');
const link = (i) => (i.IniLinkTexto ? i.IniLinkTexto.replace(/^http:/, 'https:') : '');
const pendentes = todos.filter((i) => link(i) && (cache[i.IniId]?.u !== link(i) || cache[i.IniId]?.regra !== REGRA));
console.log(`iniciativas ${todos.length}; com documento ${todos.filter((i) => link(i)).length}; por processar ${pendentes.length}`);

async function descarregar(u) {
  for (let t = 1; t <= 3; t++) {
    try {
      const r = await fetch(u, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(45000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { if (t === 3) throw e; await new Promise((ok) => setTimeout(ok, 2000 * t)); }
  }
}
let feitos = 0, falhas = 0, naoPdf = 0;
async function processar(i) {
  const u = link(i);
  try {
    const buf = await descarregar(u);
    if (buf.subarray(0, 4).toString('latin1') !== '%PDF') { naoPdf++; cache[i.IniId] = { u, nulo: true, motivo: 'formato', regra: REGRA }; return; }
    const texto = execFileSync('pdftotext', ['-', '-'], { input: buf, maxBuffer: 1 << 28 }).toString('utf8');
    const r = extrairResumo(texto, i.IniDescTipo);
    cache[i.IniId] = r ? { u, ...r } : { u, nulo: true, regra: REGRA };
    feitos++;
  } catch (e) { falhas++; console.error(`falha ${i.IniId}: ${String(e.message).slice(0, 100)}`); }
}
const fila = [...pendentes]; const trabalhadores = Array.from({ length: 5 }, async () => { while (fila.length) await processar(fila.shift()); });
await Promise.all(trabalhadores);
const ordenado = Object.fromEntries(Object.keys(cache).sort().map((k) => [k, cache[k]]));
mkdirSync(new URL('./data/', import.meta.url), { recursive: true });
writeFileSync(CACHE, JSON.stringify(ordenado, null, 1) + '\n');

const porTipo = {}; for (const i of todos) { const k = /lei/i.test(i.IniDescTipo) ? 'leis' : /resolu/i.test(i.IniDescTipo) ? 'resolucoes' : 'outros'; const e = (porTipo[k] ??= { total: 0, com_documento: 0, com_resumo: 0 }); e.total++; if (link(i)) e.com_documento++; if (cache[i.IniId]?.texto) e.com_resumo++; }
console.log(`processados ${feitos}, não-PDF ${naoPdf}, falhas ${falhas}`);
console.log('COBERTURA', JSON.stringify(porTipo), `com resumo ${Object.values(ordenado).filter((x) => x.texto).length}/${todos.length}`);
const amostra = Object.entries(ordenado).filter(([, x]) => x.texto).filter((_, k) => k % 97 === 0).slice(0, 8);
for (const [id, x] of amostra) console.log('EX', id, x.tipo, x.truncado ? '(cortado)' : '', x.texto.slice(0, 200));
const sem = todos.filter((i) => link(i) && ordenado[i.IniId]?.nulo && /lei|resolu/i.test(i.IniDescTipo)).filter((_, k) => k % 41 === 0).slice(0, 6);
for (const i of sem) console.log('SEM', i.IniId, i.IniDescTipo, i.IniNr);
if (falhas > pendentes.length * 0.2) { console.error('demasiadas falhas de descarregamento'); process.exit(1); }
