-- Ficha da proposta e filtros (07-ficha-e-filtros). Cada metadado guarda valor, origem e estado explícito.
CREATE TABLE tema (id TEXT PRIMARY KEY, nome TEXT NOT NULL, ativo INT DEFAULT 1);
CREATE TABLE comissao (id TEXT PRIMARY KEY, nome TEXT NOT NULL);

ALTER TABLE iniciativa ADD COLUMN fase_atual TEXT;                 -- derivado: última fase
ALTER TABLE iniciativa ADD COLUMN comissao_id TEXT;                -- AR: comissão competente (Competente='S'); NULL se não houver
ALTER TABLE iniciativa ADD COLUMN regras_versao INT DEFAULT 1;     -- versão das regras de derivação
-- Tema: nunca inventado em silêncio; origem visível.
ALTER TABLE iniciativa ADD COLUMN tema_id TEXT;                    -- NULL = "sem tema atribuído"
ALTER TABLE iniciativa ADD COLUMN tema_origem TEXT;                -- automatico|comissao|manual
ALTER TABLE iniciativa ADD COLUMN tema_revisao TEXT;               -- automatico|revisto
-- Orçamento: três estados, nunca um valor estimado por nós.
ALTER TABLE iniciativa ADD COLUMN orcamento_estado TEXT NOT NULL DEFAULT 'nao_avaliado'; -- nao_avaliado|valor_indicado|sem_impacto_declarado
ALTER TABLE iniciativa ADD COLUMN orcamento_valor REAL;
ALTER TABLE iniciativa ADD COLUMN orcamento_unidade TEXT;
ALTER TABLE iniciativa ADD COLUMN orcamento_fonte_url TEXT;
ALTER TABLE iniciativa ADD COLUMN orcamento_trecho TEXT;
ALTER TABLE iniciativa ADD COLUMN orcamento_revisao TEXT;
