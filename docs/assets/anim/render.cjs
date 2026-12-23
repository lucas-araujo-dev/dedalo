#!/usr/bin/env node
// Gera os GIFs de docs/assets/gifs/ a partir de scenes.js.
// Uso (da raiz do repo):
//   npm i --no-save playwright-core
//   node docs/assets/anim/render.cjs                 # todas as cenas
//   node docs/assets/anim/render.cjs run-card         # uma cena
//   node docs/assets/anim/render.cjs still run-card 7 # um quadro PNG no instante 7s
// Requer Google Chrome (ou CHROME_PATH apontando para um Chromium) e ffmpeg no PATH.
'use strict';
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFileSync } = require('child_process');

let chromium;
try { ({ chromium } = require('playwright-core')); } catch {
  console.error('playwright-core não encontrado. Rode: npm i --no-save playwright-core');
  process.exit(1);
}

const HERE = __dirname;
const OUT = path.join(HERE, '..', 'gifs');
const FPS = 15;
const args = process.argv.slice(2);

(async () => {
  const launch = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' };
  const browser = await chromium.launch({ ...launch, headless: true });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(HERE, 'engine.html'));
  await page.evaluate(() => document.fonts.ready);
  const all = await page.evaluate(() => Object.keys(window.SCENES));

  if (args[0] === 'still') {
    const [, scene, t] = args;
    const file = path.join(os.tmpdir(), `${scene}-${t}.png`);
    await page.evaluate(([s, t]) => window.renderScene(s, t), [scene, parseFloat(t)]);
    await page.screenshot({ path: file });
    console.log(file);
  } else {
    for (const scene of args.length ? args : all) {
      if (!all.includes(scene)) throw new Error(`cena desconhecida: ${scene}. Cenas: ${all.join(', ')}`);
      const { duration, hold } = await page.evaluate((s) => window.sceneInfo(s), scene);
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), `dedalo-${scene}-`));
      const n = Math.ceil((duration + hold) * FPS);
      for (let i = 0; i < n; i++) {
        await page.evaluate(([s, t]) => window.renderScene(s, t), [scene, Math.min(i / FPS, duration)]);
        await page.screenshot({ path: path.join(dir, String(i).padStart(4, '0') + '.png') });
      }
      const gif = path.join(OUT, scene + '.gif');
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(dir, '%04d.png'),
        '-vf', 'split[a][b];[a]palettegen=max_colors=96:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
        '-loop', '0', gif]);
      fs.rmSync(dir, { recursive: true, force: true });
      console.log(`${path.relative(process.cwd(), gif)}  ${(fs.statSync(gif).size / 1024).toFixed(0)} KB`);
    }
  }
  await browser.close();
})().catch((e) => { console.error(e.message || e); process.exit(1); });
