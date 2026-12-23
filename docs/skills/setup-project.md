# setup-project

Configura o repositório uma vez para os agentes do Dédalo. A skill descobre os fatos do projeto, pergunta só o que não dá para inferir e grava o contrato em `docs/agents/`.

![Diagrama animado do setup-project: o agente lê CI, histórico do git, manifestos, review e arquivos de agente, monta uma matriz de fatos com nível de confiança, faz uma rodada de perguntas ao time e grava docs/agents/ e o bloco no AGENTS.md](../assets/gifs/setup-project.gif)

<sub>Exemplo ilustrativo: repositório e dados fictícios.</sub>

## Quando usar

- Na primeira vez que o Dédalo entra num repositório: *"configura o Dédalo neste repo"*.
- Quando outra skill não acha `docs/agents/README.md`.
- Quando a configuração muda: tracker novo, CI novo, outro comando de teste.

## Como funciona

1. **Coleta sinais, só lendo.** Lê os arquivos de CI, os manifestos e task runners, o histórico do git, `CODEOWNERS`, templates de PR e os arquivos de agente que já existem. Com bash, o coletor `scripts/detect.sh` faz essa varredura.
2. **Monta a matriz.** Cada dimensão (tracker, repo, review, notificador, validação, labels, observabilidade, saúde, idioma, agentes) recebe valor, evidência e confiança. Palpite não é gravado como fato.
3. **Faz uma rodada de perguntas.** As dúvidas e as decisões do time vão numa mensagem só, cada pergunta com uma resposta recomendada. Um "ok" aceita todos os defaults.
4. **Verifica e grava.** Testa cada ligação com uma leitura, roda os comandos de validação rápidos e grava os 9 arquivos de `docs/agents/` e os 6 contratos de `docs/agents/contracts/`.
5. **Vincula aos agentes.** Grava o bloco `dedalo` no `AGENTS.md`. Os outros arquivos de agente que já existem (`CLAUDE.md`, `GEMINI.md`, regras do Cursor…) passam a apontar para ele.

## O que entrega

- `docs/agents/`: `README.md`, `workflow.md` (valores e índice), `tracker.md`, `repo.md`, `review.md`, `notify.md`, `validation.md`, `observability.md`, `health.md` e `contracts/` (as regras que as skills compartilham).
- O bloco `<!-- dedalo:start -->` no `AGENTS.md`.
- `.agents/state/` no `.gitignore`, `docs/product/` criado e, se autorizado, as labels que faltavam.

## Limites

- Credenciais entram só como nome de variável de ambiente, nunca o valor.
- Criar labels ou itens no host e no tracker depende de confirmação na rodada de perguntas.
- Rodar de novo atualiza sem apagar o que o time editou. Num repositório com o contrato antigo (`contract_version: 1`), separa o `workflow.md` em `contracts/` e lista para onde foi cada ajuste do time.
- A skill não faz commit sozinha: mostra os arquivos e sugere o commit.

**Próximo passo:** [`write-rules`](write-rules.md) e, depois, [`shape-product`](shape-product.md).
Especificação completa para o agente: [`skills/setup-project/SKILL.md`](../../skills/setup-project/SKILL.md).
