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
  const media = await tenta('publicações', () => pedir(q(`${user}/media`, { fields: 'id,timestamp,permalink,media_product_type,media_type', limit: 20 })));
  out.posts = [];
  for (const m of media?.data ?? []) {
    const i = await tenta(`publicação ${m.id}`, () => pedir(q(`${m.id}/insights`, { metric: 'reach,saved,shares' })));
    const v = (n) => i?.data?.find((x) => x.name === n)?.values?.[0]?.value ?? null;
    const vis = m.media_product_type === 'REELS' ? await tenta(`visualizações ${m.id}`, () => pedir(q(`${m.id}/insights`, { metric: 'views' }))) : null;
    out.posts.push({ id: m.id, quando: m.timestamp?.slice(0, 10), link: m.permalink, formato: m.media_product_type === 'REELS' ? 'Reel' : 'Carrossel/post', alcance: v('reach'), guardados: v('saved'), partilhas: v('shares'), visualizacoes: vis?.data?.[0]?.values?.[0]?.value ?? null });
  }
  return out;
}

const GQL = `query($acc:String!,$tag:String!,$s:Time!,$e:Time!){viewer{accounts(filter:{accountTag:$acc}){
  total:rumPageloadEventsAdaptiveGroups(filter:{siteTag:$tag,datetime_geq:$s,datetime_lt:$e},limit:1){count sum{visits}}
  paginas:rumPageloadEventsAdaptiveGroups(filter:{siteTag:$tag,datetime_geq:$s,datetime_lt:$e},limit:8,orderBy:[count_DESC]){count dimensions{requestPath}}
  origens:rumPageloadEventsAdaptiveGroups(filter:{siteTag:$tag,datetime_geq:$s,datetime_lt:$e},limit:8,orderBy:[count_DESC]){count dimensions{refererHost}}
}}}`;

/** O token do beacon (site.config) NÃO é o siteTag das consultas: resolve-se pela lista de sites do Web Analytics; se falhar, usa o valor dado. */
export async function resolverSiteTag({ token, conta, beacon }) {
  try {
    const j = await pedir(`https://api.cloudflare.com/client/v4/accounts/${conta}/rum/site_info/list?per_page=50`, { headers: { authorization: `Bearer ${token}` } });
    const lista = j.result ?? [];
    const achado = lista.find((x) => x.site_token === beacon) ?? (lista.length === 1 ? lista[0] : null);
    if (achado?.site_tag) return achado.site_tag;
  } catch { /* segue com o valor dado */ }
  return beacon;
}

export async function site({ token, conta, tag, agora = Date.now() }) {
  const e = new Date(agora), s = new Date(agora - 7 * 86400000);
  const j = await pedir('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ query: GQL, variables: { acc: conta, tag, s: s.toISOString(), e: e.toISOString() } }) });
  if (j.errors?.length) throw new Error(JSON.stringify(j.errors).slice(0, 400));
  const a = j.data?.viewer?.accounts?.[0];
  if (!a) throw new Error('sem dados para a conta (permissão ou site tag)');
  return { carregamentos: a.total?.[0]?.count ?? 0, visitas: a.total?.[0]?.sum?.visits ?? 0, paginas: a.paginas.map((x) => [x.dimensions.requestPath, x.count]), origens: a.origens.map((x) => [x.dimensions.refererHost || '(direto)', x.count]) };
}

/** Comparação por formato (Reel vs carrossel/post) e recomendações simples, só com regras explícitas (sem inventar causas). */
export function porFormato(posts) {
  const g = {};
  for (const p of posts) { (g[p.formato ?? 'Carrossel/post'] ??= []).push(p.alcance); }
  return Object.entries(g).map(([formato, al]) => ({ formato, n: al.length, media: media(al), mediana: mediana(al) }));
}
export function recomendacoes({ ig, web, webErro }) {
  const R = [];
  const f = ig ? porFormato(ig.posts) : [];
  const reel = f.find((x) => x.formato === 'Reel'), post = f.find((x) => x.formato !== 'Reel');
  if (reel && post && reel.n >= 2 && post.n >= 2 && reel.media > 2 * Math.max(post.media, 1)) R.push(`Os Reels têm alcance médio ${fmt(reel.media)} contra ${fmt(post.media)} dos carrosséis: manter o ritmo de 3 Reels por semana e testar mais um (máx. 4).`);
  else if (reel && post && reel.n >= 2 && post.n >= 2) R.push('Os Reels ainda não se distinguem claramente dos carrosséis: manter o ritmo e comparar na próxima análise.');
  else R.push('Ainda há poucos Reels para comparar (mínimo 2 de cada formato): continuar a publicar.');
  if (ig && ig.cliquesLink7d === 0 && ig.visitasPerfil7d > 0) R.push('Há visitas ao perfil mas nenhum clique no link: rever a bio e a chamada para o site nos Reels.');
  if (webErro) R.push(`Analytics do site sem dados: ${webErro}`);
  else if (web && web.carregamentos === 0) R.push('Analytics do site a zero: confirmar que o beacon está a registar (pode demorar até 24 h) e que o token tem acesso à conta.');
  return R;
}

export function markdown({ ig, web, webErro, data }) {
  const L = [`## Crescimento: semana até ${data}`, ''];
  L.push('### Instagram (últimos 7 dias)');
  if (!ig) L.push('Sem dados (credenciais em falta).');
  else {
    L.push(`- Seguidores: **${fmt(ig.seguidores)}** (meta: 500)`, `- Alcance da conta: ${fmt(ig.alcance7d)} · visitas ao perfil: ${fmt(ig.visitasPerfil7d)} · cliques no link: ${fmt(ig.cliquesLink7d)}`);
    const al = ig.posts.map((p) => p.alcance);
    L.push(`- Alcance por publicação (últimas ${ig.posts.length}): média **${fmt(media(al))}**, mediana **${fmt(mediana(al))}** (meta: média ≥ 500 durante 4 semanas)`);
    L.push('', '| Formato | Publicações | Alcance médio | Mediana |', '|---|---:|---:|---:|', ...porFormato(ig.posts).map((x) => `| ${x.formato} | ${x.n} | ${fmt(x.media)} | ${fmt(x.mediana)} |`));
    L.push('', '| Data | Formato | Alcance | Visualizações | Guardados | Partilhas |', '|---|---|---:|---:|---:|---:|', ...ig.posts.map((p) => `| [${p.quando}](${p.link}) | ${p.formato ?? '—'} | ${fmt(p.alcance)} | ${fmt(p.visualizacoes)} | ${fmt(p.guardados)} | ${fmt(p.partilhas)} |`));
    if (ig.erros.length) L.push('', `Avisos: ${ig.erros.join('; ')}`);
  }
  L.push('', '### Site (Cloudflare Web Analytics, últimos 7 dias)');
  if (webErro) L.push(`Sem dados: ${webErro}`);
  else {
    L.push(`- Carregamentos de página: **${fmt(web.carregamentos)}** · visitas: **${fmt(web.visitas)}** (meta: ≥ 1000 visitantes por mês; visitas não são pessoas únicas)`, '', '| Página | Carregamentos |', '|---|---:|', ...web.paginas.map(([p, n]) => `| ${p} | ${fmt(n)} |`), '', '| Origem | Carregamentos |', '|---|---:|', ...web.origens.map(([p, n]) => `| ${p} | ${fmt(n)} |`));
  }
  L.push('', '### Ajustes sugeridos ao plano', ...recomendacoes({ ig, web, webErro }).map((r) => `- ${r}`));
  L.push('', '_Leitura: reach do Instagram é estimado e inclui as nossas visualizações; não decidir nada com menos de 4 semanas de dados._');
  return L.join('\n') + '\n';
}

/** Texto curto para o Telegram. */
export function resumoCurto({ ig, web, webErro, data }) {
  const L = [`📈 Crescimento (${data})`];
  if (ig) { const f = porFormato(ig.posts); L.push(`Instagram: ${fmt(ig.seguidores)} seguidores · alcance 7d ${fmt(ig.alcance7d)} · visitas ao perfil ${fmt(ig.visitasPerfil7d)} · cliques no link ${fmt(ig.cliquesLink7d)}`, ...f.map((x) => `• ${x.formato}: ${x.n} publ., alcance médio ${fmt(x.media)}`)); }
  L.push(web ? `Site: ${fmt(web.carregamentos)} carregamentos, ${fmt(web.visitas)} visitas (7d)` : `Site: sem dados (${webErro})`);
  L.push(...recomendacoes({ ig, web, webErro }).map((r) => `→ ${r}`));
  return L.join('\n') + '\n';
}

async function principal() {
  const env = process.env;
  const cfg = JSON.parse(readFileSync('apps/web/site.config.json', 'utf8'));
  const data = new Date().toISOString().slice(0, 10);
  const ig = env.IG_TOKEN && env.IG_USER ? await instagram({ token: env.IG_TOKEN, user: env.IG_USER }) : null;
  let web = null, webErro = null;
  try { web = await site({ token: env.CF_TOKEN, conta: env.CF_ACCOUNT, tag: await resolverSiteTag({ token: env.CF_TOKEN, conta: env.CF_ACCOUNT, beacon: cfg.WEB_ANALYTICS_TOKEN }) }); } catch (e) { webErro = e.message.replace(env.CF_TOKEN ?? '§', '***'); }
  const md = markdown({ ig, web, webErro, data });
  console.log(md);
  if (env.RESUMO_SAIDA) appendFileSync(env.RESUMO_SAIDA, resumoCurto({ ig, web, webErro, data }));
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, md);
  if (env.RELATORIO_SAIDA) appendFileSync(env.RELATORIO_SAIDA, md);
  if (webErro && !ig) process.exitCode = 1;
}
if (import.meta.url === `file://${process.argv[1]}`) await principal();
