---
channel: chat
target: '#loja-dev'
secret_env: —
events: [parked, pr_opened, pr_merged, attack_survived, ci_broken_base, health_breach]
mention_on: [parked, attack_survived, health_breach]
---

# Notificações

| Operação | Meio | Como |
| :--- | :--- | :--- |
| `notify.send` | cli | `node .sim/sim.js notify send --body "{text}"` |
