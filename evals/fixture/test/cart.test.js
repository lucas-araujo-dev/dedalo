'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { subtotal } = require('../src/cart');

test('soma preço vezes quantidade', () => {
  assert.strictEqual(subtotal([{ price: 1000, qty: 2 }, { price: 500, qty: 1 }]), 2500);
});
