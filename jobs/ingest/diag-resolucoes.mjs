// Diagnóstico: porque não se extrai a parte resolutiva de algumas resoluções.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { descobrirUrl, UA } from './src/descobrir.js';
const cache = JSON.parse(readFileSync(new URL('./data/resumos.json', import.meta.url), 'utf8'));
const url = await descobrirUrl('XVII');
const todos = JSON.parse(Buffer.from(await (await fetch(url, { headers: { 'user-agent': UA } })).arrayBuffer()).toString('utf8')).filter((i) => i.IniLeg === 'XVII');
const alvo = todos.filter((i) => /resolu/i.test(i.IniDescTipo) && cache[i.IniId]?.nulo).filter((_, k) => k % 37 === 0).slice(0, 14);
for (const i of alvo) {
  const buf = Buffer.from(await (await fetch(i.IniLinkTexto.replace(/^http:/, 'https:'), { headers: { 'user-agent': UA } })).arrayBuffer());
  const t = execFileSync('pdftotext', ['-', '-'], { input: buf }).toString('utf8').replace(/\s+/g, ' ');
  const k = t.search(/resolve|recomend|delibera|solicit|insta |exort|propõe/i);
  console.log(`DIAG ${i.IniNr} ${t.length}c | ${i.IniTitulo.slice(0, 70)} | k=${k} :: ${k >= 0 ? t.slice(Math.max(0, k - 80), k + 260) : t.slice(0, 200)}`);
}
