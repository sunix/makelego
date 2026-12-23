// lego3d — pièces procédurales et rendu des étapes d'un modèle
//
// Repère : x et z en tenons (1 = pas d'un tenon), y en hauteurs de plaque (brique = 3).
// Une pièce : { step, part: "brick 1x8", color: "Black", pos: [x, y, z], rot: 0|90|180|270 }
//   - "AxB" : A le long de x et B le long de z quand rot = 0.
//   - pos = coin minimal (plus petits x et z) de l'emprise APRÈS rotation, y = base de la pièce.
//   - rot tourne la pièce autour de l'axe vertical (vue de dessus, sens horaire : +x → +z).
import * as THREE from '../vendor/three/three.module.min.js';
import { mergeGeometries } from '../vendor/three/BufferGeometryUtils.js';

export const PLATE = 0.4;           // hauteur d'une plaque, en tenons
const GAP = 0.02;                   // jeu entre pièces
const STUD_R = 0.3, STUD_H = 0.18;

export const COLORS = {
  'Black': '#2a2a2f', 'Red': '#c91a09', 'Blue': '#0a57c2', 'Yellow': '#f2cd37', 'White': '#f4f4f4',
  'Green': '#237841', 'Dark Bluish Gray': '#6c6e68', 'Light Bluish Gray': '#a0a5a9', 'Tan': '#e4cd9e',
  'Dark Tan': '#958a73', 'Reddish Brown': '#582a12', 'Orange': '#fe8a18', 'Lime': '#bbe90b',
  'Dark Red': '#720e0f', 'Dark Blue': '#0a3463', 'Medium Azure': '#36aebf', 'Trans-Clear': '#eef6ff',
  'Trans-Black': '#635f52', 'Trans-Red': '#c91a09', 'Pearl Gold': '#aa7f2e', 'Flat Silver': '#898788',
  'Dark Azure': '#078bc9',
};
const TRANS = new Set(['Trans-Clear', 'Trans-Black', 'Trans-Red']);

// Correspondance avec la liste de pièces (type/size/color de set.json)
export function partInfo(id) {
  const [kind, size = ''] = id.split(' ');
  const t = {
    brick: 'Brick', plate: 'Plate', tile: 'Tile', round_brick: 'Round Brick', round_plate: 'Round Plate',
    round_plate_hole: 'Round Plate with hole', round_tile: 'Round Tile', corner_brick: 'Corner Brick',
    corner_plate: 'Corner Plate', inv_slope: 'Inverted Slope', step_plate: 'Stepped Plate', slope: 'Slope', jumper: 'Jumper Plate', axle: 'Axle',
    wedge: 'Wedge Plate', wedge_l: 'Wedge Plate Left', wedge_r: 'Wedge Plate Right', quarter_tile: 'Quarter Round Tile',
    tile_cut: 'Tile with Cutouts', round_corner: 'Round Corner Plate', round_corner_ring: 'Round Corner Plate with Cutout',
    macaroni_tile: 'Macaroni Tile', bracket: 'Bracket', curved_brick: 'Curved Brick',
  }[kind] ?? kind;
  let s = size;
  if (kind === 'axle') s = size + 'L';
  if (kind === 'bracket') s = '1x1-' + size;
  if ((kind === 'wedge_l' || kind === 'wedge_r') && size === '2x4') s = '4x2'; // biseau pointu 65426/65429
  if (kind === 'inv_slope' || kind === 'slope') { const [a, b] = size.split('x'); s = `${b}x${a}`; } // nomenclature LEGO : 2x1
  return { type: t, size: s };
}

// Inverse de partInfo : type/dimensions d'inventaire → identifiant de pièce du modèle (null si forme inconnue)
const KIND_OF = { 'Brick': 'brick', 'Plate': 'plate', 'Tile': 'tile', 'Round Brick': 'round_brick', 'Round Plate': 'round_plate',
  'Round Plate with hole': 'round_plate_hole', 'Round Tile': 'round_tile', 'Corner Brick': 'corner_brick', 'Corner Plate': 'corner_plate',
  'Inverted Slope': 'inv_slope', 'Stepped Plate': 'step_plate', 'Slope': 'slope', 'Jumper Plate': 'jumper', 'Axle': 'axle',
  'Wedge Plate': 'wedge', 'Wedge Plate Left': 'wedge_l', 'Wedge Plate Right': 'wedge_r', 'Quarter Round Tile': 'quarter_tile',
  'Tile with Cutouts': 'tile_cut', 'Round Corner Plate': 'round_corner', 'Round Corner Plate with Cutout': 'round_corner_ring',
  'Macaroni Tile': 'macaroni_tile', 'Bracket': 'bracket', 'Curved Brick': 'curved_brick' };
export function modelId(type, size = '') {
  const kind = KIND_OF[type];
  if (!kind) return null;
  let s = size;
  if (kind === 'axle') s = size.replace(/L$/, '');
  if (kind === 'bracket') s = size.replace(/^1x1-/, '');
  if ((kind === 'wedge_l' || kind === 'wedge_r') && size === '4x2') s = '2x4';
  if (kind === 'inv_slope' || kind === 'slope') { const [a, b] = size.split('x'); s = `${b}x${a}`; }
  return `${kind} ${s}`;
}

/* ---------- Définition des formes ---------- */
function rect(x0, z0, x1, z1) { return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; }
function gridStuds(a, b, skip = () => false) {
  const s = [];
  for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) if (!skip(i, j)) s.push([i + 0.5, j + 0.5]);
  return s;
}
// Arc de cercle (centre cx,cz, rayon r) de l'angle a0 à a1 (degrés, 0 = +x, 90 = +z), en n segments
function arc(cx, cz, r, a0, a1, n = 16) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const a = ((a0 + (a1 - a0) * i / n) * Math.PI) / 180; pts.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); }
  return pts;
}
// Polygones de vue de dessus des pièces spéciales (repère local, rot 0), partagés avec tools/check-collisions.py
const POLYS = {
  // biseau 2x4 (51739) : bord plein en x=0, bord court en x=2 (z 1..3) ; deux, bord plein contre bord plein, forment un hexagone
  'wedge 2x4': () => [[0, 0], [2, 1], [2, 3], [0, 4]],
  // biseaux 2x2 (24299 / 24307) : bande de 2 tenons en z 0..1, aile triangulaire en z 1..2
  'wedge_l 2x2': () => [[0, 0], [2, 0], [2, 1], [0, 2]],
  'wedge_r 2x2': () => [[0, 0], [2, 0], [2, 2], [0, 1]],
  // biseaux pointus 4x2 (65429 / 65426) : triangle rectangle, bord plein en x=0 (resp. x=2), pointe en z=0
  'wedge_l 2x4': () => [[0, 0], [0, 4], [2, 4]],
  'wedge_r 2x4': () => [[2, 0], [2, 4], [0, 4]],
  // quart de rond 1x1 (25269) : centre du quart de disque au coin (0,0)
  'quarter_tile 1x1': () => [[0, 0], ...arc(0, 0, 1, 0, 90)],
  // plaque lisse 2x2 à deux découpes (3396) : quarts de cercle de rayon 1 aux coins (0,0) et (2,2)
  'tile_cut 2x2': () => [[2, 0], ...arc(2, 2, 1, 270, 180), [0, 2], ...arc(0, 0, 1, 90, 0)],
  // plaque d'angle arrondie 3x3 (30357) : coin arrondi en (0,0), centre de l'arc au coin intérieur (3,3)
  'round_corner 3x3': () => [[3, 3], ...arc(3, 3, 3, 180, 270)],
  // la même évidée (68568) : anneau entre les rayons 2,42 et 3 autour de (3,3)
  'round_corner_ring 3x3': () => [...arc(3, 3, 3, 180, 270), ...arc(3, 3, 2.42, 270, 180)],
  // plaque lisse macaroni 2x2 (27925) : anneau entre les rayons 1 et 2 autour de (2,2)
  'macaroni_tile 2x2': () => [...arc(2, 2, 2, 180, 270), ...arc(2, 2, 1, 270, 180)],
};
export function polyOf(id) { return POLYS[id]?.(); }

// Renvoie { body: [{poly|cyl|profile...}], studs: [[x,z]], h (plaques), w, l (emprise), hole }
export function shapeOf(id) {
  const [kind, size = '1x1'] = id.split(' ');
  const dims = size.split('x').map(Number);
  const [a, b] = dims; const g = GAP;
  switch (kind) {
    case 'brick': case 'plate': case 'tile': {
      const h = kind === 'brick' ? 3 * (dims[2] || 1) : 1;
      return { w: a, l: b, h, parts: [{ poly: rect(g, g, a - g, b - g), y0: 0, y1: h }], studs: kind === 'tile' ? [] : gridStuds(a, b) };
    }
    case 'jumper':
      return { w: a, l: b, h: 1, parts: [{ poly: rect(g, g, a - g, b - g), y0: 0, y1: 1 }], studs: [[a / 2, b / 2]] };
    case 'corner_brick': case 'corner_plate': {
      const h = kind === 'corner_brick' ? 3 : 1;
      const poly = [[g, g], [2 - g, g], [2 - g, 1 - g], [1 - g, 1 - g], [1 - g, 2 - g], [g, 2 - g]];
      return { w: 2, l: 2, h, parts: [{ poly, y0: 0, y1: h }], studs: [[0.5, 0.5], [1.5, 0.5], [0.5, 1.5]] };
    }
    case 'round_brick': case 'round_plate': case 'round_tile': case 'round_plate_hole': {
      const h = kind === 'round_brick' ? 3 : 1;
      const r = a / 2 - g;
      if (a <= 2) {
        // 2x2 rond : un gros tenon central percé (trou d'axe)
        return { w: a, l: a, h, parts: [{ cyl: [a / 2, a / 2, r], y0: 0, y1: h }], studs: kind === 'round_tile' ? [] : [], bigStud: kind !== 'round_tile' ? [a / 2, a / 2, 0.62] : null };
      }
      // 4x4 rond : anneau de tenons, trou central
      const studs = gridStuds(a, a, (i, j) => ((i === 0 || i === a - 1) && (j === 0 || j === a - 1)) || (i > 0 && i < a - 1 && j > 0 && j < a - 1));
      return { w: a, l: a, h, parts: [{ cyl: [a / 2, a / 2, r], y0: 0, y1: h, hole: 0.98 }], studs };
    }
    case 'axle': {
      const len = Number(size) || 4; // longueur en tenons, verticale
      return { w: 1, l: 1, h: len / PLATE * 1, parts: [{ axle: [0.5, 0.5], y0: 0, y1: len / PLATE }], studs: [] };
    }
    case 'inv_slope': case 'slope': {
      // emprise a (x) × b (z), la pente descend vers +z (rot 0)
      const H = 3 * PLATE;
      const prof = kind === 'inv_slope'
        ? [[g, 0], [1 - g, 0], [b - g, H - 0.36], [b - g, H], [g, H]]
        : [[g, 0], [b - g, 0], [b - g, 0.3], [1 - g, H], [g, H]];
      const studs = kind === 'inv_slope' ? gridStuds(a, b) : gridStuds(a, 1);
      return { w: a, l: b, h: 3, parts: [{ profile: prof, x0: g, x1: a - g }], studs };
    }
    case 'step_plate': {
      // plaque 1x2 en escalier : case basse z 0..1 (1 plaque), case haute z 1..2 (dessus à 2 plaques),
      // dessous de la case haute courbe, de y=0 en z=1 jusqu'à y≈1 plaque en z=2
      const P = PLATE, prof = [[g, 0], [1, 0]];
      for (let i = 1; i <= 8; i++) { const t = i / 8; prof.push([1 + t * (1 - g), P * (1 - Math.cos(t * Math.PI / 2))]); }
      prof.push([2 - g, 2 * P], [1, 2 * P], [1, P], [g, P]);
      return { w: a, l: b, h: 2, parts: [{ profile: prof, x0: g, x1: a - g }], studs: [[0.5, 0.5, 1], [0.5, 1.5, 2]] };
    }
    case 'wedge': case 'wedge_l': case 'wedge_r': case 'quarter_tile': case 'tile_cut':
    case 'round_corner': case 'round_corner_ring': case 'macaroni_tile': {
      const poly = POLYS[id]?.();
      if (!poly) break;
      const studs = {
        'wedge 2x4': [[0.5, 1.5], [0.5, 2.5], [1.5, 1.5], [1.5, 2.5]],
        'wedge_l 2x2': [[0.5, 0.5], [1.5, 0.5]], 'wedge_r 2x2': [[0.5, 0.5], [1.5, 0.5]],
        'wedge_l 2x4': [[0.5, 2.5], [0.5, 3.5]], 'wedge_r 2x4': [[1.5, 2.5], [1.5, 3.5]],
        'round_corner 3x3': gridStuds(3, 3, (i, j) => i === 0 && j === 0),
        'round_corner_ring 3x3': [12, 33, 57, 78].map((a) => [3 - 2.71 * Math.cos((a * Math.PI) / 180), 3 - 2.71 * Math.sin((a * Math.PI) / 180)]),
      }[id] ?? [];
      return { w: a, l: b, h: 1, parts: [{ poly, y0: 0, y1: 1 }], studs };
    }
    case 'bracket': {
      // équerre 73825 (1x1 - 1x2, plaque verticale vers le haut) : plaque verticale en z 0..0.4 (tenons vers -z),
      // base 1x1 en z 0.4..1.4 au pied de la plaque verticale. Emprise 1 x 1.4, hauteur 5 plaques.
      return {
        w: 1, l: 1.4, h: 5,
        parts: [{ poly: rect(g, g, 1 - g, 0.4), y0: 0, y1: 5 }, { poly: rect(g, 0.4, 1 - g, 1.4 - g), y0: 0, y1: 1 }],
        studs: [[0.5, 0.9, 1]],
        sideStuds: [[0.5, 1.25, 0], [0.5, 3.75, 0]],   // [x, y (plaques), z] : tenons horizontaux vers -z
      };
    }
    case 'curved_brick': {
      // brique 1x4x1⅓ à dessus courbe (6191), posée sur le côté : longueur verticale (10 plaques),
      // section dans le plan x-z (1 x 1.6), quart d'ellipse centré en (x 0, z 1.6)
      const pts = []; for (let i = 0; i <= 16; i++) { const t = (i / 16) * Math.PI / 2; pts.push([Math.sin(t), 1.6 - 1.6 * Math.cos(t)]); }
      return { w: 1, l: 1.6, h: 10, parts: [{ poly: [[0, 1.6], ...pts], y0: 0, y1: 10 }], studs: [] };
    }
    default:
      console.warn('Pièce inconnue', id);
      return { w: a || 1, l: b || 1, h: 3, parts: [{ poly: rect(g, g, (a || 1) - g, (b || 1) - g), y0: 0, y1: 3 }], studs: [] };
  }
}

/* ---------- Géométrie ---------- */
const geoCache = new Map();
function ni(geo) { const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); return g; }

function bodyGeometries(sh) {
  const out = [];
  for (const p of sh.parts) {
    if (p.poly) {
      const s = new THREE.Shape(p.poly.map(([x, z]) => new THREE.Vector2(x, -z)));
      const geo = new THREE.ExtrudeGeometry(s, { depth: (p.y1 - p.y0) * PLATE - 0.005, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2); geo.translate(0, p.y0 * PLATE, 0);
      out.push(geo);
    } else if (p.cyl) {
      const [cx, cz, r] = p.cyl; const H = (p.y1 - p.y0) * PLATE - 0.005;
      let geo;
      if (p.hole) {
        const s = new THREE.Shape(); s.absarc(0, 0, r, 0, Math.PI * 2, false);
        const hp = new THREE.Path(); hp.absarc(0, 0, p.hole, 0, Math.PI * 2, true); s.holes.push(hp);
        geo = new THREE.ExtrudeGeometry(s, { depth: H, bevelEnabled: false, curveSegments: 40 });
        geo.rotateX(-Math.PI / 2);
      } else {
        geo = new THREE.CylinderGeometry(r, r, H, 40); geo.translate(0, H / 2, 0);
      }
      geo.translate(cx, p.y0 * PLATE, cz);
      out.push(geo);
    } else if (p.axle) {
      const [cx, cz] = p.axle; const H = (p.y1 - p.y0) * PLATE;
      for (const rot of [0, Math.PI / 2]) {
        const geo = new THREE.BoxGeometry(0.46, H, 0.18); geo.rotateY(rot); geo.translate(cx, H / 2, cz); out.push(geo);
      }
    } else if (p.profile) {
      const s = new THREE.Shape(p.profile.map(([z, y]) => new THREE.Vector2(z, y)));
      const geo = new THREE.ExtrudeGeometry(s, { depth: p.x1 - p.x0, bevelEnabled: false });
      geo.rotateY(-Math.PI / 2); geo.translate(p.x1, 0, 0);
      out.push(geo);
    }
  }
  return out;
}

function studGeometries(sh) {
  const top = sh.h * PLATE;
  const out = [];
  for (const [x, z, hs] of sh.studs) {
    const t = hs != null ? hs * PLATE : top;
    const g = new THREE.CylinderGeometry(STUD_R, STUD_R, STUD_H, 20); g.translate(x, t + STUD_H / 2 - 0.005, z); out.push(g);
  }
  for (const [x, y, z] of sh.sideStuds || []) {
    const g = new THREE.CylinderGeometry(STUD_R, STUD_R, STUD_H, 20); g.rotateX(Math.PI / 2);
    g.translate(x, y * PLATE, z - STUD_H / 2 + 0.005); out.push(g);
  }
  if (sh.bigStud) {
    const [x, z, r] = sh.bigStud;
    const s = new THREE.Shape(); s.absarc(0, 0, r, 0, Math.PI * 2, false);
    const hp = new THREE.Path(); hp.absarc(0, 0, 0.26, 0, Math.PI * 2, true); s.holes.push(hp);
    const g = new THREE.ExtrudeGeometry(s, { depth: STUD_H, bevelEnabled: false, curveSegments: 32 });
    g.rotateX(-Math.PI / 2); g.translate(x, top - 0.005, z); out.push(g);
  }
  return out;
}

export function partGeometry(id) {
  if (geoCache.has(id)) return geoCache.get(id);
  const sh = shapeOf(id);
  const bodies = bodyGeometries(sh), studs = studGeometries(sh);
  const mesh = mergeGeometries([...bodies, ...studs].map(ni));
  mesh.computeVertexNormals();
  const edges = mergeGeometries([...bodies.map((g) => new THREE.EdgesGeometry(g, 25)), ...studs.map((g) => new THREE.EdgesGeometry(g, 40))]);
  const r = { mesh, edges, shape: sh };
  geoCache.set(id, r);
  return r;
}

/* ---------- Matériaux ---------- */
const matCache = new Map();
function material(color) {
  if (matCache.has(color)) return matCache.get(color);
  const t = TRANS.has(color);
  const m = new THREE.MeshStandardMaterial({
    color: COLORS[color] ?? '#888', roughness: 0.42, metalness: 0,
    transparent: t, opacity: t ? 0.6 : 1,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  });
  matCache.set(color, m);
  return m;
}
function edgeColor(color) {
  const c = new THREE.Color(COLORS[color] ?? '#888');
  const hsl = {}; c.getHSL(hsl);
  return hsl.l < 0.2 ? new THREE.Color('#77777f') : c.clone().multiplyScalar(0.45);
}
const edgeMats = new Map();
function edgeMaterial(color, highlight) {
  const k = highlight ? '__hl' : color;
  if (!edgeMats.has(k)) edgeMats.set(k, new THREE.LineBasicMaterial({ color: highlight ? '#ffd400' : edgeColor(color) }));
  return edgeMats.get(k);
}

/* ---------- Placement ---------- */
// Construit l'objet 3D d'une pièce placée (repère du sous-modèle).
export function partObject(p, { highlight = false } = {}) {
  const { mesh, edges, shape } = partGeometry(p.part);
  const inner = new THREE.Group();
  let body = inner;
  if (p.flip) {
    // retournement (demi-tour autour de l'axe x) : la pièce garde son emprise, son sens en z est inversé
    body = new THREE.Group(); body.rotation.x = Math.PI; body.position.set(0, shape.h * PLATE, shape.l); inner.add(body);
  }
  body.add(new THREE.Mesh(mesh, material(p.color)));
  body.add(new THREE.LineSegments(edges, edgeMaterial(p.color, highlight)));
  const rot = ((p.rot ?? 0) % 360 + 360) % 360;
  inner.rotation.y = -rot * Math.PI / 180;
  // après rotation, ramener le coin minimal de l'emprise en (0,0)
  const w = shape.w, l = shape.l;
  const off = { 0: [0, 0], 90: [l, 0], 180: [w, l], 270: [0, w] }[rot] ?? [0, 0];
  inner.position.set(off[0], 0, off[1]);
  const outer = new THREE.Group();
  outer.add(inner);
  const [x, y, z] = p.pos;
  outer.position.set(x, y * PLATE, z);
  outer.userData.part = p;
  return outer;
}

/* ---------- Modèle ---------- */
// Charge index.json + fichiers de pièces : { parts: [...], views: {}, assembly, submodels }
export async function loadModel(base) {
  const idx = await (await fetch(base + 'index.json', { cache: 'no-cache' })).json();
  const parts = [], views = { ...(idx.views || {}) }, groups = { ...(idx.groups || {}) };
  for (const f of idx.files) {
    let d;
    try {
      const r = await fetch(base + f, { cache: 'no-cache' });
      if (!r.ok) continue;
      d = await r.json();
    } catch { continue; }
    for (const p of d.parts || []) parts.push({ ...p, sub: p.sub ?? d.submodel });
    Object.assign(views, d.views || {});
    Object.assign(groups, d.groups || {});
  }
  return { ...idx, parts, views, groups };
}

export function stepList(model) { return [...new Set(model.parts.map((p) => p.step))].sort((a, b) => a - b); }

// Sous-modèle actif à une étape donnée
function activeSub(model, step) {
  const asm = model.assembly;
  if (asm && step >= asm.step) return null; // tous
  const subs = model.steps?.[step]?.sub;
  if (subs) return subs;
  // sous-modèle des pièces de l'étape, sinon celui de la dernière étape précédente
  let best = null;
  for (const p of model.parts) if (p.step <= step && (!best || p.step >= best.step)) best = p;
  return best?.sub ?? null;
}

// Pièces visibles à une étape.
// Groupes : une pièce peut porter "group": "G" (sous-ensemble construit à part, déjà placé dans le repère final).
// model.groups = { G: { attach: N } } : avant l'étape N, si l'étape courante ajoute des pièces de G,
// seul G est affiché ; sinon G est masqué (pas encore rattaché).
// Groupe détaché en cours de construction à cette étape (ou undefined)
function currentGroup(model, step) {
  const groups = model.groups || {};
  // dernière étape ≤ step qui ajoute des pièces (une étape sans pièce garde le sous-ensemble en cours)
  const last = model.parts.reduce((m, p) => (p.step <= step && p.step > m ? p.step : m), -Infinity);
  return model.parts.find((p) => p.step === last && p.group && groups[p.group] && step < groups[p.group].attach)?.group;
}

export function visibleParts(model, step) {
  const sub = activeSub(model, step);
  const groups = model.groups || {};
  const curGroup = currentGroup(model, step);
  return model.parts.filter((p) => {
    if (p.step > step) return false;
    if (sub && p.sub !== sub) return false;
    const g = p.group && groups[p.group];
    const detached = (grp) => grp && step < grp.attach;
    if (curGroup) return p.group === curGroup;
    if (detached(g)) return false;
    return true;
  });
}

export function stepGroup(model, step, { highlight = true } = {}) {
  const root = new THREE.Group();
  const sub = activeSub(model, step);
  const subGroups = {};
  for (const p of visibleParts(model, step)) {
    let g = subGroups[p.sub];
    if (!g) {
      g = subGroups[p.sub] = new THREE.Group();
      const place = !sub && model.assembly?.place?.[p.sub];
      if (place) {
        const off = model.assembly?.offsets?.[step]?.[p.sub] || [0, 0, 0];
        g.position.set(place.pos[0] + off[0], (place.pos[1] + off[1]) * PLATE, place.pos[2] + off[2]);
        g.rotation.y = -(place.rot ?? 0) * Math.PI / 180;
        if (place.flip) g.rotation.x = Math.PI;
        // rz : bascule autour de l'axe z (appliquée avant la rotation rot), ex. rz 90 met l'axe x du sous-modèle à la verticale
        if (place.rz) { g.rotation.order = 'YZX'; g.rotation.z = place.rz * Math.PI / 180; }
      }
      root.add(g);
    }
    g.add(partObject(p, { highlight: highlight && p.step === step }));
  }
  return root;
}

export function newParts(model, step) { return model.parts.filter((p) => p.step === step); }

// Phase de montage : suite d'étapes qui montrent le même ensemble (sous-modèle, groupe détaché) sous la même vue.
export function phaseKey(model, step) {
  return JSON.stringify([activeSub(model, step), currentGroup(model, step) ?? null, viewFor(model, step)]);
}

// Boîte englobante de toute la phase de l'étape (étapes consécutives de même phaseKey, entre first et last) :
// cadrer dessus montre dès le début de la phase la taille finale de l'ensemble, sans dézoomer en cours de route.
export function phaseBox(model, step, first, last) {
  const key = phaseKey(model, step);
  let a = step, b = step;
  while (a > first && phaseKey(model, a - 1) === key) a--;
  while (b < last && phaseKey(model, b + 1) === key) b++;
  const box = new THREE.Box3();
  for (let s = a; s <= b; s++) box.union(new THREE.Box3().setFromObject(stepGroup(model, s, { highlight: false })));
  return { box, first: a, last: b };
}

/* ---------- Rendu ---------- */
export function viewFor(model, step) {
  const sub = activeSub(model, step);
  const subView = sub ? model.submodels?.[sub]?.view : model.assembly?.view;
  return { az: 35, el: 32, ...(model.views?.default || {}), ...(subView || {}), ...(model.views?.[step] || {}) };
}

export function createRenderer(canvas, { preserve = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: preserve });
  renderer.setPixelRatio(Math.min(2, globalThis.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#666670', 1.6));
  const sun = new THREE.DirectionalLight('#ffffff', 1.5); sun.position.set(-4, 10, 6); scene.add(sun);
  const fill = new THREE.DirectionalLight('#ffffff', 0.5); fill.position.set(6, 3, -4); scene.add(fill);
  const under = new THREE.DirectionalLight('#ffffff', 1.1); under.position.set(2, -10, 4); scene.add(under);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 500);
  return { renderer, scene, camera, content: null };
}

// Place la caméra : az = angle autour de l'axe vertical (0 = vue de face depuis +z), el = élévation
export function frame(ctx, obj, view, { fill = 0.86, box: fixed = null } = {}) {
  const box = fixed ? fixed.clone() : new THREE.Box3().setFromObject(obj);
  if (box.isEmpty()) box.set(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 1, 1));
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const az = (view.az * Math.PI) / 180, el = (view.el * Math.PI) / 180;
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const fov = (ctx.camera.fov * Math.PI) / 180;
  const aspect = ctx.camera.aspect || 1;
  const r = Math.max(sphere.radius, 0.6);
  const dist = r / Math.sin(Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * aspect)) / 2) / fill;
  ctx.camera.position.copy(sphere.center).addScaledVector(dir, dist);
  ctx.camera.near = dist / 50; ctx.camera.far = dist * 4;
  ctx.camera.lookAt(sphere.center);
  ctx.camera.updateProjectionMatrix();
  return sphere.center;
}

export function setContent(ctx, obj) {
  if (ctx.content) ctx.scene.remove(ctx.content);
  ctx.content = obj; ctx.scene.add(obj);
}

export function resize(ctx, w, h) {
  ctx.renderer.setSize(w, h, false);
  ctx.camera.aspect = w / h; ctx.camera.updateProjectionMatrix();
}
