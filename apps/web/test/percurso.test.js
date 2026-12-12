import test from 'node:test';
import assert from 'node:assert/strict';
import { etapaDaFase, percurso, proximoEvento, datasParaIndice, etapaAtual } from '../src/lib/percurso.js';
test('fases mapeadas para etapas; «sem votação» numa baixa à comissão não é votação', () => {
  assert.equal(etapaDaFase('Entrada'), 0);
  assert.equal(etapaDaFase('Baixa comissão sem votação'), 1);
  assert.equal(etapaDaFase('Discussão generalidade'), 2);
  assert.equal(etapaDaFase('Votação final global'), 3);
  assert.equal(etapaDaFase('Publicação DR'), 4);
});
test('datas só até à etapa atual, a mais antiga por etapa; fim com a data da decisão', () => {
  const fases = [{ fase: 'Entrada', data: '2026-01-02' }, { fase: 'Admissão', data: '2026-01-05' }, { fase: 'Votação generalidade', data: '2026-02-03' }, { fase: 'Votação final global', data: '2026-03-01' }];
  const r = percurso({ fases, atual: 4, decisao: 'rejeitada', decisao_data: '2026-03-01' });
  assert.deepEqual(r.map((x) => x.data), ['2026-01-02', null, null, '2026-02-03', '2026-03-01']);
  assert.deepEqual(r.map((x) => x.estado), ['feita', 'feita', 'feita', 'feita', 'atual']);
  assert.equal(r[4].marca, 'rejeitada');
  const q = percurso({ fases, atual: 1 });
  assert.deepEqual(q.map((x) => x.data), ['2026-01-02', null, null, null, null]);
  assert.equal(q[4].marca, null);
});
test('próximo evento: só da agenda oficial, só dias futuros, indefinido se a agenda não existe', () => {
  const ag = { disponivel: true, dias: [{ dia: '2026-12-10', votacoes: false, iniciativas: [{ id: '7' }] }, { dia: '2026-12-16', votacoes: true, iniciativas: [{ id: '7' }] }] };
  assert.deepEqual(proximoEvento(ag, 7, '2026-12-12'), { dia: '2026-12-16', votacoes: true });
  assert.equal(proximoEvento(ag, 8, '2026-12-12'), null);
  assert.equal(proximoEvento({ disponivel: false }, 7, '2026-12-12'), undefined);
});
test('datas para o índice: vetor de 5 ou null quando não há nenhuma data nem marco conhecido', () => {
  const fases = [{ fase: 'Entrada', data: '2026-01-02' }];
  assert.equal(etapaAtual('em_comissao'), 1);
  assert.deepEqual(datasParaIndice({ fases, marco: 'entrada', decisao: null, decisao_data: null }), ['2026-01-02', null, null, null, null]);
  assert.equal(datasParaIndice({ fases: [], marco: 'entrada' }), null);
  assert.equal(datasParaIndice({ fases, marco: 'desconhecido' }), null);
});
