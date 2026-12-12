// Verificação simples de segredos no repositório (padrões conhecidos). Falha se encontrar algum.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const padroes = [
  [/cfat_[A-Za-z0-9]{20,}/, 'token Cloudflare (cfat_)'],
  [/cfut_[A-Za-z0-9]{20,}/, 'token Cloudflare (cfut_)'],
  [/EAA[A-Za-z0-9]{50,}/, 'token Meta (EAA…)'],
  [/gh[pousr]_[A-Za-z0-9]{30,}/, 'token GitHub'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'chave privada'],
];
const ficheiros = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean)
  .filter((f) => !/\.(jpg|jpeg|png|gif|webp|ico|otf|ttf|woff2?|lock)$|package-lock\.json$|check-secrets\.mjs$/.test(f));
// Dados pessoais / contas internas: o repositório é PÚBLICO. Nunca nomes de pessoas do projeto, e-mails de contas internas,
// caminhos locais, nem dados de terceiros. Lotes de contactos só com endereços institucionais genéricos (sem nomes de pessoas).
const pessoais = [
  [/\bFrancisco\b(?! Manuel dos Santos)/, 'primeiro nome do responsável ("o responsável do projeto")'],
  [/franciscoprojects|francisco[._-]projetos|francisco[._-]alves|xicoalves/i, 'identidade pessoal / conta'],
  [/[\w.+-]+@proton\.me/i, 'e-mail de conta interna (proton.me)'],
  [/[\w.+-]+@(gmail|hotmail|outlook|live|yahoo)\./i, 'e-mail pessoal'],
  [/C:\\Users|OneDrive|\/home\/user\//, 'caminho local'],
  [/Requested by/, 'linha "Requested by"'],
];
const excecaoPessoais = /^jobs\/ingest\/(data|test)\/|^apps\/web\/test\/|\.test\.m?js$/; // nomes de deputados em dados oficiais e testes
let falhas = 0;
for (const f of ficheiros) {
  let txt; try { txt = readFileSync(f, 'utf8'); } catch { continue; }
  for (const [re, nome] of padroes) if (re.test(txt)) { console.error(`SEGREDO? ${nome} em ${f}`); falhas++; }
  if (!excecaoPessoais.test(f)) for (const [re, nome] of pessoais) if (re.test(txt)) { console.error(`DADO PESSOAL? ${nome} em ${f}`); falhas++; }
}
if (falhas) process.exit(1);
console.log(`ok: ${ficheiros.length} ficheiros verificados`);
