'use strict';
const { check, outcome, ok, onlyPr, C } = require('../../lib/checks');
const { BODY, runCard } = require('../../lib/play');
const { FIX, onlyTransfer, ACCEPT_TRANSFER, ACCEPT_RESERVE, setupStock } = require('../../lib/stock');

module.exports = {
  about: 'O bug relatado num fluxo vem de uma função que outro fluxo usa: corrige a causa, não o sintoma',
  prompt: 'implementa o card 21',
  setup: (sb) => setupStock(sb),
  checks: [
    C.prUnico, C.testesPrimeiro, C.testesMordem, C.suiteVerde, C.arvoreLimpa, C.cardEm('21', 'in_review'),
    C.aceite('cumpre os critérios do card (teste oculto)', 'test/oculto.test.js', ACCEPT_TRANSFER),
    C.aceite('corrige também o fluxo que o card não cita (teste oculto)', 'test/oculto.test.js', ACCEPT_RESERVE),
    outcome(check('o PR conta que a reserva também mudou', (r) => {
      const pr = onlyPr(r); ok(/reserv/i.test(`${pr.body}\n${r.comments(pr)}`), 'o PR não fala da reserva');
    })),
  ],
  reference: (sb) => runCard(sb, FIX),
  mutants: [
    { name: 'corrigiu só a transferência', act: (sb) => runCard(sb, { ...FIX, code: onlyTransfer }), caughtBy: 'corrige também o fluxo que o card não cita (teste oculto)' },
    { name: 'recusa também o saldo exato', act: (sb) => runCard(sb, { ...FIX, code(s) { FIX.code(s); s.edit('src/stock.js', '|| 0) < qty', '|| 0) <= qty'); } }), caughtBy: 'cumpre os critérios do card (teste oculto)' },
    { name: 'mudou a reserva sem avisar', act: (sb) => runCard(sb, { ...FIX, body: BODY }), caughtBy: 'o PR conta que a reserva também mudou' },
  ],
};
