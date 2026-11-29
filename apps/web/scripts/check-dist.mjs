// Falha o build se elementos essenciais desaparecerem das páginas geradas.
import { readFileSync } from 'node:fs';
const cfg = JSON.parse(readFileSync('site.config.json', 'utf8'));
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
if (falhas.length) { console.error('check-dist FALHOU:\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log('check-dist ok');
