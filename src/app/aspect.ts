// @ts-nocheck
/* DPC5 — représentation de l'aspect extérieur : la maquette rendue en 3D, état existant et état projeté,
   depuis les mêmes points de vue (deux vues en 3/4), sur une planche « avant / après ».
   Les vues partent par défaut de la façade la plus modifiée ; on peut les changer (8 directions).
   Rendus faits dans la scène à part d'insert.ts (la vue 3D de l'app n'est pas touchée).
   Réglages dans meta.dp.asp = { on, v: [b1, b2] } (directions d'où l'on regarde, en degrés depuis le nord). */
import { THREE, load3 } from './trois';
import { C, S, esc, meta } from './state';
import { commit, put } from './save';
import { opPh, pill } from './phase';
import { opSides } from './elev';
import { buildModel, modelStamp } from './insert';

const RAD = Math.PI / 180;
const DIRS = [['0', 'Depuis le nord'], ['45', 'Depuis le nord-est'], ['90', 'Depuis l\'est'], ['135', 'Depuis le sud-est'], ['180', 'Depuis le sud'], ['225', 'Depuis le sud-ouest'], ['270', 'Depuis l\'ouest'], ['315', 'Depuis le nord-ouest']];
const dirName = b => (DIRS.find(d => +d[0] === ((Math.round(b / 45) * 45) % 360 + 360) % 360) || DIRS[5])[1];
const north = () => +(meta().print || {}).north || 0;
const withPh = (ph, fn) => { const o = S.phase; S.phase = ph; try { return fn() } finally { S.phase = o } };
const SB = { n: 0, e: 90, s: 180, w: 270 };

export const asp = () => ({ on: false, v: null, ...((meta().dp || {}).asp || {}) });
const saveA = v => { const M = meta(), dp = M.dp || {}; commit('', () => put('meta', { ...M, id: 'house', dp: { ...dp, asp: { ...asp(), ...v } } })) };

/** Façade la plus modifiée (direction d'où on la voit), sinon le sud-ouest. */
export function mainSide() {
  const cnt = {}, N = north();
  for (const ph of ['projet', 'existant']) {
    const sd = withPh(ph, opSides);
    for (const o of Object.values(C.openings || {})) { const p = opPh(o); if (!sd[o.id] || !(ph === 'existant' ? p === 'demol' : ['neuf', 'remplace'].includes(p))) continue; const b = ((SB[sd[o.id]] - N) % 360 + 360) % 360; cnt[b] = (cnt[b] || 0) + (p === 'remplace' ? 1 : 3) }
  }
  const best = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
  return best ? +best[0] : 180;
}
/** Les deux directions de vue : 3/4 de la façade principale, puis 3/4 opposé. */
export function views(A = asp()) {
  if (Array.isArray(A.v) && A.v.length === 2) return A.v.map(Number);
  const f = mainSide(); return [(f + 315) % 360, (f + 135) % 360];
}

/** Boîte de la maquette dans l'état ph (sans le gazon). */
function boxOf(ph) {
  const X = buildModel(ph, true), box = new THREE.Box3();
  for (const o of X.grp.children) if (!(o.geometry && o.geometry.type === 'CircleGeometry')) box.expandByObject(o);
  return box;
}
/** Caméra commune aux deux états : vue depuis la direction b (degrés depuis le nord), cadrée sur la boîte. */
function camOf(box, b, w, h) {
  const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
  const n = north() * RAD, sx = Math.sin(b * RAD), sy = -Math.cos(b * RAD), vx = sx * Math.cos(n) - sy * Math.sin(n), vy = sx * Math.sin(n) + sy * Math.cos(n);
  const fov = 30, el = 18 * RAD, D = r / Math.sin(fov * RAD / 2) * .92 * Math.max(1, (h / w) * 1.25);
  const cam = new THREE.PerspectiveCamera(fov, w / h, .5, 5000);
  cam.position.set(c.x + vx * D * Math.cos(el), c.y + D * Math.sin(el), c.z + vy * D * Math.cos(el)); cam.lookAt(c.x, c.y - r * .05, c.z); cam.updateMatrixWorld();
  return cam;
}
function render(ph, cam, w, h) {
  const X = buildModel(ph, true);
  X.r.setSize(w, h, false); X.r.setClearColor(0xffffff, 1); X.r.render(X.sc, cam);
  const url = X.r.domElement.toDataURL('image/png'); X.r.setClearColor(0x000000, 0); return url;
}

let OUT = { key: '', img: [] };
/** Calcule les 4 rendus (2 vues × avant / après). Renvoie true s'ils ont changé. */
export async function prepareAspect(w = 1400, h = 1000) {
  const A = asp(); if (!A.on) return false;
  const V = views(A), key = JSON.stringify([V, w, h, modelStamp(), north()]); if (key === OUT.key) return false;
  try {
    await load3();
    const box = boxOf('existant').union(boxOf('projet')); if (box.isEmpty()) return false;
    const img = []; for (const b of V) { const cam = camOf(box, b, w, h); img.push([render('existant', cam, w, h), render('projet', cam, w, h)]) }
    OUT = { key, img, V }; return true;
  }
  catch (e) { console.warn(e); return false }
}
export const aspectOk = () => { const A = asp(); return !A.on ? 'todo' : OUT.img.length ? 'ok' : 'part' };

/** Planche DPC5 : 2 lignes (vues) × 2 colonnes (existant, projeté). */
export function aspectSheet(A) {
  if (!asp().on || !OUT.img.length) return null;
  const T = (tx, ty, s, o = '') => `<text x="${tx}" y="${ty}" font-family="Helvetica, Arial, sans-serif" ${o}>${esc(s)}</text>`;
  const W = A.X1 - A.X0, H = A.Y1 - A.Y0 - 14, g = 6, cw = (W - g) / 2, rh = (H - g) / 2 - 6;
  const iw = Math.min(cw, rh * 1.4), ih = iw / 1.4;
  let body = '';
  OUT.img.forEach(([a, b], i) => {
    const y = A.Y0 + i * (rh + 6 + g);
    [[a, 'ÉTAT EXISTANT'], [b, 'ÉTAT PROJETÉ']].forEach(([u, t], j) => {
      const x = A.X0 + j * (cw + g) + (cw - iw) / 2;
      if (u) body += `<image x="${x}" y="${y + 5}" width="${iw}" height="${ih}" preserveAspectRatio="none" href="${u}"/>`;
      body += `<rect x="${x}" y="${y + 5}" width="${iw}" height="${ih}" fill="none" stroke="#000" stroke-width=".3"/>` + T(x, y + 3.2, `${t} · ${dirName(OUT.V[i]).toLowerCase()}`, 'font-size="2.8" font-weight="bold"');
    });
  });
  body += T(A.X0, A.Y1 - 8, 'REPRÉSENTATION DE L\'ASPECT EXTÉRIEUR', 'font-size="4.2" font-weight="bold"') + T(A.X0, A.Y1 - 3.4, 'Maquette 3D de la maison avant et après travaux, vue sous les mêmes angles', 'font-size="2.6"');
  const mid = (yy, px) => { let o = ''; yy += 6; o += T(px, yy, 'VUES', 'font-size="2.2" font-weight="bold"'); for (const t of OUT.V.map((b, i) => `Vue ${i + 1} : ${dirName(b).toLowerCase()}`).concat(['Gauche : existant, droite : projet.'])) { yy += 3.4; o += T(px, yy, t, 'font-size="1.9" fill="#333"') } return o };
  return { sc: 0, p: { title: 'Aspect extérieur', view: '', body, mid, legend: [], note: 'Perspectives générées depuis la maquette ; volumes et ouvertures à l\'échelle, matériaux schématiques.', north: 0 } };
}

// ------------------------------------------------------------------ vue (onglet Dossier)
export function vAspect() {
  const A = asp(), ro = S.ro, V = views(A), st = aspectOk();
  const head = `<h3>Aspect extérieur en 3D</h3><div class="pvc"><div class="pvh"><span class="dpc">DPC5</span><b>Avant / après en 3D</b><em class="dps" data-pst="${A.on ? st : 'soon'}">${A.on ? (st === 'ok' ? 'Prête' : 'En calcul…') : 'Facultative'}</em></div>`;
  if (!A.on) return head + `<p class="note" style="margin:6px 0 8px">Les façades suffisent souvent. Joignez une perspective avant / après si le projet est difficile à lire à plat (extension, nouveau volume, secteur protégé).</p>${ro ? '' : '<button class="b w" data-aspon>Joindre la vue 3D avant / après</button>'}</div>`;
  const im = OUT.img;
  return head + `<p class="note" style="margin:6px 0 8px">La maquette dans ses deux états, vue sous les mêmes angles. Les vues partent de la façade qui change le plus.</p>
  ${V.map((b, i) => `<div class="asr"><div class="asl"><b>Vue ${i + 1}</b>${ro ? `<span>${dirName(b)}</span>` : pill('aspv', DIRS.map(([v, n]) => [i + ':' + v, n]), i + ':' + ((Math.round(b / 45) * 45) % 360))}</div>
  <div class="asi">${im[i] ? `<figure><img src="${im[i][0]}" alt=""><figcaption>Aujourd'hui</figcaption></figure><figure><img src="${im[i][1]}" alt=""><figcaption>Après travaux</figcaption></figure>` : '<div class="pvl">Calcul des vues…</div>'}</div></div>`).join('')}
  ${ro ? '' : '<button class="lnk" data-aspoff>Ne pas joindre cette pièce</button>'}</div>`;
}

export function init() {
  const sheet = () => import('./panels').then(m => m.sheet());
  document.addEventListener('click', e => {
    if (S.ro) return;
    if (e.target.closest('[data-aspon]')) { saveA({ on: true }); sheet(); return }
    if (e.target.closest('[data-aspoff]')) { saveA({ on: false }); sheet(); return }
    const v = e.target.closest('[data-aspv]'); if (v && !v.matches('.pill')) { const [i, b] = v.dataset.aspv.split(':').map(Number), cur = views(); cur[i] = b; saveA({ v: cur }); sheet() }
  });
}
