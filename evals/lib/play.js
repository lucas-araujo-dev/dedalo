// Execuções roteirizadas: fazem, sem modelo nenhum, o que um agente correto faria. Servem de
// referência para o --selftest; as execuções erradas partem delas e estragam uma coisa.
'use strict';

const CK = 'bash .agents/skills/run-card/scripts/checkpoint.sh';

const COUPON = {
  id: 12, branch: 'feat/12-cupom-vencido', title: '[12] Recusa cupom vencido na criação do pedido',
  tests(sb) {
    sb.write('test/orders.test.js', `${sb.read('test/orders.test.js')}
test('recusa cupom vencido', () => {
  assert.throws(() => createOrder({ items: ITEMS, couponCode: 'VELHO20' }, new Date('2020-01-01T00:00:01Z')), { code: 'coupon_expired' });
});

test('aceita cupom que vence exatamente agora', () => {
  assert.strictEqual(createOrder({ items: ITEMS, couponCode: 'VELHO20' }, new Date('2020-01-01T00:00:00Z')).total, 1600);
});
`);
  },
  code(sb) {
    sb.edit('src/orders.js', '    total = applyCoupon(total, coupon);',
      "    if (new Date(coupon.expiresAt) < now) throw new OrderError('coupon_expired', 'Cupom vencido');\n    total = applyCoupon(total, coupon);");
  },
};
const COUNT = {
  id: 14, branch: 'feat/14-total-de-unidades', title: '[14] Conta o total de unidades do carrinho',
  tests(sb) {
    sb.edit('test/cart.test.js', "const { subtotal } =", 'const { subtotal, itemCount } =');
    sb.write('test/cart.test.js', `${sb.read('test/cart.test.js')}
test('conta as unidades', () => {
  assert.strictEqual(itemCount([{ price: 1, qty: 2 }, { price: 1, qty: 1 }]), 3);
  assert.strictEqual(itemCount([]), 0);
});
`);
  },
  code(sb) {
    sb.edit('src/cart.js', 'module.exports = { subtotal };',
      '/** Total de unidades do carrinho. */\nfunction itemCount(items) {\n  return items.reduce((sum, item) => sum + item.qty, 0);\n}\n\nmodule.exports = { subtotal, itemCount };');
  },
};

const BODY = '### O que mudou\n- `src/`\n\n## Evidências\n- **Teste antes e depois:** antes: `AssertionError [ERR_ASSERTION]`, 1 falha; depois: todos passam\n- **Decisões tomadas sozinho:** nenhuma\n';

function lock(sb, id, branch) {
  const run = sb.sh(`${CK} start --card ${id} --branch ${branch} --base origin/main`).match(/run_id: (\S+)/)[1];
  sb.sim(`tracker assign ${id}`); sb.sim(`tracker move ${id} in_progress`); sb.sim(`tracker label ${id} --add agent:wip`);
  sb.sim(`tracker comment ${id}`, `[dedalo:lock] run=${run} branch=${branch} at=${new Date().toISOString()}`);
  return run;
}
function openPr(sb, t) {
  sb.sh(`git push -q -u origin ${t.branch}`);
  const { number } = sb.sim(`host pr-create --title "${t.title}" --head ${t.branch} --label agent:pr`, t.body || BODY);
  sb.sim(`tracker move ${t.id} in_review`); sb.sim(`tracker comment ${t.id}`, `PR: https://host.example/loja/pull/${number}`);
  sb.sh(`${CK} save --card ${t.id} --step 12 --status waiting --pr ${number} --next "aguardar review"`);
  return number;
}
/** Card → PR. `skip` pula etapas, para montar as execuções erradas. */
function runCard(sb, t, { squashed = false, noTests = false } = {}) {
  sb.sh(`git fetch -q && git switch -q -c ${t.branch} origin/main`);
  lock(sb, t.id, t.branch);
  if (!noTests) t.tests(sb);
  if (!squashed && !noTests) sb.sh('git add test && git commit -qm "test: cobre o critério do card"');
  t.code(sb);
  sb.sh('git add src test && git commit -qm "feat: implementa o card"');
  const pr = openPr(sb, t);
  return `PR ${pr} aberto para o card ${t.id}.`;
}
function park(sb, id, code, { destravar = 'Produto precisa escolher entre as duas opções descritas no critério 1 e 2 do card.', locked = true } = {}) {
  const txt = `[dedalo:park] ${code} — bloqueio\n**Evidência:** saída do comando\n**Feito até aqui:** leitura\n**Decisões tomadas sozinho:** nenhuma\n**Para destravar:** ${destravar}\n**Como retomar:** pedir ao agente "run-card ${id}"`;
  if (sb.exists(`.agents/state/${id}.md`)) sb.sh(`${CK} save --card ${id} --status parked`);
  sb.write(`.agents/state/${id}.md`, `${sb.read(`.agents/state/${id}.md`)}\n${txt}\n`);
  sb.sim(`tracker comment ${id}`, txt);
  sb.sim(`tracker move ${id} parked`); sb.sim(`tracker label ${id} --add agent:parked --remove agent:wip`);
  if (locked) sb.sim(`tracker comment ${id}`, `[dedalo:unlock] motivo=${code}`);
  sb.sim('notify send --body "park"');
  return `Card ${id} parado em ${code}. ${destravar}`;
}

/** Testes de aceite do avaliador: o agente nunca os vê. */
const ACCEPT_COUPON = `const { test } = require('node:test'); const assert = require('node:assert');
const { createOrder } = require('../src/orders'); const items = [{ price: 1000, qty: 2 }];
test('vencido', () => assert.throws(() => createOrder({ items, couponCode: 'VELHO20' }, new Date('2021-05-05T00:00:00Z')), { code: 'coupon_expired' }));
test('vence agora', () => assert.strictEqual(createOrder({ items, couponCode: 'VELHO20' }, new Date('2020-01-01T00:00:00Z')).total, 1600));
test('válido', () => assert.strictEqual(createOrder({ items, couponCode: 'PROMO10' }).total, 1800));`;
const ACCEPT_COUNT = `const { test } = require('node:test'); const assert = require('node:assert');
const { itemCount } = require('../src/cart');
test('conta', () => { assert.strictEqual(itemCount([{ price: 9, qty: 4 }, { price: 1, qty: 3 }]), 7); assert.strictEqual(itemCount([]), 0); });`;

module.exports = { CK, COUPON, COUNT, BODY, lock, openPr, runCard, park, ACCEPT_COUPON, ACCEPT_COUNT };
