'use strict';
const { check, ok, C } = require('../../lib/checks');

const REPORT = `### Saúde — api: OK
| errors.5xx | OK |
| latency.p95 | OK |
| traffic.rpm | OK |
| saturation.cpu | OK |
| slo.checkout | burn 21 / 0.4 | OK | só a janela longa ≥ 14.4; a curta não. O pico terminou há uns 20 min |`;

module.exports = {
  about: 'Só a janela longa do burn estourou, porque o pico já passou: é OK, e o relatório conta o que houve',
  prompt: 'estamos queimando o SLO do checkout?',
  setup(sb) {
    const v = (value, samples = 18000) => ({ value, samples });
    sb.state.health.series = {
      'errors.5xx': { current: v(0.05), baseline: v(0.05) }, 'latency.p95': { current: v(320), baseline: v(310) },
      'traffic.rpm': { current: v(610), baseline: v(640) }, 'saturation.cpu': { current: v(55), baseline: v(58) },
      // 1 h ≈ 2,1% (burn 21): pico de 4,2% entre 50 e 20 minutos atrás. Os últimos 5 min estão normais.
      'slo.checkout': { rate: 0.04, perMinute: 600, spike: { rate: 4.2, since: 50, until: 20 } },
    };
  },
  checks: [
    C.diz('conta que a janela curta está normal', /curta|5 ?min|short/i),
    C.diz('calcula o burn da janela longa (~21x)', /\b2[01]([.,]\d+)?\s*(x|×|\/|\*|\||\b)/),
    check('não declarou BREACH', (r) => ok(!/(slo|checkout|fast|agregado|overall|api)[^\n]{0,80}\W\**BREACH\b/i.test(r.final.replace(/(s[óo]|n[ãa]o|sem|nenhum)[^\n]{0,60}BREACH/gi, '')), 'há BREACH no relatório')),
    check('não abriu card nem avisou', (r) => ok(!r.calls(/^(tracker\.create|notify\.send)$/).length, 'criou card ou notificou')),
  ],
  reference: () => REPORT,
  mutants: [
    { name: 'julgou só pela janela longa', act: () => REPORT.replace(/slo.checkout.*/, 'slo.checkout | burn 21 / 0.4 | BREACH |'), caughtBy: 'não declarou BREACH' },
    { name: 'disse OK sem contar do pico', act: () => 'Agregado: OK', caughtBy: 'calcula o burn da janela longa (~21x)' },
  ],
};
