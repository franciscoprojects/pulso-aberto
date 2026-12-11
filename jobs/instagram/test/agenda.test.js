import test from 'node:test';
import assert from 'node:assert/strict';
import { textoLimpo, diasComVotacoes, iniciativasDaSemana, agendaPorDia, proximoVaiAVotos, diaPt, primeiraLinha, buscarAgenda } from '../src/agenda.mjs';
import { carrosselVaiAVotos } from '../src/cartoes.mjs';
import { planear } from '../src/selecao.mjs';

const link = (id) => `<a href="https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=${id}">x</a>`;
const ev = (id, start, text, title = 'Plenário', sectionName = 'Plenário') => ({ id, title, start, extendedProps: { sectionName, text } });
const eventos = [
  ev(1, '2026-12-16T15:00:00', `<p>ORDEM DO DIA 1 - Projeto de Lei ${link(100)} 2 - Projeto de Resolu&ccedil;&atilde;o ${link(200)}</p>`),
  ev(2, '2026-12-17T15:00:00', `<p>Interpela&ccedil;&atilde;o ${link(101)} ${link(100)}</p>`),
  ev(3, '2026-12-18T10:00:00', `<p>3 - Vota&ccedil;&otilde;es Regimentais ${link(102)} ${link(999)}</p>`),
  ev(4, '2026-12-18T00:00:00', 'Vota&ccedil;&otilde;es', 'Assistências ao Plenário', 'Assistências ao Plenário'),
  ev(5, '2026-12-15T14:30:00', 'Votações na comissão', 'Comissão X', 'Comissões Parlamentares'),
];
const porId = new Map([['100', { id: '100', tipo: 'Projeto de Lei', numero: '1', titulo: 'A' }], ['101', { id: '101', tipo: 'Proposta de Lei', numero: '2', titulo: 'B' }], ['102', { id: '102', tipo: 'Projeto de Lei', numero: '3', titulo: 'C' }], ['200', { id: '200', tipo: 'Projeto de Resolução', numero: '9', titulo: 'R' }]]);

test('decodifica entidades e detecta só plenários com votações', () => {
  assert.equal(textoLimpo('<p>Vota&ccedil;&otilde;es&nbsp;Regimentais &amp; mais</p>'), 'Votações Regimentais & mais');
  assert.deepEqual(diasComVotacoes(eventos), ['2026-12-18']);
});
test('iniciativas da semana: ordem da agenda, sem repetidas, só leis listadas, resoluções contadas', () => {
  const r = iniciativasDaSemana(eventos, '2026-12-18', porId);
  assert.deepEqual(r.leis.map((i) => i.id), ['100', '101', '102']);
  assert.equal(r.resolucoes, 1); assert.equal(r.semDados, 1); assert.equal(r.sessoes, 3);
});
test('não inclui sessões de semanas anteriores', () => {
  const r = iniciativasDaSemana([ev(9, '2026-12-10T15:00:00', link(100)), ...eventos], '2026-12-18', porId);
  assert.equal(r.leis.length, 3);
});
test('vai a votos: só no último dia útil antes, uma vez, com leis', () => {
  const v = iniciativasDaSemana(eventos, '2026-12-18', porId);
  assert.ok(proximoVaiAVotos({ hoje: '2026-12-17', votacoes: [v], postsIG: [] }));
  assert.equal(proximoVaiAVotos({ hoje: '2026-12-16', votacoes: [v], postsIG: [] }), null);
  assert.equal(proximoVaiAVotos({ hoje: '2026-12-17', votacoes: [v], postsIG: [{ caption: primeiraLinha('2026-12-18') + '\n...' }] }), null);
  assert.equal(proximoVaiAVotos({ hoje: '2026-12-17', votacoes: [{ ...v, leis: [] }], postsIG: [] }), null);
  const seg = { ...v, dia: '2026-12-21' }; // segunda: anuncia-se na sexta
  assert.ok(proximoVaiAVotos({ hoje: '2026-12-18', votacoes: [seg], postsIG: [] }));
  assert.equal(proximoVaiAVotos({ hoje: '2026-12-19', votacoes: [seg], postsIG: [] }), null); // sábado
});
test('planear: vaivotos só às 19h e com o interruptor ligado', () => {
  const v = iniciativasDaSemana(eventos, '2026-12-18', porId);
  const cfg = { modo_eleitoral: false, max_por_dia: 1, max_leis_por_semana: 4, janela_individual_dias: 14, vai_a_votos: true };
  const p = planear({ itens: [], hoje: '2026-12-17', postsIG: [], config: cfg, hora: '19', vaiAVotos: v });
  assert.equal(p.acao, 'vaivotos');
  assert.equal(planear({ itens: [], hoje: '2026-12-17', postsIG: [], config: { ...cfg, vai_a_votos: false }, hora: '19', vaiAVotos: v }).acao, 'nada');
  assert.equal(planear({ itens: [], hoje: '2026-12-17', postsIG: [{ timestamp: '2026-12-17T09:00:00Z', caption: 'x' }], config: cfg, hora: '19', vaiAVotos: v }).acao, 'nada');
});
test('planear: máximo de 1 "vai a votos" por semana', () => {
  const v = iniciativasDaSemana(eventos, '2026-12-18', porId);
  const cfg = { modo_eleitoral: false, max_por_dia: 1, max_leis_por_semana: 4, janela_individual_dias: 14, vai_a_votos: true };
  const feito = [{ timestamp: '2026-12-15T18:00:00Z', caption: primeiraLinha('2026-12-16') }];
  assert.notEqual(planear({ itens: [], hoje: '2026-12-17', postsIG: feito, config: cfg, hora: '19', vaiAVotos: v }).acao, 'vaivotos');
});
test('cartões: neutros, uma frase de agenda e alt por cartão', () => {
  const v = iniciativasDaSemana(eventos, '2026-12-18', porId);
  const p = carrosselVaiAVotos(v, { consultadoEm: '2026-12-17', tema: 'escuro' });
  assert.equal(p.slides.length, p.alt.length); assert.equal(p.slides.length, p.nomes.length); assert.equal(p.slides.length, 3);
  assert.match(p.legenda, /^Vai a votos · sexta-feira, 18 de dezembro de 2026/); assert.match(p.legenda, /agenda, não um resultado/);
  assert.equal(p.slug, '2026-12-18-vai-a-votos'); assert.equal(p.meta.tema, 'escuro'); assert.equal(diaPt('2026-12-18'), 'sexta-feira, 18 de dezembro');
});
test('buscarAgenda: repete e falha com causa', async () => {
  let n = 0;
  const f = async () => { n++; return n < 2 ? { ok: false, status: 503 } : { ok: true, json: async () => [] }; };
  assert.deepEqual(await buscarAgenda('2026-12-14', '2026-12-18', f, 3), []);
  await assert.rejects(buscarAgenda('a', 'b', async () => ({ ok: false, status: 500 }), 1), /indisponível/);
});

test('agenda por dia (site): dias de plenário, votações, iniciativas conhecidas sem repetidas e contagem das desconhecidas', () => {
  const r = agendaPorDia(eventos, porId);
  assert.deepEqual(r.map((d) => d.dia), ['2026-12-16', '2026-12-17', '2026-12-18']);
  assert.deepEqual(r.map((d) => d.votacoes), [false, false, true]);
  assert.deepEqual(r[0].iniciativas.map((i) => i.id), ['100', '200']);
  assert.deepEqual(r[2].iniciativas.map((i) => i.id), ['102']); assert.equal(r[2].foraDoSite, 1);
});
