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
