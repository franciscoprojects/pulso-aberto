// Vigia do Instagram: (1) a API responde com o token atual; (2) os pacotes agendados que já deviam ter saído hoje saíram.
// Só leitura. Sai com código 1 (e mensagem) se algo estiver errado; o workflow abre uma issue.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dataLisboa, agendadoJaPublicado } from './src/selecao.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const { IG_TOKEN: t, IG_USER: u } = process.env;
const hoje = dataLisboa(new Date());
const horaLisboa = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', hour12: false }).format(new Date()));
const problemas = [];
if (!t || !u) { console.error('Sem IG_TOKEN/IG_USER'); process.exit(1); }

const r = await fetch(`https://graph.facebook.com/v21.0/${u}/media?fields=timestamp,caption&limit=50&access_token=${encodeURIComponent(t)}`);
const corpo = (await r.text()).replace(t, '***');
let posts = [];
if (!r.ok) problemas.push(`API do Instagram indisponível (HTTP ${r.status}): ${corpo.slice(0, 300)}`);
else posts = JSON.parse(corpo).data ?? [];

// Agendados com data devida: 2 h depois da sua hora (19h por omissão; campo 'hora') já deviam ter saído.
const f = path.join(AQUI, 'agendados.json');
const agendados = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : [];
if (r.ok) for (const a of agendados) {
  if (horaLisboa < Number(a.hora ?? 19) + 2) continue; // 2 h depois da hora prevista já devia ter saído
  if (!a.verificado || (a.nao_antes_de && hoje < a.nao_antes_de) || a.nao_antes_de !== hoje) continue;
  const primeira = readFileSync(path.join(AQUI, '..', '..', a.pacote, 'legenda.txt'), 'utf8').split('\n')[0].trim();
  if (!agendadoJaPublicado(a, posts, primeira)) problemas.push(`Pacote agendado para hoje não foi publicado: ${a.pacote}`);
}
if (problemas.length) { for (const p of problemas) console.error('PROBLEMA:', p); process.exit(1); }
console.log(`Vigia OK (${hoje}, ${horaLisboa}h): API responde; agendados em dia.`);
