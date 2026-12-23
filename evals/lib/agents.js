// Como chamar um agente em modo não interativo. "claude" vem pronto; os outros usam --agent-cmd.
'use strict';
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

/** Encerra o grupo de processos inteiro no timeout: o agente abre shells e testes por baixo. */
function launch(cmd, args, { cwd, env, input, timeoutMs, logFile }) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd, env, detached: true, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = ''; let stderr = ''; let timedOut = false;
    const kill = (sig) => { try { process.kill(-child.pid, sig); } catch { /* já saiu */ } };
    const timer = setTimeout(() => { timedOut = true; kill('SIGTERM'); setTimeout(() => kill('SIGKILL'), 5000).unref(); }, timeoutMs);
    const onExit = () => kill('SIGKILL');
    process.once('exit', onExit);
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.stdin.on('error', () => {});
    child.stdin.end(input || '');
    const done = (code, error) => {
      clearTimeout(timer); process.removeListener('exit', onExit);
      fs.writeFileSync(logFile, `${stdout}\n--- stderr\n${stderr}`);
      resolve({ code, stdout, stderr, timedOut, error });
    };
    child.on('error', (e) => done(null, e.message));
    child.on('close', (code) => done(code));
  });
}

async function claude(prompt, o) {
  const args = ['-p', '--output-format', 'stream-json', '--verbose', '--no-session-persistence',
    // Sem as configurações, os hooks, as memórias e os MCPs da pessoa: só o que está no repo do caso.
    '--setting-sources', 'project', '--strict-mcp-config', '--permission-mode', 'acceptEdits',
    '--allowedTools', 'Bash,Read,Write,Edit,Glob,Grep,Skill,Task,Agent,TodoWrite',
    '--disallowedTools', 'WebFetch,WebSearch', '--max-budget-usd', String(o.maxCost)];
  if (o.model) args.push('--model', o.model);
  const r = await launch('claude', args, { ...o, input: prompt });
  const lines = r.stdout.split('\n').filter((l) => l.startsWith('{')).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
  const end = lines.filter((l) => l.type === 'result').pop();
  const model = (lines.find((l) => l.type === 'system' && l.subtype === 'init') || {}).model;
  let error = r.error || (r.timedOut ? 'tempo esgotado' : null);
  if (!error && !end) error = `o claude saiu com ${r.code} sem resultado: ${r.stderr.slice(-300)}`;
  if (!error && end.is_error) error = `${end.subtype}: ${String(end.result || '').slice(0, 300)}`;
  return { final: (end && end.result) || '', cost: end && end.total_cost_usd, turns: end && end.num_turns, model, error };
}

/** Comando livre. Recebe o prompt por stdin e em {prompt_file}; a resposta final é {final_file} ou o stdout. */
async function custom(prompt, o) {
  const promptFile = path.join(o.outDir, 'prompt.txt');
  const finalFile = path.join(o.outDir, 'agent-final.txt');
  fs.writeFileSync(promptFile, prompt);
  const q = (s) => `'${s.replace(/'/g, "'\\''")}'`;
  const cmd = o.agentCmd.replace(/\{(prompt_file|final_file|dir)\}/g, (_, k) => q({ prompt_file: promptFile, final_file: finalFile, dir: o.cwd }[k]));
  const r = await launch('bash', ['-c', cmd], { ...o, input: prompt });
  const error = r.error || (r.timedOut ? 'tempo esgotado' : r.code !== 0 ? `o comando saiu com ${r.code}: ${r.stderr.slice(-300)}` : null);
  return { final: fs.existsSync(finalFile) ? fs.readFileSync(finalFile, 'utf8') : r.stdout, error };
}

module.exports = { claude, custom };
