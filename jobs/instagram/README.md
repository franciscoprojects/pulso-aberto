# Instagram (Fase A): ronda diária automática

- `src/selecao.mjs`: regra editorial (funções puras, testadas). Fonte da regra: `04-instagram/automacao-editorial.md` (pasta TOP).
- `src/cartoes.mjs`: gera os cartões JPEG (1080x1350), legenda e alt text. Fontes Inter embutidas (resultado igual em qualquer máquina).
- `diario.mjs`: lê os dados do site, consulta a conta (limites e duplicados), decide e gera o pacote em `assets/posts/<data>-<id>/`.
- `auto.json`: interruptor. `"ativo": false` = ensaio (só gera); `true` = publica; `"auto"` = publica só quando todas as `paginas_obrigatorias` do site responderem 200 (ativação em cadeia com a Fase A). `modo_eleitoral: true` = nunca publica.
- Workflow: `.github/workflows/instagram-diario.yml` (dias úteis 09:00 UTC). Falhas abrem uma issue.
- Idempotência: duplicados detetados pela legenda na conta e pelos `meta.json` dos pacotes já guardados.
- Ensaio manual: Actions → instagram-diario → Run workflow (opcional `hoje`), o pacote fica no artefacto `pacote-instagram`.
