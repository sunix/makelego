// Régénère la liste des pièces (set.json → steps) à partir du modèle 3D.
// Seules les étapes présentes dans le modèle sont remplacées ; les différences avec l'inventaire actuel sont affichées.
// Usage : node tools/build-set.mjs site/data/redhat-fedora [--write]
import fs from 'fs';
import path from 'path';
import { partInfo } from '../site/js/lego3d.js';

const dir = process.argv[2];
const write = process.argv.includes('--write');
const setFile = path.join(dir, 'set.json');
const set = JSON.parse(fs.readFileSync(setFile, 'utf8'));
const mdir = path.join(dir, 'model');
const idx = JSON.parse(fs.readFileSync(path.join(mdir, 'index.json'), 'utf8'));
const byStep = {};
for (const f of idx.files) {
  const p = path.join(mdir, f);
  if (!fs.existsSync(p)) continue;
  for (const part of JSON.parse(fs.readFileSync(p, 'utf8')).parts || []) (byStep[part.step] ??= []).push(part);
}
const key = (p) => `${p.type}|${p.size}|${p.color}`;
let changed = 0, total = 0;
for (const [n, parts] of Object.entries(byStep)) {
  const m = new Map();
  for (const p of parts) {
    const { type, size } = partInfo(p.part);
    const k = key({ type, size, color: p.color });
    const cur = m.get(k) ?? { type, size, color: p.color, qty: 0 };
    cur.qty++; m.set(k, cur);
  }
  const next = [...m.values()];
  const prev = set.steps[n] ?? [];
  const a = prev.map((p) => `${p.qty} ${key(p)}`).sort().join(', ');
  const b = next.map((p) => `${p.qty} ${key(p)}`).sort().join(', ');
  if (a !== b) { changed++; console.log(`étape ${n}\n  inventaire : ${a || '—'}\n  modèle 3D  : ${b}`); }
  set.steps[n] = next;
}
for (const ps of Object.values(set.steps)) for (const p of ps) total += p.qty;
console.log(`${Object.keys(byStep).length} étapes issues du modèle, ${changed} différente(s). Total : ${total} pièces.`);
if (write) { fs.writeFileSync(setFile, JSON.stringify(set, null, 1)); console.log('set.json mis à jour'); }
