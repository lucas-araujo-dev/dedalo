# Dédalo

Agent Skills que levam uma ideia até o PR mergeado: produto, cards, execução test-first, ataque local e review.

[![npm](https://img.shields.io/npm/v/dedalo-cli)](https://www.npmjs.com/package/dedalo-cli)
[![licença](https://img.shields.io/badge/licen%C3%A7a-MIT-blue.svg)](LICENSE)

![Diagrama animado do ciclo do Dédalo: setup-project e write-rules preparam o repositório; uma ideia vira PRD no shape-product, cards no plan-cards, PR no run-card (com attack-local quando o risco pede) e merge no watch-pr; depois do deploy, watch-health confere a produção; qualquer bloqueio vira park](docs/assets/gifs/ciclo.gif)

São 8 skills ligadas por um contrato versionado no próprio repositório (`docs/agents/`), com gates de qualidade explícitos: prévia aprovada antes de criar cards, teste que falha antes do código, orçamento de diff, ataque local e merge humano por padrão.

As skills não dependem de modelo, agente, linguagem nem ferramenta. Seguem o formato aberto Agent Skills (`SKILL.md` + recursos), e tudo que é específico do projeto fica em `docs/agents/`, lido em tempo de execução.

## Início rápido

Requisitos: um agente que leia e escreva arquivos e execute comandos, num repositório **git**. O instalador precisa de Node ≥ 18.

```bash
npx dedalo-cli install
```

Depois, peça ao seu agente:

```text
configura o Dédalo neste repo
```

A partir daí, peça em linguagem natural. Cada agente aciona a skill pela descrição, e agentes com comandos de barra também aceitam o nome direto.

| Você pede | Skill |
| :--- | :--- |
| "configura o Dédalo neste repo" | `setup-project` |
| "extrai as regras do módulo payments" | `write-rules` |
| "quero permitir cupom de desconto no checkout" | `shape-product` |
| "quebra o PRD do cupom em cards" | `plan-cards` |
| "implementa o card 412" / "pega o próximo card" | `run-card` → `attack-local` → `watch-pr` |
| "acompanha o PR 87" | `watch-pr` |
| "continua o card 412" / "faz os próximos 3 cards" | `run-card` |
| "o deploy quebrou algo?" / "como está a api?" | `watch-health` |

**Projeto novo, ainda sem código:** `setup-project` → `shape-product` → `plan-cards` (registra o ADR) → `write-rules` (regras a partir do PRD e do ADR, `origin: greenfield`) → `run-card`. Depois do merge do primeiro card, rode `write-rules` de novo para trocar documento por evidência no código.

## As skills

Cada skill tem uma página com um diagrama animado do processo.

| # | Skill | O que faz | Saída principal |
| :--- | :--- | :--- | :--- |
| 1 | [`setup-project`](docs/skills/setup-project.md) | Detecta tracker, repo, reviewers, notificador, validação, labels, observabilidade e idioma; liga cada operação a um meio disponível; uma rodada de perguntas | `docs/agents/*.md` + bloco no `AGENTS.md` |
| 2 | [`write-rules`](docs/skills/write-rules.md) | Lê o código, mede os padrões e grava regras imperativas e verificáveis, com criticidade; em repo sem código, parte do PRD e do ADR | `instructions.md` (raiz e/ou módulo) |
| 3 | [`shape-product`](docs/skills/shape-product.md) | Entrevista proporcional à ambiguidade, sem inventar respostas | `docs/product/<slug>.md` (+ item no tracker) |
| 4 | [`plan-cards`](docs/skills/plan-cards.md) | Varredura anti-redundância, fatiamento por tamanho de PR, prévia obrigatória | Cards com 5 seções e âncoras `file:line` |
| 5 | [`run-card`](docs/skills/run-card.md) | Trava, test-first, valida, orçamento de diff, PR com labels, encadeia `watch-pr`; park em B1–B7 | Branch, commits, PR aberto |
| 6 | [`attack-local`](docs/skills/attack-local.md) | Superfície de ataque + testes adversariais locais (≤ 3 rodadas): KILLED / SURVIVED / INCONCLUSIVE | Testes de regressão, PR bloqueado, cards `[FIX]` |
| 7 | [`watch-pr`](docs/skills/watch-pr.md) | CI e comentários, responde a todos, corrige em lote, flaky só uma vez, fechamento pós-merge | PR mergeado + card `done` |
| 8 | [`watch-health`](docs/skills/watch-health.md) | Errors, latency, traffic, saturation e burn de SLO contra a baseline e os limites do time, só leitura | Veredicto `OK` / `BREACH` / `UNKNOWN`, aviso e card `[FIX]` |

A especificação que o agente segue fica em `skills/<nome>/SKILL.md`.

<details>
<summary>Fluxo em Mermaid</summary>

```mermaid
flowchart LR
  S[1 setup-project] -.config.-> R[2 write-rules]
  S -.config.-> P
  R -.instructions.md.-> C
  P[3 shape-product] -->|docs/product/*.md| C[4 plan-cards]
  C -->|cards no tracker| X[5 run-card]
  X -->|criticidade alta| A[6 attack-local]
  A -->|SURVIVED: corrigir| X
  A -->|pré-existente| F[cards FIX]
  X -->|PR aberto| W[7 watch-pr]
  W -->|merge| D[card Done]
  D -. após o deploy .-> H[8 watch-health]
  H -->|BREACH| F
  X -. B1–B7 .-> K[(park)]
  W -. B3/B4/B7 .-> K
```

</details>

## Como funciona

### O contrato fica no repositório

As regras que mais de uma skill usa ficam fora das skills, cada uma num lugar só, em `docs/agents/contracts/`:

| Contrato | Define |
| :--- | :--- |
| `operations` | Operações abstratas, capacidades do agente, idioma, stack |
| `card` | Estados, labels, formato do card, Definition of Ready |
| `autonomy` | Níveis de autonomia, trava, checkpoint, retomada, fila |
| `blocks` | Bloqueios B1–B7 e protocolo de park |
| `change` | Quem mais usa o código e até onde vai a correção de um bug |
| `diff-budget` | Teto, contagem, isenções e decisão |
| `verdicts` | Veredictos de ataque e de saúde, marcadores de máquina |

Os valores que o time ajusta (nível de autonomia, limites, pastas) ficam no frontmatter de `docs/agents/workflow.md`. O `SKILL.md` traz só o procedimento. Para customizar, o time edita um arquivo versionado, e o `npm test` do pacote impede que uma skill volte a copiar regra de contrato.

### Operações abstratas

As skills pedem operações como `tracker.create`, `host.pr.create`, `host.ci.rerun` e `notify.send`. O `setup-project` liga cada uma a um meio (`cli`, `mcp`, `api`, `file` ou `manual`) nas tabelas "Operações" de `docs/agents/`. Trocar GitHub por GitLab, ou Jira por Linear, é editar uma tabela. Sem meio automático, a operação vira `manual`: o agente prepara o conteúdo e uma pessoa executa.

### Por que funciona com qualquer agente, linguagem e modelo

| Eixo | Mecanismo |
| :--- | :--- |
| **Agente** | Nenhuma skill depende de recurso exclusivo de um agente. Cada capacidade opcional (perguntar ao usuário, invocar outra skill, subagente, agendamento, bash) tem um fallback descrito no contrato. O vínculo é feito no `AGENTS.md`, e os demais arquivos de agente (`CLAUDE.md`, `GEMINI.md`, Copilot, Cursor…) só apontam para ele. Agentes sem suporte nativo a skills leem o `SKILL.md` pelo caminho indicado no `AGENTS.md`. |
| **Linguagem de programação** | Comandos vêm só de `validation.md` (extraídos do CI do projeto); regras, só de `instructions.md` (extraídas do código). Exemplos nas skills são marcados como ilustrativos. Introduzir ferramenta ou linguagem nova é decisão humana (B6). |
| **Idioma** | Todo texto para humanos segue `language` em `docs/agents/README.md`. Marcadores, IDs, chaves, estados e veredictos não se traduzem, e é isso que mantém a interoperabilidade. |
| **Modelo** | Nada depende de memória entre sessões nem de "bom senso" implícito: passos numerados, decisões em tabelas, estado em arquivos (`.agents/state/`), marcadores para idempotência e um checklist **"Pronto quando"** verificável no fim de cada skill. |

Os scripts auxiliares (`detect.sh`, `diff-budget.sh`, `checkpoint.sh`, `github-pr-snapshot.sh`, `evaluate.sh`) são atalhos para quem tem bash. Cada skill descreve o algoritmo equivalente para quem não tem.

### Bloqueios e park

São 7 bloqueios catalogados: card não pronto (B1), dependência aberta (B2), base vermelha (B3), não converge (B4), orçamento estourado (B5), decisão humana exigida (B6) e acesso ou concorrência (B7). Todos levam ao mesmo **protocolo de park**: árvore limpa, estado salvo no card e em `.agents/state/`, trava liberada, notificação e saída.

### Autonomia, checkpoints e retomada

| `autonomy` | Comportamento |
| :--- | :--- |
| `supervised` | Mostra o plano antes do código e o PR antes de abrir |
| `standard` (padrão) | Vai do card ao PR e só para num bloqueio |
| `continuous` | Emenda os cards prontos da fila, com teto de cards por execução e de PRs abertos |

Nenhum nível libera merge, ação destrutiva ou caminho protegido. O que o agente decide sozinho fica registrado e aparece no PR.

A cada passo, o `run-card` grava um checkpoint em `.agents/state/`: passo em andamento, próxima ação, decisões e tentativas já feitas. Se a sessão cair, *"continua o card 412"* confere esse estado com o git e segue da mesma branch, sem refazer nem duplicar nada.

### Outras decisões

- **Ação externa com consentimento.** Criar cards, labels e itens de produto passa por aprovação. As exceções, definidas no contrato, são os comentários de trava e park e os cards `[FIX]` em `backlog`.
- **Ataque só local.** Nada de staging, produção ou serviços de terceiros.
- **Merge humano por padrão** (`merge_policy: human`).
- **Produção só com leitura.** O `watch-health` consulta e recomenda; rollback e afins são de uma pessoa. Sem dado, o veredicto é `UNKNOWN`, nunca `OK`.

## Instalação

### Com npm (recomendado)

```bash
npx dedalo-cli install                 # .agents/skills/ do projeto atual
npx dedalo-cli install --agent all     # também em .claude/skills/ (Claude Code)
npx dedalo-cli install -g              # só para você (~/.agents/skills/)
```

Com o pacote instalado (`npm i -D dedalo-cli` ou `npm i -g dedalo-cli`), o comando fica curto: `dedalo install`, `dedalo update`, `dedalo list`.

`.agents/skills/` é o diretório lido por Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode, Amp, Goose, Windsurf, Zed e dezenas de outros agentes. O Claude Code lê `.claude/skills/`.

| Comando | O que faz |
| :--- | :--- |
| `npx dedalo-cli install [--agent agents\|claude\|all] [-g] [--dir <p>] [--only a,b] [--link] [--dry-run]` | Instala. Não sobrescreve nada que já exista |
| `npx dedalo-cli update` | Atualiza as skills do Dédalo já instaladas, em `.agents/skills/` e `.claude/skills/`, e avisa se o pacote tem alguma nova |
| `npx dedalo-cli list` | Mostra o que está instalado e se está desatualizado |
| `npx dedalo-cli uninstall --yes` | Remove só as skills do Dédalo (sem `--yes`, mostra o plano) |

**Vindo da 0.3:** rode `npx dedalo-cli@latest update` e peça ao agente *"atualiza a configuração do Dédalo"*. Ele copia o contrato novo, `contracts/change.md`, e preserva o que o time ajustou. Até lá, as skills leem esse contrato na própria instalação.

**Vindo da 0.2.0:** rode `update` e depois `install`, que inclui o `watch-health`. Em seguida, peça ao agente *"atualiza a configuração do Dédalo"*: ele separa o `workflow.md` antigo em `contracts/` e preserva o que o time ajustou. Até lá, as skills continuam lendo o arquivo antigo.

O instalador nunca toca numa skill de mesmo nome que não seja do Dédalo (ele reconhece as suas pelo `metadata.framework`) e nunca mexe em `docs/agents/` nem em `instructions.md`.

### Como dependência do projeto

Pelo ecossistema aberto de Agent Skills ([`skills`](https://www.npmjs.com/package/skills)), que descobre skills dentro de pacotes npm, as skills atualizam junto com o pacote:

```bash
npm i -D dedalo-cli skills
npx skills sync -y          # liga as skills em .agents/skills/ e nos agentes detectados
```

Para sincronizar a cada `npm install`, adicione ao `package.json` do projeto `"scripts": { "prepare": "skills sync -y" }`. A CLI `skills` exige Node ≥ 22.20.

### Sem npm

```bash
npx skills add lucas-araujo-dev/dedalo   # direto do GitHub
./install.sh <destino>                   # cópia simples com bash
```

Agentes sem suporte nativo a skills: instale em qualquer pasta do repo. O bloco no `AGENTS.md` diz ao agente onde ler cada `SKILL.md`.

A pasta `.claude-plugin/` é só um adaptador para o sistema de plugins do Claude Code (`claude plugin marketplace add <caminho>`). Nenhum outro agente precisa dela.

## Cobertura do workflow de engenharia

| Estágio | Coberto por | Observação |
| :--- | :--- | :--- |
| 1. Produto e discovery | `shape-product` | PRD com RF/RNF, métricas, Dado/Quando/Então, Open questions |
| 2. Arquitetura e tarefas | `plan-cards` | Notas técnicas/ADR, DoR, grafo de dependências |
| 3. Implementação local | `run-card` + `write-rules` | Test-first, branches curtas, flags, instrumentação, commits convencionais |
| 4. PR e code review | `run-card` + `watch-pr` | Template, ≤ 300 linhas, Conventional Comments, merge governado |
| 5. CI/CD | `watch-pr` (parcial) | Trata o CI do PR. Build, assinatura, SBOM e deploy ficam com a plataforma |
| 6. Estresse e adversarial | `attack-local` (parcial) | Adversarial e concorrência **locais**. Carga, soak e caos em staging ficam fora |
| 7. Observabilidade | `write-rules` + `run-card` + `watch-health` (parcial) | Instrumentação na mudança; saúde pós-deploy e burn de SLO. Alertas contínuos e post-mortems ficam fora |

Candidata a próxima skill: `postmortem` (incidente → ações no backlog).

## Estrutura

```
skills/
  setup-project/   SKILL.md · scripts/detect.sh · references/{detection,bindings}.md · templates/ (docs/agents/, com contracts/)
  write-rules/     SKILL.md · references/rule-format.md
  shape-product/   SKILL.md · references/prd-template.md
  plan-cards/      SKILL.md · references/slicing.md
  run-card/        SKILL.md · references/pr-template.md · scripts/{diff-budget,checkpoint}.sh
  attack-local/    SKILL.md · references/attack-catalog.md
  watch-pr/        SKILL.md · scripts/github-pr-snapshot.sh (adaptador opcional)
  watch-health/    SKILL.md · references/providers.md · scripts/evaluate.sh
evals/             casos de comportamento, simulador e executor (ver evals/README.md)
test/              testes dos scripts, do validador, do instalador e dos evals
docs/
  skills/          uma página por skill, com o diagrama animado
  assets/gifs/     os GIFs
  assets/anim/     fonte das animações (engine.html, scenes.js, render.cjs)
bin/dedalo.js      CLI do pacote npm (zero dependências, Node ≥ 18)
scripts/           validate.js (npm test) · sync-version.js (npm version)
install.sh         alternativa sem Node
.claude-plugin/    adaptador opcional de distribuição
```

`docs/`, `evals/` e `test/` ficam fora do pacote npm.

## Para mantenedores

Publicar uma nova versão:

```bash
npm test                    # validação, contratos, scripts e checagens dos evals (sem modelo)
npm run evals               # comportamento com um agente de verdade (tem custo)
npm version minor --no-git-tag-version   # sobe a versão e sincroniza metadata.version de todas as skills
# commit, PR e merge; depois, na main atualizada:
git tag v0.4.0 && git push origin v0.4.0  # o workflow Publish roda o npm test e publica no npm
```

A publicação usa o [Trusted Publishing](https://docs.npmjs.com/trusted-publishers) do npm, sem token nem login. Ele é configurado uma vez, em npmjs.com → `dedalo-cli` → Settings → Trusted publishing: usuário `lucas-araujo-dev`, repositório `dedalo`, workflow `publish.yml`, com `npm publish` permitido. A configuração nova expira se a primeira publicação não sair em 2 dias.

O CI roda o `npm test` em cada PR e na `main`, no Linux. No macOS, roda toda segunda e sob demanda (`gh workflow run macos.yml`). Os evals com modelo têm custo e continuam manuais.

Mudou o texto de uma skill ou de um contrato? Compare com a `main` nos evals dela antes de publicar (`npm run evals -- <skill> --compare origin/main --runs 5`): [`evals/README.md`](evals/README.md).

Regenerar os GIFs depois de mudar uma skill: edite a cena em `docs/assets/anim/scenes.js` e rode o renderizador. Ele precisa do Google Chrome (ou `CHROME_PATH`) e do ffmpeg.

```bash
npm i --no-save playwright-core
node docs/assets/anim/render.cjs              # todas as cenas
node docs/assets/anim/render.cjs run-card     # só uma
```

## Licença

[MIT](LICENSE) © 2026 Lucas Araújo
