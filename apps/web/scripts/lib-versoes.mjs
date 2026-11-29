// Registo único de versões (content/versoes.json) e verificação de coerência.
// Fonte de verdade para: versão e data do rodapé, "Versão/Histórico" de cada texto e a página /versao.
// O ficheiro content/versoes.lock.json guarda o hash do conteúdo na última versão registada;
// se o conteúdo mudar sem uma entrada nova (ou o contrário), a verificação falha.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

export const SITE = 'site';
export const TEXTOS_ESTATISTICAS = 'estatisticas-textos';
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const VERSAO = /^\d+\.\d+$/;
const LINHA_MANUAL = /^(\*Versão\s|\*\*Histórico:\*\*)/;

export const fmtData = (iso) => iso.split('-').reverse().join('/');
const cmp = (a, b) => { const [x1, y1] = a.split('.').map(Number); const [x2, y2] = b.split('.').map(Number); return x1 - x2 || y1 - y2; };
const norm = (s) => s.replaceAll('\r\n', '\n');
const sha = (s) => createHash('sha256').update(norm(s)).digest('hex');

export function caminhos(raiz = '.') {
  return { raiz, versoes: join(raiz, 'content/versoes.json'), lock: join(raiz, 'content/versoes.lock.json'), textos: join(raiz, 'content/textos-fase-a') };
}

export function carregar(raiz = '.') {
  const p = caminhos(raiz);
  return JSON.parse(readFileSync(p.versoes, 'utf8'));
}

export const ultima = (entradas) => entradas[entradas.length - 1];

function ficheiros(dir, filtro) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const n of readdirSync(dir).sort()) {
    const f = join(dir, n);
    if (statSync(f).isDirectory()) out.push(...ficheiros(f, filtro));
    else if (filtro(f)) out.push(f);
  }
  return out;
}

const hashDe = (raiz, lista) => sha(lista.map((f) => `# ${relative(raiz, f).replaceAll('\\', '/')}\n${norm(readFileSync(f, 'utf8'))}`).join('\n'));

// Conteúdo de um texto legal sem as linhas de versão escritas à mão (que já não devem existir).
export function conteudoTexto(raiz, chave) {
  return readFileSync(join(caminhos(raiz).textos, `${chave}.md`), 'utf8');
}

// Ficheiros que o público vê (páginas, layout, componentes, lógica de apresentação, listagem, marca, configuração).
export function ficheirosSite(raiz) {
  const w = (d, f = () => true) => ficheiros(join(raiz, d), (x) => /\.(astro|js|mjs|svg|json|css)$/.test(x) && f(x));
  return [
    ...w('src/pages'), ...w('src/layouts'), ...w('src/components'),
    ...w('src/lib', (x) => !x.endsWith('estatisticas-textos.js')),
    ...ficheiros(join(raiz, 'public'), (x) => x.endsWith('.js')), join(raiz, 'public/favicon.svg'), ...w('public/marca'), join(raiz, 'site.config.json'),
  ].filter((f) => existsSync(f));
}

export function hashes(raiz = '.') {
  const v = carregar(raiz);
  const h = { [SITE]: hashDe(raiz, ficheirosSite(raiz)) };
  const est = join(raiz, 'src/lib/estatisticas-textos.js');
  if (existsSync(est)) h[TEXTOS_ESTATISTICAS] = hashDe(raiz, [est]);
  for (const chave of Object.keys(v.textos)) {
    const f = join(caminhos(raiz).textos, `${chave}.md`);
    if (existsSync(f)) h[chave] = sha(readFileSync(f, 'utf8'));
  }
  return h;
}

export function entradasDe(v, alvo) {
  if (alvo === SITE) return v.site;
  if (alvo === TEXTOS_ESTATISTICAS) return v.textos[TEXTOS_ESTATISTICAS] ?? [];
  return v.textos[alvo] ?? [];
}

function validarEntradas(alvo, entradas, erros) {
  if (!entradas?.length) { erros.push(`${alvo}: sem entradas em versoes.json`); return; }
  let ant = null;
  for (const e of entradas) {
    if (!VERSAO.test(e.versao ?? '')) erros.push(`${alvo}: versão inválida "${e.versao}" (use N.N)`);
    if (!ISO.test(e.data ?? '') || Number.isNaN(Date.parse(e.data))) erros.push(`${alvo} ${e.versao}: data inválida "${e.data}" (use AAAA-MM-DD)`);
    if (!e.resumo || e.resumo.trim().length < 8) erros.push(`${alvo} ${e.versao}: falta o resumo em linguagem simples`);
    if (e.tipo && !['alteração', 'correção'].includes(e.tipo)) erros.push(`${alvo} ${e.versao}: tipo "${e.tipo}" desconhecido`);
    if (ant) {
      if (VERSAO.test(e.versao) && cmp(e.versao, ant.versao) <= 0) erros.push(`${alvo}: versões fora de ordem (${ant.versao} antes de ${e.versao})`);
      if (e.data < ant.data) erros.push(`${alvo} ${e.versao}: data anterior à da versão ${ant.versao}`);
    }
    ant = e;
  }
}

// Devolve a lista de erros (vazia = coerente).
export function verificar(raiz = '.') {
  const erros = [];
  const p = caminhos(raiz);
  const v = carregar(raiz);
  validarEntradas(SITE, v.site, erros);
  for (const [k, e] of Object.entries(v.textos)) validarEntradas(k, e, erros);

  const fontes = readdirSync(p.textos).filter((f) => f.endsWith('.md') && f !== 'README.md').map((f) => f.replace(/\.md$/, ''));
  for (const c of fontes) {
    if (!v.textos[c]) erros.push(`${c}.md: texto sem entradas em versoes.json (textos.${c})`);
    if (norm(conteudoTexto(raiz, c)).split('\n').some((l) => LINHA_MANUAL.test(l.trim()))) erros.push(`${c}.md: tem linha "Versão/Histórico" escrita à mão; apague-a (é gerada a partir de versoes.json)`);
  }
  for (const c of Object.keys(v.textos)) if (c !== TEXTOS_ESTATISTICAS && !fontes.includes(c)) erros.push(`versoes.json: textos.${c} não tem ficheiro content/textos-fase-a/${c}.md`);

  if (!existsSync(p.lock)) { erros.push('content/versoes.lock.json em falta (node scripts/verificar-versoes.mjs --inicializar)'); return erros; }
  const lock = JSON.parse(readFileSync(p.lock, 'utf8'));
  const agora = hashes(raiz);
  for (const [alvo, hash] of Object.entries(agora)) {
    const ent = entradasDe(v, alvo);
    const fim = ent.length ? ultima(ent).versao : null;
    const l = lock[alvo];
    if (!l) { erros.push(`${alvo}: sem registo no lock (--inicializar ou --atualizar)`); continue; }
    const mudou = l.hash !== hash;
    if (mudou && fim === l.versao) erros.push(`${alvo}: o conteúdo mudou desde a versão ${l.versao} mas não há entrada nova em versoes.json. Acrescente uma entrada (versão, data, resumo) e corra: node scripts/verificar-versoes.mjs --atualizar`);
    else if (mudou) erros.push(`${alvo}: há entrada ${fim} mas o lock ainda está na ${l.versao}. Corra: node scripts/verificar-versoes.mjs --atualizar`);
    else if (fim !== l.versao) erros.push(`${alvo}: entrada ${fim} sem qualquer alteração de conteúdo desde a ${l.versao}; remova a entrada ou altere o conteúdo`);
  }
  return erros;
}

// Regista o hash atual para cada alvo cuja última entrada é nova. Recusa se o conteúdo mudou sem entrada nova.
export function atualizar(raiz = '.', { inicializar = false } = {}) {
  const p = caminhos(raiz);
  const v = carregar(raiz);
  const agora = hashes(raiz);
  const lock = existsSync(p.lock) ? JSON.parse(readFileSync(p.lock, 'utf8')) : {};
  const erros = [];
  for (const [alvo, hash] of Object.entries(agora)) {
    const fim = ultima(entradasDe(v, alvo) ?? [])?.versao;
    if (!fim) { erros.push(`${alvo}: sem entradas`); continue; }
    const l = lock[alvo];
    if (inicializar || !l) { lock[alvo] = { versao: fim, hash }; continue; }
    if (l.hash === hash) continue;
    if (fim === l.versao) erros.push(`${alvo}: conteúdo mudou mas falta entrada nova em versoes.json; nada atualizado para este alvo`);
    else lock[alvo] = { versao: fim, hash };
  }
  writeFileSync(p.lock, JSON.stringify(lock, null, 2) + '\n');
  return erros;
}
