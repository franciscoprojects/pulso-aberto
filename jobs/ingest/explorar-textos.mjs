// Exploração (informativa): que texto oficial é recuperável dos documentos ligados em IniLinkTexto?
// Descarrega uma amostra fixa, extrai texto de .docx/.pdf e mede a presença de "Exposição de motivos"/"Preâmbulo".
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { descobrirUrl, UA } from './src/descobrir.js';

const N = Number(process.env.AMOSTRA ?? 150);
const url = await descobrirUrl('XVII');
const todos = JSON.parse(Buffer.from(await (await fetch(url, { headers: { 'user-agent': UA } })).arrayBuffer()).toString('utf8')).filter((i) => i.IniLeg === 'XVII');
const comLink = todos.filter((i) => i.IniLinkTexto);
const ext = (l) => (l.match(/fich=[^&]*?\.(\w+)(?:&|$)/i)?.[1] ?? 'desconhecida').toLowerCase();
const porExt = {}; for (const i of comLink) porExt[ext(i.IniLinkTexto)] = (porExt[ext(i.IniLinkTexto)] ?? 0) + 1;
console.log('TOTAL', todos.length, 'com link', comLink.length, 'por extensão', JSON.stringify(porExt));
console.log('IniObs preenchido', todos.filter((i) => i.IniObs).length, 'IniAnexos', todos.filter((i) => i.IniAnexos?.length).length);
// amostra determinística: ordenar por IniId e tomar a cada k
const ord = [...comLink].sort((a, b) => String(a.IniId).localeCompare(String(b.IniId)));
const passo = Math.max(1, Math.floor(ord.length / N)); const amostra = ord.filter((_, k) => k % passo === 0).slice(0, N);
const tmp = mkdtempSync(join(tmpdir(), 'txt-'));
const texto = (buf, e0) => {
  const e = buf.subarray(0, 4).toString('latin1') === '%PDF' ? 'pdf' : buf.subarray(0, 2).toString('latin1') === 'PK' ? 'docx' : e0;
  const f = join(tmp, `d.${e}`); writeFileSync(f, buf);
  if (e === 'docx') return execFileSync('unzip', ['-p', f, 'word/document.xml'], { maxBuffer: 1 << 28 }).toString('utf8').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  if (e === 'pdf') return execFileSync('pdftotext', ['-layout', f, '-'], { maxBuffer: 1 << 28 }).toString('utf8');
  return null;
};
const res = { ok: 0, falha_download: 0, formato_nao_suportado: 0, falha_extracao: 0, com_exposicao: 0, com_preambulo: 0, comprimentos: [] }; const exemplos = [];
for (const i of amostra) {
  const e = ext(i.IniLinkTexto); const u = i.IniLinkTexto.replace(/^http:/, 'https:');
  let buf; try { const r = await fetch(u, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(r.status); buf = Buffer.from(await r.arrayBuffer()); } catch { res.falha_download++; continue; }
  const magia = buf.subarray(0, 4).toString('latin1'); if (!(magia === '%PDF' || magia.startsWith('PK'))) { res.formato_nao_suportado++; (res.formatos ??= {})[magia.startsWith('\xd0\xcf') ? 'doc-ole' : JSON.stringify(magia)] = 1; continue; }
  res.por_magia = res.por_magia ?? {}; res.por_magia[magia === '%PDF' ? 'pdf' : 'docx'] = (res.por_magia[magia === '%PDF' ? 'pdf' : 'docx'] ?? 0) + 1;
  let t; try { t = texto(buf, e); } catch (err) { res.falha_extracao++; if ((res.erros ??= []).length < 4) res.erros.push(`${e} ${buf.length}B inicio=${JSON.stringify(buf.subarray(0, 8).toString('latin1'))} ${String(err.message).slice(0, 120).replace(/\n/g, ' ')}`); continue; }
  res.ok++; res.comprimentos.push(t.length);
  const ex = /exposi[çc][ãa]o\s+de\s+motivos/i.test(t), pre = /pre[âa]mbulo/i.test(t); if (ex) res.com_exposicao++; if (pre) res.com_preambulo++;
  if (exemplos.length < 4 && ex) { const k = t.search(/exposi[çc][ãa]o\s+de\s+motivos/i); exemplos.push(`[${i.IniDescTipo} ${i.IniNr}] ${t.slice(k, k + 500).replace(/\s+/g, ' ')}`); }
}
const c = res.comprimentos.sort((a, b) => a - b);
console.log('AMOSTRA', amostra.length, JSON.stringify({ ...res, comprimentos: undefined, mediana_chars: c[Math.floor(c.length / 2)] ?? null, p10: c[Math.floor(c.length * 0.1)] ?? null }));
for (const x of exemplos) console.log('EXEMPLO', x);
rmSync(tmp, { recursive: true, force: true });
