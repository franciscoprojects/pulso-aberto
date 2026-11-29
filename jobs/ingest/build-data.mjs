// A1 (Fase A): descarrega, normaliza e escreve os dados estáticos do site. Sem base de dados.
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { LEGISLATURA_MVP, ordenarPartidos } from '@pulso/shared';
import { descobrirUrl, UA } from './src/descobrir.js';
import { normalizarIniciativa, PARTIDOS_CONHECIDOS } from './src/normalize.js';
import { validarAntesDePublicar } from './src/validar.js';
import { paraSite, paraIndice, URL_OFICIAL } from './src/export.js';

const SAIDA = process.argv[2] ?? 'apps/web/src/data';
const leg = LEGISLATURA_MVP;
const url = await descobrirUrl(leg);
const res = await fetch(url, { headers: { 'user-agent': UA } });
if (!res.ok) throw new Error(`download HTTP ${res.status}`);
const buf = Buffer.from(await res.arrayBuffer());
const todos = JSON.parse(buf.toString('utf8')).filter((i) => i.IniLeg === leg);

const gps = new Set(PARTIDOS_CONHECIDOS);
for (const i of todos) for (const g of i.IniAutorGruposParlamentares ?? []) if (g.GP) gps.add(g.GP);
const ctx = { partidos: gps, representados: [...gps], publicarTipo: () => 1 };
const itens = todos.map((raw) => paraSite(raw, normalizarIniciativa(raw, ctx)));

const maxDataFase = itens.map((i) => i.data_ultima_fase).filter(Boolean).sort().pop() ?? null;
const semChave = todos.filter((i) => !i.IniId || !Array.isArray(i.IniEventos)).length;
const motivos = validarAntesDePublicar({ n: itens.length, maxDataFase, semChave }, null);
if (motivos.length) { console.error('CIRCUIT BREAKER:', motivos.join('; ')); process.exit(1); }

// Verificação por amostragem de que a ligação oficial responde.
const amostra = itens.filter((_, k) => k % Math.ceil(itens.length / 5) === 0).slice(0, 5);
const verificacao = [];
for (const p of amostra) {
  try { const r = await fetch(URL_OFICIAL(p.id), { method: 'GET', headers: { 'user-agent': UA }, redirect: 'follow' }); verificacao.push([p.id, r.status]); }
  catch (e) { verificacao.push([p.id, String(e.message)]); }
}
console.log('VERIFICACAO_URL_OFICIAL', JSON.stringify(verificacao));

mkdirSync(SAIDA, { recursive: true });
writeFileSync(`${SAIDA}/iniciativas.json`, JSON.stringify(itens));
writeFileSync(`${SAIDA}/indice.json`, JSON.stringify(itens.map(paraIndice)));
writeFileSync(`${SAIDA}/meta.json`, JSON.stringify({
  legislatura: leg, total: itens.length, max_data_fase: maxDataFase,
  consultado_em: new Date().toISOString().slice(0, 10), gerado_em: new Date().toISOString(),
  sha256: createHash('sha256').update(buf).digest('hex'), partidos: ordenarPartidos([...gps]),
}, null, 1));
console.log(`escrito: ${itens.length} iniciativas em ${SAIDA}`);
