---
scope: repo
origin: code
criticality: baixa
criticality_reason: biblioteca de exemplo, sem dado real nem rede
updated: 2026-01-10
---

# Regras do código

- **R-ERR-001 (MUST)** Lance `OrderError` com um `code` em snake_case para recusar um pedido.
  Verificação: `git grep -n "throw new Error(" -- src` sai vazio. Evidência: `src/orders.js:15`.
- **R-DAD-001 (MUST)** Represente dinheiro em centavos inteiros. Verificação: revisão, arredonde todo
  resultado de divisão. Evidência: `src/coupons.js:14`.
- **R-TST-001 (SHOULD)** Um arquivo de teste por módulo, em `test/<módulo>.test.js`, com `node:test`.
  Verificação: revisão. Evidência: `test/orders.test.js:1`.
