CREATE TABLE partido (sigla TEXT PRIMARY KEY, nome TEXT, tipo TEXT CHECK(tipo IN ('GP','OUTRO')), ativo INT DEFAULT 1);

CREATE TABLE iniciativa (
  ini_id TEXT PRIMARY KEY,            -- IniId da AR
  leg TEXT NOT NULL, numero TEXT, tipo_cod TEXT NOT NULL, tipo_desc TEXT NOT NULL,
  sessao INT, titulo TEXT NOT NULL,
  url_texto TEXT, url_texto_fmt TEXT,     -- 'pdf'|'docx'|'doc'|NULL
  autor_tipo TEXT NOT NULL,               -- GP|GOVERNO|PAR|REGIAO|COMISSAO|CIDADAOS|DEPUTADOS
  data_entrada TEXT, data_ultima_fase TEXT,
  marco TEXT NOT NULL,                    -- ver 6.2
  decisao TEXT,                           -- aprovada|rejeitada|retirada|prejudicada|NULL
  decisao_data TEXT, votacao_decisiva_id TEXT,
  publicada_no_site INT DEFAULT 1,        -- política de tipos a publicar
  hash_norm TEXT NOT NULL, atualizada_em INT NOT NULL
);
CREATE TABLE iniciativa_autor (ini_id TEXT, tipo TEXT, sigla TEXT, nome TEXT, PRIMARY KEY(ini_id,tipo,sigla,nome));
CREATE TABLE fase (ini_id TEXT, evt_id TEXT, fase TEXT, codigo_fase TEXT, data TEXT, ordem INT, PRIMARY KEY(ini_id,evt_id));
CREATE TABLE votacao_ar (
  vot_id TEXT PRIMARY KEY, ini_id TEXT NOT NULL, evt_id TEXT, fase TEXT, data TEXT,
  resultado TEXT,                          -- Aprovado|Rejeitado|Prejudicado
  unanime INT, detalhe_raw TEXT,           -- raw sempre guardado
  parse_estado TEXT NOT NULL               -- ok|inferido_unanime|sem_dados|falha
);
CREATE TABLE votacao_partido (
  vot_id TEXT, partido TEXT, posicao TEXT CHECK(posicao IN ('favor','contra','abstencao','ausente')),
  n_deputados INT,                         -- NULL = bancada; N = só N deputados (prefixo "N-")
  inferido INT DEFAULT 0, PRIMARY KEY(vot_id,partido,posicao)
);
CREATE TABLE ingest_run (id INTEGER PRIMARY KEY, inicio INT, fim INT, sha256 TEXT, n_total INT, n_novas INT, n_alteradas INT, max_data_fase TEXT, estado TEXT, erro TEXT);
CREATE INDEX idx_ini_leg_marco ON iniciativa(leg, marco);
CREATE INDEX idx_ini_publicada ON iniciativa(publicada_no_site, data_ultima_fase);
CREATE INDEX idx_fase_ini ON fase(ini_id, ordem);
CREATE INDEX idx_votacao_ini ON votacao_ar(ini_id);
