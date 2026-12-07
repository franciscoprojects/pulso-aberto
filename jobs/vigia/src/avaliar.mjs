import { ultimaOcorrencia, minutoDoDia } from './cron.mjs';

const FALHAS = new Set(['failure', 'timed_out', 'startup_failure']);
const H = 3600e3;

// Decide se uma execução conta para vigiar: agendada, ou push/dispatch na branch principal.
const relevante = (r, principal) => r.event === 'schedule' || ((r.event === 'push' || r.event === 'workflow_dispatch') && r.head_branch === principal);

/**
 * Função pura. Devolve { problemas: [{chave, texto}], linhas: [{ficheiro, descricao, esperado, ultima, estado}] }.
 * workflows: [{ficheiro, crons[], estado}]; runs: { [ficheiro]: run[] } (mais recentes primeiro).
 */
export function avaliar({ agora, workflows, runs, inventario, principal = 'main', sites = [] }) {
  const problemas = []; const linhas = [];
  for (const w of workflows) {
    const inv = inventario.tarefas?.[w.ficheiro] ?? {};
    const rs = runs[w.ficheiro] ?? [];
    const agendadas = rs.filter((r) => r.event === 'schedule');
    const l = { ficheiro: w.ficheiro, descricao: inv.descricao ?? '(sem descrição)', esperado: null, ultima: agendadas[0]?.created_at ?? null, estado: 'ok' };
    linhas.push(l);
    if (w.estado && w.estado !== 'active') {
      problemas.push({ chave: `desativado:${w.ficheiro}`, texto: `\`${w.ficheiro}\` está desativado no GitHub (${w.estado}); as tarefas planeadas deixaram de correr.` });
      l.estado = 'desativado';
    }
    if (w.crons.length) {
      const limite = new Date(agora.getTime() - (inv.tolerancia_h ?? 4) * H);
      // Crons redundantes (vários horários que se cobrem): conta o cron mais cedo do dia; basta uma execução desde então. Caso normal: o mais recente.
      const esperado = inv.crons_redundantes
        ? ultimaOcorrencia([...w.crons].sort((x, y) => minutoDoDia(x) - minutoDoDia(y))[0], limite)
        : new Date(Math.max(...w.crons.map((c) => ultimaOcorrencia(c, limite).getTime())));
      l.esperado = esperado.toISOString();
      // Só alerta se a tarefa já existia (tinha execuções) antes da hora esperada: workflows novos ou recém-corrigidos não geram falso alarme.
      const existia = rs.some((r) => new Date(r.created_at) < esperado);
      if (existia && !agendadas.some((r) => new Date(r.created_at) >= esperado)) {
        problemas.push({ chave: `em-falta:${w.ficheiro}`, texto: `\`${w.ficheiro}\` não arrancou: esperava-se uma execução agendada desde ${l.esperado} (tolerância ${inv.tolerancia_h ?? 4} h); a última foi ${l.ultima ?? 'nunca'}.` });
        if (l.estado === 'ok') l.estado = 'em falta';
      } else if (!existia) l.estado = 'sem histórico';
    }
    const ultimaRelevante = rs.find((r) => relevante(r, principal) && r.status === 'completed' && r.conclusion !== 'cancelled' && r.conclusion !== 'skipped');
    // Só tarefas inventariadas (as manuais/pontuais antigas não geram ruído) e falhas recentes (14 dias).
    const recente = ultimaRelevante && agora - new Date(ultimaRelevante.created_at) < 14 * 24 * H;
    if (inventario.tarefas?.[w.ficheiro] && recente && FALHAS.has(ultimaRelevante.conclusion) && !inv.alerta_proprio) {
      problemas.push({ chave: `falhou:${w.ficheiro}`, texto: `\`${w.ficheiro}\`: a última execução relevante falhou (${ultimaRelevante.conclusion}) em ${ultimaRelevante.created_at}: ${ultimaRelevante.html_url}` });
      if (l.estado === 'ok') l.estado = 'falhou';
    }
  }
  for (const s of sites) {
    if (!s.ok) problemas.push({ chave: `site:${s.url}`, texto: `${s.url} não responde bem (${s.detalhe}).` });
  }
  return { problemas, linhas };
}

export function resumoMarkdown({ agora, problemas, linhas, sites }) {
  const L = [`**Estado em ${agora.toISOString().slice(0, 16)}Z:** ${problemas.length ? `${problemas.length} problema(s)` : 'tudo normal'}.`, ''];
  if (problemas.length) { L.push('### Problemas', ...problemas.map((p) => `- ${p.texto}`), ''); }
  L.push('| Tarefa | O que faz | Esperada desde (UTC) | Última agendada (UTC) | Estado |', '|---|---|---|---|---|');
  for (const l of linhas) L.push(`| \`${l.ficheiro}\` | ${l.descricao} | ${l.esperado?.slice(0, 16) ?? 'manual'} | ${l.ultima?.slice(0, 16) ?? '-'} | ${l.estado} |`);
  if (sites.length) L.push('', 'Páginas: ' + sites.map((s) => `${s.ok ? '✅' : '❌'} ${s.url}`).join(' · '));
  return L.join('\n');
}
