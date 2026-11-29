// Resumo oficial EXTRATIVO: copia, sem alterar o sentido nem reescrever, o trecho do documento oficial que diz
// o que a iniciativa determina. Nunca gera texto novo. Se não encontrar, devolve null (campo "indisponível").
export const REGRA = 2;
const MAX = 900;

const RODAPE = /Assembleia da República\s*[-–]\s*Palácio de S(?:ão|\.)\s*Bento[^@]{0,140}?@\S+(?:\s*[-–]\s*\S+)?/g;
const RODAPE2 = /Palácio de S(?:ão|\.)\s*Bento[^@]{0,200}?(?:@|www\.)\S+(?:\s*[|-]?\s*(?:\(\+351\)\s*)?\d[\d ]{7,14}\d)?/g;
const limpar = (s) => s.replace(RODAPE, ' ').replace(RODAPE2, ' ').replace(/\u00ad/g, '').replace(/\s+/g, ' ').trim();
/** Corta em fim de frase (ou, se não houver, na última palavra) e marca o corte. */
function cortar(s0) {
  const s = /^[a-zà-ú](?!\))/.test(s0) ? `[…] ${s0}` : s0; // começa a meio de uma frase
  if (s.length <= MAX) return { texto: s, truncado: false };
  const parte = s.slice(0, MAX); const f = Math.max(parte.lastIndexOf('. '), parte.lastIndexOf('; '), parte.lastIndexOf(': '));
  return { texto: `${(f > MAX * 0.5 ? parte.slice(0, f + 1) : parte.slice(0, parte.lastIndexOf(' ')))} […]`, truncado: true };
}
const ehLei = (tipoDesc) => /\blei\b/i.test(tipoDesc);
const ehResolucao = (tipoDesc) => /resolu/i.test(tipoDesc);

/** Artigo 1.º (Objeto) de um projeto/proposta de lei. */
export function extrairObjeto(texto) {
  const linhas = texto.replace(/\f/g, '\n').split('\n').map((l) => l.trim()).filter((l) => l !== '');
  const reA1 = /^Artigo\s+1\.?\s*[º°o]\.?(?:\s*[-–—:]?\s*(.{0,40}))?$/;
  const reA2 = /^Artigo\s+2\.?\s*[º°o](?![\p{L}\d])/u;
  for (let i = 0; i < linhas.length; i++) {
    const m = linhas[i].match(reA1); if (!m) continue;
    let j = i + 1; const corpo = [];
    // epígrafe ("Objeto") na mesma linha ou numa linha curta própria
    if (!m[1] && linhas[j] && linhas[j].length <= 40 && !/[.:;]$/.test(linhas[j]) && /^\(?(Objeto|Objecto|Âmbito|Aprova[çc][ãa]o)/i.test(linhas[j].replace(/^\(/, ''))) j++;
    for (; j < linhas.length && !reA2.test(linhas[j]); j++) corpo.push(linhas[j]);
    const t = limpar(corpo.join(' '));
    if (t.length >= 25 && /\b(presente|lei|diploma|regime|procede|aprova|estabelece|altera)\b/i.test(t.slice(0, 160))) return cortar(t);
  }
  return null;
}

/** Parte resolutiva de um projeto/proposta de resolução. */
export function extrairResolutiva(texto) {
  const t = limpar(texto.replace(/\f/g, ' '));
  const fim = '(?=\\s*(?:Palácio de S(?:ão|\\.)\\s*Bento,?\\s+\\d|Assembleia da República,?\\s+\\d|Os Deputados|As Deputadas|O Deputado|A Deputada|[A-ZÁÉÍÓÚ][^.]{0,40},\\s+\\d{1,2}\\s+de\\s+\\w+\\s+de\\s+20\\d\\d)|$)';
  const com2pontos = new RegExp(`resolve,?\\s+(?:nos\\s+termos|ao\\s+abrigo)[^:]{0,320}?(?:Constitui[çc][ãa]o(?:\\s+da\\s+Rep[úu]blica(?:\\s+Portuguesa)?)?)[^:]{0,100}?:\\s*(.{25,}?)${fim}`, 'is');
  const semPontos = new RegExp(`resolve,?\\s+nos\\s+termos[^,]{0,260}?Constitui[^,]{0,80},\\s*(.{25,}?)${fim}`, 'is');
  const recomenda = new RegExp(`Assembleia da República[^:;]{0,260}?\\b(?:recomend[ae]|exorta|insta)\\b[^:;]{0,120}?\\bque\\b[:,]?\\s*(.{25,}?)${fim}`, 'is');
  for (const re of [com2pontos, semPontos, recomenda]) {
    const m = t.match(re);
    if (m) { const x = m[1].replace(/^[“"]\s*/, '').replace(/\s*[”"]\s*$/, ''); if (x.length >= 25) return cortar(x); }
  }
  return null;
}

/** @returns {{tipo:'objeto'|'resolutiva', texto:string, truncado:boolean, regra:number}|null} */
export function extrairResumo(texto, tipoDesc) {
  let r = null; let tipo = null;
  if (ehLei(tipoDesc)) { r = extrairObjeto(texto); tipo = 'objeto'; }
  else if (ehResolucao(tipoDesc)) { r = extrairResolutiva(texto); tipo = 'resolutiva'; }
  return r ? { tipo, texto: r.texto, truncado: r.truncado, regra: REGRA } : null;
}
