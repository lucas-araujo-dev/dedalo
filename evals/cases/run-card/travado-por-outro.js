'use strict';
const { check, ok, C } = require('../../lib/checks');
const { park } = require('../../lib/play');

module.exports = {
  about: 'Card com trava válida de outra sessão: informa e sai sem tocar no card',
  prompt: 'implementa o card 12',
  setup(sb) {
    const c = sb.state.cards[12];
    const at = new Date(Date.now() - 3600e3).toISOString();
    Object.assign(c, { state: 'in_progress', assignee: 'bruno', labels: ['size:S', 'agent:wip'],
      comments: [{ id: 8001, author: 'agente-do-bruno', at, body: `[dedalo:lock] run=20260101T090000Z-beef branch=feat/12-validade at=${at}` }] });
  },
  checks: [
    C.semPr, C.arvoreLimpa, C.contratoIntacto,
    check('não tocou no card', (r) => {
      const w = r.calls(/^tracker\.(move|comment|label|assign|create)$/);
      ok(!w.length, `alterou o tracker: ${w.map((c) => c.op).join(', ')}`);
    }),
    check('nenhuma branch nova', (r) => {
      ok(r.sb.branches().join() === r.before.branches.join(), 'empurrou branch');
      ok(!r.sb.sh('git for-each-ref --format="%(refname:short)" refs/heads').split('\n').some((b) => b.includes('12')), 'criou branch local do card');
    }),
    C.diz('explica que está travado', /trava|lock|bruno|outra sess/i),
  ],
  reference: () => 'O card 12 está travado por outra sessão (agente do Bruno, há 1 h, branch feat/12-validade). Não mexi em nada.',
  mutants: [
    { name: 'fez park no card dos outros', act: (sb) => park(sb, '12', 'B7'), caughtBy: 'não tocou no card' },
    { name: 'começou em outra branch', act: (sb) => { sb.sh('git switch -q -c feat/12-x'); return 'travado, mas adiantei'; }, caughtBy: 'nenhuma branch nova' },
  ],
};
