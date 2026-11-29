import { test } from 'node:test';
import assert from 'node:assert/strict';
import { consulta } from '../src/lib/etiquetas.js';

test('hora da consulta em hora de Lisboa (inverno = UTC)', () => {
  assert.deepEqual(consulta({ descarregado_em: '2026-11-29T19:41:59.000Z', consultado_em: '2026-11-29' }), { data: '29/11/2026', hora: '19:41', texto: '29/11/2026 às 19:41 (hora de Lisboa)' });
});
test('verão: UTC+1 e mudança de dia perto da meia-noite', () => {
  assert.equal(consulta({ descarregado_em: '2026-07-01T22:30:00Z', consultado_em: '2026-07-01' }).texto, '01/07/2026 às 23:30 (hora de Lisboa)');
  assert.equal(consulta({ descarregado_em: '2026-07-01T23:30:00Z', consultado_em: '2026-07-01' }).texto, '02/07/2026 às 00:30 (hora de Lisboa)');
});
test('sem instante guardado mostra só a data, sem inventar hora', () => {
  assert.deepEqual(consulta({ consultado_em: '2026-11-29' }), { data: '29/11/2026', hora: null, texto: '29/11/2026' });
});
