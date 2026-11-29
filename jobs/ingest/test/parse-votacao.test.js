import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDetalhe } from '../src/parse-votacao.js';

const partidos = new Set(['PSD', 'CH', 'PS', 'IL', 'L', 'PCP', 'BE', 'PAN', 'JPP', 'CDS-PP']);
const get = (r, p, pos) => r.linhas.find((l) => l.partido === p && l.posicao === pos);

test('bancadas por posição', () => {
  const r = parseDetalhe('A Favor:<I>PSD</I>, <I>CDS-PP</I><BR>Contra:<I>PS</I>, <I>L</I><BR>Abstenção:<I>CH</I>', { partidos });
  assert.equal(r.estado, 'ok');
  assert.equal(r.linhas.length, 5);
  assert.equal(get(r, 'CDS-PP', 'favor').n_deputados, null);
  assert.ok(get(r, 'CH', 'abstencao'));
});

test('voto dividido: partido em duas posições, prefixo N- = dissidência', () => {
  const r = parseDetalhe('A Favor: <I>1-PS</I>, <I> L</I><BR>Contra:<I>PS</I>', { partidos });
  assert.equal(r.estado, 'ok');
  assert.equal(get(r, 'PS', 'favor').n_deputados, 1);
  assert.equal(get(r, 'PS', 'contra').n_deputados, null);
});

test('deputado individual não é somado nem é falha', () => {
  const r = parseDetalhe('A Favor:<I>Pedro Delgado Alves (PS)</I>, <I>PSD</I>', { partidos });
  assert.equal(r.estado, 'ok');
  assert.equal(r.individuais, 1);
  assert.equal(r.linhas.length, 1);
});

test('item desconhecido marca falha mas preserva o resto', () => {
  const r = parseDetalhe('A Favor:<I>PSD</I>, <I>XYZ</I>', { partidos });
  assert.equal(r.estado, 'falha');
  assert.deepEqual(r.desconhecidos, ['XYZ']);
  assert.equal(r.linhas.length, 1);
});

test('texto sem segmentos reconhecíveis é falha, nunca exceção', () => {
  assert.equal(parseDetalhe('lixo qualquer', { partidos }).estado, 'falha');
});

test('unânime sem detalhe: inferido para partidos representados', () => {
  const r = parseDetalhe(null, { partidos, unanime: 'unanime', representados: ['PSD', 'PS'] });
  assert.equal(r.estado, 'inferido_unanime');
  assert.ok(r.linhas.every((l) => l.inferido === 1 && l.posicao === 'favor'));
});

test('sem detalhe e sem unanimidade: sem_dados', () => {
  assert.equal(parseDetalhe('', { partidos }).estado, 'sem_dados');
  assert.equal(parseDetalhe(null, { partidos, unanime: 'unanime' }).estado, 'sem_dados'); // sem representados
});

test('etiquetas com acentos, maiúsculas e <br/> variantes', () => {
  const r = parseDetalhe('a favor:<i>PSD</i><br/>ABSTENÇÃO:<i>PS</i><BR />Ausência:<i>IL</i>', { partidos });
  assert.equal(r.estado, 'ok');
  assert.ok(get(r, 'IL', 'ausente'));
});
