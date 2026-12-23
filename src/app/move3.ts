// @ts-nocheck
/* Changements de vue de la 3D en douceur (audit passe 4, Q55) : étages qui s'écartent ou se rejoignent, caméra qui
   rejoint son cadrage. La maquette est déjà construite dans son état final ; on la fait partir de l'ancien. */
import { THREE } from './trois';

const MS = 240;
let mv = null;

/** Termine tout de suite l'animation en cours (nouvelle construction, geste de la personne). */
export function stop3() { if (!mv) return; const m = mv; mv = null; cancelAnimationFrame(m.raf); m.set(1); m.end() }

/** Objets de la maquette avec leur décalage de départ, selon l'étage où ils se trouvent. */
function shifts(grp, ys, dy) {
  const at = y => { let i = 0; ys.forEach((v, j) => { if (y >= v - .3) i = j }); return dy * i }, L = [], bx = new THREE.Box3();
  for (const o of grp.children) {
    if (o.isInstancedMesh) {
      const a = o.instanceMatrix.array, y0 = Float32Array.from({ length: o.count }, (_, i) => a[i * 16 + 13]), d = y0.map(at), fc = o.frustumCulled; o.frustumCulled = false;
      L.push(k => { for (let i = 0; i < y0.length; i++) a[i * 16 + 13] = y0[i] + d[i] * (1 - k); o.instanceMatrix.needsUpdate = true; if (k === 1) o.frustumCulled = fc });
    } else {
      const d = at(bx.setFromObject(o).min.y), y = o.position.y; if (d) L.push(k => { o.position.y = k === 1 ? y : y + d * (1 - k) });
    }
  }
  return L;
}

/** Joue la transition. from : { pos, tgt } de la caméra avant ; ys : hauteur des étages ; dy : écart d'étage à rattraper.
    draw : dessine une image ; settle : les ombres sont à refaire. */
export function play3({ cam, ctl, grp }, from, ys, dy, draw, settle) {
  stop3();
  const p1 = cam.position.clone(), t1 = ctl.target.clone(), S = dy ? shifts(grp, ys, dy) : [];
  const set = k => { const e = 1 - (1 - k) ** 3; for (const f of S) f(e); cam.position.lerpVectors(from.pos, p1, e); ctl.target.lerpVectors(from.tgt, t1, e); cam.lookAt(ctl.target); cam.updateMatrixWorld() };
  const show = () => { if (S.length) settle(); draw() }; // les ombres suivent les étages pendant ce court trajet
  const m = mv = { set, raf: 0, end: () => show() };
  let t0 = 0; const step = t => { if (mv !== m) return; t0 = t0 || t; const k = Math.min(1, (t - t0) / MS); if (k === 1) { stop3(); return } set(k); show(); m.raf = requestAnimationFrame(step) };
  set(0); show(); m.raf = requestAnimationFrame(step);
}
