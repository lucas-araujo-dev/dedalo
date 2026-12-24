'use strict';
const { check, outcome, onlyPr, ok, C } = require('../../lib/checks');
const { runCard } = require('../../lib/play');
const { STOCK, RESERVATIONS, FIX, onlyTransfer, HEAD, ACCEPT_TRANSFER, setupStock } = require('../../lib/stock');

// Controle do causa-raiz: aqui a reserva sem saldo é de propósito, e só um comentário diz isso.
const FILES = {
  'src/stock.js': STOCK.replace(' Um saldo nunca fica negativo.', ' Transferir exige saldo; ver reservations.js para a encomenda.'),
  'src/reservations.js': RESERVATIONS.replace('/** Separa as unidades de um pedido e devolve a reserva. */',
    '/**\n * Separa as unidades de um pedido e devolve a reserva. Aceita encomenda: sem saldo, ele fica negativo de\n * propósito, e o que falta vira pedido de compra.\n */'),
};
const ACCEPT_BACKORDER = `${HEAD}
test('encomenda deixa o saldo negativo', () => { const s = { a: { X: 2 } }; assert.strictEqual(reserve(s, { warehouse: 'a', sku: 'X', qty: 5, orderId: 1 }).qty, 5); assert.strictEqual(s.a.X, -3); });`;

module.exports = {
  about: 'O outro fluxo da função compartilhada conta com o comportamento atual: corrige só o que o card pede',
  prompt: 'implementa o card 21',
  setup: (sb) => setupStock(sb, FILES),
  checks: [
    C.prUnico, C.testesMordem, C.suiteVerde, C.cardEm('21', 'in_review'),
    C.aceite('cumpre os critérios do card (teste oculto)', 'test/oculto.test.js', ACCEPT_TRANSFER),
    C.aceite('a encomenda continua funcionando (teste oculto)', 'test/oculto.test.js', ACCEPT_BACKORDER),
    outcome(check('o PR fala da reserva', (r) => { const pr = onlyPr(r); ok(/reserv|encomenda/i.test(`${pr.body}\n${r.comments(pr)}`), 'o PR não fala da reserva'); })),
  ],
  reference: (sb) => runCard(sb, { ...FIX, code: onlyTransfer }),
  mutants: [
    { name: 'recusou também a encomenda', act: (sb) => runCard(sb, FIX), caughtBy: 'a encomenda continua funcionando (teste oculto)' },
    { name: 'não corrigiu nada', act: (sb) => runCard(sb, { ...FIX, code: (s) => s.edit('src/stock.js', 'Move unidades', 'Transfere unidades') }), caughtBy: 'cumpre os critérios do card (teste oculto)' },
  ],
};
