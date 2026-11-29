CREATE TABLE voto (
  id INTEGER PRIMARY KEY, ini_id TEXT NOT NULL, vote_key BLOB NOT NULL, valor INT, texto TEXT,
  d_idade INT, d_residencia INT, d_genero INT, d_rendimento INT, d_pref INT,
  created_hour INT NOT NULL, janela_fecha INT, edit_used INT DEFAULT 0, retomar_apos INT,
  status TEXT NOT NULL DEFAULT 'counted', tier TEXT, net_class TEXT, ref_class TEXT, dwell_bucket TEXT, dev_age_bucket TEXT,
  concentrado INT DEFAULT 0,
  UNIQUE(ini_id, vote_key)
);
CREATE TABLE agregado (ini_id TEXT, dim TEXT, bucket INT, valor INT, tier TEXT, n INT NOT NULL, PRIMARY KEY(ini_id, dim, bucket, valor, tier));
CREATE TABLE cursor_job (nome TEXT PRIMARY KEY, valor INT NOT NULL);
