// Lecteur d'étapes 3D : rendu interactif d'un modèle lego3d, étape par étape.
import * as THREE from '../vendor/three/three.module.min.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import * as L from './lego3d.js';

export { L };

export function mountViewer(canvas, model, { steps } = {}) {
  if (!steps?.length) steps = L.stepList(model);
  const first = Math.min(...steps), last = Math.max(...steps);
  const phases = new Map(); // étape -> { box, first, last } de sa phase de montage
  const phaseOf = (step) => {
    if (!phases.has(step)) {
      const ph = L.phaseBox(model, step, first, last);
      for (let s = ph.first; s <= ph.last; s++) phases.set(s, ph);
    }
    return phases.get(step);
  };
  const ctx = L.createRenderer(canvas);
  ctx.renderer.setClearColor(0x000000, 0);
  const controls = new OrbitControls(ctx.camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.rotateSpeed = 0.8;
  controls.screenSpacePanning = true;

  let anim = null, raf = 0, dirty = true, current = null;
  const fit = () => {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(50, Math.round(r.width)), h = Math.max(50, Math.round(r.height));
    L.resize(ctx, w, h);
    dirty = true;
  };
  const ro = new ResizeObserver(() => { fit(); if (current) frameView(!userMoved); });
  ro.observe(canvas);
  let userMoved = false;
  controls.addEventListener('change', () => { dirty = true; });
  controls.addEventListener('start', () => { userMoved = true; controls.autoRotate = false; });
  controls.autoRotateSpeed = 1.5;

  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (anim) {
      const k = Math.min(1, (t - anim.t0) / anim.dur);
      const e = 1 - Math.pow(1 - k, 3);
      for (const o of anim.objs) {
        o.obj.position.y = o.y + (1 - e) * anim.lift;
        o.mats.forEach((m) => (m.opacity = Math.min(1, 0.15 + e)));
      }
      dirty = true;
      if (k >= 1) {
        for (const o of anim.objs) o.mats.forEach((m) => { m.opacity = m.userData.baseOpacity; m.transparent = m.userData.baseTransparent; });
        anim = null;
      }
    }
    if (controls.update()) dirty = true;
    if (dirty) { ctx.renderer.render(ctx.scene, ctx.camera); dirty = false; }
  }
  raf = requestAnimationFrame(loop);

  function frameView(resetCam = true) {
    if (!current) return;
    const v = L.viewFor(model, current.step);
    if (resetCam) {
      userMoved = false;
      const narrow = ctx.camera.aspect < 0.9;
      // cadrer sur l'ensemble terminé de la phase en cours, pas seulement sur les pièces déjà posées
      const center = L.frame(ctx, current.group, v, { fill: narrow ? 0.72 : 0.8, box: phaseOf(current.step).box });
      controls.target.copy(center);
    }
    controls.update();
    dirty = true;
  }

  function show(step, { animate = false, keepCamera = false } = {}) {
    const group = L.stepGroup(model, step);
    L.setContent(ctx, group);
    const prev = current;
    current = { step, group };
    // conserver l'angle choisi par l'utilisateur tant qu'on reste dans la même phase de montage
    const samePhase = prev && L.phaseKey(model, prev.step) === L.phaseKey(model, step);
    if (!(keepCamera && samePhase)) frameView(true);
    else { controls.update(); dirty = true; }
    if (animate) {
      const objs = [];
      group.traverse((o) => {
        if (o.userData.part?.step === step) {
          // matériaux propres pour animer l'opacité sans toucher aux autres pièces
          const mats = [];
          o.traverse((c) => {
            if (c.material) {
              c.material = c.material.clone();
              c.material.userData.baseOpacity = c.material.opacity;
              c.material.userData.baseTransparent = c.material.transparent;
              c.material.transparent = true;
              mats.push(c.material);
            }
          });
          objs.push({ obj: o, y: o.position.y, mats });
        }
      });
      if (objs.length) anim = { objs, t0: performance.now(), dur: 450, lift: 2.2 };
    }
    dirty = true;
  }

  return {
    show,
    resetView: () => frameView(true),
    spin(on) { controls.autoRotate = !!on; dirty = true; },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); ctx.renderer.dispose(); },
  };
}

// Vignettes de pièces (callout), rendues hors écran puis mises en cache
let thumbCtx = null;
const thumbCache = new Map();
export function partThumb(part, color, size = 112) {
  const key = `${part}|${color}|${size}`;
  if (thumbCache.has(key)) return thumbCache.get(key);
  if (!thumbCtx) {
    const c = document.createElement('canvas');
    thumbCtx = L.createRenderer(c, { preserve: true });
    thumbCtx.renderer.setPixelRatio(1);
    thumbCtx.renderer.setClearColor(0x000000, 0);
  }
  L.resize(thumbCtx, size * 2, size * 2);
  const obj = L.partObject({ part, color, pos: [0, 0, 0], rot: 0 });
  // les pièces longues sont présentées en diagonale, comme dans les notices
  const g = new THREE.Group(); g.add(obj);
  L.setContent(thumbCtx, g);
  L.frame(thumbCtx, g, { az: -40, el: 34 }, { fill: 0.92 });
  thumbCtx.renderer.render(thumbCtx.scene, thumbCtx.camera);
  const url = thumbCtx.renderer.domElement.toDataURL('image/png');
  thumbCache.set(key, url);
  return url;
}

// Visionneuse d'une seule pièce, que l'on peut tourner ; tourne doucement tant qu'on n'y touche pas.
export function mountPart(canvas, part, color) {
  const ctx = L.createRenderer(canvas);
  ctx.renderer.setClearColor(0x000000, 0);
  const g = new THREE.Group(); g.add(L.partObject({ part, color, pos: [0, 0, 0], rot: 0 }));
  const box = new THREE.Box3().setFromObject(g); const c = box.getCenter(new THREE.Vector3());
  g.children[0].position.sub(c); // centre la pièce pour la faire tourner sur elle-même
  L.setContent(ctx, g);
  const controls = new OrbitControls(ctx.camera, canvas);
  controls.enableDamping = true; controls.enablePan = false;
  controls.autoRotate = true; controls.autoRotateSpeed = 2.5;
  controls.addEventListener('start', () => { controls.autoRotate = false; });
  const fit = () => {
    const r = canvas.getBoundingClientRect();
    L.resize(ctx, Math.max(50, Math.round(r.width)), Math.max(50, Math.round(r.height)));
    L.frame(ctx, g, { az: -40, el: 30 }, { fill: 0.8 });
    controls.target.set(0, 0, 0); controls.update();
  };
  const ro = new ResizeObserver(fit); ro.observe(canvas); fit();
  let raf = 0;
  const loop = () => { controls.update(); ctx.renderer.render(ctx.scene, ctx.camera); raf = requestAnimationFrame(loop); };
  loop();
  return { destroy() { cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); ctx.renderer.dispose(); } };
}
