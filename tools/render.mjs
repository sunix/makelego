// Rendu des étapes du modèle 3D en PNG (+ comparaison avec les scans).
// Usage : node tools/render.mjs --steps 1-12 --out /tmp/x [--scans dir] [--az 35 --el 32] [--size 700]
// Prérequis : le site servi sur http://127.0.0.1:8765 (python3 -m http.server 8765 dans site/)
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import fs from 'fs';
const require = createRequire('/root/.npm/_npx/e41f203b7505f1fb/node_modules/');
const { chromium } = require('playwright-core');

const args = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ')]; }));
const out = args.out || '/tmp/render'; fs.mkdirSync(out, { recursive: true });
const size = +(args.size || 700);
const url = `http://127.0.0.1:8765/tools/render.html?size=${size}${args.model ? '&model=' + args.model : ''}`;
const b = await chromium.launch({ executablePath: '/opt/google/chrome/chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: size, height: size } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto(url); await p.waitForFunction(() => window.ready, null, { timeout: 30000 }).catch(() => {});
if (errs.length) { console.log('ERREURS', errs.join('\n')); }
let steps = [];
const all = await p.evaluate(() => window.modelSteps || []);
for (const part of (args.steps || 'all').split(',')) {
  if (part === 'all') steps.push(...all);
  else if (part.includes('-')) { const [a, z] = part.split('-').map(Number); for (let i = a; i <= z; i++) steps.push(i); }
  else steps.push(+part);
}
for (const s of steps) {
  const info = await p.evaluate(([s, az, el]) => window.renderStep(s, az, el), [s, args.az ? +args.az : null, args.el ? +args.el : null]);
  const f = `${out}/r${String(s).padStart(3, '0')}.png`;
  await p.locator('canvas').screenshot({ path: f });
  if (args.scans) {
    const sc = `${args.scans}/${String(s).padStart(3, '0')}.jpg`;
    if (fs.existsSync(sc)) execFileSync('montage', [sc, f, '-tile', '2x1', '-geometry', `${size}x${size}+4+4`, `${out}/cmp${String(s).padStart(3, '0')}.jpg`]);
  }
  console.log(`étape ${s}: ${info.parts} pièces, vue az=${info.view.az} el=${info.view.el}`);
}
if (errs.length) console.log('ERREURS', errs.join('\n'));
await b.close();
