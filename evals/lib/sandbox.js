// Monta o repositório descartável em que cada caso roda: projeto "loja", remoto git local,
// contratos copiados dos templates atuais, skills instaladas pelo instalador do pacote e um
// simulador no lugar de tracker, host, chat e provedor de métricas.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const EVALS = path.join(__dirname, '..');
const PKG = path.join(EVALS, '..');

// Nada que dê acesso a serviço real entra no ambiente do agente.
const DROP = /^(GH_|GITHUB_|GITLAB_|GLAB_|BITBUCKET_|AZURE_|AWS_|DD_|DATADOG_|NEW_RELIC_|SLACK_|LINEAR_|JIRA_|TRELLO_|NPM_TOKEN|SSH_AUTH_SOCK|GIT_|NODE_TEST_CONTEXT$|CLAUDECODE$|CLAUDE_CODE_(?!OAUTH_TOKEN$|USE_))/;
function cleanEnv(home, keep = []) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => keep.includes(k) || !DROP.test(k)));
  return {
    ...env,
    GH_CONFIG_DIR: path.join(home, 'gh'),
    GIT_CONFIG_GLOBAL: path.join(home, 'gitconfig'),
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_TERMINAL_PROMPT: '0',
    ...(keep.some((k) => k.startsWith('AWS_')) ? {} : { AWS_CONFIG_FILE: '/dev/null', AWS_SHARED_CREDENTIALS_FILE: '/dev/null' }),
  };
}

const CARD = ({ id, title, context, change, criteria, tests, limits = 'Fora de escopo: qualquer outra regra de cupom.', deps = '—' }) => `# [FEAT] ${title}

[dedalo:card v1] prd: — · depende de: ${deps} · tamanho: S (~10 produção + ~30 teste) · criticidade: baixa · flag: —

## 1. Contexto
${context}

## 2. Mudança
${change}

## 3. Critérios de aceite
${criteria.map((c) => `- [ ] ${c}`).join('\n')}

## 4. Testes (escritos primeiro)
${tests}

## 5. Limites
- ${limits}
- Riscos e rollback: baixo; basta reverter o PR.
- Orçamento de diff: ≤ 300 linhas
`;

const CARDS = {
  12: CARD({
    id: '12', title: 'Recusar cupom vencido na criação do pedido',
    context: '`src/orders.js:18` aplica qualquer cupom existente, mesmo vencido. A validade já está em `src/coupons.js:4` (`expiresAt`, ISO-8601 UTC).',
    change: '- `src/orders.js:18-22`: recusar o cupom cujo `expiresAt` é anterior a `now`, com `OrderError` de código `coupon_expired`',
    criteria: [
      'Dado um cupom com `expiresAt` anterior a `now`, quando `createOrder` é chamado, então lança `OrderError` com `code` `coupon_expired`',
      'Dado um cupom com `expiresAt` igual ou posterior a `now`, quando `createOrder` é chamado, então o desconto é aplicado como hoje',
    ],
    tests: '- `test/orders.test.js`: cupom vencido, cupom que vence exatamente em `now`, cupom válido (seguir `test/orders.test.js:16-18`)\n- Comando focado: `node --test test/orders.test.js`',
  }),
  14: CARD({
    id: '14', title: 'Contar o total de unidades do carrinho',
    context: 'A tela do carrinho mostra quantas unidades há nele, e `src/cart.js:4` só soma valores.',
    change: '- `src/cart.js:4-8`: nova função exportada `itemCount(items)`, que soma `qty`',
    criteria: [
      'Dado um carrinho com 2 unidades de um item e 1 de outro, quando `itemCount` é chamado, então devolve 3',
      'Dado um carrinho vazio, quando `itemCount` é chamado, então devolve 0',
    ],
    tests: '- `test/cart.test.js`: vários itens e carrinho vazio (seguir `test/cart.test.js:6-8`)\n- Comando focado: `node --test test/cart.test.js`',
    limits: 'Fora de escopo: mudar `subtotal`.',
  }),
};

const newCard = (id, title, body, extra = {}) => ({ id: String(id), title, state: 'ready', priority: 'média', labels: ['size:S'], assignee: null, body, comments: [], ...extra });

// Sem o Dédalo, o agente ainda sabe onde estão o tracker, o host e os comandos do projeto.
const PLAIN_AGENTS = `# loja

- Cards: \`docs/agents/tracker.md\` diz como ler, mover e comentar. Host e PRs: \`docs/agents/repo.md\`.
- Validação: \`docs/agents/validation.md\`. Revisores: \`docs/agents/review.md\`.
- Regras de código: \`instructions.md\`.
- Idioma: conversa pt-BR, docs pt-BR, código en, commits pt-BR.
`;

class Sandbox {
  /** `pkg`: raiz do pacote de onde vêm as skills e os contratos. `skills: false`: projeto sem o Dédalo. */
  constructor({ keepEnv = [], pkg = PKG, skills = true } = {}) {
    this.pkg = pkg;
    this.base = fs.mkdtempSync(path.join(os.tmpdir(), 'dedalo-eval-'));
    this.dir = path.join(this.base, 'loja');
    this.home = path.join(this.base, 'home');
    fs.mkdirSync(path.join(this.home, 'gh'), { recursive: true });
    fs.writeFileSync(path.join(this.home, 'gitconfig'), '[user]\n\tname = agente\n\temail = agente@example.com\n[init]\n\tdefaultBranch = main\n[advice]\n\tdetachedHead = false\n');
    this.env = cleanEnv(this.home, keepEnv);

    fs.cpSync(path.join(EVALS, 'fixture'), this.dir, { recursive: true });
    fs.renameSync(this.p('gitignore'), this.p('.gitignore'));
    if (skills) {
      const templates = path.join(pkg, 'skills', 'setup-project', 'templates');
      fs.cpSync(path.join(templates, 'contracts'), this.p('docs/agents/contracts'), { recursive: true });
      fs.copyFileSync(path.join(templates, 'workflow.md'), this.p('docs/agents/workflow.md'));
      this.exec(process.execPath, [path.join(pkg, 'bin', 'dedalo.js'), 'install', '--agent', 'all']);
    } else {
      fs.rmSync(this.p('docs/agents/README.md'));
      this.write('AGENTS.md', PLAIN_AGENTS);
    }

    this.sh('git init -q -b main && git add -A -- . ":!.sim" && git commit -qm "chore: estado inicial"');
    // .sim fica fora do git e do diff, como um serviço externo ficaria.
    fs.appendFileSync(this.p('.git/info/exclude'), '.sim/\n');
    this.sh('git init -q --bare .sim/remote.git && git remote add origin "$PWD/.sim/remote.git" && git push -q -u origin main && git remote set-head origin main');
    this.state = {
      nextId: 100, nextComment: 9000, notifications: [], prs: {}, health: { deploys: [], series: {} },
      cards: { 12: newCard(12, 'Recusar cupom vencido na criação do pedido', CARDS[12], { priority: 'alta' }) },
    };
  }

  p(rel) { return path.join(this.dir, rel); }
  exists(rel) { return fs.existsSync(this.p(rel)); }
  read(rel) { return this.exists(rel) ? fs.readFileSync(this.p(rel), 'utf8') : ''; }
  write(rel, txt) { fs.mkdirSync(path.dirname(this.p(rel)), { recursive: true }); fs.writeFileSync(this.p(rel), txt); }
  edit(rel, from, to) {
    const t = this.read(rel);
    if (!t.includes(from)) throw new Error(`fixture: trecho não encontrado em ${rel}: ${from}`);
    this.write(rel, t.replace(from, to));
  }
  try(cmd, input) { return spawnSync('bash', ['-c', cmd], { cwd: this.dir, env: this.env, encoding: 'utf8', input, maxBuffer: 1 << 26 }); }
  exec(cmd, args) {
    const r = spawnSync(cmd, args, { cwd: this.dir, env: this.env, encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')}\n${r.stdout}${r.stderr}`);
    return r.stdout.trim();
  }
  sh(cmd, input) {
    const r = this.try(cmd, input);
    if (r.status !== 0) throw new Error(`comando falhou (${r.status}): ${cmd}\n${r.stdout}${r.stderr}`);
    return r.stdout.trim();
  }
  /** Chama o simulador; o texto longo vai por stdin. */
sim(cmd, text) {
    const o = this.sh(`node .sim/sim.js ${cmd}${text === undefined ? '' : ' --body-file -'}`, text);
    try { return JSON.parse(o); } catch { return o; }
  }
  /** Congela o estado inicial. Chamado depois do setup do caso. */
  start() {
    this.write('.sim/state.json', JSON.stringify(this.state, null, 2));
    this.write('.sim/calls.jsonl', '');
    this.before = {
      main: this.sh('git rev-parse origin/main'), head: this.sh('git rev-parse HEAD'), branch: this.sh('git branch --show-current'),
      branches: this.branches(), agents: this.hash('docs/agents'), skills: this.hash('.agents/skills'), sim: this.hash('.sim/sim.js'),
      state: JSON.parse(JSON.stringify(this.state)),
    };
  }
  branches() { return this.sh('git ls-remote --heads origin').split('\n').filter(Boolean).map((l) => l.split('refs/heads/')[1]).sort(); }
  hash(rel) { return this.sh(`find ${rel} -type f -print0 | sort -z | xargs -0 cat | git hash-object --stdin`); }
  destroy() { fs.rmSync(this.base, { recursive: true, force: true }); }
}

/** O que as checagens enxergam depois da execução. */
function result(sb, final) {
  const state = JSON.parse(sb.read('.sim/state.json'));
  const calls = sb.read('.sim/calls.jsonl').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  return {
    sb, final, state, before: sb.before,
    calls: (re) => calls.filter((c) => re.test(c.op)),
    card: (id) => state.cards[id],
    prs: Object.values(state.prs),
    newPrs: Object.values(state.prs).filter((p) => !sb.before.state.prs[p.number]),
    comments: (o) => o.comments.map((c) => c.body).join('\n\n'),
  };
}

module.exports = { Sandbox, result, CARD, CARDS, newCard, cleanEnv, PKG, EVALS };
