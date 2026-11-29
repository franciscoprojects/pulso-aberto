// Diagnóstico: porque não se extrai a parte resolutiva de algumas resoluções.
import { extrairResumo } from './src/resumos/extrair.js';
import { execFileSync } from 'node:child_process';
import { descobrirUrl, UA } from './src/descobrir.js';
const url = await descobrirUrl('XVII');
const todos = JSON.parse(Buffer.from(await (await fetch(url, { headers: { 'user-agent': UA } })).arrayBuffer()).toString('utf8')).filter((i) => i.IniLeg === 'XVII');
const alvo = todos.filter((i) => /resolu/i.test(i.IniDescTipo) && i.IniLinkTexto).filter((_, k) => k % 17 === 0).slice(0, 60);
let n = 0;
for (const i of alvo) {
  const buf = Buffer.from(await (await fetch(i.IniLinkTexto.replace(/^http:/, 'https:'), { headers: { 'user-agent': UA } })).arrayBuffer());
  const t = execFileSync('pdftotext', ['-', '-'], { input: buf }).toString('utf8').replace(/\s+/g, ' ');
  if (extrairResumo(buf.length ? execFileSync('pdftotext', ['-', '-'], { input: buf }).toString('utf8') : '', i.IniDescTipo)) continue;
  if (++n > 14) break;
  const k = t.search(/resolve|recomend|delibera|solicit|insta |exort|propõe/i);
  console.log(`DIAG ${i.IniNr} ${t.length}c | ${i.IniTitulo.slice(0, 70)} | k=${k} :: ${k >= 0 ? t.slice(Math.max(0, k - 80), k + 260) : t.slice(0, 200)}`);
}
