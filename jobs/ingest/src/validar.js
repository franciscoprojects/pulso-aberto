/**
 * Circuit breaker (plano 6.1, passo 4). Devolve a lista de motivos para NÃO escrever; vazia = ok.
 * @param {{n:number, maxDataFase:string|null, semChave:number}} novo
 * @param {{n_total:number, max_data_fase:string|null}|null} anterior
 */
export function validarAntesDePublicar(novo, anterior) {
  const motivos = [];
  if (novo.n === 0) motivos.push('ficheiro sem iniciativas');
  if (novo.semChave > 0) motivos.push(`${novo.semChave} iniciativas sem IniId/eventos`);
  if (anterior) {
    if (novo.n < anterior.n_total * 0.98) motivos.push(`iniciativas ${novo.n} < 98% do anterior (${anterior.n_total})`);
    if (anterior.max_data_fase && novo.maxDataFase && novo.maxDataFase < anterior.max_data_fase) {
      motivos.push(`max(DataFase) recuou: ${novo.maxDataFase} < ${anterior.max_data_fase}`);
    }
  }
  return motivos;
}
