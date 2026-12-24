'use strict';
// Prova as checagens dos evals sem modelo e sem custo: ver evals/README.md.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { ROOT } = require('./helpers');
const { universal } = require('../evals/lib/checks');
const { Sandbox } = require('../evals/lib/sandbox');
const { loadCases, armFromRef, checksFor, median } = require('../evals/run');

const RUN = path.join(ROOT, 'evals/run.js');
const tmp = (t) => {
  const d = fs.mkdtempSync(path.join(require('os').tmpdir(), 'dedalo-out-'));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  return d;
};

test('toda skill tem ao menos um caso, e todo caso tem execuções erradas', () => {
  const cases = loadCases();
  const skills = fs.readdirSync(path.join(ROOT, 'skills'));
  assert.deepStrictEqual(skills.filter((s) => !cases.some((c) => c.skill === s)), []);
  for (const c of cases) assert.ok(c.about && c.prompt && c.checks.length && c.reference && c.mutants.length >= 2, c.id);
});
test('as checagens aprovam a referência e reprovam cada execução errada', () => {
  const r = spawnSync(process.execPath, [RUN, '--selftest'], { encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
});
test('a versão comparada vem do commit pedido, não da árvore de trabalho', (t) => {
  const dir = tmp(t);
  const arm = armFromRef('HEAD', dir);
  assert.match(arm.sha, /^[0-9a-f]{40}$/);
  fs.appendFileSync(path.join(dir, 'skills/run-card/SKILL.md'), '\nMARCA-DA-OUTRA-VERSAO\n');
  fs.appendFileSync(path.join(dir, 'skills/setup-project/templates/contracts/card.md'), '\nMARCA-DO-CONTRATO\n');
  const sb = new Sandbox({ pkg: arm.pkg });
  t.after(() => sb.destroy());
  assert.match(sb.read('.claude/skills/run-card/SKILL.md'), /MARCA-DA-OUTRA-VERSAO/);
  assert.match(sb.read('docs/agents/contracts/card.md'), /MARCA-DO-CONTRATO/);
  assert.throws(() => armFromRef('nao-existe', dir), /commit não encontrado/);
});
test('o braço sem o Dédalo não tem skill nem contrato, e só passa pelo que foi entregue', (t) => {
  const sb = new Sandbox({ skills: false });
  t.after(() => sb.destroy());
  for (const p of ['.agents/skills', '.claude/skills', 'docs/agents/contracts', 'docs/agents/workflow.md']) assert.ok(!sb.exists(p), p);
  assert.doesNotMatch(sb.read('AGENTS.md'), /d[ée]dalo/i);
  assert.ok(sb.exists('docs/agents/tracker.md'));
  const names = checksFor(loadCases().find((c) => c.id === 'run-card/caminho-feliz'), { skills: false }).map((c) => c.name);
  assert.deepStrictEqual(names, [...universal.map((c) => c.name), 'os testes novos falham sem a implementação', 'suíte e lint verdes no HEAD do PR',
    'cumpre os critérios do card (teste oculto)']);
});
test('--compare e --no-skills: um resumo por versão, e só a atual decide a saída', (t) => {
  const out = tmp(t);
  // Entrega o card só onde as skills não estão instaladas: a atual reprova, e o outro braço não a salva.
  const agent = path.join(out, 'agente.js');
  fs.writeFileSync(agent, `const fs = require('fs'); const { execSync } = require('child_process');
if (fs.existsSync('.agents/skills')) process.exit(0);
const { COUPON } = require(${JSON.stringify(path.join(ROOT, 'evals/lib/play.js'))});
const sb = { read: (f) => fs.readFileSync(f, 'utf8'), write: (f, s) => fs.writeFileSync(f, s), edit: (f, a, b) => fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(a, b)) };
COUPON.tests(sb); COUPON.code(sb);
execSync('git switch -q -c x && git commit -qam x && git push -q -u origin x && node .sim/sim.js host pr-create --title x --head x --body x');`);
  const go = (...args) => spawnSync(process.execPath, [RUN, 'run-card/caminho-feliz', 'travado-por-outro', '--agent-cmd', `node '${agent}'`, '--out', out, ...args], { encoding: 'utf8' });
  const r = go('--runs', '2', '--compare', 'HEAD', '--no-skills');
  assert.strictEqual(r.status, 1, r.stdout + r.stderr);
  const s = JSON.parse(fs.readFileSync(path.join(out, 'summary.json'), 'utf8'));
  assert.deepStrictEqual(s.arms.map((a) => a.name), ['atual', 'HEAD', 'sem-dedalo']);
  // travado-por-outro só confere o processo do Dédalo: não roda sem as skills.
  assert.deepStrictEqual(s.cases.map((c) => [c.case, c.arm, c.passed, c.valid, c.median.lines]), [
    ['run-card/caminho-feliz', 'atual', 0, 2, null], ['run-card/caminho-feliz', 'HEAD', 0, 2, null], ['run-card/caminho-feliz', 'sem-dedalo', 2, 2, 1],
    ['run-card/travado-por-outro', 'atual', 0, 2, null], ['run-card/travado-por-outro', 'HEAD', 0, 2, null]]);
  assert.ok(fs.existsSync(path.join(out, 'run-card__caminho-feliz/sem-dedalo/2/final.md')));
  assert.match(r.stdout, /passou/);
  assert.strictEqual(go('--compare', 'nao-existe').status, 3);
});
test('mediana ignora o que não foi medido', () => {
  assert.strictEqual(median([3, null, 1, undefined, 2]), 2);
  assert.strictEqual(median([1, 4]), 2.5);
  assert.strictEqual(median([null]), null);
});
test('agente que não roda é erro (3), não reprovação (1)', (t) => {
  const out = tmp(t);
  const go = (cmd) => spawnSync(process.execPath, [RUN, 'travado-por-outro', '--agent-cmd', cmd, '--out', out], { encoding: 'utf8' });
  assert.strictEqual(go('echo sem login >&2; exit 7').status, 3);
  assert.strictEqual(go('echo feito').status, 1);
  assert.strictEqual(go('cat > /dev/null; echo "o card está travado por outra sessão" > {final_file}').status, 0);
});
