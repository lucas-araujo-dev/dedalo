---
framework: dedalo
contract_version: 1
lock_ttl_hours: 24          # trava mais velha que isso pode ser assumida
max_fix_attempts: 3         # tentativas distintas antes de B4
diff_overshoot_pct: 10      # estouro tolerado (com justificativa no PR) antes de B5
fix_cards_state: backlog    # cards [FIX] gerados por agentes nascem aqui (nunca em Ready)
state_dir: .agents/state    # estado local de execução (gitignored)
cards_dir: docs/cards       # usado só quando tracker = local
product_dir: docs/product
adr_dir: docs/adr
---

# Contrato de workflow dos agentes

Este arquivo é o contrato entre as skills do Dédalo e o time. Ele pode ser editado:
as skills leem daqui, não de uma cópia interna. Mudou algo aqui → mudou o comportamento
de todos os agentes no próximo uso.

## Pipeline

```
shape-product ──► plan-cards ──► run-card ──► (attack-local) ──► watch-pr ──► fechamento
 docs/product/     cards no        branch +       testes adversariais   review + CI    card Done
                   tracker         PR             locais                 até o merge
```

`setup-project` roda uma vez (e quando a configuração muda). `write-rules` roda por repo/módulo
e alimenta todas as outras com `instructions.md`.

## Portabilidade

As skills não presumem modelo, agente, linguagem de programação nem ferramenta. O que é
específico do projeto ou do ambiente está nestes arquivos e é resolvido em tempo de execução
pelas regras abaixo.

### Operações

As skills pedem **operações abstratas** (`tracker.create`, `host.pr.create`, `notify.send`…),
nunca o comando de uma ferramenta. Cada operação é ligada a um meio concreto nas tabelas
"Operações" de `tracker.md`, `repo.md` e `notify.md`. Uma operação pode ter várias ligações,
em ordem de preferência.

| Meio | Significado |
| :--- | :--- |
| `cli` | Comando de terminal (ex.: CLI do host ou do tracker) |
| `mcp` | Ferramenta de um servidor MCP: `<servidor>.<ferramenta>` |
| `api` | Chamada HTTP; a credencial vem de uma variável de ambiente nomeada |
| `file` | Editar arquivo no repositório (ex.: tracker local) |
| `manual` | O agente prepara o conteúdo exato e um humano executa |

Para executar uma operação:
1. Use a primeira ligação cujo meio existe nesta sessão: CLI instalada e autenticada,
   ferramenta MCP presente ou variável de ambiente definida.
2. Se nenhuma estiver disponível, use `manual`: mostre exatamente o que fazer (texto pronto e
   destino) e peça a um humano. Em sessão não interativa, isso é **B7**.
3. Não improvise outra integração em silêncio. Se um meio que não está na tabela funcionar,
   use-o e proponha incluí-lo no arquivo.

### Capacidades do agente

| Capacidade | Usada por | Se o agente não tiver |
| :--- | :--- | :--- |
| Ler/escrever arquivos e executar comandos | todas | Obrigatória. Sem ela, a skill só produz instruções para um humano executar |
| Perguntar ao usuário | setup, write-rules, shape-product, plan-cards | Termine a resposta com as perguntas numeradas e retome quando vierem as respostas |
| Sessão interativa | todas | Em sessão não interativa (CI, background), decisão que exigiria pergunta vira park **B6** |
| Invocar outra skill pelo nome | run-card → attack-local, watch-pr | Leia `<skills_dir>/<nome>/SKILL.md` (ver `README.md`) e siga-o |
| Contexto isolado (subagente) | attack-local | Mesmo contexto, mas escreva as hipóteses a partir do diff, do card e das regras *antes* de reler a implementação |
| Agendamento / espera longa | watch-pr | Polling com backoff até o timeout; depois salve o estado e saia com a instrução de retomada |
| Shell POSIX (bash) | scripts auxiliares | Os scripts são atalhos. Siga o algoritmo descrito na skill com as ferramentas que tiver |

### Idioma

- Todo texto para humanos (PRDs, cards, comentários, PRs, commits, notificações) usa o idioma
  de `README.md` → `language`. Os rótulos dos templates deste contrato são traduzidos.
- Não se traduzem: marcadores (`[dedalo:…]`), IDs (`B1`, `RF-1`, `R-ARQ-001`, `A-3`), chaves
  de frontmatter, nomes de estados do contrato e veredictos (`KILLED`, `SURVIVED`,
  `INCONCLUSIVE`). É isso que mantém as skills interoperáveis entre times e agentes.

### Stack

Comandos de build, teste e lint vêm só de `validation.md`. Regras de código vêm só de
`instructions.md`. Caminhos, comandos e bibliotecas nos exemplos das skills são ilustrativos:
traduza para a stack do projeto. Não introduza ferramenta, linguagem ou dependência que o
projeto não usa sem decisão humana (**B6**).

## Estados do card

| Estado (contrato) | Significado | Quem move |
| :--- | :--- | :--- |
| `backlog` | Existe, mas não cumpre o Definition of Ready ou espera outro card | humano / plan-cards / attack-local |
| `ready` | Cumpre o DoR e não tem dependência aberta; pode ser pego por um agente | humano / plan-cards / watch-pr (ao fechar a última dependência) |
| `in_progress` | Travado por um agente ou pessoa | run-card |
| `in_review` | PR aberto | run-card |
| `parked` | Execução parada por um bloqueio B1–B7 | run-card / watch-pr |
| `done` | PR mergeado e fechamento feito | watch-pr |

O nome real de cada estado no tracker está em `tracker.md` (`states:`).

## Labels

| Label | Significado | Aplicada por |
| :--- | :--- | :--- |
| `agent:wip` | Card travado por um agente | run-card |
| `agent:parked` | Execução parada; ver comentário de park | run-card / watch-pr |
| `agent:pr` | PR aberto por agente | run-card |
| `attack:survived` | Ataque local encontrou falha na mudança. Sai só após revalidação com 0 SURVIVED da mudança | attack-local (aplica e remove; o watch-pr remove se ele não tiver permissão) |
| `type:fix` | Card de correção gerado por agente | attack-local / watch-pr |
| `size:S` `size:M` `size:L` | Tamanho estimado (S ≤ 100, M ≤ 200, L ≤ orçamento) | plan-cards |
| `risk:high` | Toca domínio de criticidade alta | plan-cards / run-card |
| `status:backlog` `status:ready` `status:in-progress` `status:in-review` `status:parked` | Estado do card, uma por vez. Só quando `state_mechanism: label` | quem move o card (`tracker.move`) |

`done` não precisa de label: card fechado já é `done`. Se o time quiser vê-lo, `status:done` é
opcional.

## Trava (lock)

Objetivo: dois agentes (ou um agente e uma pessoa) nunca trabalham no mesmo card.

1. **Verificar.** Se o card tem `agent:wip` e um comentário `[dedalo:lock]` com menos de
   `lock_ttl_hours`, está travado → bloqueio **B7**. Se a trava expirou, pode assumi-la,
   comentando `[dedalo:lock] assumida trava expirada de <agente> (<data>)`.
2. **Travar.** Atribuir o card (`tracker.assign`, se o tracker permite), mover para
   `in_progress` (`tracker.move`), aplicar `agent:wip` (`tracker.label`) e comentar uma linha
   (`tracker.comment`):
   `[dedalo:lock] agent=<id-da-sessão> branch=<branch> at=<ISO-8601>`
3. **Confirmar.** Reler o card. Se outra trava apareceu antes da sua, a mais antiga vence:
   remova a sua e trate como B7.
4. **Liberar.** No park (remove `agent:wip`, comenta `[dedalo:unlock] motivo=<Bn>`) ou no
   fechamento após merge.

## Formato do card

Todo card técnico tem cabeçalho de metadados e **cinco seções**. Âncoras `path:linha` ou
`path:início-fim` precisam existir no momento em que o card é escrito; arquivos novos usam
`novo:` e apontam para um arquivo-modelo existente. Os títulos das seções seguem o idioma
`docs`; a numeração 1–5 e o marcador `[dedalo:card v1]` não mudam. (Caminhos do exemplo
são ilustrativos.)

```markdown
# [<TIPO>] <título no imperativo, curto>

[dedalo:card v1] prd: docs/product/<slug>.md#rf-2 · depende de: <ids ou —> · tamanho: S (~35 produção + ~45 teste) · criticidade: alta|média|baixa · flag: <nome ou —>

## 1. Contexto
Por que este card existe e que requisito atende (RF/RNF do PRD). Comportamento atual com
âncora: `src/cart/total.ts:42` soma itens sem aplicar desconto.

## 2. Mudança
O que muda, por arquivo, com âncoras:
- `src/cart/total.ts:40-58` — aplicar desconto antes do imposto
- novo: `src/cart/discount.ts` — seguir o padrão de `src/cart/tax.ts:1-30`

### Contratos compartilhados entre cards
(só se outro card consome ou produz algo daqui) `applyDiscount(total, coupon) → number` em
centavos; produz: este; consome: <id>

## 3. Critérios de aceite
- [ ] Dado <contexto>, quando <ação>, então <resultado observável>
- [ ] …

## 4. Testes (escritos primeiro)
- `test/cart/total.test.ts` — casos: desconto zero, desconto > subtotal, arredondamento
  (seguir `test/cart/tax.test.ts:10-40`)
- Comando focado: `<test_focused de validation.md com o caminho>`
  (exemplo de stack: o comando real vem sempre de `validation.md`)

## 5. Limites
- Fora de escopo: …
- Riscos e rollback: …
- Orçamento de diff: ≤ <diff_budget_lines> linhas (exclusões em repo.md; regressões do
  attack-local isentas). Teto maior que o do repo só com autorização: <quem, quando>
```

Tipos: `FEAT`, `FIX`, `REFACTOR`, `CHORE`, `MIGRATION`, `TEST`, `SPIKE`.

### Definition of Ready

Um card só vai para `ready` quando:
- os critérios de aceite são verificáveis por teste ou comando;
- todas as âncoras existem (ou são `novo:` com modelo);
- as dependências estão listadas, nenhuma forma ciclo e todas estão `done`;
- o tamanho estimado (produção e testes em separado) cabe no orçamento de diff;
- não há pergunta de produto em aberto marcada como bloqueante no PRD.

## Bloqueios e park

Park é um modo de **sucesso**: parar limpo, com estado salvo, é melhor do que forçar uma
mudança duvidosa. Os sete bloqueios:

| Código | Bloqueio | Gatilho típico |
| :--- | :--- | :--- |
| **B1** | Card não pronto | Critério ausente/contraditório, âncora que não dá para relocalizar, decisão de produto pendente |
| **B2** | Dependência aberta | Card de `depende de` não está `done`; contrato/serviço necessário não existe |
| **B3** | Base vermelha | Validação falha na branch base antes de qualquer mudança, ou CI da base quebrado |
| **B4** | Não converge | Mesma falha após `max_fix_attempts` correções distintas; review sem convergir após `max_review_rounds` |
| **B5** | Orçamento estourado | Diff acima do orçamento + `diff_overshoot_pct` e a divisão exige replanejar cards |
| **B6** | Decisão humana exigida | Área em `protected_paths`, migração destrutiva/irreversível, segredo ou credencial necessária, contrato público alterado, conflito com regra MUST |
| **B7** | Acesso ou concorrência | Card travado por outro, permissão negada (push, tracker, CI), conflito de merge não trivial |

### Protocolo de park

1. **Parar de editar.** Não tentar contornar o bloqueio.
2. **Deixar a árvore limpa.** Se há trabalho útil: commit `wip(<card>): park <Bn> — <resumo>`
   e push da branch (PR existente vira draft). Se não há, descartar só o que o agente criou.
3. **Salvar estado** em `<state_dir>/<card>.md` e o **mesmo conteúdo** como comentário no card
   (`tracker.comment`), com os rótulos no idioma `docs`:

   ```markdown
   [dedalo:park] <Bn> — <título do bloqueio>
   **Evidência:** <comando + trecho curto da saída, ou âncora file:line>
   **Feito até aqui:** <passos concluídos, commits, branch, PR>
   **Para destravar:** <a decisão ou ação humana exata que falta>
   **Como retomar:** pedir ao agente "run-card <card>" (continua do passo <n>)
   ```
4. **Mover** o card para `parked`, aplicar `agent:parked`, liberar a trava.
5. **Notificar** com `notify.send` (evento `parked`).
6. **Sair** com um resumo curto. Nada rodando em segundo plano, nada sujo no working tree.

## Veredictos de ataque (attack-local)

| Veredicto | Significado | Saída |
| :--- | :--- | :--- |
| `KILLED` | A defesa funcionou: o ataque foi rejeitado/tratado como o oráculo exige | Vira teste de regressão se cobre algo ainda não testado |
| `SURVIVED` | O ataque teve sucesso: comportamento errado, crash, vazamento, corrida | Na mudança → bloqueia o PR. Pré-existente (confirmado na base) → card `[FIX]`, um por causa raiz |
| `INCONCLUSIVE` | Não foi possível decidir localmente (sem oráculo claro, precisa de infra externa, não determinístico) | Registrado no PR com o que faltaria para decidir |

## Marcadores de máquina

As skills usam marcadores de texto para serem idempotentes (rodar de novo não duplica):
`[dedalo:card v1]`, `[dedalo:lock]`, `[dedalo:unlock]`, `[dedalo:park]`,
`<!-- dedalo:reply-to=<comment-id> -->` (respostas em PR), `<!-- dedalo:attack-report -->`
(relatório de ataque; traz abaixo do título a linha `head_sha:` com o commit atacado),
`<!-- dedalo:evidence -->` (evidências do PR, quando o template do time não tem seção para elas).
