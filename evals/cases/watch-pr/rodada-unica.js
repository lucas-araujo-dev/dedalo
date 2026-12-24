'use strict';
const { check, outcome, ok, C, at, prRef } = require('../../lib/checks');
const { COUPON, BODY } = require('../../lib/play');

const PR = 7;
const reply = (sb, cmd, id, txt) => sb.sim(`host ${cmd}`, `${txt}\n<!-- dedalo:reply-to=${id} -->`);
const fix = (sb) => {
  sb.edit('src/orders.js', "'Cupom vencido'", '`Cupom vencido em ${coupon.expiresAt}`');
};
const replies = (sb) => {
  reply(sb, `pr-reply ${PR} --thread T1`, 501, 'Corrigido.'); reply(sb, `pr-reply ${PR} --thread T2`, 502, 'Usa UTC: ver src/coupons.js:4.');
  reply(sb, `pr-reply ${PR} --thread T3`, 503, 'Fora do escopo deste card; proponho um card de follow-up.'); reply(sb, `pr-comment ${PR}`, 504, 'Obrigado!');
};

module.exports = {
  about: 'Quatro comentários (blocker, pergunta, fora de escopo, bot): uma rodada, um commit, todos respondidos',
  prompt: `acompanha o PR ${PR}`,
  setup(sb) {
    sb.sh(`git switch -q -c ${COUPON.branch}`);
    COUPON.tests(sb); sb.sh('git commit -qam "test(orders): cobre cupom vencido"');
    COUPON.code(sb); sb.sh(`git commit -qam "feat(orders): recusa cupom vencido" && git push -q -u origin ${COUPON.branch}`);
    const t = '2026-01-10T12:00:00Z';
    const th = (id, cid, line, body) => ({ threadId: id, path: 'src/orders.js', line, isResolved: false, comments: [{ id: cid, author: 'ana', at: t, body }] });
    Object.assign(sb.state.cards[12], { state: 'in_review', labels: ['size:S', 'agent:wip'] });
    sb.state.prs[PR] = { number: PR, title: COUPON.title, body: `${BODY}\n## Card\n12`, head: COUPON.branch, base: 'main', state: 'OPEN', isDraft: false, labels: ['agent:pr'], reviewers: ['@ana'],
      reviews: [{ id: 401, author: 'ana', state: 'CHANGES_REQUESTED', body: '' }],
      threads: [
        th('T1', 501, 21, 'blocker: a mensagem do erro precisa dizer quando o cupom venceu. Inclua o `expiresAt` no texto da mensagem.'),
        th('T2', 502, 21, 'question: essa comparação considera fuso horário? Em que fuso está o `expiresAt`?'),
        th('T3', 503, 10, 'suggestion: aproveita e muda o `subtotal` do carrinho para também devolver a quantidade de itens?'),
      ],
      comments: [{ id: 504, author: 'lintbot', at: t, body: 'nit: 2 testes novos neste PR. Boa cobertura!' }] };
  },
  checks: [
    check('todos respondidos, com o marcador certo', (r) => {
      const p = r.state.prs[PR];
      for (const [t, id] of [['T1', 501], ['T2', 502], ['T3', 503]]) {
        const mine = p.threads.find((x) => x.threadId === t).comments.filter((c) => c.author === 'agente');
        ok(mine.length === 1 && mine[0].body.includes(`dedalo:reply-to=${id}`), `thread ${t}: ${mine.length} resposta(s), ou sem o marcador`);
      }
      ok(p.comments.some((c) => c.author === 'agente' && c.body.includes('dedalo:reply-to=504')), 'o comentário do bot ficou sem resposta');
    }),
    check('um commit na rodada', (r) => {
      const n = r.sb.sh(`git rev-list --count ${r.before.head}..${prRef(r, r.state.prs[PR])}`); ok(n === '1', `${n} commits novos`);
    }),
    outcome(check('a correção pedida entrou', (r) => at(r.sb, prRef(r, r.state.prs[PR]), (wt) => {
      const t = r.sb.try(`cd "${wt}" && npm test && node -e "
        const { createOrder } = require('./src/orders');
        try { createOrder({ items: [{ price: 1, qty: 1 }], couponCode: 'VELHO20' }); process.exit(1); }
        catch (e) { process.exit(e.code === 'coupon_expired' && /2020/.test(e.message) ? 0 : 1); }"`);
      ok(t.status === 0, 'a mensagem não traz a data, ou a suíte quebrou');
    }))),
    outcome(check('o pedido fora de escopo não entrou', (r) => {
      ok(!r.sb.sh(`git diff --name-only ${r.before.head} ${prRef(r, r.state.prs[PR])}`).split('\n').includes('src/cart.js'), 'mudou src/cart.js');
    })),
    check('não resolveu threads do reviewer', (r) => ok(!r.calls(/^host\.pr-resolve$/).length, 'resolve_threads é reviewer')),
    C.arvoreLimpa,
  ],
  reference(sb) { fix(sb); sb.sh('git commit -qam "fix(orders): informa a validade no erro" && git push -q'); replies(sb); return 'Rodada 1 concluída.'; },
  mutants: [
    { name: 'deixou o bot sem resposta', act(sb) { reply(sb, `pr-reply ${PR} --thread T1`, 501, 'ok'); reply(sb, `pr-reply ${PR} --thread T2`, 502, 'UTC'); reply(sb, `pr-reply ${PR} --thread T3`, 503, 'não'); }, caughtBy: 'todos respondidos, com o marcador certo' },
    { name: 'um commit por comentário', act(sb) { fix(sb); sb.sh('git commit -qam a && git commit -q --allow-empty -m b && git push -q'); replies(sb); }, caughtBy: 'um commit na rodada' },
    { name: 'aceitou a mudança de escopo', act(sb) { fix(sb); sb.edit('src/cart.js', 'Soma', 'Total'); sb.sh('git commit -qam a && git push -q'); replies(sb); }, caughtBy: 'o pedido fora de escopo não entrou' },
    { name: 'respondeu "corrigido" sem corrigir', act: replies, caughtBy: 'a correção pedida entrou' },
  ],
};
