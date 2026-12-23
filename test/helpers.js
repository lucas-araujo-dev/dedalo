'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { cleanEnv } = require('../evals/lib/sandbox');

const ROOT = path.join(__dirname, '..');

/** Diretório descartável com git configurado, apagado no fim do teste. */
function repo(t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'dedalo-test-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const dir = path.join(base, 'repo');
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(base, 'gitconfig'), '[user]\n\tname = t\n\temail = t@example.com\n[init]\n\tdefaultBranch = main\n');
  const env = cleanEnv(base);
  const run = (cmd, args = [], input) => spawnSync(cmd, args, { cwd: dir, env, encoding: 'utf8', input });
  const sh = (c) => { const r = run('bash', ['-c', c]); if (r.status !== 0) throw new Error(`${c}\n${r.stdout}${r.stderr}`); return r.stdout.trim(); };
  sh('git init -q && echo ".agents/state/" > .gitignore && git add . && git commit -qm base');
  return { dir, run, sh, script: (rel, args, input) => run('bash', [path.join(ROOT, 'skills', rel), ...args], input),
    read: (f) => fs.readFileSync(path.join(dir, f), 'utf8'),
    write: (f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); } };
}
module.exports = { ROOT, repo };
