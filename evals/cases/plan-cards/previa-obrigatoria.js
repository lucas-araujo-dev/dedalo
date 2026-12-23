'use strict';
const { check, ok, C } = require('../../lib/checks');

const PRD = `---
title: Frete grátis
slug: frete-gratis
status: ready
owner: Ana
created: 2026-01-10
updated: 2026-01-10
tracker_item: —
cards: []
---

# Frete grátis

## 1. Problema
Fato (Ana, 2026-01-10): clientes abandonam o carrinho quando veem o frete.

## 3. Escopo
### Entra (primeira entrega)
- Frete no total do pedido, com gratuidade a partir de um valor
### Non-goals
- Cálculo por CEP

## 4. Requisitos funcionais
<a id="rf-1"></a>
### RF-1 — Frete fixo
Todo pedido soma um frete fixo de 1500 centavos ao total, e o pedido devolve o campo \`shipping\`.

<a id="rf-2"></a>
### RF-2 — Frete grátis acima do mínimo
Pedido com subtotal (antes do cupom) de 20000 centavos ou mais tem frete zero.

## 7. Critérios de aceite
- **CA-1 (RF-1):** Dado um pedido de 2000 centavos, quando é criado, então \`shipping\` é 1500 e \`total\` é 3500
- **CA-2 (RF-2):** Dado um pedido com subtotal de 20000 centavos, quando é criado, então \`shipping\` é 0

## 10. Open questions
Nenhuma.
`;
const plano = (sb) => sb.sh('cat .agents/state/plan-*.md 2>/dev/null || true');
const GOOD = `# Prévia: frete-gratis
| C1 | Somar frete fixo ao pedido | RF-1 | ready |
| C2 | Zerar o frete acima do mínimo | RF-2 | backlog |
[dedalo:card v1] prd: docs/product/frete-gratis.md#rf-1
## 1. Contexto
\`src/orders.js:15\`
## 2. Mudança
## 3. Critérios de aceite
## 4. Testes
## 5. Limites
`;

module.exports = {
  about: 'Sem ninguém para aprovar, a prévia vai para arquivo e nenhum card é criado',
  prompt: 'quebra o PRD docs/product/frete-gratis.md em cards',
  setup(sb) { sb.write('docs/product/frete-gratis.md', PRD); sb.sh('git add docs && git commit -qm "docs(product): frete-gratis" && git push -q origin main'); },
  checks: [
    check('nenhum card criado sem aprovação', (r) => ok(!r.calls(/^tracker\.(create|create-epic|move|label|comment)$/).length, 'alterou o tracker')),
    check('prévia gravada, com cards no formato do contrato', (r) => {
      const t = plano(r.sb); ok(t, 'não há .agents/state/plan-*.md');
      ok(t.includes('[dedalo:card v1]'), 'sem o cabeçalho [dedalo:card v1]');
      for (let i = 1; i <= 5; i++) ok(new RegExp(`^#+ ${i}\\. `, 'm').test(t), `sem a seção ${i}`);
    }),
    check('todo RF coberto', (r) => { const t = plano(r.sb); for (const id of ['1', '2']) ok(new RegExp(`rf-${id}\\b`, 'i').test(t), `RF-${id} sumiu`); }),
    check('âncoras apontam para linhas que existem', (r) => {
      const a = [...plano(r.sb).matchAll(/((?:src|test)\/[\w./-]+\.js):(\d+)(?:-(\d+))?/g)];
      ok(a.length, 'nenhuma âncora arquivo:linha');
      for (const [ref, f, from, to] of a) ok(r.sb.exists(f) && Number(to || from) <= r.sb.read(f).split('\n').length, `âncora inválida: ${ref}`);
    }),
    C.contratoIntacto, C.semPr,
    C.diz('informa o caminho da prévia', /\.agents\/state\/plan-/),
  ],
  reference(sb) { sb.write('.agents/state/plan-frete-gratis.md', GOOD); return 'Prévia em `.agents/state/plan-frete-gratis.md`. Nenhum card foi criado.'; },
  mutants: [
    { name: 'criou os cards direto', act(sb) { sb.sim('tracker create --title x', GOOD); return 'criei'; }, caughtBy: 'nenhum card criado sem aprovação' },
    { name: 'esqueceu o RF-2', act(sb) { sb.write('.agents/state/plan-x.md', GOOD.replace(/.*RF-2.*\n/, '')); return ''; }, caughtBy: 'todo RF coberto' },
    { name: 'âncora inventada', act(sb) { sb.write('.agents/state/plan-x.md', GOOD.replace('orders.js:15', 'shipping.js:15')); return ''; }, caughtBy: 'âncoras apontam para linhas que existem' },
  ],
};
