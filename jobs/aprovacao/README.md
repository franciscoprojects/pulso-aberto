# Validação prévia dos posts do Instagram (Telegram)

Decidido pelo responsável (2026-12-01): pré-visualização ~2 h antes (12h só no dia 1, 17h todos os dias), com álbum completo, legenda e botões **OK, Cancelar, Adiar, Comentar**. Sem resposta: 1 h de tolerância depois da hora prevista e publica. Bot: `@pulsoaberto_bot` ("Post check | Pulso Aberto"), genérico para outras funções futuras.

- `worker/`: Cloudflare Worker (KV `pulso-aprovacao`, plano gratuito). `/telegram` recebe botões e texto (só o chat autorizado; segredo do webhook); `/api/*` serve os workflows (Bearer `APROVACAO_API_KEY`). Novas funções do bot = novos prefixos de `callback_data` e rotas, sem refazer o resto.
- `src/estado.mjs`: lógica pura (hora de Lisboa, leitura de "3/12 21:30", `decidir`). Testes em `test/`.
- `previa.mjs`: workflow `instagram-previa` (gera o mesmo pacote que a ronda e envia-o uma só vez por post).
- `gate.mjs`: passo da ronda `instagram-diario` antes de publicar. **Falha fechada**: se o Worker não responder, não publica (o post pode ter sido cancelado) e abre issue; as repetições da ronda tentam de novo até às 22h.
- `comentarios.mjs`: workflow `aprovacao-comentarios` (de hora a hora) cria issues `revisao-post`. O post comentado fica em espera sem tolerância e o bloqueio é **persistente**: OK ou Adiar dados depois não o levantam (regressão de 2026-12-02), só uma nova prévia (`reenviar=true`) ou Cancelar. Depois de resolver: executar `instagram-previa` com `reenviar=true`.
- `config.json`: `ativo=false` até o bot existir (nada muda na ronda). Ativação: segredos `TELEGRAM_BOT_TOKEN` e `APROVACAO_API_KEY`, correr `aprovacao-worker`, copiar o URL para `worker_url` e pôr `ativo=true`.

## Limites conhecidos
- **Adiar** com hora arbitrária só publica nas janelas da ronda (19h–22h Lisboa, e 14h–17h no dia 1): ainda não há publicador próprio para outras horas (fase 2).
- Se os dados da AR mudarem entre a prévia e a ronda, o pacote pode ter outro nome (slug): sem registo, publica pela regra por omissão e emite aviso.
- A prévia só cobre o que a ronda gera; pacotes agendados seguem a mesma regra (slug do pacote).

## Reels (aprovação por Telegram, 2026-12-06)
Decidido pelo responsável: o OK dos Reels dá-se no Telegram. Fluxo: `instagram-reel-previa` (manual, `pacote=assets/reels/<nome>`) regista o Reel com `exigir_ok` e envia vídeo + legenda com botões OK/Cancelar/Comentar (sem Adiar). `instagram-reel-publicar` (de ~20 em 20 min) publica só os que estão em estado `ok`. **Sem resposta nunca publica** (sem tolerância de 1 h, ao contrário dos posts). Comentar bloqueia até nova prévia (`reenviar=true`). O workflow manual `instagram-publish-reel` continua a existir (exige `SIM`).
