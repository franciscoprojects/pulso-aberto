// Falha o build se elementos essenciais desaparecerem das páginas geradas.
import { readFileSync } from 'node:fs';
import { MAPA } from '../src/lib/textos.js';
const cfg = JSON.parse(readFileSync('site.config.json', 'utf8'));
const reg = JSON.parse(readFileSync('content/versoes.json', 'utf8'));
const fmt = (iso) => iso.split('-').reverse().join('/');
const falhas = [];
const ler = (f) => readFileSync(`dist/${f}`, 'utf8');
const exige = (ficheiro, texto, porque) => { if (!ler(ficheiro).includes(texto)) falhas.push(`${ficheiro}: falta ${porque}`); };
const inst = cfg.INSTAGRAM_URL;
if (!inst) falhas.push('site.config.json: INSTAGRAM_URL em falta');
for (const f of ['index.html', 'sobre/index.html', 'privacidade/index.html', 'partidos-em-numeros/index.html']) {
  exige(f, `href="${inst}"`, 'ligação para o Instagram');
  exige(f, 'rel="noopener noreferrer me"', 'rel seguro na ligação externa');
  exige(f, '/marca/logo-claro.svg', 'logotipo');
  exige(f, 'href="/partidos-em-numeros/"', 'ligação para Os partidos em números');
}
if (ler('sobre/index.html').split(`href="${inst}"`).length - 1 < 2) falhas.push('sobre/index.html: falta a ligação do Instagram no corpo (além do rodapé)');
// Versões: rodapé e texto de cada página coerentes com content/versoes.json
const sv = reg.site.at(-1);
for (const f of ['index.html', 'sobre/index.html', 'versao/index.html']) exige(f, `Versão ${sv.versao} · ${fmt(sv.data)}`, 'versão do site no rodapé');
for (const [chave, slug] of Object.entries(MAPA)) { const u = reg.textos[chave].at(-1); exige(`${slug}/index.html`, `<strong>Versão ${u.versao}</strong> · atualizada em ${fmt(u.data)}`, `versão do texto ${chave}`); }
for (const f of ['index.html', 'sobre/index.html', 'privacidade/index.html', 'partidos-em-numeros/index.html']) { if (!/consultados em \d{2}\/\d{2}\/\d{4} às \d{2}:\d{2} \(hora de Lisboa\)/.test(ler(f))) falhas.push(`${f}: falta a hora da consulta (dd/mm/aaaa às HH:MM, hora de Lisboa) no rodapé`); }
if (/Versão [0-9.]+ · \d{4}-\d{2}-\d{2}/.test(ler('fontes-e-reutilizacao-de-dados/index.html'))) falhas.push('fontes: data em formato ISO na página');
for (const f of ['index.html', 'sobre/index.html', 'partidos-em-numeros/index.html']) {
  exige(f, 'property="og:image"', 'og:image (pré-visualização de partilha)');
  exige(f, 'name="twitter:card"', 'twitter:card');
  exige(f, 'rel="canonical"', 'canonical');
}
exige('sitemap.xml', '<lastmod>', 'lastmod no sitemap');
if (falhas.length) { console.error('check-dist FALHOU:\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log('check-dist ok');
