// Exploração (só leitura): fontes oficiais da composição por grupo parlamentar.
import { UA } from './src/descobrir.js';
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#38;/g, '&');
const get = async (u) => { const r = await fetch(u, { headers: { 'user-agent': UA } }); if (!r.ok) throw new Error(`${u.slice(0, 90)} HTTP ${r.status}`); return r; };
const texto = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ').trim();
const B = 'https://www.parlamento.pt';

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
    console.log('IB_GRUPOS', JSON.stringify(d.GruposParlamentares).slice(0, 900));
    console.log('IB_DETALHE', JSON.stringify(d.DetalheLegislatura).slice(0, 700));
    const deps = d.Deputados;
    const sit = {}; for (const x of deps) for (const y of x.DepSituacao ?? []) sit[y.sioDes] = (sit[y.sioDes] ?? 0) + 1;
    console.log('IB_SITUACOES', JSON.stringify(sit), 'deputados', deps.length);
    const gpv = {}; for (const x of deps) for (const g of x.DepGP ?? []) gpv[g.gpSigla] = (gpv[g.gpSigla] ?? 0) + 1;
    console.log('IB_GP_REGISTOS', JSON.stringify(gpv), 'com_varios_gp', deps.filter((x) => (x.DepGP ?? []).length > 1).length);
    const ativo = (per, dt, ini, fim) => per.filter((p) => (p[ini] ?? '') <= dt && (!p[fim] || p[fim] >= dt));
    const EFETIVO = (x) => /efetiv/i.test(x);
    for (const dt of ['2025-06-03', '2025-12-31', '2026-06-30', '2026-11-29']) {
      const c = {}; let tot = 0;
      for (const x of deps) {
        const sit2 = ativo(x.DepSituacao ?? [], dt, 'sioDtInicio', 'sioDtFim');
        if (!sit2.some((y) => EFETIVO(y.sioDes))) continue;
        const gp = ativo(x.DepGP ?? [], dt, 'gpDtInicio', 'gpDtFim')[0]?.gpSigla ?? 'NINSC/sem GP';
        c[gp] = (c[gp] ?? 0) + 1; tot++;
      }
      console.log('IB_COMPOSICAO', dt, JSON.stringify(c), 'total', tot);
    }
    console.log('IB_EXEMPLOS_MUDANCA_GP', JSON.stringify(deps.filter((x) => (x.DepGP ?? []).length > 1).slice(0, 3).map((x) => [x.DepNomeParlamentar, x.DepGP])).slice(0, 900));
  }
}
