// Constantes e valores por omissão partilhados (a fonte de verdade em runtime é a tabela `config`).
export const LEGISLATURA_MVP = 'XVII'; // decisão 2026-11-29: MVP só XVII; arquivo XVI e anteriores na fase 2

export const CONFIG_DEFAULTS = Object.freeze({
  justificacoes_ativas: '0',
  pref_politica_ativa: '0',
  ia_publica: '0',
  limiar_privacidade: '30',
  limiar_fiabilidade: '100',
  modo_sombra_fraude: '1',
  janela_edicao_s: '300',
  espera_apos_anular_s: '3600',
  instagram_max_dias: '30',
  instagram_min_votos: '100',
});

export const FOOTER_TEXT = 'Pulso Aberto · Um projeto TOP — Transparência e Opinião Pública';

// Ordem fixa dos grupos parlamentares no hemiciclo (esquerda → direita), igual no site e no Instagram.
// CONVENÇÃO, não fonte oficial da AR (ver 02-dados-AR/hemiciclo-xvii.json em /mnt/project-files e docs/hemiciclo-xvii.json).
// Rever no início de cada sessão legislativa.
export const ORDEM_PARTIDOS = Object.freeze(['BE', 'PCP', 'L', 'PAN', 'JPP', 'PS', 'PSD', 'IL', 'CDS-PP', 'CH']);

/** Ordena por ORDEM_PARTIDOS; desconhecidos no fim, por ordem alfabética. `chave` extrai o nome do partido. */
export function ordenarPartidos(lista, chave = (x) => x) {
  const pos = (x) => { const i = ORDEM_PARTIDOS.indexOf(chave(x)); return i < 0 ? Infinity : i; };
  return [...lista].sort((a, b) => pos(a) - pos(b) || String(chave(a)).localeCompare(String(chave(b)), 'pt'));
}

// Lugares por grupo parlamentar na XVII Legislatura (dados abertos da AR, confirmados a 2026-11-29).
export const LUGARES_XVII = Object.freeze({ PSD: 89, CH: 60, PS: 58, IL: 9, L: 6, PCP: 3, 'CDS-PP': 2, BE: 1, PAN: 1, JPP: 1 });
