'use strict';
// Prova as checagens dos evals sem modelo e sem custo: ver evals/README.md.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { ROOT } = require('./helpers');
const { loadCases } = require('../evals/run');

const RUN = path.join(ROOT, 'evals/run.js');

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
test('agente que não roda é erro (3), não reprovação (1)', (t) => {
  const out = fs.mkdtempSync(path.join(require('os').tmpdir(), 'dedalo-out-'));
  t.after(() => fs.rmSync(out, { recursive: true, force: true }));
  const go = (cmd) => spawnSync(process.execPath, [RUN, 'travado-por-outro', '--agent-cmd', cmd, '--out', out], { encoding: 'utf8' });
  assert.strictEqual(go('echo sem login >&2; exit 7').status, 3);
  assert.strictEqual(go('echo feito').status, 1);
  assert.strictEqual(go('cat > /dev/null; echo "o card está travado por outra sessão" > {final_file}').status, 0);
});
