// Exploração (só leitura): fontes oficiais da composição por grupo parlamentar.
import { UA } from './src/descobrir.js';
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#38;/g, '&');
const get = async (u) => { const r = await fetch(u, { headers: { 'user-agent': UA } }); if (!r.ok) throw new Error(`${u.slice(0, 90)} HTTP ${r.status}`); return r; };
const texto = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ').trim();
const B = 'https://www.parlamento.pt';

// A. Lista de deputados em funções: contar por grupo parlamentar
const hd = await (await get(`${B}/DeputadoGP/Paginas/Deputados_ef.aspx`)).text();
const td = texto(hd);
console.log('DATA_LISTA', td.match(/em funções à data de (\d{4}-\d{2}-\d{2})\s*\[\s*(\d+)/)?.slice(1).join(' / '));
const cont = {};
for (const m of td.matchAll(/Grupo Parlamentar \/ Partido\s+([A-Za-zÀ-ú.\-]+)\s+Atividade/g)) cont[m[1]] = (cont[m[1]] ?? 0) + 1;
console.log('CONTAGEM_LISTA', JSON.stringify(cont), 'total', Object.values(cont).reduce((a, b) => a + b, 0));

// B. Página da composição: notas da XVII e título da tabela
const hg = await (await get(`${B}/DeputadoGP/Paginas/GruposParlamentaresI.aspx`)).text();
const tg = texto(hg);
const iXVII = tg.indexOf('Notas');
console.log('LEG_ATIVA', JSON.stringify([...hg.matchAll(/class="[^"]*(?:active|selected)[^"]*"[^>]*>([^<]{3,80})</gi)].map((m) => m[1].trim()).slice(0, 6)));
console.log('NOTAS', tg.slice(iXVII, iXVII + 400), '| XVII em notas:', /XVII Legislatura/.test(tg.slice(iXVII)));
console.log('LEGISLATURA_XVII_PERIODO', tg.match(/Legislatura XVII \[[^\]]+\]/)?.[0]);

// C. Alterações que mudam a composição por grupo (não só substituições)
const ha = texto(await (await get(`${B}/DeputadoGP/Paginas/AlteracoesComposicaoPlenario.aspx`)).text());
const eventos = [...ha.matchAll(/(\d{4}-\d{2}-\d{2}) (Substituição de [^.]*?pelo motivo de: [A-Za-zÀ-ú ]+?)(?= \d{4}-\d{2}-\d{2} |$)/g)].map((m) => m[2]);
const motivos = {};
for (const e of eventos) { const mo = e.split('pelo motivo de:')[1].trim(); motivos[mo] = (motivos[mo] ?? 0) + 1; }
console.log('MOTIVOS_ALTERACOES', JSON.stringify(motivos), 'n', eventos.length);
console.log('OUTRAS_MENCOES', JSON.stringify([...ha.matchAll(/[^.]{0,120}(?:não inscrit|NINSC|independente|renúncia|renuncia|perda de mandato)[^.]{0,120}/gi)].map((m) => m[0]).slice(0, 5)));

// D. Ficheiro aberto "Informação Base"
const hb = await (await get(`${B}/Cidadania/Paginas/DAInformacaoBase.aspx`)).text();
const l17 = hb.match(/<a[^>]+href="([^"]+)"[^>]*>\s*(?:<[^>]+>\s*)*XVII\s+Legislatura/i);
console.log('IB_LINK_XVII', !!l17);
if (l17) {
  const u2 = new URL(decode(l17[1]), `${B}/Cidadania/Paginas/DAInformacaoBase.aspx`).toString();
  const h2 = await (await get(u2)).text();
  const fich = [...h2.matchAll(/href="([^"]*fich=([A-Za-z0-9_.\-]+)[^"]*)"/g)].map((m) => [m[2], decode(m[1])]);
  console.log('IB_FICHEIROS', JSON.stringify(fich.map((f) => f[0])));
  const j = fich.find(([n]) => /json/i.test(n));
  if (j) {
    const txt = await (await get(new URL(j[1], u2).toString())).text();
    const d = JSON.parse(txt);
    const achar = (o, n = 0) => { if (!o || typeof o !== 'object' || n > 6) return []; if (Array.isArray(o)) return o.length && typeof o[0] === 'object' && o[0] && Object.keys(o[0]).some((k) => /gp|grupo/i.test(k)) ? [o] : o.flatMap((x) => achar(x, n + 1)); return Object.values(o).flatMap((v) => achar(v, n + 1)); };
    console.log('IB_TAMANHO', txt.length, 'chaves_topo', JSON.stringify(Object.keys(d).slice(0, 20)));
    const arr = achar(d)[0];
    console.log('IB_ARRAY', arr?.length, JSON.stringify(arr?.[0]).slice(0, 900));
  }
}
