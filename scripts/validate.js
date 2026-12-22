#!/usr/bin/env node
// Valida as skills antes de publicar (roda em `npm test` e `prepublishOnly`). Zero dependências.
// Verifica: frontmatter presente; name = pasta e no formato do padrão Agent Skills;
// description e compatibility dentro dos limites e entre aspas quando contêm ": "
// (YAML estrito); metadata.version = versão do package.json; referências a
// references/ e scripts/ apontam para arquivos que existem.
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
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

  if (!/^\s*framework:\s*['"]?kalibr/m.test(fm)) err(name, 'metadata.framework: kalibr ausente (usado pelo instalador)');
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

if (errors.length) {
  console.error(`✗ ${errors.length} problema(s):\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(`✓ ${dirs.length} skills válidas (versão ${PKG.version})`);
