// Dados sintéticos para desenvolvimento local (NÃO são dados reais). Em produção usa-se jobs/ingest/build-data.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { normalizarIniciativa, PARTIDOS_CONHECIDOS } from '../../../jobs/ingest/src/normalize.js';
import { paraSite, paraIndice } from '../../../jobs/ingest/src/export.js';
const ctx = { partidos: new Set(PARTIDOS_CONHECIDOS), representados: PARTIDOS_CONHECIDOS };
const mk = (id, extra) => ({ IniId: id, IniNr: String(id), IniDescTipo: 'Projeto de Lei', IniLeg: 'XVII', IniTitulo: `Proposta de teste ${id}`, IniLinkTexto: '', IniAutorGruposParlamentares: [{ GP: 'PAN' }],
  IniEventos: [{ EvtId: `${id}a`, Fase: 'Entrada', DataFase: '2026-01-02' }], ...extra });
const raws = [mk(1), mk(2, { IniEventos: [{ EvtId: 'x', Fase: 'Entrada', DataFase: '2026-01-02' }, { EvtId: 'y', Fase: 'Votação na generalidade', DataFase: '2026-02-03', Votacao: [{ id: 'v', data: '2026-02-03', resultado: 'Rejeitado', detalhe: 'A Favor:<I>PAN</I><BR>Contra:<I>PSD</I>, <I>1-PS</I><BR>Abstenção:<I>PS</I>' }] }] }), mk(3, { IniAutorGruposParlamentares: null, IniAutorOutros: { nome: 'Governo' }, IniDescTipo: 'Proposta de Lei' })];
const itens = raws.map((r) => paraSite(r, normalizarIniciativa(r, ctx)));
mkdirSync('src/data', { recursive: true });
writeFileSync('src/data/iniciativas.json', JSON.stringify(itens));
writeFileSync('src/data/indice.json', JSON.stringify(itens.map(paraIndice)));
writeFileSync('src/data/meta.json', JSON.stringify({ legislatura: 'XVII', total: itens.length, max_data_fase: '2026-02-03', consultado_em: '2026-11-29', descarregado_em: '2026-11-29T19:41:00.000Z', partidos: PARTIDOS_CONHECIDOS }));
writeFileSync('src/data/agenda.json', JSON.stringify({ disponivel: true, gerado_em: '2026-11-29T19:41:00.000Z', de: '2026-11-29', ate: '2026-12-20', dias: [{ dia: '2026-12-02', votacoes: false, foraDoSite: 1, iniciativas: [{ id: '1', tipo: 'Projeto de Lei', numero: '1', titulo: 'Proposta de teste 1' }] }, { dia: '2026-12-04', votacoes: true, foraDoSite: 0, iniciativas: [{ id: '2', tipo: 'Projeto de Lei', numero: '2', titulo: 'Proposta de teste 2' }, { id: '3', tipo: 'Proposta de Lei', numero: '3', titulo: 'Proposta de teste 3' }] }] }));
