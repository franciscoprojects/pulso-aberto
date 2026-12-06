// Acompanhamento diário da AR (só leitura, sem publicar nada).
// Compara o que a AR publica agora com o que o site já mostra; escreve um resumo; se houver mudanças, pede novo deploy.
// Uso: node monitor.mjs [--seco]. Env: SITE_URL, GH_TOKEN (só para pedir o deploy), GITHUB_REPOSITORY, GITHUB_STEP_SUMMARY.
import { appendFileSync, writeFileSync } from 'node:fs';
import { LEGISLATURA_MVP } from '@pulso/shared';
import { carregarIniciativas } from './src/carregar.js';
import { normalizarIniciativa, PARTIDOS_CONHECIDOS } from './src/normalize.js';
import { paraSite, paraIndice } from './src/export.js';
import { compararIndices, avisosFrescura, digestMarkdown, haMudancas } from './src/diff-diario.js';

const SITE = process.env.SITE_URL ?? 'https://pulsoaberto.pt';
const REPO = process.env.GITHUB_REPOSITORY ?? 'franciscoprojects/pulso-aberto';
const seco = process.argv.includes('--seco');

async function json(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(30000), headers: { 'user-agent': 'pulso-monitor-ar' } });
  if (!r.ok) throw new Error(`${url} HTTP ${r.status}`);
  return r.json();
}

const todos = await carregarIniciativas(LEGISLATURA_MVP);
if (!todos.length) throw new Error('Ficheiro da AR sem iniciativas');
const gps = new Set(PARTIDOS_CONHECIDOS);
for (const i of todos) for (const g of i.IniAutorGruposParlamentares ?? []) if (g.GP) gps.add(g.GP);
const ctx = { partidos: gps, representados: [...gps], publicarTipo: () => 1 };
const atual = todos.map((raw) => paraIndice(paraSite(raw, normalizarIniciativa(raw, ctx))));
const maxDataFase = atual.map((x) => x.u).filter(Boolean).sort().pop() ?? null;

const [anterior, meta] = await Promise.all([json(`${SITE}/indice.json`), json(`${SITE}/meta.json`).catch(() => null)]);
const r = compararIndices(anterior, atual);
const agora = new Date().toISOString();
const avisos = avisosFrescura({ maxDataFase, hoje: agora.slice(0, 10), descarregadoEmSite: meta?.descarregado_em ?? null, agora });
if (r.desaparecidas.length) avisos.push(`${r.desaparecidas.length} iniciativa(s) já não constam nos dados da AR (possível alteração do ficheiro).`);
const md = digestMarkdown({ data: agora.slice(0, 10), r, avisos, total: atual.length });
console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
writeFileSync(process.env.DIGEST_SAIDA ?? '/tmp/ar-digest.md', md);
for (const a of avisos) console.log(`::warning title=AR::${a}`);

if (haMudancas(r) && !seco) {
  const res = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/site.yml/dispatches`, {
    method: 'POST', signal: AbortSignal.timeout(20000),
    headers: { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'pulso-monitor-ar', 'content-type': 'application/json' },
    body: JSON.stringify({ ref: 'main' }),
  });
  if (res.status !== 204) throw new Error(`Pedido de novo deploy falhou: HTTP ${res.status}`);
  console.log('Novo deploy do site pedido.');
}
