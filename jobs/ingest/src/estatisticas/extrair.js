// Extração de campos das iniciativas cruas da AR para as estatísticas (sem nomes de deputados).
import { norm } from '../texto.js';
import { jsonDuplo } from '../normalize.js';

const A = (v) => (Array.isArray(v) ? v : []);

/** D-AUT: grupos autores; se vazio, GP dos deputados autores; se vazio, o tipo de autor (GOVERNO, PAR, ...). */
export function autoresDe(raw, n) {
  const gps = [...new Set(A(raw.IniAutorGruposParlamentares).map((g) => g.GP).filter(Boolean))];
  if (gps.length) return gps;
  const dep = [...new Set(A(raw.IniAutorDeputados).map((d) => d.GP).filter(Boolean))];
  if (dep.length) return dep;
  return [n.ini.autor_tipo];
}

/** D-TIPO */
export function classeTipo(desc) {
  const t = norm(desc);
  if (/^(projeto|proposta) de lei/.test(t)) return 'lei';
  if (/^(projeto|proposta) de resolu/.test(t)) return 'resolucao';
  return 'outros';
}

/** D-COM: comissões competentes (Competente = "S") em qualquer evento. */
export function comissaoDe(raw) {
  const ids = new Map();
  for (const e of A(raw.IniEventos)) for (const c of A(jsonDuplo(e.Comissao))) {
    if (c?.Competente !== 'S' || !c.IdComissao) continue;
    const id = String(c.IdComissao); const nome = String(c.Nome ?? '').trim();
    ids.set(id, nome || ids.get(id) || '');
  }
  return ids; // Map id -> nome
}

/** D-INT: intervenções (uma por idInt; a deduplicação global é feita por quem chama). Sem nomes de pessoas. */
export function intervencoesDe(raw) {
  const out = [];
  for (const e of A(raw.IniEventos)) for (const d of A(jsonDuplo(e.Intervencoesdebates))) for (const o of A(d.oradores)) {
    const idInt = A(o.publicacao).map((p) => p?.idInt).find(Boolean);
    if (!idInt) continue;
    const gps = [...new Set(A(o.deputadosOradores).map((x) => x.GP).filter(Boolean))];
    out.push({ idInt: String(idInt), gps, governo: !!o.membrosGoverno?.nome });
  }
  return out;
}

/** D-REL: pares únicos (relator, comissão, iniciativa) → grupo do relator. O id do relator não é publicado. */
export function relatoriasDe(raw) {
  const vistos = new Map();
  for (const e of A(raw.IniEventos)) for (const c of A(jsonDuplo(e.Comissao))) for (const r of A(c?.Relatores)) {
    if (!r?.gp || r.id == null) continue;
    vistos.set(`${r.id}|${c.IdComissao}`, r.gp);
  }
  return [...vistos.values()];
}
