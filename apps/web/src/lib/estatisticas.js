// Carrega os JSON gerados pela ingestão (src/data/estatisticas/*.json).
const mods = import.meta.glob('../data/estatisticas/**/*.json', { eager: true });
export const estatisticas = {}; // legislatura inteira, por bloco
export const porPeriodo = {}; // porPeriodo[bloco][periodo]
for (const [k, v] of Object.entries(mods)) {
  if (k.includes('/mensal/')) continue;
  const nome = k.split('/').pop().replace('.json', ''); const dados = v.default ?? v;
  const [bloco, periodo] = nome.split('@');
  if (!periodo) estatisticas[bloco] = dados; else (porPeriodo[bloco] ??= {})[periodo] = dados;
}
export const contexto = estatisticas._contexto ?? { contexto_governo: null, periodo_eleitoral: { ativo: false, ate: null }, periodos: [] };
delete estatisticas._contexto;
export const periodos = contexto.periodos ?? [];
export const ids = Object.keys(estatisticas);
export const ficheiro = (bloco, periodo) => (!periodo || periodo === 'legislatura' ? bloco : `${bloco}@${periodo}`);
export const periodosDoBloco = (bloco) => periodos.filter((p) => p.id === 'legislatura' || porPeriodo[bloco]?.[p.id]);
export const LUGARES = { BE: 1, PCP: 3, L: 6, PAN: 1, JPP: 1, PS: 58, PSD: 89, IL: 9, 'CDS-PP': 2, CH: 60 };
export const pt = (n, d = 0) => (n == null ? '—' : Number(n).toLocaleString('pt-PT', { minimumFractionDigits: d, maximumFractionDigits: d }));
/** Passo 0–4 de uma rampa fixa por limites (não calculada dos dados). */
export const passo = (v, lim) => (v == null ? null : lim.filter((l) => v >= l).length);
