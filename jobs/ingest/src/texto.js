/** Normaliza texto para comparação: minúsculas, sem acentos, espaços colapsados. */
export function norm(s) {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}
