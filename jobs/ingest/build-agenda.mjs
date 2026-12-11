// Gera apps/web/src/data/agenda.json: agenda do Plenário (Agenda Parlamentar da AR) dos próximos dias, para a página «Novidades».
// Tolerante a falhas: se a agenda estiver indisponível, escreve {"disponivel": false} e o site mostra uma nota em vez de falhar o build.
// Uso: node jobs/ingest/build-agenda.mjs <pasta-de-dados-do-site>   (lê iniciativas.json dessa pasta)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buscarAgenda, agendaPorDia } from '../instagram/src/agenda.mjs';

const pasta = process.argv[2] ?? 'apps/web/src/data';
const DIAS = 21;
const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Lisbon' });
const fimData = new Date(Date.parse(`${hoje}T00:00:00Z`) + DIAS * 864e5).toISOString().slice(0, 10);
let saida;
try {
  const porId = new Map(JSON.parse(readFileSync(join(pasta, 'iniciativas.json'), 'utf8')).map((p) => [String(p.id), { id: p.id, tipo: p.tipo, numero: p.numero, titulo: p.titulo }]));
  const eventos = await buscarAgenda(hoje, fimData);
  const dias = agendaPorDia(eventos, porId).filter((d) => d.dia >= hoje && d.dia <= fimData);
  saida = { disponivel: true, gerado_em: new Date().toISOString(), de: hoje, ate: fimData, dias };
  console.log(`agenda: ${dias.length} dias de Plenário, ${dias.filter((d) => d.votacoes).length} com votações`);
} catch (e) {
  console.warn(`agenda indisponível (o site mostra uma nota): ${e.message}`);
  saida = { disponivel: false, gerado_em: new Date().toISOString() };
}
writeFileSync(join(pasta, 'agenda.json'), JSON.stringify(saida));
