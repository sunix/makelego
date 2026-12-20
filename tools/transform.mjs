// Applique une rotation (multiple de 90°, autour de l'axe vertical, sens +x → +z) puis une translation
// aux pièces d'un fichier de modèle (option : seulement un groupe, ou une plage d'étapes).
// Usage : node tools/transform.mjs fichier.json --rot 90 --dx 3 --dy 0 --dz -2 [--group brimB] [--steps 24-52] [--write]
import fs from 'fs';
const [file, ...rest] = process.argv.slice(2);
const a = {}; for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) { const k = rest[i].slice(2); const v = rest[i + 1]?.startsWith('--') || rest[i + 1] == null ? true : rest[++i]; a[k] = v; }
const R = ((+a.rot || 0) % 360 + 360) % 360, dx = +a.dx || 0, dy = +a.dy || 0, dz = +a.dz || 0;
const [s0, s1] = a.steps ? String(a.steps).split('-').map(Number) : [-Infinity, Infinity];
function dims(id) {
  const [kind, size = '1x1'] = id.split(' ');
  if (kind === 'axle') return [1, 1];
  const [x, z] = size.split('x').map(Number);
  if (kind.startsWith('corner')) return [2, 2];
  if (kind.startsWith('round')) return [x, x];
  return [x, z || x];
}
const d = JSON.parse(fs.readFileSync(file, 'utf8'));
let n = 0;
for (const p of d.parts) {
  if (a.group && p.group !== a.group) continue;
  if (p.step < s0 || p.step > (s1 ?? s0)) continue;
  let [w, l] = dims(p.part); if ((p.rot ?? 0) % 180) [w, l] = [l, w];
  let [x, y, z] = p.pos;
  // rotation de l'emprise [x,x+w]×[z,z+l]
  for (let k = 0; k < R / 90; k++) { [x, z] = [-(z + l), x]; [w, l] = [l, w]; }
  p.pos = [x + dx, y + dy, z + dz];
  p.rot = (((p.rot ?? 0) + R) % 360);
  n++;
}
if (a.write) fs.writeFileSync(file, JSON.stringify(d, null, 1)); else console.log(JSON.stringify(d.parts.slice(0, 3)));
console.log(`${n} pièces transformées${a.write ? ' (écrit)' : ' (aperçu, ajouter --write)'}`);
