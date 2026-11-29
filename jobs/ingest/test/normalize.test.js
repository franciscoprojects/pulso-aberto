import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizarIniciativa, autorTipo, jsonDuplo, PARTIDOS_CONHECIDOS } from '../src/normalize.js';
import { validarAntesDePublicar } from '../src/validar.js';

const ctx = { partidos: new Set(PARTIDOS_CONHECIDOS), representados: PARTIDOS_CONHECIDOS };
const bruto = (extra = {}) => ({
  IniId: 1, IniNr: '802', IniTipo: 'P', IniDescTipo: 'Projeto de Lei', IniLeg: 'XVII', IniSel: '1', IniTitulo: 'T',
  IniLinkTexto: 'http://x/doc.pdf?path=abc&fich=texto.docx&Inline=true',
  IniAutorGruposParlamentares: [{ GP: 'PAN' }], IniAutorOutros: { nome: 'Grupos Parlamentares', sigla: 'GP' },
  IniEventos: [
    { EvtId: 'e1', Fase: 'Entrada', CodigoFase: '10', DataFase: '2026-01-02', Votacao: null },
    { EvtId: 'e2', Fase: 'Votação na generalidade', CodigoFase: '20', DataFase: '2026-02-03',
      Votacao: [{ id: 'v1', data: '2026-02-03', resultado: 'Aprovado', unanime: null, detalhe: 'A Favor:<I>PSD</I><BR>Contra:<I>PS</I>' }] },
  ], ...extra,
});

test('normaliza iniciativa, estado, formato do link e votação por partido', () => {
  const r = normalizarIniciativa(bruto(), { ...ctx, agora: 1 });
  assert.equal(r.ini.marco, 'votada_generalidade');
  assert.equal(r.ini.decisao, null);
  assert.equal(r.ini.url_texto_fmt, 'docx');
  assert.equal(r.ini.autor_tipo, 'GP');
  assert.equal(r.ini.data_entrada, '2026-01-02');
  assert.equal(r.votacoes_partido.length, 2);
  assert.match(r.ini.hash_norm, /^[0-9a-f]{64}$/);
});

test('hash_norm estável e sensível a alterações', () => {
  const a = normalizarIniciativa(bruto(), ctx).ini.hash_norm;
  assert.equal(a, normalizarIniciativa(bruto(), ctx).ini.hash_norm);
  assert.notEqual(a, normalizarIniciativa(bruto({ IniTitulo: 'Outro' }), ctx).ini.hash_norm);
});

test('campos nulos/ausentes não rebentam', () => {
  const r = normalizarIniciativa({ IniId: 9, IniEventos: null }, ctx);
  assert.equal(r.ini.marco, 'entrada');
  assert.equal(r.fases.length, 0);
});

test('autor_tipo para autores não parlamentares', () => {
  assert.equal(autorTipo({ IniAutorOutros: { nome: 'Governo' } }), 'GOVERNO');
  assert.equal(autorTipo({ IniAutorOutros: { nome: 'Assembleia Legislativa da Madeira' } }), 'REGIAO');
  assert.equal(autorTipo({ IniAutorOutros: { nome: 'Cidadãos' } }), 'CIDADAOS');
});

test('jsonDuplo tolera lixo', () => {
  assert.deepEqual(jsonDuplo('{"a":1}'), { a: 1 });
  assert.equal(jsonDuplo('{mau'), null);
  assert.equal(jsonDuplo(null), null);
});

test('circuit breaker', () => {
  const ant = { n_total: 1000, max_data_fase: '2026-11-27' };
  assert.deepEqual(validarAntesDePublicar({ n: 1000, maxDataFase: '2026-11-28', semChave: 0 }, ant), []);
  assert.equal(validarAntesDePublicar({ n: 900, maxDataFase: '2026-11-28', semChave: 0 }, ant).length, 1);
  assert.equal(validarAntesDePublicar({ n: 1000, maxDataFase: '2026-11-01', semChave: 0 }, ant).length, 1);
  assert.ok(validarAntesDePublicar({ n: 0, maxDataFase: null, semChave: 0 }, null).length > 0);
});

test('comissão competente e fase atual', () => {
  const r = normalizarIniciativa(bruto({ IniEventos: [
    { EvtId: 'e1', Fase: 'Entrada', DataFase: '2026-01-02' },
    { EvtId: 'e2', Fase: 'Baixa comissão', DataFase: '2026-01-05', Comissao: [
      { IdComissao: '1', Nome: 'Comissão A ', Competente: 'N' }, { IdComissao: '2', Nome: 'Comissão B ', Competente: 'S' }] },
  ] }), ctx);
  assert.equal(r.ini.comissao_id, '2');
  assert.equal(r.comissao.nome, 'Comissão B');
  assert.equal(r.ini.fase_atual, 'Baixa comissão');
});

test('comissão como string JSON (JSON dentro de JSON) e ausente', () => {
  const com = JSON.stringify([{ IdComissao: '7', Nome: 'X', Competente: 'S' }]);
  assert.equal(normalizarIniciativa(bruto({ IniEventos: [{ EvtId: 'a', Fase: 'Baixa', DataFase: '2026-01-01', Comissao: com }] }), ctx).ini.comissao_id, '7');
  assert.equal(normalizarIniciativa(bruto(), ctx).ini.comissao_id, null);
});
