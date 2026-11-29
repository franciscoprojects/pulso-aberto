import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularEstatisticas, calcularMensal, paraCsv } from '../src/estatisticas/index.js';
import { periodosPadrao, filtrarPeriodo, mesesDe, limitesMes } from '../src/estatisticas/periodos.js';

const ini = (id, gp, entrada, votos = []) => ({
  raw: { IniAutorGruposParlamentares: [{ GP: gp }], IniEventos: [] },
  n: {
    ini: { ini_id: id, tipo_desc: 'Projeto de Lei', autor_tipo: 'GP', data_entrada: entrada, decisao: null, marco: 'entrada' },
    fases: [{ fase: 'Entrada', data: entrada }], comissoes: [],
    votacoes: votos.map((v, i) => ({ vot_id: `${id}-${i}`, fase: 'Votação na generalidade', resultado: 'Aprovado', data: v.data, parse_estado: 'ok', unanime: false })),
    votacoes_partido: votos.flatMap((v, i) => v.linhas.map(([partido, posicao]) => ({ vot_id: `${id}-${i}`, partido, posicao, n_deputados: null }))),
  },
});
const META = { dadosAte: '2026-11-27', legislatura: 'XVII', calculadoEm: '2026-11-28T00:00:00Z' };
const itens = [
  ini('1', 'PS', '2025-07-01', [{ data: '2025-07-10', linhas: [['PS', 'favor'], ['PSD', 'contra']] }]),
  ini('2', 'PSD', '2026-10-05', [{ data: '2026-10-20', linhas: [['PS', 'favor'], ['PSD', 'favor']] }]),
  ini('3', 'PS', '2026-11-02'),
];

test('períodos: janelas móveis terminam na última data e sessão começa a 15 de setembro', () => {
  const p = Object.fromEntries(periodosPadrao('2026-11-27').map((x) => [x.id, x]));
  assert.deepEqual([p['ultimos-3-meses'].de, p['ultimos-3-meses'].ate], ['2026-08-01', '2026-10-31'], 'exclui o mês em curso');
  assert.equal(p['ultimos-12-meses'].de, '2025-11-01');
  assert.equal(periodosPadrao('2026-10-31').find((x) => x.id === 'ultimos-3-meses').ate, '2026-10-31', 'mês completo conta');
  assert.equal(p['sessao-2025-26'].de, '2025-09-15');
  assert.equal(p['sessao-2025-26'].ate, '2026-09-14');
  assert.equal(p['sessao-2026-27'].ate, '2026-11-27');
  assert.equal(p['governo-atual'], undefined, 'sem fonte oficial não há atalho do Governo');
});
test('período idêntico à legislatura inteira não é publicado', () => {
  const so = [itens[1], itens[2]];
  const r = calcularEstatisticas(so, META);
  assert.equal(r.envelopes['autoria@sessao-2026-27'], undefined);
  assert.ok(r.envelopes['autoria@ultimos-3-meses'] === undefined || JSON.stringify(r.envelopes['autoria@ultimos-3-meses'].dados) !== JSON.stringify(r.envelopes.autoria.dados));
});
test('períodos: atalho do Governo só com data e fonte', () => {
  assert.equal(periodosPadrao('2026-11-27', { data_posse: '2025-06-05' }).some((x) => x.id === 'governo-atual'), false);
  assert.equal(periodosPadrao('2026-11-27', { data_posse: '2025-06-05', fonte_url: 'https://x' }).some((x) => x.id === 'governo-atual'), true);
});
test('mesesDe e limitesMes', () => {
  assert.equal(mesesDe('2025-06', '2026-11').length, 18);
  assert.deepEqual(limitesMes('2026-02'), { de: '2026-02-01', ate: '2026-02-28' });
});
test('filtrarPeriodo por entrada e por votação', () => {
  const p = { id: 'x', de: '2026-10-01', ate: '2026-11-30' };
  assert.deepEqual(filtrarPeriodo(itens, p, 'entrada').map((i) => i.n.ini.ini_id), ['2', '3']);
  const v = filtrarPeriodo(itens, p, 'votacao');
  assert.equal(v.length, 3);
  assert.equal(v.flatMap((i) => i.n.votacoes).length, 1);
  assert.equal(v[0].n.votacoes_partido.length, 0);
  assert.equal(itens[0].n.votacoes.length, 1, 'não altera os originais');
  assert.equal(filtrarPeriodo(itens, { id: 'legislatura', de: null, ate: null }, 'entrada').length, 3);
});
test('calcularEstatisticas: chaves por período, ordem e sem nomes de pessoas', () => {
  const r = calcularEstatisticas(itens, META);
  assert.ok(r.envelopes.autoria && r.envelopes['autoria@ultimos-3-meses']);
  assert.equal(r.envelopes['debates@ultimos-3-meses'], undefined, 'debates só para a legislatura inteira');
  const a = r.envelopes.autoria.dados.autores.map((x) => x.autor);
  assert.deepEqual(a, ['PS', 'PSD']);
  assert.equal(r.envelopes['autoria@ultimos-3-meses'].n.iniciativas, 1, 'mês em curso excluído');
  assert.ok(!/"nome"|deputado/i.test(JSON.stringify(r.envelopes.posicoes.dados)), 'sem campos de nomes');
});
test('período sem dados → vazio, sem dados nem CSV', () => {
  const r = calcularEstatisticas(itens.slice(0, 1), META);
  assert.equal(r.envelopes['autoria@ultimos-3-meses'].vazio, true);
  assert.equal(r.envelopes['autoria@ultimos-3-meses'].dados, null);
  assert.equal(r.csv['autoria@ultimos-3-meses'], undefined);
});
test('modo eleitoral oculta os blocos comparativos em todos os períodos', () => {
  const r = calcularEstatisticas(itens, META, { periodo_eleitoral: { ativo: true, ate: '2027-01-01' } });
  assert.equal(r.envelopes.decisao.oculto, true);
  assert.equal(r.envelopes['posicoes@ultimos-6-meses'].oculto, true);
  assert.equal(r.envelopes.decisao.dados, undefined);
  assert.equal(r.envelopes.autoria.oculto, undefined, 'blocos não comparativos mantêm-se');
});
test('concordância e apoio desligados por omissão; ligáveis por configuração', () => {
  assert.equal(calcularEstatisticas(itens, META).envelopes.concordancia, undefined);
  assert.ok(calcularEstatisticas(itens, META, { blocos: { concordancia: { ativo: true }, apoio: { ativo: true } } }).envelopes.concordancia);
});
test('mensal: um ficheiro por mês, mês corrente marcado incompleto', () => {
  const m = calcularMensal(itens, META, { blocos: { concordancia: { ativo: true } } });
  assert.equal(Object.keys(m).length, 18);
  assert.equal(m['2026-11'].mes_incompleto, true);
  assert.equal(m['2026-10'].mes_incompleto, false);
  assert.equal(m['2026-10'].blocos.posicoes.n.explicitas, 1);
  assert.equal(m['2026-09'].blocos.posicoes.vazio, true);
  const dec = calcularMensal([{ ...itens[0], n: { ...itens[0].n, ini: { ...itens[0].n.ini, decisao: 'aprovada', decisao_data: '2026-10-20' } } }], META)['2026-10'].decisoes_no_mes;
  assert.equal(dec.por_tipo.lei.aprovada, 1);
});
test('CSV tem BOM UTF-8 e separador ;', () => {
  const r = calcularEstatisticas(itens, META);
  assert.ok(r.csv.autoria.startsWith('﻿Autor;'));
});
