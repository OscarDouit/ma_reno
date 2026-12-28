// @ts-nocheck
/* Construit la maquette (build3) dans une autre scène que la vue 3D de l'app, sans toucher à celle-ci :
   photomontage du dossier (insert.ts) et vignette de la toiture (toit-3d.ts). */
import { THREE } from './trois';
import { G3, build3 } from './scene3d';
import { S } from './state';

/** X : { r, sc, dl, grp } du rendu à part ; vue : réglages d'affichage, par-dessus la maison entière avec son toit. */
export function aPart(X, vue = {}) {
  const R = { mode: '3d', view3: 'all', explode: false, detail: false, roof: true, color: 'type', sel: null, selD: null, n3: { e: false, p: false }, ...vue };
  const g0 = { ...G3 }, s0 = Object.fromEntries(Object.keys(R).map(k => [k, S[k]])), lab = document.getElementById('labels'), lh = lab ? lab.innerHTML : '', lc = lab ? lab.className : '';
  try {
    for (const k of Object.keys(G3)) delete G3[k];
    Object.assign(G3, { ok: true, r: X.r, sc: X.sc, dl: X.dl, grp: X.grp, cam: new THREE.PerspectiveCamera(), ctl: { target: new THREE.Vector3(), update() {} }, hold: true, fitted: 1, marks: null, segs: [], s: 10, cl: X.cl });
    Object.assign(S, R); build3();
  } finally {
    X.cl = G3.cl; for (const k of Object.keys(G3)) delete G3[k]; Object.assign(G3, g0); Object.assign(S, s0);
    if (lab) { lab.innerHTML = lh; lab.className = lc }
  }
}
