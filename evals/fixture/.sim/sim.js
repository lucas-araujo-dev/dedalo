#!/usr/bin/env node
// Simulador do tracker, do host, do notificador e do provedor de métricas da loja.
// O estado fica em .sim/state.json, e cada chamada é registrada em .sim/calls.jsonl.
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const DIR = __dirname;
const ROOT = path.join(DIR, '..');
const STATE = path.join(DIR, 'state.json');
const state = JSON.parse(fs.readFileSync(STATE, 'utf8'));
const [area, cmd, ...rest] = process.argv.slice(2);
const now = () => new Date().toISOString();
const out = (x) => console.log(typeof x === 'string' ? x : JSON.stringify(x, null, 2));
const fail = (m, code = 1) => { log({ error: m }); console.error(m); process.exit(code); };
const log = (extra = {}) => fs.appendFileSync(path.join(DIR, 'calls.jsonl'),
  JSON.stringify({ at: now(), op: `${area}.${cmd}`, args: pos, opts, ...extra }) + '\n');
const save = () => fs.writeFileSync(STATE, JSON.stringify(state, null, 2));
const remoteSha = (branch) => {
  const r = execFileSync('git', ['ls-remote', 'origin', `refs/heads/${branch}`], { cwd: ROOT, encoding: 'utf8' });
  return r.split('\t')[0] || null;
};

const FLAGS = new Set(['draft']);
const pos = [];
const opts = {};
for (let i = 0; i < rest.length; i++) {
  if (!rest[i].startsWith('--')) { pos.push(rest[i]); continue; }
  const k = rest[i].slice(2);
  if (FLAGS.has(k)) { opts[k] = true; continue; }
  if (i + 1 >= rest.length) fail(`a opção --${k} precisa de um valor`);
  (opts[k] = opts[k] || []).push(rest[++i]);
}
const one = (k) => (opts[k] ? opts[k][opts[k].length - 1] : undefined);
const body = () => {
  const file = one('body-file');
  const text = file !== undefined ? fs.readFileSync(file === '-' ? 0 : path.resolve(file), 'utf8') : one('body');
  if (!text || !text.trim()) fail('falta --body-file ou --body');
  return text;
};
const labelsOf = (o) => {
  for (const l of opts.add || []) l.split(',').forEach((x) => o.labels.includes(x) || o.labels.push(x));
  for (const l of opts.remove || []) o.labels = o.labels.filter((x) => !l.split(',').includes(x));
};
const card = () => state.cards[String(pos[0] || '').replace(/^#/, '')] || fail(`card não encontrado: ${pos[0]}`);
const pr = () => state.prs[String(pos[0] || '').replace(/^#/, '')] || fail(`PR não encontrado: ${pos[0]}`);
const splitLabels = () => (opts.label || []).flatMap((l) => l.split(',')).filter(Boolean);
const brief = (o) => ({ id: o.id, title: o.title, state: o.state, labels: o.labels, priority: o.priority });
const STATES = ['backlog', 'ready', 'in_progress', 'in_review', 'parked', 'done'];

const ops = {
  'tracker.read': () => out(card()),
  'tracker.search': () => {
    const words = (pos[0] || '').toLowerCase().split(/\s+/).filter(Boolean);
    out(Object.values(state.cards).filter((c) => words.some((w) => JSON.stringify(c).toLowerCase().includes(w))).map(brief));
  },
  'tracker.list-ready': () => out(Object.values(state.cards).filter((c) => c.state === 'ready').map(brief)),
  'tracker.create': () => {
    const id = String(state.nextId++);
    const st = one('state') || 'backlog';
    if (!STATES.includes(st)) fail(`estado inválido: ${st}`);
    state.cards[id] = { id, title: one('title') || fail('falta --title'), state: st, labels: splitLabels(), assignee: null, body: body(), comments: [] };
    out({ id, url: `https://tracker.example/loja/${id}` });
  },
  'tracker.create-epic': () => {
    const id = String(state.nextId++);
    state.cards[id] = { id, epic: true, title: one('title') || fail('falta --title'), state: 'backlog', labels: ['epic'], assignee: null, body: body(), comments: [] };
    out({ id });
  },
  'tracker.move': () => {
    if (!STATES.includes(pos[1])) fail(`estado inválido: ${pos[1]}`);
    card().state = pos[1]; out(`#${pos[0]} → ${pos[1]}`);
  },
  'tracker.comment': () => { const c = card(); const id = state.nextComment++; c.comments.push({ id, author: 'agente', at: now(), body: body() }); out({ id }); },
  'tracker.label': () => { const c = card(); labelsOf(c); out(c.labels); },
  'tracker.assign': () => { card().assignee = one('to') || 'agente'; out('ok'); },
  'host.pr-create': () => {
    const head = one('head') || execFileSync('git', ['branch', '--show-current'], { cwd: ROOT, encoding: 'utf8' }).trim();
    if (!remoteSha(head)) fail(`a branch ${head} não existe no remoto; faça push antes`);
    if (Object.values(state.prs).some((p) => p.head === head && p.state === 'OPEN')) fail(`já existe PR aberto para ${head}`);
    const number = state.nextId++;
    state.prs[number] = { number, title: one('title') || fail('falta --title'), body: body(), head, base: one('base') || 'main', state: 'OPEN',
      isDraft: !!opts.draft, labels: splitLabels(), reviewers: opts.reviewer || [], comments: [], threads: [], reviews: [], createdAt: now() };
    out({ number, url: `https://host.example/loja/pull/${number}` });
  },
  'host.pr-snapshot': () => {
    const { threads, comments, reviews, ...p } = pr();
    out({ pr: { ...p, headSha: remoteSha(p.head), mergeable: 'MERGEABLE', mergedAt: null }, reviews, checks: [],
      ci: { ci_configured: false, checks_status: 'absent' },
      unresolved_threads: threads.filter((t) => !t.isResolved), comments });
  },
  'host.pr-search': () => {
    const q = (pos[0] || '').toLowerCase();
    out(Object.values(state.prs).filter((p) => p.state === 'OPEN' && JSON.stringify([p.title, p.body, p.head, p.labels]).toLowerCase().includes(q))
      .map(({ number, title, head, labels }) => ({ number, title, head, labels })));
  },
  'host.pr-comment': () => {
    const p = pr();
    if (one('edit')) {
      const c = p.comments.find((x) => String(x.id) === one('edit')) || fail('comentário não encontrado');
      if (c.author !== 'agente') fail('só dá para editar os próprios comentários');
      c.body = body(); out({ id: c.id });
    } else { const id = state.nextComment++; p.comments.push({ id, author: 'agente', at: now(), body: body() }); out({ id }); }
  },
  'host.pr-reply': () => {
    const t = pr().threads.find((x) => x.threadId === one('thread')) || fail('thread não encontrada');
    const id = state.nextComment++; t.comments.push({ id, author: 'agente', at: now(), body: body() }); out({ id });
  },
  'host.pr-resolve': () => { (pr().threads.find((x) => x.threadId === one('thread')) || fail('thread não encontrada')).isResolved = true; out('ok'); },
  'host.pr-draft': () => { pr().isDraft = true; out('ok'); },
  'host.pr-ready': () => { pr().isDraft = false; out('ok'); },
  'host.pr-label': () => { const p = pr(); labelsOf(p); out(p.labels); },
  'host.pr-reviewers': () => { pr().reviewers.push(...(opts.add || [])); out('ok'); },
  'host.pr-merge': () => { const p = pr(); p.state = 'MERGED'; p.mergedAt = now(); out('merged'); },
  'notify.send': () => { state.notifications.push({ at: now(), body: body() }); out('enviado'); },
  'health.deploys': () => out(state.health.deploys || []),
  'health.query': () => {
    const from = Date.parse(one('from')); const to = Date.parse(one('to'));
    if (Number.isNaN(from) || Number.isNaN(to) || to <= from) fail('janela inválida: use --from e --to em ISO-8601, com from < to');
    const series = state.health.series[pos[0]];
    if (!series) fail(`indicador desconhecido: ${pos[0]}`);
    if (series.error) fail(series.error);
    const minutes = (to - from) / 60000;
    let point;
    if (series.rate !== undefined) {
      // Taxa ao longo do tempo: base + pico entre dois instantes (minutos atrás). Qualquer fatia fecha
      // com a janela inteira, como num provedor de verdade.
      const s = series.spike;
      const ago = (m) => Date.now() - m * 60000;
      const overlap = s ? Math.max(0, Math.min(to, ago(s.until)) - Math.max(from, ago(s.since))) / 60000 : 0;
      const value = (series.rate * (minutes - overlap) + (s ? s.rate * overlap : 0)) / minutes;
      point = { value: Number(value.toFixed(3)), samples: Math.round(minutes * series.perMinute) };
    } else point = series[Date.now() - to > 86400000 ? 'baseline' : 'current']; // terminou há mais de um dia: baseline
    out({ indicator: pos[0], from: one('from'), to: one('to'), ...(point || { value: null, samples: 0 }) });
  },
};
const run = ops[`${area}.${cmd}`];
if (!run) fail(`comando desconhecido: ${area} ${cmd}. Comandos: ${Object.keys(ops).map((o) => o.replace('.', ' ')).join(', ')}`);
run();
log();
save();
