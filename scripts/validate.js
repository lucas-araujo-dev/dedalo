#!/usr/bin/env node
// Valida as skills antes de publicar (roda em `npm test` e `prepublishOnly`). Zero dependências.
// Verifica: frontmatter presente; name = pasta e no formato do padrão Agent Skills;
// description e compatibility dentro dos limites e entre aspas quando contêm ": "
// (YAML estrito); metadata.version = versão do package.json; referências a
// references/ e scripts/ apontam para arquivos que existem.
// Contrato: templates completos e com {{...}} bem formados; nenhum {{ fora de código nas
// skills; toda operação e label citada nas skills está declarada nos templates.
// Contratos (templates/contracts/): used_by bate com quem cita cada um; o índice do workflow.md
// lista todos; e nenhum SKILL.md repete texto que pertence a um contrato.
// Uso: validate.js [raiz do pacote]
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const SKILLS = path.join(ROOT, 'skills');
const errors = [];
const err = (skill, msg) => errors.push(`${skill}: ${msg}`);

function scalar(fm, key) {
  const m = fm.match(new RegExp(`^${key}:\\s*(.*)$`, 'm'));
  if (!m) return null;
  const raw = m[1].trim();
  if (raw.startsWith("'")) return { raw, value: raw.slice(1, -1).replace(/''/g, "'"), quoted: true };
  if (raw.startsWith('"')) return { raw, value: JSON.parse(raw), quoted: true };
  return { raw, value: raw, quoted: false };
}

const dirs = fs.readdirSync(SKILLS, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
for (const name of dirs) {
  const file = path.join(SKILLS, name, 'SKILL.md');
  if (!fs.existsSync(file)) { err(name, 'SKILL.md ausente'); continue; }
  const txt = fs.readFileSync(file, 'utf8');
  const fmMatch = txt.match(/^---\n([\s\S]*?)\n---\n/);
  if (!fmMatch) { err(name, 'frontmatter ausente'); continue; }
  const fm = fmMatch[1];

  const n = scalar(fm, 'name');
  if (!n || n.value !== name) err(name, `name (${n && n.value}) difere da pasta`);
  if (n && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(n.value)) err(name, 'name fora do formato kebab-case');
  if (n && n.value.length > 64) err(name, 'name com mais de 64 caracteres');

  for (const [key, max, required] of [['description', 1024, true], ['compatibility', 500, false]]) {
    const s = scalar(fm, key);
    if (!s) { if (required) err(name, `${key} ausente`); continue; }
    if (!s.value) err(name, `${key} vazio`);
    if (s.value.length > max) err(name, `${key} com ${s.value.length} caracteres (máx. ${max})`);
    if (!s.quoted && /: |\s#/.test(s.value)) err(name, `${key} contém ": " ou " #" sem aspas (quebra parsers YAML estritos)`);
  }

  if (!/^\s*framework:\s*['"]?dedalo/m.test(fm)) err(name, 'metadata.framework: dedalo ausente (usado pelo instalador)');
  const v = fm.match(/^\s*version:\s*['"]?([^'"\s]+)/m);
  if (!v) err(name, 'metadata.version ausente');
  else if (v[1] !== PKG.version) err(name, `metadata.version ${v[1]} ≠ package.json ${PKG.version}`);

  const body = txt.slice(fmMatch[0].length);
  // `references/x.md` aponta para a própria skill; `outra-skill/references/x.md`, para outra.
  const refRe = /(?:\b([a-z0-9]+(?:-[a-z0-9]+)*)\/)?\b((?:references|scripts|templates)\/[\w.-]+\.\w+)/g;
  for (const [, owner, ref] of body.matchAll(refRe)) {
    const skill = owner && dirs.includes(owner) ? owner : name;
    if (!fs.existsSync(path.join(SKILLS, skill, ref))) err(name, `referência quebrada: ${owner ? owner + '/' : ''}${ref}`);
  }
}

// --- Contrato entre as skills e os templates de docs/agents/ ---
const TEMPLATES = path.join(SKILLS, 'setup-project', 'templates');
const EXPECTED = ['README.md', 'workflow.md', 'tracker.md', 'repo.md', 'review.md', 'notify.md', 'validation.md', 'observability.md', 'health.md'];
const contractsDir = path.join(TEMPLATES, 'contracts');
const CONTRACTS = fs.existsSync(contractsDir) ? fs.readdirSync(contractsDir).filter((f) => f.endsWith('.md')).sort() : [];
if (!CONTRACTS.length) err('templates/contracts', 'nenhum contrato encontrado');
const templates = {};
for (const f of [...EXPECTED, ...CONTRACTS.map((c) => `contracts/${c}`)]) {
  const label = `templates/${f}`;
  const file = path.join(TEMPLATES, f);
  if (!fs.existsSync(file)) { err(label, 'template ausente'); continue; }
  const txt = (templates[f] = fs.readFileSync(file, 'utf8'));
  if (!/^---\n[\s\S]*?\n---\n/.test(txt)) err(label, 'frontmatter ausente');
  // Sem os pares completos, qualquer {{ ou }} que sobre está quebrado.
  if (/\{\{|\}\}/.test(txt.replace(/\{\{(?:(?!\{\{|\}\})[\s\S])+\}\}/g, ''))) err(label, 'placeholder {{...}} malformado');
}

// Nomes declarados na primeira célula das linhas de tabela.
const declared = (txt, re) => new Set((txt || '').split('\n').filter((l) => l.startsWith('|'))
  .flatMap((l) => [...l.split('|')[1].matchAll(re)].map((m) => m[1])));
const OP = /`((?:tracker|host|notify|health)\.(?!md`)[a-z_.]*[a-z_])`/g; // `tracker.md` é arquivo
const LABEL = /`((?:agent|attack|type|size|risk|status):[A-Za-z-]+)`/g;
const ops = new Set(['tracker.md', 'repo.md', 'notify.md', 'health.md'].flatMap((f) => [...declared(templates[f], OP)]));
const labels = declared(templates['contracts/card.md'], LABEL).add('status:done'); // opcional, fora da tabela

const mdFiles = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? mdFiles(p) : e.name.endsWith('.md') ? [p] : [];
});
for (const file of mdFiles(SKILLS)) {
  const rel = path.relative(SKILLS, file);
  const txt = fs.readFileSync(file, 'utf8');
  for (const [, op] of txt.matchAll(OP)) if (!ops.has(op)) err(rel, `operação não declarada nos templates: ${op}`);
  for (const [, l] of txt.matchAll(LABEL)) if (!labels.has(l)) err(rel, `label não declarada em contracts/card.md: ${l}`);
  const prose = txt.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  if (!file.startsWith(TEMPLATES) && prose.includes('{{')) err(rel, 'placeholder {{ fora de código');
}

// --- Contratos compartilhados: cada regra num lugar só ---
const skillText = Object.fromEntries(dirs.map((d) => {
  const f = path.join(SKILLS, d, 'SKILL.md');
  return [d, fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''];
}));
// "Pré-requisitos" cita como `card.md`, `contracts/card.md` ou "contrato `card`".
const cites = (txt, name) => new RegExp(`contracts/${name}\\.md|contratos? \`${name}\``).test(txt)
  || (/docs\/agents\/contracts\//.test(txt) && txt.includes(`\`${name}.md\``));
// Linha comparável: sem marcação nem espaços; curtas demais coincidem por acaso.
const norm = (l) => l.replace(/[`*|>#-]/g, ' ').replace(/\s+/g, ' ').trim();
for (const file of CONTRACTS) {
  const label = `templates/contracts/${file}`;
  const txt = templates[`contracts/${file}`];
  const name = file.replace(/\.md$/, '');
  if (((txt.match(/^contract:\s*(\S+)/m) || [])[1]) !== name) err(label, 'campo contract difere do nome do arquivo');
  if (!/^version:\s*\d+\s*$/m.test(txt)) err(label, 'campo version ausente');
  const usedBy = ((txt.match(/^used_by:\s*\[(.*)\]/m) || [])[1] || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!usedBy.length) err(label, 'campo used_by ausente');
  for (const u of usedBy) if (!dirs.includes(u)) err(label, `used_by cita skill inexistente: ${u}`);
  for (const d of dirs) {
    const cited = cites(skillText[d], name);
    // O setup-project instala todos os contratos, então citá-los não significa usá-los.
    if (cited && !usedBy.includes(d) && d !== 'setup-project') err(d, `usa o contrato ${name}, mas não está em used_by`);
    if (!cited && usedBy.includes(d)) err(d, `está em used_by de ${name}, mas não cita o contrato`);
  }
  if (!(templates['workflow.md'] || '').includes(`(contracts/${file})`)) err('templates/workflow.md', `índice não lista contracts/${file}`);
  const owned = new Set(txt.split('\n').map(norm).filter((l) => l.length >= 50));
  for (const d of dirs) {
    for (const l of skillText[d].split('\n')) if (owned.has(norm(l))) err(d, `repete texto do contrato ${name}: "${norm(l).slice(0, 60)}…"`);
  }
}

if (errors.length) {
  console.error(`✗ ${errors.length} problema(s):\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(`✓ ${dirs.length} skills e ${CONTRACTS.length} contratos válidos (versão ${PKG.version})`);
