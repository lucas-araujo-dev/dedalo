'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { ROOT, repo } = require('./helpers');

const node = (args, cwd = ROOT) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });

/** Copia o pacote, estraga uma coisa e devolve a saída do validador. */
function broken(t, rel, change) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dedalo-val-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.cpSync(path.join(ROOT, 'skills'), path.join(dir, 'skills'), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'package.json'), path.join(dir, 'package.json'));
  const f = path.join(dir, rel);
  const before = fs.readFileSync(f, 'utf8'); const after = change(before);
  assert.notStrictEqual(after, before, 'a mudança do teste não teve efeito');
  fs.writeFileSync(f, after);
  const r = node([path.join(ROOT, 'scripts/validate.js'), dir]);
  assert.strictEqual(r.status, 1, r.stdout); return r.stderr;
}
const C = 'skills/setup-project/templates/contracts';

test('o pacote é válido', () => { const r = node(['scripts/validate.js']); assert.strictEqual(r.status, 0, r.stderr); });
test('validate recusa regra de contrato copiada para uma skill', (t) => {
  const rule = fs.readFileSync(path.join(ROOT, C, 'blocks.md'), 'utf8').split('\n').find((l) => l.includes('**B5**'));
  assert.match(broken(t, 'skills/run-card/SKILL.md', (s) => `${s}\n${rule}\n`), /run-card: repete texto do contrato blocks/);
});
test('validate recusa used_by desatualizado, nos dois sentidos', (t) => {
  assert.match(broken(t, `${C}/diff-budget.md`, (s) => s.replace('run-card, attack-local', 'attack-local')), /run-card: usa o contrato diff-budget/);
  assert.match(broken(t, `${C}/diff-budget.md`, (s) => s.replace('used_by: [', 'used_by: [write-rules, ')), /write-rules: está em used_by de diff-budget/);
});
test('validate recusa contrato fora do índice', (t) => {
  assert.match(broken(t, 'skills/setup-project/templates/workflow.md', (s) => s.replace('(contracts/verdicts.md)', '(x)')), /índice não lista contracts\/verdicts\.md/);
});
test('validate recusa operação health.* que não existe', (t) => {
  assert.match(broken(t, 'skills/watch-health/SKILL.md', (s) => `${s}\n\`health.restart\`\n`), /operação não declarada nos templates: health\.restart/);
});

test('instala as 8 skills, com os contratos e os scripts executáveis', (t) => {
  const r = repo(t);
  assert.strictEqual(node([path.join(ROOT, 'bin/dedalo.js'), 'install'], r.dir).status, 0);
  assert.strictEqual(r.sh('ls .agents/skills | wc -l').trim(), '8');
  r.sh('test -f .agents/skills/setup-project/templates/contracts/autonomy.md && test -x .agents/skills/run-card/scripts/checkpoint.sh && test -x .agents/skills/watch-health/scripts/evaluate.sh');
});
test('update avisa quando o pacote tem skill ainda não instalada', (t) => {
  const r = repo(t); const cli = path.join(ROOT, 'bin/dedalo.js');
  node([cli, 'install', '--only', 'run-card,watch-pr'], r.dir);
  const out = node([cli, 'update'], r.dir).stdout;
  assert.match(out, /ainda não instalada\(s\):.*watch-health/); assert.match(out, /contract_version: 1/);
  node([cli, 'install'], r.dir);
  assert.doesNotMatch(node([cli, 'update'], r.dir).stdout, /ainda não instalada/);
});

test('diff-budget separa produção, testes e regressão adversarial', (t) => {
  const r = repo(t);
  r.sh('git switch -qc f');
  r.write('src/a.js', 'x\n'.repeat(8)); r.write('test/a.test.js', 'x\n'.repeat(5)); r.write('test/a.attack.test.js', 'x\n'.repeat(50));
  const o = r.script('run-card/scripts/diff-budget.sh', ['--base', 'main', '--budget', '10']);
  assert.strictEqual(o.status, 2); assert.match(o.stdout, /produção: 8 /); assert.match(o.stdout, /testes: +5 /); assert.match(o.stdout, /isento: +50 /);
  assert.strictEqual(r.script('run-card/scripts/diff-budget.sh', ['--base', 'main', '--budget', '10', '--exclude-tests']).status, 0);
});
test('detect mostra o nome da credencial de saúde, nunca o valor', (t) => {
  const r = repo(t);
  const o = spawnSync('bash', [path.join(ROOT, 'skills/setup-project/scripts/detect.sh')], { cwd: r.dir, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: r.dir, NEW_RELIC_API_KEY: 'segredo-123' } });
  assert.match(o.stdout, /^NEW_RELIC_API_KEY$/m); assert.ok(!o.stdout.includes('segredo-123'));
});
