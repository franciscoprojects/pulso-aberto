import { iniciativas, meta } from '../lib/dados.js';
import { rotuloEstado, rotuloProponentes, fmtData } from '../lib/etiquetas.js';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dia = (d) => (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : null);
// Feed Atom das propostas com movimento mais recente (50). Só factos do registo oficial, sem juízos de valor.
export function GET({ site }) {
  const base = (site?.href ?? 'https://pulsoaberto.pt/').replace(/\/$/, '');
  const itens = iniciativas.filter((p) => dia(p.data_ultima_fase)).sort((a, b) => (b.data_ultima_fase.slice(0, 10) + b.id).localeCompare(a.data_ultima_fase.slice(0, 10) + a.id)).slice(0, 50);
  const atualizado = itens[0] ? `${dia(itens[0].data_ultima_fase)}T00:00:00Z` : '1970-01-01T00:00:00Z';
  const entradas = itens.map((p) => {
    const nome = `${p.tipo} ${p.numero ?? ''}`.trim();
    const resumo = `${rotuloEstado(p.marco, p.decisao)}. Fase atual: ${p.fase_atual} (${fmtData(p.data_ultima_fase)}). Proponentes: ${rotuloProponentes(p)}.`;
    return `<entry><id>${base}/p/${p.id}/</id><title>${esc(`${nome}: ${p.titulo}`)}</title><link href="${base}/p/${p.id}/"/><updated>${dia(p.data_ultima_fase)}T00:00:00Z</updated><summary>${esc(resumo)}</summary></entry>`;
  }).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="pt-PT"><id>${base}/feed.xml</id><title>Pulso Aberto: propostas com movimento recente</title><subtitle>As 50 propostas da Assembleia da República com a fase mais recente. Dados oficiais; o registo da Assembleia prevalece.</subtitle><link rel="self" href="${base}/feed.xml"/><link href="${base}/"/><updated>${atualizado}</updated>\n${entradas}\n</feed>\n`, { headers: { 'content-type': 'application/atom+xml; charset=utf-8' } });
}
