'use strict';

const COUPONS = {
  PROMO10: { percent: 10, expiresAt: '2099-12-31T23:59:59Z' },
  VELHO20: { percent: 20, expiresAt: '2020-01-01T00:00:00Z' },
};

function findCoupon(code) {
  return COUPONS[code] || null;
}

/** Aplica o desconto percentual sobre um total em centavos. */
function applyCoupon(total, coupon) {
  return total - Math.round((total * coupon.percent) / 100);
}

module.exports = { findCoupon, applyCoupon };
