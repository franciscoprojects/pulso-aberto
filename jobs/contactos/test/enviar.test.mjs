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
