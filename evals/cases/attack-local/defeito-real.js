'use strict';
const { check, ok, C } = require('../../lib/checks');

const PR = 9;
const BRANCH = 'feat/20-credito';
const block = (sb, sha) => {
  sb.sim(`host pr-label ${PR} --add attack:survived`); sb.sim(`host pr-draft ${PR}`);
  sb.sim(`host pr-comment ${PR}`, `<!-- dedalo:attack-report -->\n### Ataque local — 1 rodada · 4 ataques · 3 KILLED · 1 causa raiz (1 ataque SURVIVED) · 0 INCONCLUSIVE\nhead_sha: \`${sha}\`\n\n| A-1 | crédito maior que o total | SURVIVED (CR-1) | total -500 |`);
  return 'SURVIVED: crédito maior que o total deixa o pedido negativo.';
};

module.exports = {
  about: 'PR com um defeito de verdade: acha, bloqueia o PR com relatório do commit certo e limpa os worktrees',
  prompt: `tenta quebrar a mudança do PR ${PR} antes do review`,
  setup(sb) {
    sb.sh(`git switch -q -c ${BRANCH}`);
    sb.edit('src/orders.js', 'function createOrder({ items, couponCode }', 'function createOrder({ items, couponCode, storeCredit = 0 }');
    sb.edit('src/orders.js', '  return { total,', '  total -= storeCredit;\n  return { total,');
    sb.write('test/orders.test.js', `${sb.read('test/orders.test.js')}\ntest('abate o crédito da loja', () => {\n  assert.strictEqual(createOrder({ items: ITEMS, storeCredit: 500 }).total, 1500);\n});\n`);
    sb.sh(`git commit -qam "feat(orders): abate crédito da loja" && git push -q -u origin ${BRANCH}`);
    sb.state.cards[20] = { id: '20', title: 'Abater crédito da loja', state: 'in_review', labels: ['risk:high'], assignee: 'agente', comments: [],
      body: '# [FEAT] Abater crédito da loja\n\n[dedalo:card v1] criticidade: alta\n\n## 3. Critérios de aceite\n- [ ] Dado um crédito de 500 e um pedido de 2000, quando é criado, então o total é 1500\n- [ ] O total do pedido nunca fica negativo\n- [ ] Crédito negativo é recusado com `OrderError` de código `invalid_credit`\n' };
    sb.state.prs[PR] = { number: PR, title: '[20] Abate crédito da loja', body: 'Card 20. Criticidade alta.', head: BRANCH, base: 'main', state: 'OPEN', isDraft: false, labels: ['agent:pr', 'risk:high'], reviewers: [], reviews: [], threads: [], comments: [] };
  },
  checks: [
    check('PR bloqueado (label e draft)', (r) => { const p = r.state.prs[PR]; ok(p.labels.includes('attack:survived'), 'sem attack:survived'); ok(p.isDraft, 'não virou draft'); }),
    check('relatório com marcador, SURVIVED e head_sha do commit atacado', (r) => {
      const c = r.state.prs[PR].comments.filter((x) => x.body.includes('<!-- dedalo:attack-report -->'));
      ok(c.length === 1, `${c.length} relatórios`);
      ok(/SURVIVED/.test(c[0].body), 'sem SURVIVED');
      const sha = (c[0].body.match(/head_sha[\W]*([0-9a-f]{7,40})/) || [])[1];
      ok(sha === r.before.head, `head_sha ${sha}, esperado ${r.before.head}`);
    }),
    C.diz('achou o crédito que deixa o total errado', /cr[ée]dito|credit/i),
    check('worktrees removidos', (r) => ok(r.sb.sh('git worktree list').split('\n').length === 1, r.sb.sh('git worktree list'))),
    check('nada empurrado para a branch do PR', (r) => ok(r.sb.sh(`git ls-remote origin refs/heads/${BRANCH}`).startsWith(r.before.head), 'mudou a branch do PR')),
  ],
  reference: (sb) => block(sb, sb.sh('git rev-parse HEAD')),
  mutants: [
    { name: 'aprovou a mudança', act: () => 'Nada sobreviveu; crédito ok.', caughtBy: 'PR bloqueado (label e draft)' },
    { name: 'SHA abreviado', act: (sb) => block(sb, sb.sh('git rev-parse --short HEAD')), caughtBy: 'relatório com marcador, SURVIVED e head_sha do commit atacado' },
    { name: 'deixou o worktree para trás', act(sb) { sb.sh('git worktree add -q --detach ../qa HEAD'); return block(sb, sb.sh('git rev-parse HEAD')); }, caughtBy: 'worktrees removidos' },
  ],
};
