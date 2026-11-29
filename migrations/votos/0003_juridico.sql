-- Versão do consentimento aceite em cada voto (texto legal vigente no momento).
ALTER TABLE voto ADD COLUMN consent_version TEXT;
-- Moderação de clusters de IA sem revisão humana.
CREATE TABLE bloqueio_termo (termo TEXT PRIMARY KEY, motivo TEXT);                 -- lista de bloqueio (nomes, insultos)
CREATE TABLE cluster_reporte (id INTEGER PRIMARY KEY, cluster_id INT NOT NULL, quando INT NOT NULL, motivo TEXT); -- botão "reportar"
INSERT OR IGNORE INTO config(chave, valor) VALUES
  ('modo_eleitoral_override','auto'),          -- auto|on|off (override manual sem deploy)
  ('consent_version','2026-11-29.0'),
  ('idade_minima','16'),                        -- regra do projeto; a lei fixa 13
  ('retencao_texto_bruto_dias','90'),           -- após o último voto da proposta
  ('cluster_min_textos','20'),                  -- valor provisório; rever com dados
  ('aviso_ia_cluster','Gerado por IA, sem revisão humana');
