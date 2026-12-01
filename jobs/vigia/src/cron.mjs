// Subconjunto de cron suficiente para os nossos workflows (UTC): "M H * * *", "M H * * D" e "M * * * *" (de hora a hora), com H, D inteiros e M inteiro ou lista "M,M".
// Qualquer outra forma lança erro (preferível a vigiar mal em silêncio).
export function lerCron(expr) {
  const p = String(expr).trim().split(/\s+/);
  if (p.length !== 5 || p[2] !== '*' || p[3] !== '*' || !/^\d+(,\d+)*$/.test(p[0]) || !(p[1] === '*' || /^\d+$/.test(p[1])) || !(p[4] === '*' || /^[0-7]$/.test(p[4]))) {
    throw new Error(`Cron não suportado pela vigia: "${expr}" (só "M[,M] H * * *", "M[,M] H * * D" ou "M[,M] * * * *")`);
  }
  const mins = p[0].split(',').map(Number); const hora = p[1] === '*' ? null : Number(p[1]);
  if (mins.some((m) => m > 59) || hora > 23) throw new Error(`Cron inválido: "${expr}"`);
  return { mins, hora, dow: p[4] === '*' ? null : Number(p[4]) % 7 };
}

// Última ocorrência (UTC) do cron em ou antes de `ate`.
export function ultimaOcorrencia(expr, ate) {
  const { mins, hora, dow } = lerCron(expr);
  let melhor = null;
  for (let d = 0; d <= 8; d++) {
    for (const h of hora === null ? [...Array(24).keys()] : [hora]) for (const m of mins) {
      const c = new Date(Date.UTC(ate.getUTCFullYear(), ate.getUTCMonth(), ate.getUTCDate() - d, h, m));
      if (dow !== null && c.getUTCDay() !== dow) continue;
      if (c <= ate && (!melhor || c > melhor)) melhor = c;
    }
  }
  if (!melhor) throw new Error(`Sem ocorrência para "${expr}"`);
  return melhor;
}

// Hora do dia (minutos desde as 00:00) da primeira ocorrência diária do cron; serve para achar o cron mais cedo de um grupo redundante.
export const minutoDoDia = (expr) => { const { mins, hora } = lerCron(expr); return (hora ?? 0) * 60 + mins[0]; };

export function extrairCrons(textoYaml) {
  return [...textoYaml.matchAll(/^\s*-\s*cron:\s*["']([^"']+)["']/gm)].map((m) => m[1]);
}
