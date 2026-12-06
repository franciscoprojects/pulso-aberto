// Agrupa as iniciativas por comissão, usando só metadados oficiais da AR (id e nome).
// Sem classificação temática nossa: não é editorial.
export function agruparPorComissao(iniciativas) {
  const mapa = new Map();
  for (const p of iniciativas) {
    const c = p.comissao;
    if (!c?.id || !c?.nome) continue;
    if (!mapa.has(c.id)) mapa.set(c.id, { id: c.id, nome: c.nome, itens: [] });
    mapa.get(c.id).itens.push(p);
  }
  for (const g of mapa.values()) g.itens.sort((a, b) => String(b.data_ultima_fase ?? '').localeCompare(String(a.data_ultima_fase ?? '')) || String(a.id).localeCompare(String(b.id)));
  return mapa;
}
export function outrasDaComissao(grupo, idAtual, max = 5) {
  return grupo ? grupo.itens.filter((x) => x.id !== idAtual).slice(0, max) : [];
}
