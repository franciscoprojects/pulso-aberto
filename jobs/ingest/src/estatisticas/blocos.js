// Um bloco = uma função pura: (itens, ctx) → { n, dados }. Definições D-* em especificacao-implementacao.md.
import { ORDEM_PARTIDOS } from '@pulso/shared';
import { norm } from '../texto.js';
import { autoresDe, classeTipo, comissaoDe, intervencoesDe, relatoriasDe } from './extrair.js';

export const OUTROS_AUTORES = ['GOVERNO', 'PAR', 'REGIAO', 'COMISSAO', 'CIDADAOS'];
const FASES_VP = new Set(['votacao na generalidade', 'votacao final global', 'votacao deliberacao', 'votacao final', 'votacao global']);
const FASES_V1 = new Set(['votacao na generalidade', 'votacao deliberacao', 'votacao final', 'votacao global']);
const PUBLICACAO = new Set(['lei (publicacao dr)', 'resolucao da ar (publicacao dr)', 'deliberacao (publicacao dar)']);
export const SEM_BAIXA = 'Sem baixa a comissão (apreciada diretamente em plenário)';
export const MULTI = 'Mais de uma comissão';

const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : null);
const mediana = (v) => { const s = [...v].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const p90 = (v) => [...v].sort((a, b) => a - b)[Math.max(Math.floor(0.9 * v.length) - 1, 0)];
const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const inc = (o, k, d = 1) => { o[k] = (o[k] ?? 0) + d; };

/** Ordem de autores: partidos (hemiciclo), outros autores fixos, depois siglas desconhecidas (com aviso em ctx). */
export function ordemAutores(chaves) {
  const s = new Set(chaves);
  const conhecidos = [...ORDEM_PARTIDOS, ...OUTROS_AUTORES];
  return [...conhecidos.filter((k) => s.has(k)), ...[...s].filter((k) => !conhecidos.includes(k)).sort()];
}

export const votacoesPrincipais = (n) => n.votacoes.filter((v) => FASES_VP.has(norm(v.fase)));
const aprovado = (v) => norm(v.resultado) === 'aprovado';
const explicita = (v) => v.parse_estado === 'ok' && !v.unanime;

/** D-LINHA: posição do partido numa votação, ou null (sem registo). `dividido` indica várias posições distintas. */
export function linhasDaVotacao(n, votId) {
  const por = {};
  for (const l of n.votacoes_partido) if (l.vot_id === votId) (por[l.partido] ??= []).push(l);
  const out = {}; const dividido = new Set();
  for (const [p, ls] of Object.entries(por)) {
    if (new Set(ls.map((l) => l.posicao)).size > 1) dividido.add(p);
    const sem = ls.filter((l) => l.n_deputados == null);
    out[p] = (sem.length ? sem[0] : ls.reduce((a, b) => ((b.n_deputados ?? 0) > (a.n_deputados ?? 0) ? b : a))).posicao;
  }
  return { linha: out, dividido };
}

export function autoria(itens, ctx) {
  const m = {};
  for (const { raw, n } of itens) {
    const cl = classeTipo(n.ini.tipo_desc); const as = autoresDe(raw, n);
    for (const a of as) { const x = (m[a] ??= { total: 0, lei: 0, resolucao: 0, outros: 0, co_autoria: 0 }); x.total++; x[cl]++; if (as.length > 1) x.co_autoria++; }
  }
  return { n: { iniciativas: itens.length }, dados: { autores: ordemAutores(Object.keys(m)).map((a) => ({ autor: a, ...m[a] })) } };
}

export function ritmo(itens, ctx) {
  const m = {};
  for (const { raw, n } of itens) {
    const mes = n.ini.data_entrada?.slice(0, 7); if (!mes) continue;
    for (const a of autoresDe(raw, n)) if (ORDEM_PARTIDOS.includes(a)) inc((m[a] ??= {}), mes);
  }
  const todos = Object.values(m).flatMap((o) => Object.keys(o)).sort();
  const meses = [];
  if (todos.length) { let [y, mo] = todos[0].split('-').map(Number); const fim = todos[todos.length - 1]; for (;;) { const k = `${y}-${String(mo).padStart(2, '0')}`; meses.push(k); if (k >= fim) break; if (++mo > 12) { mo = 1; y++; } } }
  const series = Object.fromEntries(ORDEM_PARTIDOS.filter((a) => m[a]).map((a) => [a, meses.map((k) => m[a][k] ?? 0)]));
  return { n: { iniciativas: Object.values(series).reduce((s, v) => s + v.reduce((a, b) => a + b, 0), 0) }, dados: { meses, mes_incompleto: ctx.dadosAte ? ctx.dadosAte.slice(0, 7) : null, series } };
}

export function decisao(itens) {
  const m = {}; const g = { aprovada: 0, rejeitada: 0, retirada: 0, em_curso: 0, outros: 0 };
  const chave = (d) => (d == null ? 'em_curso' : ['aprovada', 'rejeitada', 'retirada'].includes(d) ? d : 'outros');
  for (const { raw, n } of itens) {
    const k = chave(n.ini.decisao); g[k]++;
    for (const a of autoresDe(raw, n)) { const x = (m[a] ??= { aprovada: 0, rejeitada: 0, retirada: 0, em_curso: 0, outros: 0, n: 0 }); x[k]++; x.n++; }
  }
  return { n: { iniciativas: itens.length }, dados: { global: { ...g, n: itens.length }, autores: ordemAutores(Object.keys(m)).map((a) => ({ autor: a, ...m[a], aprovada_pct_das_decididas: m[a].aprovada + m[a].rejeitada >= 10 ? pct(m[a].aprovada, m[a].aprovada + m[a].rejeitada) : null })) } };
}

export function funil(itens) {
  const f = { lei: {}, resolucao: {} }; const origem = { lei: {}, resolucao: {} };
  for (const { raw, n } of itens) {
    const cl = classeTipo(n.ini.tipo_desc); if (cl === 'outros') continue;
    const fases = new Set(n.fases.map((x) => norm(x.fase)));
    const v1 = n.votacoes.filter((v) => FASES_V1.has(norm(v.fase)));
    const e = { admitidas: fases.has('admissao'), votadas: v1.length > 0, aprovadas_1a: v1.some(aprovado), aprovadas_final: n.votacoes.some((v) => norm(v.fase) === 'votacao final global' && aprovado(v)), publicadas: [...fases].some((x) => PUBLICACAO.has(x)), retiradas: n.ini.decisao === 'retirada' };
    for (const a of autoresDe(raw, n)) { const x = (f[cl][a] ??= { apresentadas: 0, admitidas: 0, votadas: 0, aprovadas_1a: 0, aprovadas_final: 0, publicadas: 0, retiradas: 0 }); x.apresentadas++; for (const [k, v] of Object.entries(e)) if (v) x[k]++; }
    if (e.publicadas) inc(origem[cl], n.ini.autor_tipo);
  }
  const lista = (cl) => ordemAutores(Object.keys(f[cl])).map((a) => ({ autor: a, ...f[cl][a] }));
  return { n: { iniciativas: itens.length }, dados: { leis: lista('lei'), resolucoes: lista('resolucao'), publicadas_por_origem: { leis: origem.lei, resolucoes: origem.resolucao } } };
}

/** Contagens e matrizes de votação (blocos 5, 6 e 7 partilham o cálculo). */
function votos(itens) {
  const pos = Object.fromEntries(ORDEM_PARTIDOS.map((p) => [p, { favor: 0, contra: 0, abstencao: 0, ausente: 0, sem_registo: 0, dividido: 0 }]));
  const ac = {}; const apoio = {}; const nAutor = {};
  let principais = 0, explicitas = 0, unanimes = 0, semDados = 0, divergemLugares = 0;
  for (const { raw, n } of itens) {
    for (const v of votacoesPrincipais(n)) {
      principais++;
      if (v.unanime) { unanimes++; continue; }
      if (v.parse_estado === 'sem_dados') { semDados++; continue; }
      if (!explicita(v)) continue;
      explicitas++;
      const { linha, dividido } = linhasDaVotacao(n, v.vot_id);
      for (const p of ORDEM_PARTIDOS) { if (!(p in linha)) pos[p].sem_registo++; else pos[p][linha[p]]++; if (dividido.has(p)) pos[p].dividido++; }
      for (let i = 0; i < ORDEM_PARTIDOS.length; i++) for (let j = i + 1; j < ORDEM_PARTIDOS.length; j++) {
        const a = linha[ORDEM_PARTIDOS[i]], b = linha[ORDEM_PARTIDOS[j]];
        if (!a || !b || a === 'ausente' || b === 'ausente') continue;
        const o = (ac[`${ORDEM_PARTIDOS[i]}|${ORDEM_PARTIDOS[j]}`] ??= { n: 0, coincide: 0 }); o.n++; if (a === b) o.coincide++;
      }
    }
    const as = [...new Set((raw.IniAutorGruposParlamentares ?? []).map((g) => g.GP).filter(Boolean))];
    if (as.length === 1 && ORDEM_PARTIDOS.includes(as[0])) {
      const vs = n.votacoes.filter((v) => FASES_V1.has(norm(v.fase)) && explicita(v));
      if (vs.length) {
        const v = vs[vs.length - 1]; const { linha } = linhasDaVotacao(n, v.vot_id);
        inc(nAutor, as[0]);
        for (const p of ORDEM_PARTIDOS) { if (p === as[0] || !['favor', 'contra', 'abstencao'].includes(linha[p])) continue; const o = ((apoio[as[0]] ??= {})[p] ??= { n: 0, favor: 0 }); o.n++; if (linha[p] === 'favor') o.favor++; }
      }
    }
  }
  return { pos, ac, apoio, nAutor, principais, explicitas, unanimes, semDados };
}

export function posicoes(itens) {
  const v = votos(itens);
  return { n: { votacoes_principais: v.principais, explicitas: v.explicitas }, dados: { n_votacoes_principais: v.principais, explicitas: v.explicitas, unanimes: v.unanimes, partidos: ORDEM_PARTIDOS.map((p) => { const o = v.pos[p]; const n = o.favor + o.contra + o.abstencao; return { partido: p, n, favor: pct(o.favor, n), contra: pct(o.contra, n), abstencao: pct(o.abstencao, n), contagens: { favor: o.favor, contra: o.contra, abstencao: o.abstencao }, sem_registo: o.sem_registo }; }) } };
}

export function concordancia(itens) {
  const v = votos(itens);
  const pares = Object.entries(v.ac).map(([k, o]) => { const [a, b] = k.split('|'); return { a, b, n: o.n, coincide: pct(o.coincide, o.n) }; });
  return { n: { votacoes: v.explicitas }, dados: { pares } };
}

export function apoio(itens) {
  const v = votos(itens);
  return { n: { iniciativas: Object.values(v.nAutor).reduce((a, b) => a + b, 0) }, dados: { autores: ORDEM_PARTIDOS.filter((a) => v.apoio[a]).map((a) => ({ autor: a, iniciativas: v.nAutor[a], votantes: ORDEM_PARTIDOS.filter((p) => v.apoio[a][p]).map((p) => ({ partido: p, n: v.apoio[a][p].n, favor: v.apoio[a][p].n >= 10 ? pct(v.apoio[a][p].favor, v.apoio[a][p].n) : null, ...(v.apoio[a][p].n < 10 ? { motivo: 'amostra_insuficiente' } : {}) })) })) } };
}

function areaDe(raw) {
  const c = comissaoDe(raw);
  if (c.size === 0) return { chave: 'sem_baixa', nome: SEM_BAIXA };
  if (c.size > 1) return { chave: 'multi', nome: MULTI };
  const [[id, nome]] = [...c]; return { chave: id, nome: nome.replace(/^Comissão (de|da|do|dos|das) /i, '') };
}

export function areas(itens) {
  const m = {}; const nomes = {};
  for (const { raw, n } of itens) {
    const a = areaDe(raw); nomes[a.chave] = a.nome || nomes[a.chave] || a.chave;
    const x = (m[a.chave] ??= { iniciativas: 0, aprovada: 0, rejeitada: 0, retirada: 0, em_curso: 0, outros: 0 });
    x.iniciativas++; const d = n.ini.decisao; x[d == null ? 'em_curso' : ['aprovada', 'rejeitada', 'retirada'].includes(d) ? d : 'outros']++;
  }
  const comissoes = Object.keys(m).filter((k) => !['sem_baixa', 'multi'].includes(k)).map((id) => ({ id, nome: nomes[id], ...m[id] })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
  return { n: { iniciativas: itens.length }, dados: { comissoes, sem_baixa: m.sem_baixa ?? null, multi: m.multi ?? null } };
}

export function areasPartido(itens) {
  const m = {}; const nomes = {};
  for (const { raw, n } of itens) {
    const a = areaDe(raw); nomes[a.chave] = a.nome || nomes[a.chave] || a.chave;
    for (const p of autoresDe(raw, n)) if (ORDEM_PARTIDOS.includes(p)) { const x = (m[p] ??= { total: 0, por_comissao: {} }); x.total++; inc(x.por_comissao, a.chave); }
  }
  const ids = [...new Set(Object.values(m).flatMap((x) => Object.keys(x.por_comissao)))].filter((k) => !['sem_baixa', 'multi'].includes(k)).sort((a, b) => nomes[a].localeCompare(nomes[b], 'pt'));
  return { n: { iniciativas_por_grupo: Object.values(m).reduce((s, x) => s + x.total, 0) }, dados: { colunas: [...ids.map((id) => ({ id, nome: nomes[id] })), { id: 'sem_baixa', nome: SEM_BAIXA }, { id: 'multi', nome: MULTI }], partidos: ORDEM_PARTIDOS.filter((p) => m[p]).map((p) => ({ partido: p, ...m[p] })) } };
}

export function tempos(itens) {
  const t = {};
  const MARCOS = { ate_1a_votacao: ['votacao na generalidade'], ate_votacao_final_global: ['votacao final global'], ate_publicacao: ['lei (publicacao dr)', 'resolucao da ar (publicacao dr)'] };
  for (const { n } of itens) {
    if (!n.ini.data_entrada) continue;
    const ent = n.ini.data_entrada;
    for (const [k, fs] of Object.entries(MARCOS)) {
      const datas = n.fases.filter((f) => fs.includes(norm(f.fase)) && f.data).map((f) => f.data).sort();
      if (datas.length) ((t[n.ini.tipo_desc] ??= {})[k] ??= []).push(dias(ent, datas[0]));
    }
  }
  const tipos = Object.entries(t).map(([tipo, o]) => ({ tipo, ...Object.fromEntries(Object.entries(MARCOS).map(([k]) => [k, o[k]?.length >= 5 ? { n: o[k].length, mediana: mediana(o[k]), p90: p90(o[k]) } : null])) })).filter((x) => x.ate_1a_votacao || x.ate_votacao_final_global || x.ate_publicacao).sort((a, b) => ((b.ate_1a_votacao?.n ?? 0) - (a.ate_1a_votacao?.n ?? 0)) || a.tipo.localeCompare(b.tipo, 'pt'));
  return { n: { iniciativas: itens.length }, dados: { tipos } };
}

export function debates(itens) {
  const unicas = new Map(); const rel = {};
  for (const { raw } of itens) {
    for (const i of intervencoesDe(raw)) { const u = unicas.get(i.idInt); if (!u) unicas.set(i.idInt, { ...i, gps: new Set(i.gps) }); else { i.gps.forEach((g) => u.gps.add(g)); u.governo ||= i.governo; } } // união entre repetições do mesmo idInt
    for (const gp of relatoriasDe(raw)) inc(rel, gp);
  }
  const por = {}; let governo = 0;
  for (const i of unicas.values()) { if (i.governo) governo++; for (const g of i.gps) if (ORDEM_PARTIDOS.includes(g)) inc(por, g); }
  const ord = (o) => Object.fromEntries(ORDEM_PARTIDOS.filter((p) => o[p] != null).map((p) => [p, o[p]]));
  return { n: { intervencoes_unicas: unicas.size }, dados: { intervencoes: { total_unicas: unicas.size, por_grupo: ord(por), governo }, relatorias: ord(rel) } };
}

export const BLOCOS = {
  autoria: { base: 'entrada', fn: autoria, titulo: 'Quem apresenta iniciativas', comparativo: false },
  ritmo: { base: 'entrada', fn: ritmo, titulo: 'Ritmo ao longo do tempo', comparativo: false },
  decisao: { base: 'entrada', fn: decisao, titulo: 'O que acontece às iniciativas', comparativo: true },
  funil: { base: 'entrada', fn: funil, titulo: 'Do projeto à publicação', comparativo: true },
  posicoes: { base: 'votacao', fn: posicoes, titulo: 'Como votam os partidos', comparativo: true },
  concordancia: { base: 'votacao', fn: concordancia, titulo: 'Que partidos votam de forma semelhante', comparativo: true },
  apoio: { base: 'votacao', fn: apoio, titulo: 'Quem apoia as iniciativas de quem', comparativo: true },
  areas: { base: 'entrada', fn: areas, titulo: 'Áreas das iniciativas', comparativo: false },
  areas_partido: { base: 'entrada', fn: areasPartido, titulo: 'Áreas de cada partido', comparativo: true },
  tempos: { base: 'entrada', fn: tempos, titulo: 'Quanto tempo demora', comparativo: false },
  debates: { base: null, fn: debates, titulo: 'Participação nos debates', comparativo: true },
};
