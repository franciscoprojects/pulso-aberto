// Exploração (temporária), 2.ª passagem: estruturas aninhadas (Comissao, Intervencoesdebates, Conjuntas, Publicacao).
import { writeFileSync, mkdirSync } from 'node:fs';
import { descobrirUrl, UA } from './src/descobrir.js';
import { jsonDuplo } from './src/normalize.js';

const url = await descobrirUrl('XVII');
const res = await fetch(url, { headers: { 'user-agent': UA } });
if (!res.ok) throw new Error('HTTP ' + res.status);
const todos = JSON.parse(await res.text());
mkdirSync('exploracao-estatisticas', { recursive: true });
const A = (v) => (Array.isArray(v) ? v : []);
const vazio = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
const T = (v, n = 1500) => JSON.stringify(v)?.slice(0, n);

// censos de chaves aninhadas
const kc = { comissao: {}, comissaoAm: {}, deb: {}, debAm: [], orad: {}, oradAm: [], conj: {}, conjAm: [], pub: {} };
const add = (m, o, am) => { for (const [k, v] of Object.entries(o ?? {})) { m[k] = (m[k] ?? 0) + (vazio(v) ? 0 : 1); if (am && !vazio(v)) { (am[k] ??= []).length < 2 && am[k].push(T(v, 400)); } } };
for (const i of todos) for (const e of A(i.IniEventos)) {
  for (const c of A(jsonDuplo(e.Comissao))) add(kc.comissao, c, kc.comissaoAm);
  for (const d of A(jsonDuplo(e.Intervencoesdebates))) {
    add(kc.deb, d); if (kc.debAm.length < 2) kc.debAm.push(T(d, 3500));
    for (const o of A(d.oradores)) { add(kc.orad, o); if (kc.oradAm.length < 3) kc.oradAm.push(T(o, 1500)); }
  }
  for (const c of A(jsonDuplo(e.IniciativasConjuntas))) { add(kc.conj, c); if (kc.conjAm.length < 3) kc.conjAm.push(T(c, 500)); }
  for (const p of A(jsonDuplo(e.PublicacaoFase))) add(kc.pub, p);
}
writeFileSync('exploracao-estatisticas/censo2.json', JSON.stringify(kc, null, 1));

// dataset slim2
const slim2 = todos.filter((i) => i.IniLeg === 'XVII').map((i) => ({
  id: String(i.IniId),
  autoresDep: A(i.IniAutorDeputados).map((d) => [d.GP, d.idCadastro]),
  ev: A(i.IniEventos).map((e) => ({
    f: e.Fase, d: (e.DataFase ?? '').slice(0, 10), rgp: e.RecursoGP ?? null, txt: e.TextosAprovados ?? null,
    pub: A(jsonDuplo(e.PublicacaoFase)).map((p) => [p.pubTipo, p.pubdt, p.pubNr, p.pubTp]),
    conj: A(jsonDuplo(e.IniciativasConjuntas)).map((c) => c.ini_id ?? c.IniId ?? c.id ?? c),
    com: A(jsonDuplo(e.Comissao)).map((c) => ({ id: c.IdComissao, comp: c.Competente, dist: c.DataDistribuicao, rel: c.DataRelatorio, ent: c.DataEntrada,
      aud: A(c.Audicoes).length, audi: A(c.Audiencias).length, docs: A(c.Documentos).length, k: Object.keys(c).filter((k) => !vazio(c[k])) })),
    deb: A(jsonDuplo(e.Intervencoesdebates)).map((d) => ({ dt: d.dataReuniaoPlenaria, or: A(d.oradores).map((o) => ({
      gp: A(o.deputadosOradores).map((x) => x.GP), g: o.membrosGoverno?.nome ? 1 : 0, c: o.convidados?.nome ? 1 : 0,
      fs: o.faseSessao, fd: o.faseDebate, hi: o.horaInicio, ht: o.horaTermo })) })),
  })),
}));
writeFileSync('exploracao-estatisticas/slim2.json', JSON.stringify(slim2));
console.log('slim2', slim2.length);
