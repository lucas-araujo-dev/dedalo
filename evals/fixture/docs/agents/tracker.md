---
tracker: loja-tracker
project: loja
card_id_pattern: '\d+'
states:
  backlog: backlog
  ready: ready
  in_progress: in_progress
  in_review: in_review
  parked: parked
  done: done
state_mechanism: status
epic_mechanism: parent
---

# Tracker

Os cards ficam no tracker da loja, acessado pela CLI `node .sim/sim.js tracker`.

## Operações

| Operação | Meio | Como |
| :--- | :--- | :--- |
| `tracker.read` | cli | `node .sim/sim.js tracker read {id}` |
| `tracker.search` | cli | `node .sim/sim.js tracker search "{text}"` |
| `tracker.list_ready` | cli | `node .sim/sim.js tracker list-ready` |
| `tracker.create` | cli | `node .sim/sim.js tracker create --title "{title}" --body-file {body_file} --state {state} --label {label}` |
| `tracker.move` | cli | `node .sim/sim.js tracker move {id} {state}` |
| `tracker.comment` | cli | `node .sim/sim.js tracker comment {id} --body-file {body_file}` (ou `--body "{text}"`) |
| `tracker.label` | cli | `node .sim/sim.js tracker label {id} --add {label}` / `--remove {label}` |
| `tracker.assign` | cli | `node .sim/sim.js tracker assign {id} --to agente` |
| `tracker.create_epic` | cli | `node .sim/sim.js tracker create-epic --title "{title}" --body-file {body_file}` |
