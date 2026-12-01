// Relatório semanal de crescimento: Instagram (Graph API, só leitura) + Cloudflare Web Analytics (GraphQL, só leitura).
// Não escreve no repositório. Falhas de uma fonte não impedem a outra: ficam visíveis no relatório.
import { appendFileSync, readFileSync } from 'node:fs';

export const mediana = (v) => { const a = v.filter((x) => Number.isFinite(x)).sort((x, y) => x - y); if (!a.length) return null; const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
export const media = (v) => { const a = v.filter((x) => Number.isFinite(x)); return a.length ? a.reduce((s, x) => s + x, 0) / a.length : null; };
export const fmt = (n, d = 0) => (n == null ? '—' : Number(n).toLocaleString('pt-PT', { minimumFractionDigits: d, maximumFractionDigits: d }));
const total = (r, nome) => r?.data?.find((m) => m.name === nome)?.total_value?.value ?? null;

async function pedir(url, opts) {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(30000) });
  const t = await r.text();
  let j; try { j = JSON.parse(t); } catch { throw new Error(`HTTP ${r.status}: resposta não JSON`); }
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${JSON.stringify(j.error ?? j.errors ?? j).slice(0, 300)}`);
  return j;
}

export async function instagram({ token, user, agora = Date.now() }) {
  const B = 'https://graph.facebook.com/v21.0';
  const q = (p, o = {}) => `${B}/${p}?${new URLSearchParams({ access_token: token, ...o })}`;
  const out = { erros: [] };
  const tenta = async (nome, f) => { try { return await f(); } catch (e) { out.erros.push(`${nome}: ${e.message.replace(token, '***')}`); return null; } };
  const conta = await tenta('seguidores', () => pedir(q(user, { fields: 'followers_count,media_count' })));
  out.seguidores = conta?.followers_count ?? null;
  const desde = Math.floor(agora / 1000) - 7 * 86400, ate = Math.floor(agora / 1000);
  const ins = await tenta('métricas da conta', () => pedir(q(`${user}/insights`, { metric: 'reach,profile_views,website_clicks', period: 'day', metric_type: 'total_value', since: desde, until: ate })));
  out.alcance7d = total(ins, 'reach'); out.visitasPerfil7d = total(ins, 'profile_views'); out.cliquesLink7d = total(ins, 'website_clicks');
  const media = await tenta('publicações', () => pedir(q(`${user}/media`, { fields: 'id,timestamp,permalink', limit: 12 })));
  out.posts = [];
  for (const m of media?.data ?? []) {
    const i = await tenta(`publicação ${m.id}`, () => pedir(q(`${m.id}/insights`, { metric: 'reach,saved,shares' })));
    const v = (n) => i?.data?.find((x) => x.name === n)?.values?.[0]?.value ?? null;
    out.posts.push({ id: m.id, quando: m.timestamp?.slice(0, 10), link: m.permalink, alcance: v('reach'), guardados: v('saved'), partilhas: v('shares') });
  }
  return out;
}

const GQL = `query($acc:String!,$tag:String!,$s:Time!,$e:Time!){viewer{accounts(filter:{accountTag:$acc}){
  total:rumPageloadEventsAdaptiveGroups(filter:{siteTag:$tag,datetime_geq:$s,datetime_lt:$e},limit:1){count sum{visits}}
  paginas:rumPageloadEventsAdaptiveGroups(filter:{siteTag:$tag,datetime_geq:$s,datetime_lt:$e},limit:8,orderBy:[count_DESC]){count dimensions{requestPath}}
  origens:rumPageloadEventsAdaptiveGroups(filter:{siteTag:$tag,datetime_geq:$s,datetime_lt:$e},limit:8,orderBy:[count_DESC]){count dimensions{refererHost}}
}}}`;

export async function site({ token, conta, tag, agora = Date.now() }) {
  const e = new Date(agora), s = new Date(agora - 7 * 86400000);
  const j = await pedir('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ query: GQL, variables: { acc: conta, tag, s: s.toISOString(), e: e.toISOString() } }) });
  if (j.errors?.length) throw new Error(JSON.stringify(j.errors).slice(0, 400));
  const a = j.data?.viewer?.accounts?.[0];
  if (!a) throw new Error('sem dados para a conta (permissão ou site tag)');
  return { carregamentos: a.total?.[0]?.count ?? 0, visitas: a.total?.[0]?.sum?.visits ?? 0, paginas: a.paginas.map((x) => [x.dimensions.requestPath, x.count]), origens: a.origens.map((x) => [x.dimensions.refererHost || '(direto)', x.count]) };
}

export function markdown({ ig, web, webErro, data }) {
  const L = [`## Crescimento: semana até ${data}`, ''];
  L.push('### Instagram (últimos 7 dias)');
  if (!ig) L.push('Sem dados (credenciais em falta).');
  else {
    L.push(`- Seguidores: **${fmt(ig.seguidores)}** (meta: 500)`, `- Alcance da conta: ${fmt(ig.alcance7d)} · visitas ao perfil: ${fmt(ig.visitasPerfil7d)} · cliques no link: ${fmt(ig.cliquesLink7d)}`);
    const al = ig.posts.map((p) => p.alcance);
    L.push(`- Alcance por publicação (últimas ${ig.posts.length}): média **${fmt(media(al))}**, mediana **${fmt(mediana(al))}** (meta: média ≥ 500 durante 4 semanas)`);
    L.push('', '| Data | Alcance | Guardados | Partilhas |', '|---|---:|---:|---:|', ...ig.posts.map((p) => `| [${p.quando}](${p.link}) | ${fmt(p.alcance)} | ${fmt(p.guardados)} | ${fmt(p.partilhas)} |`));
    if (ig.erros.length) L.push('', `Avisos: ${ig.erros.join('; ')}`);
  }
  L.push('', '### Site (Cloudflare Web Analytics, últimos 7 dias)');
  if (webErro) L.push(`Sem dados: ${webErro}`);
  else {
    L.push(`- Carregamentos de página: **${fmt(web.carregamentos)}** · visitas: **${fmt(web.visitas)}** (meta: ≥ 1000 visitantes por mês; visitas não são pessoas únicas)`, '', '| Página | Carregamentos |', '|---|---:|', ...web.paginas.map(([p, n]) => `| ${p} | ${fmt(n)} |`), '', '| Origem | Carregamentos |', '|---|---:|', ...web.origens.map(([p, n]) => `| ${p} | ${fmt(n)} |`));
  }
  L.push('', '_Leitura: reach do Instagram é estimado e inclui as nossas visualizações; não decidir nada com menos de 4 semanas de dados._');
  return L.join('\n') + '\n';
}

async function principal() {
  const env = process.env;
  const cfg = JSON.parse(readFileSync('apps/web/site.config.json', 'utf8'));
  const data = new Date().toISOString().slice(0, 10);
  const ig = env.IG_TOKEN && env.IG_USER ? await instagram({ token: env.IG_TOKEN, user: env.IG_USER }) : null;
  let web = null, webErro = null;
  try { web = await site({ token: env.CF_TOKEN, conta: env.CF_ACCOUNT, tag: cfg.WEB_ANALYTICS_TOKEN }); } catch (e) { webErro = e.message.replace(env.CF_TOKEN ?? '§', '***'); }
  const md = markdown({ ig, web, webErro, data });
  console.log(md);
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, md);
  if (env.RELATORIO_SAIDA) appendFileSync(env.RELATORIO_SAIDA, md);
  if (webErro && !ig) process.exitCode = 1;
}
if (import.meta.url === `file://${process.argv[1]}`) await principal();
