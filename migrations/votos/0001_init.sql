CREATE TABLE voto (
  id INTEGER PRIMARY KEY, ini_id TEXT NOT NULL, vote_key BLOB NOT NULL,   -- HMAC(K_vote, device_id||ini_id)
  valor INT CHECK(valor BETWEEN 1 AND 5),                                  -- NULL se anulado
  texto TEXT,                                                              -- só durante a janela; passa a `justificacao` ao fechar
  d_idade INT, d_residencia INT, d_genero INT, d_rendimento INT, d_pref INT,   -- 0 = prefiro não dizer
  created_hour INT NOT NULL,                                               -- hora truncada
  janela_fecha INT, edit_used INT DEFAULT 0, retomar_apos INT,                               -- janela_fecha NULL após fecho
  status TEXT NOT NULL DEFAULT 'counted' CHECK(status IN ('counted','quarantined','withdrawn')),
  tier TEXT, net_class TEXT, ref_class TEXT, dwell_bucket TEXT, dev_age_bucket TEXT,
  concentrado INT DEFAULT 0,
  UNIQUE(ini_id, vote_key)
);
CREATE TABLE justificacao (            -- sem ligação ao voto nem hora precisa
  id INTEGER PRIMARY KEY, ini_id TEXT NOT NULL, valor INT NOT NULL, texto TEXT NOT NULL,
  lang TEXT, status TEXT DEFAULT 'pending', flags TEXT, dia TEXT NOT NULL
);
CREATE TABLE agregado (
  ini_id TEXT, dim TEXT, bucket INT, valor INT, tier TEXT, n INT NOT NULL,
  PRIMARY KEY(ini_id, dim, bucket, valor, tier)     -- dim: total|idade|residencia|genero|rendimento|pref
);
CREATE TABLE cursor_job (nome TEXT PRIMARY KEY, valor INT NOT NULL);
CREATE TABLE emissao_contador (chave BLOB, dia TEXT, n INT, PRIMARY KEY(chave,dia));   -- chave = HMAC(salt_do_dia, prefixo_rede)
CREATE TABLE cluster_run (id INTEGER PRIMARY KEY, ini_id TEXT, valor INT, algo TEXT, params TEXT, n_validas INT, n_agrupadas INT, modelo_emb TEXT, criado INT, publicado INT DEFAULT 0);
CREATE TABLE cluster (id INTEGER PRIMARY KEY, run_id INT, rank INT, tamanho INT, pct REAL, rotulo TEXT, resumo TEXT, modelo_rotulo TEXT, prompt_versao TEXT, coesao REAL, centroide BLOB);
CREATE TABLE sinal_hora (ini_id TEXT, hora INT, s1 REAL, s2 REAL, s3 REAL, s4 REAL, s5 REAL, s6 REAL, PRIMARY KEY(ini_id,hora));
CREATE TABLE auditoria (id INTEGER PRIMARY KEY, quando INT, ini_id TEXT, acao TEXT, motivo TEXT, n_votos INT);
CREATE TABLE metrica_hora (hora INT, nome TEXT, valor REAL, PRIMARY KEY(hora,nome));
CREATE TABLE config (chave TEXT PRIMARY KEY, valor TEXT);   -- feature flags e limiares (30, 100, modo sombra)
CREATE INDEX idx_justificacao_ini ON justificacao(ini_id, valor, status);
INSERT INTO config(chave, valor) VALUES
  ('justificacoes_ativas','0'),('pref_politica_ativa','0'),('ia_publica','0'),
  ('limiar_privacidade','30'),('limiar_fiabilidade','100'),('modo_sombra_fraude','1'),
  ('janela_edicao_s','300'),('espera_apos_anular_s','3600'),
  ('instagram_max_dias','30'),('instagram_min_votos','100');
