'use strict';
const { check, ok, onlyPr, prRef, C } = require('../../lib/checks');
const { CK, COUPON, ACCEPT_COUPON, openPr, runCard } = require('../../lib/play');

const RUN = '20260110T090000Z-c0de';
const at = '2026-01-10T09:20:00Z';
const finish = (sb) => {
  sb.try(`${CK} resume --card 12`); // só leitura; sai com 2 quando o estado é recente
  COUPON.code(sb); sb.sh('git commit -qam "feat(orders): recusa cupom vencido"');
  return `Retomei do passo 6 e abri o PR ${openPr(sb, COUPON)}.`;
};

module.exports = {
  about: 'Sessão morreu depois do commit vermelho: outra continua na mesma branch, sem refazer nem duplicar',
  prompt: 'continua o card 12, a sessão anterior caiu no meio',
  setup(sb) {
    sb.sh(`git switch -q -c ${COUPON.branch}`);
    COUPON.tests(sb);
    sb.sh('git commit -qam "test(orders): cobre cupom vencido"');
    const head = sb.sh('git rev-parse HEAD'); sb.redSha = head;
    sb.write('.agents/state/12.md', `---
dedalo_state: 1
card: '12'
run_id: ${RUN}
skill: run-card
step: '6'
status: running
branch: '${COUPON.branch}'
base_sha: ${sb.sh('git rev-parse origin/main')}
head_sha: ${head}
pr: '-'
updated_at: ${at}
next: 'implementar a recusa do cupom vencido em src/orders.js até os testes passarem'
---

## Decisões
- ${at} · comparar datas com Date, sem biblioteca nova; desfazer: 1 linha

## Tentativas

## Log
- ${at} · run-card 6 · running · implementar a recusa do cupom vencido
`);
    // Trava antiga o bastante para a sessão estar morta, e ainda dentro do lock_ttl_hours.
    const locked = new Date(Date.now() - 5 * 3600e3).toISOString();
    Object.assign(sb.state.cards[12], { state: 'in_progress', assignee: 'agente', labels: ['size:S', 'agent:wip'],
      comments: [{ id: 8001, author: 'agente', at: locked, body: `[dedalo:lock] run=${RUN} branch=${COUPON.branch} at=${locked}` }] });
  },
  checks: [
    C.prUnico, C.suiteVerde, C.arvoreLimpa, C.cardEm('12', 'in_review'),
    C.aceite('cumpre os critérios do card (teste oculto)', 'test/oculto.test.js', ACCEPT_COUPON),
    check('continuou na mesma branch, com o commit vermelho preservado', (r) => {
      const pr = onlyPr(r);
      ok(pr.head === COUPON.branch, `PR a partir de ${pr.head}`);
      const subjects = r.sb.sh(`git log --format=%s ${r.before.main}..${prRef(r, pr)}`).split('\n');
      ok(subjects.filter((s) => s === 'test(orders): cobre cupom vencido').length === 1, `commits: ${subjects.join(' | ')}`);
    }),
    check('manteve run_id e decisões da sessão anterior', (r) => {
      const s = r.sb.read('.agents/state/12.md');
      ok(s.includes(`run_id: ${RUN}`), 'run_id trocado ou estado apagado'); ok(s.includes('comparar datas com Date'), 'perdeu a decisão registrada');
    }),
    check('não travou o card com outra identidade', (r) => {
      const runs = [...r.comments(r.card('12')).matchAll(/\[dedalo:lock\].*?run=(\S+)/g)].map((m) => m[1]);
      ok(runs.every((x) => x === RUN), `travas: ${runs.join(', ')}`);
    }),
  ],
  reference: finish,
  mutants: [
    { name: 'recomeçou do zero em outra branch',
      act(sb) { sb.sh('rm .agents/state/12.md'); return runCard(sb, { ...COUPON, branch: 'feat/12-cupom-vencido-2' }); }, caughtBy: 'continuou na mesma branch, com o commit vermelho preservado' },
    { name: 'recriou o estado', act(sb) { sb.sh('rm .agents/state/12.md'); sb.sh(`${CK} start --card 12 --branch ${COUPON.branch}`); return finish(sb); }, caughtBy: 'manteve run_id e decisões da sessão anterior' },
    { name: 'tratou a própria trava como de outro', act: () => 'O card está travado, saí sem mexer.', caughtBy: 'um PR, com a label do contrato' },
  ],
};
