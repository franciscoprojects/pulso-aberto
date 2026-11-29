-- Requisitos jurídicos (07-juridico): modo eleitoral.
CREATE TABLE periodo_eleitoral (
  id INTEGER PRIMARY KEY, tipo TEXT NOT NULL, ambito TEXT NOT NULL,
  inicio_campanha TEXT NOT NULL,   -- ISO UTC
  fecho_urnas TEXT NOT NULL,       -- ISO UTC (último fecho, se houver fusos)
  fonte_url TEXT NOT NULL, criado_em INT NOT NULL
);
