# Catálogo de ataques locais

Escolha pelo tipo de ponto da superfície. Para cada técnica: o que tentar e o oráculo típico.
Tudo roda em testes locais, com dependências externas trocadas por fakes.

## Sumário
1. Entrada e limites
2. Injeção
3. Autenticação e autorização
4. Lógica de negócio
5. Concorrência e idempotência
6. Dependências e falhas parciais
7. Dados e privacidade
8. Recursos e negação de serviço local
9. Ferramentas por stack

## 1. Entrada e limites

| Técnica | Tentar | Oráculo típico |
| :--- | :--- | :--- |
| Valores de fronteira | 0, -1, máximo, máximo+1, `MAX_INT`, float com muitas casas | Validação rejeita com erro de domínio, sem crash |
| Ausência | campo faltando, `null`, string vazia, array vazio | Erro de validação claro, ou default documentado |
| Tipo errado | string em número, objeto em lista, booleano como string | Rejeição, sem coerção silenciosa |
| Tamanho | payload enorme, string de 1 MB, lista com 100 mil itens | Limite aplicado (413/422), memória estável |
| Unicode | emoji, RTL, combinantes, homóglifos, `\u0000` | Armazenado e devolvido intacto, ou rejeitado; sem quebrar comparações |
| Formatos | datas inválidas (`2026-02-30`), fusos, e-mail/CPF malformados | Rejeição com mensagem de domínio |
| Property-based | gerar entradas aleatórias válidas e inválidas | Invariantes valem para todas (ex.: total ≥ 0, ida e volta da serialização idêntica) |

## 2. Injeção

| Técnica | Tentar | Oráculo |
| :--- | :--- | :--- |
| SQL/NoSQL | `' OR 1=1 --`, `{"$gt": ""}` em filtros | Query parametrizada; resultado não muda |
| Comando | `; ls`, `$(id)` em argumento que vai para shell | Sem execução; argumento tratado como dado |
| Path traversal | `../../etc/passwd`, caminhos absolutos, `%2e%2e/` | Acesso restrito ao diretório permitido |
| Template/HTML | `{{7*7}}`, `<script>`, atributos `on*` | Escapado na saída |
| Header/log | `\r\n` em valores que vão para headers ou logs | Removido ou escapado; sem linha forjada |
| Desserialização | objetos com tipos inesperados, YAML/pickle não seguro | Só tipos permitidos |

## 3. Autenticação e autorização

| Técnica | Tentar | Oráculo |
| :--- | :--- | :--- |
| Sem credencial | chamar o endpoint sem token/sessão | 401 |
| IDOR | usuário A acessa/edita recurso de B trocando o ID | 403/404, sem vazar existência se a regra pedir |
| Isolamento de tenant | ler ou escrever dados de outro tenant | Bloqueado em toda query nova do diff |
| Escalada | papel comum chama ação de admin | 403 |
| Mass assignment | enviar `role`, `owner_id`, `price`, `status` no body | Campos ignorados ou rejeitados |
| Token | expirado, assinatura inválida, `alg: none`, escopo errado | Rejeitado |

## 4. Lógica de negócio

| Técnica | Tentar | Oráculo |
| :--- | :--- | :--- |
| Valores negativos | quantidade, preço ou desconto negativos | Rejeitados |
| Arredondamento | somas de muitos centavos, divisão em parcelas | Soma das partes = total; regra de arredondamento do domínio |
| Overflow | quantidades grandes × preço | Sem overflow; tipo decimal ou inteiro de centavos |
| Máquina de estados | pular estado (pago → enviado sem aprovado), voltar estado, repetir transição | Transição inválida rejeitada |
| Reuso | cupom/token de uso único usado 2 vezes | Segunda vez rejeitada |
| Ordem | eventos fora de ordem, chegada duplicada | Resultado final igual ao da ordem correta |

## 5. Concorrência e idempotência

| Técnica | Tentar | Oráculo |
| :--- | :--- | :--- |
| Duplo envio | N requisições idênticas em paralelo (Promise.all, threads, goroutines) | Efeito aplicado uma vez |
| Check-then-act | dois fluxos verificam saldo/estoque e escrevem juntos | Invariante mantida (saldo ≥ 0, estoque ≥ 0) |
| Idempotency key | mesma chave com payloads diferentes; mesma chave em paralelo | Mesma resposta; sem efeito duplo; conflito detectado |
| Retry | repetir a operação após timeout simulado no meio | Sem duplicação |
| Deadlock | duas transações que travam recursos em ordem inversa | Termina, com retry ou erro claro |

Para reproduzir de forma determinística, use barreiras, hooks de teste ou fake clock. Rode
3 vezes.

## 6. Dependências e falhas parciais

Com fakes ou stubs da dependência:

| Técnica | Tentar | Oráculo |
| :--- | :--- | :--- |
| Timeout | dependência não responde | Timeout configurado; erro tratado; sem thread presa |
| 5xx / erro | dependência falha | Retry com limite, ou erro propagado de forma clara |
| Resposta malformada | JSON inválido, campos faltando, tipos trocados | Tratada, sem crash nem dado corrompido |
| Falha no meio | dependência falha depois de uma escrita local | Compensação/rollback; estado consistente |
| Lentidão | resposta lenta sob carga local | Sem esgotar o pool; circuit breaker, se o projeto usa |

## 7. Dados e privacidade

| Técnica | Tentar | Oráculo |
| :--- | :--- | :--- |
| Dados em log | provocar erro com dados pessoais na entrada | Logs sem CPF, e-mail, token, cartão |
| Erro verboso | provocar exceção | Cliente não vê stack trace, SQL ou caminho interno |
| Exposição na resposta | serializar a entidade | Só os campos permitidos (sem hash de senha, campos internos) |
| Enumeração | mensagens diferentes para "usuário não existe" e "senha errada" | Mensagem uniforme, se a regra pedir |

## 8. Recursos e negação de serviço local

| Técnica | Tentar | Oráculo |
| :--- | :--- | :--- |
| ReDoS | entrada que explora backtracking em regex nova | Tempo limitado |
| Paginação | `limit=1000000`, `page=-1` | Limite máximo aplicado |
| Recursão / profundidade | JSON muito aninhado, árvore profunda | Limite aplicado |
| N+1 | listar com muitos itens | Número de queries constante (contar no teste) |

## 9. Ferramentas por stack

As técnicas acima valem para qualquer linguagem. A tabela é só uma referência rápida de
exemplos. Para uma stack que não está aqui, procure o equivalente no ecossistema dela
(gerador de entradas, primitiva de concorrência, cliente HTTP de teste) e prefira o que o
projeto já tem.

| Stack (exemplos) | Property-based | Concorrência | HTTP local |
| :--- | :--- | :--- | :--- |
| JS/TS | fast-check | `Promise.all` | supertest |
| Python | hypothesis | `asyncio.gather`, `ThreadPoolExecutor` | httpx/TestClient |
| Ruby | rantly, prop_check | threads + `Concurrent::CountDownLatch` | rack-test, request specs |
| Go | `testing/quick`, rapid, fuzzing nativo (`go test -fuzz`) | goroutines + `sync.WaitGroup`, `-race` | `httptest` |
| Java/Kotlin | jqwik | `ExecutorService`, `CountDownLatch` | MockMvc, WebTestClient |
| Rust | proptest, cargo-fuzz | threads, loom | axum/actix test utils |

Só use bibliotecas que o projeto já tem, ou que sejam dev-only e leves. Adicionar
dependência nova conta para o diff e pode exigir aprovação (B6 se `instructions.md` proíbe).
