# Requisitos jurídicos no backlog (2026-11-29)

Origem: `07-juridico/01-checklist-lancamento.md` e `02-modo-eleitoral-spec.md`. Migrações `ref/0003` e `votos/0003`. Entram na Fase 4 (votação) e 9 (lançamento); os marcados P0 bloqueiam o lançamento.

| ID | Requisito | P | Est. | Aceitação (testável) |
|---|---|---|---|---|
| J1 | **Modo eleitoral**: tabela `periodo_eleitoral`; flag calculada por data UTC com margem (−24 h do início, +2 h após o fecho) e override `modo_eleitoral_override` (auto/on/off) sem deploy; a API devolve `resultados_ocultos:true` e `Cache-Control: no-store` nos resultados; o site mostra o estado oficial e "Resultados ocultos durante o período eleitoral"; embed/API pública igualmente | P0 | 3 | Teste automático: com a flag ativa, nenhum endpoint devolve totais, percentagens, demografia ou clusters e nenhuma cópia em cache sobrevive; os votos continuam a ser aceites |
| J1b | `instagram-publish` recusa posts de resultados em modo eleitoral; workflow semanal que avisa 14 dias antes de um período conhecido | P0 | 1 | Teste do workflow com flag ligada: falha sem publicar |
| J2 | **Versão**: rodapé "vX.Y · data" a partir do build; página `/versao` gerada de `CHANGELOG.md`; `consent_version` gravado em cada voto (config `consent_version`) | P0 | 1,5 | O rodapé mostra a versão do deploy; um voto novo tem `consent_version` igual à config; mudar o texto legal exige subir a versão |
| J3 | **Clusters de IA sem revisão humana**: aviso fixo "Gerado por IA, sem revisão humana", botão reportar (`cluster_reporte`), filtro de dados pessoais e nomes antes de publicar, `bloqueio_termo`, mínimo `cluster_min_textos` por cluster, registo de modelo/versão do prompt/data (já em `cluster_run`/`cluster`) | P0 antes de ligar `ia_publica` | 3 | Um cluster com nome próprio, contacto ou termo bloqueado nunca é publicado; um cluster abaixo do mínimo não aparece; reporte despublica até revisão |
| J4 | Texto fixo "Participação aberta; não é sondagem" em todas as páginas de resultados, no embed e nos cartões do Instagram | P0 | 0,5 | Teste de snapshot: presente em todas as rotas de resultados |
| J5 | **Retenção do texto bruto** das justificações: 90 dias após o último voto da proposta (`retencao_texto_bruto_dias`). Job diário: para cada proposta, se `MAX(voto.created_hour)` é anterior a 90 dias, apaga o texto bruto (`UPDATE ... SET texto=NULL`); os clusters já publicados mantêm-se sem o texto | P0 | 1,5 | Teste com relógio simulado: texto apagado ao dia 91; proposta com voto novo reinicia a contagem; o job respeita o orçamento de escritas (lotes) |
| J6 | **Declaração "tenho 16 anos ou mais"** antes do primeiro voto (`idade_minima`=16; a lei fixa 13, os 16 são regra do projeto), guardada só como aceitação no dispositivo e na `consent_version`; sem pedir a data de nascimento | P0 | 0,5 | Sem a declaração não há voto; nenhuma data de nascimento é recolhida |

Notas de design:
- Modo eleitoral e orçamento de escritas: não gasta escritas; a flag é lida da `config` em cache de 60 s, por isso o override leva até 1 minuto a aplicar-se.
- Retenção: o job apaga por lotes e conta as escritas no orçamento diário; começa por propostas com mais texto.
- Pendente da thread jurídica: confirmar a versão atual da Lei 10/2000 e o âmbito para eleições locais (aplica-se sempre, por simplicidade).
