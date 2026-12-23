# attack-local

Ataca a mudança atual, só no ambiente local, para achar falhas antes do review. A skill parte do princípio de que a mudança está errada e tenta provar isso com testes executáveis.

![Diagrama animado do attack-local: dentro do limite do ambiente local, o agente mapeia a superfície de ataque do diff, formula hipóteses com oráculo, roda até três rodadas de ataques classificados como KILLED, SURVIVED ou INCONCLUSIVE e gera bloqueio do PR, testes de regressão e cards FIX](../assets/gifs/attack-local.gif)

<sub>Exemplo ilustrativo: repositório e dados fictícios.</sub>

## Quando usar

- Quando o `run-card` chama, com criticidade alta.
- Quando pedem para tentar quebrar uma mudança, testar adversarialmente, fazer fuzz, procurar race condition ou checar segurança antes do merge.

## Como funciona

1. **Recebe só o diff, o card e as regras.** Se houver contexto isolado (subagente, nova sessão), roda lá. Senão, anota as hipóteses antes de reler a implementação. O ataque roda num `git worktree` separado em `/tmp`, com banco, portas e logs próprios, e tudo é limpo no final.
2. **Mapeia a superfície.** Lista os pontos onde entra dado não confiável ou onde algo importante acontece e prioriza por criticidade × exposição.
3. **Formula hipóteses com oráculo.** Cada ataque diz o comportamento correto e de onde ele vem. Sem oráculo claro, o resultado é `INCONCLUSIVE`, não `SURVIVED`.
4. **Roda até 3 rodadas.** R1 em amplitude, R2 em profundidade em volta do que sobreviveu, R3 para confirmar. Ataques de concorrência rodam 3 vezes.
5. **Confere na base.** Falha estrutural ou em código que o diff não tocou é repetida num worktree da branch padrão. Se falha igual lá, é pré-existente; se não falha, é da mudança.
6. **Gera as saídas.** Agrupa os SURVIVED por causa raiz, classifica cada ataque e publica o relatório no PR.

## O que entrega

- **KILLED** de valor viram testes de regressão na suíte normal.
- **SURVIVED da mudança** bloqueia o PR (`attack:survived`, PR em draft) até virar KILLED.
- **SURVIVED pré-existente** vira card `[FIX]` em `backlog`, para um humano triar.
- O relatório no PR, sempre no mesmo comentário (`<!-- dedalo:attack-report -->`).

## Limites

- Só local: testes, processo local, containers efêmeros e o banco de teste. Nunca staging, produção, ambientes compartilhados, APIs de terceiros ou credenciais reais.
- Em repo ou tracker público, vulnerabilidades não têm os detalhes de exploração publicados.

**Volta para:** [`run-card`](run-card.md), que abre o PR quando nada sobrevive.
Especificação completa para o agente: [`skills/attack-local/SKILL.md`](../../skills/attack-local/SKILL.md).
