// @ts-nocheck
/* Vignette de la toiture : la maison en 3D avec les numéros des toits. Elle est dans la fiche, à droite du plan (refonte) ; sous le plan,
   sur une petite fenêtre, elle reste sur le plan. Son bouton « Agrandir », toujours au même endroit, échange le plan et la 3D. Sur petit écran, la place manque : on passe de l'un à l'autre. Chargé avec panneau-toit.ts. */
import { THREE, MQ, load3, pret3 } from './trois';
import { aPart } from './maquette-apart';
import { S } from './state';
import { matCol, panAt, roofGeom, zOn } from './roof';
import { drawPlan } from './plan';
import { enToiture, etat } from './roofui';
import { coul, num } from './toit-parties';

const FOV = 28, petit = matchMedia('(max-width:860px)'), stage = () => document.getElementById('stage');
let B = null, G = null, M = null, X = null, vue = 'plan', cam = 'av', parties = false, tim = 0, cle = '', mort = false, oeil = null;
/** La 3D est-elle à l'écran ? Sur petit écran, seulement si on l'a demandée. */
const visible = () => !!B && !B.hidden && B.isConnected && (!petit.matches || vue === '3d');
/** La fiche est-elle à droite du plan ? La vignette y prend place. */
export const enFiche = () => !petit.matches && !S.phone && !document.body.classList.contains('bas');
const TXT = { av: 'Avant', ar: 'Arrière' };

function creer() {
  B = document.createElement('div'); B.id = 'toit3'; B.setAttribute('role', 'group'); B.setAttribute('aria-label', 'Toiture en 3D');
  B.innerHTML = `<div class="t3v"></div><div class="grp t3c" role="group" aria-label="Côté de la maison">${Object.entries(TXT).map(([k, n]) => `<button type="button" data-t3cam="${k}">${n}</button>`).join('')}</div>`;
  const g = document.createElement('button'); g.type = 'button'; g.id = 'toit3b'; g.dataset.t3 = ''; g.innerHTML = '<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3h5v5M17 3l-6 6M8 17H3v-5M3 17l6-6"/></svg>Agrandir';
  const p = document.createElement('div'); p.className = 'grp'; p.id = 'toit3p'; p.setAttribute('role', 'group'); p.setAttribute('aria-label', 'Vue de la toiture'); p.innerHTML = '<button type="button" data-t3="plan">Plan</button><button type="button" data-t3="3d">En 3D</button>';
  M = document.createElement('div'); M.id = 'toit3m'; M.dataset.t3 = ''; M.setAttribute('aria-hidden', 'true'); M.addEventListener('click', e => clic(e)); G = g; stage().append(B, g, p);
  const clic = e => { const c = e.target.closest('[data-t3cam]'), v = e.target.closest('[data-t3]'); if (c) { cam = c.dataset.t3cam; oeil = null; viser(); boutons() } else if (v) { vue = v.dataset.t3 || (vue === '3d' ? 'plan' : '3d'); taille(); boutons(); suivre(); redessiner() } };
  for (const e of [B, g, p]) e.addEventListener('click', clic);
  // un autre calque ou un autre écran : la vignette s'en va avec la toiture
  new MutationObserver(() => { if (!enToiture()) quitter() }).observe(document.getElementById('tools'), { childList: true });
  new MutationObserver(copier).observe(document.getElementById('plan'), { childList: true });
  new ResizeObserver(() => { if (B.isConnected) { taille(); suivre() } }).observe(B); petit.addEventListener('change', () => { taille(); suivre(); redessiner() });
}
const redessiner = () => requestAnimationFrame(() => { if (enToiture()) drawPlan() });
/** Chaque vue à sa place : l'image 3D dans la fiche, ou en grand à la place du plan, dont une copie prend alors sa place. */
function ranger() {
  const f = enFiche(), s = f && document.getElementById('toit3s'), ici = s && vue !== '3d' ? s : stage(); if (f && !s) return;
  if (B.parentElement !== ici) ici.prepend(B); if (ici === stage() && B.nextElementSibling !== document.getElementById('labels')) document.getElementById('labels').before(B);
  if (s) { if (G.parentElement !== s) s.append(G); if (vue === '3d') { s.prepend(M); copier() } else M.remove() } else { if (G.previousElementSibling !== B) B.after(G); M.remove() }
}
/** Le petit plan, cadré sur la maison. */
function copier() {
  if (!M?.isConnected) return; const p = document.getElementById('plan'), c = p.cloneNode(true), b = roofGeom()?.box; c.removeAttribute('id'); c.removeAttribute('tabindex'); c.removeAttribute('role'); c.removeAttribute('aria-label'); c.style.cursor = '';
  c.querySelectorAll('[tabindex]').forEach(e => e.removeAttribute('tabindex')); if (b) c.setAttribute('viewBox', [b.x0 - 1.2, b.y0 - 1.2, b.x1 - b.x0 + 2.4, b.y1 - b.y0 + 2.4].join(' ')); M.replaceChildren(c);
}
function boutons() {
  ranger();
  const s = stage(); s.classList.add('t3'); s.classList.toggle('t3f', enFiche()); s.classList.toggle('t3g', vue === '3d'); s.classList.toggle('t3mort', mort);
  document.querySelectorAll('[data-t3cam]').forEach(b => b.setAttribute('aria-pressed', b.dataset.t3cam === cam));
  document.querySelectorAll('#toit3p [data-t3]').forEach(b => b.setAttribute('aria-pressed', b.dataset.t3 === vue));
  document.getElementById('toit3b').setAttribute('aria-label', vue === '3d' ? 'Agrandir le plan' : 'Agrandir la maison en 3D');
}
/** La toiture est affichée. eg : la liste montre les parties de la maison, chaque toit prend sa couleur. */
export function montrer(eg) {
  if (!enToiture() || S.phone) return; if (!B) creer(); const n = B.hidden || !stage().classList.contains('t3'); B.hidden = false; parties = eg; boutons(); if (n) { taille(); redessiner() } suivre();
}
export function quitter() { if (!B || B.hidden) return; B.hidden = true; clearTimeout(tim); vue = 'plan'; oeil = null; cle = ''; stage().classList.remove('t3', 't3f', 't3g', 't3mort'); stage().append(B, G); M.remove() }

/** Le toit a changé : la 3D se refait dès que le geste s'arrête un instant. */
export function suivre() {
  if (!visible() || mort) return;
  clearTimeout(tim); tim = setTimeout(() => {
    if (!visible() || !enToiture()) return;
    if (!pret3()) { load3().then(suivre, () => {}); return }
    try { faire() } catch (e) { console.warn('Vignette 3D impossible', e); mort = true; if (vue === '3d') vue = 'plan'; boutons(); redessiner() }
  }, 90);
}
function rendu() {
  if (X) return X; THREE.ColorManagement.enabled = false;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }), el = B.querySelector('.t3v'); r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.outputColorSpace = THREE.LinearSRGBColorSpace;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; el.append(r.domElement); r.domElement.setAttribute('role', 'img'); r.domElement.setAttribute('aria-label', 'Maison en 3D, avec les numéros des toits');
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, .62 * Math.PI)); const dl = new THREE.DirectionalLight(0xffffff, .6 * Math.PI); dl.castShadow = true; dl.shadow.mapSize.set(2048, 2048); dl.shadow.bias = -.0012; dl.shadow.normalBias = .05; sc.add(dl, dl.target);
  const grp = new THREE.Group(), num3 = new THREE.Group(); sc.add(grp, num3); const c = new THREE.PerspectiveCamera(FOV, 1, .5, 900), ctl = new THREE.OrbitControls(c, r.domElement); ctl.enableDamping = false; ctl.enablePan = false; ctl.enableZoom = false; ctl.minPolarAngle = .15; ctl.maxPolarAngle = 1.45;
  ctl.addEventListener('change', () => { oeil = c.position.clone().sub(ctl.target).normalize(); dessiner() });
  r.domElement.addEventListener('webglcontextrestored', () => { MQ.oublier(X.r); cle = ''; suivre() });
  X = { r, sc, dl, grp, num3, c, ctl }; taille(); return X;
}
const dessiner = () => { if (X && visible()) X.r.render(X.sc, X.c) };
function faire() {
  const Y = rendu(), { SELS } = etat(), G = roofGeom(), k = JSON.stringify([parties, SELS]); Y.G = G;
  aPart(Y, { roof: true }); Y.r.shadowMap.needsUpdate = true;
  while (Y.num3.children.length) { const o = Y.num3.children.pop(); o.geometry?.dispose?.(); o.material.map?.dispose(); o.material.dispose() }
  for (const p of G?.parts || []) {
    const c = coul(p.r), on = !SELS || SELS === p.r;
    // parties de la maison : chaque toit à sa couleur, comme sur le plan
    if (parties) for (const pn of p.G.pans) { const t = THREE.ShapeUtils.triangulateShape(pn.P.map(q => new THREE.Vector2(q[0], q[1])), []).flat(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.flatMap(i => [pn.P[i][0], pn.P[i][2] + .05, pn.P[i][1]]), 3)); g.computeVertexNormals(); Y.num3.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .72, side: THREE.DoubleSide }))) }
    if (on) Y.num3.add(pastille(num(p.r), sommet(p, G)));
  }
  if (cle !== k || !Y.vu) { cle = k; Y.vu = 1 } viser();
}
/** Point du toit où poser son numéro : le plus haut de ses points que rien ne cache, près de son milieu. */
function sommet(p, G) {
  let b = null; for (const pn of p.G.pans) for (const f of [.5, .3, .7]) for (const h of [.5, .8]) { const x = pn.P.reduce((a, q) => a + q[0], 0) / pn.P.length, y = pn.P.reduce((a, q) => a + q[1], 0) / pn.P.length, u = x + (p.G.bm - x) * (p.G.along ? 0 : h) + (f - .5) * pn.U[0], v = y + (p.G.bm - y) * (p.G.along ? h : 0) + (f - .5) * pn.U[1]; if (panAt(G, u, v) !== pn) continue; const z = zOn(pn, u, v); if (!b || z > b[2] + .01) b = [u, v, z] }
  return b || [(p.s.x0 + p.s.x1) / 2, (p.s.y0 + p.s.y1) / 2, p.G.ridge];
}
function pastille(n, [x, y, z]) {
  const k = document.createElement('canvas'); k.width = k.height = 96; const g = k.getContext('2d'); g.beginPath(); g.arc(48, 48, 42, 0, 7); g.fillStyle = '#ff5b1f'; g.fill(); g.lineWidth = 7; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = '#16171b'; g.font = "800 54px 'Archivo Variable',system-ui,sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 48, 52);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(k), depthTest: false, sizeAttenuation: false })); s.userData.n = 1; s.renderOrder = 9; s.position.set(x, z + .5, y); return s;
}
/** Cadre la maison entière, de face ou de dos ; un angle choisi à la main est gardé. */
function viser() {
  if (!X?.G) return; const { c, ctl, G } = X, H = B.clientHeight || 1, W = B.clientWidth || 1, b = G.box, m = new THREE.Vector3((b.x0 + b.x1) / 2, G.top / 2, (b.y0 + b.y1) / 2), d = oeil || new THREE.Vector3(cam === 'av' ? .55 : -.55, .62, cam === 'av' ? 1 : -1).normalize();
  c.aspect = W / H; c.position.copy(m).addScaledVector(d, 100); c.lookAt(m); c.updateMatrixWorld(); const t = Math.tan(FOV * Math.PI / 360), M = c.matrixWorldInverse; let D = 4;
  for (const x of [b.x0, b.x1]) for (const y of [0, G.top]) for (const z of [b.y0, b.y1]) { const v = new THREE.Vector3(x, y, z).applyMatrix4(M), a = -v.z - 100; D = Math.max(D, Math.abs(v.x) / t / c.aspect - a, Math.abs(v.y) / t - a) }
  c.position.copy(m).addScaledVector(d, D * (vue === '3d' && !petit.matches ? 1.35 : 1.1) + .5); ctl.target.copy(m); c.updateProjectionMatrix(); for (const s of X.num3.children) if (s.userData.n) s.scale.setScalar(26 / H * 2 * t);
  const o = oeil; ctl.update(); oeil = o; dessiner();
}
function taille() { if (!X || !visible()) return; const e = B.querySelector('.t3v'); X.r.setSize(e.clientWidth || 1, e.clientHeight || 1); viser() }

// ------------------------------------------------------------------ échantillons de couverture
const ECH = {}, FILE = [];
/** Image d'une couverture (un coin de toit en relief), ou null ; `pret` est appelé quand elle est calculée. */
export function echantillon(k, c = matCol(k), pret = null) {
  const id = k + c; if (ECH[id]) { pret?.(ECH[id]); return ECH[id] } if (!pret) return null;
  FILE.push([id, k, c, pret]); if (FILE.length === 1) load3().then(() => requestAnimationFrame(suite), () => { FILE.length = 0 }); return null;
}
/** Une à la fois, pour ne pas figer la liste qui s'ouvre. */
function suite() {
  const x = FILE[0]; if (!x) return; const [id, k, c, pret] = x;
  // sans carte graphique, la pastille garde sa couleur unie
  try { ECH[id] ||= MQ.echantillonReel(k, c); pret(ECH[id]) } catch (e) { console.warn('Échantillon impossible', e); FILE.length = 0; return }
  FILE.shift(); if (FILE.length) setTimeout(suite); else setTimeout(() => { if (!FILE.length) MQ.fermerAtelier() }, 3000);
}
