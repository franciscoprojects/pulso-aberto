-- Visualizações por proposta (amostradas, agregadas por hora; sem identificadores).
CREATE TABLE visualizacao_hora (ini_id TEXT NOT NULL, hora INT NOT NULL, n INT NOT NULL, PRIMARY KEY (ini_id, hora)) WITHOUT ROWID;
-- Visitas ao site nos últimos minutos: anel de 10 posições (minuto % 10). Uma escrita por visita amostrada, sem apagar linhas.
CREATE TABLE visita_slot (slot INT PRIMARY KEY, minuto INT NOT NULL, n INT NOT NULL);
INSERT OR IGNORE INTO config(chave, valor) VALUES
  ('visitas_ativas','0'),('visualizacoes_ativas','0'),
  ('amostragem_visitas','10'),('teto_escritas_visitas_dia','10000');
