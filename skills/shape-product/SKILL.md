---
name: shape-product
description: 'Transforma uma ideia bruta num documento de produto (PRD / one-pager) em docs/product/. Faz uma entrevista proporcional à ambiguidade, nunca inventa respostas (o que não se sabe vai para "Open questions") e registra problema, público, escopo, non-goals, requisitos testáveis, métricas de sucesso e critérios de aceite; cria o item no tracker se configurado. Use quando alguém descreve uma ideia ou feature ("quero fazer X", "tive uma ideia", "precisamos de Y para o cliente Z"), pede PRD, one-pager, discovery ou especificação de produto, ou antes de planejar cards de algo que ainda não está especificado.'
compatibility: 'Agnóstica a modelo, agente, stack e ferramentas. Requer um agente que leia/escreva arquivos. O tracker é opcional (via docs/agents/tracker.md).'
metadata:
  framework: kalibr
  version: "0.2.0"
---

# shape-product

Gate do framework: **nenhuma arquitetura antes de um problema claro.** Esta skill define *o
quê* e *por quê*, nunca o *como*. Ela produz o documento de que o `plan-cards` precisa para
fatiar o trabalho sem adivinhar.

## A regra central: não inventar

O PRD vira contrato para tudo que vem depois. Um número inventado (latência alvo, meta de
conversão, volume esperado) parece decisão e ninguém o questiona mais. Por isso cada
afirmação do documento é de um destes três tipos:

- **Fato:** dito pelo usuário, ou verificável no código ou nos dados (com âncora
  `file:line` ou fonte).
- **Hipótese:** algo a validar. Só entra como hipótese se o usuário concordar que é uma, e
  sempre marcada assim.
- **Open question:** o que ninguém sabe ainda. Diga quem pode responder e se ela é
  **bloqueante** para planejar.

Sugerir opções é ótimo ("costuma-se usar p99 < 300 ms para isso; quer adotar?"). Registrar
uma sugestão como decisão sem o "sim" do usuário não é aceitável.

## Passo 0: contexto

- Leia `docs/agents/README.md` (idioma) e `docs/agents/tracker.md`, se existirem.
- Procure em `docs/product/` (e no tracker) um PRD sobre o mesmo tema. Se existe, a tarefa
  é **atualizá-lo**, não criar outro.
- Se a ideia toca código existente, olhe o comportamento atual. Isso é fato barato e evita
  perguntar o que o repo já responde.

## Passo 1: medir a ambiguidade

Classifique a ideia em cada dimensão como **clara**, **parcial** ou **ausente**:

| Dimensão | Pergunta-guia |
| :--- | :--- |
| Problema | Que dor, de quem, com que evidência? |
| Público | Quem usa, quem é afetado, quem decide? |
| Valor e métrica | Como saberemos que deu certo? Qual a baseline? |
| Escopo | O que entra na primeira entrega? |
| Non-goals | O que explicitamente não entra? |
| Regras de negócio | Fluxos, casos de borda, permissões |
| RNF | Latência, volume, disponibilidade, privacidade, auditoria |
| Restrições | Prazo, dependências, regulatório, compatibilidade |

Proporção da entrevista:

| Lacunas (parcial + ausente) | Entrevista |
| :--- | :--- |
| 0–1 | Nenhuma rodada; mostre o rascunho e peça confirmação |
| 2–4 | 1 rodada, até 5 perguntas |
| 5+ | Até 3 rodadas, até 5 perguntas cada; primeiro problema, público e valor, porque mudam todo o resto |

## Passo 2: entrevistar

- Uma mensagem por rodada, com perguntas numeradas, as de maior impacto primeiro.
- Quando ajudar, ofereça opções concretas, mas sempre aceite "não sei".
- "Não sei" vira **Open question**, com o dono provável. Não insista nem chute.
- Pare quando as lacunas restantes não mudam o escopo da primeira entrega. O resto vai
  como Open question não bloqueante.

## Passo 3: escrever o PRD

Grave `docs/product/<slug>.md` com o template de `references/prd-template.md` (leia antes de
escrever). Pontos que mais importam:

- **RF numerados** (`RF-1`...) e testáveis: cada um precisa poder virar um critério de
  aceite. O `plan-cards` vai referenciá-los por âncora (`#rf-3`).
- **RNF só com números dados ou aceitos** pelo usuário. Sem número, vira Open question.
- **Critérios de aceite** em Dado/Quando/Então.
- **Métricas:** KPI, baseline (ou "desconhecida" → Open question), meta, como medir. Isso
  alimenta o que o `run-card` instrumenta.
- **Status:** `draft` enquanto houver Open question bloqueante; `ready` quando não houver.

## Passo 4: tracker (se configurado)

Se `tracker.md` existe e não é `local`, ofereça criar o item de produto (épico) com resumo
de 3 linhas, link para o PRD e as Open questions bloqueantes. Crie só com o "sim" do
usuário, via `tracker.create_epic` (ligação em `tracker.md`; regras em "Operações" do
`workflow.md`). Grave o ID no frontmatter do PRD (`tracker_item:`).

O link do PRD só funciona para outras pessoas depois do commit. Sugira o commit
(`docs(product): <slug>`). Não faça por conta própria, a menos que o usuário peça.

## Passo 5: fechar

Mostre: caminho do PRD, status, Open questions (bloqueantes primeiro, com dono) e o próximo
passo. Com `ready`, é o `plan-cards`. Com `draft`, diga exatamente o que falta decidir.

## Pronto quando

- [ ] O PRD existe em `docs/product/`, no idioma `docs` e no formato do template.
- [ ] Toda afirmação é fato (com fonte), hipótese (marcada e aceita) ou Open question (com
      dono e flag de bloqueante). Nenhum número foi inventado.
- [ ] Cada RF é testável e tem pelo menos um critério de aceite Dado/Quando/Então.
- [ ] O status é `ready` só sem Open question bloqueante.
- [ ] O item no tracker foi criado só com o "sim" do usuário.
