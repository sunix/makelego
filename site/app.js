// MakeLego — PWA d'instructions de montage
// Données intégrées : data/library.json → data/<id>/set.json
// Données utilisateur : IndexedDB (sets importés, images, corrections de pièces)

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
/* ---------- Langue : anglais par défaut, français en option ---------- */
const LANG = (() => { try { return JSON.parse(localStorage.getItem('ml:lang')) || 'en'; } catch { return 'en'; } })();
const T = (en, fr) => (LANG === 'fr' ? fr : en);
document.documentElement.lang = LANG;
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
  'Dark Azure': ['Azur foncé', '#078bc9'],
};
const TYPES = {
  'Brick': 'Brique', 'Plate': 'Plaque', 'Tile': 'Plaque lisse', 'Round Brick': 'Brique ronde',
  'Round Plate': 'Plaque ronde', 'Round Plate with hole': 'Plaque ronde trouée', 'Round Tile': 'Plaque ronde lisse',
  'Corner Brick': "Brique d'angle", 'Corner Plate': "Plaque d'angle", 'Slope': 'Pente', 'Inverted Slope': 'Pente inversée', 'Stepped Plate': 'Pente courbe inversée',
  'Wedge Plate': 'Plaque biseautée', 'Jumper Plate': 'Plaque jumper', 'Technic Brick': 'Brique Technic',
  'Axle': 'Axe', 'Bar': 'Barre', 'Other': 'Autre',
  'Wedge Plate Left': 'Plaque biseautée gauche', 'Wedge Plate Right': 'Plaque biseautée droite',
  'Quarter Round Tile': 'Plaque lisse quart de rond', 'Tile with Cutouts': 'Plaque lisse à découpes',
  'Round Corner Plate': "Plaque d'angle arrondie", 'Round Corner Plate with Cutout': "Plaque d'angle arrondie évidée",
  'Macaroni Tile': 'Plaque lisse macaroni', 'Bracket': 'Équerre', 'Curved Brick': 'Brique courbe',
};
const TYPES_EN = { 'Stepped Plate': 'Inverted Curved Slope' };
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
  'Tile|1x1': '3070', 'Tile|1x2': '3069', 'Tile|1x4': '2431', 'Tile|1x8': '4162', 'Tile|2x2': '3068', 'Tile|2x4': '87079',
  'Corner Brick|2x2': '2357', 'Stepped Plate|1x2': '24201', 'Corner Plate|2x2': '2420', 'Jumper Plate|1x2': '15573',
  'Round Brick|2x2': '3941', 'Round Brick|4x4': '87081', 'Round Plate|1x1': '4073', 'Round Plate|2x2': '4032',
  'Round Plate with hole|4x4': '60474', 'Round Tile|1x1': '98138', 'Round Tile|2x2': '14769',
  'Wedge Plate|2x4': '51739', 'Wedge Plate Left|2x2': '24299', 'Wedge Plate Right|2x2': '24307',
  'Wedge Plate Left|4x2': '65429', 'Wedge Plate Right|4x2': '65426', 'Quarter Round Tile|1x1': '25269',
  'Tile with Cutouts|2x2': '3396', 'Round Corner Plate|3x3': '30357', 'Round Corner Plate with Cutout|3x3': '68568',
  'Macaroni Tile|2x2': '27925', 'Bracket|1x1-1x2': '73825', 'Curved Brick|1x4': '6191',
  'Axle|3L': '4519', 'Axle|4L': '3705', 'Axle|5L': '32073', 'Axle|6L': '3706', 'Axle|8L': '3707', 'Axle|10L': '3737', 'Axle|12L': '3708',
};
const BL_COLOR = {
  'White': 1, 'Tan': 2, 'Yellow': 3, 'Orange': 4, 'Red': 5, 'Green': 6, 'Blue': 7, 'Black': 11, 'Trans-Clear': 12,
  'Trans-Black': 13, 'Trans-Red': 17, 'Lime': 34, 'Dark Red': 59, 'Dark Blue': 63, 'Dark Tan': 69, 'Dark Bluish Gray': 85,
  'Light Bluish Gray': 86, 'Reddish Brown': 88, 'Flat Silver': 95, 'Pearl Gold': 115, 'Dark Azure': 153, 'Medium Azure': 156,
};
const partRef = (p) => p.ref ?? BL_PART[`${p.type}|${p.size}`] ?? null;
function refLink(p) {
  const r = partRef(p), c = BL_COLOR[p.color];
  if (!r) return `<a class="ref" target="_blank" rel="noopener" href="https://www.bricklink.com/v2/search.page?q=${encodeURIComponent(`${p.type} ${p.size}`)}" title="${T('Unknown reference: search on BrickLink', 'Référence inconnue : chercher sur BrickLink')}">${T('ref.', 'réf.')} ? 🔎</a>`;
  return `<a class="ref" target="_blank" rel="noopener" href="https://www.bricklink.com/v2/catalog/catalogitem.page?P=${encodeURIComponent(r)}${c ? `#T=S&C=${c}` : ''}" title="${T('View and buy on BrickLink', 'Voir et acheter sur BrickLink')}">${T('ref.', 'réf.')} ${esc(r)}</a>`;
}
const FLAT = new Set(['Tile', 'Round Tile', 'Quarter Round Tile', 'Tile with Cutouts', 'Macaroni Tile', 'Axle', 'Bar']);
const colorName = (c) => (LANG === 'fr' ? COLORS[c]?.[0] ?? c : c);
const colorHex = (c) => COLORS[c]?.[1] ?? '#777';
const typeName = (t) => (LANG === 'fr' ? TYPES[t] ?? t : TYPES_EN[t] ?? t);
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
  return `<img class="pthumb" src="${V3.partThumb(mid, p.color)}" alt="" data-mid="${esc(mid)}" data-type="${esc(p.type)}" data-size="${esc(p.size)}" data-color="${esc(p.color)}" title="${T('View in 3D', 'Voir en 3D')}">`;
}
async function loadV3() { V3 ??= await import('./js/viewer3d.js'); return V3; }
async function showPart3D(p) {
  const V = await loadV3();
  const mid = V.L.modelId(p.type, p.size); if (!mid) return;
  const d = document.createElement('dialog'); d.className = 'part3d';
  d.innerHTML = `<div class="p3head"><div><b>${esc(partLabel(p))}</b><div class="muted">${esc(colorName(p.color))} · ${refLink(p)}</div></div>
    <button class="btn small ghost" value="close" aria-label="${T('Close', 'Fermer')}">✕</button></div>
    <canvas></canvas><p class="hint">${T('Drag to rotate, pinch or scroll to zoom.', 'Faites glisser pour tourner, pincez ou molette pour zoomer.')}</p>`;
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
    <div class="name">${esc(partLabel(p))}${p.unsure ? ` <span class="unsure" title="${T('Uncertain reading: check on the page', 'Lecture incertaine : vérifiez sur la page')}">⚠︎</span>` : ''}
      <small>${esc(colorName(p.color))} · ${refLink(p)}</small></div>${extra || `<span class="qty">×${p.qty}</span>`}</div>`;
}

/* ---------- Vue : bibliothèque ---------- */
async function viewLibrary() {
  crumbs(`<b>${T('Library', 'Bibliothèque')}</b>`);
  const items = await listSets();
  const progress = store.get('progress', {});
  const cards = await Promise.all(items.map(async (it) => {
    let cover = it.cover, pages = 0, meta = '';
    if (it.builtin) {
      const s = await loadSet(it.id).catch(() => null);
      pages = s?.pages.length ?? 0;
      meta = s ? `${countPieces(s)} ${T('pieces', 'pièces')} · ${stepCount(s)} ${T('steps', 'étapes')}` : '';
    } else {
      cover = it.coverKey ? await blobUrl(it.coverKey) : '';
      pages = it.pageCount;
      const n = Object.values(it.steps || {}).flat().reduce((a, p) => a + p.qty, 0);
      meta = `${pages} pages${n ? ` · ${n} ${T('pieces', 'pièces')}` : ''}`;
    }
    let pct = pages ? Math.round(((progress[it.id] ?? 0) / Math.max(1, pages - 1)) * 100) : 0;
    if (it.builtin) {
      const s = await loadSet(it.id).catch(() => null);
      if (s?.model) { const st = stepNumbers(s); const cur = store.get('progress3d', {})[it.id]; pct = cur ? Math.round((st.indexOf(cur) / Math.max(1, st.length - 1)) * 100) : 0; }
    }
    return `<a class="card" href="#/set/${encodeURIComponent(it.id)}">
      <div class="cover" style="background-image:url('${esc(cover)}')">${it.builtin ? '' : `<span class="badge">${T('Imported', 'Importé')}</span>`}</div>
      <div class="body"><div class="title">${esc(it.title)}</div><div class="meta">${meta}</div>
      <div class="bar"><i style="width:${pct}%"></i></div></div></a>`;
  }));
  app.innerHTML = `
    <div class="toolbar"><div><h1>${T('My instructions', 'Mes instructions')}</h1><div class="muted">${T('Tap a set to follow it step by step.', 'Touchez une notice pour la suivre étape par étape.')}</div></div></div>
    <div class="grid">${cards.join('')}
      <button class="card add" id="addSet"><span class="plus">+</span>${T('Add instructions', 'Ajouter des instructions')}<small>${T('PDF, images or .json export', 'PDF, images ou export .json')}</small></button>
    </div>`;
  $('#addSet').onclick = openImport;
}

/* ---------- Vue : lecteur ---------- */
async function viewSet(id, pageArg) {
  const set = await loadSet(id);
  if (!set) { app.innerHTML = `<div class="empty">${T('Instructions not found.', 'Notice introuvable.')}</div>`; return; }
  const progress = store.get('progress', {});
  let page = pageArg != null ? +pageArg : (progress[id] ?? firstStepPage(set));
  page = Math.min(Math.max(0, page), set.pages.length - 1);
  crumbs(`<a href="#/">${T('Library', 'Bibliothèque')}</a> › <b>${esc(set.title)}</b>`);

  app.innerHTML = `
    <div class="toolbar">
      ${set.model ? `<a class="btn primary" href="#/set/${encodeURIComponent(id)}">🧊 ${T('3D instructions', 'Instructions 3D')}</a>` : ''}
      <a class="btn" href="#/set/${encodeURIComponent(id)}/parts">🧱 ${T('Parts list', 'Liste des pièces')}</a>
      <a class="btn ghost" href="#/set/${encodeURIComponent(id)}/edit">✏️ ${T('Edit parts', 'Éditer les pièces')}</a>
      <span class="spacer"></span>
      <label class="inline">${T('Go to step', "Aller à l'étape")} <input type="number" id="gotoStep" min="1" placeholder="#"></label>
      ${set.builtin ? `<button class="btn ghost" id="offline">⤓ ${T('Offline', 'Hors-ligne')}</button>` : ''}
    </div>
    <div class="viewer">
      <div class="stage" id="stage">
        <button class="navbtn prev" id="prev" aria-label="${T('Previous page', 'Page précédente')}">‹</button>
        <div class="imgwrap" id="imgwrap"><img class="page" id="pageImg" alt=""></div>
        <button class="navbtn next" id="next" aria-label="${T('Next page', 'Page suivante')}">›</button>
        <div class="footer">
          <input type="range" id="slider" min="0" max="${set.pages.length - 1}" aria-label="Page">
          <span class="pageno" id="pageno"></span>
        </div>
        <div class="thumbs" id="thumbs">${set.pages.map((p, i) => `<button data-i="${i}" aria-label="Page ${i + 1}"><img loading="lazy" src="${esc(p.thumb)}" alt=""></button>`).join('')}</div>
      </div>
      <aside class="side">
        <div class="head"><h2 id="sideTitle">${T('Parts on this page', 'Pièces de cette page')}</h2><div class="muted" id="sideSub"></div></div>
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
    if (i >= 0) show(i); else toast(T(`Step ${n} not found`, `Étape ${n} introuvable`));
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
    $('#sideTitle').textContent = T('Parts on this page', 'Pièces de cette page');
    sub.textContent = '';
    const t = countPieces(set);
    c.innerHTML = `<div class="empty">${T('No step on this page.', "Pas d'étape sur cette page.")}${t ? `<br><br>${T(`This set has <b>${t}</b> pieces in total.`, `La notice compte <b>${t}</b> pièces au total.`)}<br><br><a class="btn small" href="#/set/${encodeURIComponent(set.id)}/parts">${T('See the list', 'Voir la liste')}</a>` : ''}</div>`;
    return;
  }
  $('#sideTitle').textContent = steps.length > 1 ? `${T('Steps', 'Étapes')} ${steps[0]}–${steps[steps.length - 1]}` : `${T('Step', 'Étape')} ${steps[0]}`;
  const last = Math.max(...steps), total = countPieces(set);
  const used = totals(set, last).reduce((a, x) => a + x.qty, 0);
  sub.textContent = total ? T(`${used} / ${total} pieces placed after this page`, `${used} / ${total} pièces posées après cette page`) : '';
  c.innerHTML = steps.map((n) => {
    const parts = set.steps[n] ?? [];
    return `<div class="stepblock"><h3><span class="stepnum">${n}</span>${parts.length ? `${parts.reduce((a, x) => a + x.qty, 0)} ${T('piece(s)', 'pièce(s)')}` : `<span class="muted">${T('no new piece', 'aucune nouvelle pièce')}</span>`}</h3>
      ${parts.map((x) => partRow(x)).join('')}</div>`;
  }).join('');
}

/* ---------- Vue : instructions 3D ---------- */
let viewer3d = null;
function stepNumbers(set) { return Object.keys(set.steps).map(Number).sort((a, b) => a - b); }

async function view3D(id, stepArg) {
  const set = await loadSet(id);
  if (!set) { app.innerHTML = `<div class="empty">${T('Instructions not found.', 'Notice introuvable.')}</div>`; return; }
  crumbs(`<a href="#/">${T('Library', 'Bibliothèque')}</a> › <b>${esc(set.title)}</b>`);
  app.innerHTML = `<div class="empty">${T('Loading the 3D model…', 'Chargement du modèle 3D…')}</div>`;
  const V = await import('./js/viewer3d.js');
  const model = await V.L.loadModel(set.model);
  if (!document.body.contains(app)) return;
  const steps = stepNumbers(set);
  const prog = store.get('progress3d', {});
  // sans numéro d'étape (#/set/id ou #/set/id/s/) : présentation du modèle fini + bouton Démarrer
  let intro = stepArg == null || stepArg === '';
  let idx = intro ? steps.length - 1 : Math.max(0, steps.indexOf(+stepArg));

  app.innerHTML = `
    <div class="toolbar">
      <a class="btn" href="#/set/${encodeURIComponent(id)}/parts">🧱 ${T('Parts list', 'Liste des pièces')}</a>
      ${set.pages?.length ? `<a class="btn ghost" href="#/set/${encodeURIComponent(id)}/scan">📄 ${T('Original booklet', "Livret d'origine")}</a>` : ''}
      <span class="spacer"></span>
      <label class="inline">${T('Go to step', "Aller à l'étape")} <input type="number" id="gotoStep" min="1" max="${steps.at(-1)}" placeholder="#"></label>
    </div>
    <div class="viewer">
      <div class="stage stage3d" id="stage">
        <div class="canvwrap"><canvas id="c3d" aria-label="${T('3D view of the step', "Vue 3D de l'étape")}"></canvas></div>
        <div class="callout" id="callout"></div>
        <div class="stagetools">
          <button class="btn small" id="resetView" title="${T('Reset the view', 'Recentrer la vue')}">⟲ ${T('View', 'Vue')}</button>
        </div>
        <button class="navbtn prev" id="prev" aria-label="${T('Previous step', 'Étape précédente')}">‹</button>
        <button class="navbtn next" id="next" aria-label="${T('Next step', 'Étape suivante')}">›</button>
        <button class="btn primary big startover" id="startOver">▶ ${T('Start', 'Démarrer')}</button>
        <div class="hint3d">${T('Drag to rotate · scroll / pinch to zoom', 'Glisser pour tourner · molette / pincer pour zoomer')}</div>
        <div class="footer">
          <input type="range" id="slider" min="0" max="${steps.length - 1}" aria-label="${T('Step', 'Étape')}">
          <span class="pageno" id="pageno"></span>
        </div>
      </div>
      <aside class="side">
        <div class="head"><h2 id="sideTitle"></h2><div class="muted" id="sideSub"></div></div>
        <div class="content" id="sideContent"></div>
      </aside>
    </div>`;

  viewer3d?.destroy();
  viewer3d = V.mountViewer($('#c3d'), model, { steps });
  const total = countPieces(set);

  const showIntro = () => {
    viewer3d.show(steps.at(-1)); viewer3d.spin(true);
    $('#stage').classList.add('intro');
    $('#callout').innerHTML = '';
    $('#prev').disabled = true; $('#next').disabled = false;
    $('#pageno').textContent = T('Overview', 'Aperçu');
    $('#sideTitle').textContent = set.title;
    $('#sideSub').textContent = set.subtitle ?? '';
    const saved = prog[id], si = steps.indexOf(saved);
    $('#sideContent').innerHTML = `<div class="intro-box">
      <p class="muted">${T(`${total} pieces · ${steps.at(-1)} steps`, `${total} pièces · ${steps.at(-1)} étapes`)}</p>
      <button class="btn primary big" id="startBtn">▶ ${T('Start', 'Démarrer')}</button>
      ${si > 0 ? `<button class="btn" id="resumeBtn">${T(`Resume at step ${saved}`, `Reprendre à l'étape ${saved}`)}</button>` : ''}
      <a class="btn ghost" href="#/set/${encodeURIComponent(id)}/parts">🧱 ${T('Parts list', 'Liste des pièces')}</a></div>`;
    $('#startBtn').onclick = () => start(0);
    $('#resumeBtn') && ($('#resumeBtn').onclick = () => start(si));
  };
  const start = (i) => {
    intro = false;
    viewer3d.spin(false);
    $('#stage').classList.remove('intro');
    history.pushState(null, '', `#/set/${encodeURIComponent(id)}/s/${steps[i]}`);
    show(i);
  };
  const show = (i, animate = false) => {
    if (intro) return start(Math.min(Math.max(0, i), steps.length - 1));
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
    $('#pageno').textContent = `${T('Step', 'Étape')} ${n} / ${steps.at(-1)}`;
    $('#prev').disabled = idx === 0; $('#next').disabled = idx === steps.length - 1;
    $('#sideTitle').textContent = `${T('Step', 'Étape')} ${n}`;
    const used = totals(set, n).reduce((a, x) => a + x.qty, 0);
    $('#sideSub').textContent = T(`${used} / ${total} pieces placed`, `${used} / ${total} pièces posées`);
    let note = model.notes?.[n];
    if (note && typeof note === 'object') note = note[LANG] ?? note.en;
    $('#sideContent').innerHTML = (note ? `<p class="note">${esc(note)}</p>` : '') + (parts.length
      ? `<div class="stepblock">${parts.map((x) => partRow(x)).join('')}</div>`
      : note || n === steps.at(-1) ? '' : `<div class="empty">${T('No new piece: turn or assemble the model as shown.', 'Pas de nouvelle pièce : retournez ou assemblez le modèle comme montré.')}</div>`)
      + (n === steps.at(-1) ? `<div class="empty">🎉 ${T('Model complete!', 'Modèle terminé !')}</div>` : '');
    const pr = store.get('progress3d', {}); pr[id] = n; store.set('progress3d', pr);
    history.replaceState(null, '', `#/set/${encodeURIComponent(id)}/s/${n}`);
  };
  $('#prev').onclick = () => show(idx - 1);
  $('#next').onclick = () => (intro ? start(0) : show(idx + 1, true));
  $('#slider').oninput = (e) => show(+e.target.value);
  $('#resetView').onclick = () => viewer3d.resetView();
  $('#startOver').onclick = () => start(0);
  $('#gotoStep').onchange = (e) => {
    const i = steps.indexOf(+e.target.value);
    if (i >= 0) show(i); else toast(T(`Step ${e.target.value} not found`, `Étape ${e.target.value} introuvable`));
    e.target.value = '';
  };
  keyHandler = (e) => {
    if (e.target.matches('input,select,textarea')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); intro ? start(0) : show(idx + 1, true); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); if (!intro) show(idx - 1); }
  };
  if (intro) showIntro(); else show(idx);
}

async function makeOffline(set) {
  if (!('caches' in window)) return toast(T('Cache not available in this browser', 'Cache non disponible dans ce navigateur'));
  const c = await caches.open('ml-data-v1');
  let n = 0;
  const urls = set.pages.flatMap((p) => [p.img, p.thumb]);
  for (const u of urls) {
    if (!(await c.match(u))) { try { await c.add(u); } catch {} }
    n++; if (n % 10 === 0) toast(`${T('Downloading…', 'Téléchargement…')} ${Math.round((n / urls.length) * 100)} %`);
  }
  toast(T('✓ Instructions available offline', '✓ Notice disponible hors-ligne'));
}

/* ---------- Vue : liste des pièces ---------- */
async function viewParts(id) {
  const set = await loadSet(id);
  if (!set) { app.innerHTML = `<div class="empty">${T('Instructions not found.', 'Notice introuvable.')}</div>`; return; }
  crumbs(`<a href="#/">${T('Library', 'Bibliothèque')}</a> › <a href="#/set/${encodeURIComponent(id)}">${esc(set.title)}</a> › <b>${T('Parts', 'Pièces')}</b>`);
  const maxStep = Math.max(0, ...Object.keys(set.steps).map(Number));
  const st = { group: store.get('partsGroup', 'color'), upto: maxStep, hideDone: false };
  const foundAll = store.get('found', {});
  const found = (foundAll[id] ??= {});
  const save = () => store.set('found', foundAll);

  if (!maxStep) {
    app.innerHTML = `<div class="empty">${T('No parts entered for these instructions.', 'Aucune pièce renseignée pour cette notice.')}<br><br>
      <a class="btn primary" href="#/set/${encodeURIComponent(id)}/edit">${T('Enter the parts list', 'Saisir la liste des pièces')}</a></div>`;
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
        .map((n) => ({ title: `<span class="stepnum">${n}</span> ${T('Step', 'Étape')} ${n}`, parts: set.steps[n], step: n }));
    }
    const sortParts = (ps) => [...ps].sort((a, b) => a.type.localeCompare(b.type) || sizeNum(a.size) - sizeNum(b.size) || a.color.localeCompare(b.color));

    app.innerHTML = `
      <div class="toolbar">
        <div><h1>${T('Parts list', 'Liste des pièces')}</h1><div class="muted">${esc(set.title)}</div></div>
        <span class="spacer"></span>
        <a class="btn" href="#/set/${encodeURIComponent(id)}">📖 Instructions</a>
        <a class="btn ghost" href="#/set/${encodeURIComponent(id)}/edit">✏️ ${T('Edit', 'Corriger')}</a>
        <button class="btn ghost" id="csv">⤓ CSV</button>
        <button class="btn ghost" id="blxml2">⤓ BrickLink</button>
      </div>
      <div class="parts-layout">
        <div class="summary">
          <div><div class="bigstat">${need}</div><div class="muted">${T('pieces', 'pièces')} · ${refs} ${T('references', 'références')}</div></div>
          <div><div class="meter"><i style="width:${need ? (got / need) * 100 : 0}%"></i></div>
            <div class="muted" style="margin-top:6px">${got} / ${need} ${T('found', 'trouvées')} · ${refsDone}/${refs} ${T('ref.', 'réf.')}</div></div>
          <div><div class="muted" style="margin-bottom:6px">${T('Group by', 'Grouper par')}</div>
            <div class="seg" id="seg">
              <button data-g="color" class="${st.group === 'color' ? 'on' : ''}">${T('Color', 'Couleur')}</button>
              <button data-g="type" class="${st.group === 'type' ? 'on' : ''}">Type</button>
              <button data-g="step" class="${st.group === 'step' ? 'on' : ''}">${T('Step', 'Étape')}</button>
            </div></div>
          <label class="inline">${T('Up to step', "Jusqu'à l'étape")} <input type="number" id="upto" min="1" max="${maxStep}" value="${st.upto}"></label>
          <label class="inline"><input type="checkbox" id="hideDone" ${st.hideDone ? 'checked' : ''}> ${T('Hide completed parts', 'Masquer les pièces complètes')}</label>
          <div class="buy"><div class="muted" style="margin-bottom:6px">${T('Buy the parts', 'Acheter les pièces')}</div>
            <button class="btn small primary" id="blxml">🛒 ${T('BrickLink list', 'Liste BrickLink')}</button>
            <div class="muted small">${T('File of the <b>missing</b> parts (.bsx), to import into a BrickLink Wanted List.', 'Fichier des pièces <b>manquantes</b> (.bsx), à importer dans une Wanted List BrickLink.')}${list.some((p) => !partRef(p)) ? ` ${list.filter((p) => !partRef(p)).length} ${T('reference(s) without a number, to look up by hand (ref. ?).', 'référence(s) sans numéro, à chercher à la main (réf. ?).')}` : ''}</div></div>
          ${unsure ? `<div class="unsure">⚠︎ ${unsure} ${T('reference(s) read with uncertainty from the photos: check on the step page.', "référence(s) relevée(s) avec incertitude depuis les photos : vérifiez sur la page de l'étape.")}</div>` : ''}
          <button class="btn small ghost" id="reset">${T('Reset counters', 'Remettre le tri à zéro')}</button>
        </div>
        <div id="groups">${groups.map((g) => {
          const ps = (st.group === 'step' ? g.parts : sortParts(g.parts)).filter((p) => !(st.hideDone && st.group !== 'step' && (found[partKey(p)] ?? 0) >= p.qty));
          if (!ps.length) return '';
          return `<section class="group"><h2>${g.title}<span class="count">${g.parts.reduce((a, p) => a + p.qty, 0)} pcs</span>
            ${g.step ? `<a class="btn small ghost" href="#/set/${encodeURIComponent(id)}/step/${g.step}">${T('view', 'voir')}</a>` : ''}</h2>
            <div class="rows">${ps.map((p) => {
              if (st.group === 'step') return partRow(p);
              const k = partKey(p), f = Math.min(found[k] ?? 0, p.qty);
              const steps = [...new Set(p.steps)];
              return `<div class="part ${f >= p.qty ? 'done' : ''}" data-k="${esc(k)}" data-q="${p.qty}">${partIcon(p)}
                <div class="name">${esc(partLabel(p))}${p.unsure ? ` <span class="unsure" title="${T('Uncertain reading', 'Lecture incertaine')}">⚠︎</span>` : ''}
                <small>${esc(colorName(p.color))} · ${refLink(p)} · ${T('step', 'étape')}${steps.length > 1 ? 's' : ''} ${steps.slice(0, 6).join(', ')}${steps.length > 6 ? '…' : ''}</small></div>
                <div class="tally"><button data-d="-1" aria-label="${T('Less', 'Moins')}">−</button><span class="val">${f} / ${p.qty}</span><button data-d="1" aria-label="${T('More', 'Plus')}">+</button></div></div>`;
            }).join('')}</div></section>`;
        }).join('')}</div>
      </div>`;

    $('#seg').onclick = (e) => { const b = e.target.closest('button'); if (b) { st.group = b.dataset.g; store.set('partsGroup', st.group); draw(); } };
    $('#upto').onchange = (e) => { st.upto = Math.min(maxStep, Math.max(1, +e.target.value || maxStep)); draw(); };
    $('#hideDone').onchange = (e) => { st.hideDone = e.target.checked; draw(); };
    $('#reset').onclick = () => { if (confirm(T('Reset all counters to zero?', 'Remettre tous les compteurs à zéro ?'))) { foundAll[id] = {}; Object.keys(found).forEach((k) => delete found[k]); save(); draw(); } };
    $('#csv').onclick = () => downloadCSV(set, list);
    $('#blxml2').onclick = () => $('#blxml').click();
    $('#blxml').onclick = () => {
      const items = list.map((p) => ({ p, q: p.qty - Math.min(p.qty, found[partKey(p)] ?? 0) })).filter((x) => x.q > 0 && partRef(x.p));
      if (!items.length) return toast(T('Nothing to buy: all referenced parts are found', 'Rien à acheter : toutes les pièces référencées sont trouvées'));
      const xml = '<INVENTORY>\n' + items.map(({ p, q }) => `  <ITEM><ITEMTYPE>P</ITEMTYPE><ITEMID>${partRef(p)}</ITEMID>${BL_COLOR[p.color] ? `<COLOR>${BL_COLOR[p.color]}</COLOR>` : ''}<MINQTY>${q}</MINQTY></ITEM>`).join('\n') + '\n</INVENTORY>';
      const nb = items.reduce((t, x) => t + x.q, 0);
      const xe = (v) => esc(v);
      const bsx = '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE BrickStoreXML>\n<BrickStoreXML>\n <Inventory>\n' + items.map(({ p, q }) =>
        `  <Item>\n   <ItemID>${xe(partRef(p))}</ItemID>\n   <ItemTypeID>P</ItemTypeID>\n   <ItemName>${xe(partLabel(p))}</ItemName>\n` +
        (BL_COLOR[p.color] ? `   <ColorID>${BL_COLOR[p.color]}</ColorID>\n   <ColorName>${xe(p.color)}</ColorName>\n` : '') +
        `   <Qty>${q}</Qty>\n  </Item>`).join('\n') + '\n </Inventory>\n</BrickStoreXML>\n';
      const d = document.createElement('dialog'); d.className = 'blx';
      const UP = '<a href="https://www.bricklink.com/v2/wanted/upload.page" target="_blank" rel="noopener">BrickLink › Wanted List › Upload ↗</a>';
      d.innerHTML = `<h2 style="margin:0">🛒 ${T('Buy on BrickLink', 'Acheter sur BrickLink')}</h2>
        <p class="hint">${T(`${nb} missing pieces, ${items.length} references (parts already marked as found are excluded).`, `${nb} pièces manquantes, ${items.length} références (les pièces déjà cochées comme trouvées sont exclues).`)}</p>
        <ol class="blsteps">
          <li>${T('Download the list:', 'Téléchargez la liste :')} <button class="btn small primary" id="blbsx">⤓ ${T('.bsx file', 'Fichier .bsx')}</button></li>
          <li>${T(`Open ${UP}, sign in (LEGO account) and import the <b>.bsx</b> file (BrickStore format, accepted along with .ldr, .lxf and .io).`, `Ouvrez ${UP}, connectez-vous (compte LEGO) et importez le fichier <b>.bsx</b> (format BrickStore, accepté avec .ldr, .lxf et .io).`)}</li>
          <li>${T('Check the suggested parts, then confirm the import.', "Vérifiez les pièces proposées puis validez l'import.")}</li>
          <li>${T(`Add them to a new Wanted List (e.g. “${esc(set.title)}”).`, `Ajoutez-les à une nouvelle Wanted List (par ex. « ${esc(set.title)} »).`)}</li>
          <li>${T('Open that Wanted List and click <b>Buy All</b>: BrickLink suggests the sellers that have the most parts.', 'Ouvrez cette Wanted List et cliquez <b>Buy All</b> : BrickLink propose les vendeurs qui ont le plus de pièces.')}</li>
        </ol>
        <details><summary class="muted">${T('Other method: XML to paste (old BrickLink page)', 'Autre méthode : XML à coller (ancienne page BrickLink)')}</summary>
          <p class="hint">${T('On', 'Sur')} <a href="https://www.bricklink.com/wantedXML.asp" target="_blank" rel="noopener">wantedXML.asp ↗</a>, ${T('paste this XML:', 'collez ce XML :')} <button class="btn small" id="blcp">📋 ${T('Copy the XML', 'Copier le XML')}</button> <button class="btn small ghost" id="bldl">⤓ .xml</button></p>
          <textarea readonly rows="6" spellcheck="false">${esc(xml)}</textarea></details>
        <menu><button class="btn" id="blclose">${T('Close', 'Fermer')}</button></menu>`;
      document.body.append(d);
      const ta = d.querySelector('textarea');
      d.querySelector('#blbsx').onclick = () => { download(new Blob([bsx], { type: 'application/xml' }), `${slug(set.title)}.bsx`); toast(T('.bsx file downloaded', 'Fichier .bsx téléchargé')); };
      d.querySelector('#bldl').onclick = () => { download(new Blob([xml], { type: 'application/xml' }), `${slug(set.title)}-bricklink.xml`); toast(T('XML file downloaded', 'Fichier XML téléchargé')); };
      d.querySelector('#blcp').onclick = async () => {
        try { await navigator.clipboard.writeText(xml); toast(T('✓ XML copied', '✓ XML copié')); }
        catch { ta.focus(); ta.select(); document.execCommand?.('copy'); toast(T('XML selected: copy it', 'XML sélectionné : copiez-le')); }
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
  const rows = [T(['Quantity', 'Type', 'Size', 'Color', 'BrickLink ref.', 'BrickLink color', 'Steps'], ['Quantité', 'Type', 'Dimensions', 'Couleur', 'Réf. BrickLink', 'Couleur BrickLink', 'Étapes'])];
  for (const p of list) rows.push([p.qty, typeName(p.type), p.size, colorName(p.color), partRef(p) ?? '', BL_COLOR[p.color] ?? '', [...new Set(p.steps)].join(' ')]);
  const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
  download(new Blob(['\ufeff' + csv], { type: 'text/csv' }), `${slug(set.title)}-${T('parts', 'pieces')}.csv`);
}
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'instructions';

/* ---------- Vue : éditeur ---------- */
async function viewEdit(id) {
  const set = await loadSet(id);
  if (!set) { app.innerHTML = `<div class="empty">${T('Instructions not found.', 'Notice introuvable.')}</div>`; return; }
  crumbs(`<a href="#/">${T('Library', 'Bibliothèque')}</a> › <a href="#/set/${encodeURIComponent(id)}">${esc(set.title)}</a> › <b>${T('Editing', 'Édition')}</b>`);
  // Copie de travail : par page, liste d'étapes {n, parts}
  const work = set.pages.map((p) => (p.steps ?? []).map((n) => ({ n, parts: structuredClone(set.steps[n] ?? []) })));
  let title = set.title;

  const typeOpts = Object.keys(TYPES).map((t) => `<option value="${t}">${esc(typeName(t))}</option>`).join('');
  const colorOpts = Object.keys(COLORS).map((c) => `<option value="${c}">${esc(colorName(c))}</option>`).join('');
  const sel = (opts, v, known) => `<select>${known[v] ? '' : `<option value="${esc(v)}">${esc(v)}</option>`}${opts.replace(`value="${v}"`, `value="${v}" selected`)}</select>`;

  const draw = () => {
    const next = Math.max(0, ...work.flat().map((s) => s.n)) + 1;
    app.innerHTML = `
      <div class="toolbar">
        <div><h1>${T('Edit the instructions', 'Éditer la notice')}</h1><div class="muted">${T('Link steps to each page and list their parts.', 'Associez les étapes à chaque page et listez leurs pièces.')}</div></div>
        <span class="spacer"></span>
        <button class="btn primary" id="save">${T('Save', 'Enregistrer')}</button>
        <a class="btn ghost" href="#/set/${encodeURIComponent(id)}">${T('Cancel', 'Annuler')}</a>
      </div>
      <div class="toolbar">
        ${set.builtin ? '' : `<label class="inline">${T('Title', 'Titre')} <input id="title" value="${esc(title)}" style="min-width:260px"></label>`}
        <span class="spacer"></span>
        <button class="btn small ghost" id="export">⤓ ${T('Export (.json)', 'Exporter (.json)')}</button>
        ${set.builtin && set.overridden ? `<button class="btn small ghost danger" id="revert">${T('Restore the original list', "Restaurer la liste d'origine")}</button>` : ''}
        ${set.builtin ? '' : `<button class="btn small ghost danger" id="del">${T('Delete the instructions', 'Supprimer la notice')}</button>`}
      </div>
      <div id="pages">${set.pages.map((p, i) => `
        <div class="edpage" data-p="${i}">
          <div><img loading="lazy" src="${esc(p.thumb)}" alt="Page ${i + 1}" data-full="${esc(p.img)}"><div class="muted" style="font-size:12px;margin-top:4px">Page ${i + 1}</div></div>
          <div>
            ${work[i].map((s, j) => `
              <div class="edstep" data-s="${j}">
                <div class="sh"><span class="muted">${T('Step', 'Étape')}</span><input type="number" class="sn" min="1" value="${s.n}">
                  <span class="spacer" style="flex:1"></span>
                  <button class="btn small ghost danger" data-act="delstep">${T('Remove step', "Retirer l'étape")}</button></div>
                ${s.parts.map((x, k) => `
                  <div class="edrow" data-k="${k}">
                    ${sel(typeOpts, x.type, TYPES)}
                    <input type="text" value="${esc(x.size)}" placeholder="2x4" data-f="size">
                    ${sel(colorOpts, x.color, COLORS)}
                    <input type="number" min="1" value="${x.qty}" data-f="qty">
                    <button class="iconbtn ${x.unsure ? 'on' : ''}" data-act="unsure" title="${T('Mark as uncertain', 'Marquer incertain')}">⚠︎</button>
                    <button class="iconbtn" data-act="delpart" title="${T('Delete', 'Supprimer')}">✕</button>
                  </div>`).join('')}
                <button class="btn small ghost" data-act="addpart">+ ${T('Part', 'Pièce')}</button>
              </div>`).join('')}
            <button class="btn small" data-act="addstep" data-next="${next}">+ ${T('Step', 'Étape')}</button>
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
    $('#revert') && ($('#revert').onclick = async () => { if (confirm(T('Delete your corrections and go back to the original list?', "Supprimer vos corrections et revenir à la liste d'origine ?"))) { await idbDel('overrides', id); cache.delete(id); toast(T('Original list restored', "Liste d'origine restaurée")); location.hash = `#/set/${encodeURIComponent(id)}/parts`; } });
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
    if (seen.has(s.n)) throw new Error(T(`Step ${s.n} appears more than once`, `L'étape ${s.n} apparaît plusieurs fois`));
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
  toast(T('✓ Saved', '✓ Enregistré'));
  location.hash = `#/set/${encodeURIComponent(set.id)}/parts`;
}

async function deleteSet(set) {
  if (!confirm(T(`Delete “${set.title}” from this browser?`, `Supprimer « ${set.title} » de ce navigateur ?`))) return;
  for (const p of set.pages) { await idbDel('blobs', p.imgKey); await idbDel('blobs', p.thumbKey); }
  await idbDel('sets', set.id);
  cache.delete(set.id);
  const pr = store.get('progress', {}); delete pr[set.id]; store.set('progress', pr);
  toast(T('Instructions deleted', 'Notice supprimée'));
  location.hash = '#/';
}

async function exportSet(set, work, title) {
  let d;
  try { d = workToData(work); } catch (e) { return toast(e.message, 3500); }
  toast(T('Preparing the export…', "Préparation de l'export…"));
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
      toast(T('✓ Instructions imported — now add their parts', '✓ Notice importée — ajoutez maintenant ses pièces'));
      location.hash = `#/set/${encodeURIComponent(id)}`;
    } catch (err) {
      console.error(err); toast(T('Import failed: ', 'Import impossible : ') + err.message, 4000); $('#importGo').disabled = false; prog.hidden = true;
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
    if (data.format !== 'makelego/1') throw new Error(T('unrecognized .json file', 'fichier .json non reconnu'));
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
  if (!pages.length) throw new Error(T('no page found', 'aucune page trouvée'));
  progress(1, T('Saving…', 'Enregistrement…'));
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
    app.innerHTML = `<div class="empty">${T('Error: ', 'Erreur : ')}${esc(e.message)}</div>`;
  } finally {
    if (!/^#\/set\/[^/]+(\/p\/\d+)?$/.test(location.hash)) scrollTo(0, 0);
  }
}
// (le lecteur met à jour l'URL via replaceState, qui ne déclenche pas hashchange)
addEventListener('hashchange', route);
route();

/* ---------- Langue de l'interface statique ---------- */
{
  const b = $('#langBtn');
  b.textContent = LANG === 'fr' ? 'EN' : 'FR';
  b.title = T('Passer en français', 'Switch to English');
  b.onclick = () => { store.set('lang', LANG === 'fr' ? 'en' : 'fr'); location.reload(); };
  if (LANG === 'fr') {
    document.title = 'MakeLego · Instructions de montage';
    $('.brand').setAttribute('aria-label', 'Bibliothèque');
    $('#installBtn').textContent = 'Installer';
    const f = $('#importForm');
    f.querySelector('h2').textContent = 'Ajouter des instructions';
    f.querySelector('.l-title').firstChild.textContent = 'Titre ';
    f.title.placeholder = 'Ex. Vaisseau spatial 6929';
    f.querySelector('.l-files').firstChild.textContent = 'Fichier(s) ';
    f.querySelector('.hint').innerHTML = 'Un PDF, plusieurs images (une par page), ou un export <code>.json</code> MakeLego. Tout est stocké localement dans ce navigateur, et reste disponible hors-ligne.';
    f.querySelector('[value=cancel]').textContent = 'Annuler';
    $('#importGo').textContent = 'Importer';
  }
}

/* ---------- PWA ---------- */
if ('serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(console.warn));
}
let deferredPrompt;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; $('#installBtn').hidden = false; });
$('#installBtn').onclick = async () => { $('#installBtn').hidden = true; await deferredPrompt?.prompt(); deferredPrompt = null; };
