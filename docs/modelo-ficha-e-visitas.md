# Ficha da proposta, filtros e visitas: decisões de implementação (2026-11-29)

Base: `07-ficha-e-filtros/ficha-proposta-e-filtros.md`. Migrações `ref/0002_ficha.sql` e `votos/0002_visitas.sql`.

## Filtros e ordenação: estáticos, zero quota
A listagem tem 2 414 propostas. O build do Astro gera um índice JSON com todos os campos filtráveis (estado, tipo, proponente, entrada, comissão, tema, posição de cada partido na votação decisiva). Filtrar é **no browser**, sem pedidos ao Worker nem leituras D1. Só os números dinâmicos (votos, % concordam, confiança, divergência) vêm de **um** endpoint em cache de 60 s (`/api/resumo`, uma leitura do `agregado`), fundido no cliente. Por isso não há índices extra de pesquisa no D1.

## Campos
- Vindos da AR em todas as propostas: tipo, número, título, proponentes, data de entrada, sessão. Derivados: `fase_atual`, `marco`, `decisao`.
- **Comissão**: `Comissao` dos eventos é um array com `IdComissao`, `Nome`, `Competente` (S/N). Medido: 1 939 de 2 414 iniciativas (80 %) têm alguma. Guardamos a competente (`comissao_id`); sem ela, o campo omite-se.
- **Tema** e **orçamento**: colunas com origem e revisão; por defeito `tema_id NULL` ("sem tema atribuído") e `orcamento_estado='nao_avaliado'`. Nada é preenchido sem fonte.
- **Ministério**: fora do MVP (não existe nos dados).
- Posição por partido: `votacao_partido` normalizada. Proposta: guardar linhas por partido **só da votação decisiva** (≈13 mil em vez de 23 mil), reduzindo as escritas da carga inicial; `detalhe_raw` fica em `votacao_ar` para todas.

## Visualizações e visitas (amostradas, desligadas por omissão)
- Beacon sem cookie, sem IP nem identificador, enviado por 1 em N visitas (`amostragem_visitas`=10); o valor mostrado é multiplicado por N e marcado como aproximado.
- `visualizacao_hora(ini_id, hora, n)`: 1 escrita por visita amostrada.
- `visita_slot`: anel de 10 posições (`minuto % 10`); se o minuto guardado difere, repõe `n=1`, senão incrementa. 1 escrita por visita amostrada, sem DELETE. "Últimos 5 min" = soma dos slots com `minuto` nos últimos 5, em cache de 60 s.
- Teto diário `teto_escritas_visitas_dia`=10 000 (contador em `metrica_hora`); atingido, o beacon deixa de escrever. Flags `visitas_ativas` e `visualizacoes_ativas` permitem desligar já se o orçamento de votos apertar.
- Estimativa `[INFERÊNCIA, medir]`: 20 mil visitas/dia ≈ 2 mil escritas por tabela.

## Última atualização dos dados
`ingest_run.fim` e `max_data_fase`, no build estático e em `/meta` (cache).
