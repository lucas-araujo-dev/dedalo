# write-rules

Lê o código que já existe e grava as regras que o time realmente segue em `instructions.md`. Cada regra tem nível, comando de verificação e evidência `file:line`.

![Diagrama animado do write-rules: o agente lê uma amostra do código, conta conformidades de cada padrão, classifica a criticidade do domínio, mostra a proposta ao time e grava instructions.md com regras verificáveis](../assets/gifs/write-rules.gif)

<sub>Exemplo ilustrativo: repositório e dados fictícios.</sub>

## Quando usar

- Para documentar convenções de código: *"extrai as regras do módulo payments"*, *"cria o instructions.md"*.
- No onboarding de um módulo para os agentes.
- Quando o review aponta o mesmo problema várias vezes e vale transformar em regra.
- Em repo novo, sem código de produção, depois do `plan-cards` registrar o ADR (modo greenfield, abaixo).

## Como funciona

1. **Amostra o código vivo.** Pega os arquivos mais alterados nos últimos meses, os mais importados, 2 ou 3 exemplos de cada camada e os testes correspondentes, e lê os arquivos inteiros.
2. **Mede a evidência.** Conta conformidades e violações de cada padrão. Com cerca de 80% ou mais de conformidade, vira regra. Padrão dividido vira pergunta ao time. Padrão ausente não vira regra, no máximo uma proposta separada.
3. **Avalia a criticidade.** Classifica o domínio como `alta`, `média` ou `baixa`, com evidência. Criticidade alta torna o `attack-local` obrigatório no `run-card`.
4. **Propõe antes de gravar.** Mostra a criticidade, a tabela de regras (com conformidade, por exemplo 41/44), as perguntas e as propostas novas. Só grava depois da aprovação.
5. **Grava e valida.** Escreve as regras com ID estável (`R-<ÁREA>-<NNN>`) e roda cada comando de verificação uma vez para confirmar que ele aponta só as violações conhecidas.

### Modo greenfield

Sem código para medir, a skill lê os PRDs em `docs/product/` e os ADRs aprovados. Só vira regra o que o documento afirma como decisão (RF/RNF, restrição do stakeholder, decisão de ADR), e a evidência aponta para a seção do documento em vez de `file:line`. O arquivo sai com `origin: greenfield` e `review_after: <card de fundação>`. Quando o primeiro card de fundação é mergeado, a skill roda de novo e troca as âncoras de documento por evidência no código. Sem PRD ou sem ADR aprovado, ela para e diz qual dos dois falta.

## O que entrega

- `instructions.md` na raiz ou no módulo, com frontmatter (`scope`, `criticality`, `criticality_reason`, `updated`), as regras e a seção **Violações conhecidas**.
- Um relatório com o número de regras por nível, a criticidade e as perguntas em aberto.

## Limites

- A skill não escolhe sozinha entre dois padrões que competem.
- Regra já coberta por linter não é duplicada; a regra aponta para a config do linter.
- O alvo é de até ~40 regras por arquivo.
- Regra de módulo que contradiz a raiz precisa dizer isso explicitamente (`Sobrescreve R-xxx da raiz`).

**Próximo passo:** [`shape-product`](shape-product.md).
Especificação completa para o agente: [`skills/write-rules/SKILL.md`](../../skills/write-rules/SKILL.md).
