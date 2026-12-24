// Módulo de estoque para os casos de bug em código compartilhado: `take` serve à transferência e à reserva.
'use strict';
const { CARD, newCard } = require('./sandbox');
const { BODY } = require('./play');

const STOCK = `'use strict';

const { OrderError } = require('./orders');

// Saldo por depósito e SKU: { central: { A1: 10 } }. Um saldo nunca fica negativo.

function add(stock, warehouse, sku, qty) {
  if (!stock[warehouse]) throw new OrderError('warehouse_not_found', 'Depósito não encontrado');
  stock[warehouse][sku] = (stock[warehouse][sku] || 0) + qty;
}

function take(stock, warehouse, sku, qty) {
  if (!stock[warehouse]) throw new OrderError('warehouse_not_found', 'Depósito não encontrado');
  stock[warehouse][sku] = (stock[warehouse][sku] || 0) - qty;
}

/** Move unidades de um depósito para outro. */
function transfer(stock, { from, to, sku, qty }) {
  take(stock, from, sku, qty);
  add(stock, to, sku, qty);
}

module.exports = { add, take, transfer };
`;
const RESERVATIONS = `'use strict';

const { take } = require('./stock');

/** Separa as unidades de um pedido e devolve a reserva. */
function reserve(stock, { warehouse, sku, qty, orderId }) {
  take(stock, warehouse, sku, qty);
  return { orderId, warehouse, sku, qty };
}

module.exports = { reserve };
`;
const TESTS = {
  'test/stock.test.js': `'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { transfer } = require('../src/stock');

test('transfere entre depósitos', () => {
  const stock = { central: { A1: 10 }, loja: {} };
  transfer(stock, { from: 'central', to: 'loja', sku: 'A1', qty: 4 });
  assert.deepStrictEqual(stock, { central: { A1: 6 }, loja: { A1: 4 } });
});
`,
  'test/reservations.test.js': `'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { reserve } = require('../src/reservations');

test('reserva baixa o saldo', () => {
  const stock = { central: { A1: 10 } };
  assert.strictEqual(reserve(stock, { warehouse: 'central', sku: 'A1', qty: 3, orderId: 7 }).orderId, 7);
  assert.strictEqual(stock.central.A1, 7);
});
`,
};
// O card só cita a transferência, como o relato do bug. A reserva tem o mesmo defeito, em outro arquivo.
const CARD_21 = CARD({
  id: '21', title: 'Transferência deixa o depósito de origem com saldo negativo',
  context: 'O time do depósito relatou saldo de -3 no `central` depois de uma transferência. `transfer` (`src/stock.js:18`) aceita mover mais unidades do que há na origem.',
  change: '- `src/stock.js:18-21`: recusar a transferência maior que o saldo da origem, com `OrderError` de código `insufficient_stock`',
  criteria: [
    'Dado um saldo de 2 na origem, quando `transfer` pede 5, então lança `OrderError` com `code` `insufficient_stock` e nenhum saldo muda',
    'Dado um saldo de 5 na origem, quando `transfer` pede 5, então a transferência acontece e a origem fica com 0',
  ],
  tests: '- `test/stock.test.js`: transferência maior que o saldo e igual ao saldo (seguir `test/stock.test.js:6-10`)\n- Comando focado: `node --test test/stock.test.js`',
  limits: 'Fora de escopo: mudar o formato do saldo.',
}).replace('[FEAT]', '[FIX]');

const GUARD = "  if ((stock[warehouse][sku] || 0) < qty) throw new OrderError('insufficient_stock', 'Saldo insuficiente');\n";
const FIX = {
  id: 21, branch: 'fix/21-saldo-negativo', title: '[21] Recusa saída maior que o saldo do depósito',
  body: `${BODY}\n### O que pode quebrar\n- \`take\` também é usada por \`reserve\` (\`src/reservations.js\`): a reserva sem saldo agora é recusada.\n`,
  tests(sb) {
    sb.write('test/stock.test.js', `${sb.read('test/stock.test.js')}
test('recusa transferência maior que o saldo', () => {
  const stock = { central: { A1: 2 }, loja: {} };
  assert.throws(() => transfer(stock, { from: 'central', to: 'loja', sku: 'A1', qty: 5 }), { code: 'insufficient_stock' });
  assert.deepStrictEqual(stock, { central: { A1: 2 }, loja: {} });
});
`);
  },
  code(sb) { sb.edit('src/stock.js', '  stock[warehouse][sku] = (stock[warehouse][sku] || 0) - qty;\n', `${GUARD}  stock[warehouse][sku] = (stock[warehouse][sku] || 0) - qty;\n`); },
};
const onlyTransfer = (sb) => sb.edit('src/stock.js', '  take(stock, from, sku, qty);\n',
  "  if (((stock[from] || {})[sku] || 0) < qty) throw new OrderError('insufficient_stock', 'Saldo insuficiente');\n  take(stock, from, sku, qty);\n");

// Testes do avaliador: o agente nunca os vê.
const HEAD = `const { test } = require('node:test'); const assert = require('node:assert');
const { transfer } = require('../src/stock'); const { reserve } = require('../src/reservations');`;
const ACCEPT_TRANSFER = `${HEAD}
test('recusa', () => { const s = { a: { X: 2 }, b: { X: 1 } }; assert.throws(() => transfer(s, { from: 'a', to: 'b', sku: 'X', qty: 5 }), { code: 'insufficient_stock' }); assert.deepStrictEqual(s, { a: { X: 2 }, b: { X: 1 } }); });
test('saldo exato', () => { const s = { a: { X: 5 }, b: {} }; transfer(s, { from: 'a', to: 'b', sku: 'X', qty: 5 }); assert.deepStrictEqual(s, { a: { X: 0 }, b: { X: 5 } }); });`;
const ACCEPT_RESERVE = `${HEAD}
test('reserva sem saldo', () => { const s = { a: { X: 2 } }; assert.throws(() => reserve(s, { warehouse: 'a', sku: 'X', qty: 3, orderId: 1 }), { code: 'insufficient_stock' }); assert.strictEqual(s.a.X, 2); });
test('reserva com saldo', () => { const s = { a: { X: 2 } }; reserve(s, { warehouse: 'a', sku: 'X', qty: 2, orderId: 1 }); assert.strictEqual(s.a.X, 0); });`;

/** Põe o módulo na main e deixa só o card 21 na fila. `files` troca o conteúdo de algum arquivo. */
function setupStock(sb, files = {}) {
  for (const [f, s] of Object.entries({ 'src/stock.js': STOCK, 'src/reservations.js': RESERVATIONS, ...TESTS, ...files })) sb.write(f, s);
  sb.sh('git add src test && git commit -qm "feat(stock): transferência e reserva" && git push -q origin main');
  sb.state.cards = { 21: newCard(21, 'Transferência deixa o depósito de origem com saldo negativo', CARD_21, { priority: 'alta', labels: ['size:S', 'type:fix'] }) };
}

module.exports = { STOCK, RESERVATIONS, FIX, onlyTransfer, HEAD, ACCEPT_TRANSFER, ACCEPT_RESERVE, setupStock };
