import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const dec = (n, ap) => ({ oculto: undefined, dados: { global: { n, aprovada: ap, rejeitada: 0, retirada: 0, em_curso: n - ap, outros: 0 }, autores: [{ autor: 'PS', n, aprovada: ap, rejeitada: 0, retirada: 0, em_curso: n - ap }] }, n: { iniciativas: n } });
function montar(somaMeses) {
  const d = mkdtempSync(join(tmpdir(), 'est-')); mkdirSync(join(d, 'mensal'));
  writeFileSync(join(d, 'decisao.json'), JSON.stringify(dec(10, 4)));
  writeFileSync(join(d, 'mensal', '2026-01.json'), JSON.stringify({ blocos: { decisao: dec(6, 3) } }));
  writeFileSync(join(d, 'mensal', '2026-02.json'), JSON.stringify({ blocos: { decisao: dec(somaMeses - 6, 1) } }));
  return d;
}
const correr = (d) => spawnSync('node', [new URL('../verificar-estatisticas.mjs', import.meta.url).pathname, d], { encoding: 'utf8' });

test('verificar-estatisticas: passa quando os meses somam a legislatura', () => {
  assert.equal(correr(montar(10)).status, 0);
});
test('verificar-estatisticas: falha quando os meses não somam a legislatura', () => {
  const r = correr(montar(9));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /soma dos meses/);
});
test('verificar-estatisticas: falha se houver campos de pessoas', () => {
  const d = montar(10); writeFileSync(join(d, 'autoria.json'), JSON.stringify({ dados: { oradores: [{ nome: 'x' }] }, n: {} }));
  const r = correr(d); assert.equal(r.status, 1); assert.match(r.stderr, /campos de pessoas/);
});
