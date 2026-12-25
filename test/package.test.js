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
  assert.strictEqual(r.sh('ls .claude/skills | wc -l').trim(), '8');
  r.sh('test -f .agents/skills/setup-project/templates/contracts/autonomy.md && test -x .agents/skills/run-card/scripts/checkpoint.sh && test -x .agents/skills/watch-health/scripts/evaluate.sh');
});
test('install sem --agent copia para os alvos detectados', (t) => {
  const r = repo(t); const cli = path.join(ROOT, 'bin/dedalo.js');
  node([cli, 'install'], r.dir);
  r.sh('test ! -L .claude/skills/run-card && test -f .claude/skills/run-card/SKILL.md && test -f .agents/skills/run-card/SKILL.md');
  node([cli, 'uninstall', '--yes'], r.dir);
  assert.strictEqual(r.sh('ls .agents/skills .claude/skills | grep -c run-card || true').trim(), '0');
  r.sh('rm -rf .claude .agents && mkdir .cursor');
  node([cli, 'install'], r.dir);
  r.sh('test ! -e .claude && test -f .agents/skills/run-card/SKILL.md');
  r.sh('touch CLAUDE.md');
  node([cli, 'install'], r.dir);
  r.sh('test -f .claude/skills/run-card/SKILL.md');
});
test('--agent aceita codex e cursor, e --scope escolhe projeto ou usuário', (t) => {
  const r = repo(t); const cli = path.join(ROOT, 'bin/dedalo.js');
  node([cli, 'install', '--agent', 'codex,cursor'], r.dir);
  r.sh('test -d .agents/skills/run-card && test ! -e .claude && test ! -e .cursor');
  const out = spawnSync(process.execPath, [cli, 'install', '--scope', 'global', '--all', '--dry-run'], { cwd: r.dir, encoding: 'utf8', env: { ...process.env, HOME: r.dir + '/home' } }).stdout;
  assert.match(out, /home\/\.claude\/skills/); assert.match(out, /home\/\.agents\/skills/);
  assert.strictEqual(node([cli, 'install', '--scope', 'nada'], r.dir).status, 1);
});
test('update avisa quando o pacote tem skill ainda não instalada', (t) => {
  const r = repo(t); const cli = path.join(ROOT, 'bin/dedalo.js');
  node([cli, 'install', '--only', 'run-card,watch-pr'], r.dir);
  const out = node([cli, 'update'], r.dir).stdout;
  assert.match(out, /ainda não instalada\(s\):.*watch-health/); assert.match(out, /contract_version: 1/);
  node([cli, 'install'], r.dir);
  assert.doesNotMatch(node([cli, 'update'], r.dir).stdout, /ainda não instalada/);
});
test('update e list sem --agent cobrem toda pasta do projeto que já tem skill do Dédalo', (t) => {
  const r = repo(t); const cli = path.join(ROOT, 'bin/dedalo.js');
  const age = (d) => { const f = `${d}/run-card/SKILL.md`; r.write(f, r.read(f).replace(/^( +version: ).*$/m, '$1"0.1.0"')); };
  const old = (d) => /^ +version: "0\.1\.0"$/m.test(r.read(`${d}/run-card/SKILL.md`));
  node([cli, 'install', '--agent', 'all'], r.dir);
  age('.agents/skills'); age('.claude/skills');
  assert.strictEqual(node([cli, 'list'], r.dir).stdout.match(/run-card: 0\.1\.0/g).length, 2);
  node([cli, 'update', '--agent', 'agents'], r.dir);
  assert.deepStrictEqual([old('.agents/skills'), old('.claude/skills')], [false, true], 'com --agent, só o alvo pedido');
  node([cli, 'update'], r.dir);
  assert.ok(!old('.claude/skills'), '.claude/skills ficou na versão antiga');
});
test('update não cria pasta nova', (t) => {
  const r = repo(t); const cli = path.join(ROOT, 'bin/dedalo.js');
  assert.match(node([cli, 'update'], r.dir).stdout, /Nada para atualizar/);
  assert.strictEqual(r.sh('ls -A'), '.git\n.gitignore');
  node([cli, 'install', '--agent', 'claude'], r.dir);
  assert.match(node([cli, 'update'], r.dir).stdout, /run-card: atualizada/);
  assert.strictEqual(r.sh('ls -A'), '.claude\n.git\n.gitignore');
});
test('update preserva o link que aponta para a pasta já atualizada', (t) => {
  const r = repo(t); const cli = path.join(ROOT, 'bin/dedalo.js');
  node([cli, 'install', '--agent', 'agents'], r.dir);
  r.sh('mkdir -p .claude/skills && ln -s ../../.agents/skills/run-card .claude/skills/run-card');
  assert.strictEqual(node([cli, 'update'], r.dir).status, 0);
  r.sh('test -L .claude/skills/run-card && test -f .claude/skills/run-card/SKILL.md && test ! -e .claude/skills/watch-pr');
  r.sh('rm -rf .claude/skills && ln -s ../.agents/skills .claude/skills');
  assert.strictEqual(node([cli, 'update'], r.dir).stdout.match(/run-card: atualizada/g).length, 1);
  r.sh('test -L .claude/skills && test -f .claude/skills/run-card/SKILL.md');
  r.sh('rm -rf .claude .agents');
  node([cli, 'install', '--agent', 'claude', '--link'], r.dir);
  node([cli, 'update'], r.dir);
  r.sh('test -L .claude/skills/run-card');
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
