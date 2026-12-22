---
name: write-rules
description: 'Lê o código existente, no repo inteiro ou num módulo, para extrair os padrões que o time realmente segue e grava regras imperativas e verificáveis em instructions.md (da raiz e/ou do módulo), incluindo a criticidade do domínio. Cada regra tem nível MUST/SHOULD, comando ou método de verificação e evidência file:line. Use quando pedirem para documentar convenções, padrões ou regras de código, "criar o instructions.md", "o que o agente precisa seguir neste módulo", ao fazer onboarding de um módulo para os agentes, ou quando o review aponta repetidamente o mesmo problema e vale virar regra.'
compatibility: 'Agnóstica a modelo, agente, linguagem e ferramentas. Requer um agente que leia/escreva arquivos e execute comandos num repositório git. Funciona sem docs/agents/, usando o idioma do usuário.'
metadata:
  framework: dedalo
  version: "0.2.0"
---

# write-rules

Agentes seguem o que está escrito, e o `run-card` e o `watch-pr` só conseguem cobrar o que
é **verificável**. Esta skill transforma o código real em regras curtas e checáveis. Elas
descrevem o que o código *já faz bem*, não boas práticas genéricas. Uma regra aspiracional
que o próprio código viola em todo lugar só gera ruído e faz o agente "consertar" código
legado fora do escopo.

## Escopo e precedência

- **Repo:** `instructions.md` na raiz. Vale para tudo.
- **Módulo:** `<caminho>/instructions.md`. Um módulo é um diretório com domínio coeso
  (pacote, engine, bounded context, app de monorepo). Complementa a raiz.
- Ao alterar um arquivo, valem a raiz e cada `instructions.md` no caminho até ele. Se uma
  regra de módulo contradiz a raiz, ela tem que dizer explicitamente
  `Sobrescreve R-xxx da raiz` e explicar por quê. Contradição silenciosa não vale.

Se o usuário não disse o escopo, pergunte apenas isso, oferecendo "repo inteiro" e os 3–5
diretórios com mais atividade recente (`git log --since=6.months --name-only`).

Leia `docs/agents/README.md` (idioma) e `docs/agents/observability.md` se existirem. Sem
eles, funcione assim mesmo, no idioma do usuário.

A skill vale para qualquer linguagem e paradigma. Os temas abaixo se aplicam a qualquer
código, e os exemplos de nomes de arquivos são só ilustrações. Se o repo mistura linguagens,
trate cada uma como um módulo à parte quando os padrões forem diferentes.

## Passo 1: amostrar o código

Escolha uma amostra que represente o código vivo, não o mais antigo:

- arquivos mais alterados nos últimos meses;
- arquivos mais importados (pontos centrais);
- 2–3 exemplos de cada camada (entrada/handler, domínio, persistência, integração, testes);
- os testes correspondentes.

Leia os arquivos inteiros. Um padrão visto num arquivo só é um acaso, não um padrão.
Observe:

| Tema | Perguntas |
| :--- | :--- |
| Arquitetura | Quais camadas existem? Quem pode importar quem? |
| Nomes e estrutura | Onde ficam arquivos novos? Como se chamam? |
| Erros | Exceções, Result, códigos? Como chegam ao cliente? |
| Validação de entrada | Onde e com quê (schema, form object, DTO)? |
| Dados | ORM/queries, transações, migrações, idempotência de escrita |
| Integrações | Clientes HTTP, timeouts, retries, wrappers obrigatórios |
| Observabilidade | Logger, campos obrigatórios, métricas, spans |
| Segurança | Autenticação, autorização, segredos, dados pessoais |
| Testes | Framework, factories, doubles, o que se testa e em qual nível |
| Proibições | Dependências, APIs ou padrões que o código evita deliberadamente |

## Passo 2: medir a evidência

Para cada padrão candidato, conte conformidades e violações com busca (`git grep`, a busca
do agente, ou uma ferramenta de AST que o projeto já tenha) e anote 2–3 âncoras `file:line`.

- **Consolidado** (≈ 80%+ conforme): vira regra. MUST se violar causa bug, risco ou
  retrabalho; SHOULD se é consistência.
- **Dividido** (dois jeitos competindo): **não escolha sozinho.** Leve como pergunta, com
  contagem e exemplos de cada lado.
- **Ausente:** não invente regra. Se for importante, liste em separado como "proposta",
  marcada como nova prática, para o time decidir.
- **Já coberto por linter/formatter:** não duplique. Referencie a regra na config do linter
  do projeto (`ver <arquivo de config>: <nome da regra>`). O linter verifica melhor que o
  agente.

## Passo 3: avaliar a criticidade do domínio

| Criticidade | Quando | Consequência no Dédalo |
| :--- | :--- | :--- |
| `alta` | Dinheiro, autenticação/autorização, dados pessoais (LGPD/GDPR), infraestrutura compartilhada, operações irreversíveis | `attack-local` obrigatório; card recebe `risk:high`; sugere `protected_paths` |
| `média` | Regras de negócio relevantes, integrações externas, dados de clientes não sensíveis | `attack-local` quando a mudança toca entrada, authz, concorrência ou cálculo |
| `baixa` | Ferramentas internas, UI sem regra crítica, scripts | Sem ataque obrigatório |

Justifique com evidência (ex.: "o módulo chama o gateway de pagamento em `<arquivo>:30`",
"a tabela `users` guarda documento pessoal"). O usuário confirma.

## Passo 4: propor antes de gravar

Regras passam a valer para todos os agentes, por isso o time aprova antes. Mostre:

1. a criticidade proposta e a justificativa;
2. uma tabela de regras propostas: ID, enunciado, nível, conformidade (ex.: 41/44),
   verificação;
3. as perguntas sobre padrões divididos;
4. as propostas de práticas novas, separadas;
5. se os agentes do time leem arquivos de instrução aninhados (`AGENTS.md` por diretório,
   ou o equivalente do agente; ver `setup-project/references/detection.md` § Agentes), a
   pergunta: criar um no módulo, apontando para o `instructions.md`? Assim o agente carrega
   as regras sozinho ao trabalhar no diretório. Os agentes que não leem esses arquivos
   continuam achando as regras pela resolução descrita no bloco `dedalo` do `AGENTS.md`.

Aceite cortes e edições. Só então grave.

## Passo 5: gravar `instructions.md`

Formato em `references/rule-format.md`. Leia o arquivo antes de escrever a primeira regra.
Em resumo:

- frontmatter com `scope`, `criticality`, `criticality_reason`, `updated`;
- regras com ID estável (`R-<ÁREA>-<NNN>`), no imperativo, uma ideia por regra;
- cada regra com **Verificação** (comando, grep, teste ou "revisão: <o que olhar>") e
  **Evidência** (âncoras);
- uma seção **Violações conhecidas** com o legado que não segue a regra. Assim o agente
  sabe que não deve corrigi-lo fora do escopo de um card.

Mire em até ~40 regras por arquivo. Muitas regras diluem a atenção, e é melhor ter poucas e
fortes. Se o arquivo já existe, preserve os IDs, atualize evidências e marque regras
removidas como `~~R-X-003~~ (removida em <data>: motivo)` em vez de reaproveitar o ID.

## Passo 6: validar as verificações

Rode cada comando de verificação uma vez. Ele precisa executar sem erro e o resultado tem
que bater com o que você mediu, ou seja, só as violações conhecidas aparecem. Corrija o
comando ou rebaixe para "revisão" se não for confiável.

Os comandos de verificação têm que rodar em qualquer máquina do time e com qualquer agente.
Use `git grep`, os comandos do próprio projeto (`validation.md`) ou ferramentas já
declaradas no repo. Não use ferramentas que só existem na sua sessão.

## Passo 7: vincular e relatar

- Confirme que o bloco `dedalo` do `AGENTS.md` menciona a resolução de `instructions.md`
  (o `setup-project` grava isso). Se algum arquivo de agente usa inclusão de arquivos (ex.:
  `@instructions.md` no `CLAUDE.md`), atualize a inclusão quando o `instructions.md` da
  raiz for novo.
- Relate: arquivo(s) gravado(s), número de regras por nível, criticidade, perguntas que
  ficaram em aberto e violações conhecidas que talvez mereçam cards de `REFACTOR`.

## Pronto quando

- [ ] Cada regra tem ID, nível, verificação que roda (ou "revisão" concreta) e ao menos uma
      âncora de evidência.
- [ ] Nenhuma regra contradiz o código majoritário; padrões divididos foram decididos pelo
      time ou ficaram de fora.
- [ ] A criticidade foi confirmada pelo usuário e gravada no frontmatter.
- [ ] As violações conhecidas estão listadas.
- [ ] As regras foram aprovadas antes de gravar.
