---
name: run-card
description: 'Executa um card de ponta a ponta, em qualquer stack. Trava o card no tracker, cria a branch, escreve os testes primeiro (test-first), implementa, valida com os comandos do projeto, respeita o orçamento de diff, roda attack-local quando a criticidade pede, abre o PR com template e labels e encadeia o watch-pr. Diante de um dos 7 bloqueios catalogados (B1–B7) faz park: salva o estado, avisa e sai limpo. Use quando pedirem para implementar, executar, pegar ou resolver um card, issue ou ticket ("implementa o #123", "pega o próximo card", "resolve ABC-42"), ou para retomar um card parado.'
compatibility: 'Agnóstica a modelo, agente, stack e ferramentas. Requer um agente que leia/escreva arquivos e execute comandos num repositório git, e docs/agents/ criado pelo setup-project. O script auxiliar usa bash; sem bash, siga o algoritmo descrito.'
metadata:
  framework: dedalo
  version: "0.2.0"
---

# run-card

Leva um card de `ready` a um PR aberto, sem atalhos. Duas ideias guiam tudo:

- **Prova antes de código.** O teste que falha pelo motivo certo é a especificação
  executável do card. Sem ele primeiro, não há como saber se a implementação resolve o
  problema certo.
- **Parar limpo é sucesso.** Quando um bloqueio aparece, o melhor resultado é um park bem
  documentado. Uma mudança forçada que alguém vai ter de desfazer é pior.

## Pré-requisitos

Leia `docs/agents/README.md`, `workflow.md`, `tracker.md`, `repo.md`, `review.md`,
`validation.md` e `observability.md`. Sem `docs/agents/`, pare e ofereça o `setup-project`.

- **Operações:** `tracker.*`, `host.*` e `notify.send` são executadas pelas ligações dos
  arquivos acima, seguindo "Operações" do `workflow.md`. Não use outra ferramenta por conta
  própria.
- **Comandos de validação:** só os de `validation.md`. Exemplos nesta skill são ilustrativos.
- **Capacidades que faltam** (perguntar, invocar skill, subagente): siga a tabela
  "Capacidades do agente" do `workflow.md`.

Working tree com mudanças do usuário: **não** faça stash nem descarte por conta própria.
Pergunte. Em sessão não interativa, faça park em B7.

## Passo 1: selecionar e ler o card

- Com ID: `tracker.read`.
- Sem ID ("pega o próximo"): `tracker.list_ready` e escolha o de maior prioridade, com
  dependências `done` e sem trava.
- **Retomada:** se o card está `parked` ou tem `[dedalo:park]`, vá para [Retomar](#retomar).

**Definition of Ready:**
- as cinco seções existem;
- os critérios são testáveis;
- as dependências estão `done` (senão **B2**);
- as âncoras existem.

Âncora que mudou de linha mas cujo conteúdo você localiza: atualize e siga. Âncora que você
não acha, ou critério ambíguo/contraditório, é **B1**.

## Passo 2: travar

Protocolo de trava do `workflow.md`: verificar → travar → reler e confirmar. Trava válida
de outro é **B7**.

## Passo 3: branch e baseline

```bash
git fetch <remote>
git switch -c <branch_pattern preenchido> <remote>/<default_branch>
```

Rode a validação relevante **antes de mudar qualquer coisa**: `test_focused` nos testes da
área, mais as etapas rápidas (format, lint, typecheck) que existirem. Se a base já está
vermelha, é **B3**. Exceção: num repo ainda sem testes, o runner que sai com erro só por não achar
nenhum (ver "Observações" do `validation.md`) não é base vermelha. Sem a baseline você acaba culpando a sua mudança, ou "consertando" o que
não é seu.

## Passo 4: regras aplicáveis

Para cada diretório que o card vai tocar, junte o `instructions.md` da raiz e o de cada nível
até o arquivo. Anote:
- regras **MUST** e seus comandos de verificação;
- a **criticidade** (a maior entre os módulos tocados);
- **violações conhecidas**: não as corrija fora do escopo.

Se o card exige violar uma MUST, tocar `protected_paths` do `repo.md`, ou adicionar
linguagem, ferramenta ou dependência que o projeto não usa, é **B6**.

## Passo 5: testes primeiro

1. Escreva os testes da seção 4 do card, um ou mais por critério de aceite, no framework de
   testes que o projeto já usa, seguindo o arquivo-modelo indicado.
2. Rode-os com `test_focused`. Eles **precisam falhar pelo motivo certo**: asserção sobre o
   comportamento ausente. Erro de compilação, import ou fixture não conta. Se um teste passa
   antes da implementação, ele não prova nada: reescreva-o, ou descubra se o comportamento
   já existe (nesse caso é B1, card redundante).
3. Guarde a evidência (comando + trecho da falha) para o PR.
4. Com `merge_strategy: squash`, faça um commit só dos testes, que documenta o test-first
   no histórico do PR. Com merge/rebase, mantenha testes e código no mesmo commit, para não
   deixar commit vermelho na branch padrão.

**Avance por fatias.** Comece pelo caminho feliz do primeiro critério, porque é ele que prova que
o ponto de entrada existe. Depois faça um critério por vez: teste vermelho, menor código que o
deixa verde, próximo. Escrever todos de uma vez também vale, desde que cada um falhe pelo próprio
motivo.

**Cuidado com o 404 que passa sozinho.** Antes de a rota existir, o servidor responde 404 a tudo.
Um teste como "pedido inexistente devolve 404" fica verde sem nenhuma implementação, e um
"não pode acessar" que aceita 404 também. O mesmo vale para qualquer teste de ausência ("não
grava", "não envia", "lista vazia"). Para ele provar algo:
- combine com uma asserção positiva **no mesmo teste**: crie o recurso, confirme o 200 na mesma
  rota e só então peça o ID inexistente; ou
- verifique o que só a rota real devolve, como o código de erro de domínio
  (`order_not_found`), não apenas o status.

A falha que conta como vermelho é um **erro de asserção num cenário positivo** (ex.:
`AssertionError: 404 !== 201`). `TypeError`, erro de import e conexão recusada não contam. Se um
teste negativo só pode ficar vermelho depois que a rota existir, diga isso na evidência e confirme
que ele falha com a validação desligada.

### Quando o teste vermelho é que está errado

Durante a implementação você pode descobrir que o próprio teste novo tem defeito: valor esperado
calculado errado, fixture inválida, ou caso que não existe no transporte (o cliente HTTP recusa o
header antes de enviar; um corpo em `GET` que nunca chega). Corrigi-lo no commit verde, ou remover
o caso impossível, é permitido com estas condições:

- **A fonte do valor certo é o card, o PRD ou a especificação**, nunca a saída do código que você
  acabou de escrever.
- **Não afrouxa a asserção.** Trocar igualdade por "contém", exato por aproximado, um status por
  uma lista de status ou apagar o caso difícil é afrouxar.
- O teste corrigido ainda **falha sem a implementação**. Confirme desfazendo por um instante a
  linha que o deixa verde, ou rodando-o num worktree do commit vermelho.
- Caso removido por ser impossível no cliente: antes, veja se é possível por socket bruto. Se for,
  é um ataque para o `attack-local`, não um caso impossível.
- **Fica registrado nas evidências do PR** (passo 11): qual teste, o que estava errado, de onde
  vem o valor certo.

Se o erro está no critério do card, e não no teste, é **B1**.

## Passo 6: implementar

- A menor mudança que deixa os testes verdes e cumpre o card. Siga as regras e os
  arquivos-modelo das âncoras.
- **Instrumente** conforme o `observability.md`.
- Feature flag se o card pede, com o mecanismo de flags que o projeto já usa.
- Cumpra à risca os "Contratos compartilhados entre cards" da seção 2, se houver: outro card
  conta com eles. Se precisar mudar um, atualize os cards consumidores (`tracker.comment`) e
  registre no PR.
- Nada fora da seção 2 do card. Achou outro problema? Anote para o PR e para um card
  sugerido, mas não corrija agora.

## Passo 7: validar

Rode as etapas de `validation.md` na ordem de `order`. Para cada falha, diagnostique e
corrija. Conte as **tentativas por falha distinta**: depois de `max_fix_attempts` (default
3) tentativas *diferentes* sem progresso na mesma falha, é **B4**. Repetir a mesma correção
não conta como tentativa nova.

Nunca, para ficar verde: pular ou desabilitar teste, afrouxar lint, adicionar supressões, ou
alterar teste existente para casar com comportamento errado. Se um teste existente está de
fato errado diante do card, corrija-o e explique no PR. Para os testes novos deste card, vale
"Quando o teste vermelho é que está errado" (passo 5).

## Passo 8: orçamento de diff

**Qual teto vale.** `diff_budget_lines` (`repo.md`) é o teto do repositório, e o card pode
trazer o seu na seção 5:

| Situação | Teto efetivo |
| :--- | :--- |
| Card sem teto, ou igual ao do repo | o do repo |
| Card com teto **menor** | o do card |
| Card com teto **maior** | o do repo, salvo autorização humana registrada no card (quem e quando) |

`diff_overshoot_pct` se aplica sobre o teto efetivo. Diga no PR qual teto usou quando os dois
divergem.

**O que conta.** Produção e testes são medidos em separado. Os testes contam para o orçamento,
a menos que `diff_budget_count_tests: false` no `repo.md` (use `--exclude-tests`). Sem a chave,
contam.

Com bash disponível:

```bash
bash <dir-desta-skill>/scripts/diff-budget.sh --base <remote>/<default_branch> \
  --budget <teto efetivo> --exclude '<glob>' ...   # um --exclude por item de diff_budget_exclude
```

Se os testes do projeto não seguem os nomes comuns, acrescente `--test-glob '<glob>'`
(`--help` lista os padrões reconhecidos).

Sem bash, aplique o mesmo algoritmo:
1. `git merge-base <remote>/<default_branch> HEAD`.
2. `git diff --numstat <merge-base>`: some as linhas adicionadas e removidas. Isso já inclui
   mudanças não commitadas.
3. Some as linhas dos arquivos novos não rastreados (`git ls-files --others
   --exclude-standard`).
4. Descarte arquivos que casam com `diff_budget_exclude`, e também os binários.
5. Separe as regressões adversariais (abaixo), que são isentas, e some o resto em dois
   subtotais: produção e testes.
6. Compare com o teto efetivo: produção + testes, ou só produção se
   `diff_budget_count_tests: false`.

**Regressões do `attack-local` são isentas.** Um teste que nasceu de um ataque, sobretudo depois
de `attack:survived`, é obrigatório, e o autor não escolhe o tamanho dele. Ele fica num arquivo
próprio com `attack` no nome (`*.attack.test.*`, `*_attack_test.*` ou equivalente da stack; para
outro padrão, `--attack-glob`) e não entra na conta. Limites da isenção:
- a correção em código de produção conta normalmente;
- só entra ali teste com ID de ataque (`A-3`) no nome ou em comentário. Os testes da seção 4 do
  card nunca vão para esses arquivos;
- o PR informa o total isento.

**Não compacte para caber.** É proibido apagar linhas em branco, juntar instruções numa linha,
encurtar nomes, remover comentários úteis ou contornar o formatter para reduzir a contagem.
Isso piora a leitura, que é justamente o que o orçamento protege. Só reduz de verdade tirar
escopo, duplicação ou código desnecessário.

Decisão:
- Dentro do teto: siga.
- Acima, até `diff_overshoot_pct`: siga, com justificativa no PR.
- Acima disso: primeiro enxugue (mudança fora do escopo, refactor que pode virar card
  próprio). Continuou acima, é **B5**. No park, proponha a divisão em cards.

## Passo 9: auto-review

Releia o diff inteiro (`git diff <merge-base>`) como revisor:
- cada critério de aceite tem teste correspondente?
- comandos de verificação das MUST rodam limpos?
- algo fora do escopo, código de debug, TODO sem card, segredo, dado pessoal em log?
- mensagens, logs e nomes seguem o idioma e o estilo do projeto?

## Passo 10: ataque local

| Criticidade | Ação |
| :--- | :--- |
| alta | Rode `attack-local` (obrigatório) |
| média | Rode se o diff toca entrada externa, authz, dinheiro/quantidades, concorrência ou parsing |
| baixa | Pule |

O ataque roda num worktree separado, que só vê o que está commitado: faça antes o commit local da
implementação (sem push).

Para rodar `attack-local`: invoque a skill pelo nome, se o agente suporta. Senão, leia
`<skills_dir>/attack-local/SKILL.md` e siga-o. Se houver contexto isolado (subagente),
prefira-o. `SURVIVED` dentro da mudança volta para o passo 6, e a correção conta para o B4.
Os testes de regressão que o ataque mantiver entram no diff, mas são isentos do orçamento
(passo 8). Depois de uma correção, meça de novo: a parte de produção conta.

## Passo 11: commit, push e PR

1. Commits na convenção de `repo.md` (`commit_convention`, `commit_example`), no idioma
   `commits`.
2. `git push -u <remote> <branch>`.
3. Corpo do PR no idioma `docs`. Leia `references/pr-template.md` antes de escrever: ele traz o
   modelo padrão e como preencher cada bloco. Em resumo:
   - o template de `pr_template` é seguido como está, sem criar nem tirar seções; com `none`, use o
     modelo padrão;
   - a descrição tem quatro blocos: **o que mudou**, **por que mudou**, **como testar** (no produto
     rodando, não a suíte) e **o que pode quebrar** (inclui o que observar após o deploy e como
     reverter);
   - as evidências são obrigatórias: falha antes e verde depois, testes corrigidos no caminho,
     tamanho do passo 8 (com justificativa se houve estouro) e relatório do `attack-local`. Se o
     template do time não tem lugar para elas, vão em comentário;
   - nada inventado: link, passo ou conta que você não conhece vira TODO e aparece no resumo final.
4. Se a branch já tem PR aberto (`host.pr.search`), atualize-o em vez de criar outro. Senão,
   `host.pr.create`: base = `default_branch`, título = `pr_title_pattern` com `{title}` curto, no
   imperativo e específico (diz o que mudou, não "ajustes" ou "correções"), labels =
   `pr_labels` (+ `risk:high` se a criticidade é alta), reviewers de `review.md`, draft se
   `draft_first`.
5. `tracker.move` → `in_review` e `tracker.comment` com o link do PR. `notify.send`
   (`pr_opened`) se configurado.

## Passo 12: encadear o watch-pr

Invoque a skill `watch-pr` com o PR (pelo nome, se o agente suporta; senão leia
`<skills_dir>/watch-pr/SKILL.md` e siga-o). Se a sessão não puder ficar esperando, termine com
o PR aberto e diga como retomar: pedir ao agente "watch-pr <PR>".

## Bloqueios e park

| | Bloqueio | Onde costuma aparecer |
| :--- | :--- | :--- |
| B1 | Card não pronto | Passo 1; passo 5 (teste já passa) |
| B2 | Dependência aberta | Passo 1 |
| B3 | Base vermelha | Passo 3 |
| B4 | Não converge | Passos 7 e 10 |
| B5 | Orçamento estourado | Passo 8 |
| B6 | Decisão humana exigida | Passos 4 e 6 (migração destrutiva, segredo, contrato público, ferramenta nova); qualquer pergunta em sessão não interativa |
| B7 | Acesso ou concorrência | Passo 2, push, conflito de rebase, operação sem ligação utilizável |

Ao bater em um deles, siga **o protocolo de park de `docs/agents/workflow.md`** à risca:
1. pare;
2. deixe a árvore limpa (commit WIP + push, se há trabalho útil);
3. salve o estado em `.agents/state/<card>.md` **e** no card;
4. mova para `parked` e libere a trava;
5. notifique;
6. saia.

O campo "Para destravar" precisa dizer a decisão ou ação exata que falta. "Precisa de ajuda"
não serve.

## Retomar

1. Leia o último `[dedalo:park]` do card e `.agents/state/<card>.md`, se existir.
2. Confirme que o bloqueio foi resolvido: pergunte ou verifique (dependência mergeada, base
   verde, decisão registrada no card). Se não foi, informe e saia sem mudar nada.
3. Trave de novo, faça `git switch` para a branch, `git rebase <remote>/<default_branch>` e
   continue do passo registrado. Refaça a baseline se a base mudou.

## Nunca

- Force-push na branch padrão ou em branch que não foi criada por você.
- Mergear o próprio PR, salvo `merge_policy: agent` (e mesmo assim via `watch-pr`).
- Usar credenciais ou serviços de produção/staging para validar.

## Pronto quando

Uma das duas saídas, nunca um meio-termo:

- **PR aberto:** testes escritos antes e com falha registrada; validação completa verde;
  diff dentro do orçamento (ou estouro justificado); ataque feito quando exigido; PR com
  os quatro blocos da descrição, evidências e labels; card em `in_review` com o link;
  `watch-pr` encadeado ou instrução de retomada dada.
- **Park:** os 6 passos do protocolo cumpridos, working tree limpo, trava liberada e "Para
  destravar" específico.
