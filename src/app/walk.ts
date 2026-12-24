// @ts-nocheck
/* Visite : vue à hauteur d'yeux dans la maison en 3D.
   - on entre par une pièce (bouton « Visiter » du panneau de la pièce ou de la barre 3D) : caméra à 1,60 m du sol,
     tournée vers le plus grand dégagement de la pièce ;
   - glisser : regarder autour ; toucher le sol : s'y rendre ; molette, flèches ou ZQSD / WASD : marcher (les murs arrêtent,
     les portes laissent passer) ; Échap ou « Quitter » : retour à la vue d'ensemble, caméra comme avant ;
   - pendant la visite : toute la maison, toit compris, sans repères de travaux ni étiquettes, lumière intérieure,
     plafond blanc par défaut dans les pièces sans plafond choisi. */
import { THREE, load3 } from './trois';
import { C, S, esc, elevs, levels, roomsOf, rlabel, inRoom, rpts } from './state';
import { G3, N3, REST, build3, render3, roofTex, roomOf, mat, rwBasis } from './scene3d';
import { facNow, facTex } from './facade';
import { finMat, finNow } from './finish';
import { pill } from './phase';
import { OK, opens, wallSide } from './openings';
import { roofGeomC, roofWins } from './roof';
import { netPts } from './thick';
import { busy, navCur } from './loader';
import { hintBox } from './hint';

const EYE = 1.6, FMIN = 40, FMAX = 110;
/** Champ de vision (dézoomer = angle plus large), retenu d'une visite à l'autre. */
let fovW = (() => { const v = +localStorage.getItem('walkFov'); return v >= FMIN && v <= FMAX ? v : 68 })();
function setFov(v) { fovW = Math.round(Math.max(FMIN, Math.min(FMAX, v))); try { localStorage.setItem('walkFov', fovW) } catch (_) {} if (!S.walk) return; G3.cam.fov = fovW; G3.cam.updateProjectionMatrix(); apply(); const b = document.querySelector('.walkb'); if (b) { b.querySelector('[data-wfov="-1"]')?.toggleAttribute('disabled', fovW >= FMAX); b.querySelector('[data-wfov="1"]')?.toggleAttribute('disabled', fovW <= FMIN) } }
let yaw = 0, pitch = 0, saved = null, light = null, amb = null, anim = null;
const dir = () => new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
const floorY = r => (elevs()[r.lvl] || 0);
function apply() {
  const c = G3.cam; c.lookAt(c.position.clone().add(dir())); c.updateMatrixWorld();
  // plafonnier au centre de la pièce où l'on se trouve
  const r = S.walk && C.rooms[S.walk.rid]; if (light && r) { const [x, z] = rlabel(r); light.position.set(x, floorY(r) + Math.min(1.9, (+C.levels[r.lvl]?.h || 2.5) * .62), z) }
  render3();
}
/** Pièce sous un point (x, z) du niveau le plus proche de la hauteur y. */
function roomAt(x, z, y) {
  const E = elevs(); let best = null;
  for (const r of Object.values(C.rooms)) { if (r.type === 'exterieur' || !inRoom(r, x, z)) continue; const d = Math.abs(y - EYE - (E[r.lvl] || 0)); if (!best || d < best.d) best = { r, d } }
  return best && best.r;
}
/** Le chemin est-il libre (murs, allèges, vitrages) ? Deux rayons, à 50 cm et à 1,20 m du sol. */
function free(from, to) {
  const d = to.clone().sub(from); d.y = 0; const L = d.length(); if (L < 1e-4) return true; d.normalize();
  for (const h of [EYE - .5, EYE - 1.1]) { const o = from.clone(); o.y -= EYE - h; o.y += 0; G3.ray.set(new THREE.Vector3(from.x, from.y - (EYE - h), from.z), d); G3.ray.far = L + .35; const hit = G3.ray.intersectObjects(G3.grp.children, true).find(x => x.object.visible && !(x.object.material && x.object.material.transparent)); G3.ray.far = Infinity; if (hit) return false }
  return true;
}
function step(dx, dz) {
  const c = G3.cam.position, to = c.clone().add(new THREE.Vector3(dx, 0, dz));
  if (!free(c, to)) return false;
  c.copy(to); const r = roomAt(c.x, c.z, c.y); if (r && r.id !== S.walk.rid) { S.walk.rid = r.id; bar() }
  apply(); return true;
}
const fwd = d => step(Math.sin(yaw) * d, -Math.cos(yaw) * d);
const side = d => step(Math.cos(yaw) * d, Math.sin(yaw) * d);

/** Direction de vue de départ : vers le plus long dégagement depuis le centre de la pièce. */
function bestYaw(r, x, z) {
  let best = 0, bd = -1;
  for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, sx = Math.sin(a), sz = -Math.cos(a); let d = 0; while (d < 15 && inRoom(r, x + sx * (d + .1), z + sz * (d + .1))) d += .1; if (d > bd) { bd = d; best = a } }
  return best;
}
/** Profondeur dégagée dans la pièce depuis (x, z) dans la direction a. */
function depth(r, x, z, a) { const sx = Math.sin(a), sz = -Math.cos(a); let d = 0; while (d < 20 && inRoom(r, x + sx * (d + .1), z + sz * (d + .1))) d += .1; return d }
/** Ouverture sur le pourtour de la pièce (à 30 cm près). */
const inRoomNear = (r, o) => [[.3, 0], [-.3, 0], [0, .3], [0, -.3]].some(([dx, dz]) => inRoom(r, o.x + dx, o.y + dz));
/** Point de vue sur le seuil d'une porte de la pièce, tourné vers l'intérieur : celui qui embrasse le mieux la pièce. */
function doorView(r) {
  const [cx, cz] = rlabel(r); let best = null;
  // fenêtres de la pièce : on préfère un point de vue qui en a une devant soi (audit passe 2, N20)
  const wins = opens(r.lvl).filter(o => (OK[o.kind] || OK.porte).t !== 'door' && Math.abs(Math.hypot(o.x - cx, o.y - cz)) < 12);
  const facing = (x, z, a) => wins.some(o => { const d = Math.atan2(o.x - x, -(o.y - z)) - a, n = Math.atan2(Math.sin(d), Math.cos(d)); return Math.abs(n) < .6 && Math.hypot(o.x - x, o.y - z) > .8 && inRoomNear(r, o) });
  for (const o of opens(r.lvl)) {
    const K = OK[o.kind] || OK.porte; if (K.t !== 'door' && o.kind !== 'pf' && o.kind !== 'baie') continue;
    const h = o.dir === 'h';
    for (const sg of [1, -1]) {
      const x = h ? o.x : o.x + sg * .3, z = h ? o.y + sg * .3 : o.y; if (!inRoom(r, x, z)) continue;
      // on regarde vers le centre de la pièce, sinon droit devant
      let a = Math.atan2(cx - x, -(cz - z)); if (Math.hypot(cx - x, cz - z) < .3) a = h ? (sg > 0 ? Math.PI : 0) : (sg > 0 ? Math.PI / 2 : -Math.PI / 2);
      const bonus = K.t === 'door' && !K.glass ? .5 : 0;
      // regards possibles : vers le centre, ou entre le centre et une fenêtre de la pièce (pour ne pas démarrer face à un mur nu)
      const as = [a, ...wins.filter(w => inRoomNear(r, w)).flatMap(w => [.5, .7].map(k => Math.atan2(w.x * k + cx * (1 - k) - x, -(w.y * k + cz * (1 - k) - z))))];
      for (const b of as) {
        const dp = depth(r, x, z, b); if (dp < 1.2 && b !== a) continue;
        const sc = Math.min(dp, 6) + bonus + (facing(x, z, b) ? 3 : 0);
        if (!best || sc > best.sc) best = { x, z, a: b, sc };
      }
    }
  }
  return best;
}
/** Pièce sans porte : face à sa plus belle fenêtre, avec du recul, pour ne pas commencer devant un mur nu (audit passe 4, Q53). */
function windowView(r) {
  const [cx, cz] = rlabel(r); let best = null;
  for (const o of opens(r.lvl)) {
    const K = OK[o.kind] || OK.porte; if (K.t === 'door' || !K.glass || !inRoomNear(r, o)) continue;
    const L = Math.hypot(o.x - cx, o.y - cz); if (L < .3) continue;
    const a = Math.atan2(o.x - cx, -(o.y - cz)), sx = Math.sin(a), sz = -Math.cos(a); let back = Math.max(0, Math.min(3, depth(r, cx, cz, a + Math.PI) - .5));
    const y = floorY(r) + EYE, c = new THREE.Vector3(cx, y, cz); while (back > .1 && !free(c, new THREE.Vector3(cx - sx * back, y, cz - sz * back))) back -= .4;
    back = Math.max(0, back); const sc = Math.min(L + back, 6) + (+o.w || K.w) * (+o.h || K.h);
    if (!best || sc > best.sc) best = { x: cx - sx * back, z: cz - sz * back, a, sc };
  }
  return best;
}
export function walkTo(rid) {
  const r = C.rooms[rid]; if (!r || !G3.r) return;
  const y = floorY(r) + Math.min(EYE, (+C.levels[r.lvl]?.h || 2.5) - .25), dv = doorView(r) || windowView(r);
  S.walk = { rid };
  if (dv) { G3.cam.position.set(dv.x, y, dv.z); yaw = dv.a }
  else { const [x, z] = rlabel(r); G3.cam.position.set(x, y, z); yaw = bestYaw(r, x, z) }
  pitch = -.12; bar(); apply();
}
export function enterWalk(rid) {
  if (!G3.r) return;
  if (!S.walk) {
    saved = { pos: G3.cam.position.clone(), tgt: G3.ctl.target.clone(), fov: G3.cam.fov, view3: S.view3, explode: S.explode, detail: S.detail, roof: S.roof, sel: S.sel, v: S.v };
    Object.assign(S, VIEW);
    G3.ctl.enabled = false; G3.cam.fov = fovW; G3.cam.near = .05; G3.cam.updateProjectionMatrix();
    // éclairage intérieur : le ciel (sans ombre) éclaire déjà les pièces, on le baisse et on ajoute une lampe qui suit le regard
    const hemi = G3.sc.children.find(o => o.isHemisphereLight); saved.hemi = hemi && hemi.intensity; if (hemi) hemi.intensity = .32 * Math.PI;
    // jour : soleil plus fort (taches de lumière par les fenêtres), vitrages lumineux
    saved.sun = G3.dl.intensity; G3.dl.intensity = 1.05 * Math.PI;
    // ombres plus serrées : sinon le soleil « fuit » dans les angles (trait clair le long de l'arête entre deux murs)
    saved.sb = [G3.dl.shadow.bias, G3.dl.shadow.normalBias]; G3.dl.shadow.bias = -.00012; G3.dl.shadow.normalBias = .005;
    const gm = glassM(); saved.gl = [gm.emissive.getHex(), gm.emissiveIntensity, gm.opacity]; gm.emissive.set(0xdcebff); gm.emissiveIntensity = .55; gm.opacity = .22;
    light = new THREE.PointLight(0xfff0dc, .6 * Math.PI, 16, .6); amb = new THREE.AmbientLight(0xffffff, .1 * Math.PI); G3.sc.add(light); G3.sc.add(amb);
    S.walk = { rid };
    import('./tools').then(m => m.toolsUI());
    help();
  }
  // une seule image, une fois la caméra dans la pièce (audit passe 4, Q76)
  G3.hold = true; try { build3() } finally { G3.hold = false }
  G3.grp.updateMatrixWorld(true); walkTo(rid);
}
// ------------------------------------------------------------------ visite préparée pendant que la 3D est au repos (audit passe 4, Q76)
/** Réglages de la vue pendant la visite : toute la maison, toit compris. */
const VIEW = { view3: 'all', explode: false, detail: false, roof: true, sel: null };
const startRoom = () => S.sel && C.rooms[S.sel] ? S.sel : bigRoom();
const idle = f => window.requestIdleCallback ? requestIdleCallback(f, { timeout: 4000 }) : setTimeout(f, 50);
let prepT = 0, prepN = 0;
/** Ce dont dépendent les textures et les programmes de la visite. */
const prepKey = rid => JSON.stringify([rid, S.phase, facNow(), Object.values(C.rooms).map(r => ['sol', 'mur', 'pla'].map(w => finNow(r, w))), opens(C.rooms[rid].lvl).length]);
/** Textures dessinées et envoyées à la carte graphique, une par temps mort. */
function prepSteps() {
  const T = new Map(), add = (k, f) => T.set(k, f), up = m => { for (const t of [m && m.map, m && m.bumpMap]) if (t) G3.r.initTexture(t) };
  const BASE = { sol: ['beton', ''], mur: ['peinture', ''], pla: ['peinture', 'blanc'] };
  for (const l of levels()) for (const r of roomsOf(l.id)) if (r.type !== 'exterieur') for (const w of ['sol', 'mur', 'pla']) { const F = finNow(r, w); add([w, F.k, F.t].join('|'), () => up((finMat(w, F.k, F.t) || finMat(w, ...BASE[w]))?.m)) }
  const F = facNow(); add('facade', () => up(facTex(F.k, F.t).m));
  for (const p of roofGeomC()?.pans || []) add(p.mk + '|' + p.col, () => up(roofTex(p.mk, p.col).m));
  return [...T.values()];
}
/** Programmes graphiques : la maquette de la visite, construite à part avec ses lumières, est compilée sans être dessinée. */
function prepPrograms(rid) {
  const g0 = { ...G3 }, s0 = Object.fromEntries(Object.keys(VIEW).map(k => [k, S[k]])), dirty = G3.r.shadowMap.needsUpdate, w0 = [wins, winRid], sc = new THREE.Scene(), grp = new THREE.Group(), dl = new THREE.DirectionalLight();
  dl.castShadow = true; sc.add(new THREE.HemisphereLight(), dl, dl.target, new THREE.PointLight(), new THREE.AmbientLight(), grp);
  try {
    Object.assign(G3, { sc, grp, dl, hold: true, fitted: 1, marks: null }); Object.assign(S, VIEW, { walk: { rid, prep: true } }); // prep : rien de visible ne change, pas même le nom de la vue
    build3(); wins = []; winRid = null; daylight();
  } finally { [wins, winRid] = w0; S.walk = null; Object.assign(S, s0); Object.assign(G3, g0, { hold: false }); G3.r.shadowMap.needsUpdate = dirty }
  return G3.r.compileAsync(sc, G3.cam);
}
/** Après chaque image : si plus rien ne bouge pendant une seconde, on prépare la visite, par petits morceaux. */
function prepare() {
  clearTimeout(prepT); const n = ++prepN;
  if (S.walk || N3()) return;
  prepT = setTimeout(() => {
    const live = () => n === prepN && S.mode === '3d' && !S.walk && !N3() && !document.hidden, rid = live() && startRoom(); if (!rid) return;
    const key = prepKey(rid); if (G3.prep === key) return;
    const steps = prepSteps(), next = () => idle(() => { if (!live()) return; try { const f = steps.shift(); if (f) { f(); next() } else prepPrograms(rid).then(() => { if (G3.r) G3.prep = key }) } catch (e) { console.warn('Préparation de la visite impossible', e) } });
    next();
  }, 1000);
}
export function exitWalk(rebuild = true) {
  if (!S.walk) return; S.walk = null; cancelAnimationFrame(anim);
  if (light) { G3.sc.remove(light); G3.sc.remove(amb); light = amb = null }
  clearWins(); if (saved) { if (saved.sun != null) G3.dl.intensity = saved.sun; if (saved.sb) { G3.dl.shadow.bias = saved.sb[0]; G3.dl.shadow.normalBias = saved.sb[1] } if (saved.gl) { const gm = glassM(); gm.emissive.setHex(saved.gl[0]); gm.emissiveIntensity = saved.gl[1]; gm.opacity = saved.gl[2] } }
  G3.ctl.enabled = true; if (saved) { const hemi = G3.sc.children.find(o => o.isHemisphereLight); if (hemi && saved.hemi != null) hemi.intensity = saved.hemi; G3.cam.fov = saved.fov; G3.cam.near = .1; G3.cam.updateProjectionMatrix(); G3.cam.position.copy(saved.pos); G3.ctl.target.copy(saved.tgt); Object.assign(S, { view3: saved.view3, explode: saved.explode, detail: saved.detail, roof: saved.roof }); G3.ctl.update() }
  document.getElementById('wkmap')?.remove(); document.getElementById('wkhelp')?.remove();
  saved = null; if (rebuild) import('./tools').then(m => { m.toolsUI(); build3() });
}
/** Barre de la visite (à la place des boutons de la vue 3D). */
export function walkBar() {
  const r = S.walk && C.rooms[S.walk.rid], opts = [];
  for (const l of levels().slice().reverse()) { const rs = roomsOf(l.id).filter(x => x.type !== 'exterieur'); if (!rs.length) continue; opts.push({ g: esc(l.n) }); for (const x of rs) opts.push([x.id, esc(x.n)]) }
  return `<div class="tz-top walkb"><div class="grp" role="group" aria-label="Visite"><span class="wlab">Visite</span>${pill('walkr', opts, r ? r.id : '')}<span class="wz" role="group" aria-label="Zoom"><button data-wfov="-1" title="Dézoomer (voir plus large)" aria-label="Dézoomer"${fovW >= FMAX ? ' disabled' : ''}>−</button><button data-wfov="1" title="Zoomer" aria-label="Zoomer"${fovW <= FMIN ? ' disabled' : ''}>+</button></span><button data-walkx class="wx">Quitter</button></div></div>
  ${hintBox('Glissez pour regarder · touchez le sol pour y aller · molette, flèches ou ZQSD pour marcher · pincer, Ctrl + molette ou − / + pour (dé)zoomer','walkh')}`;
}
/** Lumière du jour : une source douce sur chaque fenêtre de la pièce, tournée vers l'intérieur. */
let wins = [], winRid = null, rectInit = false;
const glassM = () => mat('#9cc3d5', { transparent: true, opacity: .38, roughness: .06, metalness: .15 });
function clearWins() { for (const l of wins) { G3.sc.remove(l); if (l.geometry) l.geometry.dispose() } wins = []; winRid = null }
function daylight() {
  const r = S.walk && C.rooms[S.walk.rid]; if (!r || r.id === winRid) return; clearWins(); winRid = r.id;
  if (!rectInit) { THREE.RectAreaLightUniformsLib.init(); rectInit = true }
  const y0 = floorY(r);
  for (const o of opens(r.lvl)) {
    const K = OK[o.kind] || {}; if (!K.glass || !K.ext || !wallSide(o, r)) continue;
    const h = o.dir === 'h', w = +o.w || K.w, hh = +o.h || K.h, sill = o.sill != null && o.sill !== '' ? +o.sill : K.s;
    let n = h ? [0, 1] : [1, 0]; if (!inRoom(r, o.x + n[0] * .35, o.y + n[1] * .35)) n = [-n[0], -n[1]];
    const L = new THREE.RectAreaLight(0xeef4ff, .9 * Math.PI, w, hh), p = new THREE.Vector3(o.x + n[0] * .3, y0 + sill + hh / 2, o.y + n[1] * .3);
    L.position.copy(p); L.lookAt(p.x + n[0], p.y, p.z + n[1]); G3.sc.add(L); wins.push(L);
  }
  roofDay(r, y0);
}
/** Fenêtres de toit au-dessus de la pièce (dessinées par la 3D) : lumière douce qui tombe de la vitre, tache de soleil au sol. */
let SUNM = null;
const sunM = () => SUNM ||= new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: .42, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
function quad(pts, m) { const pos = []; for (let i = 1; i < pts.length - 1; i++) for (const q of [pts[0], pts[i], pts[i + 1]]) pos.push(q.x, q.y, q.z); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const o = new THREE.Mesh(g, m); o.renderOrder = 2; G3.sc.add(o); wins.push(o); return o }
function roofDay(r, y0) {
  const G = roofGeomC(); if (!G) return;
  const P = netPts(r), sd = G3.dl.target.position.clone().sub(G3.dl.position).normalize();
  for (const w of roofWins()) {
    const B = rwBasis(G, w); if (!B || !inRoom(r, B.o.x, B.o.z)) continue; const { u, v, n } = B, dn = n.clone().negate();
    const L = new THREE.RectAreaLight(0xeef4ff, 1.4 * Math.PI, B.W * .85, B.H * .85); L.position.copy(B.o).addScaledVector(dn, .08);
    L.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, v, n)); G3.sc.add(L); wins.push(L);
    // tache de soleil : le vitrage projeté au sol dans la direction du soleil, limité à la pièce
    if (sd.y < -.05 && sd.dot(dn) > 0) {
      const Gl = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => B.o.clone().addScaledVector(u, a * (B.W / 2 - .07)).addScaledVector(v, b * (B.H / 2 - .07)));
      let Q = Gl.map(p => { const t = (y0 + .01 - p.y) / sd.y; return [p.x + sd.x * t, p.z + sd.z * t] });
      const sg = Math.sign(P.reduce((s, p, j) => { const q = P[(j + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1] }, 0)) || 1;
      for (let i = 0; i < P.length && Q.length > 2; i++) { const a = P[i], b = P[(i + 1) % P.length], ins = q => ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) * sg, o = [];
        for (let j = 0; j < Q.length; j++) { const p0 = Q[j], p1 = Q[(j + 1) % Q.length], f0 = ins(p0), f1 = ins(p1); if (f0 >= 0) o.push(p0); if ((f0 >= 0) !== (f1 >= 0)) { const t = f0 / (f0 - f1); o.push([p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t]) } }
        Q = o }
      if (Q.length > 2) quad(Q.map(q => new THREE.Vector3(q[0], y0 + .01, q[1])), sunM());
    }
  }
}
function bar() { daylight(); miniMap(); roomSheet(); const t = document.querySelector('#tools'); if (t && S.walk && S.mode === '3d') { const p = t.querySelector('[data-pmk="walkr"]'), r = C.rooms[S.walk.rid]; if (p && r) p.textContent = r.n } }

/** Mode d'emploi à l'entrée : quelques secondes, disparaît au premier geste. */
function help() {
  const st = document.getElementById('stage'); if (!st) return; document.getElementById('wkhelp')?.remove();
  const touch = matchMedia('(pointer:coarse)').matches;
  const d = document.createElement('div'); d.id = 'wkhelp'; d.className = 'wkhelp'; d.setAttribute('role', 'status');
  d.innerHTML = `<b>Vous êtes dans la maison</b><ul><li><i>👆</i>Glissez pour regarder autour</li><li><i>👣</i>${touch ? 'Touchez le sol pour y aller' : 'Flèches ou Z Q S D pour avancer, ou touchez le sol'}</li><li><i>🚪</i>Passez une porte, ou touchez une pièce sur le mini-plan</li></ul><small>Touchez l'écran pour commencer</small>`;
  st.append(d); document.body.classList.add('wkh');
  const off = () => { d.classList.add('out'); document.body.classList.remove('wkh'); setTimeout(() => d.remove(), 400); st.removeEventListener('pointerdown', off, true); removeEventListener('keydown', off, true) };
  st.addEventListener('pointerdown', off, true); addEventListener('keydown', off, true); setTimeout(off, 5000);
}
/** Mini-plan cliquable du niveau visité, pièce courante en couleur. */
function miniMap() {
  const st = document.getElementById('stage'), r = S.walk && C.rooms[S.walk.rid]; if (!st || !r) return;
  const rs = roomsOf(r.lvl).filter(x => x.type !== 'exterieur'); if (!rs.length) return;
  const P = rs.map(x => ({ x, p: rpts(x) })), all = P.flatMap(o => o.p), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1, h = Math.max(...ys) - y0 || 1, m = Math.max(w, h) * .04;
  let el = document.getElementById('wkmap'); if (!el) { el = document.createElement('nav'); el.id = 'wkmap'; el.className = 'wkmap'; el.setAttribute('aria-label', 'Mini-plan : aller dans une pièce'); st.append(el) }
  el.innerHTML = `<small>${esc(C.levels[r.lvl]?.n || '')}</small><svg viewBox="${x0 - m} ${y0 - m} ${w + 2 * m} ${h + 2 * m}">${P.map(({ x, p }) => `<polygon data-wgo="${esc(x.id)}" points="${p.map(q => q.join(',')).join(' ')}" class="${x.id === r.id ? 'on' : ''}" stroke-width="${Math.max(w, h) / 90}"><title>${esc(x.n)}</title></polygon>`).join('')}</svg>`;
}
let rsT = 0;
/** Le panneau suit la pièce visitée (travaux prévus, finitions). */
function roomSheet() {
  if (S.phone || !S.walk) return; clearTimeout(rsT);
  rsT = setTimeout(() => { if (!S.walk) return; const id = S.walk.rid; if (S.v.k === 'room' && S.v.id === id) return; S.v = { k: 'room', id }; import('./panels').then(m => m.sheet()) }, 250);
}
document.addEventListener('click', e => { const g = e.target.closest?.('[data-wgo]'); if (g && S.walk) walkTo(g.dataset.wgo) });

/** Aller jusqu'au point touché du sol, en douceur. */
function goTo(p) {
  const c = G3.cam.position, r = roomAt(p.x, p.z, p.y + EYE); if (!r) return;
  // on s'arrête 45 cm avant le point touché (pas le nez contre le mur)
  const dx = p.x - c.x, dz = p.z - c.z, D = Math.hypot(dx, dz), k0 = D > .5 ? (D - .45) / D : 0; if (k0 <= 0) return;
  const to = new THREE.Vector3(c.x + dx * k0, floorY(r) + Math.min(EYE, (+C.levels[r.lvl]?.h || 2.5) - .25), c.z + dz * k0), from = c.clone(), t0 = performance.now(), T = Math.min(900, 250 + from.distanceTo(to) * 160);
  cancelAnimationFrame(anim);
  const f = now => { const k = Math.min(1, (now - t0) / T), e = k * k * (3 - 2 * k); c.lerpVectors(from, to, e); apply(); if (k < 1) anim = requestAnimationFrame(f); else { S.walk.rid = r.id; bar() } };
  anim = requestAnimationFrame(f);
}

export function init() {
  REST.f = prepare;
  let down = null, keys = new Set(), loop = null, pinch = null; const pts = new Map();
  const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) };
  const el = () => G3.r && G3.r.domElement;
  document.addEventListener('pointerdown', e => { if (!S.walk || e.target !== el()) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // deux doigts : pincer pour zoomer / dézoomer
    if (pts.size === 2) { pinch = { d: spread(), f: fovW }; if (down) down.moved = true; return } if (pts.size > 2) return; down = { x: e.clientX, y: e.clientY, yaw, pitch, moved: false }; try { e.target.setPointerCapture(e.pointerId) } catch (_) {} }, true);
  document.addEventListener('pointermove', e => { if (!S.walk) return; if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch) { if (pts.size === 2) { const d = spread(); if (d > 10) setFov(pinch.f * pinch.d / d) } return } if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.hypot(dx, dy) > 5) down.moved = true;
    const k = 1.4 * (G3.cam.fov * Math.PI / 180) / (el().clientHeight || 600); yaw = down.yaw - dx * k; pitch = Math.max(-1.3, Math.min(1.3, down.pitch + dy * k)); apply() }, true);
  const lift = e => { pts.delete(e.pointerId); if (pts.size < 2 && pinch) { pinch = null; if (down) down.moved = true } };
  document.addEventListener('pointercancel', e => { lift(e); if (!pts.size) down = null }, true);
  document.addEventListener('pointerup', e => { if (!S.walk) return; const wasPinch = !!pinch; lift(e); if (wasPinch || pts.size) { e.stopImmediatePropagation(); return } if (!down) return; const d = down; down = null; if (d.moved) { e.stopImmediatePropagation(); return }
    // toucher le sol : on y va
    const rc = el().getBoundingClientRect(), v = new THREE.Vector2((e.clientX - rc.left) / rc.width * 2 - 1, -(e.clientY - rc.top) / rc.height * 2 + 1);
    G3.ray.setFromCamera(v, G3.cam); const h = G3.ray.intersectObjects(G3.grp.children, true).find(x => x.object.visible);
    if (h && h.face) { const n = h.face.normal.clone().transformDirection(h.object.matrixWorld); if (n.y > .7 && h.point.y < G3.cam.position.y - .5) goTo(h.point) }
    e.stopImmediatePropagation() }, true);
  document.addEventListener('wheel', e => { if (!S.walk || e.target !== el()) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.ctrlKey || e.metaKey) { setFov(fovW * Math.exp(e.deltaY * .002)); return } fwd(-Math.sign(e.deltaY) * Math.min(.6, Math.abs(e.deltaY) * .004)) }, { capture: true, passive: false });
  document.addEventListener('dblclick', e => { if (S.walk && e.target === el()) e.stopImmediatePropagation() }, true);
  const KM = { ArrowUp: 'f', KeyW: 'f', KeyZ: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', KeyA: 'l', KeyQ: 'l', ArrowRight: 'r', KeyD: 'r' };
  const tick = () => { if (!S.walk || !keys.size) { loop = null; return } const s = .045; for (const k of keys) { if (k === 'f') fwd(s); else if (k === 'b') fwd(-s); else if (k === 'l') { if (k === 'l') side(-s) } else if (k === 'r') side(s) } loop = requestAnimationFrame(tick) };
  document.addEventListener('keydown', e => { if (!S.walk || S.mode !== '3d' || e.target.closest && e.target.closest('input,textarea,select')) return;
    if (e.key === 'Escape') { e.preventDefault(); exitWalk(); return }
    if (e.key === '-' || e.key === '+' || e.key === '=' || e.code === 'NumpadSubtract' || e.code === 'NumpadAdd') { e.preventDefault(); setFov(fovW + (e.key === '-' || e.code === 'NumpadSubtract' ? 12 : -12)); return }
    const k = KM[e.code]; if (!k) return; e.preventDefault(); keys.add(k); if (!loop) loop = requestAnimationFrame(tick) });
  document.addEventListener('keyup', e => { const k = KM[e.code]; if (k) keys.delete(k) });
  addEventListener('blur', () => keys.clear());
  document.addEventListener('click', e => {
    const w = e.target.closest('[data-walk]'); if (w) { const rid = w.dataset.walk || (S.sel && C.rooms[S.sel] ? S.sel : bigRoom()); if (!rid) return; if (S.mode !== '3d') { navCur('maison'); import('./panels').then(m => busy('Préparation de la visite…', async () => { await load3().catch(() => {}); S.mode = '3d'; m.renderAll('skip'); enterWalk(rid) })) } else busy('Préparation de la visite…', () => enterWalk(rid)); return }
    const o = e.target.closest('[data-walkr]'); if (o && S.walk) { walkTo(o.dataset.walkr); return }
    if (e.target.closest('[data-walkx]')) { busy('Retour à la vue d\'ensemble…', () => { exitWalk(false); import('./tools').then(m => m.toolsUI()); build3() }); return }
    const z = e.target.closest('[data-wfov]'); if (z && S.walk) { setFov(fovW - 12 * +z.dataset.wfov); return }
    // quitter la 3D par la navigation : la visite s'arrête
    if (S.walk && e.target.closest('[data-go]')) exitWalk(false);
  });
}
/** Pièce de départ par défaut : la plus grande du rez-de-chaussée. */
function bigRoom() {
  const L = levels(), g = L.find(l => l.ground) || L[0]; if (!g) return null;
  const rs = roomsOf(g.id).filter(r => r.type !== 'exterieur').sort((a, b) => (b.w * b.d || 0) - (a.w * a.d || 0)); return rs[0] && rs[0].id;
}
export const roomUnder = roomOf;
