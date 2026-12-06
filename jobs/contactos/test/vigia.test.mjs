import test from 'node:test';
import assert from 'node:assert/strict';
import { avaliar } from '../vigia.mjs';

test('sem problemas: sem alerta', () => assert.equal(avaliar({ requests: 5, delivered: 5 }).alerta, false));
test('devolução definitiva, queixa, bloqueio ou inválido: alerta', () => {
  for (const k of ['hardBounces', 'spamReports', 'blocked', 'invalid']) assert.equal(avaliar({ requests: 5, [k]: 1 }).alerta, true);
});
test('devolução temporária sozinha não alerta; relatório vazio não falha', () => {
  assert.equal(avaliar({ softBounces: 1 }).alerta, false);
  assert.equal(avaliar().alerta, false);
});
