import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mediana, media, markdown } from '../relatorio.mjs';

test('mediana e média ignoram valores em falta', () => {
  assert.equal(mediana([1, null, 9, 5]), 5);
  assert.equal(mediana([2, 4]), 3);
  assert.equal(mediana([]), null);
  assert.equal(media([2, null, 4]), 3);
});

test('o relatório mostra falhas de fonte sem rebentar', () => {
  const md = markdown({ ig: { seguidores: 12, alcance7d: 100, visitasPerfil7d: 5, cliquesLink7d: 1, posts: [{ quando: '2026-12-01', link: 'x', alcance: 300, guardados: 2, partilhas: 1 }], erros: ['a: falhou'] }, web: null, webErro: 'sem permissão', data: '2026-12-08' });
  assert.match(md, /Seguidores: \*\*12\*\*/);
  assert.match(md, /Sem dados: sem permissão/);
  assert.match(md, /Avisos: a: falhou/);
});
