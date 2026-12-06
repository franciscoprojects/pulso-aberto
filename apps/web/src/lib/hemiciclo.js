// Disposição dos lugares num hemiciclo (semicírculo em filas). Função pura, sem dependências.
// Os lugares são ordenados da esquerda para a direita por ângulo, para que cada partido fique numa fatia contínua.
export function layout(total = 230, filas = 8, raio = 280, interior = 0.38) {
  const r = Array.from({ length: filas }, (_, i) => interior + (1 - interior) * (filas === 1 ? 1 : i / (filas - 1)));
  const soma = r.reduce((a, b) => a + b, 0);
  const n = r.map((x) => Math.round((total * x) / soma));
  n[filas - 1] += total - n.reduce((a, b) => a + b, 0);
  const passoFila = (raio * (1 - interior)) / Math.max(1, filas - 1);
  const menorArco = Math.min(...r.map((x, i) => (Math.PI * x * raio) / Math.max(1, n[i] - 1)));
  const raioLugar = Math.round(0.4 * Math.min(passoFila, menorArco) * 10) / 10;
  const pad = raioLugar + 3, lugares = [];
  r.forEach((x, i) => {
    for (let j = 0; j < n[i]; j++) {
      const a = Math.PI * (1 - j / Math.max(1, n[i] - 1));
      lugares.push({ a, x: Math.round((raio + pad + raio * x * Math.cos(a)) * 10) / 10, y: Math.round((raio + pad - raio * x * Math.sin(a)) * 10) / 10 });
    }
  });
  lugares.sort((p, q) => q.a - p.a || p.y - q.y);
  return { lugares, raioLugar, largura: 2 * (raio + pad), altura: raio + 2 * pad };
}

/** Atribui a cada lugar uma posição ('favor' | 'contra' | 'abstencao' | 'ausente' | 'sem_dados') segundo a votação por partido.
 *  `ordem`: siglas pela ordem do hemiciclo; `lugares`: lugares por sigla; `partidos`: votacao.partidos. */
export function posicoesPorLugar(ordem, lugares, partidos) {
  const por = new Map((partidos ?? []).map((p) => [p.partido, p]));
  const out = [];
  for (const sigla of ordem) {
    const n = lugares[sigla] ?? 0, p = por.get(sigla);
    if (!p || !p.posicoes?.length) { out.push(...Array(n).fill('sem_dados')); continue; }
    const pos = p.posicoes, conhecidos = pos.filter((x) => x.n_deputados != null), sem = pos.filter((x) => x.n_deputados == null);
    if (pos.length === 1) { out.push(...Array(n).fill(pos[0].posicao)); continue; }
    let usados = 0;
    for (const x of conhecidos) { const k = Math.min(x.n_deputados, n - usados); out.push(...Array(k).fill(x.posicao)); usados += k; }
    const resto = n - usados;
    out.push(...Array(resto).fill(sem.length === 1 ? sem[0].posicao : 'sem_dados'));
  }
  return out;
}
