// @ts-nocheck
/* DPC6 — insertion du projet dans son environnement (photomontage).
   La maquette, en état projeté, est rendue en 3D depuis le point de prise de vue d'une des photos
   (DPC8 de loin, sinon DPC7 de près) : position et direction de la carte, hauteur des yeux,
   focale du téléphone (EXIF, 26 mm équivalent 24×36 par défaut). Le rendu est posé sur la photo ;
   l'utilisateur ajuste le cap, l'inclinaison, la focale et la hauteur en glissant sur l'image.
   La scène est construite par build3 (scene3d.ts) dans un rendu à part : la vue 3D de l'app n'est pas touchée.
   Réglages gardés dans meta.dp.ins ; le montage final (JPEG) est recalculé pour le PDF. */
import { THREE, load3, pret3 } from './trois';
import { G3, build3 } from './scene3d';
import { C, S, esc, meta } from './state';
import { commit, put } from './save';
import { compass, site, toSite } from './site';
import { PV, houseC, photoData, photos, preparePhotos, pvMark } from './photos';
import { assetSrc } from '../platform/platform';

const RAD = Math.PI / 180, BASES = ['dpc8', 'dpc7'];
const DEF = { k: '', yaw: 0, pitch: 0, f: 0, eye: 1.6, op: 1, ok: false };
let LIVE = null; // réglages en cours de glisser, pas encore enregistrés
export const ins = () => ({ ...DEF, ...((meta().dp || {}).ins || {}), ...(LIVE || {}) });
const saveIns = (v, msg = '') => { LIVE = null; const M = meta(), dp = M.dp || {}; commit(msg, () => put('meta', { ...M, id: 'house', dp: { ...dp, ins: { ...((dp.ins) || {}), ...v } } })) };

/** Photo servant de fond : celle choisie, sinon la photo de loin, sinon celle de près. */
export function insBase(I = ins()) {
  const P = photos(), has = k => P[k] && P[k].f;
  if (I.k && has(I.k)) return I.k;
  return BASES.find(k => has(k) && P[k].p) || BASES.find(has) || '';
}
export function insOk() {
  const k = insBase(); if (!k) return 'todo';
  return photos()[k].p && ins().ok ? 'ok' : 'part';
}

const withPh = (ph, fn) => { const o = S.phase; S.phase = ph; try { return fn() } finally { S.phase = o } };

/** Focale équivalente et champs vertical et horizontal (degrés) : sans three.js, l'éditeur s'affiche avant lui. */
function champs(p, I, w, h) {
  const f35 = +I.f || +p.f35 || 26, dfov = 2 * Math.atan(21.635 / f35), v = 2 * Math.atan(Math.tan(dfov / 2) * h / Math.hypot(w, h));
  return { f35, vfov: v / RAD, hfov: 2 * Math.atan(Math.tan(v / 2) * w / h) / RAD };
}
/** Caméra du photographe dans le repère de la maquette (x = x du plan, z = y du plan, y vers le haut). */
export function camFor(p, I, w, h) {
  const f = withPh('existant', () => toSite(site())), o = f([0, 0]), ex = f([1, 0]), ey = f([0, 1]);
  const a = ex[0] - o[0], b = ey[0] - o[0], c = ex[1] - o[1], d = ey[1] - o[1], det = a * d - b * c || 1;
  const lin = (x, y) => [(d * x - b * y) / det, (-c * x + a * y) / det];
  const P = lin(p.p[0] - o[0], p.p[1] - o[1]), hd = ((+p.a || 0) + (+I.yaw || 0)) * RAD;
  let v = lin(Math.sin(hd), -Math.cos(hd)); const n = Math.hypot(v[0], v[1]) || 1; v = [v[0] / n, v[1] / n];
  const F = champs(p, I, w, h), cam = new THREE.PerspectiveCamera(F.vfov, w / h, .3, 4000), y = (+I.eye || 1.6) - .15, pt = (+I.pitch || 0) * RAD;
  cam.position.set(P[0], y, P[1]); cam.lookAt(P[0] + v[0] * Math.cos(pt) * 100, y + Math.sin(pt) * 100, P[1] + v[1] * Math.cos(pt) * 100); cam.updateMatrixWorld();
  return { cam, ...F };
}

// ------------------------------------------------------------------ scène 3D à part
let R = null;
export function rig() {
  if (R) return R;
  THREE.ColorManagement.enabled = false;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio(1);
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, .62 * Math.PI));
  const dl = new THREE.DirectionalLight(0xffffff, .6 * Math.PI); dl.castShadow = true; dl.shadow.mapSize.set(2048, 2048);
  Object.assign(dl.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 120 }); dl.shadow.bias = -.0008; sc.add(dl); sc.add(dl.target);
  const grp = new THREE.Group(); sc.add(grp);
  return R = { r, sc, dl, grp, stamp: '' };
}
const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h.toString(36) };
export const modelStamp = () => hash(JSON.stringify([C.levels, C.rooms, C.walls, C.openings, C.items, (meta().print || {}).north, (meta().site || {}).dx, (meta().site || {}).dy]));

/** Maquette en état projeté, toiture, sans gazon ni repères : construite par build3 dans la scène à part. */
export function buildModel(ph = 'projet', lawn = false) {
  const X = rig(), st = modelStamp() + ph + lawn; if (X.stamp === st) return X;
  const g0 = { ...G3 }, s0 = { mode: S.mode, view3: S.view3, explode: S.explode, detail: S.detail, roof: S.roof, color: S.color, sel: S.sel, selD: S.selD, n3: S.n3, phase: S.phase };
  const lab = document.getElementById('labels'), lh = lab ? lab.innerHTML : '', lc = lab ? lab.className : '';
  try {
    for (const k of Object.keys(G3)) delete G3[k];
    Object.assign(G3, { ok: true, r: X.r, sc: X.sc, dl: X.dl, grp: X.grp, cam: new THREE.PerspectiveCamera(), fitted: 1, marks: null, segs: [], s: 10 });
    Object.assign(S, { mode: '3d', view3: 'all', explode: false, detail: false, roof: true, color: 'type', sel: null, selD: null, n3: { e: false, p: false }, phase: ph });
    build3();
    if (!lawn) for (const o of [...X.grp.children]) if (o.geometry && o.geometry.type === 'CircleGeometry') X.grp.remove(o);
  } finally {
    for (const k of Object.keys(G3)) delete G3[k]; Object.assign(G3, g0); Object.assign(S, s0);
    if (lab) { lab.innerHTML = lh; lab.className = lc }
  }
  X.stamp = st; return X;
}
/** Rend la maquette vue depuis la photo p dans un canvas 2D (fond transparent). */
function draw(cv, p, I) {
  const X = buildModel(), w = cv.width, h = cv.height, { cam } = camFor(p, I, w, h);
  X.r.setSize(w, h, false); X.r.setClearColor(0x000000, 0); X.r.render(X.sc, cam);
  const g = cv.getContext('2d'); g.clearRect(0, 0, w, h); g.drawImage(X.r.domElement, 0, 0, w, h);
}

// ------------------------------------------------------------------ montage pour le PDF
let OUT = { key: '', url: '' };
/** Calcule le photomontage (JPEG en data URL). Renvoie true s'il a changé. */
export async function prepareInsert() {
  const I = ins(), k = insBase(I); if (!k) return false;
  const p = photos()[k]; if (!p.p) return false;
  await preparePhotos(); const src = photoData(p); if (!src) return false;
  const key = JSON.stringify([I, k, p.f.id, p.p, p.a, p.f35, modelStamp()]); if (key === OUT.key) return false;
  try {
    await load3();
    const im = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src });
    const sc = Math.min(1, 1800 / Math.max(p.w, p.h)), w = Math.round(p.w * sc), h = Math.round(p.h * sc);
    const ov = document.createElement('canvas'); ov.width = w; ov.height = h; draw(ov, p, I);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
    g.drawImage(im, 0, 0, w, h); g.globalAlpha = Math.max(.2, Math.min(1, +I.op || 1)); g.drawImage(ov, 0, 0);
    OUT = { key, url: cv.toDataURL('image/jpeg', .88), w, h, k };
    return true;
  } catch (e) { console.warn(e); return false }
}

/** Planche DPC6 : le montage au plus grand, comme les planches photo. */
export function insertSheet(A) {
  const k = insBase(); if (!k || !OUT.url || OUT.k !== k) return null;
  const p = photos()[k], d = PV[k], W = A.X1 - A.X0, H = A.Y1 - A.Y0 - 16, r = Math.min(W / OUT.w, H / OUT.h), w = OUT.w * r, h = OUT.h * r, x = A.X0 + (W - w) / 2, y = A.Y0 + (H - h) / 2;
  const T = (tx, ty, s, o = '') => `<text x="${tx}" y="${ty}" font-family="Helvetica, Arial, sans-serif" ${o}>${esc(s)}</text>`;
  const dir = `vue depuis ${d.pv}, vers le ${compass(Math.sin((+p.a || 0) * RAD), -Math.cos((+p.a || 0) * RAD)).toLowerCase()}`;
  const body = `<image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none" href="${OUT.url}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#000" stroke-width=".35"/>`
    + T(A.X0, A.Y1 - 8, 'INSERTION DU PROJET DANS SON ENVIRONNEMENT', 'font-size="4.2" font-weight="bold"') + T(A.X0, A.Y1 - 3.4, `Photomontage : la maison après travaux sur la ${d.n.toLowerCase()} (${d.c}) · ${dir}`, 'font-size="2.6"');
  const mid = (yy, px) => { let o = ''; yy += 6; o += T(px, yy, 'MONTAGE', 'font-size="2.2" font-weight="bold"'); for (const t of [`Fond : ${d.c}, ${d.pv} sur les plans.`, 'Projet rendu en 3D depuis le même', 'point de vue (position, cap, focale).']) { yy += 3.4; o += T(px, yy, t, 'font-size="1.9" fill="#333"') } return o };
  return { sc: 0, p: { title: 'Insertion paysagère', view: '', body, mid, legend: [[pvMark(5, 2.6, 90, '', .5), 'Point de vue (plans DPC1, DPC2)']], note: 'Photomontage : la maison après travaux, dessinée en 3D, est superposée à la photographie.', north: 0 } };
}

// ------------------------------------------------------------------ éditeur (onglet Dossier)
const SL = [
  ['yaw', 'Cap', -40, 40, .5, v => (v > 0 ? '+' : '') + v + '°'],
  ['pitch', 'Inclinaison', -25, 25, .5, v => (v > 0 ? '+' : '') + v + '°'],
  ['f', 'Focale', 12, 200, 1, v => v + ' mm'],
  ['eye', 'Hauteur de prise de vue', 0, 30, .1, v => String(v).replace('.', ',') + ' m'],
  ['op', 'Opacité de la maison 3D', .2, 1, .05, v => Math.round(v * 100) + ' %'],
];
export function vInsert(need) {
  if (!need.dpc6) return '';
  const I = ins(), k = insBase(I), P = photos(), ro = S.ro, st = insOk();
  const head = `<h3>Insertion dans l'environnement</h3><div class="pvc"><div class="pvh"><span class="dpc">DPC6</span><b>Insertion du projet</b><em class="dps" data-pst="${st}">${st === 'ok' ? 'Prête' : st === 'part' ? 'Calage à vérifier' : 'À faire'}</em></div>`;
  if (!k) return head + '<p class="note" style="margin:6px 0 0">Ajoutez d\'abord la photo de loin (DPC8) ou de près (DPC7) : la maison après travaux y sera incrustée.</p></div>';
  const p = P[k];
  if (!p.p) return head + `<p class="note" style="margin:6px 0 0">Placez le point de prise de vue de la ${PV[k].n.toLowerCase()} sur sa carte (section Photographies) : la maison 3D sera vue de là.</p></div>`;
  const f0 = +I.f || +p.f35 || 26, val = { ...I, f: f0 };
  const hc = houseC(), brg = Math.atan2(hc[0] - p.p[0], -(hc[1] - p.p[1])) / RAD, off = ((brg - (+p.a || 0) - (+val.yaw || 0)) % 360 + 540) % 360 - 180, { hfov } = champs(p, val, p.w, p.h);
  const aim = Math.abs(off) > hfov / 2 ? `<p class="insw">La maison est hors du cadre, à ${Math.round(Math.abs(off))}° sur la ${off > 0 ? 'droite' : 'gauche'} : la direction de prise de vue ne vise pas la maison.${ro ? '' : ' <button class="lnk" data-insaim>Tourner vers la maison</button>'}</p>` : '';
  const both = BASES.filter(b => P[b] && P[b].f && P[b].p);
  return head + `<p class="note" style="margin:6px 0 8px">La maison après travaux est vue depuis le point ${PV[k].pv}. Glissez sur l'image pour la caler sur la maison de la photo ; si elle est décalée de côté, corrigez plutôt le point sur la carte de la photo.</p>
  ${both.length > 1 && !ro ? `<div class="insk">${both.map(b => `<button class="b${b === k ? ' on' : ''}" data-insk="${b}">${PV[b].c} · ${b === 'dpc8' ? 'de loin' : 'de près'}</button>`).join('')}</div>` : ''}
  ${aim}<div class="insv" data-insv style="aspect-ratio:${p.w}/${p.h}"><img src="${assetSrc('/_blob/' + p.f.id)}" alt=""><canvas data-insc width="${Math.min(1000, p.w)}" height="${Math.round(Math.min(1000, p.w) * p.h / p.w)}" style="opacity:${val.op}"></canvas></div>
  ${ro ? '' : `<div class="insr">${SL.map(([s, n, a, b, stp, fm]) => `<label><span>${n}<b data-insl="${s}">${fm(+val[s])}</b></span><input type="range" min="${a}" max="${b}" step="${stp}" value="${val[s]}" data-ins="${s}"></label>`).join('')}</div>
  <div class="insb"><button class="b${I.ok ? '' : ' p'}" data-insok>${I.ok ? 'Calage validé ✓' : 'Le calage est bon'}</button><button class="lnk" data-insreset>Revenir aux réglages de la photo</button></div>`}
  <p class="note" style="margin-top:8px">${p.f35 ? `Focale lue dans la photo : ${p.f35} mm.` : 'Focale par défaut d\'un téléphone (26 mm) : ajustez si vous avez zoomé.'}</p></div>`;
}

let RAF = 0;
function redraw() {
  cancelAnimationFrame(RAF);
  RAF = requestAnimationFrame(() => {
    if (!pret3()) return;
    const cv = document.querySelector('[data-insc]'); if (!cv) return;
    const k = insBase(), p = k && photos()[k]; if (!p || !p.p) return;
    try { draw(cv, p, ins()); cv.style.opacity = ins().op } catch (e) { console.warn(e) }
  });
}
/** Après chaque affichage de l'onglet : dessine la maquette sur la photo. */
export function mountInsert() { if (!document.querySelector('[data-insc]')) return; if (pret3()) redraw(); else load3().then(redraw, () => {}) }

export function init() {
  const setLive = (s, v) => { LIVE = { ...(LIVE || {}), [s]: v, ok: false }; const fm = SL.find(x => x[0] === s); const l = document.querySelector(`[data-insl="${s}"]`); if (l && fm) l.textContent = fm[5](v); redraw() };
  document.addEventListener('input', e => { const s = e.target.dataset && e.target.dataset.ins; if (!s) return; setLive(s, +e.target.value) });
  document.addEventListener('change', e => { const s = e.target.dataset && e.target.dataset.ins; if (!s || S.ro) return; saveIns({ ...LIVE, [s]: +e.target.value, ok: false }) });
  document.addEventListener('click', e => {
    if (S.ro) return;
    const kb = e.target.closest('[data-insk]'); if (kb) { saveIns({ k: kb.dataset.insk, yaw: 0, pitch: 0, f: 0, ok: false }); import('./panels').then(m => m.sheet()); return }
    if (e.target.closest('[data-insok]')) { saveIns({ ok: !ins().ok }, 'Insertion calée'); import('./panels').then(m => m.sheet()); return }
    if (e.target.closest('[data-insaim]')) { const k = insBase(), p = photos()[k], hc = houseC(), b = Math.atan2(hc[0] - p.p[0], -(hc[1] - p.p[1])) / RAD, y = ((b - (+p.a || 0)) % 360 + 540) % 360 - 180; if (Math.abs(y) <= 40) saveIns({ yaw: Math.round(y * 10) / 10, ok: false }); else { const M = meta(), dp = M.dp || {}; commit('Direction corrigée', () => put('meta', { ...M, id: 'house', dp: { ...dp, photos: { ...dp.photos, [k]: { ...p, a: Math.round(b), src: 'main' } }, ins: { ...(dp.ins || {}), yaw: 0, ok: false } } })) } import('./panels').then(m => m.sheet()); return }
    if (e.target.closest('[data-insreset]')) { saveIns({ yaw: 0, pitch: 0, f: 0, eye: 1.6, ok: false }); import('./panels').then(m => m.sheet()); return }
  });
  // glisser sur l'image : cap (horizontal) et inclinaison (vertical)
  let dr = null;
  document.addEventListener('pointerdown', e => {
    const v = e.target.closest && e.target.closest('[data-insv]'); if (!v || S.ro) return; e.preventDefault();
    const k = insBase(), p = photos()[k], I = ins(), r = v.getBoundingClientRect(), { hfov, vfov } = champs(p, I, p.w, p.h);
    dr = { x: e.clientX, y: e.clientY, yaw: +I.yaw || 0, pitch: +I.pitch || 0, kx: hfov / r.width, ky: vfov / r.height, moved: false };
    try { v.setPointerCapture(e.pointerId) } catch (_) {}
  });
  document.addEventListener('pointermove', e => {
    if (!dr) return; const dx = e.clientX - dr.x, dy = e.clientY - dr.y; if (Math.abs(dx) + Math.abs(dy) > 2) dr.moved = true;
    // la maquette suit le doigt : glisser vers la droite tourne la caméra vers la gauche
    LIVE = { ...(LIVE || {}), yaw: Math.round((dr.yaw - dx * dr.kx) * 10) / 10, pitch: Math.round((dr.pitch + dy * dr.ky) * 10) / 10, ok: false };
    for (const s of ['yaw', 'pitch']) { const i = document.querySelector(`[data-ins="${s}"]`); if (i) i.value = LIVE[s]; const l = document.querySelector(`[data-insl="${s}"]`); if (l) l.textContent = SL.find(x => x[0] === s)[5](LIVE[s]) }
    redraw();
  });
  document.addEventListener('pointerup', () => { if (!dr) return; const m = dr.moved; dr = null; if (m && LIVE) saveIns({ ...LIVE }) });
}
