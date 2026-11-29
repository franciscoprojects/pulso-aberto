// Exploração (temporária), 3.ª passagem: intervenções únicas por idInt, relatores por GP, pareceres/audições.
import { writeFileSync, mkdirSync } from 'node:fs';
import { descobrirUrl, UA } from './src/descobrir.js';
import { jsonDuplo } from './src/normalize.js';
const url = await descobrirUrl('XVII');
const res = await fetch(url, { headers: { 'user-agent': UA } });
if (!res.ok) throw new Error('HTTP ' + res.status);
const todos = JSON.parse(await res.text());
mkdirSync('exploracao-estatisticas', { recursive: true });
const A = (v) => (Array.isArray(v) ? v : []);
const out = todos.filter((i) => i.IniLeg === 'XVII').map((i) => {
  const intv = []; const rel = []; let ped = 0, parec = 0, aud = 0, audi = 0, consulta = 0;
  for (const e of A(i.IniEventos)) {
    for (const d of A(jsonDuplo(e.Intervencoesdebates))) for (const o of A(d.oradores)) {
      const idInt = A(o.publicacao).map((p) => p.idInt).find(Boolean) ?? null;
      intv.push([idInt, d.dataReuniaoPlenaria, A(o.deputadosOradores).map((x) => x.GP), o.membrosGoverno?.nome ? 1 : 0, A(o.linkVideo)[0]?.link ?? null]);
    }
    for (const c of A(jsonDuplo(e.Comissao))) {
      for (const r of A(c.Relatores)) rel.push([r.gp, String(c.IdComissao), r.dataNomeacao, r.dataCessacao, r.id]);
      ped += A(c.PedidosParecer).length; parec += A(c.PareceresRecebidos).length; aud += A(c.Audicoes).length; audi += A(c.Audiencias).length;
      if (A(c.Documentos).some((x) => /consulta p/i.test(x.TituloDocumento ?? ''))) consulta = 1;
    }
  }
  return { id: String(i.IniId), intv, rel, ped, parec, aud, audi, consulta };
});
writeFileSync('exploracao-estatisticas/slim3.json', JSON.stringify(out));
console.log('slim3', out.length);
