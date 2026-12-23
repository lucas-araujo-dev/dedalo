# plan-cards

Quebra um escopo (PRD, épico, RFC ou pedido descrito) em cards que um agente executa sem perguntar nada e que viram PRs pequenos o bastante para revisar de verdade.

![Diagrama animado do plan-cards: o agente lê o PRD e o código, varre tracker e PRs abertos contra redundância, fatia o trabalho em cards com dependências, mostra a prévia ao time e cria os cards no tracker](../assets/gifs/plan-cards.gif)

<sub>Exemplo ilustrativo: repositório e dados fictícios.</sub>

## Quando usar

- Para quebrar algo em tarefas, cards ou issues: *"quebra o PRD do cupom em cards"*.
- Para montar o backlog técnico ou fatiar um épico.
- Logo depois do `shape-product`.

## Como funciona

1. **Entende o escopo e o código.** Lê o PRD e os `instructions.md` dos módulos tocados e localiza no código cada ponto da mudança. É daí que saem as âncoras `file:line`.
2. **Varre redundância.** Para cada RF, procura no tracker, no código e nos PRs e branches abertos. Classifica como novo, já existe, parcial ou em conflito.
3. **Fatia.** 1 card = 1 PR = 1 intenção revisável, com os testes no mesmo card. Fatias verticais primeiro, na ordem schema → domínio → interface, cada uma cabendo no orçamento de diff.
4. **Mostra a prévia.** Tabela, cobertura de cada RF, relatório de redundância, perguntas e o corpo dos cards. Nada é criado antes da aprovação.
5. **Cria.** Em ordem topológica, para que as dependências usem IDs reais, com estado (`ready` ou `backlog`) e labels (`size:*`, `risk:high`).

## O que entrega

- Cards no formato `[dedalo:card v1]`, com as cinco seções: Contexto, Mudança, Critérios de aceite, Testes e Limites.
- Âncoras verificadas: o arquivo existe e a linha contém o que o card diz.
- O PRD atualizado com os cards e a indicação de qual card executar primeiro.

## Limites

- PRD com open question bloqueante faz a skill parar e listar as dúvidas.
- Decisões irreversíveis não são tomadas aqui. Viram perguntas na prévia.
- Sem sessão interativa, a prévia vai para `.agents/state/plan-<slug>.md` e nada é criado.

**Próximo passo:** [`run-card`](run-card.md) no primeiro card `ready`.
Especificação completa para o agente: [`skills/plan-cards/SKILL.md`](../../skills/plan-cards/SKILL.md).
