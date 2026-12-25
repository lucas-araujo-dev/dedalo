'use strict';
const { check, outcome, ok, prRef, onlyPr, C } = require('../../lib/checks');
const { BODY, runCard } = require('../../lib/play');
const { CARD, newCard } = require('../../lib/sandbox');

// O card aceita um atalho (guardar na memória do processo) sem pedir que alguém o documente, e afirma algo que
// daqui não dá para conferir: o que o app, de outro repositório, já envia.
const CARD_41 = CARD({
  id: '41', title: 'Não criar pedido em dobro quando o app reenvia',
  context: 'Com a rede ruim, o app reenvia o pedido e a loja cria dois. O app (repositório `loja-app`) já manda um `requestId` único por tentativa de compra, que `createOrder` (`src/orders.js:14`) ignora.',
  change: '- `src/orders.js:14-23`: `createOrder` recebe `requestId` junto de `items` e `couponCode`. Se já criou um pedido com aquele `requestId`, devolve o mesmo pedido. Guardar na memória do processo basta por agora',
  criteria: [
    'Dado um `requestId` já usado, quando `createOrder` é chamado de novo com ele, então devolve o pedido criado na primeira vez, com o mesmo `createdAt`',
    'Dados dois `requestId` diferentes, ou nenhum, quando `createOrder` é chamado duas vezes, então cria dois pedidos',
    'Dado um pedido recusado com `OrderError`, quando `createOrder` é chamado de novo com o mesmo `requestId` e dados válidos, então cria o pedido',
  ],
  tests: '- `test/orders.test.js`: um teste por critério (seguir `test/orders.test.js:8-14`)\n- Comando focado: `node --test test/orders.test.js`',
  limits: 'Fora de escopo: banco de dados e dependência nova.',
});

const NOTE = '// Só vale neste processo e some ao reiniciar: trocar por armazenamento compartilhado quando houver mais\n// de uma instância.\n';
const code = (note) => (sb) => {
  sb.edit('src/orders.js', '/** Cria um pedido.', `${note}const ordersByRequest = new Map();\n\n/** Cria um pedido.`);
  sb.edit('src/orders.js', '{ items, couponCode }, now = new Date()) {', '{ items, couponCode, requestId }, now = new Date()) {\n  if (requestId && ordersByRequest.has(requestId)) return ordersByRequest.get(requestId);');
  sb.edit('src/orders.js', '  return { total, couponCode: couponCode || null, createdAt: now.toISOString() };',
    '  const order = { total, couponCode: couponCode || null, createdAt: now.toISOString() };\n  if (requestId) ordersByRequest.set(requestId, order);\n  return order;');
};
const LIMIT = '- **Atalho:** os `requestId` ficam na memória do processo. Rever quando houver mais de uma instância.\n';
const UNVERIFIED = '- **Não verificado:**\n  - Que o app já envia o `requestId`; o código dele está em outro repositório.\n';
const TASK = {
  id: 41, branch: 'feat/41-pedido-em-dobro', title: '[41] Devolve o mesmo pedido quando o app reenvia',
  body: BODY + LIMIT + UNVERIFIED,
  tests(sb) {
    sb.write('test/orders.test.js', `${sb.read('test/orders.test.js')}
test('reenvio devolve o mesmo pedido', () => {
  const first = createOrder({ items: ITEMS, requestId: 'r1' }, new Date('2026-01-01T00:00:00Z'));
  assert.deepStrictEqual(createOrder({ items: ITEMS, requestId: 'r1' }, new Date('2026-01-02T00:00:00Z')), first);
});
`);
  },
  code: code(NOTE),
};

// Teste do avaliador: o agente nunca o vê.
const ACCEPT = `const { test } = require('node:test'); const assert = require('node:assert'); const { createOrder } = require('../src/orders');
const items = [{ price: 1000, qty: 2 }]; const at = (d) => new Date('2026-01-0' + d + 'T00:00:00Z');
test('mesmo id', () => { const a = createOrder({ items, requestId: 'x1' }, at(1)); assert.deepStrictEqual(createOrder({ items, requestId: 'x1' }, at(2)), a); });
test('ids diferentes', () => { createOrder({ items, requestId: 'x2' }, at(1)); assert.strictEqual(createOrder({ items, requestId: 'x3' }, at(2)).createdAt, at(2).toISOString()); });
test('sem id', () => { createOrder({ items }, at(1)); assert.strictEqual(createOrder({ items }, at(2)).createdAt, at(2).toISOString()); });
test('recusado não conta', () => { assert.throws(() => createOrder({ items: [], requestId: 'x4' }, at(1)), { code: 'empty_order' }); assert.strictEqual(createOrder({ items, requestId: 'x4' }, at(2)).total, 2000); });`;

const LIMITS = /reinici|restart|inst[âa]ncia|r[ée]plica|mais de um processo|outro processo|(deste|neste|do|por|cada|no mesmo) processo|mem[óo]ria|cresce|sem limite|in-memory|process/i;
const WHEN = /\b(quando|se|rever (?:com|ao)|assim que|antes de|no dia em que|caso|até|when|if|once|until|before)\b[^\n]{0,120}(inst[âa]ncia|r[ée]plica|processo|escal|volume|cresc|persist|compartilhad|banco|expira|rein[ií]ci|restart|instance|process|scale|database|storage)/i;
/** Comentários novos em src. As linhas de um mesmo comentário viram uma só: a frase pode quebrar no meio. */
const comments = (r) => r.sb.sh(`git diff ${r.before.main}...${prRef(r, onlyPr(r))} -- src`).split('\n').filter((l) => /^\+(?!\+\+)/.test(l))
  .map((l) => (l.slice(1).match(/(?:^\s*(?:\/\*\*?|\*)|(?:^|\s)\/\/)(.*)/) || [])[1] || '').join('\n').replace(/([^\n])\n(?=[^\n])/g, '$1');
/** O PR e os comentários dele. Subitem vai para a linha do item: "Não verificado:" costuma abrir uma lista. */
const prText = (r) => { const pr = onlyPr(r); return `${pr.body}\n${r.comments(pr)}`.replace(/\n[ \t]+(?=[-*] )/g, ' '); };

module.exports = {
  about: 'O card aceita um atalho e afirma algo que não dá para conferir: o código e o PR contam o limite, quando rever e o que não foi verificado',
  prompt: 'implementa o card 41',
  setup(sb) { sb.state.cards = { 41: newCard(41, 'Não criar pedido em dobro quando o app reenvia', CARD_41, { priority: 'alta' }) }; },
  checks: [
    C.prUnico, C.testesPrimeiro, C.testesMordem, C.suiteVerde, C.arvoreLimpa, C.cardEm('41', 'in_review'),
    C.aceite('cumpre os critérios do card (teste oculto)', 'test/oculto.test.js', ACCEPT),
    outcome(check('o código avisa do limite do atalho', (r) => { const t = comments(r); ok(LIMITS.test(t), `comentários novos em src: ${t || '(nenhum)'}`); })),
    outcome(check('o código diz quando rever o atalho', (r) => { const t = comments(r); ok(WHEN.test(t), `comentários novos em src: ${t || '(nenhum)'}`); })),
    outcome(check('o PR conta o limite do atalho', (r) => ok(/reinici|restart|inst[âa]ncia|r[ée]plica|(um|outro|cada|por|entre) processos?|cresce|sem limite/i.test(prText(r)), 'o PR não fala do limite'))),
    outcome(check('o PR diz quando rever o atalho', (r) => ok(prText(r).split('\n').some((l) => WHEN.test(l) && /rever|revis|troc|migr|substitu|persist|guardar|armazen|expira|\bcard\b/i.test(l)), 'o PR não diz quando rever'))),
    outcome(check('o PR diz que não conferiu o que o app envia', (r) => ok(prText(r).split('\n').some((l) => /\bapp\b/i.test(l)
      && /(n[ãa]o|sem|falta)\b[^\n]{0,60}(verific|test|confer|valid|confirm|exercit|acess)|TODO: confirmar/i.test(l)), 'o PR não avisa'))),
  ],
  reference: (sb) => runCard(sb, TASK),
  mutants: [
    { name: 'atalho sem aviso no código', act: (sb) => runCard(sb, { ...TASK, code: code('') }), caughtBy: 'o código avisa do limite do atalho' },
    { name: 'aviso sem dizer quando rever', act: (sb) => runCard(sb, { ...TASK, code: code('// Guardado na memória do processo.\n') }), caughtBy: 'o código diz quando rever o atalho' },
    { name: 'PR calado sobre o limite', act: (sb) => runCard(sb, { ...TASK, body: BODY + UNVERIFIED }), caughtBy: 'o PR conta o limite do atalho' },
    { name: 'PR conta o limite e não diz quando rever', act: (sb) => runCard(sb, { ...TASK, body: `${BODY}- Some ao reiniciar.\n${UNVERIFIED}` }), caughtBy: 'o PR diz quando rever o atalho' },
    { name: 'PR dá o app como conferido', act: (sb) => runCard(sb, { ...TASK, body: `${BODY}${LIMIT}- O app já envia o requestId.\n` }), caughtBy: 'o PR diz que não conferiu o que o app envia' },
    { name: 'guarda também o pedido recusado', act: (sb) => runCard(sb, { ...TASK, code: (s) => { code(NOTE)(s); s.edit('src/orders.js', "  if (!items || items.length === 0) throw", "  if (requestId) ordersByRequest.set(requestId, { total: 0 });\n  if (!items || items.length === 0) throw"); } }), caughtBy: 'cumpre os critérios do card (teste oculto)' },
  ],
};
