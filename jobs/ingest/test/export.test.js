import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizarIniciativa, PARTIDOS_CONHECIDOS } from '../src/normalize.js';
import { paraSite, paraIndice } from '../src/export.js';

const ctx = { partidos: new Set(PARTIDOS_CONHECIDOS), representados: PARTIDOS_CONHECIDOS };
const raw = {
  IniId: 7, IniNr: '1', IniDescTipo: 'Projeto de Lei', IniLeg: 'XVII', IniTitulo: 'T', IniLinkTexto: '',
  IniAutorGruposParlamentares: [{ GP: 'PAN' }],
  IniEventos: [
    { EvtId: 'a', Fase: 'Entrada', DataFase: '2026-01-02' },
    { EvtId: 'b', Fase: 'Votação na generalidade', DataFase: '2026-02-03',
      Votacao: [{ id: 'v', data: '2026-02-03', resultado: 'Rejeitado', detalhe: 'A Favor:<I>PAN</I><BR>Contra:<I>PSD</I>, <I>1-PS</I><BR>Abstenção:<I>PS</I>' }] },
  ],
};

test('paraSite: texto ausente é null, votação por partido com dividido', () => {
  const p = paraSite(raw, normalizarIniciativa(raw, ctx));
  assert.equal(p.texto, null);
  assert.equal(p.decisao, 'rejeitada');
  assert.equal(p.votacao.partidos.find((x) => x.partido === 'PS').dividido, true);
  assert.match(p.url_oficial, /BID=7$/);
});

test('paraIndice: compacto, com posições por partido', () => {
  const i = paraIndice(paraSite(raw, normalizarIniciativa(raw, ctx)));
  assert.deepEqual(i.a, ['PAN']);
  assert.deepEqual(i.p.PSD, ['contra']);
  assert.equal(i.d, 'rejeitada');
  assert.match(i.v, /^\d{4}-\d{2}-\d{2}$/); // data da votação decisiva, para o filtro por datas
});

import { ordenarPartidos } from '@pulso/shared';
test('ordem standard de partidos (hemiciclo), desconhecidos no fim', () => {
  assert.deepEqual(ordenarPartidos(['CH', 'PSD', 'XPTO', 'BE', 'PS']), ['BE', 'PS', 'PSD', 'CH', 'XPTO']);
});
