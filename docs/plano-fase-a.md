# Fase A: só consulta (2026-11-29)

Decisão do responsável: lançar já a consulta das propostas da AR (sem votos, sem texto livre, sem IA sobre utilizadores), com o Instagram a crescer em paralelo. A Fase B (votos públicos, requisitos J1–J6 de `backlog-requisitos-juridicos.md`) só depois de haver tração **e** de cumprida a checklist legal. Âmbito legal: `07-juridico/05-faseamento.md` (11 itens).

## Simplificação técnica
A Fase A não precisa de D1 nem de Worker de leitura. O site é **100 % estático**:
1. Workflow agendado (1×/dia): descarrega o ficheiro da AR, normaliza com o código já existente (`jobs/ingest`), deriva estado e votação por partido, e escreve JSON em disco.
2. Build Astro gera uma página por proposta (≈2 414) e um índice JSON para os filtros no browser (decisão em `modelo-ficha-e-visitas.md`).
3. Deploy dos ficheiros estáticos para a Cloudflare (Workers com assets estáticos). Pedidos a ficheiros estáticos não gastam a quota de pedidos de Worker nem escritas D1. Custo: zero.
4. As bases D1 e o Worker de API ficam prontos para a Fase B, sem uso na A.

Consequência: o orçamento de escritas D1 e a carga inicial deixam de estar no caminho crítico.

## Backlog reordenado
| # | Item | Dep. | Est. | Estado |
|---|---|---|---|---|
| A1 | Pipeline estático: ingestão → JSON → índice de filtros (reutiliza normalização, estado e parser; falta escrever ficheiros e a política de tipos publicados) | — | 1,5 d | em curso |
| A2 | Site Astro: lista com filtros (estado, tipo, proponente, entrada, comissão, posição de um partido), página da proposta (título, proponentes, marco/decisão, linha do tempo, votação por partido, texto oficial e formato, atribuição à AR com data e ligação ao registo oficial), PT-PT, acessibilidade, SEO e Open Graph; sem logótipos de partidos nem fotos | A1 | 3 d | por fazer |
| A3 | Páginas legais e de método da Fase A (o que somos, privacidade curta, neutralidade e financiamento, base legal, metodologia só de dados, contacto/responsável, "em breve: votação") a partir dos `textos/` da thread jurídica; rodapé "Pulso Aberto · Um projeto TOP — Transparência e Opinião Pública" e versão `vX.Y · data` + `/versao` | texto final | 1 d | por fazer |
| A4 | "Reportar erro" por email nos dados (sem formulário nem cookies) | A3 | 0,25 d | por fazer |
| A5 | Deploy automático por GitHub Actions (build + `wrangler deploy` de assets), primeiro em `*.workers.dev`, depois em `pulsoaberto.pt` | A2 | 1 d | por fazer |
| A6 | Domínio: zona Cloudflare (criada), nameservers na Amen, domínio personalizado no deploy | Amen | 0,5 d | **bloqueado: código de identidade da Amen** |
| A7 | Email dedicado `contacto@pulsoaberto.pt` com Cloudflare Email Routing (grátis) a reencaminhar para o Proton; exige zona ativa e verificação do destino por link | A6 | 0,5 d | por fazer |
| A8 | Medição sem cookies: **Cloudflare Web Analytics** se a documentação confirmar que não usa cookies nem identificadores; senão, contadores agregados amostrados (já desenhados) | A6 | 0,5 d | a confirmar |
| A9 | Teste de aceitação: Lighthouse ≥ 90 em acessibilidade e SEO, 2 414 páginas geradas, zero chamadas a terceiros, nenhum cookie | A2 | 0,5 d | por fazer |
| — | Instagram em paralelo: já operacional; ver `04-instagram/` | — | — | feito |

Total ≈ 8,5 dias de trabalho concentrado.

## O que falta para publicar
1. **Do responsável:** (a) código de identidade da Amen por email e mudança dos nameservers (eu faço o resto); (b) confirmar o nome do responsável a publicar e o endereço de contacto; (c) ok à medição por Cloudflare Web Analytics.
2. **Da thread jurídica:** textos finais de `textos/*.md` (o que somos, privacidade A, neutralidade/financiamento, base legal) e a confirmação da condição de reutilização dos dados da AR.
3. **Meu:** A1 a A5, A9. Posso publicar **antes do domínio** num endereço `*.workers.dev` para o responsável rever; o domínio entra quando a Amen deixar.

## Fora da Fase A (não construir agora)
Votação, agregados, demografia, justificações, clusters de IA, modo eleitoral, Turnstile, anti-fraude, retenção de textos, contadores de visualizações. As migrações já existentes ficam por aplicar.
