# Vigia das tarefas planeadas

Objetivo: perceber logo que algo definido não acontece (tarefa agendada que não arrancou, workflow que falhou, página do site em baixo) e ter um único sítio onde o alerta aparece.

## Como funciona
- Workflow `vigia-geral` (`jobs/vigia/`), de 15 em 15 minutos (cron `7,22,37,52 * * * *`, UTC; redundante porque o agendador do GitHub descarta execuções: a 01/12 faltaram execuções de hora a hora e todas as rondas do `instagram-diario` até às 15:05). Só leitura, mais criar/fechar uma issue. Custo 0 € (repositório público).
- As horas esperadas **não são copiadas**: lêem-se dos `cron:` de cada workflow em `.github/workflows/`. Uma tarefa está **em falta** se, passada a tolerância, não existe nenhuma execução agendada desde a última hora prevista (o agendador do GitHub atrasa até ~2,5 h; por isso a tolerância é de 3–6 h).
- Está **falhada** se a última execução relevante (agendada, ou push na `main`) terminou em falha, nos últimos 14 dias. Uma execução seguinte com sucesso limpa o alerta. Execuções de PRs/ramos e manuais não contam.
- Alerta ainda: workflow **desativado** pelo GitHub (acontece após 60 dias sem atividade) e páginas de `inventario.json › sites` que não respondam 200 (2 tentativas).
- **Ponto único de alerta**: issue "Vigia: tarefas planeadas ou páginas com problemas". Criada no primeiro problema (email), comentada só quando surge um problema **novo** (email), atualizada em silêncio, e fechada sozinha com comentário "Resolvido" quando tudo volta ao normal. A deduplicação usa um marcador `vigia-chaves` no corpo da issue (sem estado externo).
- Resumo do estado: tabela no corpo da issue (quando há problemas) e no *Summary* de cada execução do workflow `vigia-geral` (tudo normal incluído).
- `instagram-vigia` mantém a sua própria issue (API da Meta / post agendado); a vigia geral não duplica falhas desse workflow (`alerta_proprio`), mas vigia se ele arranca.

## Adicionar uma tarefa nova
1. Criar o workflow com `schedule:` (só formas `M H * * *`, `M H * * D` ou `M * * * *`).
2. Acrescentar uma entrada em `jobs/vigia/inventario.json` (descrição, tolerância). **O CI falha se faltar**.
3. Nada mais: a hora esperada vem do cron.

## Inventário (UTC; Lisboa = UTC+0 no inverno, +1 no verão)
| Workflow | Horas (cron) | Tolerância |
|---|---|---|
| `site.yml` | 06:30 diário (e push na main) | 4 h |
| `resumos.yml` | 05:15 diário | 4 h |
| `estatisticas-golden.yml` | segundas 07:00 | 6 h |
| `instagram-token-watch.yml` | segundas 07:17 | 6 h |
| `instagram-diario.yml` | 10 crons redundantes, 13:30–21:05 (conta o mais cedo, 13:30; basta uma execução por dia) | 1,5 h |
| `instagram-vigia.yml` | 12:15, 20:40, 21:40 (issue própria) | 4 h |
| `vigia-geral.yml` | minutos 7, 22, 37, 52 de cada hora | 1,5 h |
| `ci.yml` | push na main e PRs (só se vigiam falhas na main) | n/a |

## Limites conhecidos
- A vigia não se consegue vigiar a si própria: se o GitHub deixar de a correr, não há alerta (mitigação: uma execução falhada da própria vigia gera o email normal de falha do GitHub; ao regressar, deteta o atraso das restantes).
- Não deteta uma tarefa que corre mas produz o resultado errado (isso é papel de cada job: ver `instagram-vigia`, `estatisticas-golden`).
- Só vigia o GitHub Actions e o site; Cloudflare, domínio e Meta (token) ficam cobertos por `instagram-token-watch`, `instagram-vigia` e pelas verificações de páginas.
