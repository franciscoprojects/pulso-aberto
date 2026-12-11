import { test } from 'node:test';
import assert from 'node:assert/strict';
import { legendaReel, filtroXfade, SLIDE_S, FADE_S } from '../reel-gerar.mjs';

test('legenda do Reel difere da do post e retira remissões a cartões', () => {
  const post = 'Título\n\nVotação no hemiciclo e por partido no cartão 2, pela mesma ordem.\nEstado e fase atual no cartão 3.\nMais detalhe no site: link na bio.\n\n\n\nFonte: AR.';
  const l = legendaReel(post);
  assert.ok(l.startsWith('Em vídeo: Título'));
  assert.ok(!/cartão/.test(l));
  assert.ok(l.includes('Fonte: AR.'));
  assert.notEqual(l, post.trim());
});

test('filtro xfade encadeia n-1 fusões com offsets crescentes', () => {
  const { filtro, saida } = filtroXfade(3);
  assert.equal(saida, 'x2');
  assert.ok(filtro.includes(`offset=${SLIDE_S - FADE_S}`));
  assert.ok(filtro.includes(`offset=${(SLIDE_S - FADE_S) * 2}`));
  assert.equal((filtro.match(/xfade/g) || []).length, 2);
});

test('sem cartões falha explicitamente', () => assert.throws(() => filtroXfade(0)));
