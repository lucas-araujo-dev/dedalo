# run-card

Leva um card de `ready` a um PR aberto, em qualquer stack: trava, testes primeiro, implementação, validação, orçamento de diff, ataque local quando a criticidade pede e PR com template e labels.

![Diagrama animado do run-card: o card passa por trava, branch e baseline, testes primeiro (vermelho), implementação (verde), validação, orçamento de diff, attack-local e abertura do PR, que encadeia o watch-pr; bloqueios levam a um park limpo](../assets/gifs/run-card.gif)

<sub>Exemplo ilustrativo: repositório e dados fictícios.</sub>

## Quando usar

- Para implementar um card: *"implementa o card 412"*, *"pega o próximo card"*, *"resolve ABC-42"*.
- Para retomar um card parado (`parked`) ou uma sessão que caiu: *"continua o card 412"*.
- Para tocar a fila: *"faz os próximos 3 cards"*.

## Como funciona

1. **Lê e trava o card.** Confere a Definition of Ready e trava o card no tracker, para ninguém pegar o mesmo trabalho.
2. **Cria a branch e mede a baseline.** Roda a validação relevante antes de mudar qualquer coisa. Base vermelha é bloqueio B3.
3. **Testes primeiro.** Escreve os testes da seção 4 do card. Eles precisam falhar pelo motivo certo, e a falha vira evidência no PR.
4. **Implementa.** A menor mudança que deixa os testes verdes. Num bug, corrige a causa: se outro fluxo tem o mesmo defeito, ele entra na correção. Um atalho aceito fica marcado no código com o limite e quando rever (`shortcut: ...`). Inclui a instrumentação do `observability.md`.
5. **Valida e mede o diff.** Roda as etapas de `validation.md` e confere o orçamento de diff (`scripts/diff-budget.sh`).
6. **Ataca, se precisar.** Com criticidade alta, roda o [`attack-local`](attack-local.md). Um `SURVIVED` volta para a implementação.
7. **Abre o PR e encadeia o `watch-pr`.** Commits na convenção do repo, PR com template e labels, card em `in_review`. As evidências listam os atalhos novos e o que não foi verificado.

A cada passo, um checkpoint em `.agents/state/` guarda onde está, o que falta, o que foi decidido sozinho e as tentativas já feitas.

## Autonomia e retomada

- O nível vem de `autonomy` no `docs/agents/workflow.md`: `supervised`, `standard` ou `continuous`. O pedido do usuário pode mudar o nível só daquela vez.
- Ao retomar, `scripts/checkpoint.sh resume` confere o estado com o git: há outra sessão viva? A branch ainda contém o último commit? Só então continua, na mesma branch e com o mesmo `run_id`.
- A fila para no teto de cards, no teto de PRs abertos, em dois parks seguidos ou quando a base quebra.

## O que entrega

Uma de duas saídas, nunca um meio-termo:

- **PR aberto**, com testes escritos antes, validação verde, diff dentro do orçamento (ou estouro justificado) e o card em `in_review`.
- **Park**, com o estado salvo no card e em `.agents/state/`, a trava liberada, a árvore limpa e um "Para destravar" específico.

## Bloqueios (B1–B7)

| | Bloqueio |
| :--- | :--- |
| B1 | Card não pronto |
| B2 | Dependência aberta |
| B3 | Base vermelha |
| B4 | Não converge |
| B5 | Orçamento estourado |
| B6 | Decisão humana exigida |
| B7 | Acesso ou concorrência |

Nunca, para ficar verde: pular teste, afrouxar lint, adicionar supressão ou mudar teste existente para casar com comportamento errado.

**Próximo passo:** [`watch-pr`](watch-pr.md), encadeado automaticamente.
Especificação completa para o agente: [`skills/run-card/SKILL.md`](../../skills/run-card/SKILL.md).
