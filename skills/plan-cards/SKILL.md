---
name: plan-cards
description: 'Quebra um escopo (PRD em docs/product, épico, RFC ou pedido descrito) em cards técnicos executáveis por agentes. Varre tracker, código e trabalho em andamento contra redundância, aplica heurísticas de fatiamento vertical e de tamanho de PR, mostra uma prévia obrigatória e só depois da aprovação cria os cards, cada um com 5 seções e âncoras file:line verificadas. Use quando pedirem para quebrar em tarefas, cards ou issues, montar o backlog técnico, fatiar um épico, planejar a implementação de um PRD, ou logo depois do shape-product.'
compatibility: 'Agnóstica a modelo, agente, stack e ferramentas. Requer um agente que leia arquivos e execute comandos num repositório git, e docs/agents/ criado pelo setup-project (ou tracker local).'
metadata:
  framework: dedalo
  version: "0.2.0"
---

# plan-cards

Um card bom é o que um agente consegue executar sem perguntar nada e que vira um PR pequeno
o bastante para ser revisado de verdade. Esta skill produz esses cards. A prévia é
obrigatória porque cards criados no tracker notificam pessoas, poluem o backlog e são
chatos de desfazer.

## Pré-requisitos

- `docs/agents/` configurado. Sem ele, ofereça rodar `setup-project`. Se o usuário quiser
  seguir assim mesmo, use `tracker: local` e o orçamento de 300 linhas.
- Leia `docs/agents/workflow.md` (formato do card, Definition of Ready, labels, operações,
  idioma), `tracker.md` e `repo.md` (`diff_budget_lines`). As operações `tracker.*` e
  `host.*` usam as ligações desses arquivos.
- Entrada: caminho de um PRD, ID de um item no tracker ou uma descrição. Se for um PRD com
  Open question **bloqueante**, pare e liste-as. Fatiar em cima de dúvida bloqueante gera
  cards errados com cara de certos.

## Passo 1: entender o escopo e o código

- Leia o PRD inteiro e os `instructions.md` dos módulos que ele toca.
- Localize no código cada ponto que a mudança vai tocar. É daí que saem as âncoras. Abra os
  arquivos; não ancore pelo nome.

## Passo 2: varrer redundância

Para cada RF, investigue três fontes:

1. **Tracker:** cards abertos e fechados nos últimos meses com termos do RF
   (`tracker.search`).
2. **Código:** o comportamento já existe? Procure pontos de entrada, serviços, feature flags e
   testes com nomes parecidos (`git grep` ou a busca do agente).
3. **Trabalho em andamento:** PRs abertos que tocam os mesmos arquivos (`host.pr.search`) e
   branches recentes (`git branch -r --sort=-committerdate`).

Classifique cada RF como **novo**, **já existe** (link, sem card), **parcial** (card só para
a lacuna) ou **em conflito** (vira dependência ou pergunta). Esse relatório entra na prévia.

## Passo 3: decisões técnicas

Se o escopo exige decisão estrutural (serviço novo, schema, contrato público, troca de
biblioteca), escreva uma nota curta: uma seção "Notas técnicas" no PRD ou um ADR em
`docs/adr/NNNN-<slug>.md` (contexto, decisão, alternativas, consequências). Decisões
irreversíveis **não são tomadas aqui**. Elas aparecem na prévia como perguntas, e os cards
que dependem delas ficam em `backlog`.

## Passo 4: fatiar

Leia `references/slicing.md` antes de fatiar. Em resumo:

- **1 card = 1 PR = 1 intenção revisável**, com testes no mesmo card.
- **Fatias verticais** (um caminho funcionando de ponta a ponta) antes de fatias por camada.
- **Ordem do grafo:** schema/infra → domínio → interface/integração.
- **Tamanho:** estime linhas por arquivo. O card precisa caber em `diff_budget_lines`.
  S ≤ 100, M ≤ 200, L ≤ orçamento. Acima disso, divida.
- **Migração em expand/contract:** cards separados para expandir, migrar uso e contrair.
- **Refactor separado de mudança de comportamento.**
- **Feature flag** quando o comportamento visível fica incompleto entre cards.
- Cada card, sozinho, deixa a `main` verde e implantável.

## Passo 5: escrever os cards

Use exatamente o formato de `docs/agents/workflow.md` (cabeçalho `[dedalo:card v1]` e as
cinco seções numeradas: **1 Contexto, 2 Mudança, 3 Critérios de aceite, 4 Testes,
5 Limites**), com o texto e os títulos no idioma `docs`.

- **Verifique cada âncora**: o arquivo existe e a linha contém o que você diz. Âncora errada
  faz o `run-card` parar em B1.
- Arquivos novos: `novo:` mais um arquivo-modelo existente a seguir.
- Critérios de aceite derivados dos CA/RF do PRD, citando o ID.
- Seção 4 diz **quais testes** escrever, onde, seguindo qual teste existente, e o comando
  focado.
- Criticidade = a maior entre os módulos tocados (do `instructions.md`). Em projeto novo, que
  ainda não tem `instructions.md`, avalie pelo PRD com a tabela do `write-rules`, passo 3.
  Alta → `risk:high`.
- Dependências por referência temporária (`C1`, `C2`...) até existirem IDs reais. Garanta
  que não há ciclo.

## Passo 6: prévia obrigatória

Mostre numa mensagem, antes de criar qualquer coisa:

1. **Tabela:** ordem, ref, título, tipo, tamanho estimado, depende de, criticidade, RFs.
2. **Cobertura:** cada RF → cards, ou "já existe" / "fora de escopo" com motivo. Nenhum RF
   pode sumir sem explicação.
3. **Relatório de redundância** do passo 2.
4. **Perguntas** (decisões técnicas, conflitos).
5. **Corpo completo de cada card.** Se forem mais de ~6, mostre a tabela e os 2 primeiros
   inteiros e ofereça os demais.

Peça aprovação explícita. Aceite edições ("junta C3 e C4", "tira o C6") e mostre a prévia
de novo se a mudança for estrutural.

Sem sessão interativa (sem como receber o "sim"): grave a prévia em
`.agents/state/plan-<slug>.md`, informe o caminho e encerre **sem criar nada**.

## Passo 7: criar

Depois do "sim":

1. Crie na ordem topológica, para que `depende de` use IDs reais (`tracker.create`).
2. Estado (`tracker.move`): `ready` se cumpre o Definition of Ready; senão `backlog`, com o
   motivo num comentário (`tracker.comment`).
3. Labels (`tracker.label`): `size:*`, `risk:high` quando aplicável, mais as do time.
4. Vincule ao épico/item de produto, se houver.
5. Atualize `cards:` no frontmatter do PRD e a seção de cobertura.
6. Relate os IDs criados e qual card está pronto para o `run-card` primeiro. Em projeto novo,
   com o ADR aprovado, o próximo passo é o `write-rules`, antes do primeiro `run-card`.

## Pronto quando

- [ ] Todo RF do escopo está coberto por card(s) ou marcado "já existe" / "fora de escopo",
      com motivo.
- [ ] Todo card tem as 5 seções, âncoras verificadas, estimativa ≤ 80% do orçamento e
      dependências sem ciclo.
- [ ] A prévia foi aprovada antes de qualquer `tracker.create` (ou foi gravada em arquivo,
      sem criar nada, em sessão não interativa).
- [ ] O PRD aponta para os cards criados, e o relatório diz qual card executar primeiro.
