import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { payload, validar, REMETENTE } from '../enviar.mjs';

test('lote 1: 5 contactos válidos, sem placeholders, remetente do domínio', () => {
  const lote = JSON.parse(readFileSync(new URL('../lote-1.json', import.meta.url), 'utf8'));
  assert.equal(lote.contactos.length, 5);
  for (const c of lote.contactos) { const p = payload(c, lote.lote); assert.equal(p.sender.email, 'contacto@pulsoaberto.pt'); assert.equal(p.replyTo.email, REMETENTE.email); }
});
test('rejeita endereço inválido, corpo vazio e placeholder', () => {
  assert.throws(() => validar({ para: 'x', assunto: 'a', corpo: 'b' }));
  assert.throws(() => validar({ para: 'a@b.pt', assunto: 'a', corpo: ' ' }));
  assert.throws(() => validar({ para: 'a@b.pt', assunto: 'a', corpo: 'Olá [nome]' }));
});

import { mensagem } from '../notificar.mjs';
test('mensagem do aviso: lote, número e destinatários', () => {
  const lote = JSON.parse(readFileSync(new URL('../lote-1.json', import.meta.url), 'utf8'));
  const m = mensagem(lote, 5);
  assert.match(m, /2026-12-06-lote-1/); assert.match(m, /5 email/); assert.match(m, /ffms@ffms\.pt/);
});

import { fila, restantes, MAX_DIA } from '../diario.mjs';
test('diário: limite de 5/dia e fila sem endereços repetidos', () => {
  assert.equal(MAX_DIA, 5);
  assert.equal(restantes(0), 5); assert.equal(restantes(3), 2); assert.equal(restantes(9), 0); assert.equal(restantes(undefined), 5);
  const f = fila([{ lote: 'a', contactos: [{ para: 'X@a.pt' }, { para: 'y@a.pt' }] }, { lote: 'b', contactos: [{ para: 'x@a.pt' }, { para: 'z@a.pt' }] }]);
  assert.deepEqual(f.map((c) => c.para), ['X@a.pt', 'y@a.pt', 'z@a.pt']);
});
test('todos os lotes validam (sem placeholders)', () => {
  for (const f of ['../lote-1.json', '../lote-2.json', '../lote-3-resposta-ti.json']) { const l = JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8')); for (const c of l.contactos) payload(c, l.lote); }
});
test('payload inclui cc quando existe e nunca o inventa', () => {
  const p = payload({ para: 'a@b.pt', nome: 'A', assunto: 'x', corpo: 'y', cc: [{ email: 'c@b.pt' }] }, 'l');
  assert.deepEqual(p.cc, [{ email: 'c@b.pt' }]);
  assert.equal('cc' in payload({ para: 'a@b.pt', nome: 'A', assunto: 'x', corpo: 'y' }, 'l'), false);
});
