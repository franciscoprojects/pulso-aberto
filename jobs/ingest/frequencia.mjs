// Só leitura: frequência semanal de votações decisivas (para decidir a cadência do Instagram). Imprime resumo.
import { LEGISLATURA_MVP } from '@pulso/shared';
import { descobrirUrl, UA } from './src/descobrir.js';
import { normalizarIniciativa, PARTIDOS_CONHECIDOS } from './src/normalize.js';
const leg = LEGISLATURA_MVP;
const url = await descobrirUrl(leg);
const buf = Buffer.from(await (await fetch(url, { headers: { 'user-agent': UA } })).arrayBuffer());
const todos = JSON.parse(buf.toString('utf8')).filter((i) => i.IniLeg === leg);
const gps = new Set(PARTIDOS_CONHECIDOS);
for (const i of todos) for (const g of i.IniAutorGruposParlamentares ?? []) if (g.GP) gps.add(g.GP);
const ctx = { partidos: gps, representados: [...gps] };
const rows = [];
for (const raw of todos) { const n = normalizarIniciativa(raw, ctx); const v = n.votacoes.find((x) => x.vot_id === n.ini.votacao_decisiva_id); if (!v) continue;
  rows.push({ id: raw.IniId, tipo: n.ini.tipo_desc, data: v.data, fase: v.fase ?? v.tipo, res: v.resultado, unanime: !!v.unanime, dividido: n.votacoes_partido.some((l) => l.vot_id === v.vot_id && l.posicao && n.votacoes_partido.some((o) => o.vot_id === v.vot_id && o.partido === l.partido && o.posicao !== l.posicao)) }); }
const sem = (d) => { const t = new Date(d + 'T00:00:00Z'); const dia = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - dia); return t.toISOString().slice(0, 10); };
const el = rows.filter((r) => ['Projeto de Lei', 'Proposta de Lei', 'Projeto de Resolução'].includes(r.tipo));
console.log('decisivas total', rows.length, 'elegiveis por tipo', el.length);
const porSem = {};
for (const r of el) { const s = sem(r.data); const o = (porSem[s] ??= { total: 0, aprovadas: 0, rejeitadas: 0, finalGlobalAprov: 0, leis: 0, resol: 0, dias: new Set() }); o.total++; /aprov/i.test(r.res) ? o.aprovadas++ : o.rejeitadas++; if (/final global/i.test(r.fase) && /aprov/i.test(r.res)) o.finalGlobalAprov++; r.tipo === 'Projeto de Resolução' ? o.resol++ : o.leis++; o.dias.add(r.data); }
for (const s of Object.keys(porSem).sort().slice(-24)) { const o = porSem[s]; console.log(s, `total=${o.total} aprov=${o.aprovadas} rej=${o.rejeitadas} finalGlobalAprov=${o.finalGlobalAprov} leis=${o.leis} resol=${o.resol} diasComVotacao=${o.dias.size}`); }
const porDia = {}; for (const r of el) porDia[r.data] = (porDia[r.data] || 0) + 1;
const v = Object.values(porDia).sort((a, b) => a - b);
console.log('dias com votações', v.length, 'mediana por dia', v[Math.floor(v.length / 2)], 'max', v[v.length - 1]);
const aprov30 = el.filter((r) => /aprov/i.test(r.res)); console.log('aprovadas total', aprov30.length, 'finalGlobal aprovadas', el.filter((r) => /final global/i.test(r.fase) && /aprov/i.test(r.res)).length);
const ult = el.map((r) => r.data).sort().slice(-1)[0]; console.log('ultima votacao', ult);
// detalhe bruto da votação do PL 72 (voto dividido)
const ex = todos.find((r) => String(r.IniId) === '356639');
for (const e of ex?.IniEventos ?? []) for (const vt of e.Votacao ?? []) if (String(vt.id) === '193230') console.log('RAW', JSON.stringify(vt));
