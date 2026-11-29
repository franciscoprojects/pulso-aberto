// Copia os textos legais para src/textos, remove "Nota interna", substitui variáveis e valida.
// Em produção (publico=true) falha se restar uma variável por preencher.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync, cpSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { carregar, ultima, fmtData } from './lib-versoes.mjs';
import { consulta } from '../src/lib/etiquetas.js';

const ORIGEM = process.env.TEXTOS_DIR ?? 'content/textos-fase-a';
const DESTINO = 'src/textos';
const cfg = JSON.parse(readFileSync('site.config.json', 'utf8'));
const registo = carregar('.'); // content/versoes.json: fonte única de versões e datas de versão
const siteAtual = ultima(registo.site);
const meta = JSON.parse(readFileSync('src/data/meta.json', 'utf8'));
const vars = {
  EMAIL_CONTACTO: cfg.EMAIL_CONTACTO || '[email de contacto por definir]',
  EMAIL_PRIVACIDADE: cfg.EMAIL_PRIVACIDADE || '[email de privacidade por definir]',
  VERSAO: siteAtual.versao, DATA_VERSAO: siteAtual.data, DATA_CONSULTA_AR: consulta(meta).texto,
};
const LIGACOES = { 'Fontes e reutilização de dados': '/fontes-e-reutilizacao-de-dados/', 'Metodologia dos dados': '/metodologia/', 'Enquadramento legal': '/enquadramento-legal/', 'Política de privacidade': '/privacidade/', 'Neutralidade e financiamento': '/neutralidade-e-financiamento/', 'O que vai mudar': '/o-que-vai-mudar/' };
const esc = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fichaVersao = (ent) => `<div class="ficha-versao"><p><strong>Versão ${ent.at(-1).versao}</strong> · atualizada em ${fmtData(ent.at(-1).data)}. <a href="/versao/">Ver todas as alterações</a></p><ul>${[...ent].reverse().map((e) => `<li><strong>${e.versao}</strong> · ${fmtData(e.data)} · ${esc(e.resumo)}</li>`).join('')}</ul></div>`;
mkdirSync(DESTINO, { recursive: true });
const falhas = [];
const pendentes = []; // textos de origem que ainda têm nota interna (pendência jurídica)
for (const f of readdirSync(ORIGEM).filter((x) => x.endsWith('.md') && x !== 'README.md')) {
  let t = readFileSync(join(ORIGEM, f), 'utf8');
  if (/Nota interna/i.test(t)) pendentes.push(f);
  t = t.split('\n').filter((l) => !/^[-*\s]*[\[*]*Nota interna/i.test(l.trim())).join('\n');
  t = t.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in vars ? vars[k] : (falhas.push(`${f}: variável desconhecida ${k}`), m)));
  t = t.replaceAll('pulsoaberto@proton.me', vars.EMAIL_CONTACTO); // endereço antigo escrito à mão nos textos de origem
  t = t.replace(/«([^»]+)»/g, (m, n) => (LIGACOES[n] ? `[${n}](${LIGACOES[n]})` : m));
  if (/Nota interna/i.test(t)) falhas.push(`${f}: nota interna por remover`);
  const ent = registo.textos[f.replace(/\.md$/, '')];
  if (!ent?.length) falhas.push(`${f}: sem entradas em content/versoes.json`);
  else t = t.trimEnd() + '\n\n' + fichaVersao(ent);
  writeFileSync(join(DESTINO, f), t);
}
if (cfg.publico) {
  if (pendentes.length) falhas.push(`publico=true mas há notas internas por resolver em: ${pendentes.join(', ')}`);
  if (!cfg.EMAIL_CONTACTO) falhas.push('publico=true mas EMAIL_CONTACTO vazio');
  if (!cfg.EMAIL_PRIVACIDADE) falhas.push('publico=true mas EMAIL_PRIVACIDADE vazio');
}
if (falhas.length) { console.error(falhas.join('\n')); process.exit(1); }
mkdirSync('public', { recursive: true });
writeFileSync('public/robots.txt', cfg.publico ? `User-agent: *\nAllow: /\nSitemap: ${process.env.SITE_URL ?? 'https://pulsoaberto.pt'}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n');
copyFileSync('src/data/indice.json', 'public/indice.json');
if (existsSync('src/data/estatisticas')) {
  mkdirSync('public/dados/estatisticas', { recursive: true });
  cpSync('src/data/estatisticas', 'public/dados/estatisticas', { recursive: true, filter: (o) => !/(^|[\\/])_[^\\/]*$/.test(o) });
}
writeFileSync('src/data/versao.json', JSON.stringify({ ...vars, publico: !!cfg.publico }));
console.log('textos preparados:', readdirSync(DESTINO).length, 'publico=', !!cfg.publico);
