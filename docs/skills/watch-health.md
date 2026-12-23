# watch-health

Verifica a saúde de um serviço em produção pelos sinais que importam, compara com o esperado e dá um veredicto por indicador: `OK`, `BREACH` ou `UNKNOWN`. Só lê; nunca mexe em produção.

![Diagrama animado do watch-health: o agente consulta errors, latency, traffic, saturation e o burn de SLO em duas janelas, o avaliador aplica os limites de health.md e dá OK, BREACH ou UNKNOWN para cada um; o BREACH vira aviso e card FIX, e a decisão de rollback é de uma pessoa](../assets/gifs/watch-health.gif)

<sub>Exemplo ilustrativo: repositório e dados fictícios.</sub>

## Quando usar

- Para saber como está um serviço: *"/watch-health api"*, *"como está a produção?"*.
- Depois de um deploy: *"o deploy quebrou algo?"*, *"fica de olho no release"*.
- Para checar SLO: *"estamos queimando o error budget?"*.

## O que acompanha

| Sinal | Mede | Compara com |
| :--- | :--- | :--- |
| Errors | Taxa de falhas | Limite absoluto e baseline |
| Latency | p95 ou p99 | Limite absoluto e baseline |
| Traffic | Requisições por minuto | Baseline, para cima e para baixo |
| Saturation | O recurso que acaba primeiro | Limite absoluto |
| SLO burn | Velocidade de consumo do error budget | Janela longa **e** curta |

A baseline é a mesma janela uma semana antes ou, num deploy, o período anterior a ele.

## Como funciona

1. **Define as janelas.** Desconta o atraso de ingestão e, depois de um deploy, espera o serviço assentar.
2. **Coleta.** Roda as consultas de `docs/agents/health.md` no provedor configurado. Há pontos de partida para Datadog, New Relic, CloudWatch e Prometheus.
3. **Decide.** `scripts/evaluate.sh` aplica os limites do time. O veredicto vem da regra, não da impressão do modelo.
4. **Investiga o `BREACH`.** Quando começou, o que mudou, onde se concentra. Fato e hipótese ficam separados.
5. **Relata e avisa.** Notificação e um card `[FIX]` por problema, proposto ou criado conforme a configuração.

## Por que existe `UNKNOWN`

Consulta que falhou, métrica vazia, amostra pequena ou limite que ninguém definiu não são "tudo bem". Serviço fora do ar também mostra zero erros. Nesses casos, o relatório diz o que falta para responder.

## Limites

- Só leitura: sem rollback, restart, scale nem mudança de alerta, mesmo com `BREACH`. Ela recomenda, e uma pessoa decide.
- Os limites são do time. A skill não inventa número.
- Não substitui alertas: roda quando alguém pede ou agenda.

**Próximo passo:** com `BREACH`, a triagem do card `[FIX]` e o [`run-card`](run-card.md).
Especificação completa para o agente: [`skills/watch-health/SKILL.md`](../../skills/watch-health/SKILL.md).
