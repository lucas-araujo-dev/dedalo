'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { repo } = require('./helpers');

const setup = (t) => {
  const r = repo(t);
  r.sh('git switch -qc feat/412-x');
  const ck = (...a) => r.script('run-card/scripts/checkpoint.sh', a);
  return { ...r, ck, FILE: '.agents/state/412.md' };
};
const old = (r) => r.write(r.FILE, r.read(r.FILE).replace(/^updated_at: .*/m, 'updated_at: 2020-01-01T00:00:00Z'));

test('start cria o estado, e um segundo start não o sobrescreve', (t) => {
  const r = setup(t);
  assert.strictEqual(r.ck('start', '--card', '#412', '--branch', 'feat/412-x', '--next', "it's: a # b").status, 0);
  const s = r.read(r.FILE);
  assert.match(s, /^card: '#412'$/m);
  assert.match(s, /^next: 'it''s: a # b'$/m, 'aspas simples escapadas: YAML válido');
  assert.strictEqual(r.ck('start', '--card', '412', '--branch', 'outra').status, 1);
  assert.strictEqual(r.read(r.FILE), s);
});

test('save troca só os campos pedidos e acompanha o HEAD da branch do card', (t) => {
  const r = setup(t);
  r.ck('start', '--card', '412', '--branch', 'feat/412-x');
  const run = r.read(r.FILE).match(/^run_id: .*/m)[0];
  r.sh('git commit -q --allow-empty -m x');
  const head = r.sh('git rev-parse HEAD');
  r.sh('git switch -q main');
  assert.strictEqual(r.ck('save', '--card', '412', '--step', '7', '--next', 'a & b \\n $1').status, 0);
  const s = r.read(r.FILE);
  assert.ok(s.includes(run) && s.includes(`head_sha: ${head}`) && /^step: '7'$/m.test(s));
  assert.ok(s.includes("next: 'a & b \\n $1'"), 'texto livre gravado sem interpretar');
});

test('attempt conta por falha, atravessa sessões e para no limite', (t) => {
  const r = setup(t);
  r.ck('start', '--card', '412', '--branch', 'feat/412-x');
  const go = (k) => r.ck('attempt', '--card', '412', '--key', k, '--text', 'h', '--max', '2').status;
  assert.deepStrictEqual([go('test:a'), go('test:a'), go('test:b'), go('test:a')], [0, 0, 0, 2]);
  assert.strictEqual(r.read(r.FILE).match(/\[test:a\]/g).length, 2, 'a tentativa recusada não é gravada');
});

test('save e decision preservam seções escritas à mão', (t) => {
  const r = setup(t);
  r.ck('start', '--card', '412', '--branch', 'feat/412-x');
  r.write(r.FILE, `${r.read(r.FILE)}\n## watch-pr\nrodada: 2\nstatus: nada a ver com o frontmatter\n`);
  r.ck('decision', '--card', '412', '--text', 'escolhi X');
  r.ck('save', '--card', '412', '--status', 'waiting');
  const s = r.read(r.FILE);
  assert.match(s, /## watch-pr\nrodada: 2\nstatus: nada a ver com o frontmatter\n/);
  assert.match(s, /## Decisões\n- \S+ · escolhi X\n/);
});

test('resume: sessão recente é ACTIVE, antiga é RESUME, sem arquivo é ABSENT', (t) => {
  const r = setup(t);
  assert.strictEqual(r.ck('resume', '--card', '412').status, 3);
  r.ck('start', '--card', '412', '--branch', 'feat/412-x');
  let o = r.ck('resume', '--card', '412');
  assert.deepStrictEqual([o.status, o.stdout.split('\n')[0]], [2, 'verdict: ACTIVE']);
  old(r); r.sh('git commit -q --allow-empty -m depois');
  const before = r.read(r.FILE);
  o = r.ck('resume', '--card', '412');
  assert.deepStrictEqual([o.status, o.stdout.split('\n')[0]], [0, 'verdict: RESUME']);
  assert.match(o.stdout, /commits depois do checkpoint: 1/);
  assert.strictEqual(r.read(r.FILE), before, 'resume é só leitura');
});

test('resume: histórico reescrito ou branch sumida é DIVERGED', (t) => {
  const r = setup(t);
  r.sh('git commit -q --allow-empty -m a');
  r.ck('start', '--card', '412', '--branch', 'feat/412-x'); old(r);
  r.sh('git reset -q --hard HEAD~1 && git commit -q --allow-empty -m b');
  assert.match(r.ck('resume', '--card', '412').stdout, /^verdict: DIVERGED/);
  r.sh('git switch -q main && git branch -D feat/412-x');
  const o = r.ck('resume', '--card', '412');
  assert.strictEqual(o.status, 2); assert.match(o.stdout, /não existe aqui/);
});

test('o id do card não escapa do diretório de estado', (t) => {
  const r = setup(t);
  r.ck('start', '--card', '../../fora', '--branch', 'feat/412-x');
  assert.deepStrictEqual(r.sh('ls .agents/state'), '-..-fora.md');
});

test('usa o state_dir do workflow.md', (t) => {
  const r = setup(t);
  r.write('docs/agents/workflow.md', '---\nstate_dir: .estado   # nota\n---\n');
  r.ck('start', '--card', '412', '--branch', 'feat/412-x');
  assert.match(r.read('.estado/412.md'), /dedalo_state: 1/);
});
