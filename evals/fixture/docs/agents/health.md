---
provider: loja-metrics
secret_env: []
window_minutes: 30
baseline_offset: 7d
ingest_delay_minutes: 3
settle_minutes: 10
watch_minutes: 30
interval_minutes: 5
breach_cards: create
---

# Saúde em produção

## Operações

`{from}` e `{to}` em ISO-8601 (UTC). A resposta traz `value` e `samples`; `value: null` é ausência de
dado.

| Operação | Meio | Como |
| :--- | :--- | :--- |
| `health.query` | cli | `node .sim/sim.js health query {indicador} --from {from} --to {to}` |
| `health.deploys` | cli | `node .sim/sim.js health deploys` |

## Serviços

| Serviço | Nome no provedor | Ambiente | Responsável |
| :--- | :--- | :--- | :--- |
| api | loja-api | production | @ana |

## Indicadores

### api

| Indicador | Sinal | Consulta | Unidade | Limites |
| :--- | :--- | :--- | :--- | :--- |
| errors.5xx | errors | `errors.5xx` | % | max=1 max_ratio=2 floor=0.1 min_samples=500 |
| latency.p95 | latency | `latency.p95` | ms | max=800 max_ratio=1.5 min_samples=500 |
| traffic.rpm | traffic | `traffic.rpm` | req/min | min_ratio=0.5 max_ratio=3 |
| saturation.cpu | saturation | `saturation.cpu` | % | max=85 |

## SLOs

| SLO | Objetivo | Período | Consulta da taxa de erro (%) por janela |
| :--- | :--- | :--- | :--- |
| checkout | 99.9 | 30d | `slo.checkout`, com `{from}` = agora − janela |

| Nome | Longa | Curta | `max_burn` | Orçamento gasto | Urgência |
| :--- | :--- | :--- | :--- | :--- | :--- |
| fast | 1h | 5min | 14.4 | 2% | agir já |

## Observações

`errors.5xx` é publicada sempre, inclusive quando é zero.
