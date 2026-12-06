// Vigia dos envios por Brevo (só leitura): devoluções, queixas de spam e bloqueios dos últimos 7 dias. Escreve o resumo em $GITHUB_OUTPUT (alerta=true|false, resumo=...).
// Falha fechada: se a API não responder, sai com erro (o workflow avisa).
import { appendFileSync } from 'node:fs';

/** Decide se há alerta a partir do relatório agregado do Brevo (função pura). */
export function avaliar(r = {}) {
  const n = (k) => Number(r[k] ?? 0);
  const itens = { devolucoesDefinitivas: n('hardBounces'), devolucoesTemporarias: n('softBounces'), queixasSpam: n('spamReports'), bloqueados: n('blocked'), invalidos: n('invalid') };
  const alerta = itens.devolucoesDefinitivas + itens.queixasSpam + itens.bloqueados + itens.invalidos > 0;
  const resumo = `pedidos ${n('requests')}, entregues ${n('delivered')}, devoluções definitivas ${itens.devolucoesDefinitivas}, temporárias ${itens.devolucoesTemporarias}, queixas de spam ${itens.queixasSpam}, bloqueados ${itens.bloqueados}, inválidos ${itens.invalidos}`;
  return { alerta, resumo, itens };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const chave = process.env.BREVO_API_KEY;
  if (!chave) { console.error('falta o segredo BREVO_API_KEY'); process.exit(1); }
  const r = await fetch('https://api.brevo.com/v3/smtp/statistics/aggregatedReport?days=7', { headers: { 'api-key': chave, accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) { console.error(`Brevo HTTP ${r.status}`); process.exit(1); }
  const { alerta, resumo } = avaliar(await r.json());
  console.log(`${alerta ? 'ALERTA' : 'ok'}: ${resumo}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `alerta=${alerta}\nresumo=${resumo}\n`);
}
