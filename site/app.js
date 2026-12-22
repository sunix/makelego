// MakeLego — PWA d'instructions de montage
// Données intégrées : data/library.json → data/<id>/set.json
// Données utilisateur : IndexedDB (sets importés, images, corrections de pièces)

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Vocabulaire ---------- */
const COLORS = {
  'Black': ['Noir', '#1d1d21'],
  'Red': ['Rouge', '#c9151c'],
  'Blue': ['Bleu', '#0b57b8'],
  'Yellow': ['Jaune', '#f2c717'],
  'White': ['Blanc', '#f4f4f4'],
  'Green': ['Vert', '#237841'],
  'Dark Bluish Gray': ['Gris foncé', '#5b6068'],
  'Light Bluish Gray': ['Gris clair', '#a3a7ab'],
  'Tan': ['Beige', '#d9c08e'],
  'Dark Tan': ['Beige foncé', '#958a73'],
  'Reddish Brown': ['Marron', '#6a3a22'],
  'Orange': ['Orange', '#f57f20'],
  'Lime': ['Vert citron', '#a5ca18'],
  'Dark Red': ['Rouge foncé', '#7a1a1f'],
  'Dark Blue': ['Bleu foncé', '#143a63'],
  'Medium Azure': ['Azur', '#36aebf'],
  'Trans-Clear': ['Transparent', 'rgba(230,240,250,.35)'],
  'Trans-Black': ['Transparent fumé', 'rgba(70,55,45,.75)'],
  'Trans-Red': ['Rouge transparent', 'rgba(220,30,30,.6)'],
  'Pearl Gold': ['Or', '#c49a3c'],
  'Flat Silver': ['Argent', '#8d949b'],
};
const TYPES = {
  'Brick': 'Brique', 'Plate': 'Plaque', 'Tile': 'Plaque lisse', 'Round Brick': 'Brique ronde',
  'Round Plate': 'Plaque ronde', 'Round Plate with hole': 'Plaque ronde trouée', 'Round Tile': 'Plaque ronde lisse',
  'Corner Brick': "Brique d'angle", 'Corner Plate': "Plaque d'angle", 'Slope': 'Pente', 'Inverted Slope': 'Pente inversée', 'Stepped Plate': 'Pente courbe inversée',
  'Wedge Plate': 'Plaque biseautée', 'Jumper Plate': 'Plaque jumper', 'Technic Brick': 'Brique Technic',
  'Axle': 'Axe', 'Bar': 'Barre', 'Other': 'Autre',
};
/* Références LEGO (numéros BrickLink, souvent identiques au design ID LEGO) */
const BL_PART = {
  'Brick|1x1': '3005', 'Brick|1x2': '3004', 'Brick|1x3': '3622', 'Brick|1x4': '3010', 'Brick|1x6': '3009', 'Brick|1x8': '3008',
  'Brick|1x10': '6111', 'Brick|1x12': '6112', 'Brick|1x16': '2465', 'Brick|2x2': '3003', 'Brick|2x3': '3002', 'Brick|2x4': '3001',
  'Brick|2x6': '2456', 'Brick|2x8': '3007', 'Brick|2x10': '3006', 'Brick|1x2x2': '3245c',
  'Plate|1x1': '3024', 'Plate|1x2': '3023', 'Plate|1x3': '3623', 'Plate|1x4': '3710', 'Plate|1x6': '3666', 'Plate|1x8': '3460',
  'Plate|1x10': '4477', 'Plate|1x12': '60479', 'Plate|2x2': '3022', 'Plate|2x3': '3021', 'Plate|2x4': '3020', 'Plate|2x6': '3795',
  'Plate|2x8': '3034', 'Plate|2x10': '3832', 'Plate|2x12': '2445', 'Plate|2x16': '4282', 'Plate|4x4': '3031', 'Plate|4x6': '3032',
  'Plate|4x8': '3035', 'Plate|4x10': '3030', 'Plate|4x12': '3029', 'Plate|6x6': '3958', 'Plate|6x8': '3036', 'Plate|6x10': '3033',
  'Plate|6x12': '3028', 'Plate|8x8': '41539',
  'Tile|1x1': '3070b', 'Tile|1x2': '3069b', 'Tile|1x4': '2431', 'Tile|2x2': '3068b',
  'Corner Brick|2x2': '2357', 'Stepped Plate|1x2': '24201', 'Corner Plate|2x2': '2420', 'Jumper Plate|1x2': '15573',
  'Round Brick|2x2': '3941', 'Round Brick|4x4': '87081', 'Round Plate|1x1': '4073', 'Round Plate|2x2': '4032',
  'Round Plate with hole|4x4': '60474', 'Round Tile|1x1': '98138', 'Round Tile|2x2': '14769',
  'Axle|3L': '4519', 'Axle|4L': '3705', 'Axle|5L': '32073', 'Axle|6L': '3706', 'Axle|8L': '3707', 'Axle|10L': '3737', 'Axle|12L': '3708',
};
const BL_COLOR = {
  'White': 1, 'Tan': 2, 'Yellow': 3, 'Orange': 4, 'Red': 5, 'Green': 6, 'Blue': 7, 'Black': 11, 'Trans-Clear': 12,
  'Trans-Black': 13, 'Trans-Red': 17, 'Lime': 34, 'Dark Red': 59, 'Dark Blue': 63, 'Dark Tan': 69, 'Dark Bluish Gray': 85,
  'Light Bluish Gray': 86, 'Reddish Brown': 88, 'Flat Silver': 95, 'Pearl Gold': 115, 'Medium Azure': 156,
};
const partRef = (p) => p.ref ?? BL_PART[`${p.type}|${p.size}`] ?? null;
function refLink(p) {
  const r = partRef(p), c = BL_COLOR[p.color];
  if (!r) return `<a class="ref" target="_blank" rel="noopener" href="https://www.bricklink.com/v2/search.page?q=${encodeURIComponent(`${p.type} ${p.size}`)}" title="Référence inconnue : chercher sur BrickLink">réf. ? 🔎</a>`;
  return `<a class="ref" target="_blank" rel="noopener" href="https://www.bricklink.com/v2/catalog/catalogitem.page?P=${encodeURIComponent(r)}${c ? `#T=S&C=${c}` : ''}" title="Voir et acheter sur BrickLink">réf. ${esc(r)}</a>`;
}
const FLAT = new Set(['Tile', 'Round Tile', 'Axle', 'Bar']);
const colorName = (c) => COLORS[c]?.[0] ?? c;
const colorHex = (c) => COLORS[c]?.[1] ?? '#777';
const typeName = (t) => TYPES[t] ?? t;
const partKey = (p) => `${p.type}|${p.size}|${p.color}`;
const partLabel = (p) => `${typeName(p.type)}${p.size ? ' ' + p.size : ''}`;

/* ---------- IndexedDB ---------- */
const DB_NAME = 'makelego';
let dbp;
function db() {
  dbp ??= new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore('sets', { keyPath: 'id' });
      d.createObjectStore('blobs');
      d.createObjectStore('overrides');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function idb(store, mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction(store, mode);
    const out = fn(tx.objectStore(store));
    tx.oncomplete = () => res(out instanceof IDBRequest ? out.result : out);
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error);
  });
}
const idbGet = (s, k) => idb(s, 'readonly', (o) => o.get(k));
const idbAll = (s) => idb(s, 'readonly', (o) => o.getAll());
const idbPut = (s, v, k) => idb(s, 'readwrite', (o) => { o.put(v, k); });
const idbDel = (s, k) => idb(s, 'readwrite', (o) => { o.delete(k); });

/* ---------- Préférences locales ---------- */
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('ml:' + k)) ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem('ml:' + k, JSON.stringify(v)); },
};

/* ---------- Chargement des sets ---------- */
const cache = new Map();
const blobUrls = new Map();
async function blobUrl(key) {
  if (blobUrls.has(key)) return blobUrls.get(key);
  const b = await idbGet('blobs', key);
  const u = b ? URL.createObjectURL(b) : '';
  blobUrls.set(key, u);
  return u;
}

async function listSets() {
  let builtin = [];
  try { builtin = await (await fetch('data/library.json')).json(); } catch {}
  const user = await idbAll('sets');
  const items = builtin.map((b) => ({ ...b, builtin: true }));
  for (const u of user.sort((a, b) => b.created - a.created)) {
    items.push({ id: u.id, title: u.title, builtin: false, coverKey: u.pages[0]?.thumb, pageCount: u.pages.length, steps: u.steps });
  }
  return items;
}

async function loadSet(id) {
  if (cache.has(id)) return cache.get(id);
  let set;
  const user = await idbGet('sets', id);
  if (user) {
    set = structuredClone(user);
    set.builtin = false;
    for (const p of set.pages) { p.imgKey = p.img; p.thumbKey = p.thumb; p.img = await blobUrl(p.img); p.thumb = await blobUrl(p.thumb); }
  } else {
    const lib = await (await fetch('data/library.json')).json();
    const entry = lib.find((x) => x.id === id);
    if (!entry) return null;
    set = await (await fetch(entry.manifest)).json();
    set.builtin = true;
    const ov = await idbGet('overrides', id);
    if (ov) { set.steps = ov.steps; ov.pageSteps?.forEach((s, i) => { if (set.pages[i]) set.pages[i].steps = s; }); set.overridden = true; }
  }
  cache.set(id, set);
  return set;
}

function totals(set, uptoStep = Infinity) {
  const m = new Map();
  for (const [n, parts] of Object.entries(set.steps)) {
    if (+n > uptoStep) continue;
    for (const p of parts) {
      const k = partKey(p);
      const cur = m.get(k) ?? { ...p, qty: 0, steps: [] };
      cur.qty += p.qty; cur.steps.push(+n); cur.unsure ||= !!p.unsure;
      m.set(k, cur);
    }
  }
  return [...m.values()];
}
const countPieces = (set) => Object.values(set.steps).flat().reduce((a, p) => a + p.qty, 0);
const stepCount = (set) => Object.keys(set.steps).length;

/* ---------- UI helpers ---------- */
function toast(msg, ms = 2400) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), ms);
}
function crumbs(html) { $('#crumbs').innerHTML = html; }
// Vignette 3D de la pièce (si le moteur 3D est chargé et la forme connue), sinon pastille de couleur
let V3 = null; // module viewer3d, chargé à la demande
function partIcon(p) {
  const mid = V3?.L.modelId(p.type, p.size);
  if (!mid) return swatch(p);
  return `<img class="pthumb" src="${V3.partThumb(mid, p.color)}" alt="" data-mid="${esc(mid)}" data-type="${esc(p.type)}" data-size="${esc(p.size)}" data-color="${esc(p.color)}" title="Voir en 3D">`;
}
async function loadV3() { V3 ??= await import('./js/viewer3d.js'); return V3; }
async function showPart3D(p) {
  const V = await loadV3();
  const mid = V.L.modelId(p.type, p.size); if (!mid) return;
  const d = document.createElement('dialog'); d.className = 'part3d';
  d.innerHTML = `<div class="p3head"><div><b>${esc(partLabel(p))}</b><div class="muted">${esc(colorName(p.color))} · ${refLink(p)}</div></div>
    <button class="btn small ghost" value="close" aria-label="Fermer">✕</button></div>
    <canvas></canvas><p class="hint">Faites glisser pour tourner, pincez ou molette pour zoomer.</p>`;
  document.body.append(d);
  const v = V.mountPart(d.querySelector('canvas'), mid, p.color);
  d.querySelector('button').onclick = () => d.close();
  d.onclick = (e) => { if (e.target === d) d.close(); };
  d.onclose = () => { v.destroy(); d.remove(); };
  d.showModal();
}
function swatch(p) { return `<span class="swatch ${FLAT.has(p.type) ? 'flat' : ''}" style="background:${colorHex(p.color)}" title="${esc(colorName(p.color))}"></span>`; }
function partRow(p, extra = '') {
  return `<div class="part">${partIcon(p)}
    <div class="name">${esc(partLabel(p))}${p.unsure ? ' <span class="unsure" title="Lecture incertaine : vérifiez sur la page">⚠︎</span>' : ''}
      <small>${esc(colorName(p.color))} · ${refLink(p)}</small></div>${extra || `<span class="qty">×${p.qty}</span>`}</div>`;
}

/* ---------- Vue : bibliothèque ---------- */
async function viewLibrary() {
  crumbs('<b>Bibliothèque</b>');
  const items = await listSets();
  const progress = store.get('progress', {});
  const cards = await Promise.all(items.map(async (it) => {
    let cover = it.cover, pages = 0, meta = '';
    if (it.builtin) {
      const s = await loadSet(it.id).catch(() => null);
      pages = s?.pages.length ?? 0;
      meta = s ? `${countPieces(s)} pièces · ${stepCount(s)} étapes` : '';
    } else {
      cover = it.coverKey ? await blobUrl(it.coverKey) : '';
      pages = it.pageCount;
      const n = Object.values(it.steps || {}).flat().reduce((a, p) => a + p.qty, 0);
      meta = `${pages} pages${n ? ` · ${n} pièces` : ''}`;
    }
    let pct = pages ? Math.round(((progress[it.id] ?? 0) / Math.max(1, pages - 1)) * 100) : 0;
    if (it.builtin) {
      const s = await loadSet(it.id).catch(() => null);
      if (s?.model) { const st = stepNumbers(s); const cur = store.get('progress3d', {})[it.id]; pct = cur ? Math.round((st.indexOf(cur) / Math.max(1, st.length - 1)) * 100) : 0; }
    }
    return `<a class="card" href="#/set/${encodeURIComponent(it.id)}">
      <div class="cover" style="background-image:url('${esc(cover)}')">${it.builtin ? '' : '<span class="badge">Importé</span>'}</div>
      <div class="body"><div class="title">${esc(it.title)}</div><div class="meta">${meta}</div>
      <div class="bar"><i style="width:${pct}%"></i></div></div></a>`;
  }));
  app.innerHTML = `
    <div class="toolbar"><div><h1>Mes instructions</h1><div class="muted">Touchez une notice pour la suivre étape par étape.</div></div></div>
    <div class="grid">${cards.join('')}
      <button class="card add" id="addSet"><span class="plus">+</span>Ajouter des instructions<small>PDF, images ou export .json</small></button>
    </div>`;
  $('#addSet').onclick = openImport;
}

/* ---------- Vue : lecteur ---------- */
async function viewSet(id, pageArg) {
  const set = await loadSet(id);
  if (!set) { app.innerHTML = '<div class="empty">Notice introuvable.</div>'; return; }
  const progress = store.get('progress', {});
  let page = pageArg != null ? +pageArg : (progress[id] ?? firstStepPage(set));
  page = Math.min(Math.max(0, page), set.pages.length - 1);
  crumbs(`<a href="#/">Bibliothèque</a> › <b>${esc(set.title)}</b>`);

  app.innerHTML = `
    <div class="toolbar">
      ${set.model ? `<a class="btn primary" href="#/set/${encodeURIComponent(id)}">🧊 Instructions 3D</a>` : ''}
      <a class="btn" href="#/set/${encodeURIComponent(id)}/parts">🧱 Liste des pièces</a>
      <a class="btn ghost" href="#/set/${encodeURIComponent(id)}/edit">✏️ Éditer les pièces</a>
      <span class="spacer"></span>
      <label class="inline">Aller à l'étape <input type="number" id="gotoStep" min="1" placeholder="n°"></label>
      ${set.builtin ? '<button class="btn ghost" id="offline">⤓ Hors-ligne</button>' : ''}
    </div>
    <div class="viewer">
      <div class="stage" id="stage">
        <button class="navbtn prev" id="prev" aria-label="Page précédente">‹</button>
        <div class="imgwrap" id="imgwrap"><img class="page" id="pageImg" alt=""></div>
        <button class="navbtn next" id="next" aria-label="Page suivante">›</button>
        <div class="footer">
          <input type="range" id="slider" min="0" max="${set.pages.length - 1}" aria-label="Page">
          <span class="pageno" id="pageno"></span>
        </div>
        <div class="thumbs" id="thumbs">${set.pages.map((p, i) => `<button data-i="${i}" aria-label="Page ${i + 1}"><img loading="lazy" src="${esc(p.thumb)}" alt=""></button>`).join('')}</div>
      </div>
      <aside class="side">
        <div class="head"><h2 id="sideTitle">Pièces de cette page</h2><div class="muted" id="sideSub"></div></div>
        <div class="content" id="sideContent"></div>
      </aside>
    </div>`;

  const img = $('#pageImg'), stage = $('#stage');
  const show = (i) => {
    page = Math.min(Math.max(0, i), set.pages.length - 1);
    const p = set.pages[page];
    img.src = p.img;
    img.alt = `Page ${page + 1}`;
    stage.classList.remove('zoom');
    $('#slider').value = page;
    $('#pageno').textContent = `Page ${page + 1} / ${set.pages.length}`;
    $('#prev').disabled = page === 0; $('#next').disabled = page === set.pages.length - 1;
    document.querySelectorAll('#thumbs button').forEach((b) => b.classList.toggle('cur', +b.dataset.i === page));
    $(`#thumbs button[data-i="${page}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    renderSide(set, p);
    const pr = store.get('progress', {}); pr[id] = page; store.set('progress', pr);
    history.replaceState(null, '', `#/set/${encodeURIComponent(id)}/p/${page}`);
    // précharge la suivante
    if (set.pages[page + 1]) new Image().src = set.pages[page + 1].img;
  };
  $('#prev').onclick = () => show(page - 1);
  $('#next').onclick = () => show(page + 1);
  $('#slider').oninput = (e) => show(+e.target.value);
  $('#thumbs').onclick = (e) => { const b = e.target.closest('button'); if (b) show(+b.dataset.i); };
  img.onclick = () => { if (img.dataset.swiped) delete img.dataset.swiped; else stage.classList.toggle('zoom'); };
  $('#gotoStep').onchange = (e) => {
    const n = +e.target.value; const i = set.pages.findIndex((p) => p.steps?.includes(n));
    if (i >= 0) show(i); else toast(`Étape ${n} introuvable`);
    e.target.value = '';
  };
  $('#offline') && ($('#offline').onclick = () => makeOffline(set));

  // Swipe
  let sx = null, sy = 0;
  img.addEventListener('pointerdown', (e) => { if (!stage.classList.contains('zoom')) { sx = e.clientX; sy = e.clientY; } });
  img.addEventListener('pointerup', (e) => {
    if (sx == null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { show(page + (dx < 0 ? 1 : -1)); img.dataset.swiped = '1'; }
  });

  keyHandler = (e) => {
    if (e.target.matches('input,select,textarea')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); show(page + 1); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); show(page - 1); }
  };
  show(page);
}
function firstStepPage(set) { const i = set.pages.findIndex((p) => p.steps?.length); return i < 0 ? 0 : i; }

function renderSide(set, p) {
  const steps = p.steps ?? [];
  const sub = $('#sideSub'), c = $('#sideContent');
  if (!steps.length) {
    $('#sideTitle').textContent = 'Pièces de cette page';
    sub.textContent = '';
    const t = countPieces(set);
    c.innerHTML = `<div class="empty">Pas d'étape sur cette page.${t ? `<br><br>La notice compte <b>${t}</b> pièces au total.<br><br><a class="btn small" href="#/set/${encodeURIComponent(set.id)}/parts">Voir la liste</a>` : ''}</div>`;
    return;
  }
  $('#sideTitle').textContent = steps.length > 1 ? `Étapes ${steps[0]}–${steps[steps.length - 1]}` : `Étape ${steps[0]}`;
  const last = Math.max(...steps), total = countPieces(set);
  const used = totals(set, last).reduce((a, x) => a + x.qty, 0);
  sub.textContent = total ? `${used} / ${total} pièces posées après cette page` : '';
  c.innerHTML = steps.map((n) => {
    const parts = set.steps[n] ?? [];
    return `<div class="stepblock"><h3><span class="stepnum">${n}</span>${parts.length ? `${parts.reduce((a, x) => a + x.qty, 0)} pièce(s)` : '<span class="muted">aucune nouvelle pièce</span>'}</h3>
      ${parts.map((x) => partRow(x)).join('')}</div>`;
  }).join('');
}

/* ---------- Vue : instructions 3D ---------- */
let viewer3d = null;
function stepNumbers(set) { return Object.keys(set.steps).map(Number).sort((a, b) => a - b); }

async function view3D(id, stepArg) {
  const set = await loadSet(id);
  if (!set) { app.innerHTML = '<div class="empty">Notice introuvable.</div>'; return; }
  crumbs(`<a href="#/">Bibliothèque</a> › <b>${esc(set.title)}</b>`);
  app.innerHTML = '<div class="empty">Chargement du modèle 3D…</div>';
  const V = await import('./js/viewer3d.js');
  const model = await V.L.loadModel(set.model);
  if (!document.body.contains(app)) return;
  const steps = stepNumbers(set);
  const prog = store.get('progress3d', {});
  let idx = Math.max(0, steps.indexOf(stepArg != null ? +stepArg : (prog[id] ?? steps[0])));

  app.innerHTML = `
    <div class="toolbar">
      <a class="btn" href="#/set/${encodeURIComponent(id)}/parts">🧱 Liste des pièces</a>
      ${set.pages?.length ? `<a class="btn ghost" href="#/set/${encodeURIComponent(id)}/scan">📄 Livret d'origine</a>` : ''}
      <span class="spacer"></span>
      <label class="inline">Aller à l'étape <input type="number" id="gotoStep" min="1" max="${steps.at(-1)}" placeholder="n°"></label>
    </div>
    <div class="viewer">
      <div class="stage stage3d" id="stage">
        <div class="canvwrap"><canvas id="c3d" aria-label="Vue 3D de l'étape"></canvas></div>
        <div class="callout" id="callout"></div>
        <div class="stagetools">
          <button class="btn small" id="resetView" title="Recentrer la vue">⟲ Vue</button>
        </div>
        <button class="navbtn prev" id="prev" aria-label="Étape précédente">‹</button>
        <button class="navbtn next" id="next" aria-label="Étape suivante">›</button>
        <div class="hint3d">Glisser pour tourner · molette / pincer pour zoomer</div>
        <div class="footer">
          <input type="range" id="slider" min="0" max="${steps.length - 1}" aria-label="Étape">
          <span class="pageno" id="pageno"></span>
        </div>
      </div>
      <aside class="side">
        <div class="head"><h2 id="sideTitle"></h2><div class="muted" id="sideSub"></div></div>
        <div class="content" id="sideContent"></div>
      </aside>
    </div>`;

  viewer3d?.destroy();
  viewer3d = V.mountViewer($('#c3d'), model);
  const total = countPieces(set);

  const show = (i, animate = false) => {
    idx = Math.min(Math.max(0, i), steps.length - 1);
    const n = steps[idx];
    viewer3d.show(n, { animate, keepCamera: animate });
    const parts = set.steps[n] ?? [];
    $('#callout').innerHTML = `<div class="stepbig">${n}</div>${parts.length ? `<div class="callbox">${parts.map((p) => {
      const mp = model.parts.find((m) => m.step === n && V.L.partInfo(m.part).type === p.type && V.L.partInfo(m.part).size === p.size && m.color === p.color);
      const img = mp ? `<img src="${V.partThumb(mp.part, mp.color)}" alt="">` : swatch(p);
      return `<figure title="${esc(partLabel(p))} · ${esc(colorName(p.color))}">${img}<figcaption>${p.qty}x</figcaption></figure>`;
    }).join('')}</div>` : ''}`;
    $('#slider').value = idx;
    $('#pageno').textContent = `Étape ${n} / ${steps.at(-1)}`;
    $('#prev').disabled = idx === 0; $('#next').disabled = idx === steps.length - 1;
    $('#sideTitle').textContent = `Étape ${n}`;
    const used = totals(set, n).reduce((a, x) => a + x.qty, 0);
    $('#sideSub').textContent = `${used} / ${total} pièces posées`;
    const note = model.notes?.[n];
    $('#sideContent').innerHTML = (note ? `<p class="note">${esc(note)}</p>` : '') + (parts.length
      ? `<div class="stepblock">${parts.map((x) => partRow(x)).join('')}</div>`
      : note || n === steps.at(-1) ? '' : '<div class="empty">Pas de nouvelle pièce : retournez ou assemblez le modèle comme montré.</div>')
      + (n === steps.at(-1) ? '<div class="empty">🎉 Modèle terminé !</div>' : '');
    const pr = store.get('progress3d', {}); pr[id] = n; store.set('progress3d', pr);
    history.replaceState(null, '', `#/set/${encodeURIComponent(id)}/s/${n}`);
  };
  $('#prev').onclick = () => show(idx - 1);
  $('#next').onclick = () => show(idx + 1, true);
  $('#slider').oninput = (e) => show(+e.target.value);
  $('#resetView').onclick = () => viewer3d.resetView();
  $('#gotoStep').onchange = (e) => {
    const i = steps.indexOf(+e.target.value);
    if (i >= 0) show(i); else toast(`Étape ${e.target.value} introuvable`);
    e.target.value = '';
  };
  keyHandler = (e) => {
    if (e.target.matches('input,select,textarea')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); show(idx + 1, true); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); show(idx - 1); }
  };
  show(idx);
}

async function makeOffline(set) {
  if (!('caches' in window)) return toast('Cache non disponible dans ce navigateur');
  const c = await caches.open('ml-data-v1');
  let n = 0;
  const urls = set.pages.flatMap((p) => [p.img, p.thumb]);
  for (const u of urls) {
    if (!(await c.match(u))) { try { await c.add(u); } catch {} }
    n++; if (n % 10 === 0) toast(`Téléchargement… ${Math.round((n / urls.length) * 100)} %`);
  }
  toast('✓ Notice disponible hors-ligne');
}

/* ---------- Vue : liste des pièces ---------- */
async function viewParts(id) {
  const set = await loadSet(id);
  if (!set) { app.innerHTML = '<div class="empty">Notice introuvable.</div>'; return; }
  crumbs(`<a href="#/">Bibliothèque</a> › <a href="#/set/${encodeURIComponent(id)}">${esc(set.title)}</a> › <b>Pièces</b>`);
  const maxStep = Math.max(0, ...Object.keys(set.steps).map(Number));
  const st = { group: store.get('partsGroup', 'color'), upto: maxStep, hideDone: false };
  const foundAll = store.get('found', {});
  const found = (foundAll[id] ??= {});
  const save = () => store.set('found', foundAll);

  if (!maxStep) {
    app.innerHTML = `<div class="empty">Aucune pièce renseignée pour cette notice.<br><br>
      <a class="btn primary" href="#/set/${encodeURIComponent(id)}/edit">Saisir la liste des pièces</a></div>`;
    return;
  }

  const draw = () => {
    const list = totals(set, st.upto);
    const need = list.reduce((a, p) => a + p.qty, 0);
    const got = list.reduce((a, p) => a + Math.min(p.qty, found[partKey(p)] ?? 0), 0);
    const refs = list.length, refsDone = list.filter((p) => (found[partKey(p)] ?? 0) >= p.qty).length;
    const unsure = list.filter((p) => p.unsure).length;

    let groups;
    if (st.group === 'color') {
      const m = new Map();
      for (const p of list) (m.get(p.color) ?? m.set(p.color, []).get(p.color)).push(p);
      groups = [...m.entries()].sort((a, b) => b[1].reduce((s, p) => s + p.qty, 0) - a[1].reduce((s, p) => s + p.qty, 0))
        .map(([c, ps]) => ({ title: `${swatch({ color: c, type: 'Plate' })} ${esc(colorName(c))}`, parts: ps }));
    } else if (st.group === 'type') {
      const m = new Map();
      for (const p of list) (m.get(p.type) ?? m.set(p.type, []).get(p.type)).push(p);
      groups = [...m.entries()].map(([t, ps]) => ({ title: esc(typeName(t)), parts: ps }));
    } else {
      groups = Object.keys(set.steps).map(Number).filter((n) => n <= st.upto && set.steps[n].length).sort((a, b) => a - b)
        .map((n) => ({ title: `<span class="stepnum">${n}</span> Étape ${n}`, parts: set.steps[n], step: n }));
    }
    const sortParts = (ps) => [...ps].sort((a, b) => a.type.localeCompare(b.type) || sizeNum(a.size) - sizeNum(b.size) || a.color.localeCompare(b.color));

    app.innerHTML = `
      <div class="toolbar">
        <div><h1>Liste des pièces</h1><div class="muted">${esc(set.title)}</div></div>
        <span class="spacer"></span>
        <a class="btn" href="#/set/${encodeURIComponent(id)}">📖 Instructions</a>
        <a class="btn ghost" href="#/set/${encodeURIComponent(id)}/edit">✏️ Corriger</a>
        <button class="btn ghost" id="csv">⤓ CSV</button>
        <button class="btn ghost" id="blxml2">⤓ BrickLink</button>
      </div>
      <div class="parts-layout">
        <div class="summary">
          <div><div class="bigstat">${need}</div><div class="muted">pièces · ${refs} références</div></div>
          <div><div class="meter"><i style="width:${need ? (got / need) * 100 : 0}%"></i></div>
            <div class="muted" style="margin-top:6px">${got} / ${need} trouvées · ${refsDone}/${refs} réf.</div></div>
          <div><div class="muted" style="margin-bottom:6px">Grouper par</div>
            <div class="seg" id="seg">
              <button data-g="color" class="${st.group === 'color' ? 'on' : ''}">Couleur</button>
              <button data-g="type" class="${st.group === 'type' ? 'on' : ''}">Type</button>
              <button data-g="step" class="${st.group === 'step' ? 'on' : ''}">Étape</button>
            </div></div>
          <label class="inline">Jusqu'à l'étape <input type="number" id="upto" min="1" max="${maxStep}" value="${st.upto}"></label>
          <label class="inline"><input type="checkbox" id="hideDone" ${st.hideDone ? 'checked' : ''}> Masquer les pièces complètes</label>
          <div class="buy"><div class="muted" style="margin-bottom:6px">Acheter les pièces</div>
            <button class="btn small primary" id="blxml">🛒 Liste BrickLink</button>
            <div class="muted small">Fichier des pièces <b>manquantes</b> (.bsx), à importer dans une Wanted List BrickLink.${list.some((p) => !partRef(p)) ? ` ${list.filter((p) => !partRef(p)).length} référence(s) sans numéro, à chercher à la main (réf. ?).` : ''}</div></div>
          ${unsure ? `<div class="unsure">⚠︎ ${unsure} référence(s) relevée(s) avec incertitude depuis les photos : vérifiez sur la page de l'étape.</div>` : ''}
          <button class="btn small ghost" id="reset">Remettre le tri à zéro</button>
        </div>
        <div id="groups">${groups.map((g) => {
          const ps = (st.group === 'step' ? g.parts : sortParts(g.parts)).filter((p) => !(st.hideDone && st.group !== 'step' && (found[partKey(p)] ?? 0) >= p.qty));
          if (!ps.length) return '';
          return `<section class="group"><h2>${g.title}<span class="count">${g.parts.reduce((a, p) => a + p.qty, 0)} pcs</span>
            ${g.step ? `<a class="btn small ghost" href="#/set/${encodeURIComponent(id)}/step/${g.step}">voir</a>` : ''}</h2>
            <div class="rows">${ps.map((p) => {
              if (st.group === 'step') return partRow(p);
              const k = partKey(p), f = Math.min(found[k] ?? 0, p.qty);
              const steps = [...new Set(p.steps)];
              return `<div class="part ${f >= p.qty ? 'done' : ''}" data-k="${esc(k)}" data-q="${p.qty}">${partIcon(p)}
                <div class="name">${esc(partLabel(p))}${p.unsure ? ' <span class="unsure" title="Lecture incertaine">⚠︎</span>' : ''}
                <small>${esc(colorName(p.color))} · ${refLink(p)} · étape${steps.length > 1 ? 's' : ''} ${steps.slice(0, 6).join(', ')}${steps.length > 6 ? '…' : ''}</small></div>
                <div class="tally"><button data-d="-1" aria-label="Moins">−</button><span class="val">${f} / ${p.qty}</span><button data-d="1" aria-label="Plus">+</button></div></div>`;
            }).join('')}</div></section>`;
        }).join('')}</div>
      </div>`;

    $('#seg').onclick = (e) => { const b = e.target.closest('button'); if (b) { st.group = b.dataset.g; store.set('partsGroup', st.group); draw(); } };
    $('#upto').onchange = (e) => { st.upto = Math.min(maxStep, Math.max(1, +e.target.value || maxStep)); draw(); };
    $('#hideDone').onchange = (e) => { st.hideDone = e.target.checked; draw(); };
    $('#reset').onclick = () => { if (confirm('Remettre tous les compteurs à zéro ?')) { foundAll[id] = {}; Object.keys(found).forEach((k) => delete found[k]); save(); draw(); } };
    $('#csv').onclick = () => downloadCSV(set, list);
    $('#blxml2').onclick = () => $('#blxml').click();
    $('#blxml').onclick = () => {
      const items = list.map((p) => ({ p, q: p.qty - Math.min(p.qty, found[partKey(p)] ?? 0) })).filter((x) => x.q > 0 && partRef(x.p));
      if (!items.length) return toast('Rien à acheter : toutes les pièces référencées sont trouvées');
      const xml = '<INVENTORY>\n' + items.map(({ p, q }) => `  <ITEM><ITEMTYPE>P</ITEMTYPE><ITEMID>${partRef(p)}</ITEMID>${BL_COLOR[p.color] ? `<COLOR>${BL_COLOR[p.color]}</COLOR>` : ''}<MINQTY>${q}</MINQTY></ITEM>`).join('\n') + '\n</INVENTORY>';
      const nb = items.reduce((t, x) => t + x.q, 0);
      const xe = (v) => esc(v);
      const bsx = '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE BrickStoreXML>\n<BrickStoreXML>\n <Inventory>\n' + items.map(({ p, q }) =>
        `  <Item>\n   <ItemID>${xe(partRef(p))}</ItemID>\n   <ItemTypeID>P</ItemTypeID>\n   <ItemName>${xe(partLabel(p))}</ItemName>\n` +
        (BL_COLOR[p.color] ? `   <ColorID>${BL_COLOR[p.color]}</ColorID>\n   <ColorName>${xe(p.color)}</ColorName>\n` : '') +
        `   <Qty>${q}</Qty>\n  </Item>`).join('\n') + '\n </Inventory>\n</BrickStoreXML>\n';
      const d = document.createElement('dialog'); d.className = 'blx';
      d.innerHTML = `<h2 style="margin:0">🛒 Acheter sur BrickLink</h2>
        <p class="hint">${nb} pièces manquantes, ${items.length} références (les pièces déjà cochées comme trouvées sont exclues).</p>
        <ol class="blsteps">
          <li>Téléchargez la liste : <button class="btn small primary" id="blbsx">⤓ Fichier .bsx</button></li>
          <li>Ouvrez <a href="https://www.bricklink.com/v2/wanted/upload.page" target="_blank" rel="noopener">BrickLink › Wanted List › Upload ↗</a>, connectez-vous (compte LEGO) et importez le fichier <b>.bsx</b> (format BrickStore, accepté avec .ldr, .lxf et .io).</li>
          <li>Vérifiez les pièces proposées puis validez l'import.</li>
          <li>Ajoutez-les à une nouvelle Wanted List (par ex. « ${esc(set.title)} »).</li>
          <li>Ouvrez cette Wanted List et cliquez <b>Buy All</b> : BrickLink propose les vendeurs qui ont le plus de pièces.</li>
        </ol>
        <details><summary class="muted">Autre méthode : XML à coller (ancienne page BrickLink)</summary>
          <p class="hint">Sur <a href="https://www.bricklink.com/wantedXML.asp" target="_blank" rel="noopener">wantedXML.asp ↗</a>, collez ce XML : <button class="btn small" id="blcp">📋 Copier le XML</button> <button class="btn small ghost" id="bldl">⤓ .xml</button></p>
          <textarea readonly rows="6" spellcheck="false">${esc(xml)}</textarea></details>
        <menu><button class="btn" id="blclose">Fermer</button></menu>`;
      document.body.append(d);
      const ta = d.querySelector('textarea');
      d.querySelector('#blbsx').onclick = () => { download(new Blob([bsx], { type: 'application/xml' }), `${slug(set.title)}.bsx`); toast('Fichier .bsx téléchargé'); };
      d.querySelector('#bldl').onclick = () => { download(new Blob([xml], { type: 'application/xml' }), `${slug(set.title)}-bricklink.xml`); toast('Fichier XML téléchargé'); };
      d.querySelector('#blcp').onclick = async () => {
        try { await navigator.clipboard.writeText(xml); toast('✓ XML copié'); }
        catch { ta.focus(); ta.select(); document.execCommand?.('copy'); toast('XML sélectionné : copiez-le'); }
      };
      ta.onfocus = () => ta.select();
      d.querySelector('#blclose').onclick = () => d.close();
      d.onclose = () => d.remove();
      d.showModal();
    };
    $('#groups').onclick = (e) => {
      if (e.target.closest('a')) return;
      const th = e.target.closest('.pthumb');
      if (th) return showPart3D({ type: th.dataset.type, size: th.dataset.size, color: th.dataset.color });
      const b = e.target.closest('.tally button'); const row = e.target.closest('.part[data-k]');
      if (!row) return;
      const k = row.dataset.k, q = +row.dataset.q;
      if (b) found[k] = Math.min(q, Math.max(0, (found[k] ?? 0) + +b.dataset.d));
      else found[k] = (found[k] ?? 0) >= q ? 0 : q; // toucher la ligne = tout trouvé / rien
      save(); const y = scrollY; draw(); scrollTo(0, y);
    };
  };
  draw();
  if (!V3) loadV3().then(() => { if (location.hash.endsWith('/parts')) { const y = scrollY; draw(); scrollTo(0, y); } }).catch(() => {});
}
const sizeNum = (s) => (s || '').split(/x|L/).filter(Boolean).reduce((a, n) => a * (+n || 1), 1);

function downloadCSV(set, list) {
  const rows = [['Quantité', 'Type', 'Dimensions', 'Couleur', 'Réf. BrickLink', 'Couleur BrickLink', 'Étapes']];
  for (const p of list) rows.push([p.qty, typeName(p.type), p.size, colorName(p.color), partRef(p) ?? '', BL_COLOR[p.color] ?? '', [...new Set(p.steps)].join(' ')]);
  const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
  download(new Blob(['\ufeff' + csv], { type: 'text/csv' }), `${slug(set.title)}-pieces.csv`);
}
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'notice';

/* ---------- Vue : éditeur ---------- */
async function viewEdit(id) {
  const set = await loadSet(id);
  if (!set) { app.innerHTML = '<div class="empty">Notice introuvable.</div>'; return; }
  crumbs(`<a href="#/">Bibliothèque</a> › <a href="#/set/${encodeURIComponent(id)}">${esc(set.title)}</a> › <b>Édition</b>`);
  // Copie de travail : par page, liste d'étapes {n, parts}
  const work = set.pages.map((p) => (p.steps ?? []).map((n) => ({ n, parts: structuredClone(set.steps[n] ?? []) })));
  let title = set.title;

  const typeOpts = Object.keys(TYPES).map((t) => `<option value="${t}">${esc(TYPES[t])}</option>`).join('');
  const colorOpts = Object.keys(COLORS).map((c) => `<option value="${c}">${esc(COLORS[c][0])}</option>`).join('');
  const sel = (opts, v, known) => `<select>${known[v] ? '' : `<option value="${esc(v)}">${esc(v)}</option>`}${opts.replace(`value="${v}"`, `value="${v}" selected`)}</select>`;

  const draw = () => {
    const next = Math.max(0, ...work.flat().map((s) => s.n)) + 1;
    app.innerHTML = `
      <div class="toolbar">
        <div><h1>Éditer la notice</h1><div class="muted">Associez les étapes à chaque page et listez leurs pièces.</div></div>
        <span class="spacer"></span>
        <button class="btn primary" id="save">Enregistrer</button>
        <a class="btn ghost" href="#/set/${encodeURIComponent(id)}">Annuler</a>
      </div>
      <div class="toolbar">
        ${set.builtin ? '' : `<label class="inline">Titre <input id="title" value="${esc(title)}" style="min-width:260px"></label>`}
        <span class="spacer"></span>
        <button class="btn small ghost" id="export">⤓ Exporter (.json)</button>
        ${set.builtin && set.overridden ? '<button class="btn small ghost danger" id="revert">Restaurer la liste d\'origine</button>' : ''}
        ${set.builtin ? '' : '<button class="btn small ghost danger" id="del">Supprimer la notice</button>'}
      </div>
      <div id="pages">${set.pages.map((p, i) => `
        <div class="edpage" data-p="${i}">
          <div><img loading="lazy" src="${esc(p.thumb)}" alt="Page ${i + 1}" data-full="${esc(p.img)}"><div class="muted" style="font-size:12px;margin-top:4px">Page ${i + 1}</div></div>
          <div>
            ${work[i].map((s, j) => `
              <div class="edstep" data-s="${j}">
                <div class="sh"><span class="muted">Étape</span><input type="number" class="sn" min="1" value="${s.n}">
                  <span class="spacer" style="flex:1"></span>
                  <button class="btn small ghost danger" data-act="delstep">Retirer l'étape</button></div>
                ${s.parts.map((x, k) => `
                  <div class="edrow" data-k="${k}">
                    ${sel(typeOpts, x.type, TYPES)}
                    <input type="text" value="${esc(x.size)}" placeholder="2x4" data-f="size">
                    ${sel(colorOpts, x.color, COLORS)}
                    <input type="number" min="1" value="${x.qty}" data-f="qty">
                    <button class="iconbtn ${x.unsure ? 'on' : ''}" data-act="unsure" title="Marquer incertain">⚠︎</button>
                    <button class="iconbtn" data-act="delpart" title="Supprimer">✕</button>
                  </div>`).join('')}
                <button class="btn small ghost" data-act="addpart">+ Pièce</button>
              </div>`).join('')}
            <button class="btn small" data-act="addstep" data-next="${next}">+ Étape</button>
          </div>
        </div>`).join('')}</div>`;

    $('#pages').onclick = (e) => {
      const b = e.target.closest('[data-act]');
      if (e.target.matches('img[data-full]')) return window.open(e.target.dataset.full, '_blank');
      if (!b) return;
      collect();
      const pi = +b.closest('.edpage').dataset.p; const si = +b.closest('.edstep')?.dataset.s; const ki = +b.closest('.edrow')?.dataset.k;
      const act = b.dataset.act;
      if (act === 'addstep') work[pi].push({ n: +b.dataset.next, parts: [] });
      if (act === 'delstep') work[pi].splice(si, 1);
      if (act === 'addpart') { const prev = work[pi][si].parts.at(-1); work[pi][si].parts.push({ type: prev?.type ?? 'Brick', size: '', color: prev?.color ?? 'Black', qty: 1 }); }
      if (act === 'delpart') work[pi][si].parts.splice(ki, 1);
      if (act === 'unsure') { const x = work[pi][si].parts[ki]; x.unsure ? delete x.unsure : (x.unsure = true); }
      const y = scrollY; draw(); scrollTo(0, y);
    };
    $('#save').onclick = async () => { collect(); await saveEdit(set, work, title); };
    $('#export').onclick = () => { collect(); exportSet(set, work, title); };
    $('#revert') && ($('#revert').onclick = async () => { if (confirm('Supprimer vos corrections et revenir à la liste d\'origine ?')) { await idbDel('overrides', id); cache.delete(id); toast('Liste d\'origine restaurée'); location.hash = `#/set/${encodeURIComponent(id)}/parts`; } });
    $('#del') && ($('#del').onclick = () => deleteSet(set));
  };
  const collect = () => {
    if ($('#title')) title = $('#title').value.trim() || title;
    document.querySelectorAll('.edpage').forEach((pe) => {
      const pi = +pe.dataset.p;
      pe.querySelectorAll('.edstep').forEach((se) => {
        const s = work[pi][+se.dataset.s];
        s.n = +se.querySelector('.sn').value || s.n;
        se.querySelectorAll('.edrow').forEach((re) => {
          const x = s.parts[+re.dataset.k]; const [ts, cs] = re.querySelectorAll('select');
          x.type = ts.value; x.color = cs.value;
          x.size = re.querySelector('[data-f=size]').value.trim().replace(/\s*[×X*]\s*/g, 'x');
          x.qty = Math.max(1, +re.querySelector('[data-f=qty]').value || 1);
        });
      });
    });
  };
  draw();
}

function workToData(work) {
  const steps = {}; const pageSteps = work.map((ss) => ss.map((s) => s.n));
  const seen = new Set();
  for (const ss of work) for (const s of ss) {
    if (seen.has(s.n)) throw new Error(`L'étape ${s.n} apparaît plusieurs fois`);
    seen.add(s.n); steps[s.n] = s.parts.filter((p) => p.type && p.qty > 0);
  }
  return { steps, pageSteps };
}

async function saveEdit(set, work, title) {
  let d;
  try { d = workToData(work); } catch (e) { return toast(e.message, 3500); }
  if (set.builtin) {
    await idbPut('overrides', d, set.id);
  } else {
    const u = await idbGet('sets', set.id);
    u.title = title; u.steps = d.steps; u.pages.forEach((p, i) => (p.steps = d.pageSteps[i]));
    await idbPut('sets', u);
  }
  cache.delete(set.id);
  toast('✓ Enregistré');
  location.hash = `#/set/${encodeURIComponent(set.id)}/parts`;
}

async function deleteSet(set) {
  if (!confirm(`Supprimer « ${set.title} » de ce navigateur ?`)) return;
  for (const p of set.pages) { await idbDel('blobs', p.imgKey); await idbDel('blobs', p.thumbKey); }
  await idbDel('sets', set.id);
  cache.delete(set.id);
  const pr = store.get('progress', {}); delete pr[set.id]; store.set('progress', pr);
  toast('Notice supprimée');
  location.hash = '#/';
}

async function exportSet(set, work, title) {
  let d;
  try { d = workToData(work); } catch (e) { return toast(e.message, 3500); }
  toast('Préparation de l\'export…');
  const toData = async (url) => {
    const b = await (await fetch(url)).blob();
    return new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
  };
  const out = { format: 'makelego/1', title, steps: d.steps, pages: [] };
  for (let i = 0; i < set.pages.length; i++) {
    const p = set.pages[i];
    out.pages.push({ steps: d.pageSteps[i], img: await toData(p.img), thumb: await toData(p.thumb) });
  }
  download(new Blob([JSON.stringify(out)], { type: 'application/json' }), `${slug(title)}.makelego.json`);
}

/* ---------- Import ---------- */
function openImport() {
  const dlg = $('#importDialog'), form = $('#importForm');
  form.reset(); form.querySelector('.progress').hidden = true; $('#importGo').disabled = false;
  form.files.onchange = () => {
    const f = form.files.files[0];
    if (f && !form.title.value) form.title.value = f.name.replace(/\.(pdf|json|jpe?g|png|webp)$/i, '').replace(/\.makelego$/, '').replace(/[-_]+/g, ' ');
  };
  form.onsubmit = async (e) => {
    if (e.submitter?.value !== 'ok') return;
    e.preventDefault();
    const files = [...form.files.files];
    if (!files.length || !form.title.value.trim()) return;
    $('#importGo').disabled = true;
    const prog = form.querySelector('.progress'); prog.hidden = false;
    const setP = (r, label) => { prog.querySelector('.bar').style.width = `${r * 100}%`; prog.querySelector('.label').textContent = label; };
    try {
      const id = await importFiles(form.title.value.trim(), files, setP);
      dlg.close();
      toast('✓ Notice importée — ajoutez maintenant ses pièces');
      location.hash = `#/set/${encodeURIComponent(id)}`;
    } catch (err) {
      console.error(err); toast('Import impossible : ' + err.message, 4000); $('#importGo').disabled = false; prog.hidden = true;
    }
  };
  dlg.showModal();
}

async function importFiles(title, files, progress) {
  const id = 'u-' + Date.now().toString(36);
  const pages = [];
  let steps = {};
  const addPage = async (blob, thumb, st = []) => {
    const i = pages.length, k = `${id}/${i}`;
    await idbPut('blobs', blob, k + '/img'); await idbPut('blobs', thumb, k + '/thumb');
    pages.push({ img: k + '/img', thumb: k + '/thumb', steps: st });
  };
  const pdfs = files.filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
  const imgs = files.filter((f) => f.type.startsWith('image/')).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const jsons = files.filter((f) => /\.json$/i.test(f.name));

  for (const j of jsons) {
    const data = JSON.parse(await j.text());
    if (data.format !== 'makelego/1') throw new Error('fichier .json non reconnu');
    for (let i = 0; i < data.pages.length; i++) {
      progress(i / data.pages.length, `Page ${i + 1} / ${data.pages.length}`);
      const p = data.pages[i];
      await addPage(await (await fetch(p.img)).blob(), await (await fetch(p.thumb)).blob(), p.steps ?? []);
    }
    steps = { ...steps, ...data.steps };
  }
  if (pdfs.length) {
    const pdfjs = await import('./vendor/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', location.href).href;
    for (const f of pdfs) {
      const doc = await pdfjs.getDocument({ data: await f.arrayBuffer() }).promise;
      for (let n = 1; n <= doc.numPages; n++) {
        progress((n - 1) / doc.numPages, `${f.name} — page ${n} / ${doc.numPages}`);
        const pg = await doc.getPage(n);
        const vp0 = pg.getViewport({ scale: 1 });
        const vp = pg.getViewport({ scale: Math.min(4, 1400 / vp0.width) });
        const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
        await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
        await addPage(await canvasBlob(cv, 0.82), await canvasBlob(scaleCanvas(cv, 240), 0.7));
        pg.cleanup();
      }
      await doc.destroy();
    }
  }
  for (let i = 0; i < imgs.length; i++) {
    progress(i / imgs.length, `Image ${i + 1} / ${imgs.length}`);
    const bmp = await createImageBitmap(imgs[i]);
    const cv = document.createElement('canvas'); const s = Math.min(1, 1400 / bmp.width);
    cv.width = Math.round(bmp.width * s); cv.height = Math.round(bmp.height * s);
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    await addPage(await canvasBlob(cv, 0.82), await canvasBlob(scaleCanvas(cv, 240), 0.7));
  }
  if (!pages.length) throw new Error('aucune page trouvée');
  progress(1, 'Enregistrement…');
  await idbPut('sets', { id, title, created: Date.now(), pages, steps });
  if (navigator.storage?.persist) navigator.storage.persist();
  return id;
}
const canvasBlob = (cv, q) => new Promise((r) => cv.toBlob(r, 'image/jpeg', q));
function scaleCanvas(src, w) {
  const c = document.createElement('canvas'); c.width = w; c.height = Math.round((src.height * w) / src.width);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c;
}

/* ---------- Routeur ---------- */
let keyHandler = null;
document.addEventListener('keydown', (e) => keyHandler?.(e));
async function route() {
  keyHandler = null;
  viewer3d?.destroy(); viewer3d = null;
  const h = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  try {
    if (h[0] === 'set' && h[1]) {
      if (h[2] === 'parts') return await viewParts(h[1]);
      if (h[2] === 'edit') return await viewEdit(h[1]);
      if (h[2] === 'p') return await viewSet(h[1], h[3]);
      if (h[2] === 'scan') return await viewSet(h[1]);
      const set = await loadSet(h[1]);
      if (set?.model) return await view3D(h[1], h[2] === 's' || h[2] === 'step' ? h[3] : undefined);
      if (h[2] === 'step') {
        const i = set?.pages.findIndex((p) => p.steps?.includes(+h[3]));
        return await viewSet(h[1], i >= 0 ? i : undefined);
      }
      return await viewSet(h[1]);
    }
    await viewLibrary();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="empty">Erreur : ${esc(e.message)}</div>`;
  } finally {
    if (!/^#\/set\/[^/]+(\/p\/\d+)?$/.test(location.hash)) scrollTo(0, 0);
  }
}
// (le lecteur met à jour l'URL via replaceState, qui ne déclenche pas hashchange)
addEventListener('hashchange', route);
route();

/* ---------- PWA ---------- */
if ('serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(console.warn));
}
let deferredPrompt;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; $('#installBtn').hidden = false; });
$('#installBtn').onclick = async () => { $('#installBtn').hidden = true; await deferredPrompt?.prompt(); deferredPrompt = null; };
