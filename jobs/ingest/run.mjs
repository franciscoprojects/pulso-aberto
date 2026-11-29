// Ingestão da AR. Modo atual: --dry (descarrega, normaliza, valida e imprime estatísticas; não escreve em lado nenhum).
import { createHash } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import { LEGISLATURA_MVP } from '@pulso/shared';
import { descobrirUrl, UA } from './src/descobrir.js';
import { normalizarIniciativa, PARTIDOS_CONHECIDOS } from './src/normalize.js';
import { validarAntesDePublicar } from './src/validar.js';
import { norm } from './src/texto.js';

const linhas = [];
const out = (s = '') => { console.log(s); linhas.push(s); };
const contar = (arr, f) => arr.reduce((m, x) => ((m[f(x)] = (m[f(x)] ?? 0) + 1), m), {});
const tabela = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v}`).join(' | ');

const leg = LEGISLATURA_MVP;
const url = await descobrirUrl(leg);
const t0 = Date.now();
const res = await fetch(url, { headers: { 'user-agent': UA } });
if (!res.ok) throw new Error(`download HTTP ${res.status}`);
const buf = Buffer.from(await res.arrayBuffer());
const sha256 = createHash('sha256').update(buf).digest('hex');
// Nota: JSON.parse completo (≈100 MB) é aceitável num runner de 7 GB; o plano previa streaming. Rever se a memória apertar.
const todos = JSON.parse(buf.toString('utf8'));
out(`## Ingestão (dry-run) ${leg}\n`);
out(`download ${buf.length} bytes em ${Date.now() - t0} ms, sha256 ${sha256.slice(0, 16)}…, ${todos.length} registos`);

const brutos = todos.filter((i) => i.IniLeg === leg);
const gps = new Set(PARTIDOS_CONHECIDOS);
for (const i of brutos) for (const g of i.IniAutorGruposParlamentares ?? []) if (g.GP) gps.add(g.GP);
out(`siglas de GP encontradas fora da lista conhecida: ${[...gps].filter((p) => !PARTIDOS_CONHECIDOS.includes(p)).join(', ') || 'nenhuma'}`);

const ctx = { partidos: gps, representados: [...gps] };
const t1 = Date.now();
const normas = brutos.map((i) => normalizarIniciativa(i, ctx));
out(`normalização: ${normas.length} iniciativas em ${Date.now() - t1} ms`);

const maxDataFase = normas.map((n) => n.ini.data_ultima_fase).filter(Boolean).sort().pop() ?? null;
const semChave = brutos.filter((i) => !i.IniId || !Array.isArray(i.IniEventos)).length;
const motivos = validarAntesDePublicar({ n: normas.length, maxDataFase, semChave }, null);
out(`circuit breaker: ${motivos.length ? 'FALHA ' + motivos.join('; ') : 'ok'}; max(DataFase)=${maxDataFase}`);

out('\n### Estado derivado');
out(`marco: ${tabela(contar(normas, (n) => n.ini.marco))}`);
out(`decisao: ${tabela(contar(normas, (n) => n.ini.decisao ?? 'NULL'))}`);
out(`regra: ${tabela(contar(normas, (n) => n.regra))}`);
out(`regra x tipo: ${tabela(contar(normas, (n) => `${n.regra}/${n.ini.tipo_desc}`))}`);
out('Quadro da validação (referência): rejeitadas 708(+2), aprovadas generalidade 179, aprovadas com VFG 348, deliberações 318, retiradas 29, em curso 824(+6).');

out('\n### Fases com "votação" (para validar a correspondência de nomes)');
const fv = contar(brutos.flatMap((i) => i.IniEventos ?? []).filter((e) => norm(e.Fase).includes('votacao')), (e) => e.Fase);
out(tabela(fv));

out('\n### Votações por partido');
const vs = normas.flatMap((n) => n.votacoes);
out(`votações: ${vs.length}; parse_estado: ${tabela(contar(vs, (v) => v.parse_estado))}`);
const falhas = vs.filter((v) => v.parse_estado === 'falha');
out(`taxa de falha: ${((falhas.length / Math.max(vs.length, 1)) * 100).toFixed(2)}% (limite de alerta 1%)`);
out(`itens desconhecidos (top 25): ${tabela(contar(falhas.flatMap((v) => v._desconhecidos), (x) => x)).split(' | ').slice(0, 25).join(' | ')}`);
out(`deputados individuais ignorados: ${vs.reduce((s, v) => s + v._individuais, 0)}`);
out(`linhas votacao_partido: ${normas.reduce((s, n) => s + n.votacoes_partido.length, 0)}`);

out('\n### Autores e documentos');
out(`autor_tipo: ${tabela(contar(normas, (n) => n.ini.autor_tipo))}`);
out(`formato do texto: ${tabela(contar(normas, (n) => n.ini.url_texto_fmt ?? 'sem'))}`);
out(`publicadas no site (política atual: todas): ${normas.filter((n) => n.ini.publicada_no_site).length}`);

out('\n### R8 com votações (fases que têm votação, por tipo) — candidatos a regra em falta');
const r8v = normas.filter((n) => n.regra === 'R8' && n.votacoes.length);
out(`R8 com alguma votação: ${r8v.length}`);
out(tabela(contar(r8v, (n) => `${n.ini.tipo_desc} :: ${[...new Set(n.votacoes.map((v) => v.fase + '=' + v.resultado))].sort().join(' + ')}`)).split(' | ').slice(0, 25).join('\n'));
out('\n### Cobertura de `Comissao` nos eventos (para o filtro por comissão)');
const evs = brutos.flatMap((i) => (i.IniEventos ?? []).map((e) => [i, e]));
const comOk = evs.filter(([, e]) => e.Comissao && e.Comissao !== '' && e.Comissao !== 'null');
out(`eventos com Comissao: ${comOk.length}/${evs.length}; iniciativas com alguma Comissao: ${new Set(comOk.map(([i]) => i.IniId)).size}/${brutos.length}`);
out(`tipo do valor: ${tabela(contar(comOk, ([, e]) => typeof e.Comissao))}`);
for (const [, e] of comOk.slice(0, 3)) out(`exemplo: ${JSON.stringify(e.Comissao).slice(0, 700)}`);
out(`fases com Comissao (top 12): ${tabela(contar(comOk, ([, e]) => e.Fase)).split(' | ').slice(0, 12).join(' | ')}`);

out('\n### Exemplos por regra');
for (const r of ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8']) {
  const ex = normas.filter((n) => n.regra === r).slice(0, 3).map((n) => `${n.ini.ini_id} [${n.ini.tipo_desc}] ${n.ini.marco}/${n.ini.decisao ?? '-'}`);
  out(`${r}: ${ex.join(' ; ') || '(nenhum)'}`);
}

if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, linhas.join('\n') + '\n');
if (motivos.length) process.exit(1);
