import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, cpSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { verificar, atualizar } from '../scripts/lib-versoes.mjs';

// Cópia mínima do que a verificação lê, para testar sem tocar no repositório.
function copia() {
  const d = mkdtempSync(join(tmpdir(), 'versoes-'));
  for (const p of ['content', 'src/pages', 'src/layouts', 'src/components', 'src/lib', 'public/marca', 'site.config.json', 'public/lista.js', 'public/home.js', 'public/pesquisa.js', 'public/favicon.svg']) {
    try { mkdirSync(join(d, p, '..'), { recursive: true }); cpSync(p, join(d, p), { recursive: true }); } catch { /* ausente */ }
  }
  return d;
}

test('o repositório tem versões coerentes (rodapé, textos, lock)', () => {
  assert.deepEqual(verificar('.'), []);
});

test('alterar um texto legal sem entrada nova falha', () => {
  const d = copia();
  const f = join(d, 'content/textos-fase-a/o-que-somos.md');
  writeFileSync(f, readFileSync(f, 'utf8') + '\nFrase nova.\n');
  const e = verificar(d);
  assert.ok(e.some((x) => x.startsWith('o-que-somos:') && /entrada nova/.test(x)), e.join('\n'));
  assert.ok(atualizar(d).some((x) => x.startsWith('o-que-somos:')), 'atualizar deve recusar sem entrada nova');
});

test('entrada nova + atualizar torna a verificação coerente; entrada sem alteração falha', () => {
  const d = copia();
  const f = join(d, 'content/textos-fase-a/o-que-somos.md');
  writeFileSync(f, readFileSync(f, 'utf8') + '\nFrase nova.\n');
  const vf = join(d, 'content/versoes.json');
  const v = JSON.parse(readFileSync(vf, 'utf8'));
  v.textos['o-que-somos'].push({ versao: '0.2', data: '2026-12-01', resumo: 'Frase nova no fim do texto.' });
  writeFileSync(vf, JSON.stringify(v));
  assert.ok(verificar(d).some((x) => /lock ainda está/.test(x)));
  assert.deepEqual(atualizar(d), []);
  assert.deepEqual(verificar(d), []);
  v.site.push({ versao: '99.0', data: '2026-12-01', resumo: 'Entrada sem qualquer alteração.' });
  writeFileSync(vf, JSON.stringify(v));
  assert.ok(verificar(d).some((x) => /sem qualquer alteração/.test(x) || /lock ainda está/.test(x)));
});

test('versões e datas inválidas, ou linha de versão escrita à mão, falham', () => {
  const d = copia();
  const vf = join(d, 'content/versoes.json');
  const v = JSON.parse(readFileSync(vf, 'utf8'));
  v.site.push({ versao: '0.3', data: '29/11/2026', resumo: 'x' });
  writeFileSync(vf, JSON.stringify(v));
  const f = join(d, 'content/textos-fase-a/enquadramento-legal.md');
  writeFileSync(f, readFileSync(f, 'utf8') + '\n*Versão 0.1 · 29/11/2026*\n');
  const e = verificar(d).join('\n');
  assert.match(e, /versões fora de ordem/);
  assert.match(e, /data inválida/);
  assert.match(e, /escrita à mão/);
});
