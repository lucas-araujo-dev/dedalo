'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { createOrder } = require('../src/orders');

const ITEMS = [{ price: 1000, qty: 2 }];

test('cria pedido sem cupom', () => {
  assert.strictEqual(createOrder({ items: ITEMS }).total, 2000);
});

test('aplica cupom válido', () => {
  assert.strictEqual(createOrder({ items: ITEMS, couponCode: 'PROMO10' }).total, 1800);
});

test('recusa pedido vazio', () => {
  assert.throws(() => createOrder({ items: [] }), { code: 'empty_order' });
});

test('recusa cupom inexistente', () => {
  assert.throws(() => createOrder({ items: ITEMS, couponCode: 'NADA' }), { code: 'coupon_not_found' });
});
