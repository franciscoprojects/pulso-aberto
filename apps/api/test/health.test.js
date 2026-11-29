import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

test('GET /health sem bindings devolve ok', async () => {
  const res = await createApp().request('/health');
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
});

test('GET /health devolve 503 se a base falhar, sem expor detalhes', async () => {
  const env = { REF: { prepare: () => ({ first: async () => { throw new Error('segredo interno'); } }) } };
  const res = await createApp().request('/health', {}, env);
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { ok: false, erro: 'db' });
});

test('rota desconhecida devolve 404 JSON', async () => {
  assert.equal((await createApp().request('/nada')).status, 404);
});
