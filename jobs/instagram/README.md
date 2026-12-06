# Instagram (Fase A): ronda diária automática

- `src/selecao.mjs`: regra editorial (funções puras, testadas). Fonte da regra: `04-instagram/automacao-editorial.md` (pasta TOP).
- `src/cartoes.mjs`: gera os cartões JPEG (1080x1350), legenda e alt text. Fontes Inter embutidas (resultado igual em qualquer máquina).
- `diario.mjs`: lê os dados do site, consulta a conta (limites e duplicados), decide e gera o pacote em `assets/posts/<data>-<id>/`.
- `auto.json`: interruptor. `"ativo": false` = ensaio (só gera); `true` = publica; `"auto"` = publica só quando todas as `paginas_obrigatorias` do site responderem 200 (ativação em cadeia com a Fase A). `modo_eleitoral: true` = nunca publica.
- Workflow: `.github/workflows/instagram-diario.yml` (dias úteis 09:00 UTC). Falhas abrem uma issue.
- Idempotência: duplicados detetados pela legenda na conta e pelos `meta.json` dos pacotes já guardados.
- Ensaio manual: Actions → instagram-diario → Run workflow (opcional `hoje`), o pacote fica no artefacto `pacote-instagram`.

## Reels (só manual)
- Pacote: `assets/reels/<nome>/` com `reel.mp4` (9:16, 3–90 s, ≤ 100 MB) e `legenda.txt`. Piloto: `assets/reels/piloto-partidos-em-numeros/` (rascunho técnico, **por aprovar**).
- Workflow `instagram-publish-reel` (só `workflow_dispatch`, sem agendamento): exige escrever `SIM` em `aprovado_pelo_francisco`, valida o pacote e publica via `.github/scripts/publish_reel.py` (idempotente pela legenda). Nenhum Reel sai sem o OK expresso do Francisco ao vídeo final.
