// Lógica pura da validação prévia (sem rede): identificadores, parsing de datas de adiamento (hora de Lisboa) e decisão de publicar.
import { createHash } from 'node:crypto';

export const TZ = 'Europe/Lisbon';
/** callback_data do Telegram tem no máximo 64 bytes: usa-se um id curto estável derivado do slug do pacote. */
export const idCurto = (slug) => createHash('sha1').update(String(slug)).digest('hex').slice(0, 10);

const partesLisboa = (d) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).filter((p) => p.type !== 'literal').map((p) => [p.type, Number(p.value)]));
const offsetMin = (d) => { const p = partesLisboa(d); return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(d.getTime() / 60000) * 60000) / 60000; };
/** Interpreta (a/m/d h:mi) como hora de Lisboa e devolve o instante UTC; null se a hora não existir (ex.: salto da hora de verão). */
export function lisboaParaUTC(a, m, d, h, mi) {
  const g = Date.UTC(a, m - 1, d, h, mi);
  let t = new Date(g - offsetMin(new Date(g)) * 60000);
  t = new Date(g - offsetMin(t) * 60000);
  const p = partesLisboa(t);
  return p.year === a && p.month === m && p.day === d && p.hour === h && p.minute === mi ? t : null;
}
export const formatarLisboa = (d) => new Intl.DateTimeFormat('pt-PT', { timeZone: TZ, weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);

/**
 * Lê "3/12 21:30", "3/12/2026 21h", "2026-12-03 21:30", "hoje 21:30" ou "amanhã 19h" (hora de Lisboa).
 * @returns {{ok:true,data:Date}|{ok:false,erro:string}}
 */
export function lerAdiamento(texto, agora = new Date()) {
  const t = String(texto ?? '').trim().toLowerCase().replace(/amanha/, 'amanhã');
  const hm = t.match(/(\d{1,2})\s*(?::|h)\s*(\d{2})?\s*$/);
  if (!hm) return { ok: false, erro: 'Não percebi a hora. Exemplo: 3/12 21:30' };
  const h = Number(hm[1]), mi = Number(hm[2] ?? 0);
  if (h > 23 || mi > 59) return { ok: false, erro: 'Hora inválida.' };
  const dia = t.slice(0, hm.index).trim();
  const hojeL = partesLisboa(agora);
  let a, m, d, r;
  if (dia === 'hoje') ({ year: a, month: m, day: d } = hojeL);
  else if (dia === 'amanhã') { const x = new Date(Date.UTC(hojeL.year, hojeL.month - 1, hojeL.day + 1)); a = x.getUTCFullYear(); m = x.getUTCMonth() + 1; d = x.getUTCDate(); }
  else if ((r = dia.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) { a = +r[1]; m = +r[2]; d = +r[3]; }
  else if ((r = dia.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/))) {
    d = +r[1]; m = +r[2]; a = r[3] ? +r[3] : hojeL.year;
    if (!r[3] && lisboaParaUTC(a, m, d, h, mi) && lisboaParaUTC(a, m, d, h, mi) < agora) a += 1; // sem ano e já passou: ano seguinte
  } else return { ok: false, erro: 'Não percebi a data. Exemplo: 3/12 21:30' };
  const data = m >= 1 && m <= 12 && d >= 1 && d <= 31 ? lisboaParaUTC(a, m, d, h, mi) : null;
  if (!data) return { ok: false, erro: 'Data ou hora inexistente.' };
  if (data.getTime() < agora.getTime() + 5 * 60000) return { ok: false, erro: 'Essa hora já passou (ou é daqui a menos de 5 minutos).' };
  if (data.getTime() > agora.getTime() + 60 * 86400000) return { ok: false, erro: 'Máximo de 60 dias.' };
  return { ok: true, data };
}

/**
 * Decide o que fazer a um post na altura de publicar.
 * rec = registo guardado pelo Worker ({estado:'pendente'|'ok'|'cancelado'|'adiado'|'comentado', hora_prevista, adiado_para}) ou null.
 * Regras: cancelado nunca sai; comentado fica em espera (sem tolerância); adiado só depois da nova hora; pendente espera a tolerância
 * (por omissão 60 min) e depois publica; ok publica já. Com rec.exigir_ok (Reels) o pendente nunca publica sem OK. Sem registo (prévia nunca enviada) publica, e o chamador deve avisar.
 * @returns {{acao:'publicar'|'esperar'|'cancelar', motivo:string, aviso?:boolean}}
 */
export function decidir(rec, agora = new Date(), toleranciaMin = 60) {
  if (!rec) return { acao: 'publicar', motivo: 'sem registo de pré-visualização (canal indisponível ou não enviada)', aviso: true };
  const t = agora.getTime();
  // Um comentário por resolver bloqueia sempre a publicação, seja qual for o estado (OK ou Adiar dados depois não o anulam).
  // Só /api/reabrir (nova prévia depois da correção) levanta o bloqueio; Cancelar continua a valer.
  if (rec.bloqueio && rec.estado !== 'cancelado' && rec.estado !== 'publicado') return { acao: 'esperar', motivo: 'em espera: tem comentário por resolver' };
  switch (rec.estado) {
    case 'cancelado': return { acao: 'cancelar', motivo: 'cancelado por ti no Telegram' };
    case 'comentado': return { acao: 'esperar', motivo: 'em espera: tem comentário por resolver' };
    case 'adiado': return new Date(rec.adiado_para).getTime() <= t ? { acao: 'publicar', motivo: `adiado para ${rec.adiado_para}, hora atingida` } : { acao: 'esperar', motivo: `adiado para ${rec.adiado_para}` };
    case 'ok': return { acao: 'publicar', motivo: 'aprovado no Telegram' };
    case 'pendente': if (rec.exigir_ok) return { acao: 'esperar', motivo: 'à espera do teu OK no Telegram (Reels: sem resposta nunca publica)' };
      return new Date(rec.hora_prevista).getTime() + toleranciaMin * 60000 <= t ? { acao: 'publicar', motivo: `sem resposta após ${toleranciaMin} min de tolerância` } : { acao: 'esperar', motivo: 'à espera da tua resposta (tolerância ainda a decorrer)' };
    default: return { acao: 'esperar', motivo: `estado desconhecido (${rec.estado}); por segurança não publica` };
  }
}

/** Instante (UTC) da hora de publicação prevista (14 ou 19, hora de Lisboa) no dia de Lisboa de `agora`. */
export function horaPrevista(hora, agora = new Date()) {
  const p = partesLisboa(agora);
  return lisboaParaUTC(p.year, p.month, p.day, Number(hora), 0);
}
