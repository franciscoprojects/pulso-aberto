#!/usr/bin/env bash
# Spike 0.2: medir linhas escritas por voto, atomicidade do UPDATE condicional e agregação em lote no D1.
set -euo pipefail
DB=pulso-spike
W="npx --yes wrangler@4"
out=/tmp/spike; mkdir -p $out
$W d1 delete $DB -y >/dev/null 2>&1 || true
$W d1 create $DB >/dev/null
trap '$W d1 delete $DB -y >/dev/null 2>&1 || true' EXIT
$W d1 execute $DB --remote --file jobs/spikes/d1-schema.sql >/dev/null
rw() { jq -c '[.[].meta | {rows_read, rows_written, changes}]'; }
now=$(date +%s); hour=$((now/3600*3600))

echo "== 1) INSERT de 1 voto (sem texto)"
$W d1 execute $DB --remote --json --command "INSERT INTO voto(ini_id,vote_key,valor,d_idade,d_genero,created_hour,janela_fecha) VALUES ('I1', x'0001', 4, 2, 1, $hour, $((now+300)))" | rw
echo "== 2) INSERT de 1 voto (com texto de 300 chars e demografia completa)"
t=$(printf 'x%.0s' $(seq 1 300))
$W d1 execute $DB --remote --json --command "INSERT INTO voto(ini_id,vote_key,valor,texto,d_idade,d_residencia,d_genero,d_rendimento,d_pref,created_hour,janela_fecha,tier) VALUES ('I1', x'0002', 2, '$t', 2,1,1,3,4, $hour, $((now+300)), 'A')" | rw
echo "== 3) UPDATE condicional (edicao) 1a vez"
Q="UPDATE voto SET valor=5, edit_used=1 WHERE ini_id='I1' AND vote_key=x'0001' AND edit_used=0 AND janela_fecha>$now AND status='counted'"
$W d1 execute $DB --remote --json --command "$Q" | rw
echo "== 4) mesmo UPDATE 2a vez (deve afetar 0)"
$W d1 execute $DB --remote --json --command "$Q" | rw
echo "== 5) Concorrencia: 2 UPDATEs em paralelo sobre voto ainda nao editado"
Q2="UPDATE voto SET valor=1, edit_used=1 WHERE ini_id='I1' AND vote_key=x'0002' AND edit_used=0"
( $W d1 execute $DB --remote --json --command "$Q2" | jq -c '[.[].meta.changes]' > $out/a.json ) &
( $W d1 execute $DB --remote --json --command "$Q2" | jq -c '[.[].meta.changes]' > $out/b.json ) &
wait; echo "A=$(cat $out/a.json) B=$(cat $out/b.json)  (esperado: exatamente um com [1])"
echo "== 6) Lote de 200 votos num unico execute (custo por voto)"
python3 - <<PY > $out/bulk.sql
import os
for i in range(200):
    print(f"INSERT INTO voto(ini_id,vote_key,valor,d_idade,d_genero,created_hour,janela_fecha) VALUES ('I{i%5}', x'{i+100:08x}', {1+i%5}, {i%6}, {i%3}, $hour, $((now+300)));")
PY
$W d1 execute $DB --remote --json --file $out/bulk.sql > $out/bulk.out 2>&1 || true; head -c 600 $out/bulk.out; echo; $W d1 execute $DB --remote --json --command "SELECT count(*) AS n FROM voto" | jq -c '.[0].results'
echo "== 7) Agregacao: 200 contadores com upsert num lote"
python3 - <<PY > $out/agg.sql
for i in range(200):
    print(f"INSERT INTO agregado(ini_id,dim,bucket,valor,tier,n) VALUES ('I{i%5}','idade',{i%6},{1+i%5},'A',1) ON CONFLICT(ini_id,dim,bucket,valor,tier) DO UPDATE SET n=n+1;")
PY
$W d1 execute $DB --remote --json --file $out/agg.sql > $out/agg.out 2>&1 || true; head -c 600 $out/agg.out; echo; $W d1 execute $DB --remote --json --command "SELECT count(*) AS n, sum(n) AS soma FROM agregado" | jq -c '.[0].results'
echo "== 8) Marcar 200 votos como fechados (UPDATE em lote por faixa de id)"
$W d1 execute $DB --remote --json --command "UPDATE voto SET janela_fecha=NULL, texto=NULL WHERE id>2 AND id<=202" | rw
