# Avaliação de design e UX do site (Fase A) — 2026-11-29

Estado avaliado: https://pulsoaberto.pt tal como publicado hoje (build com `main` @ a4d7010) e o código em `apps/web`.
Método: leitura do código, medições no site real (desktop 1280 px e telemóvel 375 px, tema escuro), cálculo de contraste WCAG.
Não foi feito teste com leitores de ecrã nem com utilizadores reais: o que está em "Acessibilidade" é análise de código e medições, não auditoria completa.

## 1. Resumo

A página inicial tem 8 232 px de altura em desktop e 12 398 px em telemóvel, com apenas 40 das 2 414 propostas carregadas. A primeira proposta só aparece depois de ~2 000 px no telemóvel (aviso, cabeçalho, apresentação, 4 números, 3 passos e um formulário de filtros de 744 px). É a causa da sensação de "demasiado extenso".

Problemas que considero a corrigir primeiro: (1) versão/histórico incoerentes, (2) página inicial extensa e sem estado partilhável, (3) "Explorar propostas" / "O que vem a seguir" não se comportam como separadores, (4) não existe ligação para o Instagram em lado nenhum do site, (5) estados com cores de "bom/mau".

## 2. Os pontos do responsável, verificados

### 2.1 Versão errada na página "Fontes e reutilização de dados" — confirmado, e é sistémico
Há **três sistemas de versão independentes**, nenhum validado contra os outros:

| Onde | Como é gerado | Problema |
|---|---|---|
| Rodapé "v0.1 (29/11/2026)" | `package.json` (`0.1.0`, nunca alterado) + `new Date()` no build (`scripts/prepare-textos.mjs`) | A data é a **data do build**, não a da última alteração. Amanhã o rodapé passa a dizer 30/11 sem nada ter mudado. A versão não sobe desde a 1.ª publicação, apesar de ~20 commits visíveis (tema, logótipo, filtros, glossário, avisos, Analytics). |
| "Versão X · data / Histórico" no fim de cada texto | Escrito à mão em cada `.md`; a data vem de `{{DATA_VERSAO}}` = data do build | Todas as páginas declaram "hoje" como data da sua versão. Versões diferentes entre páginas (Privacidade 0.4, Metodologia 0.2, as outras 0.1) e rodapé a dizer 0.1. Na captura, a linha aparece colada e destacada porque o Markdown junta as duas linhas num só parágrafo. |
| `/versao` (`CHANGELOG.md`) | Escrito à mão, 2 linhas | Diz "Privacidade 0.1" (a real é 0.4), omite Metodologia (0.2) e Metodologia das estatísticas, e não regista nenhuma alteração do site desde a 1.ª versão. |

Para a página "Fontes" em concreto, "0.1, primeira versão" está correta para o **texto**; o que parece errado é que o rodapé, o `/versao` e a data não acompanham o resto. Há ainda:
- A página promete «registamos a correção em /versao» (texto simples, sem ligação) mas `/versao` não tem secção de correções.
- A página promete a frase «Fonte: Assembleia da República, dados abertos. Consultado em 2026-11-29.» Na página de proposta é quase essa (com 29/11/2026); no rodapé é outra («Dados: Assembleia da República (dados abertos), consultados em …»). Formato de data misto: ISO (2026-11-29) nos textos, dd/mm/aaaa no resto.

**Regra proposta (uma só fonte de verdade + verificação automática):**
1. Ficheiro único `apps/web/content/versoes.json`: lista de entradas `{ alvo: "site" | "<slug do texto>", versao, data, tipo: "alteração" | "correção", resumo }`.
2. O rodapé mostra a última entrada `site` (versão **e a data dessa entrada**, nunca a data do build). Cada texto mostra a sua versão e histórico gerados a partir das entradas (deixa de haver linha escrita à mão no `.md`). `/versao` é gerada a partir do mesmo ficheiro, por data, com correções destacadas.
3. Esquema: site `0.N` sobe em qualquer alteração visível ao público (design, funcionalidade, texto legal); textos legais `X.Y`: Y para redação, X para alteração de sentido/obrigações (esta exige entrada própria e revisão do texto «Enquadramento legal»). A data dos dados («consultados em») é independente e nunca é "versão".
4. Verificação em CI (`scripts/verificar-versoes.mjs`, antes do build): falha se (a) o hash de um texto, ou dos ficheiros de layout/páginas, mudou sem entrada nova; (b) a versão no rodapé ≠ última entrada; (c) um texto tem versão ≠ a da sua última entrada; (d) formato de data fora de dd/mm/aaaa nas páginas públicas.
5. Verificação pós-deploy (o `site.yml` já faz curl às páginas): comparar o que está online (rodapé, `/versao`, versão de cada texto) com `versoes.json` e falhar a execução se divergir.
6. Checklist em cada PR que toque `apps/web` ou nos textos: "Versão/histórico revistos". O checklist de revisão de UX desta avaliação (secção 7) corre antes de cada publicação.

### 2.2 Página inicial extensa e pouco dinâmica — confirmado
Medido: 91 px de aviso + 123 px de cabeçalho antes de qualquer conteúdo (telemóvel); hero 600 px; passos 192 px; filtros 744 px; cada cartão ~250 px. Há informação repetida: os 4 números duplicam o filtro de estado; os 3 passos repetem o texto de apresentação; "votações em preparação" aparece no aviso global, na frase da página inicial, em cada proposta e em "O que vai mudar".

Proposta (ver protótipo): hero com título + uma linha; carrossel de objetivos; separadores; filtros com 3 campos visíveis e os restantes em "Mais filtros"; os 4 números passam a **chips de estado clicáveis** (substituem a caixa de números e o select de estado); lista compacta com 10 itens + "Mostrar mais 20". Previsão: primeira proposta a ~900 px no telemóvel em vez de ~2 000 px.
Não remover o aviso global «Votações em preparação» sem a decisão jurídica já tomada; reduzi-o a uma linha. Retirar apenas a repetição na própria página inicial.

### 2.3 Carrossel de objetivos
Cinco frases curtas (≤ 12 palavras, para caberem em 3 s), cada uma com página que a sustenta (regra: **só entra frase que se prove numa página pública**):
1. «Todas as propostas da Assembleia da República, num só lugar e em linguagem clara.» (Dados/Metodologia)
2. «Para cada proposta: em que fase está, quem a apresentou e como votou cada partido.» (página de proposta)
3. «Cada página liga ao registo oficial. Confirme sempre na fonte.» (Fontes e reutilização)
4. «Os dados são apresentados da mesma forma para todos os partidos, com as regras à vista.» (Metodologia, Neutralidade e financiamento)
5. «Em preparação: dar ao público a possibilidade de opinar de forma anónima e voluntária, quando cumprirmos os requisitos legais.» (O que vem a seguir)

Evitar: «sem agenda», «independente de partidos», «imparcial», «a opinião do povo», «representa a população» (a página já diz que não é sondagem), qualquer promessa de data. A frase 4 é afirmação de método, não de caráter: confirmar com o texto «Neutralidade e financiamento» antes de publicar. Todas as frases passam pela lista de palavras proibidas no checklist (secção 7).
Comportamento: rotação a cada 8 s, pausa permanente com botão, pára ao pairar/focar, **sem rotação automática com `prefers-reduced-motion`**, setas e pontos com alvo ≥ 28 px, `aria-roledescription="carrossel"`, sem JS mostra a lista das 5 frases. Para a frase não ser lida por leitores de ecrã a cada troca: `aria-live="off"` com rotação, `polite` só quando o utilizador navega.

### 2.4 Separadores "Explorar propostas" / "O que vem a seguir" — hoje não é um separador
Hoje: «Explorar propostas» é âncora para `#filtros` e «O que vem a seguir» navega para `/o-que-vai-mudar/`; parecem separadores (botões lado a lado), comportam-se como duas coisas diferentes e sem "voltar".
Proposta: padrão **tabs** (WAI-ARIA): `role=tablist/tab/tabpanel`, setas esquerda/direita, estado selecionado visível por sombreado + sublinhado grosso + peso (não só cor), e o estado vai para o hash (`#propostas`, `#a-seguir`) para o botão "voltar" do browser e as ligações partilháveis funcionarem. O aviso global passa a apontar para `/#a-seguir`. Manter `/o-que-vai-mudar/` (existe nos posts do Instagram e no sitemap), a mostrar **o mesmo componente Astro** que o separador, para não duplicar conteúdo. Opcional, a decidir: um terceiro separador «Partidos em números» quando as estatísticas saírem (a plataforma já o trata no menu; evitar ter os dois).

### 2.5 Ligação para o Instagram — nunca existiu no site (resolvido entretanto no `main` pela thread da plataforma, `INSTAGRAM_URL`)
Verificado no histórico git: o site nunca teve ligação ao Instagram. Só há o texto "@pulsoaberto.pt" em «O que vai mudar» (sem ligação). Se o responsável se lembra de uma ligação, foi na bio do Instagram a apontar para o site (feita), não o contrário.
Proposta: ligação `https://www.instagram.com/pulsoaberto.pt/` (`rel="noopener me"`, texto «Instagram @pulsoaberto.pt», sem logótipo da Meta) no rodapé e em «O que vem a seguir»; não na barra principal. Atualizar a Política de Privacidade só se o site passar a embeber conteúdo da Meta (não é o caso: é uma ligação simples).

## 3. Problemas priorizados

**P1 — corrigir já**
1. Versão/histórico/changelog incoerentes e data do build como data de versão (2.1).
2. Filtros e posição na lista perdem-se ao abrir uma proposta e voltar (a lista é renderizada por JS, sem estado no URL nem `sessionStorage`). Proposta: filtros no query string (`?estado=aprovada&q=…`) e restauro ao voltar; ligação «← Voltar às propostas» nas fichas com os filtros.
3. Extensão da página inicial (2.2) e separadores (2.4).
4. Ligação ao Instagram (2.5).
5. **Cores de estado com valor**: Aprovada a verde e Rejeitada/Retirada/Prejudicada a vermelho sugerem "bom/mau" e contrariam a neutralidade que defendemos e o pedido de poucas cores. Proposta: um único tom neutro; o estado distingue-se por rótulo + ícone/forma (✓, ✕, contorno tracejado para «em curso»), como no protótipo.
6. Controlos de formulário com borda de 1,34:1 (claro) / 1,48:1 (escuro); WCAG 2.2 1.4.11 pede 3:1 para o limite de campos. Subir para ≥ 3:1 (`--ctl`, no protótipo).

**P2**
7. Hierarquia de títulos: cada cartão da lista usa `<h2>` debaixo do `<h2>` «Propostas da XVII Legislatura» (40+ `h2`). Passar a `h3`.
8. `#resumo` (`aria-live=polite`) é reescrito a cada tecla na pesquisa: usar debounce (~250 ms) e só anunciar quando acabar.
9. Alvos de toque: 15 elementos < 32 px no telemóvel (ligações do rodapé com 19 px de altura, ligações do menu). Passar a ≥ 36 px (rodapé) e ≥ 44 px (menu, botões, chips, campos) — WCAG 2.2 exige 24 px, a boa prática 44 px.
10. Cabeçalho no telemóvel ocupa 123 px (logótipo de 220 px + menu em 2 linhas) mais 91 px do aviso (3 linhas). Logótipo ≤ 160 px, menu numa linha, aviso numa linha → ~110 px em vez de 214 px.
11. Navegação: o menu principal só tem 3 entradas; «Fontes», «O que vai mudar», «Neutralidade» só no rodapé, e o rodapé tem 8–9 ligações numa só linha de texto. Propor: menu = Propostas · Partidos em números (quando existir) · Sobre; rodapé em 3 grupos curtos (Sobre o projeto / Dados e método / Legal e contacto). O logótipo e «Propostas» apontam ambos para `/` (redundante mas aceitável).
12. Datas em formatos diferentes (ISO vs dd/mm/aaaa). Uma função/forma só; ISO nunca visível ao público.
13. A frase de fonte do rodapé difere da prometida em «Fontes e reutilização» (2.1). Um só componente «Fonte» para rodapé e fichas, com a redação que o texto legal promete (decisão do responsável/jurídico se mudar a redação).
14. Promessa «registamos a correção em /versao» sem secção de correções (2.1).
15. O índice (`/indice.json`) tem 1 033 KB descomprimidos e é descarregado em todas as visitas à inicial, mesmo para quem só lê «Sobre». Sem urgência hoje; passar a carregar só ao interagir com a lista e, mais tarde, a paginar por partição.
16. Sem JavaScript a lista não existe e o `noscript` remete para `sitemap.xml` (ilegível para pessoas). Proposta: a inicial gerada no servidor com os 20 mais recentes + ligação a `/propostas/2/…` estáticas, ou pelo menos uma página `/todas/` simples.

**P3**
17. O interruptor de tema usa «☀/☾» como texto; garantir `aria-checked` sincronizado (já está) e rótulo visível ou `title`; tema inicial segue o sistema (bom).
18. `.selo` em `em curso` tem a mesma forma que o resto: usar contorno tracejado (acessível sem cor).
19. Ligações «Saber mais» no aviso e «Diga-nos» nas fichas: texto de ligação demasiado genérico fora de contexto (WCAG 2.4.4); usar «Saber mais sobre as votações em preparação» (ou `aria-label`).

Pontos que já estão bons (não mexer): ligação «Saltar para o conteúdo», `lang=pt-PT`, tema claro/escuro respeitando o sistema, contrastes de texto (todos ≥ 5,5:1 em ambos os temas), foco visível de 3 px, migalhas nas páginas de texto, sem overflow horizontal a 375 px, `prefers-reduced-motion` já tido em conta no interruptor.

## 4. Protótipo
`docs/design-ux/prototipo-home.html` (ficheiro único, abre no browser, dados de exemplo): cabeçalho/aviso compactos, carrossel acessível, separadores com hash, chips de estado, filtros recolhíveis, lista compacta, estados neutros, rodapé com versão e Instagram, interruptor de tema. Capturas: `proto-desktop-claro.png`, `proto-mobile-escuro.png`, `proto-desktop-aseguir-escuro.png`.
Limitações: não liga aos dados reais; o separador «Mais filtros» é só indicativo; o carrossel não foi testado com leitor de ecrã.

## 5. Plano de implementação (a coordenar com a thread «Construir plataforma»)
Não mexer em `main` até haver aprovação. Para evitar conflitos com a thread que edita estatísticas, filtro por período e glossário, propõe-se sequência em PRs pequenos, cada um com o ficheiro-dono indicado:

| PR | Conteúdo | Ficheiros | Conflito provável |
|---|---|---|---|
| 1 | Sistema de versões (`versoes.json`, geração do rodapé/textos/`/versao`, CI) | `Base.astro` (rodapé), `prepare-textos.mjs`, `versao.astro`, `CHANGELOG.md`→`versoes.json`, `.github/workflows/site.yml` | Baixo (rodapé) |
| 2 | Tokens (`--ctl`, selos neutros), alvos de toque, cabeçalho e aviso compactos, hierarquia h2→h3 | `Base.astro`, `lista.js` | Médio com glossário/filtros |
| 3 | Inicial: carrossel + separadores + chips + filtros recolhíveis + estado no URL | `index.astro`, `lista.js`, `o-que-vai-mudar.astro` (componente partilhado) | **Alto**: esta é a página que a outra thread também toca |
| 4 | Navegação/rodapé em grupos, Instagram, formato de datas, «Fonte» num só componente | `Base.astro`, textos | Médio |
Pedido à outra thread: avisar quando houver PR aberto sobre `index.astro`/`lista.js`/`Base.astro`, para esta thread fazer o PR 3 por cima do estado dela (ou o inverso).
Esforço estimado (inclui testes e QA em claro/escuro e 375 px): PR1 ~½ dia, PR2 ~½ dia, PR3 ~1–1,5 dias, PR4 ~½ dia.

## 6. Decisões que precisam do responsável
1. Aprovar o conjunto de 5 frases do carrossel (e validar a frase 4 com a neutralidade).
2. Estados neutros (sem verde/vermelho): aprovar? (recomendado)
3. Terceiro separador «Partidos em números» na inicial, ou só no menu? (recomendo só no menu)
4. Ligação ao Instagram no rodapé e em «O que vem a seguir»: aprovar.
5. Aprovar a regra de versões (secção 2.1) e o esquema 0.N / X.Y.

## 7. Checklist de revisão (repetir antes de cada publicação)
- Versão do rodapé = última entrada de `versoes.json`; cada texto com versão igual à da sua entrada; data = data da alteração, nunca a do build; `/versao` e correções atualizados.
- Datas em dd/mm/aaaa; frase de fonte igual à prometida no texto legal.
- Todas as ligações do menu, rodapé, carrossel e separadores respondem 200 e abrem onde é esperado; nenhuma ligação interna a abrir outra página quando parece separador.
- Frases do carrossel: cada uma tem página de suporte; nenhuma contém «sem agenda», «independente», «imparcial», «representa», «sondagem» sem contexto, promessa de data.
- Nenhuma cor com valor (verde/vermelho) em estados; poucas cores; tema claro e escuro verificados.
- Contraste de texto ≥ 4,5:1 e de bordas de controlos ≥ 3:1; foco visível; alvos ≥ 44 px (≥ 36 px em rodapé); sem overflow horizontal a 375 px.
- Títulos em ordem (h1 → h2 → h3); um só `h1`.
- Teclado: percorrer a inicial só com Tab/setas; separadores e carrossel operáveis; sem JS, a página continua útil.
- Duplicações: nenhuma informação repetida em dois blocos da mesma página (números vs filtro, passos vs hero, avisos).

## 8. Especificação do cabeçalho (medida, a replicar na implementação)
- Os SVG do logótipo têm margem interna assimétrica (medida por píxeis, em 445×120: tinta de x 15,5 a 423,75 e y 5,5 a 114,25). Recortar o `viewBox` à tinta: `viewBox="15.5 5.5 408.25 108.75"`; assim o logótipo alinha com a coluna de conteúdo.
- Desktop: padding vertical do cabeçalho 16/16 px; logótipo 48 px de altura; menu e interruptor centrados no eixo do logótipo; interruptor à direita alinhado com a coluna.
- Telemóvel: linha 1 com 12 px acima e 12 px abaixo do logótipo (40 px de altura), interruptor centrado no mesmo eixo; linha 2 com o menu, separada por filete, primeira ligação alinhada à esquerda com o logótipo.
- Verificado no protótipo (1280 px e 390 px): margens superior/inferior do logótipo iguais, borda esquerda do logótipo = borda esquerda do título, borda direita do interruptor = borda direita da coluna.

## 9. Estado da implementação (2026-11-29, ramo `claude/project-thread-xylr8d`)
Implementado: registo único de versões com verificação (`apps/web/content/versoes.json`, `scripts/verificar-versoes.mjs`, teste em `apps/web/test/versoes.test.js`, verificação pós-deploy no `site.yml`); estados neutros; cabeçalho simétrico; carrossel; separadores com endereço; chips de estado; «Mais filtros»; paginação com endereço partilhável; rodapé em grupos; alvos de toque e contraste de controlos. Validado com axe-core (WCAG 2.2 AA e boas práticas) em 9 páginas, claro/escuro, 1280 px e 390 px: 0 violações; e testes de navegador (rotação, pausa, separadores, voltar, filtros no endereço). Não validado: leitor de ecrã real, teste com pessoas, dispositivos físicos.
Modo eleitoral (verificado): existe em código para as estatísticas (`jobs/ingest/estatisticas.config.json`, `periodo_eleitoral {ativo, ate}`; esconde os blocos comparativos, com aviso e sem CSV). Esta alteração não acrescenta conteúdo que ele deva ocultar (nenhuma frase do carrossel apresenta resultados ou opinião do público como facto). Continua sem modo eleitoral o resto do site, nomeadamente a posição de cada partido nas páginas das propostas e a futura votação do público (backlog J1); o filtro «Posição de um partido» da lista usa esses mesmos dados oficiais.
