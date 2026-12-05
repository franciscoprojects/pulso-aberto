// Spike 0.1: confirmar que o ficheiro IniciativasXVII_json pode ser obtido a partir de um runner do GitHub.
// Só descarrega e mede. Não escreve em bases de dados. Uma execução = poucos pedidos.
import { createHash } from 'node:crypto';
import { appendFileSync, writeFileSync } from 'node:fs';

const UA = 'PulsoAberto-ingest/0.1 (+https://github.com/franciscoprojects/pulso-aberto)';
const START = 'https://www.parlamento.pt/Cidadania/Paginas/DAIniciativas.aspx';
const out = { quando: new Date().toISOString(), passos: [] };
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#38;/g, '&');

function log(passo, extra = {}) {
  out.passos.push({ passo, ...extra });
  console.log(passo, JSON.stringify(extra));
}

async function get(url, label) {
  const t0 = Date.now();
  const res = await fetch(url, { headers: { 'user-agent': UA, accept: '*/*' }, redirect: 'follow' });
  log(label, { url: url.slice(0, 80) + (url.length > 80 ? '…' : ''), status: res.status, ms: Date.now() - t0, tipo: res.headers.get('content-type') });
  return res;
}

function finish(ok, erro) {
  out.ok = ok;
  if (erro) out.erro = erro;
  writeFileSync('spike-result.json', JSON.stringify(out, null, 2));
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, '```json\n' + JSON.stringify(out, null, 2) + '\n```\n');
  }
  process.exit(ok ? 0 : 1);
}

try {
  const r1 = await get(START, 'pagina-inicial');
  if (!r1.ok) finish(false, `pagina inicial HTTP ${r1.status}`);
  const h1 = await r1.text();
  const m1 = h1.match(/<a[^>]+href="([^"]+)"[^>]*>\s*(?:<[^>]+>\s*)*XVII\s+Legislatura/i);
  if (!m1) finish(false, 'ligacao "XVII Legislatura" nao encontrada');
  const url2 = new URL(decode(m1[1]), START).toString();

  const r2 = await get(url2, 'pagina-legislatura');
  if (!r2.ok) finish(false, `pagina legislatura HTTP ${r2.status}`);
  const h2 = await r2.text();
  const hrefs = [...h2.matchAll(/href="([^"]*fich=IniciativasXVII_json[^"]*)"/gi)].map((m) => decode(m[1]));
  if (!hrefs.length) finish(false, 'href IniciativasXVII_json nao encontrado');
  const url3 = new URL(hrefs[0], url2).toString();

  const t0 = Date.now();
  const r3 = await fetch(url3, { headers: { 'user-agent': UA } });
  log('download', { status: r3.status, encoding: r3.headers.get('content-encoding'), tipo: r3.headers.get('content-type'), etag: r3.headers.get('etag'), lastModified: r3.headers.get('last-modified') });
  if (!r3.ok) finish(false, `download HTTP ${r3.status}`);
  const buf = Buffer.from(await r3.arrayBuffer());
  const ms = Date.now() - t0;
  const sha256 = createHash('sha256').update(buf).digest('hex');
  const data = JSON.parse(buf.toString('utf8'));
  let maxData = '';
  let fases = 0;
  let votacoes = 0;
  for (const ini of data) {
    for (const e of ini.IniEventos ?? []) {
      fases++;
      if (e.DataFase && e.DataFase > maxData) maxData = e.DataFase;
      votacoes += (e.Votacao ?? []).length;
    }
  }
  out.resultado = { bytes: buf.length, ms, sha256, iniciativas: data.length, fases, votacoes, max_data_fase: maxData };
  log('processado', out.resultado);
  finish(true);
} catch (e) {
  finish(false, String(e && e.stack ? e.stack.split('\n')[0] : e));
}
