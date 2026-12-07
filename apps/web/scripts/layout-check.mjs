// Verifica o alinhamento do conteúdo por medição (não "a olho"): para cada página, largura
// (telemóvel, tablet, computador) e tema, todos os blocos do <main> têm de ficar dentro da coluna
// de conteúdo do cabeçalho e o documento não pode ter scroll horizontal. Tiras com scroll
// horizontal (números, chips) podem sair da coluna, mas o primeiro item tem de começar
// exatamente na margem do conteúdo. Uso: `node scripts/layout-check.mjs` depois de `npm run build`.
// Requer o pacote `playwright` com o Chromium instalado (não faz parte das dependências do site).
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, readdirSync, createReadStream } from 'node:fs';
import { join, extname } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DIST = process.argv[2] ?? 'dist';
const TOL = 1; // px
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.xml': 'application/xml' };

const primeiro = (dir) => (existsSync(join(DIST, dir)) ? readdirSync(join(DIST, dir)).filter((n) => statSync(join(DIST, dir, n)).isDirectory()).sort()[0] : null);
const PAGINAS = ['/', '/novidades/', '/partidos-em-numeros/', '/como-funciona-o-parlamento/', '/metodologia/', '/sobre/'];
for (const [dir, base] of [['partidos', '/partidos/'], ['p', '/p/']]) { const n = primeiro(dir); if (n) PAGINAS.push(`${base}${n}/`); }
const LARGURAS = [360, 390, 640, 768, 900, 1024, 1280, 1920];
const TEMAS = ['light', 'dark'];

const srv = createServer((q, r) => {
  let f = join(DIST, decodeURIComponent(q.url.split('?')[0]));
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!existsSync(f)) { r.writeHead(404); return r.end('nf'); }
  r.writeHead(200, { 'content-type': TIPOS[extname(f)] ?? 'application/octet-stream' });
  createReadStream(f).pipe(r);
});
await new Promise((ok) => srv.listen(0, ok));
const porta = srv.address().port;

// Corre no browser: devolve a lista de falhas da página atual.
function medir(tol) {
  const falhas = [];
  const cs = (e) => getComputedStyle(e);
  const topo = document.querySelector('header.site .wrap');
  const pr = topo.getBoundingClientRect(), pc = cs(topo);
  const esq = pr.left + parseFloat(pc.paddingLeft), dir = pr.right - parseFloat(pc.paddingRight);
  const nome = (e) => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : ''}`;
  const rolante = (e) => { const o = cs(e).overflowX; return o === 'auto' || o === 'scroll'; };
  const dentroDeRolante = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (rolante(p)) return true; return false; };
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth + tol) { const largos = [...document.querySelectorAll('body *')].filter((x) => x.getBoundingClientRect().right > document.documentElement.clientWidth + tol).map((x) => `${x.tagName.toLowerCase()}.${x.className} (${Math.round(x.getBoundingClientRect().right)})`).slice(0, 4); falhas.push(`scroll horizontal na página (${document.documentElement.scrollWidth} > ${document.documentElement.clientWidth}); culpados: ${largos.join(', ') || 'nenhum visível'}`); }
  // Cabeçalho e rodapé: o conteúdo alinha pela mesma coluna.
  for (const sel of ['footer.site .wrap']) {
    const e = document.querySelector(sel); if (!e) continue;
    const r = e.getBoundingClientRect(), c = cs(e);
    if (Math.abs(r.left + parseFloat(c.paddingLeft) - esq) > tol) falhas.push(`${sel}: margem esquerda ${Math.round(r.left + parseFloat(c.paddingLeft))} ≠ ${Math.round(esq)}`);
  }
  const main = document.querySelector('main'); if (!main) return [...falhas, 'sem <main>'];
  for (const e of main.querySelectorAll('*')) {
    if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') continue;
    const c = cs(e);
    if (c.display === 'none' || c.visibility === 'hidden' || c.position === 'fixed' || c.position === 'absolute') continue;
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue; // texto só para leitores de ecrã, etc.
    if (e.closest('[hidden], details:not([open]) > :not(summary), [data-sangra]')) continue; // data-sangra: área de toque maior que o desenho
    if (e.classList.contains('wrap')) continue; // é a própria coluna
    if (rolante(e)) {
      // tira com scroll horizontal: o primeiro item começa na margem (scrollLeft = 0) e a tira não pode ser menor que a coluna
      e.scrollLeft = 0;
      const f = [...e.children].find((x) => x.getBoundingClientRect().width > 0);
      if (f) { const fl = f.getBoundingClientRect().left; if (Math.abs(fl - esq) > tol) falhas.push(`${nome(e)}: primeiro item em ${Math.round(fl)}, deveria estar em ${Math.round(esq)}`); }
      continue;
    }
    if (dentroDeRolante(e)) continue;
    // Largura de bloco/inline fora da coluna (margem negativa ou transbordo)
    if (r.left < esq - tol) falhas.push(`${nome(e)}: borda esquerda ${Math.round(r.left)} < ${Math.round(esq)}`);
    if (r.right > dir + tol) falhas.push(`${nome(e)}: borda direita ${Math.round(r.right)} > ${Math.round(dir)}`);
  }
  return falhas;
}

const b = await chromium.launch();
let total = 0;
for (const tema of TEMAS) for (const w of LARGURAS) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, colorScheme: tema });
  const pg = await ctx.newPage();
  for (const url of PAGINAS) {
    const resp = await pg.goto(`http://localhost:${porta}${url}`);
    if (!resp?.ok()) { console.error(`FALHA ${url}: HTTP ${resp?.status()}`); total++; continue; }
    await pg.waitForTimeout(400);
    const falhas = [...new Set(await pg.evaluate(medir, TOL))];
    for (const f of falhas) { console.error(`FALHA ${tema} ${w}px ${url}: ${f}`); total++; }
  }
  await ctx.close();
}
await b.close(); srv.close();
if (total) { console.error(`\n${total} falha(s) de alinhamento.`); process.exit(1); }
console.log(`alinhamento ok: ${PAGINAS.length} páginas × ${LARGURAS.length} larguras × ${TEMAS.length} temas`);
