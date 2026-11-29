// Copia os textos legais para src/textos, remove "Nota interna", substitui variáveis e valida.
// Em produção (publico=true) falha se restar uma variável por preencher.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ORIGEM = process.env.TEXTOS_DIR ?? 'content/textos-fase-a';
const DESTINO = 'src/textos';
const cfg = JSON.parse(readFileSync('site.config.json', 'utf8'));
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const [maj, min] = pkg.version.split('.');
const hoje = new Date().toISOString().slice(0, 10);
const meta = JSON.parse(readFileSync('src/data/meta.json', 'utf8'));
const vars = {
  EMAIL_CONTACTO: cfg.EMAIL_CONTACTO || '[email de contacto por definir]',
  EMAIL_PRIVACIDADE: cfg.EMAIL_PRIVACIDADE || '[email de privacidade por definir]',
  VERSAO: `v${maj}.${min}`, DATA_VERSAO: hoje, DATA_CONSULTA_AR: meta.consultado_em,
};
const LIGACOES = { 'Fontes e reutilização de dados': '/fontes-e-reutilizacao-de-dados/', 'Metodologia dos dados': '/metodologia/', 'Enquadramento legal': '/enquadramento-legal/', 'Política de privacidade': '/privacidade/', 'Neutralidade e financiamento': '/neutralidade-e-financiamento/', 'O que vai mudar': '/o-que-vai-mudar/' };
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
  for (const f of readdirSync('src/data/estatisticas').filter((x) => !x.startsWith('_'))) copyFileSync(join('src/data/estatisticas', f), join('public/dados/estatisticas', f));
}
writeFileSync('src/data/versao.json', JSON.stringify({ ...vars, publico: !!cfg.publico }));
console.log('textos preparados:', readdirSync(DESTINO).length, 'publico=', !!cfg.publico);
