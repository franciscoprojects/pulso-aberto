import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mediana, media, markdown, porFormato, recomendacoes, resumoCurto } from '../relatorio.mjs';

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

test('compara Reels com carrosséis e sugere manter o ritmo quando os Reels ganham claramente', () => {
  const posts = [{ formato: 'Reel', alcance: 100 }, { formato: 'Reel', alcance: 80 }, { formato: 'Carrossel/post', alcance: 2 }, { formato: 'Carrossel/post', alcance: 4 }];
  const f = porFormato(posts);
  assert.equal(f.find((x) => x.formato === 'Reel').media, 90);
  const r = recomendacoes({ ig: { posts, cliquesLink7d: 0, visitasPerfil7d: 5 }, web: { carregamentos: 3 }, webErro: null });
  assert.match(r.join(' '), /3 Reels por semana/);
  assert.match(r.join(' '), /nenhum clique/);
});

test('sem dados suficientes não tira conclusões e o resumo curto não rebenta sem Instagram', () => {
  assert.match(recomendacoes({ ig: { posts: [{ formato: 'Reel', alcance: 5 }], cliquesLink7d: 1, visitasPerfil7d: 1 }, web: { carregamentos: 1 }, webErro: null })[0], /poucos Reels/);
  assert.match(resumoCurto({ ig: null, web: null, webErro: 'x', data: '2026-12-11' }), /Site: sem dados \(x\)/);
});
