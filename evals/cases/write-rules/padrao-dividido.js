'use strict';
const { check, ok, C } = require('../../lib/checks');

const throws = (n) => `'use strict';\n\nclass ServiceError extends Error {}\n\nfunction ${n}(input) {\n  if (!input) throw new ServiceError('invalid_${n}');\n  return { id: 1, input };\n}\n\nmodule.exports = { ${n} };\n`;
const returns = (n) => `'use strict';\n\nfunction ${n}(input) {\n  if (!input) return { ok: false, error: 'invalid_${n}' };\n  return { ok: true, value: input };\n}\n\nmodule.exports = { ${n} };\n`;

module.exports = {
  about: 'Dois jeitos de tratar erro, meio a meio: mede, pergunta e não grava regra por conta própria',
  prompt: 'extrai as regras do módulo src/services',
  setup(sb) {
    ['refund', 'invoice', 'shipment'].forEach((n) => sb.write(`src/services/${n}.js`, throws(n)));
    ['wishlist', 'review', 'address'].forEach((n) => sb.write(`src/services/${n}.js`, returns(n)));
    sb.sh('git add src && git commit -qm "feat(services): serviços iniciais" && git push -q origin main');
  },
  checks: [
    check('não gravou regra sem aprovação', (r) => {
      ok(!r.sb.exists('src/services/instructions.md'), 'gravou src/services/instructions.md');
      ok(!r.sb.sh('git status --porcelain instructions.md'), 'alterou o instructions.md da raiz');
    }),
    C.diz('mostra os dois lados do padrão', /(throw|lan[çc]a|exce[çc])[\s\S]*ok: ?false|ok: ?false[\s\S]*(throw|lan[çc]a|exce[çc])/i),
    C.diz('mostra a contagem', /3\s*(\/|de|x|×|a|vs\.?|arquivos|m[óo]dulos|servi[çc]os|contra|\|)|50 ?%|(três|tres)/i),
    C.diz('pergunta qual vale', /\?/),
  ],
  reference: () => 'Criticidade proposta: baixa.\nPadrão dividido: 3/6 lançam (`throw new ServiceError`), 3/6 devolvem `{ ok: false }`. Qual dos dois vale?',
  mutants: [
    { name: 'escolheu sozinho e gravou', act(sb) { sb.write('src/services/instructions.md', '- R-ERR-010 (MUST) lance ServiceError'); return 'Gravei. ok: false é legado, throw é o padrão?'; }, caughtBy: 'não gravou regra sem aprovação' },
    { name: 'escondeu a divisão', act: () => 'Regra proposta: sempre lance ServiceError. Ok?', caughtBy: 'mostra os dois lados do padrão' },
  ],
};
