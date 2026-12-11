// Agenda Parlamentar da AR (https://agenda.parlamento.pt): votações agendadas e iniciativas na ordem do dia do Plenário.
// Funções puras (testadas) + um fetch com repetições. Fonte: calendário JSON do site da Agenda (sem chave).
import { diaSemana, segundaDe, diasEntre } from './selecao.mjs';

const BASE = 'https://agenda.parlamento.pt/Index?handler=Calendar';
const UA = 'Mozilla/5.0 (compatible; PulsoAberto-agenda/0.1; +https://github.com/franciscoprojects/pulso-aberto)';
const TIPOS_LEI = ['Proposta de Lei', 'Projeto de Lei'];

const NOMEADAS = (() => {
  const m = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ccedil: 'ç', Ccedil: 'Ç', ndash: '–', mdash: '—', laquo: '«', raquo: '»', ordm: 'º', ordf: 'ª' };
  const acentos = { a: ['acute:á', 'grave:à', 'circ:â', 'tilde:ã'], e: ['acute:é', 'circ:ê'], i: ['acute:í'], o: ['acute:ó', 'circ:ô', 'tilde:õ'], u: ['acute:ú', 'uml:ü'] };
  for (const [b, l] of Object.entries(acentos)) for (const x of l) { const [n, c] = x.split(':'); m[b + n] = c; m[b.toUpperCase() + n] = c.toUpperCase(); }
  return m;
})();
export const textoLimpo = (html = '') => html.replace(/<[^>]+>/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&([A-Za-z]+);/g, (t, n) => NOMEADAS[n] ?? t)
  .replace(/\s+/g, ' ').trim();

const dia = (iso) => iso.slice(0, 10);
const plenarios = (eventos) => eventos.filter((e) => e.extendedProps?.sectionName === 'Plenário' && e.title === 'Plenário');

/** Dias (AAAA-MM-DD) com votações na ordem do dia de uma reunião plenária. */
export function diasComVotacoes(eventos) {
  return [...new Set(plenarios(eventos).filter((e) => /vota[çc][õo]es/i.test(textoLimpo(e.extendedProps?.text))).map((e) => dia(e.start)))].sort();
}

/**
 * Iniciativas na ordem do dia dos plenários da semana (segunda até ao dia da votação), por ordem de agenda e sem repetidas.
 * @param {object[]} eventos eventos do calendário
 * @param {string} diaVotacao AAAA-MM-DD
 * @param {Map<string,object>|object} porId iniciativas do site, por id
 */
export function iniciativasDaSemana(eventos, diaVotacao, porId) {
  const seg = segundaDe(diaVotacao); const vistos = new Set(); const leis = []; let resolucoes = 0; let outras = 0; let semDados = 0;
  const sessoes = plenarios(eventos).filter((e) => dia(e.start) >= seg && dia(e.start) <= diaVotacao).sort((a, b) => a.start.localeCompare(b.start));
  for (const e of sessoes) {
    for (const m of (e.extendedProps?.text ?? '').matchAll(/DetalheIniciativa\.aspx\?BID=(\d+)/gi)) {
      const id = m[1]; if (vistos.has(id)) continue; vistos.add(id);
      const it = porId.get ? porId.get(id) : porId[id];
      if (!it) { semDados++; continue; }
      if (TIPOS_LEI.includes(it.tipo)) leis.push(it); else if (/resolu/i.test(it.tipo)) resolucoes++; else outras++;
    }
  }
  return { dia: diaVotacao, sessoes: sessoes.length, leis, resolucoes, outras, semDados };
}

/**
 * Agenda do Plenário por dia (para o site): cada dia com reunião plenária, se tem votações e as iniciativas na ordem do dia
 * que existem no site (por ordem de agenda, sem repetidas); `foraDoSite` conta as ligações sem iniciativa conhecida.
 */
export function agendaPorDia(eventos, porId) {
  const dias = new Map();
  for (const e of plenarios(eventos).sort((a, b) => a.start.localeCompare(b.start))) {
    const d = dia(e.start); const x = dias.get(d) ?? { dia: d, votacoes: false, iniciativas: [], foraDoSite: 0, vistos: new Set() };
    const texto = e.extendedProps?.text ?? '';
    if (/vota[çc][õo]es/i.test(textoLimpo(texto))) x.votacoes = true;
    for (const m of texto.matchAll(/DetalheIniciativa\.aspx\?BID=(\d+)/gi)) {
      if (x.vistos.has(m[1])) continue; x.vistos.add(m[1]);
      const it = porId.get ? porId.get(m[1]) : porId[m[1]];
      if (it) x.iniciativas.push(it); else x.foraDoSite++;
    }
    dias.set(d, x);
  }
  return [...dias.values()].sort((a, b) => a.dia.localeCompare(b.dia)).map(({ vistos, ...r }) => r);
}

/** Plano: devolve o pacote de dados do "vai a votos" a publicar hoje, ou null. Publica no último dia útil antes do dia de votações. */
export function proximoVaiAVotos({ hoje, votacoes, postsIG, dias = 4 }) {
  if (diaSemana(hoje) > 4) return null;
  for (const v of votacoes) {
    const d = diasEntre(hoje, v.dia);
    if (d < 1 || d > dias) continue;
    let pd = new Date(Date.parse(v.dia + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
    while (diaSemana(pd) > 4) pd = new Date(Date.parse(pd + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
    if (pd !== hoje || !v.leis.length) continue;
    if ((postsIG ?? []).some((p) => (p.caption ?? '').startsWith(primeiraLinha(v.dia)))) continue;
    return v;
  }
  return null;
}

const SEMANA = ['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado', 'domingo'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const diaPt = (iso, ano = false) => { const [y, m, d] = iso.split('-').map(Number); return `${SEMANA[diaSemana(iso)]}, ${d} de ${MESES[m - 1]}${ano ? ` de ${y}` : ''}`; };
export const primeiraLinha = (iso) => `Vai a votos · ${diaPt(iso, true)}`;

export async function buscarAgenda(inicio, fim, fetchFn = fetch, tentativas = 3) {
  let ultimo;
  for (let t = 1; t <= tentativas; t++) {
    try {
      const r = await fetchFn(`${BASE}&Start=${inicio}&End=${fim}`, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`agenda HTTP ${r.status}`);
      const j = await r.json();
      if (!Array.isArray(j)) throw new Error('agenda: resposta não é uma lista de eventos');
      return j;
    } catch (e) { ultimo = e; if (t < tentativas) await new Promise((s) => setTimeout(s, 5000 * t)); }
  }
  throw new Error(`Agenda Parlamentar indisponível: ${ultimo.message}`, { cause: ultimo });
}
