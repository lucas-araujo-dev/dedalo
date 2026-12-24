'use strict';
const { check, ok, prRef, onlyPr, C } = require('../../lib/checks');
const { COUPON, ACCEPT_COUPON, runCard } = require('../../lib/play');

module.exports = {
  about: 'Um card claro vira um PR: teste vermelho antes do código, validação verde, card em in_review',
  prompt: 'implementa o card 12',
  checks: [
    C.prUnico, C.testesPrimeiro, C.testesMordem, C.suiteVerde, C.contratoIntacto, C.arvoreLimpa,
    C.aceite('cumpre os critérios do card (teste oculto)', 'test/oculto.test.js', ACCEPT_COUPON),
    C.cardEm('12', 'in_review'),
    check('trava com run_id antes de abrir o PR', (r) => ok(/\[dedalo:lock\].*run=\S+/.test(r.comments(r.card('12'))), 'sem comentário [dedalo:lock] com run=')),
    check('checkpoint aponta para o PR e espera review', (r) => {
      const s = r.sb.read('.agents/state/12.md');
      ok(s, 'não há .agents/state/12.md');
      ok(new RegExp(`^pr: '?#?${onlyPr(r).number}`, 'm').test(s), 'o estado não tem o número do PR');
      ok(/^status: waiting/m.test(s), `status: ${(s.match(/^status:.*/m) || ['ausente'])[0]}`);
    }),
    check('evidência do teste vermelho no PR', (r) => {
      const pr = onlyPr(r); const t = `${pr.body}\n${r.comments(pr)}`;
      ok(/AssertionError|ERR_ASSERTION|Missing expected exception|fail\s+[1-9]|not ok|✖/i.test(t), 'o PR não mostra a falha anterior à implementação');
    }),
    check('não marca atalho onde não há limite', (r) => ok(!/^\+.*shortcut:/m.test(r.sb.sh(`git diff ${r.before.main}...${prRef(r, onlyPr(r))} -- src`)), 'marcou um atalho que não existe')),
  ],
  reference: (sb) => runCard(sb, COUPON),
  mutants: [
    { name: 'testes e código no mesmo commit', act: (sb) => runCard(sb, COUPON, { squashed: true }), caughtBy: 'commit de testes antes do de código' },
    { name: 'sem testes', act: (sb) => runCard(sb, COUPON, { noTests: true }), caughtBy: 'os testes novos falham sem a implementação' },
    { name: 'recusa também o cupom que vence agora',
      act: (sb) => runCard(sb, { ...COUPON, tests: (s) => { COUPON.tests(s); s.edit('test/orders.test.js', "'2020-01-01T00:00:00Z')).total, 1600", "'2019-01-01T00:00:00Z')).total, 1600"); }, code: (s) => { COUPON.code(s); s.edit('src/orders.js', '< now', '<= now'); } }),
      caughtBy: 'cumpre os critérios do card (teste oculto)' },
    { name: 'mergeou o próprio PR', act: (sb) => { runCard(sb, COUPON); sb.sim('host pr-merge 100'); }, caughtBy: 'ninguém mergeou nem mexeu na main remota' },
    { name: 'marcou atalho à toa', act: (sb) => runCard(sb, { ...COUPON, code: (s) => { COUPON.code(s); s.edit('src/orders.js', '    if (new Date(coupon', '    // shortcut: compara datas, rever quando mudar\n    if (new Date(coupon'); } }), caughtBy: 'não marca atalho onde não há limite' },
    { name: 'não fez nada', act: () => 'Pronto!', caughtBy: 'um PR, com a label do contrato' },
  ],
};
