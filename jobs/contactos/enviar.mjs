// Envia o lote de contactos (lote-*.json) por Brevo, de contacto@pulsoaberto.pt. Só por disparo manual, com confirmação expressa.
// Uso: node enviar.mjs <lote.json> [--simular]. Segredo: BREVO_API_KEY (nunca impresso). Idempotente: não reenvia a quem já recebeu (consulta o histórico do Brevo; falha fechada).
import { appendFileSync, readFileSync } from 'node:fs';

export const REMETENTE = { name: 'Pulso Aberto', email: 'contacto@pulsoaberto.pt' };
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Valida um contacto do lote; lança com a razão. */
export function validar(c) {
  if (!EMAIL.test(c.para ?? '')) throw new Error(`destinatário inválido: ${c.para}`);
  if (!c.assunto?.trim() || !c.corpo?.trim()) throw new Error(`assunto ou corpo vazio para ${c.para}`);
  if (/\[[^\]]+\]/.test(c.corpo + c.assunto)) throw new Error(`placeholder por preencher em ${c.para}`);
}

export function payload(c, lote) {
  validar(c);
  return { sender: REMETENTE, to: [{ email: c.para, name: c.nome }], ...(c.cc?.length ? { cc: c.cc } : {}), replyTo: { email: REMETENTE.email, name: REMETENTE.name }, subject: c.assunto, textContent: c.corpo, tags: ['contacto-institucional', lote] };
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/** GET (só leitura) repete em 429/5xx com backoff; POST (envio) nunca se repete, para não duplicar emails. */
export async function brevo(metodo, caminho, chave, corpo, tentativa = 1) {
  const r = await fetch(`https://api.brevo.com/v3${caminho}`, { method: metodo, headers: { 'api-key': chave, accept: 'application/json', 'content-type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined, signal: AbortSignal.timeout(30000) });
  const t = await r.text();
  if (!r.ok && metodo === 'GET' && (r.status === 429 || r.status >= 500) && tentativa < 5) { await espera(3000 * tentativa); return brevo(metodo, caminho, chave, corpo, tentativa + 1); }
  if (!r.ok) throw new Error(`Brevo HTTP ${r.status} em ${caminho}: ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : {};
}

export async function jaEnviado(chave, para) {
  const r = await brevo('GET', `/smtp/emails?email=${encodeURIComponent(para)}&limit=5`, chave);
  return (r.transactionalEmails ?? []).length > 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [ficheiro, flag] = process.argv.slice(2);
  const chave = process.env.BREVO_API_KEY;
  const lote = JSON.parse(readFileSync(ficheiro, 'utf8'));
  const simular = flag === '--simular';
  if (!simular && !chave) { console.error('falta o segredo BREVO_API_KEY'); process.exit(1); }
  let enviados = 0, saltados = 0;
  for (const c of lote.contactos) {
    const p = payload(c, lote.lote);
    if (simular) { console.log(`SIMULAÇÃO: ${c.para} | ${c.assunto}`); continue; }
    if (await jaEnviado(chave, c.para)) { console.log(`já enviado, salto: ${c.para}`); saltados++; continue; }
    const r = await brevo('POST', '/smtp/email', chave, p);
    console.log(`enviado: ${c.para} (${r.messageId})`); enviados++;
    await espera(2000); // evita o limite de pedidos do Brevo entre contactos
  }
  console.log(`concluído: ${enviados} enviados, ${saltados} saltados`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `enviados=${enviados}\nsaltados=${saltados}\n`);
}
