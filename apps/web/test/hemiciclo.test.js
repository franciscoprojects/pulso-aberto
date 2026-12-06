import test from 'node:test';
import assert from 'node:assert/strict';
import { layout, posicoesPorLugar } from '../src/lib/hemiciclo.js';
test('layout tem 230 lugares únicos e ordenados da esquerda para a direita', () => {
  const { lugares } = layout(230);
  assert.equal(lugares.length, 230);
  assert.equal(new Set(lugares.map((l) => `${l.x},${l.y}`)).size, 230);
  for (let i = 1; i < lugares.length; i++) assert.ok(lugares[i - 1].a >= lugares[i].a);
});
const L = { A: 3, B: 2, C: 1 };
test('posições por lugar: partido unânime, dividido e sem dados', () => {
  const p = [
    { partido: 'A', posicoes: [{ posicao: 'favor', n_deputados: null }] },
    { partido: 'B', posicoes: [{ posicao: 'contra', n_deputados: 1 }, { posicao: 'abstencao', n_deputados: null }] },
  ];
  assert.deepEqual(posicoesPorLugar(['A', 'B', 'C'], L, p), ['favor', 'favor', 'favor', 'contra', 'abstencao', 'sem_dados']);
});
test('divisão com várias posições sem número deixa o resto sem registo', () => {
  const p = [{ partido: 'A', posicoes: [{ posicao: 'favor', n_deputados: 1 }, { posicao: 'contra', n_deputados: null }, { posicao: 'abstencao', n_deputados: null }] }];
  assert.deepEqual(posicoesPorLugar(['A'], { A: 3 }, p), ['favor', 'sem_dados', 'sem_dados']);
});
test('número de deputados maior que os lugares não ultrapassa o total', () => {
  const p = [{ partido: 'B', posicoes: [{ posicao: 'favor', n_deputados: 5 }, { posicao: 'contra', n_deputados: 1 }] }];
  assert.equal(posicoesPorLugar(['B'], { B: 2 }, p).length, 2);
});
