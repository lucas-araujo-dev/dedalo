#!/usr/bin/env node
// dedalo — instalador das Agent Skills. Zero dependências, Node >= 18, Linux/macOS/Windows.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const PKG_ROOT = path.resolve(__dirname, '..');
const SKILLS_SRC = path.join(PKG_ROOT, 'skills');
const PKG = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8'));
const CMD = `npx ${PKG.name}`; // como rodar sem instalar (pacote com escopo)
const MARKER = /^\s*framework:\s*['"]?dedalo['"]?\s*$/m;

// Diretórios de skills por alvo. "agents" é o padrão aberto, lido por Codex, Cursor e a maioria dos agentes.
const TARGETS = {
  agents: { project: '.agents/skills', global: path.join(os.homedir(), '.agents', 'skills') },
  claude: { project: '.claude/skills', global: path.join(os.homedir(), '.claude', 'skills') },
};
// Codex e Cursor leem a pasta do padrão aberto. Uma cópia própria para cada um duplicaria as skills.
const ALIASES = { codex: 'agents', cursor: 'agents' };

const HELP = `Dédalo ${PKG.version}: Agent Skills para o ciclo de desenvolvimento

Uso:
  ${CMD} install [opções]     instala as skills (alias: add)
  ${CMD} update [opções]      atualiza skills do Dédalo já instaladas
  ${CMD} uninstall --yes      remove as skills do Dédalo (alias: remove)
  ${CMD} list [opções]        mostra o que está instalado e a versão
  ${CMD} skills               lista as skills do pacote

Opções:
  --agent <alvo>    claude (.claude/skills) | codex | cursor | agents (.agents/skills)
                    | all. Pode repetir ou separar por vírgula. Sem ela, install detecta
                    os alvos; update, list e uninstall usam as pastas que já têm o Dédalo
  --all             o mesmo que --agent all
  --scope <onde>    project (padrão: pasta atual) | global (diretório do usuário)
  --dir <caminho>   diretório de skills arbitrário (substitui --agent)
  -g, --global      o mesmo que --scope global
  --only <a,b>      só estas skills
  --link            symlink para o pacote em vez de cópia (exige pacote instalado, não npx)
  --force           com install, substitui skills do Dédalo já existentes
  --dry-run         mostra o plano sem alterar nada
  --yes             não pergunta (install) e confirma a remoção (uninstall)
  -h, --help | -v, --version

Exemplos:
  ${CMD} install                       # detecta os alvos no projeto atual
  ${CMD} install --agent claude        # só Claude Code
  ${CMD} install --agent codex,cursor  # .agents/skills
  ${CMD} install -g --agent claude     # só para você, no Claude Code
  ${CMD} install --dir ./tools/skills  # pasta própria (registre como skills_dir)

Alternativa pelo ecossistema aberto:  npm i -D ${PKG.name} && npx skills sync -y
`;

function parseArgs(argv) {
  const o = { cmd: null, agents: [], dir: null, global: false, only: null, link: false, force: false, dryRun: false, yes: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('-')) fail(`opção ${a} precisa de um valor`);
      return v;
    };
    switch (a) {
      case '--agent': case '-a': o.agents.push(...val().split(',')); break;
      case '--dir': o.dir = val(); break;
      case '--global': case '-g': o.global = true; break;
      case '--scope': {
        const scope = val();
        if (!['project', 'global'].includes(scope)) fail(`escopo desconhecido: ${scope}. Use: project, global`);
        o.global = scope === 'global';
        break;
      }
      case '--all': o.agents.push('all'); break;
      case '--only': o.only = val().split(',').map((s) => s.trim()).filter(Boolean); break;
      case '--link': o.link = true; break;
      case '--force': o.force = true; break;
      case '--dry-run': o.dryRun = true; break;
      case '--yes': case '-y': o.yes = true; break;
      case '--help': case '-h': o.cmd = 'help'; break;
      case '--version': case '-v': o.cmd = 'version'; break;
      default:
        if (a.startsWith('-')) fail(`opção desconhecida: ${a}`);
        if (o.cmd) fail(`argumento inesperado: ${a}`);
        o.cmd = a;
    }
  }
  return o;
}

function fail(msg) {
  console.error(`dedalo: ${msg}\nUse "${CMD} --help".`);
  process.exit(1);
}

function packageSkills() {
  return fs.readdirSync(SKILLS_SRC, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(SKILLS_SRC, d.name, 'SKILL.md')))
    .map((d) => d.name)
    .sort();
}

function selectedSkills(o) {
  const all = packageSkills();
  if (!o.only) return all;
  const unknown = o.only.filter((s) => !all.includes(s));
  if (unknown.length) fail(`skill(s) inexistente(s): ${unknown.join(', ')}. Disponíveis: ${all.join(', ')}`);
  return o.only;
}

function targetDirs(o) {
  if (o.dir) return [path.resolve(o.dir)];
  const names = o.agents.length ? o.agents : detectTargets(o);
  const expanded = [...new Set(names.flatMap((n) => (n === 'all' ? Object.keys(TARGETS) : [ALIASES[n] || n])))];
  return expanded.map((n) => {
    const t = TARGETS[n];
    if (!t) fail(`alvo desconhecido: ${n}. Use: ${[...Object.keys(TARGETS), ...Object.keys(ALIASES)].join(', ')}, all, ou --dir <caminho>`);
    return o.global ? t.global : path.resolve(process.cwd(), t.project);
  });
}

/**
 * .agents/skills sempre entra. O Claude Code só lê .claude/skills, então ele só fica de fora
 * quando há sinal de Cursor e nenhum de Claude: ficar de fora por engano esconde as skills.
 */
function detectTargets(o) {
  const root = o.global ? os.homedir() : process.cwd();
  const has = (p) => exists(path.join(root, p));
  const claude = has('.claude') || has('CLAUDE.md') || !has('.cursor');
  return claude ? ['agents', 'claude'] : ['agents'];
}

/** Só pergunta a quem está num terminal. Agente e CI seguem com os alvos detectados. */
function confirmTargets(o) {
  if (o.dir || o.agents.length || o.yes || o.dryRun || !process.stdin.isTTY || !process.stdout.isTTY) return Promise.resolve(true);
  const rl = require('readline').createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(`Instalar em:\n${targetDirs(o).map((d) => `  - ${d}`).join('\n')}\nContinuar? [S/n] `, (a) => {
      rl.close();
      resolve(!/^n/i.test(a.trim()));
    });
  });
}

/** Sem --agent nem --dir: toda pasta padrão que já tem skill do Dédalo. Pasta que é link para outra conta uma vez. */
function installedDirs(o) {
  if (o.dir || o.agents.length) return targetDirs(o);
  const seen = new Set();
  const found = targetDirs({ ...o, agents: ['all'] }).filter((base) => {
    if (!packageSkills().some((s) => isDedalo(path.join(base, s)))) return false;
    const real = fs.realpathSync(base);
    return !seen.has(real) && seen.add(real);
  });
  return found.length ? found : targetDirs(o);
}

function skillVersion(dir) {
  try {
    const txt = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8');
    const m = txt.match(/^\s*version:\s*['"]?([^'"\s]+)['"]?\s*$/m);
    return m ? m[1] : '?';
  } catch { return null; }
}

function isDedalo(dir) {
  try { return MARKER.test(fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8')); } catch { return false; }
}

function exists(p) {
  try { fs.lstatSync(p); return true; } catch { return false; }
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d);
    else if (e.isFile()) {
      fs.copyFileSync(s, d);
      if (process.platform !== 'win32' && e.name.endsWith('.sh')) fs.chmodSync(d, 0o755);
    }
  }
}

function removeDir(p) {
  const st = fs.lstatSync(p);
  if (st.isSymbolicLink()) fs.unlinkSync(p);
  else fs.rmSync(p, { recursive: true, force: true });
}

function runningFromNpxCache() {
  return /[\\/]_npx[\\/]/.test(PKG_ROOT);
}

function install(o, { update = false } = {}) {
  if (o.link && runningFromNpxCache()) {
    fail(`--link não funciona via npx: o cache do npx é temporário. Instale o pacote (npm i -D ${PKG.name} ou npm i -g ${PKG.name}) ou use cópia.`);
  }
  const skills = selectedSkills(o);
  const dirs = update ? installedDirs(o) : targetDirs(o);
  const auto = update && !o.dir && !o.agents.length;
  const [main] = targetDirs(o);
  let changed = 0;
  for (const base of dirs) {
    console.log(`\n${base}`);
    if (!o.dryRun && !update) fs.mkdirSync(base, { recursive: true });
    for (const name of skills) {
      const dst = path.join(base, name);
      const src = path.join(SKILLS_SRC, name);
      const present = exists(dst);
      let action;
      if (present && !isDedalo(dst)) {
        console.log(`  ! ${name}: já existe uma skill com este nome que não é do Dédalo; não toco nela`);
        continue;
      } else if (present && !(update || o.force)) {
        console.log(`  = ${name} (${skillVersion(dst)}) já instalada; use "update" ou --force`);
        continue;
      } else if (!present && update) {
        continue; // update só mexe no que já está instalado
      } else if (auto && base !== main && fs.lstatSync(dst).isSymbolicLink()) {
        console.log(`  = ${name}: é um link, acompanha a pasta de origem`);
        continue;
      } else {
        action = present ? `atualizada ${skillVersion(dst)} → ${PKG.version}` : `instalada ${PKG.version}`;
      }
      if (!o.dryRun) {
        if (present) removeDir(dst);
        if (o.link) fs.symlinkSync(src, dst, process.platform === 'win32' ? 'junction' : 'dir');
        else copyDir(src, dst);
      }
      changed++;
      console.log(`  + ${name}: ${action}${o.link ? ' (link)' : ''}${o.dryRun ? ' [dry-run]' : ''}`);
    }
  }
  if (update && changed > 0) {
    // update não instala o que falta; sem este aviso, uma skill nova do pacote passa despercebida.
    const missing = skills.filter((s) => dirs.some((d) => !exists(path.join(d, s)) && skills.some((x) => isDedalo(path.join(d, x)))));
    if (missing.length) console.log(`\nNo pacote e ainda não instalada(s): ${missing.join(', ')}. Para incluir, rode "${CMD} install" com os mesmos destinos.`);
    console.log('\nSe docs/agents/workflow.md ainda tem contract_version: 1, peça ao seu agente: "atualiza a configuração do Dédalo".');
  }
  if (update && changed === 0) console.log(`\nNada para atualizar. Instale primeiro com "${CMD} install".`);
  if (!update && changed > 0 && !o.dryRun) {
    const rel = dirs.map((d) => path.relative(process.cwd(), d) || '.').join(', ');
    console.log(`
Próximos passos:
  1. No seu agente, peça: "configura o Dédalo neste repo" (skill setup-project).
  2. ${o.global ? 'Instalação global: cada pessoa do time instala a sua.' : `Versione ${rel}; o skills_dir do setup é ${path.relative(process.cwd(), main)}.`}
  3. Skills não apareceram? Abra uma sessão nova do agente (no Claude Code, /reload-skills também serve).`);
  }
}

function uninstall(o) {
  const skills = selectedSkills(o);
  const dirs = installedDirs(o);
  const plan = [];
  for (const base of dirs) {
    for (const name of skills) {
      const dst = path.join(base, name);
      if (exists(dst) && isDedalo(dst)) plan.push(dst);
    }
  }
  if (!plan.length) return console.log('Nenhuma skill do Dédalo encontrada nos destinos.');
  console.log(`Remover ${plan.length} skill(s):\n${plan.map((p) => `  - ${p}`).join('\n')}`);
  if (o.dryRun) return console.log('[dry-run] nada removido.');
  if (!o.yes) return console.log('\nConfirme com --yes. (Edições locais nessas pastas serão perdidas.)');
  plan.forEach(removeDir);
  console.log('Removidas. docs/agents/ e instructions.md do projeto não foram tocados.');
}

function list(o) {
  const skills = packageSkills();
  for (const base of installedDirs(o)) {
    console.log(`\n${base}`);
    for (const name of skills) {
      const dst = path.join(base, name);
      if (!exists(dst)) console.log(`  · ${name}: não instalada`);
      else if (!isDedalo(dst)) console.log(`  ! ${name}: outra skill com o mesmo nome`);
      else {
        const v = skillVersion(dst);
        const link = fs.lstatSync(dst).isSymbolicLink() ? ' (link)' : '';
        console.log(`  ✓ ${name}: ${v}${link}${v !== PKG.version ? `  (pacote: ${PKG.version}; rode "update")` : ''}`);
      }
    }
  }
}

const o = parseArgs(process.argv.slice(2));
switch (o.cmd) {
  case null: case 'help': console.log(HELP); break;
  case 'version': console.log(PKG.version); break;
  case 'install': case 'add':
    confirmTargets(o).then((ok) => (ok ? install(o) : console.log('Nada instalado. Escolha os alvos com --agent.')));
    break;
  case 'update': install(o, { update: true }); break;
  case 'uninstall': case 'remove': uninstall(o); break;
  case 'list': case 'ls': list(o); break;
  case 'skills': packageSkills().forEach((s) => console.log(s)); break;
  default: fail(`comando desconhecido: ${o.cmd}`);
}
