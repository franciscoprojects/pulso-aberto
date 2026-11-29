// Períodos de análise. Cada bloco declara a que data o período se aplica ("base"):
//  - entrada: iniciativas cuja data de entrada está no período (estado atual das mesmas);
//  - votacao: votações realizadas no período;
//  - null: o bloco só existe para a legislatura inteira.
export const LEGISLATURA = 'legislatura';


const ultimoDia = (ym) => { const [y, m] = ym.split('-').map(Number); return `${ym}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`; };
const somaMes = (ym, k) => { const [y, m] = ym.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + k, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
/** Último mês completo: o mês de `dadosAte` só conta se os dados chegam ao último dia desse mês. */
export const ultimoMesFechado = (dadosAte) => (dadosAte === ultimoDia(dadosAte.slice(0, 7)) ? dadosAte.slice(0, 7) : somaMes(dadosAte.slice(0, 7), -1));

/** Períodos pré-calculados. "Últimos N meses" são meses completos (excluem o mês em curso). A sessão legislativa começa a 15 de setembro (Constituição, art. 174.º, n.º 1). */
export function periodosPadrao(dadosAte, governo = null) {
  const lista = [{ id: LEGISLATURA, rotulo: 'Toda a legislatura', de: null, ate: null }];
  const fim = ultimoMesFechado(dadosAte);
  for (const [id, m, rot] of [['ultimos-12-meses', 12, 'Últimos 12 meses fechados'], ['ultimos-6-meses', 6, 'Últimos 6 meses fechados'], ['ultimos-3-meses', 3, 'Últimos 3 meses fechados']]) {
    lista.push({ id, rotulo: rot, de: `${somaMes(fim, -(m - 1))}-01`, ate: ultimoDia(fim) });
  }
  const [y] = dadosAte.split('-').map(Number);
  for (let ano = 2025; ano <= y; ano++) {
    const de = `${ano}-09-15`; if (de > dadosAte) continue;
    const fimSessao = `${ano + 1}-09-14`;
    lista.push({ id: `sessao-${ano}-${String(ano + 1).slice(2)}`, rotulo: `Sessão legislativa ${ano}/${ano + 1}${fimSessao > dadosAte ? ' (em curso)' : ''}`, de, ate: fimSessao < dadosAte ? fimSessao : dadosAte });
  }
  if (governo?.data_posse && governo?.fonte_url) lista.push({ id: 'governo-atual', rotulo: 'Desde a tomada de posse do Governo atual', de: governo.data_posse, ate: dadosAte });
  return lista;
}

export const mesesDe = (de, ate) => { const out = []; let [y, m] = de.slice(0, 7).split('-').map(Number); const fim = ate.slice(0, 7); for (;;) { const k = `${y}-${String(m).padStart(2, '0')}`; if (k > fim) break; out.push(k); if (++m > 12) { m = 1; y++; } } return out; };
export const limitesMes = (ym) => { const [y, m] = ym.split('-').map(Number); const ult = new Date(Date.UTC(y, m, 0)).getUTCDate(); return { de: `${ym}-01`, ate: `${ym}-${String(ult).padStart(2, '0')}` }; };

const dentro = (d, p) => !!d && (!p.de || d >= p.de) && (!p.ate || d <= p.ate);

/** Devolve a vista dos itens para o período, segundo a base do bloco. Não altera os originais. */
export function filtrarPeriodo(itens, p, base) {
  if (!p || (!p.de && !p.ate)) return itens;
  if (base === 'entrada') return itens.filter(({ n }) => dentro(n.ini.data_entrada, p));
  if (base === 'votacao') {
    return itens.map(({ raw, n }) => {
      const vs = n.votacoes.filter((v) => dentro(v.data, p)); const ids = new Set(vs.map((v) => v.vot_id));
      return { raw, n: { ...n, votacoes: vs, votacoes_partido: n.votacoes_partido.filter((l) => ids.has(l.vot_id)) } };
    });
  }
  return itens;
}
