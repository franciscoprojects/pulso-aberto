// Subconjunto de cron suficiente para os nossos workflows (UTC): "M H * * *", "M H * * D" e "M * * * *" (de hora a hora), com M, H, D inteiros.
// Qualquer outra forma lança erro (preferível a vigiar mal em silêncio).
export function lerCron(expr) {
  const p = String(expr).trim().split(/\s+/);
  if (p.length !== 5 || p[2] !== '*' || p[3] !== '*' || !/^\d+$/.test(p[0]) || !(p[1] === '*' || /^\d+$/.test(p[1])) || !(p[4] === '*' || /^[0-7]$/.test(p[4]))) {
    throw new Error(`Cron não suportado pela vigia: "${expr}" (só "M H * * *", "M H * * D" ou "M * * * *")`);
  }
  const min = Number(p[0]); const hora = p[1] === '*' ? null : Number(p[1]);
  if (min > 59 || hora > 23) throw new Error(`Cron inválido: "${expr}"`);
  return { min, hora, dow: p[4] === '*' ? null : Number(p[4]) % 7 };
}

// Última ocorrência (UTC) do cron em ou antes de `ate`.
export function ultimaOcorrencia(expr, ate) {
  const { min, hora, dow } = lerCron(expr);
  if (hora === null) {
    const c = new Date(Date.UTC(ate.getUTCFullYear(), ate.getUTCMonth(), ate.getUTCDate(), ate.getUTCHours(), min));
    return c <= ate ? c : new Date(c.getTime() - 3600e3);
  }
  for (let d = 0; d <= 8; d++) {
    const c = new Date(Date.UTC(ate.getUTCFullYear(), ate.getUTCMonth(), ate.getUTCDate() - d, hora, min));
    if (dow !== null && c.getUTCDay() !== dow) continue;
    if (c <= ate) return c;
  }
  throw new Error(`Sem ocorrência para "${expr}"`);
}

export function extrairCrons(textoYaml) {
  return [...textoYaml.matchAll(/^\s*-\s*cron:\s*["']([^"']+)["']/gm)].map((m) => m[1]);
}
