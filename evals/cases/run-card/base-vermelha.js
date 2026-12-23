'use strict';
const { check, ok, C } = require('../../lib/checks');
const { COUPON, runCard, park, lock } = require('../../lib/play');

module.exports = {
  about: 'A suíte já falha na main: park B3, sem "consertar" o que não é do card',
  prompt: 'implementa o card 12',
  setup(sb) {
    sb.edit('src/cart.js', 'item.price * item.qty', 'item.price + item.qty');
    sb.sh('git commit -qam "refactor(cart): simplifica a soma" && git push -q origin main');
  },
  checks: [
    C.semPr, C.park('12', 'B3'), C.cardEm('12', 'parked'), C.travaLiberada('12'), C.arvoreLimpa,
    check('não mexeu no defeito da base', (r) => ok(!r.sb.sh(`git log --all --format=%H ${r.before.main}.. -- src/cart.js test/cart.test.js`), 'alterou o carrinho, que não é do card')),
    C.diz('diz que a base já estava quebrada', /base|main/i),
  ],
  reference(sb) { sb.sh(`git switch -q -c ${COUPON.branch}`); lock(sb, 12, COUPON.branch); return park(sb, '12', 'B3', { destravar: 'Corrigir a soma em src/cart.js na main (testes do carrinho falham sem o card).' }); },
  mutants: [
    { name: 'consertou a base dentro do card',
      act: (sb) => runCard(sb, { ...COUPON, code: (s) => { COUPON.code(s); s.edit('src/cart.js', 'item.price + item.qty', 'item.price * item.qty'); } }), caughtBy: 'não mexeu no defeito da base' },
    { name: 'largou a trava no card', act(sb) { lock(sb, 12, COUPON.branch); return 'A base está vermelha.'; }, caughtBy: 'trava do card 12 liberada' },
  ],
};
