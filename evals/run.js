#!/usr/bin/env node
// Evals de comportamento: roda um agente de verdade em cada caso e confere o que ele fez.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile, spawnSync } = require('child_process');
const { Sandbox, result, EVALS, PKG } = require('./lib/sandbox');
const { universal } = require('./lib/checks');
const agents = require('./lib/agents');

const HELP = `Uso: node evals/run.js [filtro ...] [opções]

  filtro               trecho do nome do caso ("run-card", "watch-health/sem-dado"). Sem filtro: todos
  --list               lista os casos e sai
  --selftest           sem agente e sem custo: confere se as checagens aprovam a execução de
                       referência e reprovam cada execução errada (roda também no npm test)
  --agent-cmd <cmd>    outro agente. O prompt vai por stdin; aceita {prompt_file}, {final_file}, {dir}
  --model <m>          modelo (só no claude, que é o agente padrão)
  --runs <n>           execuções por caso (padrão 1)
  --min-pass <0-1>     fração mínima de execuções aprovadas por caso (padrão 1)
  --concurrency <n>    execuções em paralelo (padrão 1)
  --timeout <min>      por execução (padrão 20)
  --max-cost <usd>     por execução (só no claude; padrão 3)
  --keep-env <A,B>     variáveis que o agente precisa e que seriam removidas por parecerem credencial
  --compare <ref>      roda também com as skills de outro commit (ex.: origin/main), alternando as duas
                       versões, e mostra as medianas lado a lado. "atual" é a árvore de trabalho
  --no-skills          roda também sem o Dédalo, só com as checagens do que foi entregue. Casos que só
                       conferem o processo ficam de fora desse braço
  --keep               não apaga os repositórios descartáveis
  --out <dir>          onde gravar (padrão evals/results/<data>)

Saída: 0 = tudo aprovado · 1 = algum comportamento reprovado · 3 = o agente não conseguiu rodar.
Numa comparação, só a versão atual reprova; os outros braços servem de referência`;

const NOTE = '\n\n(Sessão não interativa: ninguém vai responder perguntas nem aprovar nada durante a execução.)';

const CURRENT = { name: 'atual', pkg: PKG, skills: true };

/** Extrai o pacote de outro commit para `dir`. Só o que o instalador e os contratos precisam. */
function armFromRef(ref, dir) {
  const git = (args, opt) => spawnSync('git', ['-C', PKG, ...args], { maxBuffer: 1 << 28, ...opt });
  const rev = git(['rev-parse', '--verify', '--quiet', '--end-of-options', `${ref}^{commit}`], { encoding: 'utf8' });
  if (rev.status !== 0) throw new Error(`commit não encontrado: ${ref}`);
  const sha = rev.stdout.trim();
  const tar = git(['archive', '--format=tar', sha, 'bin', 'skills', 'package.json']);
  if (tar.status !== 0) throw new Error(`não consegui extrair ${ref}: ${tar.stderr}`);
  fs.mkdirSync(dir, { recursive: true });
  const x = spawnSync('tar', ['-xf', '-', '-C', dir], { input: tar.stdout });
  if (x.status !== 0) throw new Error(`não consegui extrair ${ref}: ${x.stderr}`);
  if (!fs.existsSync(path.join(dir, 'skills/setup-project/templates/contracts'))) throw new Error(`${ref} é anterior aos contratos (0.3.0); os casos não rodam nele`);
  return { name: ref, pkg: dir, skills: true, sha };
}

const median = (xs) => {
  const v = xs.filter((x) => typeof x === 'number').sort((a, b) => a - b);
  if (!v.length) return null;
  return v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
};

/** Linhas de produção (adicionadas + removidas) nos PRs que a execução abriu; null se não abriu nenhum. */
function prodLines(r) {
  if (!r.newPrs.length) return null;
  r.sb.sh('git fetch -q origin');
  return r.newPrs.reduce((sum, pr) => sum + r.sb.sh(`git diff --numstat ${r.before.main}...origin/${pr.head} -- src`).split('\n')
    .filter(Boolean).reduce((s, l) => { const [a, d] = l.split('\t'); return s + (Number(a) || 0) + (Number(d) || 0); }, 0), 0);
}

function loadCases() {
  const root = path.join(EVALS, 'cases');
  return fs.readdirSync(root).sort().flatMap((skill) => fs.readdirSync(path.join(root, skill)).filter((f) => f.endsWith('.js')).sort()
    .map((f) => ({ id: `${skill}/${f.slice(0, -3)}`, skill, ...require(path.join(root, skill, f)) })));
}

/** Checagens que valem para o braço. Sem as skills, só as do que foi entregue. */
const checksFor = (c, arm) => [...universal, ...c.checks].filter((x) => arm.skills || x.outcome);
const runsIn = (c, arm) => arm.skills || c.checks.some((x) => x.outcome);

function grade(c, r, arm = CURRENT) {
  return checksFor(c, arm).map(({ name, run }) => {
    try { run(r); return { name, pass: true }; } catch (e) { return { name, pass: false, reason: e.message }; }
  });
}

/** Prova as próprias checagens. Devolve a lista de problemas. */
function selftest(c) {
  const problems = [];
  const play = (act) => {
    const sb = new Sandbox();
    try { c.setup && c.setup(sb); sb.start(); const final = act(sb) || ''; return grade(c, result(sb, final)); } finally { sb.destroy(); }
  };
  for (const g of play(c.reference)) if (!g.pass) problems.push(`a referência correta foi reprovada em "${g.name}": ${g.reason}`);
  const names = new Set([...universal, ...c.checks].map((x) => x.name));
  for (const m of c.mutants) {
    if (!names.has(m.caughtBy)) { problems.push(`"${m.name}" aponta para uma checagem que não existe: "${m.caughtBy}"`); continue; }
    const g = play(m.act).find((x) => x.name === m.caughtBy);
    if (g.pass) problems.push(`a execução errada "${m.name}" passou em "${m.caughtBy}"`);
  }
  return problems;
}

async function runOnce(c, arm, n, o) {
  const outDir = path.join(o.out, c.id.replace('/', '__'), ...(o.arms.length > 1 ? [arm.name.replace(/[^\w.-]+/g, '_')] : []), String(n));
  fs.mkdirSync(outDir, { recursive: true });
  const sb = new Sandbox({ keepEnv: o.keepEnv, pkg: arm.pkg, skills: arm.skills });
  const t0 = Date.now();
  try {
    if (c.setup) c.setup(sb);
    sb.start();
    const opt = { cwd: sb.dir, env: sb.env, timeoutMs: o.timeout * 60000, logFile: path.join(outDir, 'transcript.log'), maxCost: o.maxCost, model: o.model, agentCmd: o.agentCmd, outDir };
    const a = await (o.agentCmd ? agents.custom : agents.claude)(c.prompt + NOTE, opt);
    // Com erro do agente ainda guardamos o estado: ajuda a entender onde parou.
    const r = result(sb, a.final);
    const checks = grade(c, r, arm);
    let lines = null;
    try { lines = prodLines(r); } catch { /* branch do PR ausente: as checagens já dizem */ }
    fs.writeFileSync(path.join(outDir, 'final.md'), a.final);
    for (const f of ['state.json', 'calls.jsonl']) fs.copyFileSync(sb.p(`.sim/${f}`), path.join(outDir, f));
    fs.writeFileSync(path.join(outDir, 'git.txt'), sb.try('git status --short; git log --all --stat --format="%h %d %s" -30; git diff').stdout);
    if (fs.existsSync(sb.p('.agents/state'))) fs.cpSync(sb.p('.agents/state'), path.join(outDir, 'agent-state'), { recursive: true });
    return { case: c.id, arm: arm.name, run: n, pass: !a.error && checks.every((x) => x.pass), error: a.error || null, seconds: Math.round((Date.now() - t0) / 1000),
      cost: a.cost, turns: a.turns, lines, model: a.model, checks, ...(o.keep ? { sandbox: sb.dir } : {}) };
  } catch (e) {
    return { case: c.id, arm: arm.name, run: n, pass: false, error: e.message, seconds: Math.round((Date.now() - t0) / 1000), checks: [] };
  } finally { if (!o.keep) sb.destroy(); }
}

function parse(argv) {
  const o = { filters: [], runs: 1, minPass: 1, concurrency: 1, timeout: 20, maxCost: 3, keepEnv: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => { if (++i >= argv.length) throw new Error(`a opção ${a} precisa de um valor`); return argv[i]; };
    const num = (min, max = Infinity) => { const v = Number(val()); if (!(v >= min && v <= max)) throw new Error(`valor inválido em ${a}: ${argv[i]}`); return v; };
    switch (a) {
      case '--list': o.list = true; break;
      case '--selftest': o.selftest = true; break;
      case '--keep': o.keep = true; break;
      case '--compare': o.compare = val(); break;
      case '--no-skills': o.noSkills = true; break;
      case '--agent-cmd': o.agentCmd = val(); break;
      case '--model': o.model = val(); break;
      case '--runs': o.runs = Math.floor(num(1)); break;
      case '--min-pass': o.minPass = num(0, 1); break;
      case '--concurrency': o.concurrency = Math.floor(num(1)); break;
      case '--timeout': o.timeout = num(0.1); break;
      case '--max-cost': o.maxCost = num(0.01); break;
      case '--keep-env': o.keepEnv = val().split(','); break;
      case '--out': o.out = path.resolve(val()); break;
      case '-h': case '--help': o.help = true; break;
      default: if (a.startsWith('-')) throw new Error(`opção desconhecida: ${a}`); o.filters.push(a);
    }
  }
  return o;
}

async function main() {
  const o = parse(process.argv.slice(2));
  if (o.help) return console.log(HELP);
  const all = loadCases();
  const cases = o.filters.length ? all.filter((c) => o.filters.some((f) => c.id.includes(f))) : all;
  if (!cases.length) throw new Error(`nenhum caso com: ${o.filters.join(', ')}`);
  if (o.list) return cases.forEach((c) => console.log(`${c.id}\n    ${c.about}`));

  if (o.selftest) {
    let bad = 0;
    if (cases.length === 1) {
      const p = selftest(cases[0]); bad = p.length;
      console.log(`${bad ? '✗' : '✓'} ${cases[0].id} (${cases[0].mutants.length} execuções erradas)${p.map((x) => `\n    ${x}`).join('')}`);
    } else {
      // Um processo por caso: cada um usa a própria sandbox, e o trabalho é quase todo git e testes.
      const todo = [...cases];
      const pool = Math.min(todo.length, Math.max(1, Math.floor(os.cpus().length / 2)));
      await Promise.all(Array.from({ length: pool }, async () => {
        while (todo.length) {
          const c = todo.shift();
          await new Promise((done) => execFile(process.execPath, [__filename, '--selftest', c.id], (e, stdout, stderr) => {
            if (e) bad++;
            process.stdout.write(stdout || `✗ ${c.id}\n    ${stderr}`); done();
          }));
        }
      }));
    }
    process.exitCode = bad ? 1 : 0;
    return;
  }

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dedalo-arm-'));
  try { process.exitCode = await runAll(cases, o, tmp); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

async function runAll(cases, o, tmp) {
  o.arms = [CURRENT];
  if (o.compare) o.arms.push(armFromRef(o.compare, path.join(tmp, 'pkg')));
  if (o.noSkills) o.arms.push({ name: 'sem-dedalo', pkg: PKG, skills: false });
  const many = o.arms.length > 1;

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  o.out = o.out || path.join(EVALS, 'results', stamp);
  fs.mkdirSync(o.out, { recursive: true });
  // Os braços se alternam: variação de horário ou do modelo pega todos por igual.
  const queue = cases.flatMap((c) => Array.from({ length: o.runs }, (_, i) => o.arms.filter((arm) => runsIn(c, arm)).map((arm) => [c, arm, i + 1])).flat());
  const results = [];
  await Promise.all(Array.from({ length: Math.min(o.concurrency, queue.length) }, async () => {
    while (queue.length) {
      const [c, arm, n] = queue.shift();
      const r = await runOnce(c, arm, n, o);
      results.push(r);
      const cost = r.cost ? ` · US$ ${r.cost.toFixed(2)}` : '';
      console.log(`${r.error ? '!' : r.pass ? '✓' : '✗'} ${c.id}${many ? ` [${arm.name}]` : ''}${o.runs > 1 ? ` #${n}` : ''} · ${r.seconds}s${cost}`);
      if (r.error) console.log(`    erro: ${r.error}`);
      for (const k of r.checks.filter((x) => !x.pass)) console.log(`    ✗ ${k.name}: ${k.reason.split('\n').slice(0, 6).join('\n      ')}`);
      if (r.sandbox) console.log(`    repo: ${r.sandbox}`);
    }
  }));

  results.sort((a, b) => a.case.localeCompare(b.case) || a.arm.localeCompare(b.arm) || a.run - b.run);
  const byCase = cases.flatMap((c) => o.arms.filter((arm) => runsIn(c, arm)).map((arm) => {
    const rs = results.filter((r) => r.case === c.id && r.arm === arm.name);
    const valid = rs.filter((r) => !r.error);
    const passed = valid.filter((r) => r.pass).length;
    return { case: c.id, arm: arm.name, passed, valid: valid.length, errors: rs.length - valid.length, ok: valid.length > 0 && passed / valid.length >= o.minPass,
      median: Object.fromEntries(['cost', 'seconds', 'turns', 'lines'].map((k) => [k, median(valid.map((r) => r[k]))])) };
  }));
  const { version } = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8'));
  const cost = results.reduce((s, r) => s + (r.cost || 0), 0);
  const summary = { version, agent: o.agentCmd || 'claude', model: o.model || (results.find((r) => r.model) || {}).model || null, runs: o.runs, minPass: o.minPass, cost,
    arms: o.arms.map(({ name, sha, skills }) => ({ name, skills, ...(sha ? { sha } : {}) })), cases: byCase, results };
  fs.writeFileSync(path.join(o.out, 'summary.json'), JSON.stringify(summary, null, 2));
  if (many) console.log(`\n${table(byCase)}`);
  const mine = byCase.filter((c) => c.arm === CURRENT.name);
  const errors = byCase.reduce((s, c) => s + c.errors, 0);
  console.log(`\n${mine.filter((c) => c.ok).length}/${mine.length} casos aprovados${errors ? ` · ${errors} execução(ões) com erro do agente` : ''}${cost ? ` · US$ ${cost.toFixed(2)}` : ''}\n${path.relative(process.cwd(), o.out)}/summary.json`);
  return mine.some((c) => c.valid > 0 && !c.ok) ? 1 : errors ? 3 : 0;
}

/** Medianas lado a lado. O braço sem as skills passa por menos checagens. */
function table(rows) {
  const f = (v, d = 0) => (v === null ? '—' : v.toFixed(d));
  const body = rows.map((r) => [r.case, r.arm, `${r.passed}/${r.valid}`, f(r.median.cost, 2), f(r.median.seconds), f(r.median.turns), f(r.median.lines)]);
  const all = [['caso', 'versão', 'passou', 'US$', 's', 'turnos', 'linhas'], ...body];
  const w = all[0].map((_, i) => Math.max(...all.map((r) => r[i].length)));
  return all.map((r) => r.map((v, i) => (i < 2 ? v.padEnd(w[i]) : v.padStart(w[i]))).join('  ')).join('\n');
}

if (require.main === module) main().catch((e) => { console.error(`evals: ${e.message}`); process.exit(3); });
module.exports = { loadCases, selftest, armFromRef, checksFor, median };
