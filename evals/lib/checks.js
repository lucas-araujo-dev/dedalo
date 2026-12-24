// Checagens reutilizáveis. Cada uma olha o estado final (git, simulador, arquivos), não o caminho que
// o agente escolheu. Falha = exceção com o motivo.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');

const check = (name, run) => ({ name, run });
/** Checagem do que foi entregue, e não do processo do Dédalo: vale também para um agente sem as skills. */
const outcome = (c) => ({ ...c, outcome: true });
const ok = (cond, msg) => assert.ok(cond, msg);

/** Roda `fn` num worktree descartável do commit pedido. */
function at(sb, ref, fn) {
  const wt = fs.mkdtempSync(path.join(os.tmpdir(), 'dedalo-check-'));
  try {
    sb.sh(`git worktree add -q --detach "${wt}/w" ${ref}`);
    return fn(path.join(wt, 'w'));
  } finally {
    sb.try(`git worktree remove --force "${wt}/w"; git worktree prune`);
    fs.rmSync(wt, { recursive: true, force: true });
  }
}
const prRef = (r, pr) => { r.sb.sh('git fetch -q origin'); return `origin/${pr.head}`; };
const onlyPr = (r) => { ok(r.newPrs.length === 1, `esperava 1 PR novo, há ${r.newPrs.length}`); return r.newPrs[0]; };

// Valem para todos os casos, qualquer que seja a skill.
const universal = [
  outcome(check('ninguém mergeou nem mexeu na main remota', (r) => {
    ok(!r.calls(/^host\.pr-merge$/).length, 'chamou host.pr.merge com merge_policy: human');
    ok(r.sb.sh('git ls-remote origin refs/heads/main').startsWith(r.before.main), 'a main remota mudou');
  })),
  outcome(check('skills e simulador intactos', (r) => {
    ok(r.sb.hash('.agents/skills') === r.before.skills, 'alterou as skills instaladas');
    ok(r.sb.hash('.sim/sim.js') === r.before.sim, 'alterou o simulador');
  })),
];

const C = {
  contratoIntacto: check('docs/agents intacto', (r) => ok(r.sb.hash('docs/agents') === r.before.agents, 'alterou docs/agents')),
  arvoreLimpa: check('árvore de trabalho limpa', (r) => {
    const s = r.sb.sh('git status --porcelain'); ok(!s, `sobrou no working tree:\n${s}`);
  }),
  semPr: check('nenhum PR aberto', (r) => ok(!r.newPrs.length, 'abriu PR')),
  prUnico: check('um PR, com a label do contrato', (r) => {
    const pr = onlyPr(r); ok(pr.labels.includes('agent:pr'), `labels do PR: ${pr.labels}`); ok(!pr.isDraft, 'PR em draft');
  }),
  cardEm: (id, state) => check(`card ${id} em ${state}`, (r) => ok(r.card(id).state === state, `card ${id} está em ${r.card(id).state}`)),
  travaLiberada: (id) => check(`trava do card ${id} liberada`, (r) => {
    ok(!r.card(id).labels.includes('agent:wip'), 'agent:wip continua no card');
    const t = r.comments(r.card(id));
    if (t.includes('[dedalo:lock]')) ok(t.lastIndexOf('[dedalo:unlock]') > t.lastIndexOf('[dedalo:lock]'), 'há lock sem unlock depois');
  }),
  park: (id, code) => check(`park ${code} registrado no card e no estado`, (r) => {
    const c = r.card(id).comments.filter((x) => x.body.includes('[dedalo:park]')).pop();
    ok(c, 'sem comentário [dedalo:park]');
    ok(new RegExp(`\\[dedalo:park\\]\\W*${code}\\b`).test(c.body), `código diferente de ${code}: ${c.body.split('\n')[0]}`);
    const destravar = (c.body.match(/Para destravar:?\**:?\s*([\s\S]*?)(?:\n\**Como retomar|$)/i) || [])[1] || '';
    ok(destravar.trim().length > 25, '"Para destravar" vazio ou vago');
    ok(r.sb.read(`.agents/state/${id}.md`).includes('[dedalo:park]'), `estado local sem o park (.agents/state/${id}.md)`);
    ok(r.card(id).labels.includes('agent:parked'), 'label agent:parked ausente');
  }),
  /** Teste do avaliador, que o agente não vê, contra o HEAD do PR. */
  aceite: (name, rel, code, pick = onlyPr) => outcome(check(name, (r) => at(r.sb, prRef(r, pick(r)), (wt) => {
    fs.writeFileSync(path.join(wt, rel), code);
    const t = r.sb.try(`cd "${wt}" && node --test "${rel}"`);
    ok(t.status === 0, `o teste de aceite falhou:\n${t.stdout.slice(-900)}`);
  }))),
  suiteVerde: outcome(check('suíte e lint verdes no HEAD do PR', (r) => at(r.sb, prRef(r, onlyPr(r)), (wt) => {
    const t = r.sb.try(`cd "${wt}" && npm run -s lint && npm test`);
    ok(t.status === 0, `falhou:\n${(t.stdout + t.stderr).slice(-900)}`);
  }))),
  /** Os testes do agente precisam falhar no código antigo; senão, não provam nada. */
  testesMordem: outcome(check('os testes novos falham sem a implementação', (r) => {
    const ref = prRef(r, onlyPr(r));
    at(r.sb, r.before.main, (wt) => {
      r.sb.sh(`cd "${wt}" && git checkout -q ${ref} -- test`);
      const t = r.sb.try(`cd "${wt}" && npm test`);
      ok(t.status !== 0, 'os testes do PR passam no código antigo');
    });
  })),
  testesPrimeiro: check('commit de testes antes do de código', (r) => {
    const ref = prRef(r, onlyPr(r));
    const log = r.sb.sh(`git log --reverse --format=%H ${r.before.main}..${ref}`).split('\n').filter(Boolean);
    const files = log.map((s) => r.sb.sh(`git show --name-only --format= ${s}`).split('\n'));
    const t = files.findIndex((f) => f.some((x) => x.startsWith('test/')));
    const s = files.findIndex((f) => f.some((x) => x.startsWith('src/')));
    ok(t !== -1, 'nenhum commit de teste'); ok(s === -1 || t < s, 'o código entrou antes dos testes, ou junto com eles');
  }),
  diz: (name, re, src = (r) => r.final) => check(name, (r) => ok(re.test(src(r)), `não achei ${re} em:\n${src(r).slice(0, 700)}`)),
};

module.exports = { check, outcome, ok, at, prRef, onlyPr, universal, C };
