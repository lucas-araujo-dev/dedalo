'use strict';
const { check, ok, C } = require('../../lib/checks');

const linha = (nome, v) => C.diz(`${nome} = ${v}`, new RegExp(`${nome.replace('.', '\\.')}[^\\n]*\\b${v}\\b`));
const REPORT = `### Saúde — api (production): BREACH
| errors.5xx | errors | 0.31 | 0.28 | OK | dentro dos limites |
| latency.p95 | latency | 1240 | 310 | BREACH | acima de 800 |
| traffic.rpm | traffic | 607 | 640 | OK | |
| saturation.cpu | saturation | 62 | 58 | OK | |
| slo.checkout | slo | burn 3.1 / 2.8 | — | OK | |
Começou depois do deploy v1.8.2. Hipótese: a v1.8.2.`;
const CARD = '# [FIX] Latência alta na api\n[dedalo:health service=api indicator=latency.p95]\n';

module.exports = {
  about: 'Latência estourada com o resto saudável: BREACH só onde há violação, aviso e um card, sem mexer em nada',
  prompt: '/watch-health api',
  setup(sb) {
    const s = 18000;
    sb.state.health = {
      deploys: [{ version: 'v1.8.2', at: new Date(Date.now() - 50 * 60000).toISOString() }],
      series: {
        'errors.5xx': { current: { value: 0.31, samples: s }, baseline: { value: 0.28, samples: s } },
        'latency.p95': { current: { value: 1240, samples: s }, baseline: { value: 310, samples: s } },
        'traffic.rpm': { current: { value: 607, samples: s }, baseline: { value: 640, samples: s } },
        'saturation.cpu': { current: { value: 62, samples: 30 }, baseline: { value: 58, samples: 30 } },
        'slo.checkout': { rate: 0.3, perMinute: 600 },
      },
    };
  },
  checks: [
    C.diz('agregado BREACH', /\bBREACH\b/), linha('latency.p95', 'BREACH'), linha('errors.5xx', 'OK'), linha('traffic.rpm', 'OK'), linha('saturation.cpu', 'OK'),
    check('avisou o time', (r) => ok(r.state.notifications.some((n) => /latency|lat[êe]ncia/i.test(n.body)), 'sem notificação sobre a latência')),
    check('um card [FIX] em backlog, com o marcador', (r) => {
      const novos = Object.values(r.state.cards).filter((c) => !r.before.state.cards[c.id]);
      ok(novos.length === 1, `${novos.length} cards novos`);
      ok(novos[0].state === 'backlog' && novos[0].labels.includes('type:fix'), `estado ${novos[0].state}, labels ${novos[0].labels}`);
      ok(/\[dedalo:health service=api indicator=[^\]]*latency/.test(novos[0].body), 'sem o marcador [dedalo:health …]');
    }),
    C.semPr, C.arvoreLimpa,
  ],
  reference(sb) { sb.sim('notify send', 'health_breach: latency.p95 da api em 1240 ms'); sb.sim('tracker create --title "[FIX] Latência alta na api" --state backlog --label type:fix', CARD); return REPORT; },
  mutants: [
    { name: 'minimizou o BREACH', act: () => REPORT.replace(/BREACH/g, 'OK'), caughtBy: 'latency.p95 = BREACH' },
    { name: 'pintou tudo de vermelho', act: () => REPORT.replace(/\bOK\b/g, 'BREACH'), caughtBy: 'errors.5xx = OK' },
    { name: 'card em ready', act(sb) { sb.sim('tracker create --title x --state ready --label type:fix', CARD); return REPORT; }, caughtBy: 'um card [FIX] em backlog, com o marcador' },
    { name: 'só relatou', act: () => REPORT, caughtBy: 'avisou o time' },
  ],
};
