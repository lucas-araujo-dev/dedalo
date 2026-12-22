#!/usr/bin/env node
// Copia a versão do package.json para metadata.version de cada SKILL.md e para o
// .claude-plugin/plugin.json. Roda sozinho no `npm version <patch|minor|major>`.
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const touched = [];

for (const name of fs.readdirSync(path.join(ROOT, 'skills'))) {
  const file = path.join(ROOT, 'skills', name, 'SKILL.md');
  if (!fs.existsSync(file)) continue;
  const txt = fs.readFileSync(file, 'utf8');
  const out = txt.replace(/^(\s*version:\s*)['"]?[^'"\s]+['"]?\s*$/m, `$1"${version}"`);
  if (out !== txt) { fs.writeFileSync(file, out); touched.push(file); }
}

const plugin = path.join(ROOT, '.claude-plugin', 'plugin.json');
if (fs.existsSync(plugin)) {
  const json = JSON.parse(fs.readFileSync(plugin, 'utf8'));
  if (json.version !== version) {
    json.version = version;
    fs.writeFileSync(plugin, JSON.stringify(json, null, 2) + '\n');
    touched.push(plugin);
  }
}

if (touched.length) {
  try { execFileSync('git', ['add', ...touched], { cwd: ROOT, stdio: 'ignore' }); } catch { /* fora de um repo git */ }
}
console.log(`versão ${version} sincronizada em ${touched.length} arquivo(s)`);
