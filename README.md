# Dédalo

Framework de **Agent Skills** que automatiza o ciclo de desenvolvimento, da ideia ao PR
mergeado. São 7 skills encadeadas por um contrato versionado no próprio repositório
(`docs/agents/`), com portões de qualidade explícitos.

As skills são **agnósticas a modelo, agente, linguagem e ferramentas**. Seguem o formato
aberto Agent Skills (`SKILL.md` + recursos), e tudo que é específico de um projeto ou
ambiente fica em `docs/agents/`, resolvido em tempo de execução.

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
  X -. B1–B7 .-> K[(park)]
  W -. B3/B4/B7 .-> K
```

## As skills

| # | Skill | Faz | Saída principal |
| :--- | :--- | :--- | :--- |
| 1 | [`setup-project`](skills/setup-project/SKILL.md) | Detecta tracker, repo, reviewer, notifier, validação, labels, observabilidade e idioma; liga as operações aos meios disponíveis; uma rodada de perguntas | `docs/agents/*.md` + bloco em `AGENTS.md` (e nos demais arquivos de agente) |
| 2 | [`write-rules`](skills/write-rules/SKILL.md) | Lê o código, mede padrões e grava regras imperativas e verificáveis, com criticidade | `instructions.md` (raiz e/ou módulo) |
| 3 | [`shape-product`](skills/shape-product/SKILL.md) | Entrevista proporcional à ambiguidade, sem inventar respostas | `docs/product/<slug>.md` (+ item no tracker) |
| 4 | [`plan-cards`](skills/plan-cards/SKILL.md) | Varredura anti-redundância, fatiamento por tamanho de PR, prévia obrigatória | Cards com 5 seções e âncoras `file:line` |
| 5 | [`run-card`](skills/run-card/SKILL.md) | Trava, test-first, valida, orçamento de diff, PR com labels, encadeia `watch-pr`; park em B1–B7 | Branch, commits, PR aberto |
| 6 | [`attack-local`](skills/attack-local/SKILL.md) | Superfície de ataque + testes adversariais locais (≤ 3 rodadas): KILLED / SURVIVED / INCONCLUSIVE | Testes de regressão, PR bloqueado, cards `[FIX]` |
| 7 | [`watch-pr`](skills/watch-pr/SKILL.md) | CI e comentários, responde a todos, corrige em lote, flaky só uma vez, fechamento pós-merge | PR mergeado + card `done` |

## Como as skills ficam agnósticas

| Eixo | Mecanismo |
| :--- | :--- |
| **Ferramentas** | As skills pedem **operações abstratas** (`tracker.create`, `host.pr.create`, `host.ci.rerun`, `notify.send`…). O `setup-project` liga cada uma a um meio (`cli`, `mcp`, `api`, `file` ou `manual`) nas tabelas "Operações" de `docs/agents/`. Trocar GitHub por GitLab, ou Jira por Linear, é editar uma tabela. Sem meio automático, a operação vira `manual`: o agente prepara o conteúdo e um humano executa. |
| **Agente** | Nenhuma skill depende de recurso exclusivo de um agente. Cada capacidade opcional (perguntar ao usuário, invocar outra skill, subagente, agendamento, bash) tem um **fallback** descrito no contrato. O vínculo é feito no `AGENTS.md` (padrão aberto), e os demais arquivos de agente (`CLAUDE.md`, `GEMINI.md`, Copilot, Cursor…) só apontam para ele. Agentes sem suporte nativo a skills leem o `SKILL.md` pelo caminho indicado no `AGENTS.md`. |
| **Linguagem de programação** | Comandos vêm só de `validation.md` (extraídos do CI do projeto); regras, só de `instructions.md` (extraídas do código). Exemplos nas skills são marcados como ilustrativos. Introduzir ferramenta ou linguagem nova é decisão humana (B6). |
| **Idioma** | Todo texto para humanos segue `language` em `docs/agents/README.md`. Marcadores, IDs, chaves, estados e veredictos não se traduzem, e é isso que mantém a interoperabilidade. |
| **Modelo** | Nada depende de memória entre sessões nem de "bom senso" implícito: passos numerados, decisões em tabelas, estado em arquivos (`.agents/state/`), marcadores para idempotência e um checklist **"Pronto quando"** verificável no fim de cada skill. |

Scripts auxiliares (`detect.sh`, `diff-budget.sh`, `github-pr-snapshot.sh`) são atalhos
para quem tem bash. Cada skill descreve o algoritmo equivalente para quem não tem.

**Requisito mínimo:** um agente que leia/escreva arquivos e execute comandos, num
repositório **git**.

## Outras decisões de design

- **Contrato no repo alvo.** `docs/agents/workflow.md` define estados, labels, trava, formato
  de card, bloqueios, veredictos, operações e capacidades. O time customiza editando um
  arquivo versionado.
- **Os 7 bloqueios (B1–B7):** card não pronto, dependência aberta, base vermelha, não
  converge, orçamento estourado, decisão humana exigida, acesso/concorrência. Todos levam ao
  mesmo **protocolo de park**: árvore limpa, estado salvo no card e em `.agents/state/`, trava
  liberada, notificação, saída.
- **Ação externa com consentimento.** A criação de cards, labels e itens de produto passa por
  aprovação. As exceções definidas no contrato: comentários de trava/park e cards `[FIX]` em
  `backlog`.
- **Ataque só local.** Nada de staging, produção ou serviços de terceiros.
- **Merge é humano por padrão** (`merge_policy: human`).

## Instalação

### Com npm (recomendado)

```bash
npx dedalo-cli install                 # .agents/skills/ do projeto atual
npx dedalo-cli install --agent all     # também em .claude/skills/ (Claude Code)
npx dedalo-cli install -g              # só para você (~/.agents/skills/)
```

Com o pacote instalado (`npm i -D dedalo-cli` ou `npm i -g dedalo-cli`), o comando fica
curto: `dedalo install`, `dedalo update`, `dedalo list`.

`.agents/skills/` é o diretório lido por Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode,
Amp, Goose, Windsurf, Zed e dezenas de outros agentes. O Claude Code lê `.claude/skills/`.

| Comando | O que faz |
| :--- | :--- |
| `npx dedalo-cli install [--agent agents\|claude\|all] [-g] [--dir <p>] [--only a,b] [--link] [--dry-run]` | Instala. Não sobrescreve nada que já exista |
| `npx dedalo-cli update` | Atualiza só as skills do Dédalo já instaladas |
| `npx dedalo-cli list` | Mostra o que está instalado e se está desatualizado |
| `npx dedalo-cli uninstall --yes` | Remove só as skills do Dédalo (sem `--yes`, mostra o plano) |

O instalador nunca toca numa skill de mesmo nome que não seja do Dédalo (ele reconhece as
suas pelo `metadata.framework`), e nunca mexe em `docs/agents/` nem em `instructions.md`.

### Como dependência do projeto (atualiza junto com o pacote)

Pelo ecossistema aberto de Agent Skills ([`skills`](https://www.npmjs.com/package/skills)),
que descobre skills dentro de pacotes npm:

```bash
npm i -D dedalo-cli skills
npx skills sync -y          # liga as skills em .agents/skills/ e nos agentes detectados
```

Para sincronizar a cada `npm install`, adicione ao `package.json` do projeto:
`"scripts": { "prepare": "skills sync -y" }`. (A CLI `skills` exige Node ≥ 22.20.)

### Sem npm

```bash
npx skills add lucas-araujo-dev/dedalo   # direto do GitHub
./install.sh <destino>          # cópia simples com bash
```

Agentes sem suporte nativo a skills: instale em qualquer pasta do repo. O bloco no
`AGENTS.md` diz ao agente onde ler cada `SKILL.md`.

A pasta `.claude-plugin/` é só um adaptador para o sistema de plugins do Claude Code
(`claude plugin marketplace add <caminho>`). Nenhum outro agente precisa dela.

## Publicar uma nova versão (mantenedores)

```bash
npm test                    # valida frontmatter, limites, versões e referências
npm version minor           # sobe a versão e sincroniza metadata.version de todas as skills
npm publish                 # prepublishOnly roda a validação de novo
```

## Uso típico

Peça em linguagem natural; cada agente aciona a skill pela descrição. Agentes com comandos
de barra também aceitam o nome direto.

```text
"configura o Dédalo neste repo"                 → setup-project
"extrai as regras do módulo payments"            → write-rules
"quero permitir cupom de desconto no checkout"   → shape-product
"quebra o PRD do cupom em cards"                 → plan-cards
"implementa o card 412" / "pega o próximo card"  → run-card → attack-local → watch-pr
"acompanha o PR 87"                              → watch-pr
```

**Projeto novo, ainda sem código:** `setup-project` → `shape-product` → `plan-cards` (registra o
ADR) → `write-rules` (regras a partir do PRD e do ADR, `origin: greenfield`) → `run-card`. Depois
do merge do primeiro card, rode `write-rules` de novo para trocar documento por evidência no
código.

## Cobertura do workflow de engenharia

| Estágio | Coberto por | Observação |
| :--- | :--- | :--- |
| 1. Produto e discovery | `shape-product` | PRD com RF/RNF, métricas, Given/When/Then, Open questions |
| 2. Arquitetura e tarefas | `plan-cards` | Notas técnicas/ADR, DoR, grafo de dependências |
| 3. Implementação local | `run-card` + `write-rules` | Test-first, branches curtas, flags, instrumentação, commits convencionais |
| 4. PR e code review | `run-card` + `watch-pr` | Template, ≤ 300 linhas, Conventional Comments, merge governado |
| 5. CI/CD | `watch-pr` (parcial) | Trata o CI do PR. Build, assinatura, SBOM e deploy ficam com a plataforma |
| 6. Estresse e adversarial | `attack-local` (parcial) | Adversarial e concorrência **locais**. Carga, soak e caos em staging ficam fora |
| 7. Observabilidade | `write-rules` + `run-card` (parcial) | Instrumentação na mudança. Pós-deploy, SLOs e post-mortems ficam fora |

Candidatas a próximas skills: `verify-deploy` (verificação pós-release contra os KPIs do PRD)
e `postmortem` (incidente → ações no backlog).

## Estrutura

```
skills/
  setup-project/   SKILL.md · scripts/detect.sh · references/{detection,bindings}.md · templates/ (contrato docs/agents/)
  write-rules/     SKILL.md · references/rule-format.md
  shape-product/   SKILL.md · references/prd-template.md
  plan-cards/      SKILL.md · references/slicing.md
  run-card/        SKILL.md · references/pr-template.md · scripts/diff-budget.sh
  attack-local/    SKILL.md · references/attack-catalog.md
  watch-pr/        SKILL.md · scripts/github-pr-snapshot.sh (adaptador opcional)
bin/dedalo.js     CLI do pacote npm (zero dependências, Node ≥ 18)
scripts/           validate.js (npm test) · sync-version.js (npm version)
package.json
install.sh         alternativa sem Node
.claude-plugin/    adaptador opcional de distribuição
```

## Licença

[MIT](LICENSE) © 2026 Lucas Araújo
