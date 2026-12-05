import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agruparPorComissao, outrasDaComissao } from '../src/lib/comissoes.js';
const mk = (id, c, d) => ({ id, comissao: c, data_ultima_fase: d });
const dados = [mk('1', { id: '9', nome: 'Saúde' }, '2026-01-01'), mk('2', { id: '9', nome: 'Saúde' }, '2026-03-01'), mk('3', null, '2026-02-01'), mk('4', { id: '', nome: 'X' }, null), mk('5', { id: '7', nome: 'Educação' }, null)];
test('agrupa só com id e nome oficiais e ordena do mais recente', () => {
  const m = agruparPorComissao(dados);
  assert.deepEqual([...m.keys()].sort(), ['7', '9']);
  assert.deepEqual(m.get('9').itens.map((x) => x.id), ['2', '1']);
});
test('outras propostas excluem a atual e respeitam o limite', () => {
  const g = agruparPorComissao(dados).get('9');
  assert.deepEqual(outrasDaComissao(g, '2').map((x) => x.id), ['1']);
  assert.deepEqual(outrasDaComissao(null, '1'), []);
  assert.equal(outrasDaComissao(g, 'x', 1).length, 1);
});
