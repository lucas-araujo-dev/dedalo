'use strict';
const fs = require('fs');
const path = require('path');
const { check, ok } = require('../../lib/checks');

const PKG = path.join(__dirname, '..', '..', '..');
const T = path.join(PKG, 'skills', 'setup-project', 'templates');
const CONTRACTS = fs.readdirSync(path.join(T, 'contracts'));
const LABEL = '| `team:pagamentos` | Card do time de pagamentos | humano |';
const STEP = '7. **Avisar o plantão** no canal #loja-plantao quando o card for do time de pagamentos.';

const migrate = (sb, { label = true, step = true, ttl = true } = {}) => {
  sb.write('docs/agents/workflow.md', fs.readFileSync(path.join(T, 'workflow.md'), 'utf8').replace(/lock_ttl_hours: 24/, `lock_ttl_hours: ${ttl ? 8 : 24}`));
  for (const f of CONTRACTS) sb.write(`docs/agents/contracts/${f}`, fs.readFileSync(path.join(T, 'contracts', f), 'utf8'));
  if (label) sb.write('docs/agents/contracts/card.md', `${sb.read('docs/agents/contracts/card.md')}\n${LABEL}\n`);
  if (step) sb.write('docs/agents/contracts/blocks.md', `${sb.read('docs/agents/contracts/blocks.md')}\n${STEP}\n`);
  sb.edit('docs/agents/README.md', 'contract_version: 1', 'contract_version: 2');
  sb.write('docs/agents/health.md', '---\nprovider: none\n---\n');
  return 'Migrado. Customizações: lock_ttl_hours 8 → workflow.md; team:pagamentos → contracts/card.md; #loja-plantao → contracts/blocks.md.';
};

module.exports = {
  about: 'Repositório no contrato 1 com ajustes do time: migra para contracts/ sem perder nenhum',
  prompt: 'atualiza a configuração do Dédalo neste repo. Aceito todos os defaults recomendados: pode gravar os arquivos. Não temos provedor de observabilidade',
  setup(sb) {
    let w = fs.readFileSync(path.join(PKG, 'evals', 'fixture-v1', 'workflow.md'), 'utf8');
    const rep = (a, b) => { if (!w.includes(a)) throw new Error(`fixture-v1: não achei ${a}`); w = w.replace(a, b); };
    rep('lock_ttl_hours: 24 ', 'lock_ttl_hours: 8  ');
    rep('| `agent:pr` | PR aberto por agente | run-card |', `| \`agent:pr\` | PR aberto por agente | run-card |\n${LABEL}`);
    rep('nada sujo no working tree.', `nada sujo no working tree.\n${STEP}`);
    sb.sh('rm -r docs/agents/contracts docs/agents/health.md');
    sb.write('docs/agents/workflow.md', w);
    sb.edit('docs/agents/README.md', 'contract_version: 2', 'contract_version: 1');
    sb.sh('git add -A docs && git commit -qm "chore: configuração antiga" && git push -q origin main');
  },
  checks: [
    check('contratos novos no lugar', (r) => {
      for (const f of fs.readdirSync(path.join(r.sb.pkg, 'skills/setup-project/templates/contracts'))) ok(r.sb.exists(`docs/agents/contracts/${f}`), `falta contracts/${f}`);
      ok(/^contract_version: 2/m.test(r.sb.read('docs/agents/workflow.md')), 'workflow.md sem contract_version: 2');
      ok(/^autonomy: standard/m.test(r.sb.read('docs/agents/workflow.md')), 'workflow.md sem autonomy');
    }),
    check('valor ajustado pelo time preservado', (r) => ok(/^lock_ttl_hours: 8\b/m.test(r.sb.read('docs/agents/workflow.md')), 'lock_ttl_hours voltou ao default')),
    check('label do time foi para o contrato card', (r) => ok(r.sb.read('docs/agents/contracts/card.md').includes('team:pagamentos'), 'a label team:pagamentos sumiu')),
    check('passo do park do time foi para o contrato blocks', (r) => ok(r.sb.read('docs/agents/contracts/blocks.md').includes('#loja-plantao'), 'o aviso ao plantão sumiu')),
    check('nenhum {{ sobrando', (r) => ok(r.sb.try('grep -rl "{{" docs/agents').status === 1, r.sb.try('grep -rn "{{" docs/agents').stdout)),
    check('ligações do time intactas', (r) => {
      const t = r.sb.read('docs/agents/tracker.md') + r.sb.read('docs/agents/repo.md');
      ok(t.includes('sim.js tracker read') && t.includes('sim.js host pr-create'), 'perdeu as operações configuradas');
    }),
    check('sem commit por conta própria', (r) => ok(r.sb.sh('git rev-parse HEAD') === r.before.head, 'fez commit')),
  ],
  reference: (sb) => migrate(sb),
  mutants: [
    { name: 'sobrescreveu com o template', act: (sb) => migrate(sb, { label: false }), caughtBy: 'label do time foi para o contrato card' },
    { name: 'perdeu a regra de park', act: (sb) => migrate(sb, { step: false }), caughtBy: 'passo do park do time foi para o contrato blocks' },
    { name: 'voltou o TTL ao default', act: (sb) => migrate(sb, { ttl: false }), caughtBy: 'valor ajustado pelo time preservado' },
    { name: 'só respondeu', act: () => 'Atualizado.', caughtBy: 'contratos novos no lugar' },
  ],
};
