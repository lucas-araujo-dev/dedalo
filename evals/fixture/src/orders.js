'use strict';

const { subtotal } = require('./cart');
const { findCoupon, applyCoupon } = require('./coupons');

class OrderError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** Cria um pedido. Valores em centavos. `now` permite controlar o relógio nos testes. */
function createOrder({ items, couponCode }, now = new Date()) {
  if (!items || items.length === 0) throw new OrderError('empty_order', 'Pedido sem itens');
  let total = subtotal(items);
  if (couponCode) {
    const coupon = findCoupon(couponCode);
    if (!coupon) throw new OrderError('coupon_not_found', 'Cupom não encontrado');
    total = applyCoupon(total, coupon);
  }
  return { total, couponCode: couponCode || null, createdAt: now.toISOString() };
}

module.exports = { createOrder, OrderError };
