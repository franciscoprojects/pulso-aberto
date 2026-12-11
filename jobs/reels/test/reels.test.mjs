import test from 'node:test';
import assert from 'node:assert/strict';
import { escolher, legendaReel } from '../src.mjs';
const T = (s) => Date.parse(s + 'T12:00:00Z');
test('escolhe o carrossel mais recente com pelo menos 1 dia e ainda sem Reel', () => {
  const r = escolher({ posts: ['2026-12-02-a', '2026-12-04-b', '2026-12-11-c'], reels: [], agora: T('2026-12-12') });
  assert.equal(r.post, '2026-12-11-c');
});
test('não repete um carrossel já convertido', () => {
  const r = escolher({ posts: ['2026-12-10-a'], reels: ['2026-12-11-2026-12-10-a'], agora: T('2026-12-14') });
  assert.match(r.motivo, /sem carrossel/);
});
test('respeita intervalo mínimo e máximo semanal', () => {
  assert.match(escolher({ posts: ['2026-12-08-a'], reels: ['2026-12-11-x'], agora: T('2026-12-12') }).motivo, /menos de 2 dias/);
  assert.match(escolher({ posts: ['2026-12-01-a'], reels: ['2026-12-06-x', '2026-12-08-y', '2026-12-10-z'], agora: T('2026-12-12') }).motivo, /3 Reels/);
});
test('ignora carrosséis demasiado antigos', () => {
  assert.match(escolher({ posts: ['2026-11-01-a'], reels: [], agora: T('2026-12-12') }).motivo, /sem carrossel/);
});
test('legenda do Reel difere da do carrossel e mantém as hashtags no fim', () => {
  const l = 'Texto.\n\nFonte: AR.\n\n#a #b';
  const o = legendaReel(l);
  assert.notEqual(o.trim(), l);
  assert.ok(o.trim().endsWith('#a #b'));
});
