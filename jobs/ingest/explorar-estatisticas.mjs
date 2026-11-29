// Exploração (temporária): descarrega a XVII, escreve um dataset "slim" para análise offline e um censo de campos.
import { writeFileSync, mkdirSync } from 'node:fs';
import { descobrirUrl, UA } from './src/descobrir.js';
import { normalizarIniciativa, PARTIDOS_CONHECIDOS, jsonDuplo } from './src/normalize.js';

const url = await descobrirUrl('XVII');
const res = await fetch(url, { headers: { 'user-agent': UA } });
if (!res.ok) throw new Error('HTTP ' + res.status);
const todos = JSON.parse(await res.text());
const gps = new Set(PARTIDOS_CONHECIDOS);
const ctx = { partidos: gps, representados: [...gps] };
mkdirSync('exploracao-estatisticas', { recursive: true });

// ---- censo de campos dos eventos e amostras
const cont = {}; const amostras = {};
const trunc = (v) => JSON.stringify(v)?.slice(0, 500);
for (const i of todos) for (const e of i.IniEventos ?? []) for (const [k, v] of Object.entries(e)) {
  const vazio = v == null || v === '' || (Array.isArray(v) && !v.length) || v === 'null' || v === '[]';
  cont[k] ??= { n: 0, naoVazio: 0 }; cont[k].n++;
  if (!vazio) { cont[k].naoVazio++; (amostras[k] ??= []).length < 2 && amostras[k].push(trunc(v)); }
}
const censoIni = {}; const amIni = {};
for (const i of todos) for (const [k, v] of Object.entries(i)) {
  if (k === 'IniEventos') continue;
  const vazio = v == null || v === '' || (Array.isArray(v) && !v.length);
  censoIni[k] ??= { n: 0, naoVazio: 0 }; censoIni[k].n++;
  if (!vazio) { censoIni[k].naoVazio++; (amIni[k] ??= []).length < 2 && amIni[k].push(trunc(v)); }
}
// chaves dentro de Votacao
const vk = {}; const vam = {};
for (const i of todos) for (const e of i.IniEventos ?? []) for (const v of e.Votacao ?? []) for (const [k, x] of Object.entries(v)) {
  vk[k] = (vk[k] ?? 0) + (x != null && x !== '' ? 1 : 0); if (x != null && x !== '' && (vam[k] ??= []).length < 3) vam[k].push(trunc(x));
}
// fases e comissões
const fases = {}; for (const i of todos) for (const e of i.IniEventos ?? []) fases[e.Fase] = (fases[e.Fase] ?? 0) + 1;
const comNomes = {};
for (const i of todos) for (const e of i.IniEventos ?? []) for (const c of jsonDuplo(e.Comissao) ?? []) { const k = `${c.IdComissao}|${(c.Nome ?? '').trim()}`; comNomes[k] = (comNomes[k] ?? 0) + 1; }
writeFileSync('exploracao-estatisticas/censo.json', JSON.stringify({ censoIni, amIni, censoEventos: cont, amostrasEventos: amostras, votacaoChaves: vk, votacaoAmostras: vam, fases, comissoes: comNomes }, null, 1));

// ---- dataset slim
const slim = todos.filter((i) => i.IniLeg === 'XVII').map((i) => {
  const n = normalizarIniciativa(i, ctx);
  return {
    id: n.ini.ini_id, nr: n.ini.numero, tipo: n.ini.tipo_cod, tipo_desc: n.ini.tipo_desc, sessao: n.ini.sessao,
    titulo: n.ini.titulo, autor_tipo: n.ini.autor_tipo,
    gps: (i.IniAutorGruposParlamentares ?? []).map((g) => g.GP),
    dep_gps: (i.IniAutorDeputados ?? []).map((d) => d.GP),
    outros: i.IniAutorOutros?.nome ?? null,
    entrada: n.ini.data_entrada, ultima: n.ini.data_ultima_fase, marco: n.ini.marco, decisao: n.ini.decisao, decisao_data: n.ini.decisao_data,
    regra: n.regra, vot_decisiva: n.ini.votacao_decisiva_id,
    texto_fmt: n.ini.url_texto_fmt, anexos: (i.IniAnexos ?? []).length, origem: (i.IniciativasOrigem ?? []).length, originadas: (i.IniciativasOriginadas ?? []).length,
    peticoes: (i.Peticoes ?? []).length,
    comissoes: [...new Set((i.IniEventos ?? []).flatMap((e) => (jsonDuplo(e.Comissao) ?? []).map((c) => `${c.IdComissao}|${(c.Nome ?? '').trim()}|${c.Competente ?? ''}`)))],
    fases: (i.IniEventos ?? []).map((e) => [e.Fase, (e.DataFase ?? '').slice(0, 10)]),
    votacoes: (i.IniEventos ?? []).flatMap((e) => (e.Votacao ?? []).map((v) => {
      const p = n.votacoes.find((x) => x.vot_id === String(v.id));
      const pp = n.votacoes_partido.filter((x) => x.vot_id === String(v.id)).map((x) => [x.partido, x.posicao, x.n_deputados]);
      return { id: String(v.id), fase: e.Fase, data: (v.data ?? '').slice(0, 10), res: v.resultado, un: v.unanime ?? null, parse: p?.parse_estado,
        ind: p?._individuais, desc: v.descricao ?? null, reuniao: v.reuniao ?? null, tr: v.tipoReuniao ?? null, aus: v.ausencias ?? null, pp };
    })),
  };
});
writeFileSync('exploracao-estatisticas/slim.json', JSON.stringify(slim));
console.log('slim', slim.length);
