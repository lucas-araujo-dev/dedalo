---
channel: {{tracker-comment | pr-comment | chat | email | none}}
target: {{canal, lista ou —}}
secret_env: {{NOME_DA_VARIAVEL | —}}   # só o NOME da variável; o valor nunca vai para o repo
events: [parked, pr_opened, pr_merged, attack_survived, ci_broken_base]
mention_on: [parked, attack_survived]   # eventos que mencionam o responsável humano
---

# Notificações

## Operações

| Operação | Meio | Como |
| :--- | :--- | :--- |
| `notify.send` | {{cli/mcp/api/manual}} | {{...}} |
| `notify.send` (fallback) | cli/mcp/api | comentário no card (`tracker.comment`) ou no PR (`host.pr.comment`) |

## Formato

Uma linha de título, até 3 linhas de contexto e um link (card, PR ou comentário de park), no
idioma `docs`. Exemplo: `⏸️ park B6 em #123: migração remove coluna usada pelo app mobile. Decisão: <link>`
