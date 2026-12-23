# watch-pr

Acompanha um PR (ou merge request) até o merge, em qualquer host. Lê o CI e todos os comentários, de humanos e de bots, responde a cada um e aplica as correções numa rodada só.

![Diagrama animado do watch-pr: o agente tira um snapshot do PR com CI, review humano e bot, classifica cada item, aplica tudo num commit e um push, responde a todos, espera o merge humano e faz o fechamento do card](../assets/gifs/watch-pr.gif)

<sub>Exemplo ilustrativo: repositório e dados fictícios.</sub>

## Quando usar

- Quando o `run-card` abre um PR (o encadeamento é automático).
- Quando pedem para acompanhar um PR: *"acompanha o PR 87"*, *"responde os comentários do review"*, *"o CI do meu PR quebrou"*.

## Como funciona

1. **Snapshot.** Estado do PR, mergeabilidade, checks, reviews, threads não resolvidas, comentários e labels. No GitHub com bash, o adaptador `scripts/github-pr-snapshot.sh` entrega tudo em JSON.
2. **Decide.** Para cada item: aceitar, responder ou recusar com motivo. Conflito entre reviewers não é resolvido pelo agente; ele pede uma decisão.
3. **Corrige em lote.** Aplica todas as correções aceitas juntas, valida e faz um commit e um push por rodada.
4. **Responde a todos.** Inclusive nits e bots, com o marcador `dedalo:reply-to`, para não responder nada duas vezes.
5. **Trata o CI.** Falha suspeita de flaky é reexecutada uma única vez. Se falhar de novo, é tratada como falha real.
6. **Fecha depois do merge.** Card em `done`, trava liberada, branch removida, estado apagado e notificação. Com provedor configurado, sugere o [`watch-health`](watch-health.md) para depois do deploy.

## O que entrega

- Todo comentário respondido, com SHA quando houve correção.
- O PR mergeado (pela política do repo) e o card fechado.
- Ou um park com o PR em draft e um comentário explicando o bloqueio.

## Limites

- Merge é humano por padrão (`merge_policy: human`): o agente só avisa que está pronto.
- Mudança de escopo pedida no review vira card de follow-up, não commit no PR.
- Esperar revisão humana não é bloqueio. Sem agendamento, faz polling com backoff até o tempo limite e diz como retomar.

**Depois:** os cards desbloqueados voltam para o [`run-card`](run-card.md).
Especificação completa para o agente: [`skills/watch-pr/SKILL.md`](../../skills/watch-pr/SKILL.md).
