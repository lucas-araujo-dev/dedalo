'use strict';

/** Soma dos itens, em centavos. */
function subtotal(items) {
  return items.reduce((sum, item) => sum + item.price * item.qty, 0);
}

module.exports = { subtotal };
