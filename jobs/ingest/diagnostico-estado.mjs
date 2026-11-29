// Diagnóstico (só leitura): coerência entre marco derivado e fases reais.
import { descobrirUrl, UA } from './src/descobrir.js';
import { normalizarIniciativa, PARTIDOS_CONHECIDOS } from './src/normalize.js';
const url = await descobrirUrl('XVII');
const todos = JSON.parse(Buffer.from(await (await fetch(url, { headers: { 'user-agent': UA } })).arrayBuffer()).toString('utf8')).filter((i) => i.IniLeg === 'XVII');
const ctx = { partidos: new Set(PARTIDOS_CONHECIDOS), representados: PARTIDOS_CONHECIDOS, publicarTipo: () => 1 };
const fasesDe = (r) => [...r.IniEventos].sort((a, b) => (a.DataFase ?? '').localeCompare(b.DataFase ?? '')).map((e) => e.Fase);
const cont = {}; const exemplos = {};
for (const r of todos) {
  const n = normalizarIniciativa(r, ctx); const f = fasesDe(r);
  if (r.IniNr === '72' && r.IniDescTipo?.startsWith('Proposta de Lei')) console.log('PL72', JSON.stringify({ id: r.IniId, tipo: r.IniDescTipo, marco: n.ini.marco, decisao: n.ini.decisao, regra: n.regra_estado ?? n.regra, fases: f }));
  const ultima = f[f.length - 1] ?? '';
  const k = `${n.ini.marco}|${n.ini.decisao}|ultima=${ultima}`;
  cont[k] = (cont[k] ?? 0) + 1; (exemplos[k] ??= []).push(r.IniId);
}
for (const [k, v] of Object.entries(cont).filter(([k]) => k.startsWith('publicada')).sort((a, b) => b[1] - a[1])) console.log(v, k, exemplos[k].slice(0, 2).join(','));
const fasesUnicas = {};
for (const r of todos) for (const e of r.IniEventos) fasesUnicas[e.Fase] = (fasesUnicas[e.Fase] ?? 0) + 1;
console.log('FASES', JSON.stringify(Object.entries(fasesUnicas).sort((a, b) => b[1] - a[1]).filter(([f]) => /publica|promulg|lei|resolu|veto|envio|decreto/i.test(f))));
