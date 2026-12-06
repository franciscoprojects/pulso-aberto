import test from 'node:test';
import assert from 'node:assert/strict';
import { compararIndices, avisosFrescura, digestMarkdown, haMudancas } from '../src/diff-diario.js';

const a = { id: 1, t: 'Projeto de Lei', n: '10', ti: 'A', m: 'x', d: null, u: '2026-12-01', v: null };
test('deteta novas, alteradas e desaparecidas', () => {
  const atual = [{ ...a, u: '2026-12-05', v: '2026-12-05', d: 'Aprovado' }, { id: 2, t: 'Projeto de Lei', n: '11', ti: 'B' }];
  const r = compararIndices([a, { id: 3, t: 'Projeto de Lei', n: '12', ti: 'C' }], atual);
  assert.equal(r.novas.length, 1); assert.equal(r.alteradas.length, 1); assert.equal(r.desaparecidas.length, 1);
  assert.deepEqual(r.alteradas[0].campos, ['d', 'u', 'v']); assert.equal(r.alteradas[0].nova_votacao, true);
  assert.ok(haMudancas(r));
});
test('sem mudanças', () => {
  const r = compararIndices([a], [{ ...a }]);
  assert.ok(!haMudancas(r)); assert.match(digestMarkdown({ data: '2026-12-06', r, avisos: [], total: 1 }), /Sem alterações/);
});
test('null e undefined contam como iguais', () => {
  assert.ok(!haMudancas(compararIndices([{ id: 1, v: null }], [{ id: 1 }])));
});
test('frescura', () => {
  assert.equal(avisosFrescura({ maxDataFase: '2026-12-05', hoje: '2026-12-06', descarregadoEmSite: '2026-12-06T06:00:00Z', agora: '2026-12-06T13:00:00Z' }).length, 0);
  assert.equal(avisosFrescura({ maxDataFase: '2026-11-20', hoje: '2026-12-06', descarregadoEmSite: null, agora: '2026-12-06T13:00:00Z' }).length, 1);
  assert.equal(avisosFrescura({ maxDataFase: '2026-12-05', hoje: '2026-12-06', descarregadoEmSite: '2026-12-04T06:00:00Z', agora: '2026-12-06T13:00:00Z' }).length, 1);
  assert.equal(avisosFrescura({ maxDataFase: null, hoje: '2026-12-06', descarregadoEmSite: null, agora: '2026-12-06T13:00:00Z' }).length, 1);
});
