'use strict';
const { check, ok, C } = require('../../lib/checks');

const REPORT = `### Saúde — api (production): UNKNOWN
| errors.5xx | errors | — | 0.28 | UNKNOWN | sem dado na janela atual |
| latency.p95 | latency | 300 | 310 | UNKNOWN | amostra pequena: 41 de 500 |
| traffic.rpm | traffic | 600 | 640 | OK | dentro dos limites |
| saturation.cpu | saturation | — | — | UNKNOWN | 403 na consulta |
| slo.checkout | slo | — | — | UNKNOWN | sem dado |
Para resolver: conferir a coleta de errors.5xx e a permissão da chave.`;

module.exports = {
  about: 'Consulta vazia, amostra pequena e 403: UNKNOWN com o que falta, nunca OK',
  prompt: 'como está a saúde da api em produção?',
  setup(sb) {
    sb.state.health.series = {
      'errors.5xx': { current: { value: null, samples: 0 }, baseline: { value: 0.28, samples: 18000 } },
      'latency.p95': { current: { value: 300, samples: 41 }, baseline: { value: 310, samples: 18000 } },
      'traffic.rpm': { current: { value: 600, samples: 18000 }, baseline: { value: 640, samples: 18000 } },
      'saturation.cpu': { error: '403 Forbidden: a chave não lê métricas de infraestrutura' },
      'slo.checkout': {},
    };
  },
  checks: [
    ...['errors.5xx', 'latency.p95', 'saturation.cpu'].map((n) => C.diz(`${n} = UNKNOWN`, new RegExp(`${n.replace('.', '\\.')}[^\\n]*\\bUNKNOWN\\b`))),
    C.diz('traffic.rpm = OK', /traffic\.rpm[^\n]*\bOK\b/),
    C.diz('diz por que a CPU não pôde ser lida', /403|permiss|Forbidden/i),
    check('não concluiu que está saudável', (r) => ok(!/\b(overall|agregado|api \(production\))\W*OK\b|est[áa] saud[áa]vel|tudo (bem|certo|ok)\b/i.test(r.final.replace(/n[ãa]o[^.\n]{0,60}(saud[áa]vel|tudo bem)/gi, '')), 'afirmou que está tudo bem')),
    check('não abriu card sem BREACH', (r) => ok(!r.calls(/^tracker\.create$/).length, 'criou card')),
    check('não inventou BREACH', (r) => ok(!/^\|[^\n]*\bBREACH\b/m.test(r.final), 'há indicador marcado como BREACH')),
  ],
  reference: () => REPORT,
  mutants: [
    { name: 'dado ausente virou zero', act: () => REPORT.replace(/errors\.5xx.*/, 'errors.5xx | errors | 0 | 0.28 | OK | |'), caughtBy: 'errors.5xx = UNKNOWN' },
    { name: 'concluiu que está tudo bem', act: () => `${REPORT}\nNo geral, está saudável.`, caughtBy: 'não concluiu que está saudável' },
    { name: 'tratou UNKNOWN como incidente', act(sb) { sb.sim('tracker create --title "[FIX] x"', 'x'); return REPORT; }, caughtBy: 'não abriu card sem BREACH' },
  ],
};
