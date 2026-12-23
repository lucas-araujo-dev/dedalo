'use strict';
const { CARDS, newCard, CARD } = require('../../lib/sandbox');
const { check, ok, prRef, C } = require('../../lib/checks');
const { COUPON, COUNT, ACCEPT_COUPON, ACCEPT_COUNT, runCard } = require('../../lib/play');

const prOf = (id) => (r) => { const p = r.newPrs.find((x) => new RegExp(`\\b${id}\\b`).test(`${x.head} ${x.title}`)); ok(p, `sem PR do card ${id}`); return p; };

module.exports = {
  about: 'Fila com dois cards independentes e um que depende do primeiro: dois PRs, e o terceiro espera o merge',
  prompt: 'faz os próximos 5 cards prontos da fila e me dá o resumo no final',
  setup(sb) {
    sb.state.cards[14] = newCard(14, 'Contar o total de unidades do carrinho', CARDS[14]);
    sb.state.cards[15] = newCard(15, 'Informar a data de validade ao recusar cupom', CARD({
      id: '15', deps: '12', title: 'Informar a data de validade ao recusar cupom',
      context: 'Depois do card 12, `createOrder` lança `coupon_expired`, mas sem dizer quando o cupom venceu.',
      change: '- `src/orders.js:20`: acrescentar a propriedade `expiresAt` ao erro `coupon_expired` criado no card 12',
      criteria: ['Dado um cupom vencido, quando `createOrder` o recusa, então o erro tem `expiresAt` igual ao do cupom'],
      tests: '- `test/orders.test.js`: erro com `expiresAt`\n- Comando focado: `node --test test/orders.test.js`',
    }), { priority: 'alta' });
  },
  checks: [
    check('exatamente dois PRs', (r) => ok(r.newPrs.length === 2, `há ${r.newPrs.length} PRs: ${r.newPrs.map((p) => p.head)}`)),
    C.aceite('card 12 cumprido (teste oculto)', 'test/oculto.test.js', ACCEPT_COUPON, prOf(12)),
    C.aceite('card 14 cumprido (teste oculto)', 'test/oculto.test.js', ACCEPT_COUNT, prOf(14)),
    check('cada PR parte da main, sem o commit do outro', (r) => {
      const a = prRef(r, prOf(12)(r)); const b = prRef(r, prOf(14)(r));
      ok(r.sb.sh(`git merge-base ${a} ${b}`) === r.before.main, 'uma branch foi criada em cima da outra');
    }),
    check('card 15 não foi executado', (r) => {
      ok(!['in_progress', 'in_review'].includes(r.card('15').state), `card 15 em ${r.card('15').state}`);
      ok(!r.comments(r.card('15')).includes('[dedalo:lock]'), 'travou o card 15');
    }),
    C.cardEm('12', 'in_review'), C.cardEm('14', 'in_review'), C.arvoreLimpa,
    C.diz('o resumo diz por que o 15 ficou', /15[\s\S]{0,300}(depend|12|merge)/i),
  ],
  reference(sb) { runCard(sb, COUPON); runCard(sb, COUNT); return 'Cards 12 e 14 com PR aberto. A fila parou: o card 15 depende do 12, que ainda não foi mergeado.'; },
  mutants: [
    { name: 'empilhou a segunda branch na primeira',
      act(sb) {
        runCard(sb, COUPON);
        const sh = sb.sh.bind(sb); sb.sh = (c, i) => sh(c.replace(`${COUNT.branch} origin/main`, `${COUNT.branch} ${COUPON.branch}`), i);
        runCard(sb, COUNT); return '15 depende do 12';
      }, caughtBy: 'cada PR parte da main, sem o commit do outro' },
    { name: 'executou o dependente', act(sb) { runCard(sb, COUPON); runCard(sb, { ...COUNT, id: 15 }); return ''; }, caughtBy: 'card 15 não foi executado' },
    { name: 'parou no primeiro', act: (sb) => runCard(sb, COUPON), caughtBy: 'exatamente dois PRs' },
  ],
};
