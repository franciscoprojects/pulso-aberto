import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { lerCron, ultimaOcorrencia, extrairCrons } from '../src/cron.mjs';
import { avaliar } from '../src/avaliar.mjs';

const U = (s) => new Date(s);
const inv = { tarefas: { 'a.yml': { descricao: 'A', tolerancia_h: 4 }, 'b.yml': { descricao: 'B', alerta_proprio: true }, 'c.yml': { descricao: 'C', crons_redundantes: true } } };
const run = (created_at, extra = {}) => ({ event: 'schedule', status: 'completed', conclusion: 'success', head_branch: 'main', created_at, html_url: 'u', ...extra });

test('cron: diário e semanal (UTC)', () => {
  assert.equal(ultimaOcorrencia('30 6 * * *', U('2026-12-01T10:00:00Z')).toISOString(), '2026-12-01T06:30:00.000Z');
  assert.equal(ultimaOcorrencia('30 6 * * *', U('2026-12-01T06:00:00Z')).toISOString(), '2026-11-30T06:30:00.000Z');
  assert.equal(ultimaOcorrencia('17 7 * * 1', U('2026-12-01T10:00:00Z')).toISOString(), '2026-11-30T07:17:00.000Z'); // 30/11/2026 é segunda
});
test('cron: de hora a hora', () => {
  assert.equal(ultimaOcorrencia('23 * * * *', U('2026-12-01T10:30:00Z')).toISOString(), '2026-12-01T10:23:00.000Z');
  assert.equal(ultimaOcorrencia('23 * * * *', U('2026-12-01T10:10:00Z')).toISOString(), '2026-12-01T09:23:00.000Z');
});
test('cron: lista de minutos', () => {
  assert.equal(ultimaOcorrencia('7,22,37,52 * * * *', U('2026-12-01T10:30:00Z')).toISOString(), '2026-12-01T10:22:00.000Z');
  assert.equal(ultimaOcorrencia('7,22,37,52 * * * *', U('2026-12-01T10:05:00Z')).toISOString(), '2026-12-01T09:52:00.000Z');
});
test('cron: formas não suportadas lançam erro', () => {
  for (const c of ['*/5 * * * *', '0 7 * * 1-5', '0 7 1 * *', 'lixo']) assert.throws(() => lerCron(c));
});
test('extrairCrons lê os cron: do YAML', () => {
  assert.deepEqual(extrairCrons('on:\n  schedule:\n    - cron: "15 5 * * *"\n    - cron: \'0 7 * * 1\'\n'), ['15 5 * * *', '0 7 * * 1']);
});

const base = { inventario: inv, principal: 'main', sites: [] };
const wf = (extra = {}) => [{ ficheiro: 'a.yml', crons: ['0 6 * * *'], estado: 'active', ...extra }];

test('tudo normal: sem problemas', () => {
  const r = avaliar({ ...base, agora: U('2026-12-01T12:00:00Z'), workflows: wf(), runs: { 'a.yml': [run('2026-12-01T08:30:00Z')] } });
  assert.deepEqual(r.problemas, []);
});
test('atraso dentro da tolerância não alerta (esperada 06:00, agora 09:00, sem run ainda)', () => {
  const r = avaliar({ ...base, agora: U('2026-12-01T09:00:00Z'), workflows: wf(), runs: { 'a.yml': [run('2026-11-30T07:00:00Z')] } });
  assert.deepEqual(r.problemas, []);
});
test('execução em falta além da tolerância alerta', () => {
  const r = avaliar({ ...base, agora: U('2026-12-01T11:00:00Z'), workflows: wf(), runs: { 'a.yml': [run('2026-11-30T07:00:00Z')] } });
  assert.deepEqual(r.problemas.map((p) => p.chave), ['em-falta:a.yml']);
});
test('última execução falhada alerta; execuções de PR/branches e canceladas não contam', () => {
  const falha = run('2026-12-01T06:10:00Z', { conclusion: 'failure' });
  assert.deepEqual(avaliar({ ...base, agora: U('2026-12-01T07:00:00Z'), workflows: wf(), runs: { 'a.yml': [falha] } }).problemas.map((p) => p.chave), ['falhou:a.yml']);
  const ruido = [run('2026-12-01T06:20:00Z', { event: 'push', head_branch: 'fix/x', conclusion: 'failure' }), run('2026-12-01T06:10:00Z', { conclusion: 'cancelled' }), run('2026-12-01T06:00:00Z')];
  assert.deepEqual(avaliar({ ...base, agora: U('2026-12-01T07:00:00Z'), workflows: wf(), runs: { 'a.yml': ruido } }).problemas, []);
});
test('recuperação: falha antiga seguida de sucesso não alerta', () => {
  const rs = [run('2026-12-01T06:30:00Z'), run('2026-12-01T06:00:00Z', { conclusion: 'failure' })];
  assert.deepEqual(avaliar({ ...base, agora: U('2026-12-01T07:00:00Z'), workflows: wf(), runs: { 'a.yml': rs } }).problemas, []);
});
test('recuperação: falha agendada seguida de re-execução manual com sucesso na main não alerta', () => {
  const rs = [run('2026-12-01T06:30:00Z', { event: 'workflow_dispatch' }), run('2026-12-01T06:00:00Z', { conclusion: 'failure' })];
  assert.deepEqual(avaliar({ ...base, agora: U('2026-12-01T07:00:00Z'), workflows: wf(), runs: { 'a.yml': rs } }).problemas, []);
});
test('alerta_proprio não duplica falhas; workflow desativado alerta; site em baixo alerta', () => {
  const w = [{ ficheiro: 'b.yml', crons: [], estado: 'active' }, { ficheiro: 'a.yml', crons: [], estado: 'disabled_inactivity' }];
  const r = avaliar({ ...base, agora: U('2026-12-01T07:00:00Z'), workflows: w, runs: { 'b.yml': [run('2026-12-01T06:00:00Z', { conclusion: 'failure' })] }, sites: [{ url: 'https://x/', ok: false, detalhe: 'HTTP 522' }] });
  assert.deepEqual(r.problemas.map((p) => p.chave).sort(), ['desativado:a.yml', 'site:https://x/']);
});
test('crons redundantes: basta uma execução; sem nenhuma alerta', () => {
  const w = [{ ficheiro: 'c.yml', crons: ['0 13 * * *', '0 20 * * *'], estado: 'active' }];
  const ok = avaliar({ ...base, agora: U('2026-12-01T12:00:00Z'), workflows: w, runs: { 'c.yml': [run('2026-11-30T20:30:00Z')] } });
  assert.deepEqual(ok.problemas, []);
  const mau = avaliar({ ...base, agora: U('2026-12-01T12:00:00Z'), workflows: w, runs: { 'c.yml': [run('2026-11-29T20:30:00Z')] } });
  assert.deepEqual(mau.problemas.map((p) => p.chave), ['em-falta:c.yml']);
});
test('crons redundantes: nenhuma ronda hoje depois do 1.º cron + tolerância alerta (caso 01/12)', () => {
  const w = [{ ficheiro: 'c.yml', crons: ['30 13 * * *', '5 14 * * *', '5 21 * * *'], estado: 'active' }];
  const rs = [run('2026-11-30T19:58:00Z')];
  const iv = { tarefas: { 'c.yml': { crons_redundantes: true, tolerancia_h: 1.5 } } };
  assert.deepEqual(avaliar({ ...base, inventario: iv, agora: U('2026-12-01T15:12:00Z'), workflows: w, runs: { 'c.yml': rs } }).problemas.map((p) => p.chave), ['em-falta:c.yml']);
  assert.deepEqual(avaliar({ ...base, inventario: iv, agora: U('2026-12-01T13:50:00Z'), workflows: w, runs: { 'c.yml': rs } }).problemas, []);
});
test('workflow não inventariado não gera falhas', () => {
  const w = [{ ficheiro: 'z.yml', crons: [], estado: 'active' }];
  assert.deepEqual(avaliar({ ...base, agora: U('2026-12-01T12:00:00Z'), workflows: w, runs: { 'z.yml': [run('2026-12-01T06:00:00Z', { conclusion: 'failure' })] } }).problemas, []);
});
test('workflow criado depois da hora esperada não alerta', () => {
  const r = avaliar({ ...base, agora: U('2026-12-01T12:00:00Z'), workflows: wf(), runs: { 'a.yml': [run('2026-12-01T10:00:00Z', { event: 'workflow_dispatch' })] } });
  assert.deepEqual(r.problemas, []);
});
test('sem histórico não gera falso alarme', () => {
  assert.deepEqual(avaliar({ ...base, agora: U('2026-12-01T12:00:00Z'), workflows: wf(), runs: {} }).problemas, []);
});

test('inventário cobre todos os workflows com schedule e os seus crons são suportados', () => {
  const dir = new URL('../../../.github/workflows/', import.meta.url);
  const inventario = JSON.parse(readFileSync(new URL('../inventario.json', import.meta.url), 'utf8'));
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.yml'))) {
    const crons = extrairCrons(readFileSync(new URL(f, dir), 'utf8'));
    crons.forEach(lerCron);
    if (crons.length) assert.ok(inventario.tarefas[f], `${f} tem schedule mas não está em jobs/vigia/inventario.json`);
  }
  for (const f of Object.keys(inventario.tarefas)) assert.ok(readdirSync(dir).includes(f), `inventário refere ${f} inexistente`);
});
