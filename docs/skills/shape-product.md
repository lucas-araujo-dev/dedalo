# shape-product

Transforma uma ideia bruta num documento de produto (PRD) em `docs/product/`. Faz uma entrevista do tamanho da ambiguidade e não inventa respostas: o que ninguém sabe vira *open question*.

![Diagrama animado do shape-product: uma ideia entra, o agente mede a ambiguidade de cada dimensão, entrevista o time em rodadas, escreve o PRD com requisitos e critérios de aceite e só marca ready quando não sobra open question bloqueante](../assets/gifs/shape-product.gif)

<sub>Exemplo ilustrativo: repositório e dados fictícios.</sub>

## Quando usar

- Quando alguém descreve uma ideia ou feature: *"quero permitir cupom de desconto no checkout"*.
- Quando pedem PRD, one-pager, discovery ou especificação de produto.
- Antes de planejar cards de algo que ainda não está especificado.

## Como funciona

1. **Lê o contexto.** Procura um PRD sobre o mesmo tema em `docs/product/` e no tracker. Se existir, atualiza em vez de criar outro.
2. **Mede a ambiguidade.** Classifica problema, público, métrica, escopo, non-goals, regras de negócio, RNF e restrições como clara, parcial ou ausente.
3. **Entrevista na medida.** Com 0–1 lacuna, só mostra o rascunho. Com 2–4, faz uma rodada de até 5 perguntas. Com 5 ou mais, até 3 rodadas. "Não sei" vira open question com dono provável.
4. **Escreve o PRD.** Requisitos funcionais numerados e testáveis (`RF-1`…), critérios de aceite em Dado/Quando/Então e métricas com baseline e meta. RNF só entra com número dado ou aceito pelo usuário.
5. **Define o status.** Fica `draft` enquanto houver open question bloqueante e passa a `ready` quando não houver.

## O que entrega

- `docs/product/<slug>.md` no formato de `references/prd-template.md`.
- Com o seu "sim", o item de produto (épico) no tracker, com o ID gravado no PRD.

## Limites

- Toda afirmação do PRD é fato com fonte, hipótese aceita ou open question. Nenhum número é inventado.
- A skill define *o quê* e *por quê*, nunca *como*.
- Não faz commit sozinha.

**Próximo passo:** [`plan-cards`](plan-cards.md), com o PRD `ready`.
Especificação completa para o agente: [`skills/shape-product/SKILL.md`](../../skills/shape-product/SKILL.md).
