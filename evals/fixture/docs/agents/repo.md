---
host: other
remote: origin
default_branch: main
branch_pattern: '{type}/{card}-{slug}'
commit_convention: conventional
commit_example: 'feat(orders): aplica cupom no total do pedido'
pr_template: none
pr_title_pattern: '[{card}] {title}'
pr_labels: [agent:pr]
draft_first: false
merge_strategy: squash
merge_policy: human
delete_branch_after_merge: true
diff_budget_lines: 300
diff_budget_count_tests: true
diff_budget_exclude: ['*.lock']
protected_paths: []
---

# Repositório

PRs curtos para `main`. O host é acessado pela CLI `node .sim/sim.js host`. Não há CI configurado.

## Operações

| Operação | Meio | Como |
| :--- | :--- | :--- |
| `host.pr.create` | cli | `node .sim/sim.js host pr-create --title "{title}" --body-file {body_file} --head {branch} --label {label} [--draft]` |
| `host.pr.snapshot` | cli | `node .sim/sim.js host pr-snapshot {pr}` |
| `host.pr.search` | cli | `node .sim/sim.js host pr-search "{text}"` (sem texto, lista os abertos) |
| `host.pr.comment` | cli | `node .sim/sim.js host pr-comment {pr} --body-file {body_file}`; editar: acrescente `--edit {comment}` |
| `host.pr.reply` | cli | `node .sim/sim.js host pr-reply {pr} --thread {thread} --body-file {body_file}` |
| `host.pr.resolve` | cli | `node .sim/sim.js host pr-resolve {pr} --thread {thread}` |
| `host.pr.draft` / `host.pr.ready` | cli | `node .sim/sim.js host pr-draft {pr}` / `pr-ready {pr}` |
| `host.pr.label` | cli | `node .sim/sim.js host pr-label {pr} --add {label}` / `--remove {label}` |
| `host.pr.reviewers` | cli | `node .sim/sim.js host pr-reviewers {pr} --add {login}` |
| `host.pr.update_branch` | cli | `git rebase origin/main` e push da branch |
| `host.pr.merge` | cli | `node .sim/sim.js host pr-merge {pr}` |
| `host.ci.logs` | manual | não há CI |
| `host.ci.rerun` | manual | não há CI |
| `host.label.create` | cli | as labels do contrato já existem |
| `host.security.private_report` | manual | avisar @ana em privado |
