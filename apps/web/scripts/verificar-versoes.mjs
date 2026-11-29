// Uso: node scripts/verificar-versoes.mjs            -> verifica (falha com código 1 se houver incoerências)
//      node scripts/verificar-versoes.mjs --atualizar   -> regista o conteúdo atual nas versões novas
//      node scripts/verificar-versoes.mjs --inicializar -> cria/recria o lock (só na primeira vez)
import { verificar, atualizar } from './lib-versoes.mjs';
const a = process.argv.slice(2);
if (a.includes('--atualizar') || a.includes('--inicializar')) {
  const erros = atualizar('.', { inicializar: a.includes('--inicializar') });
  if (erros.length) { console.error('Não foi possível atualizar:\n- ' + erros.join('\n- ')); process.exit(1); }
  console.log('versoes.lock.json atualizado');
}
const erros = verificar('.');
if (erros.length) { console.error('Verificação de versões FALHOU:\n- ' + erros.join('\n- ')); process.exit(1); }
console.log('versões coerentes');
