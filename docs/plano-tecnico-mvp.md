# TOP — Plano técnico do MVP (custo zero)

Data: 2026-11-28 · Estado: proposta para decisão, sem implementação · Língua: PT-PT

**Legenda:** `[DECISÃO]` já tomada pelo responsável · `[VERIFICADO]` confirmado nesta sessão numa página oficial (indico a fonte) · `[A VERIFICAR]` não confirmado, não depender sem testar · `[INFERÊNCIA]` raciocínio meu · `[PROPOSTA]` escolha minha, a validar.
Os limites dos serviços foram lidos nas páginas oficiais a 2026-11-28 por leitura assistida (algumas páginas vieram truncadas ou resumidas); os valores mudam e as datas "última atualização" estão na secção 2.

---

## 1. Resumo executivo

1. **É possível lançar o MVP com 0 € de infraestrutura**, com tudo na Cloudflare (Workers + D1 + assets estáticos + Turnstile + Cron) e jobs pesados em GitHub Actions num repositório público. Não é "grátis para sempre": o primeiro muro é de **100 000 pedidos/dia ao Worker** e **100 000 linhas escritas/dia no D1**, o que dá ordem de grandeza de **10–15 mil visitantes e 15–20 mil votos por dia** `[INFERÊNCIA]`. Acima disso há duas saídas: o plano pago de 5 USD/mês `[VERIFICADO]` ou degradação controlada. **`[DECISÃO 2026-11-29]` Orçamento estritamente zero: o plano pago fica fora de questão.** O desenho assume portanto degradação controlada (secção 5.4): limitar emissões de token por hora para a quota durar o dia todo e mostrar "votação temporariamente cheia" em vez de falhar.
2. **Postgres/Redis/pgvector saem do desenho.** O Worker tem 10 ms de CPU por pedido e 128 MB de memória, o D1 é SQLite. Isto muda três coisas nos documentos anteriores: (a) agregados deixam de ser calculados por `GROUP BY` e passam a contadores incrementados por um job de 1 minuto; (b) os votos entram nas contagens públicas só **depois de fechar a janela de 5 minutos**; (c) não há base de vetores (os embeddings não são guardados).
3. **A ingestão dos dados da AR não pode correr num Worker** (100 MB de JSON). Corre num job agendado no GitHub Actions, que descarrega, normaliza, calcula estado e votações por partido, e escreve só o *delta* no D1. O sucesso depende de o servidor da AR não bloquear os runners do GitHub `[A VERIFICAR — primeira spike]`.
4. **A IA é exequível a custo zero** com Workers AI (10 000 neurónios/dia grátis `[VERIFICADO]`): embeddings `bge-m3` chegam para ~9 M de tokens/dia; o rótulo dos clusters custa ~10 neurónios por chamada. O limite real é a **moderação por LLM** (~5 000 justificações/dia). Os resumos IA das propostas (PRD §2.1) **ficam fora do MVP** (secção 12).
5. **Estimativa:** ~70 dias de engenharia concentrada, ~8–10 semanas de calendário até beta fechada, ±40 %. As 4 semanas de modo sombra da deteção de fraude começam quando houver tráfego real, não antes.
6. **Bloqueadores que só o responsável desbloqueia:** conta Cloudflare, repositório GitHub, conta Instagram profissional + app Meta, decisão sobre entidade responsável, pedido de licença à AR, parecer jurídico antes de ligar texto livre e preferência política (secção 13).

---

## 2. Stack e alojamento: limites reais

### 2.1 Escolha

| Camada | Escolha | Porquê |
|---|---|---|
| Linguagem | TypeScript em todo o lado; Python só no job de clustering | Um idioma, tipos partilhados entre parser, API e site |
| API | **Cloudflare Worker** com Hono | Gratuito, global, HMAC/WebCrypto nativo |
| Base de dados | **Cloudflare D1** (SQLite), duas bases: `top_ref` (dados da AR, públicos) e `top_votos` (votos, agregados, justificações) | Isolamento de privacidade e de contenção (D1 é single-threaded por base); 500 MB cada |
| Site | **Astro** estático (uma página por iniciativa) + ilhas JS que chamam a API | SEO e partilha em redes (Instagram) sem gastar pedidos de Worker; assets estáticos são grátis e ilimitados |
| Pesquisa | Índice estático no cliente (ex. Pagefind) `[A VERIFICAR]` | 0 leituras D1 |
| Anti-bot | **Cloudflare Turnstile** + PoW self-hosted (Altcha) como plano B | Ver 2.4 |
| Agendamento leve | Cron Triggers do Worker (agregador, limpeza) | 5 por conta no plano grátis |
| Jobs pesados | **GitHub Actions** em repo público (ingestão, clustering, Instagram, backups, healthchecks) | Runners standard grátis em repos públicos `[VERIFICADO]` |
| Arquivo | **R2** (10 GB grátis, egress grátis) para snapshots brutos da AR, backups e imagens do Instagram | `[VERIFICADO]` |
| IA | **Workers AI** (embeddings + rotulagem) | Grátis até 10 000 neurónios/dia |

### 2.2 Limites verificados (2026-11-28)

| Serviço | Limite (plano grátis) | Consequência para o TOP | Fonte (última atualização) |
|---|---|---|---|
| Workers | 100 000 pedidos/dia; 10 ms CPU/pedido e por cron; 50 subpedidos/pedido; 128 MB; 5 crons/conta | Teto de tráfego; ingestão impossível aqui; ao exceder devolve erro 1027 até 00:00 UTC | developers.cloudflare.com/workers/platform/limits (25 nov 2026) |
| Static assets | Pedidos a assets "grátis e ilimitados"; 20 000 ficheiros por versão; 25 MiB/ficheiro | ~2 400 páginas + extras cabem; leitura pública não gasta quota | …/static-assets/billing-and-limitations (12 nov 2026) |
| D1 | 5 M linhas lidas/dia; **100 000 linhas escritas/dia**; 500 MB por base; 5 GB total; 10 bases; Time Travel 7 dias | Escrita é o limite apertado. **Índices contam como linhas escritas.** Excedido: as queries falham até 00:00 UTC (desde 2026-09-01) | …/d1/platform/pricing, /limits, changelog 2026-09-01 (30 out, 20 nov 2026) |
| Turnstile | Até 20 widgets, desafios ilimitados, sem tecto de verificações; token válido 300 s, uso único; funciona sem o site estar na Cloudflare | Serve; sem "ephemeral IDs" no plano grátis | …/turnstile/plans (14 ago 2026) |
| Workers AI | 10 000 neurónios/dia; `bge-m3` 1 075 neurónios/M tokens; `llama-3.1-8b-instruct-fp8-fast` 4 119 (in) e 34 868 (out) por M tokens | Ver secção 9 | …/workers-ai/platform/pricing (18 nov 2026) |
| R2 | 10 GB-mês, 1 M ops classe A, 10 M classe B; egress grátis | Chega para snapshots e imagens | …/r2/pricing (30 out 2026) |
| GitHub Actions | Repos públicos: runners standard grátis. Privados: ~2 000 min/mês (12 USD a 0,006 USD/min, cálculo meu) | Repo público; segredos nos *secrets* | docs.github.com billing |
| Workers pago | mínimo 5 USD/mês; 10 M pedidos incluídos | Válvula de escape | …/workers/platform/pricing (18 nov 2026) |
| Instagram Graph API | 50 publicações por 24 h; carrossel até 10 itens; **só JPEG**, ≤ 8 MB, rácio 4:5 a 1,91:1; imagem tem de estar num URL público na altura de publicar; token longo 60 dias | Ver secção 10 | developers.facebook.com content-publishing |

Não verificado (tratar como risco): termos de utilização do plano grátis Cloudflare para uso "comercial/institucional"; regras do Workers AI para produção; frequência mínima de cron (1 min); custo de domínio `.pt`; regras da Meta sobre contas geridas por IA/automação; fim de 2026-12-01: o **Workers Logs muda de preços** (hoje 200 000 eventos/dia, retenção 3 dias), planear sem depender deles `[VERIFICADO]`.

### 2.3 Alternativas rejeitadas (e quando reconsiderar)

| Alternativa | Limites verificados | Veredicto |
|---|---|---|
| Neon (Postgres) + Worker/Vercel | 1 GB por projeto, 100 CU-h/mês, 5 GB egress/mês, escala a zero após 5 min, **sem pausa por inatividade**, pgvector disponível | Reserva para migrar se D1 não chegar. Não escolhida: cold start e 100 CU-h/mês são frágeis para tráfego contínuo |
| Supabase grátis | 500 MB, 5 GB egress, **pausa após 1 semana sem atividade**, 2 projetos ativos, sem backups | Rejeitada: a pausa é incompatível com serviço público |
| Servidor próprio / PC do responsável | — | Rejeitada para produção (disponibilidade, exposição) |

**Plano de saída:** SQL portável (sem funções específicas de D1), migrações versionadas e exportação semanal para R2 permitem migrar para Neon/Postgres sem reescrever o modelo. A API fica atrás de uma camada de repositório fina.

### 2.4 "Dependência da Cloudflare" (a dúvida do responsável)

O Turnstile é o "teste de humano" gratuito da Cloudflare (a caixinha "não sou um robô", normalmente invisível). Sem ele, qualquer script votaria milhares de vezes. "Depender" quer dizer: se a Cloudflare alterar o preço, os termos ou ficar em baixo, ninguém consegue **obter um token e votar** até trocarmos de solução. Há também um aspeto de RGPD: a Cloudflare vê o IP dos visitantes, logo é subcontratante e tem de constar da AIPD.

Neste plano o risco aumenta, porque o alojamento também fica na Cloudflare. Mitigação: (1) o Turnstile só é usado na emissão do token, uma única linha de código a trocar; (2) plano B já desenhado com prova de trabalho self-hosted (Altcha) que funciona sem terceiros, menos forte contra bots; (3) exportações semanais para R2 + SQL portável. **Recomendo aceitar a dependência no MVP**, o que já indicaste ao aceitar a proposta.

---

## 3. Arquitetura

```
 Browser ── páginas estáticas (assets, grátis) ───────────────┐
    │                                                         │
    └─ fetch ─▶ Worker API (Hono)  ◀── Turnstile siteverify   │
                  │     ▲                                     │
          D1 top_votos  │ cron 1 min: agregador/limpeza       │
          D1 top_ref ◀──┴── GitHub Actions: ingestão AR ──────┘
                           GitHub Actions: clustering (Workers AI REST)
                           GitHub Actions: cartões + publicação Instagram (R2)
                           GitHub Actions: backups, healthchecks, build do site
```

Princípios: leituras públicas passam por **assets estáticos e cache**, não por D1; escritas são mínimas; nada no Worker excede ~5 ms de CPU (HMAC, validação Zod, 1 batch D1); tudo o que é pesado vive fora do Worker.

### 3.1 Contratos de API (resumo)

| Rota | Função |
|---|---|
| `POST /token` | Valida Turnstile (+PoW), emite `device_token` assinado |
| `POST /votes` | Cria voto (idempotente por `request_id`) |
| `PUT /votes/{ini_id}` | **Única** ação pós-submissão dentro de 5 min: *mudar* ou *anular* |
| `GET /votes/{ini_id}/mine` | Estado do próprio voto e segundos restantes |
| `GET /agg/{ini_id}` | Agregados públicos (cache 60 s) |
| `GET /health` | Estado (para healthchecks) |

Sem contas, sem login, sem cookies de terceiros.

---

## 4. Modelo de dados final

SQL portável (SQLite/D1, sem extensões). Tempos em segundos epoch UTC. **`top_ref`** (público, escrito só pela ingestão):

```sql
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
```

**`top_votos`** (nunca ligado a identidade; sem IP, sem User-Agent):

```sql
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
```

Decisões de modelo:
- **Cruzamentos só a uma dimensão** (valor × idade, valor × rendimento…). O PRD pede "cruzamento" sem fixar duas; duas dimensões fragmentam a amostra e rebentam o limiar de 30. Simplifica o agregado e a privacidade.
- **Anulação = tombstone** (`valor`, `texto`, `d_*` a NULL; `status='withdrawn'`; a `vote_key` permanece com `retomar_apos`) `[DECISÃO, ver 5.3]`.
- **`tier` no agregado** permite mostrar resultado "com e sem" tráfego concentrado sem varrer votos.
- `emissao_contador` substitui o Redis: chaves com sal diário destruído, purga diária.
- Embeddings **não persistem**; só `centroide` (BLOB) por cluster.

Estimativa de espaço `[INFERÊNCIA]`: ~150–200 B por voto com índice → ~2 M votos por base de 500 MB. Justificações (≤ 500 chars) ocupam mais: ~500 k justificações ≈ 250 MB. Acima disso: plano pago (10 GB por base) ou arquivar legislaturas.

---

## 5. Votação, janela de 5 minutos e agregação

### 5.1 Fluxo
1. `POST /token`: Turnstile + PoW → `device_token = device_id || MAC`. O servidor **não guarda** `device_id`. Contador diário por prefixo de rede (`emissao_contador`), valor inicial ~20/dia/prefixo `[A calibrar em sombra]`.
2. `POST /votes`: valida token; `vote_key = HMAC(K_vote, device_id||ini_id)`; INSERT com `janela_fecha = agora+300`. Repetição com o mesmo `request_id` e payload devolve 200 idempotente; payload diferente devolve 409.
3. `PUT /votes/{ini_id}` (mudar **ou** anular): `UPDATE … WHERE vote_key=? AND edit_used=0 AND janela_fecha>? AND status='counted'`. 0 linhas afetadas → 409 com motivo. A atomicidade vem do D1 (uma escrita por vez por base) `[A VERIFICAR com teste de concorrência]`.
4. **Agregador (cron 1 min):** processa votos com `id > cursor` e `janela_fecha <= agora` (as janelas fecham pela ordem dos ids, porque duram todas 300 s). Por voto fechado: incrementa `agregado` (total + 5 dimensões), move o texto para `justificacao`, anula `texto` e `janela_fecha`, avança o cursor. Faz tudo num único *batch* por execução, com limite (ex. 500 votos/execução) para respeitar o tempo de CPU e a cota de escritas.

### 5.2 Consequências a aceitar
- **Números públicos atrasam ~6 minutos** (5 de janela + até 1 do cron). O PRD diz "tempo real"; passa a "quase em tempo real". Vantagem: edições e anulações nunca exigem decrementar contadores, e o ataque por diferenciação (ver o total antes/depois de um voto) fica mais difícil. O utilizador vê o **seu** voto de imediato.
- Se o cron falhar, nada se perde: o cursor retoma. Alerta se o atraso do cursor passar 15 min.

### 5.3 Pontos para confirmar
- `[DECISÃO 2026-11-29]` *Mudar* pode fazer-se **uma vez** nos 5 minutos. Se a opção for *anular* (nesses mesmos 5 minutos), o dispositivo **só pode voltar a votar 1 h depois**. Implementação: o tombstone guarda `retomar_apos` arredondado para a hora cheia seguinte a (anulação + 1 h), ou seja, volta a poder votar entre 1 h e 2 h depois, para não reter um timestamp preciso. O novo voto é **definitivo** (`edit_used=1` à partida, sem mudar nem anular), o que impede ciclos infinitos. Como o voto anulado não conta, nunca há dois votos do mesmo dispositivo em simultâneo. O ecrã explica a regra antes de confirmar a anulação. Contorna-se limpando cookies, como qualquer regra da Camada 0.
- A edição pode alterar valor, justificação e demografia (um só payload) `[PROPOSTA]`.

### 5.4 Orçamento de escritas D1 por voto `[INFERÊNCIA — medir na spike com `meta.rows_written`]`

| Operação | Escritas |
|---|---|
| INSERT voto (linha + índice único) | 2 |
| Agregador: marcar fechado (UPDATE) | 1 |
| Contadores `agregado` (amortizados por lote) | ~0,3 |
| Justificação (~40 % dos votos: INSERT + UPDATE) | ~0,8 |
| Token novo (contador de emissão, ~1 por voto de visitante novo) | ~2 |
| **Total** | **~5–7** → teto ≈ **15–20 mil votos/dia** |

Como não há plano pago, a quota gere-se em vez de se sofrer: **orçamento horário** de emissões de token (quota diária ÷ 24, com folga para picos) para o dia não acabar às 14 h; a 70 % há alerta; a 100 % o site mostra "votação cheia, volta às 00:00 UTC" e continua legível (páginas estáticas não gastam quota). Se a procura exceder regularmente o teto, o desenho de baixo custo de escritas (menos dimensões, agregador em lotes maiores) é a primeira alavanca, antes de qualquer pagamento.

---

## 6. Pipeline de ingestão da AR

### 6.1 Execução
Workflow GitHub Actions agendado (início: 1×/dia; frequência final depois de medir, secção 6.6). Passos:

1. **Descobrir o URL** em cada execução: GET `DAIniciativas.aspx` → seguir a ligação "XVII Legislatura" → extrair `href` com `fich=IniciativasXVII_json`. Nunca guardar o URL. Falha explícita se a estrutura mudar. `User-Agent` identificável e contacto genérico do projeto (a definir).
2. **Descarregar** (~98 MiB, ~21 s no teste feito no browser do responsável) para disco; arquivar o gzip em R2 (últimos 7 snapshots + 1 por semana).
3. **Processar em streaming** (não carregar 100 MB em memória) com tolerância a campos novos/nulos; `JSON.parse` duplo em `Comissao`/`PublicacaoFase`.
4. **Validar antes de publicar** (*circuit breaker*): nº de iniciativas ≥ 98 % do anterior; nenhuma chave obrigatória em falta; `max(DataFase)` não recua. Se falhar: **não escreve**, abre alerta, mantém dados anteriores.
5. **Normalizar** e calcular `hash_norm` por iniciativa (título, autores, fases, votações).
6. **Delta**: comparar com `hash_norm` no D1; só escreve novas/alteradas (upsert idempotente por `ini_id`, `evt_id`, `vot_id`). Carga inicial: ~2 400 iniciativas + ~17 000 fases + ~2 300 votações ≈ ~30–40 k linhas, mais índices; **dividir por lotes e dias** se ultrapassar a cota diária (partilhada com o tráfego!). Correr a carga inicial antes do lançamento.
7. Registar `ingest_run`; disparar o *build* do site se houver alterações.

Escrita no D1 a partir do Actions: API HTTP da Cloudflare/`wrangler d1 execute` com token de âmbito mínimo (só D1).

### 6.2 Derivação de estado (regras propostas)

A AR não tem campo de estado. Separo **dois eixos** para nunca dizer "aprovada" quando é só a generalidade:

- `marco` (onde está): `entrada → admitida → em_comissao → debate → votada_generalidade → votada_final → publicada`, mais `encerrada` (rejeitada/retirada/prejudicada) e `caducada` (fim de legislatura, futuro).
- `decisao` (resultado, pode ser NULL): `aprovada | rejeitada | retirada | prejudicada`.

| # | Regra (avaliada por esta ordem, sobre eventos ordenados por data) | `decisao` | `marco` |
|---|---|---|---|
| R1 | Existe fase "Retirada da iniciativa" | retirada | encerrada |
| R2 | Última votação decisiva = *Votação final global* | resultado dela | votada_final |
| R3 | Sem VFG; iniciativa cujo tipo é decidido numa só votação (Projeto de Deliberação, "Votação Deliberação"; e Projetos/Propostas de Resolução **se a amostra confirmar**) | resultado | votada_final |
| R4 | Sem VFG; última *Votação na generalidade* = Rejeitado | rejeitada | encerrada |
| R5 | Sem VFG; última generalidade = Aprovado (Projeto/Proposta de Lei) | **NULL** (em curso) | votada_generalidade |
| R6 | Resultado "Prejudicado" | prejudicada | encerrada |
| R7 | Existe "Publicação" / "Lei (Publicação DR)" | mantém | publicada |
| R8 | Nenhuma votação | NULL | consoante a última fase |

Regras gerais: várias votações da mesma fase → vale a mais recente por data; votações na especialidade e requerimentos **nunca** definem `decisao`; `votacao_decisiva_id` aponta para a votação usada (é essa que alimenta "votação por partido" e os cartões do Instagram). Linguagem pública: "Aprovada na generalidade, ainda em processo" nunca "Aprovada".

**Validação obrigatória (spike 0.3):** extrair do ficheiro real ~60 iniciativas que cubram cada regra e confirmar, para ~20, no site da AR. O quadro da validação (708 rejeitadas, 179+348 aprovadas, 318 deliberações, 29 retiradas, 824 em curso) serve de teste de regressão aproximado: a derivação tem de reproduzi-lo **ou explicar a diferença**. Não verifiquei o tratamento dos Projetos de Resolução; R3 é a regra mais incerta.

### 6.3 Parser de `detalhe` (votação por partido)

Entrada: string HTML tipo `A Favor: <I>1-PS</I>, <I> L</I>…<BR>Contra:<I>PSD</I>…<BR>Abstenção:<I>PS</I>`.

1. Guardar sempre `detalhe_raw`.
2. Dividir por `<BR>`; cada segmento começa por `A Favor|Contra|Abstenção|Ausência` (normalizar acentos/maiúsculas); extrair itens de `<I>…</I>`; `trim`.
3. Classificar cada item: (a) sigla na tabela `partido` → posição da bancada; (b) `^(\d+)-(sigla)$` → **N deputados** desse partido; (c) `Nome (SIGLA)` → deputado individual; (d) outro → `falha`.
4. Gravar uma linha por `(partido, posição)`. Um partido pode aparecer em duas posições (voto dividido): `n_deputados` NULL = posição da bancada, N = dissidência. **Não somar** o prefixo `N-` com nomes individuais (na amostra "1-PS" e "Pedro Delgado Alves (PS)" parecem ser o mesmo deputado) `[A VERIFICAR com a AR]`.
5. `unanime` sem `detalhe` (311 casos): `parse_estado='inferido_unanime'` e uma linha "favor" por partido com representação nessa data, `inferido=1`; a interface marca "unânime (inferido)". Os 4 casos sem nada: `sem_dados`, sem mostrar partido a partido.
6. Falha de parse nunca aborta o lote: marca `falha`, conta em métrica e alerta se > 1 %.

O **Governo, PAR, regiões, comissões e cidadãos não são partidos**: mostrar `autor_tipo` e nome.

### 6.4 Tipos publicados
`publicada_no_site` por política: arrancar com Projetos e Propostas de Lei (959) e Projetos/Propostas de Resolução (1 384) e Deliberações; as restantes (inquéritos, apreciações, revisão constitucional) ficam ocultas até haver decisão `[PROPOSTA]`. O PRD diz "todas as propostas"; é decisão do responsável se queremos todas desde o dia 1 (muda só uma configuração).

### 6.5 Documento oficial
O PRD assume PDF. Na realidade: 1 388 `.docx`, 101 `.doc`, 150 `.pdf`, **775 sem link**. O botão passa a "Texto oficial na AR (Word/PDF)" e esconde-se quando vazio. Os links são `http://` e de durabilidade não verificada: guardar o URL como veio e não fazer *hotlink* de conteúdo.

### 6.6 Frescura
Medir antes de fixar a frequência: arrancar **no dia 1** um workflow que descarrega 1×/dia e regista `sha256` e `max(DataFase)` em `ingest_run`, durante 2 semanas. Licença/atribuição: pedir esclarecimento à AR em paralelo; até lá, citar a fonte e ligar ao original.

---

## 7. Anti-fraude no MVP (ajustes ao desenho existente)

Mantém-se integralmente a Camada 0 reforçada. Alterações por causa da stack:

| Item | Antes | Agora |
|---|---|---|
| Rate limit efémero | Redis com TTL | `emissao_contador` em D1, chave `HMAC(salt_do_dia, prefixo)`, purga diária e sal destruído; alternativa a avaliar na spike: regras de rate limiting da Cloudflare `[A VERIFICAR no plano grátis]` |
| Varrimento do fecho da janela | job de varrimento | o mesmo agregador de 1 min |
| Sinais S1–S6 | SQL a cada 5 min | job horário no Actions (lê `voto`/`justificacao`, grava `sinal_hora`), para poupar linhas lidas e escritas |
| Quarentena | estado do voto | idem; `agregado.tier` evita reprocessar |
| Modo sombra | 2–4 semanas | **4 semanas** `[DECISÃO]`, só calcula e regista em `sinal_hora`/`auditoria`; sem quarentena automática |
| Resultado "com e sem" concentração | previsto | `agregado` por `tier`, recálculo só em propostas sinalizadas |

Atenção: **sombra com pouco tráfego calibra mal**. Critério de saída além das 4 semanas: ≥ 30 propostas com n ≥ 100 e teste adversário (T1–T3) executado; caso contrário prolongar.

---

## 8. Backlog por fases

Estimativas em **dias de engenharia concentrada** (Claude a implementar, o responsável a rever; ±40 %). Prioridade: P0 bloqueia lançamento, P1 desejável no beta, P2 pós-beta.

### Fase 0 — Spikes e desbloqueios (4 d + espera)
| ID | Item | P | Est. | Critério de aceitação |
|---|---|---|---|---|
| 0.1 | Download e descoberta do URL a partir de um runner GitHub | P0 | 0,5 | Job obtém o JSON completo e `sha256`, 3 dias seguidos; se bloqueado, alternativa documentada (PC do responsável via tarefa agendada) |
| 0.2 | Medição D1: escritas/voto, atomicidade do UPDATE condicional, latência, CPU do Worker | P0 | 1 | `rows_written` por voto medido; teste de 2 PUT simultâneos afeta 1 linha; CPU < 8 ms no p99 |
| 0.3 | Validação das regras de estado em ~60 iniciativas | P0 | 1,5 | Quadro de regressão reproduzido ou diferença explicada; R3 confirmada |
| 0.4 | Turnstile + HMAC + PoW de ponta a ponta | P0 | 1 | Token emitido, voto aceite, token adulterado rejeitado |
| 0.5 | Instagram: app Meta, conta profissional, publicar um carrossel de teste via API | P0 | 1 (+ responsável) | Carrossel publicado na conta; token longo renovado |
| 0.6 | Pedido de licença à AR; início da medição diária (6.6) | P0 | 0,2 | Email enviado; workflow diário a correr |

### Fase 1 — Fundações (4 d)
Repo monorepo (`apps/web`, `apps/api`, `packages/shared`, `jobs/*`), ambientes `staging` e `prod` com bases D1 separadas, migrações versionadas, CI (lint, tipos, testes), deploy por `wrangler` com token de âmbito mínimo, gestão de segredos, `.env.example`, `config` com *feature flags* (`justificacoes_ativas`, `pref_politica_ativa`, `ia_publica`, `limiar_privacidade=30`, `limiar_fiabilidade=100`).
*Aceitação:* um *pull request* faz deploy automático em staging; `GET /health` verde; nenhum segredo no repositório (verificação automática).

### Fase 2 — Ingestão da AR (9 d)
| ID | Item | P | Est. | Aceitação |
|---|---|---|---|---|
| 2.1 | Descoberta de URL, download, arquivo R2, validação *circuit breaker* | P0 | 2 | Alteração de estrutura simulada aborta sem escrever e gera alerta |
| 2.2 | Normalização em streaming + upsert delta | P0 | 3 | Segunda execução sem alterações escreve 0 linhas; carga inicial reproduz 2 414 iniciativas |
| 2.3 | Derivação de estado (6.2) | P0 | 2 | Testes *golden* verdes; quadro de regressão reproduzido |
| 2.4 | Parser de votações por partido (6.3) | P0 | 2 | ≥ 99 % das 2 025 votações com `detalhe` sem `falha`; casos 1–8 da validação cobertos por testes |

### Fase 3 — Site público de leitura (8 d)
Lista com filtros (tipo, partido/autor, estado, data), pesquisa estática, página da iniciativa (título, autores, marco/decisão, linha do tempo, votação por partido, link oficial), páginas de método e privacidade, SEO e *Open Graph*, acessibilidade (teclado, contraste, leitores de ecrã), PT-PT.
*Aceitação:* Lighthouse ≥ 90 em acessibilidade e SEO; 2 414 páginas geradas; mobile utilizável; nenhuma chamada a terceiros além de Turnstile.

### Fase 4 — Votação e dashboard (14 d)
Emissão de token, voto, edição/anulação única, formulário demográfico com "Prefiro não dizer" em tudo, agregador de 1 min, dashboard (distribuição 1–5, cruzamento a uma dimensão, níveis Insuficiente/Preliminar/Estabelecido, intervalo de Wilson), degradação a 100 % da quota.
*Aceitação:* ver secção 8.1.

### Fase 5 — Controlo de fraude em sombra (6 d)
Metadados grosseiros por voto, sinais S1–S6 (job horário), `auditoria`, relatório diário por email/issue, vista de revisão. Teste adversário T1–T3 em staging.
*Aceitação:* sinais calculados para todas as propostas com votos; nenhum IP/UA persistido (teste automático sobre esquema e logs); relatório diário chega ao responsável.

### Fase 6 — Justificações e IA (11 d, em sombra)
Pré-filtro determinístico, moderação, embeddings (Workers AI), clustering (Actions, Python), rotulagem, validação do rótulo, publicação por *feature flag*. Conjunto de referência de ~200–300 justificações anotadas.
*Aceitação:* clusters e rótulos gerados para propostas de teste; zero rótulos com URL/nome/citação literal; qualidade medida contra o conjunto de referência antes de `ia_publica=1`.

### Fase 7 — Instagram (5 d)
`generate.js` passa a exportar JPEG, endpoint/consulta de dados, hospedagem de imagens (R2 público) e publicação por API com **passo de aprovação** (o responsável aprova um rascunho; sem aprovação, não publica) ao início, renovação de token, *throttle* abaixo de 50/24 h.
*Aceitação:* carrossel completo publicado por job; nenhum cartão com decisão "Aprovada" para propostas só aprovadas na generalidade; só propostas em nível "Estabelecido" geram cartões `[sugestão do documento de fraude]`.

### Fase 8 — Conformidade e conteúdo (4 d, em paralelo)
Página de metodologia, política de privacidade, termos, texto de consentimento/informação para justificações e demografia, AIPD (rascunho), registo de subcontratantes (Cloudflare, Meta, GitHub). Parecer jurídico em paralelo (externo).

### Fase 9 — Endurecimento e lançamento (5 d)
Teste de carga controlado (ver 10.4), backups e restauro testado, *runbook*, revisão de segurança, ensaio de falha (Turnstile em baixo, D1 sem quota, ingestão com ficheiro corrompido).

**Total:** 0 (4) + 1 (4) + 2 (9) + 3 (8) + 4 (14) + 5 (6) + 6 (11) + 7 (5) + 8 (4) + 9 (5) = **70 dias**. Fases 2, 3 e 8 correm em paralelo, 5 e 6 após 4. Calendário previsto: beta fechada em ~8–10 semanas (a depender da latência de decisões e de desbloqueios externos).

### 8.1 Critérios de aceitação da Fase 4 (testáveis)
1. Mesmo dispositivo, mesma proposta, dois POST com `request_id` diferentes → o segundo devolve 409; nunca 2 linhas.
2. Dois PUT simultâneos → exatamente um tem sucesso.
3. PUT aos 5 min + 1 s → rejeitado; aos 4 min 59 s → aceite (relógio do servidor).
4. Anulação: `valor`, `texto` e `d_*` ficam NULL; novo POST antes de `retomar_apos` devolve 409 com a hora a partir da qual pode votar; depois dessa hora aceita um voto definitivo (sem nova edição/anulação).
5. Um voto só entra no `agregado` depois de `janela_fecha`; edições nunca produzem contagens negativas ou duplicadas (teste de propriedade com sequências aleatórias).
6. Nenhum campo em D1, logs ou métricas contém IP, User-Agent completo ou `device_id`.
7. Células com n < 30 não são devolvidas pela API (filtro no servidor, não só na interface).
8. Cada página de resultados mostra "Amostra auto-selecionada, não é sondagem" e "um voto por dispositivo".
9. API a 100 % da cota D1 responde com erro controlado e a interface degrada sem quebrar.
10. Falha de Turnstile não emite token; PoW fraco apenas sobe a dificuldade.

---

## 9. IA a custo zero: orçamento real

Cota: **10 000 neurónios/dia**, partilhada por tudo `[VERIFICADO]`. Contas (aproximadas; tokens por justificação assumidos):

| Operação | Cálculo | Capacidade |
|---|---|---|
| Embeddings `bge-m3`, ~100 tokens/justificação | 100/1 M × 1 075 ≈ 0,1 neurónio | ~90 000 justificações/dia |
| Rotulagem `llama-3.1-8b` (≈1 500 tokens in, 150 out) | ≈ 6 + 5 = ~11 neurónios | ~900 rótulos/dia |
| Moderação por LLM (≈300 in, 20 out) | ≈ 1,2 + 0,7 = ~1,9 neurónios | **~5 000 justificações/dia** |

Conclusões:
- A moderação **não pode ser 100 % por LLM** em picos: primeira linha determinística (regex PII/URL/tamanho/repetição) e LLM só para casos não triviais ou amostra; excesso fica `pending` e entra no dia seguinte (sem bloquear o voto).
- Embeddings e rotulagem têm folga larga. Priorizar a ordem diária: moderação > embeddings > rótulos.
- Qualidade do `llama-3.1-8b` em PT-PT **não verificada**; é o que o conjunto de referência decide. Alternativa: modelo maior do mesmo catálogo (mais neurónios) para só a rotulagem.
- RGPD: as justificações passam pela Cloudflare (Workers AI), mais um item para a AIPD; os rótulos são paráfrases validadas.
- Clustering (HDBSCAN; k-means como reserva) corre em Python no Actions, com sementes fixas; **nunca** no Worker. Atribuição incremental e estabilização de rótulos conforme o documento de design; só os `centroide` persistem.
- Teto: se a quota diária se esgotar, a fila pára e mantém-se o último estado publicado.

---

## 10. Instagram (impacto técnico)

- **Conta e API:** conta Instagram **profissional**; Business Login for Instagram dispensa Página de Facebook `[VERIFICADO]`; permissões `instagram_business_basic` e `instagram_business_content_publish`; Standard Access basta para publicar na **própria** conta, sem *App Review* `[VERIFICADO na documentação; o comportamento do modo de desenvolvimento não ficou claro]`. Requer uma app Meta criada pelo responsável (conta Facebook/developer). Eu faço o resto; só ele pode criar/autorizar a app e a conta.
- **Fluxo:** criar um *container* por imagem (`is_carousel_item`), depois o container `CAROUSEL`, depois `media_publish`. As imagens têm de estar num URL público **no momento da publicação** (R2).
- **Alterações no que já existe:** `generate.js` produz PNG; a API só aceita **JPEG** ≤ 8 MB, sRGB, rácio 4:5 a 1,91:1 (1080×1350 serve). Adicionar exportação JPEG. A etapa manual "exportar contagens" passa a uma consulta que alimenta o JSON.
- **Limites e operação:** 50 publicações/24 h (carrossel conta como 1); token longo de 60 dias com renovação agendada (endpoint de refresh **não lido**, confirmar na spike 0.5); se a API falhar, publico pelo browser como indicaste.
- **Risco de política:** regras da Meta sobre automação e contas geridas por IA `[A VERIFICAR]`; recomendo que a publicação seja sempre por **aprovação humana de um clique** no início e que a legenda inclua "não é sondagem".
- Handle `@top.pt` continua placeholder; o nome e o logótipo vêm da thread de marca.

---

## 11. Plano de testes

| Nível | O quê | Ferramentas |
|---|---|---|
| Unitário | Parser de `detalhe`, regras de estado, HMAC/token, limiares, intervalos de Wilson, validação Zod | Vitest |
| Golden/regressão | ~60 iniciativas reais + quadro de contagens da validação; snapshots do parser | Vitest + fixtures versionadas (só dados públicos) |
| Integração | Worker + D1 locais (Miniflare), fluxos de voto, edição, anulação, agregador, concorrência, idempotência | `@cloudflare/vitest-pool-workers` |
| Propriedade | Sequências aleatórias de voto/edição/anulação → invariantes dos contadores | fast-check |
| Contrato | Esquema do ficheiro da AR (campos obrigatórios, tipos) | Zod sobre amostra + teste diário no job |
| E2E | Votar em staging, janela de 5 min, degradação sem quota, acessibilidade | Playwright (já instalado) + axe |
| Segurança | Token adulterado/reutilizado, replay de Turnstile, enumeração de `vote_key`, injeção de instruções em justificações, XSS em texto livre | testes dirigidos + lista de verificação |
| Adversário | T1 (repetidor), T2 (script), T3 (browser headless) contra staging | script próprio; resultados alimentam limiares |
| IA | Conjunto de referência (~200–300 anotadas): coerência, fidelidade do rótulo, não agrupadas, estabilidade; injeção | amostra humana do responsável/voluntários |
| Carga | Pico simulado em staging | k6 |

**Aviso importante:** as cotas do D1 e do Worker são **por conta**. Um teste de carga em staging consome a mesma cota diária da produção. Executar fora de horas de pico, com volume contabilizado, ou usar uma segunda conta Cloudflare só para testes.

CI bloqueia *merge* se falharem unitários, integração, tipos, *lint*, verificação de segredos e o teste automático de "nada pessoal no esquema/logs".

---

## 12. Observabilidade

Princípio: **observar sem identificar**. Nenhum log contém IP, cookie, `device_id`, token ou texto de justificação.

| Sinal | Como | Alerta |
|---|---|---|
| Disponibilidade | Workflow Actions de 5 em 5 min chama `/health` e uma página estática | Falha 2× seguidas → issue + email do GitHub |
| Quota Worker/D1 | `metrica_hora` (pedidos, erros 1027, escritas estimadas) | 70 % e 90 % da cota diária |
| Atraso do agregador | `cursor_job` vs hora atual | > 15 min |
| Ingestão | `ingest_run` (estado, nº alterações, `max_data_fase`) | Falha, descida de contagem, 2 dias sem dados novos, `falha` de parse > 1 % |
| Votos | por hora: emissões, votos, 409, rejeições Turnstile, tier A/B/C, quarentena | Saltos fora do baseline (alimenta modo sombra) |
| IA | quota de neurónios consumida, nº pendentes, rótulos rejeitados | Fila > 24 h |
| Instagram | publicações, erros, dias até expirar o token | Token < 10 dias |
| Backups | exportação semanal D1 para R2 (cifrada), restauro testado trimestralmente | Falha do job |

Os logs do Worker estão em mudança de preços a 2026-12-01 `[VERIFICADO]`: não construir o diagnóstico sobre eles. Métricas ficam em D1 (agregadas por hora, poucas linhas por hora). Painel interno: página estática gerada por job, só para o responsável (sem dados pessoais).

---

## 13. Riscos

| # | Risco | Impacto | Mitigação |
|---|---|---|---|
| 1 | Servidor da AR bloqueia runners do GitHub | Sem dados novos | Spike 0.1; alternativa: tarefa agendada no PC do responsável; pedir autorização à AR |
| 2 | Quota D1 de escrita (100 k/dia) esgotada por um pico (ex. post viral) | Votação para até 00:00 UTC | Orçamento horário de emissões; alerta a 70 %; degradação controlada. Sem plano pago (decisão) |
| 3 | 100 k pedidos/dia esgotados | idem | Leituras via assets estáticos; mesma degradação controlada |
| 4 | Termos do plano grátis impedem uso institucional/comercial | Interrupção ou conta suspensa | Ler termos antes do lançamento `[A VERIFICAR]`; plano de migração (SQL portável) |
| 5 | Concentração num só fornecedor (Cloudflare) | Falha total | Exportações semanais; plano B de PoW; documentado em 2.4 |
| 6 | Derivação de estado errada (ex. "aprovada" quando só passou na generalidade) | Credibilidade, cartões errados | Dois eixos, testes golden, validação manual, aprovação humana nos cartões |
| 7 | Formato/URL da AR muda sem aviso | Ingestão falha | Descoberta dinâmica, *circuit breaker*, alerta |
| 8 | Atraso de ~6 min nos números percebido como erro | Confiança | Texto explicativo e voto próprio imediato |
| 9 | Moderação insuficiente (quota Workers AI) | Texto abusivo na fila | Pré-filtro determinístico; só publica agregados validados |
| 10 | Opinião política e texto livre sem parecer jurídico | Legal | *Feature flags* desligadas até haver parecer e AIPD |
| 11 | Conta Cloudflare/GitHub/Meta no nome pessoal do responsável | Responsabilidade e continuidade | Decidir entidade responsável; documentar sucessão e acessos |
| 12 | Regras da Meta sobre automação/IA, bloqueio da conta | Perde-se o canal | Aprovação humana, ritmo conservador, publicar também no site |
| 13 | Modo sombra com pouco tráfego não calibra | Limiares fracos | Critério de saída por volume, não só por tempo |
| 14 | Dependência de uma só pessoa | Gargalo | *Runbook*, alertas, automação, revisão diária mínima |
| 15 | D1 de 500 MB por base cheia | Bloqueio de escrita | Monitorizar; plano pago ou arquivo por legislatura |

---

## 14. O que muda nos documentos anteriores

**PRD**
- "Publicação imediata" e "tempo real": **ingestão diária** (a frequência real mede-se) e números com ~6 min de atraso.
- "Link para o PDF": é texto oficial em Word/PDF, e falta em 775 iniciativas.
- "Resumo objetivo por IA": **fora do MVP** (texto em Word, 32 % sem texto, risco de erro em linguagem jurídica); mostrar título, autores, marco/decisão e texto oficial. Decidido a 2026-11-29.
- "Todas as propostas": a política de tipos publicados é configurável (6.4).

**Design de arquitetura (98rWcnpBtZ1v7NvVryfGe6)**
- Monólito TS + PostgreSQL + Redis + CDN → Worker + D1 (duas bases) + assets estáticos + Actions. Entidade `topic` genérica (Fase 2) mantém-se como evolução do esquema, não implementada.
- Agregados em contadores, não em `GROUP BY`; cruzamentos a uma dimensão.

**Controlo de fraude (05-controlo-fraude)**
- Redis → `emissao_contador` em D1; varrimento → agregador de 1 min; sinais horários no Actions.
- Votos só contam publicamente após a janela; estado `withdrawn` como tombstone; ação única mudar-ou-anular.
- Modo sombra fixado em 4 semanas com critério de volume; "um voto por dispositivo" aceite.
- Cloudflare: Turnstile confirmado grátis e sem tecto; dependência explicada em 2.4. Itens "A VERIFICAR" de planos gratuitos passam a `[VERIFICADO]` (Turnstile) ou continuam em aberto (rate limiting nativo, termos).

**Agrupamento de justificações (03-IA)**
- Sem pgvector, sem worker Python permanente, sem Ollama local: embeddings e rótulos por Workers AI grátis, clustering em job Python no Actions, só centroides persistem. Orçamento de neurónios na secção 9; a moderação por LLM é o limite.
- O texto sai da linha do voto no fecho da janela e passa para `justificacao` sem hora precisa nem ligação ao voto (já previsto, agora concretizado). Não se cruza texto com demografia.

**Dados da AR (validação e fontes)**
- Regras de estado e parser passam de hipótese a especificação (6.2, 6.3), com validação obrigatória na spike 0.3.
- Ingestão corre em Actions (não em Worker); frescura e licença continuam por medir/pedir.

**Instagram (04-instagram)**
- PNG → **JPEG**; hospedagem pública das imagens; publicação por API com aprovação; limites de 50/24 h e 10 itens; renovação de token; dados por consulta, não edição manual do JSON.
- Nenhum cartão com "Aprovada" quando só houve generalidade.

---

## 15. Decisões e ações

**Decisões tomadas (2026-11-29):**
1. Stack tudo-Cloudflare + GitHub Actions público: **aceite**.
2. Plano pago de 5 USD/mês: **recusado**; orçamento estritamente zero. Ver degradação controlada (5.4) e riscos 2 e 3.
3. Resumos IA das propostas fora do MVP: **aceite** (o site mostra título, autores, estado e ligação ao texto oficial).
4. Mudar 1× nos 5 min; anular nos 5 min obriga a esperar 1 h para voltar a votar (5.3).
5. Tipos publicados e repositório público: seguem a recomendação (6.4), a confirmar se houver objeção.

**Ações que dependem do responsável** (a lista curta e o que posso fazer por ele está na thread): criar as contas (Cloudflare, GitHub, Instagram/Meta), enviar o email à AR, decidir a entidade responsável e a conta de contacto, obter parecer jurídico, rever uma amostra da anotação da IA.

---

## 16. Resultados da Fase 0 (atualizado a 2026-11-29)

Medidos em execuções reais no GitHub Actions e no D1 (repositório `franciscoprojects/pulso-aberto`, workflows `Spike AR download` e `Spike D1`).

| Spike | Resultado |
|---|---|
| 0.1 Download da AR a partir de runner GitHub | **OK.** Descoberta do URL e download em ~18 s, 103,98 MB descomprimidos, 2 414 iniciativas, 16 947 fases, 2 340 votações, último evento 2026-11-27. Sem `ETag`/`Last-Modified` (confirmado). A medição diária de frescura corre às 05:17 UTC |
| 0.2 Escritas no D1 | INSERT de voto = **2 linhas escritas** (linha + índice único), com ou sem texto e demografia. UPDATE condicional (edição) = 1 escrita; repetido = 0 escritas, 0 alterações. Fecho da janela (UPDATE) = 1 escrita por voto. **Dois UPDATE simultâneos: exatamente um afetou a linha.** Lote de 200 votos = 400 escritas |
| Contadores | 200 upserts em 30 células = 230 escritas: **cada upsert repetido na mesma célula conta**. O agregador tem de somar em memória e fazer **um upsert por célula por execução** |

Consequências: o orçamento de 5.4 confirma-se (votos ≈ 3–4 escritas, mais justificação e token). Estimativa revista: ~4–6 escritas por voto, ou seja **~17–25 mil votos/dia** antes de esgotar a quota de escritas.

**R2 fora do MVP.** O R2 exige ativação no painel da Cloudflare (erro 10042 ao criar o bucket), que provavelmente pede um cartão `[NÃO VERIFICADO]`. Com orçamento zero não o ativamos. Substituições: (a) snapshots brutos da AR deixam de ser arquivados (re-descarregáveis; guarda-se `sha256`, contagens e `max_data_fase` por execução); (b) imagens do Instagram servidas por URL público do próprio site (assets estáticos) ou GitHub Pages; (c) backups do D1 cifrados (`age`) como artefacto privado de Actions, com a chave de decifra guardada pelo responsável, além do Time Travel de 7 dias do D1. Isto altera 2.1, 2.2 e a fase 7.

Infraestrutura criada: bases D1 `pulso-ref` e `pulso-votos` (conta do projeto). A chave da Cloudflare está nos Secrets do GitHub; recomenda-se rodá-la antes do lançamento público (foi exposta numa captura de ecrã).

[CURRENT STATE]
- Plano escrito; sem implementação nem código executado.
- Limites verificados em páginas oficiais a 2026-11-28; itens `[A VERIFICAR]` listados em 2.2, 6.2 e 13.
- Próximo: tua decisão em 15 e arranque da Fase 0 (spikes).
