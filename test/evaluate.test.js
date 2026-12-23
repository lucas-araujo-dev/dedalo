'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { spawnSync } = require('child_process');
const { ROOT } = require('./helpers');

const run = (input) => spawnSync('bash', [path.join(ROOT, 'skills/watch-health/scripts/evaluate.sh')], { input, encoding: 'utf8' });
const CODE = { OK: 0, BREACH: 2, UNKNOWN: 3 };

const TABLE = [
  ['dentro dos limites', 'kind=errors current=0.4 baseline=0.3 max=1 max_ratio=2', 'OK'],
  ['exatamente no limite', 'kind=errors current=1 max=1', 'OK'],
  ['acima do absoluto', 'kind=latency current=801 max=800', 'BREACH'],
  ['regressão que ainda cabe no absoluto', 'kind=latency current=600 baseline=300 max=800 max_ratio=1.5', 'BREACH'],
  ['queda de tráfego', 'kind=traffic current=10 baseline=100 min_ratio=0.5', 'BREACH'],
  ['tráfego zerado contra baseline', 'kind=traffic current=0 baseline=100 min_ratio=0.5', 'BREACH'],
  ['sem dado', 'kind=errors current=null max=1', 'UNKNOWN'],
  ['valor omitido', 'kind=errors max=1', 'UNKNOWN'],
  ['valor que não é número', 'kind=errors current=NaN max=1', 'UNKNOWN'],
  ['sem limite', 'kind=errors current=0', 'UNKNOWN'],
  ['sem baseline', 'kind=latency current=1 max_ratio=2', 'UNKNOWN'],
  ['absoluto violado mesmo sem baseline', 'kind=latency current=9 max=8 max_ratio=2', 'BREACH'],
  ['baseline zero', 'kind=errors current=0.5 baseline=0 max_ratio=2', 'UNKNOWN'],
  ['zero contra zero', 'kind=errors current=0 baseline=0 max_ratio=2', 'OK'],
  ['razão alta abaixo do floor', 'kind=errors current=0.03 baseline=0.01 max_ratio=2 floor=0.1', 'OK'],
  ['amostra pequena anula o BREACH', 'kind=errors current=50 max=1 samples=2 min_samples=100', 'UNKNOWN'],
  ['amostra desconhecida', 'kind=errors current=0 max=1 min_samples=100', 'UNKNOWN'],
  ['notação científica', 'kind=errors current=1.2e-05 max=1', 'OK'],
  ['burn exato nas duas janelas', 'kind=slo objective=99.9 long=1.44 short=1.44 max_burn=14.4', 'BREACH'],
  ['burn só na longa', 'kind=slo objective=99.9 long=2 short=0.1 max_burn=14.4', 'OK'],
  ['burn só na curta', 'kind=slo objective=99.9 long=0.1 short=2 max_burn=14.4', 'OK'],
  ['burn sem a janela curta', 'kind=slo objective=99.9 long=2 max_burn=14.4', 'UNKNOWN'],
];
for (const [name, line, want] of TABLE) {
  test(`${name}: ${want}`, () => {
    const r = run(`x ${line}\n`);
    assert.match(r.stdout, new RegExp(`\\| ${want} \\|`));
    assert.match(r.stdout, new RegExp(`^overall: ${want}$`, 'm'));
    assert.strictEqual(r.status, CODE[want]);
  });
}

test('agregado: BREACH vence UNKNOWN, e UNKNOWN vence OK', () => {
  const ok = 'a kind=errors current=0 max=1\n'; const un = 'b kind=errors max=1\n'; const br = 'c kind=errors current=2 max=1\n';
  assert.deepStrictEqual([run(ok + un + br).status, run(ok + un).status, run(ok).status], [2, 3, 0]);
});
test('indicador opcional sem dado não muda o agregado, mas aparece', () => {
  const r = run('a kind=errors current=0 max=1\nb kind=saturation max=1 required=false\n');
  assert.strictEqual(r.status, 0); assert.match(r.stdout, /b \(opcional\).*UNKNOWN/);
});
test('sem nenhum indicador é UNKNOWN', () => assert.strictEqual(run('# nada\n').status, 3));
test('erro de configuração é erro, não veredicto', () => {
  for (const l of ['x kind=errors current=1 mx=1', 'x kind=outro current=1', 'x kind=errors current=1 max=1s', 'x kind=slo long=1 short=1',
    'x kind=slo objective=100 long=1 short=1 max_burn=1', 'x kind=errors current=1 max=1\nx kind=errors current=1 max=1']) {
    const r = run(`${l}\n`); assert.strictEqual(r.status, 1, l); assert.doesNotMatch(r.stdout, /overall/, l);
  }
});
