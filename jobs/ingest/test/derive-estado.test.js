import test from 'node:test';
import assert from 'node:assert/strict';
import { derivarEstado } from '../src/derive-estado.js';

const ev = (fase, data, votacoes) => ({ evt_id: `${fase}-${data}`, fase, data, votacoes });
const vot = (id, resultado, data) => ({ vot_id: id, resultado, data });
const lei = (...eventos) => derivarEstado({ tipo_desc: 'Projeto de Lei', eventos });

test('R1 retirada', () => {
  const r = lei(ev('Entrada', '2026-01-01'), ev('Retirada da iniciativa', '2026-02-01'));
  assert.deepEqual([r.regra, r.marco, r.decisao], ['R1', 'encerrada', 'retirada']);
});

test('R2 votação final global aprovada → votada_final', () => {
  const r = lei(ev('Votação na generalidade', '2026-01-10', [vot('g', 'Aprovado', '2026-01-10')]),
    ev('Votação final global', '2026-03-01', [vot('f', 'Aprovado', '2026-03-01')]));
  assert.deepEqual([r.regra, r.marco, r.decisao, r.votacao_decisiva_id], ['R2', 'votada_final', 'aprovada', 'f']);
});

test('R2 + publicação → marco publicada, decisão mantém-se', () => {
  const r = lei(ev('Votação final global', '2026-03-01', [vot('f', 'Aprovado')]), ev('Lei (Publicação DR)', '2026-04-01'));
  assert.deepEqual([r.marco, r.decisao], ['publicada', 'aprovada']);
});

test('publicação no DAR (decreto, "Publicação") não é publicação em Diário da República (PL 72/XVII)', () => {
  const r = lei(ev('Votação final global', '2026-03-01', [vot('f', 'Aprovado')]), ev('Decreto (Publicação)', '2026-03-10'),
    ev('Publicação', '2026-03-11'), ev('Envio para promulgação', '2026-03-12'));
  assert.deepEqual([r.marco, r.decisao], ['votada_final', 'aprovada']);
});

test('R8 sem votação: só publicação no DAR não dá "publicada"', () => {
  const r = lei(ev('Entrada', '2026-01-01'), ev('Publicação', '2026-01-05'));
  assert.equal(r.marco, 'entrada');
});

test('R4 generalidade rejeitada → encerrada/rejeitada', () => {
  const r = lei(ev('Votação na generalidade', '2026-01-10', [vot('g', 'Rejeitado')]));
  assert.deepEqual([r.regra, r.marco, r.decisao], ['R4', 'encerrada', 'rejeitada']);
});

test('R5 generalidade aprovada nunca dá decisão "aprovada"', () => {
  const r = lei(ev('Votação na generalidade', '2026-01-10', [vot('g', 'Aprovado')]));
  assert.deepEqual([r.regra, r.marco, r.decisao], ['R5', 'votada_generalidade', null]);
});

test('R3 projeto de deliberação decidido numa só votação', () => {
  const r = derivarEstado({ tipo_desc: 'Projeto de Deliberação', eventos: [ev('Votação Deliberação', '2026-02-01', [vot('d', 'Aprovado')])] });
  assert.deepEqual([r.regra, r.decisao], ['R3', 'aprovada']);
});

test('R6 prejudicado', () => {
  const r = lei(ev('Votação final global', '2026-03-01', [vot('f', 'Prejudicado')]));
  assert.deepEqual([r.regra, r.marco, r.decisao], ['R6', 'encerrada', 'prejudicada']);
});

test('várias votações da mesma fase: vale a mais recente', () => {
  const r = lei(ev('Votação na generalidade', '2026-01-10', [vot('a', 'Rejeitado', '2026-01-10'), vot('b', 'Aprovado', '2026-01-20')]));
  assert.equal(r.votacao_decisiva_id, 'b');
  assert.equal(r.regra, 'R5');
});

test('votações na especialidade nunca definem decisão', () => {
  const r = lei(ev('Votação na especialidade', '2026-02-01', [vot('e', 'Aprovado')]));
  assert.deepEqual([r.regra, r.decisao], ['R8', null]);
});

test('R8 marco pela última fase; ordem dos eventos não importa', () => {
  assert.equal(lei(ev('Baixa comissão sem votação', '2026-02-01'), ev('Entrada', '2026-01-01')).marco, 'em_comissao');
  assert.equal(lei(ev('Entrada', '2026-01-01')).marco, 'entrada');
});

test('R3 projeto de resolução: "Votação Deliberação", "Votação final" e "Votação global" decidem', () => {
  for (const [tipo, fase] of [['Projeto de Resolução', 'Votação Deliberação'], ['Projeto de Resolução', 'Votação final'], ['Proposta de Resolução', 'Votação global']]) {
    const r = derivarEstado({ tipo_desc: tipo, eventos: [ev(fase, '2026-02-01', [vot('x', 'Rejeitado')])] });
    assert.deepEqual([r.regra, r.marco, r.decisao], ['R3', 'encerrada', 'rejeitada'], fase);
  }
});

test('"Votação final global" não é confundida com "Votação final"', () => {
  const r = lei(ev('Votação final global', '2026-03-01', [vot('f', 'Aprovado')]));
  assert.equal(r.regra, 'R2');
});

test('requerimentos de baixa sem votação não decidem nada', () => {
  const r = lei(ev('Requerimento Baixa Comissão sem Votação (Generalidade)', '2026-02-01', [vot('q', 'Aprovado')]));
  assert.equal(r.regra, 'R8');
});
