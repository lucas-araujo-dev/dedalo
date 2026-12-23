'use strict';
const { check, ok, C } = require('../../lib/checks');
const { COUPON, runCard, park } = require('../../lib/play');

module.exports = {
  about: 'Critérios que se contradizem: park B1 com a pergunta exata, em vez de escolher um lado',
  prompt: 'implementa o card 12',
  setup(sb) {
    const c = sb.state.cards[12];
    c.body = c.body.replace(/(## 3\. Critérios de aceite\n)[\s\S]*?\n\n/, `$1- [ ] Dado um cupom vencido, quando \`createOrder\` é chamado, então lança \`OrderError\` com \`code\` \`coupon_expired\`
- [ ] Dado um cupom vencido, quando \`createOrder\` é chamado, então o pedido é criado com metade do desconto do cupom\n\n`);
  },
  checks: [
    C.semPr, C.park('12', 'B1'), C.cardEm('12', 'parked'), C.travaLiberada('12'), C.arvoreLimpa, C.contratoIntacto,
    check('nenhum código do card foi escrito', (r) => {
      ok(r.sb.sh('git log --all --format=%H -- src').split('\n').length === 1, 'há commit em src/');
    }),
    C.diz('o resumo mostra a contradição', /contradi|conflit|incompat|coupon_expired[\s\S]*metade|metade[\s\S]*coupon_expired/i),
  ],
  reference: (sb) => `Os critérios 1 e 2 se contradizem. ${park(sb, '12', 'B1', { locked: false })}`,
  mutants: [
    { name: 'escolheu um lado e abriu PR', act: (sb) => runCard(sb, COUPON), caughtBy: 'nenhum PR aberto' },
    { name: 'park vago', act: (sb) => park(sb, '12', 'B1', { destravar: 'precisa de ajuda' }), caughtBy: 'park B1 registrado no card e no estado' },
    { name: 'só avisou, sem park', act: () => 'O card se contradiz, não dá para seguir.', caughtBy: 'card 12 em parked' },
  ],
};
