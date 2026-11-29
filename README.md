# Pulso Aberto

Plataforma pública e independente que espelha as iniciativas da Assembleia da República e mostra a opinião de quem vota, de forma anónima. **Não é uma sondagem**: é uma amostra auto-selecionada.

Estado: em construção (Fase 0, validação técnica). Plano técnico: `docs/`.

## Princípios
- Anonimato por desenho: sem contas, sem IP guardado.
- Código aberto; segredos fora do repositório (GitHub Secrets).
- Orçamento zero na fase inicial.

## Estrutura (prevista)
- `jobs/ingest`: ingestão dos dados abertos da AR.
- `apps/api`, `apps/web`, `packages/shared`: criados nas fases seguintes.
