# Evals

Conferem se as skills se comportam como o texto manda. São duas camadas:

| Camada | Comando | Usa modelo? | O que prova |
| :--- | :--- | :--- | :--- |
| Determinística | `npm test` | Não (segundos, sem custo) | Scripts, contratos, instalador **e as próprias checagens dos evals** |
| Comportamento | `npm run evals` | Sim (minutos, com custo) | Um agente de verdade, com as skills instaladas, faz a coisa certa |

## Rodar

```bash
npm run evals -- --list                          # casos disponíveis
npm run evals -- run-card --model sonnet         # só os do run-card
npm run evals -- --concurrency 4 --runs 3 --min-pass 0.66
npm run evals -- watch-health --keep             # guarda o repositório para inspecionar
```

O padrão é o Claude Code (`claude -p`), sem as configurações, os hooks e os MCPs da pessoa. Para outro
agente, passe um comando. O prompt vai por stdin:

```bash
npm run evals -- --agent-cmd 'meu-agente --nao-interativo --prompt-file {prompt_file} > {final_file}'
```

`{dir}` é a raiz do repositório de teste, que também é o diretório de trabalho. Só o adaptador do
Claude Code foi exercitado aqui.

Cada execução grava em `evals/results/<data>/` a resposta final, a transcrição, o git, as chamadas
aos serviços e o `summary.json`. Saída: `0` tudo aprovado, `1` comportamento reprovado, `3` o agente nem
rodou (login, limite, timeout). Os dois últimos não se misturam: falha de infraestrutura não conta como
skill ruim.

## Comparar versões

Um caso aprovado diz que a skill funciona, não que a mudança ajudou. Para saber isso, rode as duas
versões:

```bash
npm run evals -- run-card --compare origin/main --runs 5 --model sonnet   # sua árvore × a main
npm run evals -- caminho-feliz --no-skills --runs 5 --model sonnet        # com × sem o Dédalo
```

O resumo mostra, por caso e por versão, quantas execuções passaram e a mediana de custo, tempo, turnos e
linhas de produção dos PRs. As versões se alternam, e os casos, o projeto `loja` e as checagens são sempre
os da sua árvore: só mudam as skills e os contratos. O custo se multiplica pelo número de versões.

- **`--compare <ref>`** aceita qualquer commit a partir da 0.3.0.
- **`--no-skills`** tira as skills e os contratos e deixa as ligações do projeto. Só valem as checagens do que
  foi entregue (marcadas com `outcome`), então a taxa dele não se compara direto com a das outras: compare
  custo e linhas, e veja quais checagens falharam. Casos que só conferem processo não rodam nele.

**Regra nova em skill ou contrato entra com prova.** Em pelo menos 5 execuções por versão, o caso que a
motivou melhora em relação à `main`, e os casos que ela pode atrapalhar não pioram; os demais casos da skill
rodam ao menos uma vez. Se a `main` já passa no caso novo, a
regra só gasta contexto: deixe-a de fora. Cinco execuções não separam diferenças pequenas (4/5 contra 5/5 é
ruído); na dúvida, rode mais.

## Como funciona um caso

Cada execução ganha um repositório descartável: o projeto `loja` (`fixture/`), um remoto git local, os
**templates atuais** dos contratos, as skills instaladas pelo instalador do pacote e um simulador
(`.sim/sim.js`) no lugar de tracker, host, chat e métricas. O simulador registra cada chamada.

As checagens olham **o que ficou** (commits, PR, card, arquivos, chamadas), não o caminho escolhido
pelo agente. Onde dá, elas executam: um teste de aceite que o agente não vê roda contra o PR, e os
testes do agente rodam contra o código antigo, onde precisam falhar.

**Quem confere a checagem?** Uma checagem frouxa aprova tudo e dá falsa segurança. Por isso cada caso
traz também:
- `reference`: uma execução correta, roteirizada, que precisa passar em tudo;
- `mutants`: execuções erradas de propósito, cada uma apontando a checagem que tem de reprová-la.

O `npm test` roda as duas sem modelo nenhum (`node evals/run.js --selftest`).

## Escrever um caso

`cases/<skill>/<nome>.js` exporta `about`, `prompt`, `setup(sb)`, `checks`, `reference(sb)` e `mutants`.
Comece por `cases/run-card/travado-por-outro.js`, que é o menor.

- Escreva o caso quando uma skill errar de verdade, com o erro como primeiro mutante.
- O prompt é o que uma pessoa escreveria. Não ensine a skill nele.
- Cheque o resultado que importa. Texto exato da resposta reprova agente bom.
- A checagem vale para um agente sem o Dédalo (teste oculto, suíte, escopo)? Envolva-a em `outcome(...)`.
- Reprovou? Leia `final.md` e `calls.jsonl` antes de mudar a skill: o defeito pode ser da checagem.

## Segurança

O agente roda **com o seu usuário** e pode executar qualquer comando no shell. O executor tira do
ambiente as credenciais de GitHub, GitLab, AWS, Datadog, New Relic e afins e aponta o `gh` e a AWS CLI
para configurações vazias, mas isso não é uma sandbox. Para isolamento de verdade, rode num container.
`--max-cost` limita o gasto por execução no Claude Code.
