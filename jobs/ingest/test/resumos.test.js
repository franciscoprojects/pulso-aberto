import test from 'node:test';
import assert from 'node:assert/strict';
import { extrairResumo, extrairObjeto, extrairResolutiva, REGRA } from '../src/resumos/extrair.js';

const LEI = `Projeto de Lei n.º 37/XVII/1.ª
Exposição de motivos
O artigo 1.º da lei anterior previa muita coisa.
Assim, nos termos constitucionais, apresentam o seguinte projeto de lei:
Artigo 1.º
Objeto
A presente lei aprova o estatuto da Carreira Especial Técnico Secretário Clínico,
regulando as categorias, progressão e funções.
Artigo 2.º
Âmbito
Aplica-se a todos.`;

test('lei: copia o artigo 1.º (Objeto) sem o título, junta linhas e pára no artigo 2.º', () => {
  const r = extrairResumo(LEI, 'Projeto de Lei');
  assert.equal(r.tipo, 'objeto'); assert.equal(r.regra, REGRA);
  assert.equal(r.texto, 'A presente lei aprova o estatuto da Carreira Especial Técnico Secretário Clínico, regulando as categorias, progressão e funções.');
  assert.equal(r.truncado, false);
});
test('lei: "Artigo 1.º Objeto" na mesma linha e menção solta a "artigo 1.º" no corpo não conta', () => {
  const t = 'Considerando o artigo 1.º da Constituição\nArtigo 1.º Objeto\nA presente lei procede à primeira alteração da Lei n.º 37/2024, de 7 de agosto.\nArtigo 2.º\nX';
  assert.match(extrairObjeto(t).texto, /^A presente lei procede à primeira alteração/);
});
test('lei sem artigo 1.º reconhecível → null (nunca inventa)', () => {
  assert.equal(extrairResumo('Texto qualquer sem articulado.', 'Projeto de Lei'), null);
});
test('resolução com dois pontos: copia as alíneas até à data/local', () => {
  const t = 'Assim, a Assembleia da República resolve, nos termos do n.º 5 do artigo 166.º da Constituição da República Portuguesa:\na) Reafirmar o seu compromisso de eliminar subsídios;\nb) Recomendar ao Governo que avalie.\nPalácio de São Bento, 3 de junho de 2025';
  const r = extrairResumo(t, 'Projeto de Resolução');
  assert.equal(r.tipo, 'resolutiva');
  assert.equal(r.texto, 'a) Reafirmar o seu compromisso de eliminar subsídios; b) Recomendar ao Governo que avalie.');
});
test('resolução sem dois pontos (entre aspas): copia o dispositivo', () => {
  const t = 'o seguinte projeto de resolução: “A Assembleia da República resolve, nos termos da alínea b) do artigo 163.º e do n.º 5 do artigo 166.º da Constituição, dar assentimento à deslocação de Sua Excelência o Presidente da República a Roma, nos dias 17 e 18 de maio.” Palácio de São Bento, 3 de junho de 2025.';
  const r = extrairResumo(t, 'Projeto de Resolução');
  assert.equal(r.texto, '[…] dar assentimento à deslocação de Sua Excelência o Presidente da República a Roma, nos dias 17 e 18 de maio.');
});
test('tipos que não são lei nem resolução → null; textos longos são cortados com marca […]', () => {
  assert.equal(extrairResumo(LEI, 'Apreciação Parlamentar'), null);
  const longo = `Artigo 1.º\nObjeto\nA presente lei ${'estabelece regras muito detalhadas. '.repeat(60)}\nArtigo 2.º\nx`;
  const r = extrairResumo(longo, 'Proposta de Lei'); assert.equal(r.truncado, true); assert.match(r.texto, /\[…\]$/); assert.ok(r.texto.length <= 920);
});
test('resolução que "recomenda ao Governo que:" (com rodapé de página no meio)', () => {
  const t = 'Projeto de Resolução n.º 64/XVII\nRecomenda ao Governo a adoção de medidas\nExposição de motivos: x.\nNestes termos, a deputada do Bloco de Esquerda propõe que a Assembleia da República recomende ao Governo que:\nAssembleia da República - Palácio de S. Bento - 1249-068 Lisboa - Telefone: 21 391 7592 - Fax: 21 391 7459 Email: bloco.esquerda@be.parlamento.pt - http://www.beparlamento.net/\n1 – Negocie e acorde com as farmácias um novo modelo;\n2 – Reveja a portaria.\nPalácio de S. Bento, 12 de junho de 2025';
  const r = extrairResumo(t, 'Projeto de Resolução');
  assert.equal(r.texto, '1 – Negocie e acorde com as farmácias um novo modelo; 2 – Reveja a portaria.');
});
test('o título "Recomenda ao Governo…" não é tomado pela parte resolutiva', () => {
  assert.equal(extrairResumo('Recomenda ao Governo a adoção de medidas para melhorar o acesso\nExposição de motivos: O acesso é importante.', 'Projeto de Resolução'), null);
});
test('rodapés de outros grupos parlamentares (morada, email, telefone) não entram no texto', () => {
  const t = 'a Assembleia da República recomende ao Governo que:\nPalácio de São Bento, 1249-068 Lisboa | gabinete@cds.parlamento.pt | (+351) 213 917 587\nEstude formas de eliminar o ónus financeiro.\nPalácio de São Bento, 3 de junho de 2025';
  assert.equal(extrairResumo(t, 'Projeto de Resolução').texto, 'Estude formas de eliminar o ónus financeiro.');
  const t2 = 'resolve, nos termos do n.º 5 do artigo 166.º da Constituição, que a Comissão Permanente é composta por 46 Deputados.\nPalácio de São Bento, 3 de junho de 2025';
  assert.equal(extrairResumo(t2, 'Projeto de Resolução').texto, '[…] que a Comissão Permanente é composta por 46 Deputados.');
});
