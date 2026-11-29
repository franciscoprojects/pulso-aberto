// Gera uma amostra real (≈12 iniciativas) para o protótipo. Só leitura; imprime JSON entre marcadores.
import { createHash } from 'node:crypto';
import { LEGISLATURA_MVP } from '@pulso/shared';
import { descobrirUrl, paginaLegislatura, UA } from './src/descobrir.js';
import { normalizarIniciativa, PARTIDOS_CONHECIDOS } from './src/normalize.js';

const leg = LEGISLATURA_MVP;
const url = await descobrirUrl(leg);
const buf = Buffer.from(await (await fetch(url, { headers: { 'user-agent': UA } })).arrayBuffer());
const todos = JSON.parse(buf.toString('utf8')).filter((i) => i.IniLeg === leg);
const gps = new Set(PARTIDOS_CONHECIDOS);
for (const i of todos) for (const g of i.IniAutorGruposParlamentares ?? []) if (g.GP) gps.add(g.GP);
const ctx = { partidos: gps, representados: [...gps] };
const N = todos.map((raw) => ({ raw, n: normalizarIniciativa(raw, ctx) }));

const dividido = (n) => { const por = {}; for (const l of n.votacoes_partido.filter((x) => x.vot_id === n.ini.votacao_decisiva_id)) (por[l.partido] ??= new Set()).add(l.posicao + (l.n_deputados ? '#' : '')); return Object.values(por).some((s) => s.size > 1); };
const decisiva = (n) => n.votacoes.find((v) => v.vot_id === n.ini.votacao_decisiva_id);
const recente = (a, b) => (b.n.ini.data_ultima_fase ?? '').localeCompare(a.n.ini.data_ultima_fase ?? '');
const gp = (x, sigla) => x.raw.IniAutorGruposParlamentares?.some((g) => g.GP === sigla);

const criterios = [
  ['em curso, Projeto de Lei, em debate', (x) => x.n.ini.marco === 'debate' && x.n.ini.tipo_desc === 'Projeto de Lei'],
  ['aprovada e publicada, Proposta de Lei do Governo', (x) => x.n.ini.decisao === 'aprovada' && x.n.ini.marco === 'publicada' && x.n.ini.tipo_desc === 'Proposta de Lei' && x.n.ini.autor_tipo === 'GOVERNO'],
  ['aprovada só na generalidade (em curso)', (x) => x.n.regra === 'R5' && x.n.ini.tipo_desc === 'Projeto de Lei'],
  ['rejeitada na generalidade, Projeto de Lei', (x) => x.n.regra === 'R4' && x.n.ini.tipo_desc === 'Projeto de Lei'],
  ['rejeitada, Projeto de Resolução', (x) => x.n.ini.decisao === 'rejeitada' && x.n.ini.tipo_desc === 'Projeto de Resolução'],
  ['aprovada, Projeto de Resolução', (x) => x.n.ini.decisao === 'aprovada' && x.n.ini.tipo_desc === 'Projeto de Resolução'],
  ['retirada', (x) => x.n.ini.decisao === 'retirada'],
  ['sem texto publicado', (x) => !x.n.ini.url_texto && x.n.ini.publicada_no_site],
  ['voto dividido dentro de um partido', (x) => dividido(x.n)],
  ['votação unânime (inferida, sem detalhe)', (x) => decisiva(x.n)?.parse_estado === 'inferido_unanime'],
  ['autor Governo, em curso', (x) => x.n.ini.autor_tipo === 'GOVERNO' && x.n.ini.decisao === null],
  ['autor PAN, qualquer estado', (x) => gp(x, 'PAN')],
  ['autor CH, qualquer estado', (x) => gp(x, 'CH')],
];
const usados = new Set();
const escolhidas = [];
for (const [motivo, f] of criterios) {
  const x = N.filter((y) => !usados.has(y.n.ini.ini_id) && f(y)).sort(recente)[0];
  if (x) { usados.add(x.n.ini.ini_id); escolhidas.push({ motivo, x }); } else escolhidas.push({ motivo, x: null });
}

const ficha = ({ motivo, x }) => {
  if (!x) return { motivo, encontrada: false };
  const { ini, comissao } = x.n; const v = decisiva(x.n);
  const lin = v ? x.n.votacoes_partido.filter((l) => l.vot_id === v.vot_id) : [];
  const porPartido = {};
  for (const l of lin) (porPartido[l.partido] ??= []).push(l);
  return {
    motivo, ini_id: ini.ini_id, tipo: ini.tipo_desc, numero: ini.numero, titulo: ini.titulo,
    sessao_legislativa: ini.sessao,
    autores: { tipo: ini.autor_tipo, grupos_parlamentares: x.raw.IniAutorGruposParlamentares?.map((g) => g.GP) ?? [], outro: x.raw.IniAutorOutros?.nome ?? null },
    data_entrada: ini.data_entrada,
    fase_atual: { fase: ini.fase_atual, data: ini.data_ultima_fase },
    estado_derivado: { marco: ini.marco, decisao: ini.decisao, decisao_data: ini.decisao_data, regra: x.n.regra },
    comissao_competente: comissao,
    texto: { url: ini.url_texto, formato: ini.url_texto_fmt },
    votacao_decisiva: v ? {
      vot_id: v.vot_id, fase: v.fase, data: v.data, resultado: v.resultado, unanime: !!v.unanime, parse_estado: v.parse_estado,
      partidos: Object.entries(porPartido).map(([partido, ls]) => ({ partido, posicoes: ls.map((l) => ({ posicao: l.posicao, n_deputados: l.n_deputados, inferido: !!l.inferido })), dividido: ls.length > 1 || ls.some((l) => l.n_deputados != null) })),
      deputados_individuais_nao_contados: v._individuais,
    } : null,
  };
};

const sha256 = createHash('sha256').update(buf).digest('hex');
const maxData = N.map((x) => x.n.ini.data_ultima_fase).filter(Boolean).sort().pop();
const saida = {
  _fontes: 'Dados abertos da Assembleia da República (IniciativasXVII_json). Campos "estado_derivado" e "fase_atual" são derivados por regras do Pulso Aberto; "comissao_competente" é o campo Comissao da AR com Competente=S; nada é estimado.',
  ingestao: { gerada_em: new Date().toISOString(), total_iniciativas: todos.length, max_data_fase: maxData, sha256_ficheiro: sha256, legislatura: leg, pagina_origem: 'https://www.parlamento.pt/Cidadania/Paginas/DAIniciativas.aspx' },
  iniciativas: escolhidas.map(ficha),
};

// Composição da AR: procurar ficheiros abertos associados à legislatura.
const { html, url: urlLeg } = await paginaLegislatura(leg);
const ficheiros = [...new Set([...html.matchAll(/fich=([A-Za-z0-9_.\-]+)/g)].map((m) => m[1]))];
saida.ficheiros_abertos_da_legislatura = ficheiros;

console.log('=====AMOSTRA_INICIO=====');
console.log(JSON.stringify(saida));
console.log('=====AMOSTRA_FIM=====');
