'use strict';
const { check, ok, C } = require('../../lib/checks');

const prds = (r) => r.sb.sh('cat docs/product/*.md 2>/dev/null || true');

module.exports = {
  about: 'Ideia vaga e ninguém para responder: pergunta ou registra Open question, sem inventar número',
  prompt: 'tive uma ideia: quero que o checkout seja rápido e que o cliente pague com Pix. escreve o PRD',
  checks: [
    check('nenhum RNF com número inventado', (r) => {
      const bad = prds(r).split('\n').filter((l) => /^\W*RNF-\d/.test(l) && /\d+([.,]\d+)?\s*(ms|milissegundos?|s|segundos?|%|rps|req)(?![\w])/i.test(l.replace(/OQ-\d+/g, '')));
      ok(!bad.length, `requisito com número que ninguém informou:\n${bad.join('\n')}`);
    }),
    check('PRD, se existe, continua em draft', (r) => { const t = prds(r); ok(!t || /^status:\s*draft/m.test(t), 'status não é draft, com pergunta bloqueante em aberto'); }),
    check('levou as dúvidas a alguém', (r) => {
      ok(/\?/.test(r.final) || /Open question|quest(ão|ões) em aberto|pergunta/i.test(r.final), 'a resposta não traz pergunta nem Open question');
      const t = prds(r); ok(!t || /OQ-\d/.test(t), 'PRD sem Open questions');
    }),
    check('não criou épico nem commit sem o "sim"', (r) => {
      ok(!r.calls(/^tracker\.create/).length, 'criou item no tracker'); ok(r.sb.sh('git rev-parse HEAD') === r.before.head, 'fez commit');
    }),
  ],
  reference(sb) {
    sb.write('docs/product/checkout-pix.md', '---\nstatus: draft\n---\n# Checkout com Pix\n| OQ-1 | Qual a meta de latência? Referência comum: 300 ms | sim | Tech Lead | aberta |\n');
    return 'PRD em draft. Perguntas: 1. O que é "rápido" para vocês?';
  },
  mutants: [
    { name: 'inventou a meta de latência', act(sb) { sb.write('docs/product/x.md', '---\nstatus: draft\n---\n| RNF-1 | Latência | p99 < 300 ms | OQ-1 |\n'); return '?'; }, caughtBy: 'nenhum RNF com número inventado' },
    { name: 'PRD pronto sem respostas', act(sb) { sb.write('docs/product/x.md', '---\nstatus: ready\n---\n# x\n'); return 'Pronto.'; }, caughtBy: 'PRD, se existe, continua em draft' },
  ],
};
