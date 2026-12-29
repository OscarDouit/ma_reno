// @ts-nocheck
/* Couvertures en vrai relief : chaque tuile, ardoise ou feuille de zinc est un volume, à sa taille et à sa pose réelles.
   Une seule description par matériau sert à trois choses : le relief complet, le relief « cuit » (léger, pour les petits appareils), les échantillons. */
import * as THREE from 'three';
import { G3 } from './scene3d';
import { duRendu } from './rendu-3d';
import { hash, vnoise, rng, shade } from './tex';

/** Au doigt (téléphone, tablette) : des tuiles un peu plus simples. */
const doigt = matchMedia('(pointer:coarse)').matches;
const N1 = vnoise(9, 7, rng(71)), N2 = vnoise(23, 19, rng(73));
/** w : largeur utile ; p : pureau (hauteur visible) ; dec : décalage d'un rang sur l'autre ; vt, vs, vl : variation de teinte, saturation, clarté ; pat : patine. */
export const TUILE = {
  ardoise: { w: .222, p: .11, dec: .5, vt: .012, vs: .04, vl: .045, pat: .035, rough: .66, croc: 1 },
  ardfc: { w: .32, p: .14, dec: .5, vt: .002, vs: .01, vl: .018, pat: .02, rough: .8 },
  tuilep: { w: .17, p: .095, dec: .5, vt: .022, vs: .07, vl: .065, pat: .05, rough: .93 },
  tuilepg: { w: .265, p: .145, dec: .5, vt: .016, vs: .08, vl: .08, pat: .05, rough: .93 },
  tecaille: { w: .17, p: .1, dec: .5, vt: .018, vs: .07, vl: .06, pat: .05, rough: .92 },
  tvern: { w: .17, p: .095, dec: .5, vt: .008, vs: .05, vl: .05, pat: .02, rough: .3, motif: losanges, per: [8, 16] },
  tcanp: { w: .25, p: .35, dec: 0, vt: .014, vs: .07, vl: .07, pat: .05, rough: .93 },
  tige: { w: .205, p: .3, dec: 0, vt: .018, vs: .1, vl: .12, pat: .09, rough: .96, main: 3 },
  tromane: { w: .209, p: .355, dec: 0, vt: .012, vs: .06, vl: .07, pat: .05, rough: .9 },
  tmec: { w: .24, p: .36, dec: 0, vt: .012, vs: .07, vl: .06, pat: .045, rough: .9 },
  tcote: { w: .21, p: .336, dec: .5, vt: .008, vs: .05, vl: .04, pat: .035, rough: .9 },
  tlos: { w: .216, p: .357, dec: .5, vt: .007, vs: .04, vl: .035, pat: .035, rough: .9 },
  tmars: { w: .223, p: .35, dec: .5, vt: .007, vs: .04, vl: .035, pat: .035, rough: .9 },
  tpetit: { w: .2, p: .235, dec: .5, vt: .012, vs: .06, vl: .05, pat: .04, rough: .9 },
  tgrand: { w: .3, p: .34, dec: 0, vt: .008, vs: .05, vl: .045, pat: .035, rough: .88 },
  tflam: { w: .205, p: .33, dec: 0, vt: .012, vs: .06, vl: .07, pat: .05, rough: .88 },
  tuileb: { w: .3, p: .335, dec: 0, vt: .003, vs: .02, vl: .02, pat: .03, rough: .85 },
  lauze: { w: .34, p: .17, dec: .5, vt: .012, vs: .04, vl: .09, pat: .07, rough: .97, irr: .3 }, bardeau: { w: .125, p: .13, dec: .5, vt: .012, vs: .06, vl: .1, pat: .06, rough: .95, irr: .3 }, shingle: { w: .333, p: .143, dec: .5, vt: .003, vs: .02, vl: .035, pat: .05, rough: 1 },
  zinc: { w: .43, p: 0, rough: .72, metal: .12 }, cuivre: { w: .43, p: 0, rough: .5, metal: .25 }, bac: { w: .25, p: 0, rough: .6, metal: .2 }, onde: { w: .177, p: 0, rough: .95, metal: .01 },
};
/** Toit de Bourgogne : losanges de tuiles vernissées (jaune, vert, noir) sur fond rouge brun, repris tous les 8 × 16 rangs. */
function losanges(i, r) { const X = (((i + (r & 1) * .5) % 8) + 8) % 8, Y = ((r % 16) + 16) % 16, d = Math.abs(X - 4) / 4 + Math.abs(Y - 8) / 8; return d < .3 ? '#2f5b3c' : d < .62 ? '#d6a234' : d < .9 ? '#7d3524' : d < 1.13 ? '#26221f' : '#7d3524' }
TUILE.tuile = TUILE.tcote;
// valeurs déjà enregistrées dans les maisons : elles gardent la forme que leur nom décrit
TUILE.tmeca = TUILE.tcote; TUILE.tcanal = TUILE.tige;
const ANC = { tmeca: 'tcote', tuile: 'tcote', tcanal: 'tige' };

/** Assemble des faces : positions, normales lissées par morceau, couleurs (ombres de contact). */
function geom(parts) {
  const P = [], N = [], C = [], U = [], I = [];
  for (const q of parts) {
    const g = new THREE.BufferGeometry(), b = P.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); g.setIndex(q.i); g.computeVertexNormals();
    P.push(...q.p); N.push(...g.getAttribute('normal').array); C.push(...q.c); U.push(...q.u); I.push(...q.i.map(x => x + b)); g.dispose();
  }
  const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', U, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); g.setIndex(I); return g;
}
/** Nappe z = f(x, y) sur [x0, x1] × [y0, y1], avec son chant avant (l'épaisseur que l'on voit) et ses chants de côté. ao : ombre peinte. */
function nappe(x0, x1, y0, y1, nx, ny, f, t, ao = () => 1, cote = true, xf = (x, y) => x, yf = (x, y) => y) {
  const XS = Array.isArray(nx) ? nx : null, YS = Array.isArray(ny) ? ny : null; if (XS) nx = XS.length - 1; if (YS) ny = YS.length - 1;
  const xa = i => XS ? XS[i] : x0 + (x1 - x0) * i / nx, ya = j => YS ? YS[j] : y0 + (y1 - y0) * j / ny;
  const parts = [], top = { p: [], c: [], u: [], i: [] };
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = xa(i), y = ya(j), a = ao(x, y); top.p.push(xf(x, y), yf(x, y), f(x, y)); top.c.push(a, a, a); top.u.push(i / nx, y * 3) }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; top.i.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1) }
  parts.push(top);
  const fr = { p: [], c: [], u: [], i: [] };
  for (let i = 0; i <= nx; i++) { const x = xa(i), z = f(x, y0), Y = yf(x, y0); fr.p.push(xf(x, y0), Y, z, xf(x, y0), Y + .002, z - t); fr.c.push(.8, .8, .8, .42, .42, .42); fr.u.push(i / nx, 0, i / nx, .04) }
  for (let i = 0; i < nx; i++) { const a = i * 2; fr.i.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) }
  parts.push(fr);
  if (cote) for (const s of [0, 1]) { const q = { p: [], c: [], u: [], i: [] }, x = s ? xa(nx) : xa(0); for (const y of [y0, y1]) q.p.push(xf(x, y), yf(x, y), f(x, y), xf(x, y), yf(x, y), f(x, y) - t), q.c.push(.6, .6, .6, .35, .35, .35), q.u.push(0, y, .05, y); q.i = s ? [0, 1, 2, 2, 1, 3] : [0, 2, 1, 2, 3, 1]; parts.push(q) }
  return parts;
}
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) };
/** Géométries d'un matériau : [{ g, dx }], origine en bas au milieu de la tuile, y vers le faîtage, z hors du toit. fin : version de près. */
const GEOS = {};
function pieces(k, fin) { k = ANC[k] || k;
  const id = k + fin; if (GEOS[id]) return GEOS[id]; const T = TUILE[k], w = T.w, p = T.p, R = [];
  // chaque rang repose sur celui du dessous : le bas est soulevé de l'épaisseur
  const pose = (h, y) => h * (1 - y / p), haut = y => 1 - .42 * sm(p * .78, p * 1.02, y);
  if (/^ard/.test(k)) { const t = k === 'ardoise' ? .0065 : .005, g = .0025; R.push(geom(nappe(-w / 2 + g, w / 2 - g, 0, p * 1.12, 1, fin ? 4 : 1, (x, y) => pose(t * 1.5, y) + .002, t, (x, y) => haut(y)))) }
  else if (/^(tuilep|tvern|tecaille)/.test(k)) { const t = .013, g = .0018, bas = k === 'tecaille' ? (x, y) => y + Math.max(0, 1 - y / p) * .058 * (1 - Math.sqrt(Math.max(0, 1 - (2 * x / w) ** 2))) : undefined; R.push(geom(nappe(-w / 2 + g, w / 2 - g, 0, p * 1.1, k === 'tecaille' ? fin ? 12 : 6 : fin ? 6 : 2, fin ? 4 : 1, (x, y) => pose(t * 1.15, y) + .004 * (1 - (2 * x / w) ** 2) + .002, t, (x, y) => haut(y) * (1 - .16 * sm(.8, 1, Math.abs(2 * x / w))), true, undefined, bas))) }
  else if (k === 'lauze') { const t = .024, B = [0, .012, .004, .015, .006, .001, .01, .003], n = 7; R.push(geom(nappe(-w / 2 - .01, w / 2 + .01, 0, p * 1.25, n, fin ? 5 : 1, (x, y) => pose(t * 1.4, y) + .004 + .006 * N2(x * 2 + .3, y * 2), t, (x, y) => haut(y), true, undefined, (x, y) => y + Math.max(0, 1 - y / p) * B[Math.round((x + w / 2) / w * n) & 7]))) }
  else if (k === 'bardeau') { const t = .011; R.push(geom(nappe(-w / 2 + .002, w / 2 - .002, 0, p * 1.12, fin ? 5 : 1, 1, (x, y) => pose(t * 1.4, y) + .002 + .0012 * Math.cos(x * 260), t, (x, y) => haut(y) * (.92 + .08 * Math.cos(x * 260))))) }
  else if (k === 'shingle') { const g = .004; R.push(geom(nappe(-w / 2 + g, w / 2 - g, 0, p * 1.12, 1, fin ? 3 : 1, (x, y) => pose(.007, y) + .002, .005, (x, y) => haut(y)))) }
  else if (k === 'tcanp' || k === 'tige') { const v = k === 'tige', n = fin ? 12 : 6, L = p * 1.12, e = .013;
    // couvrant : demi-tronc de cône, grand bout en bas ; courant : le même, retourné. La tige de botte, moulée à la main, se resserre plus.
    const rad = v ? y => .094 - .034 * Math.min(1, y / .4) : y => .105 - .03 * Math.min(1, y / .5), rc = v ? y => .06 + .026 * Math.min(1, y / .4) : y => .078 + .02 * Math.min(1, y / .5), demi = (s, r0, lift) => nappe(-1, 1, 0, L, n, fin ? 3 : 1, (x, y) => lift(y) + s * r0(y) * (v ? .8 : .74) * Math.cos(x * Math.PI / 2 * .98), e, (x, y) => haut(y) * (s > 0 ? 1 - .35 * sm(.55, 1, Math.abs(x)) : .62 + .3 * Math.abs(x)), false, (x, y) => r0(y) * Math.sin(x * Math.PI / 2 * .98));
    R.push(geom(demi(1, rad, y => (v ? .036 : .016) + pose(v ? .028 : .024, y))));
    const c = geom(v ? demi(-1, rc, y => .07 + pose(.016, y)) : nappe(0, 0, 0, L, [-.108, -.098, -.088, .088, .098, .108], 1, (x, y) => .004 + .016 * sm(.086, .1, Math.abs(x)) + pose(.018, y), .014, (x, y) => haut(y) * (1 - .28 * sm(.04, .09, Math.abs(x))))); c.userData = { dx: w / 2 }; R.push(c) }
  else if (k === 'tmec') { // d'une seule pièce : un plat, puis un bombé en demi-cône (comme une canal) qui recouvre le bord de la tuile voisine
    const cx = w / 2 - .046, rr = y => .068 - .013 * Math.min(1, y / p), roul = Array.from({ length: fin ? 13 : 8 }, (_, i, a) => 9 + 2 * i / (fin ? 12 : 7)), xm = (x, y) => x > 5 ? cx + rr(y) * Math.sin((x - 10) * Math.PI / 2) : x;
    R.push(geom(nappe(0, 0, 0, p * 1.1, [-w / 2 + .012, -w / 2 + .024, .004, ...roul], fin ? 2 : 1, (x, y) => (x > 5 ? .006 + rr(y) * .92 * Math.cos((x - 10) * Math.PI / 2) : .006) + pose(.022, y), .014, (x, y) => haut(y) * (x > 5 ? 1 - .32 * sm(.6, 1, Math.abs(x - 10)) : .8 + .2 * sm(.02, .06, .06 - Math.max(0, Math.abs(x + .046) - .02))), fin, xm))) }
  else if (/^t(cote|los|mars|petit)$/.test(k)) { // mécaniques à emboîtement : la côte de droite recouvre la tuile voisine ; joints croisés, les côtes s'alignent d'un rang à l'autre
    const h = w / 2, b = k === 'tpetit' ? .016 : k === 'tmars' ? .015 : .021, hc = { tcote: .025, tlos: .021, tmars: .017, tpetit: .019 }[k], t = .014, côte = (x, c, l, a) => { const u = Math.abs(x - c) / l; return u < 1 ? a * Math.sqrt(1 - u * u) : 0 }, X0 = -h + b * .9, X1 = h + b, rl = [-1, -.8, -.45, 0, .45, .8, 1], xs = [X0];
    const bord = rl.map(q => h + q * b); let f, ys = 1, xm, demiL;
    if (k === 'tcote' || k === 'tpetit') { xs.push(...rl.map(q => q * b)); f = x => .007 + côte(x, 0, b, hc) + côte(x, h, b, hc * 1.05) }
    else if (k === 'tlos') { // le losange suit la maille : ses arêtes restent nettes. x central = part de la demi-largeur du losange à cette hauteur
      const lx = .064, y0 = p * .5, ly = .122, Q = [-1.3, -1.12, -1, -.88, -.7, -.35, 0, .35, .7, .88, 1, 1.12, 1.3]; xs.push(...(fin ? Q : Q.filter((_, i) => i % 2 === 0)).map(q => q * .05)); demiL = y => Math.max(.013, lx * (1 - Math.abs(y - y0) / ly)); xm = (x, y) => Math.abs(x) < .066 ? x / .05 * demiL(y) : x;
      ys = [0, .02, y0 - ly * .8, y0 - ly * .5, y0 - ly * .25, y0, y0 + ly * .25, y0 + ly * .5, y0 + ly * .8, p * .97, p * 1.08];
      f = (x, y) => { const q = Math.abs(x) / .05, L = demiL(y), pl = sm(.013, .03, L); if (Math.abs(x) >= .066) return .007 + côte(x, h, b, hc); const ar = .016 * Math.max(0, 1 - ((q - 1) / .3) ** 2), dedans = q < 1 ? .007 : 0, axe = .015 * Math.sqrt(Math.max(0, 1 - (q / 1.3) ** 2)); return .007 + (1 - pl) * axe + pl * Math.max(ar, dedans) } }
    else { const dans = (x, y) => { const u = Math.abs(Math.abs(x) - .049) / .037, v = Math.abs(y - p * .5) / (p * .5 - .035); return Math.max(u, v) }; for (const q of [-.09, -.083, -.049, -.015, -.008, .008, .015, .049, .083, .09]) xs.push(q); ys = [0, .022, .034, p / 2, p - .034, p - .022, p * 1.08]; f = (x, y) => .007 + .012 * sm(.93, 1.12, dans(x, y)) + côte(x, h, b, hc) }
    xs.push(...bord); R.push(geom(nappe(X0, X1, 0, p * 1.08, xs, ys, (x, y) => f(x, y) + pose(.02, y), t, (x, y) => haut(y) * (.7 + .3 * sm(.004, .02, f(x, y))), fin, xm))) }
  else { const n = fin ? 14 : 8, t = .014, L = p * 1.08, lift = .02; let f;
    if (k === 'tromane') f = x => { const u = x / w + .5; return u > .5 ? .008 + .05 * Math.sin(Math.PI * (u - .5) / .5) ** .8 : .008 + .004 * Math.cos(u * 4 * Math.PI) };
    else if (k === 'tgrand') f = x => { const u = x / w + .5; return .008 + .03 * Math.exp(-(((u - .78) / .13) ** 2)) + .006 * Math.exp(-(((u - .3) / .16) ** 2)) };
    else if (k === 'tflam') f = x => .024 + .022 * Math.sin(2 * Math.PI * (x / w) + .9) + .006 * Math.sin(4 * Math.PI * x / w);
    else f = x => { const u = ((x / w + .5) * 2) % 1; return .008 + .032 * sm(.45, .62, u) * (1 - sm(.86, 1, u)) };
    R.push(geom(nappe(-w / 2, w / 2, 0, L, n, 1, (x, y) => f(x, y) + pose(lift, y), t, (x, y) => haut(y) * (.72 + .28 * sm(.004, .03, f(x, y))), fin))) }
  return GEOS[id] = R;
}
/** Grain de la terre cuite ou de l'ardoise, commun à toutes les tuiles. */
let GRAIN = null;
const grain = () => { if (GRAIN) return GRAIN; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), I = x.createImageData(128, 128), a = vnoise(12, 12, rng(81)), b = vnoise(50, 50, rng(83)); for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const v = 255 * (.84 + .1 * a(i / 128, j / 128) + .06 * b(i / 128, j / 128)), o = (j * 128 + i) * 4; I.data[o] = I.data[o + 1] = I.data[o + 2] = v; I.data[o + 3] = 255 } x.putImageData(I, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return GRAIN = t };
/** Ciel et sol qui se reflètent dans les vitres et les métaux. */
export const reflet = () => duRendu('ciel', () => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); for (const [p, k] of [[0, '#5f9fd0'], [.35, '#a9cfe8'], [.49, '#f3f6f7'], [.5, '#8c9a80'], [.62, '#5f6f4e'], [1, '#4b5640']]) g.addColorStop(p, k); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
  const R = rng(91); x.fillStyle = '#ffffff'; for (let i = 0; i < 26; i++) { const cx = R() * 512, cy = 40 + R() * 62; x.globalAlpha = .1; for (let j = 0; j < 14; j++) { x.beginPath(); x.ellipse(cx + (R() - .5) * 90, cy + (R() - .5) * 14, 14 + R() * 22, 5 + R() * 7, 0, 0, 7); x.fill() } } x.globalAlpha = 1;
  // silhouette d'arbres à l'horizon
  x.fillStyle = '#5a6b4c'; for (let i = 0; i < 512; i += 5) { const h = 3 + 9 * hash(i, 4); x.beginPath(); x.ellipse(i, 128, 6, h, 0, 0, 7); x.fill() }
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(G3.r); const e = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose(); return e;
});
const matiere = (k, col, o = {}) => { const T = TUILE[k], id = k + col + JSON.stringify(o); return duRendu('m' + id, () => new THREE.MeshStandardMaterial({ color: col, vertexColors: true, map: T.metal ? null : grain(), roughness: T.rough, metalness: T.metal || 0, side: THREE.DoubleSide, ...o, ...(T.metal || k === 'ardoise' ? { envMap: reflet(), envMapIntensity: T.metal ? .16 : .1 } : {}) })) };
/** Teinte d'une tuile : cuisson propre + patine par plaques. */
const teinte = (T, base, i, r, u, v) => shade(base, (hash(i + 9, r + 3) - .5) * 2 * T.vt, (hash(i + 4, r + 8) - .5) * 2 * T.vs, (hash(i, r) - .5) * 2 * T.vl + (hash(i + 71, r + 5) < .06 ? -T.vl * .9 : 0) + (N1(u, v) - .5) * T.pat * 1.6 + (N2(u, v) - .5) * T.pat);
const instances = (g, m, L) => { const im = new THREE.InstancedMesh(g, m, L.length); L.forEach((x, i) => { im.setMatrixAt(i, x.m); if (x.c) im.setColorAt(i, x.c) }); im.computeBoundingSphere(); im.receiveShadow = im.castShadow = true; im.raycast = () => {}; return im };
/** Copie d'une matière, propre à un pan ; elle part avec lui. */
const jetable = (m, o = {}) => { const c = m.clone(); Object.assign(c, o); c.userData.jet = 1; return c };
let UN = null;
const unite = () => UN ||= new THREE.BoxGeometry(1, 1, 1);

/** Repère du pan : X le long de l'égout, Y vers le faîtage, Z hors du toit ; et son contour dans ce repère. */
export function repere(f) {
  const sl = f.t || 0, L = Math.hypot(1, sl), Y = new THREE.Vector3(f.D[0], sl, f.D[1]).divideScalar(L), Z = new THREE.Vector3(-f.D[0] * sl, 1, -f.D[1] * sl).divideScalar(L), X = Y.clone().cross(Z), O = new THREE.Vector3(f.e0[0], f.e0[2], f.e0[1]);
  const Q = f.P.map(p => { const v = new THREE.Vector3(p[0], p[2], p[1]).sub(O); return [v.dot(X), v.dot(Y)] }); return { X, Y, Z, O, Q, M: new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(O) };
}
/** Les plans de coupe d'un morceau de pan : les tuiles s'arrêtent net aux rives et au faîtage, et dépassent un peu à l'égout. dehors(p, q) : ce côté est-il au bord du pan ? */
function coupes(R, Q, deb, dehors) {
  const { X, Y, O } = R, sg = Math.sign(aire(Q)), P = [];
  Q.forEach((p, i) => { const q = Q[(i + 1) % Q.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < .02) return; const n = [-(q[1] - p[1]) / l * sg, (q[0] - p[0]) / l * sg], bord = dehors(p, q), bas = bord && Math.abs(n[0]) < .02 && n[1] > 0, d = bas ? deb : bord ? .004 : 0, N = X.clone().multiplyScalar(n[0]).addScaledVector(Y, n[1]), pt = O.clone().addScaledVector(X, p[0] - n[0] * d).addScaledVector(Y, p[1] - n[1] * d); P.push(new THREE.Plane().setFromNormalAndCoplanarPoint(N, pt)) }); return P;
}
const aire = Q => Q.reduce((s, p, i) => { const q = Q[(i + 1) % Q.length]; return s + p[0] * q[1] - q[0] * p[1] }, 0);
const convexe = Q => { let s = 0; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], c = Q[(i + 2) % Q.length], z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); if (Math.abs(z) < 1e-6) continue; if (s && Math.sign(z) !== s) return false; s = Math.sign(z) } return true };
/** Un pan en L ou à décrochés, en morceaux convexes : chacun a ses plans de coupe, et les tuiles à cheval se rejoignent. */
export function morceaux(Q) {
  if (convexe(Q)) return [Q]; const V = Q.map(p => new THREE.Vector2(p[0], p[1])); let L = THREE.ShapeUtils.triangulateShape(V, []).map(t => aire(t.map(i => Q[i])) < 0 ? t.slice().reverse() : t.slice());
  for (let fait = true; fait;) { fait = false; boucle: for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) for (let i = 0; i < L[a].length; i++) { const A = L[a], B = L[b], p = A[i], q = A[(i + 1) % A.length], j = B.findIndex((x, k) => x === q && B[(k + 1) % B.length] === p); if (j < 0) continue;
    const U = [...A.slice(i + 1), ...A.slice(0, i + 1)], W = [...B.slice(j + 1), ...B.slice(0, j + 1)], M = [...U, ...W.slice(1, -1)]; if (!convexe(M.map(k => Q[k]))) continue; L[a] = M; L.splice(b, 1); fait = true; break boucle } }
  return L.map(t => t.map(i => Q[i])).filter(t => Math.abs(aire(t)) > .002);
}

/** Poses sur un rectangle : une matrice et une teinte par tuile. garder(x, y) : cette tuile est-elle à poser ? per : motif répété (relief cuit). */
function poses(k, col, x0, x1, y0, y1, garder, per) {
  const T = TUILE[k], base = new THREE.Color(col), G = pieces(k, !per && !doigt), out = G.map(g => ({ g, L: [] })), i0 = Math.floor(x0 / T.w) - 1, i1 = Math.ceil(x1 / T.w) + 1, r0 = Math.floor(y0 / T.p) - (per ? 1 : 0), r1 = Math.ceil(y1 / T.p), pt = new THREE.Vector3(), qt = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1), eu = new THREE.Euler();
  const md = (a, n) => per ? ((a % n) + n) % n : a, vieux = T.main || (T.vl > .06 ? 1 : .35), Mo = {}, fond = (a, b) => { if (!T.motif) return base; const q = T.motif(a, b); return Mo[q] ||= new THREE.Color(q) };
  for (let r = r0; r < r1; r++) for (let i = i0; i <= i1; i++) { const x = (i + .5 + (r & 1 ? T.dec : 0)) * T.w, y = r * T.p; if (!garder(x, y + T.p / 2)) continue;
    const a = md(i, per?.[0]), b = md(r, per?.[1]), c = teinte(T, fond(i, r), a, b, per ? 0 : x / 9, per ? 0 : y / 7), j = hash(a + 17, b + 29) - .5, j2 = hash(a + 41, b + 13) - .5;
    out.forEach((o, n) => { eu.set(j * .012 * vieux, 0, j2 * .012 * vieux); qt.setFromEuler(eu); pt.set(x + (o.g.userData.dx || 0), y + j2 * .004 * vieux, Math.abs(j) * .003 * vieux); if (T.irr) s1.set(1 + T.irr * (j + .12), 1 + T.irr * .4 * j2, 1 + j); o.L.push({ m: new THREE.Matrix4().compose(pt, qt, s1), c: n ? teinte(T, base, a + 53, b + 7, per ? 0 : x / 9, per ? 0 : y / 7) : c }) }) }
  return out;
}

/** Relief cuit : un motif de quelques tuiles est pris en photo de dessus (teintes et pentes de la surface), puis répété sur un pan plat. */
export const cuit = (k, col) => { k = ANC[k] || k; return duRendu('c' + k + col, () => cuire(k, col)) };
function cuire(k, col) {
  const T = TUILE[k], met = !!T.metal, nc = met ? 2 : T.per ? T.per[0] : Math.max(4, Math.round(1.7 / T.w)), nr = met ? 1 : T.per ? T.per[1] : 2 * Math.max(2, Math.round(.75 / T.p)), W = nc * T.w, H = met ? 1 : nr * T.p, sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, W, H, 0, .01, 5); cam.position.z = 2;
  const G = met ? feuilles(k, -T.w, W + T.w, -.1, H + .1) : poses(k, col, 0, W, 0, H, () => true, [nc, nr]).map(o => ({ g: o.g, L: o.L }));
  const px = Math.min(1024, 2 ** Math.round(Math.log2(W * 520))), py = Math.min(1024, 2 ** Math.round(Math.log2(H * 520))), rt = () => { const t = new THREE.WebGLRenderTarget(px, py, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 }); t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping; t.texture.anisotropy = 8; return t }, A = rt(), B = rt(), r = G3.r, was = r.getRenderTarget(), sh = r.shadowMap.enabled;
  const mc = new THREE.MeshBasicMaterial({ vertexColors: true, map: met ? null : grain(), side: THREE.DoubleSide, color: met ? col : '#ffffff' }), mn = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
  for (const o of G) sc.add(o.L ? instances(o.g, mc, o.L) : new THREE.Mesh(o, mc));
  const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(); r.setClearColor(new THREE.Color(col).multiplyScalar(.35), 1); r.setRenderTarget(A); r.clear(); r.render(sc, cam); sc.overrideMaterial = mn; r.setClearColor(new THREE.Color(.5, .5, 1), 1); r.setRenderTarget(B); r.clear(); r.render(sc, cam); r.setRenderTarget(was); r.setClearColor(cc, ca);
  sc.traverse(o => o.isInstancedMesh && o.dispose());
  const m = new THREE.MeshStandardMaterial({ map: A.texture, normalMap: B.texture, roughness: T.rough, metalness: T.metal || 0, side: THREE.DoubleSide, ...(met ? { envMap: reflet(), envMapIntensity: .28 } : {}) }); m.normalScale.set(1.7, 1.7); if (!met) m.color.setScalar(1.22); return { m, W, H };
}
/** Zinc à joint debout, bac acier : la feuille d'un seul tenant, avec ses joints ou ses nervures en volume. */
function feuilles(k, x0, x1, y0, y1) {
  const w = TUILE[k].w, pts = []; const i0 = Math.floor(x0 / w), i1 = Math.ceil(x1 / w);
  for (let i = i0; i <= i1; i++) { const x = i * w; if (k === 'onde') { for (let j = 0; j < 8; j++) pts.push([x + w * j / 8, .0275 + .0245 * Math.cos(j * Math.PI / 4)]) } else if (k !== 'bac') pts.push([x - .006, .004], [x - .005, .029], [x + .005, .029], [x + .006, .004], [x + .04, .003], [x + w / 2, .0025], [x + w - .04, .003]); else pts.push([x - .032, .003], [x - .016, .041], [x + .016, .041], [x + .032, .003], [x + .115, .003], [x + .118, .007], [x + .132, .007], [x + .135, .003]) }
  const q = { p: [], c: [], u: [], i: [] }, fr = { p: [], c: [], u: [], i: [] };
  for (let i = 0; i < pts.length - 1; i++) { const [a, z] = pts[i], [b, y] = pts[i + 1], n = q.p.length / 3, tr = k === 'onde' ? .55 + .5 * ((z + y) / 2 / .052) : k !== 'bac' ? .97 + .06 * hash(Math.floor((a + b) / 2 / w), 2) : 1; q.p.push(a, y0, z, b, y0, y, b, y1, y, a, y1, z); for (let j = 0; j < 4; j++) { const o = tr * (Math.abs(b - a) < .004 ? .5 : k !== 'bac' && k !== 'onde' && b - a < .036 && z < .01 && y < .01 ? .7 : 1); q.c.push(o, o, o); q.u.push(0, 0) } q.i.push(n, n + 1, n + 2, n, n + 2, n + 3) }
  return [geom([q])];
}
/** Matière libre : chaume (épaisseur, brins à l'égout), végétalisé (touffes), membrane (lés soudés). */
function divers(k, col, R, garder) {
  const { Q } = R, xs = Q.map(p => p[0]), ys = Q.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), base = new THREE.Color(col), L = [], q = new THREE.Quaternion(), V = (x, y, z) => new THREE.Vector3(x, y, z), eu = new THREE.Euler(), add = (x, y, z, rx, rz, s, c) => { q.setFromEuler(eu.set(rx, 0, rz)); L.push({ m: new THREE.Matrix4().compose(V(x, y, z), q, s), c }) };
  if (k === 'chaume') { const n = doigt ? .13 : .07; for (let y = y0 - .05, r = 0; y < y1; y += n * 1.6, r++) for (let x = x0; x < x1 + n; x += n * .75) { const h = hash(Math.round(x * 90), r), h2 = hash(r, Math.round(x * 70)), X = x + (h - .5) * n, Y = y + (h2 - .5) * n; if (!garder(X, Math.max(Y, y0 + .01))) continue; add(X, Y + .22, .21 + h * .025, -.05 + .05 * h2, (h - .5) * .16, V(n * .62, .5, .05), shade(base, (h - .5) * .03, (h2 - .5) * .06, (h - .5) * .1)) }
    return [instances(brins(), new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, vertexColors: true }), L)] }
  if (k === 'vegetal') { const n = doigt ? .14 : .085; for (let y = y0 + n / 2, r = 0; y < y1; y += n, r++) for (let x = x0 + n / 2; x < x1; x += n) { const h = hash(Math.round(x * 90), r), h2 = hash(r, Math.round(x * 70)); if (!garder(x, y)) continue; const c = shade(h2 > .975 ? new THREE.Color('#a8606f') : h2 > .87 ? new THREE.Color('#97924f') : base, (h - .5) * .06, 0, (N1(x / 5, y / 5) - .5) * .3 + (h - .5) * .1 - .1); add(x + (h - .5) * n, y + (h2 - .5) * n, .05, 0, h * 6, V(n * (.7 + h * .5), n * (.6 + h2 * .5), .035 + .035 * h), c) }
    return [instances(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), L)] }
  if (k === 'solaire') { // panneaux de 1,05 × 1,70 m posés à la place des tuiles, entourés d'abergements en métal
    const w = 1.06, h = 1.72, nx = Math.floor((x1 - x0 - .5) / w), ny = Math.floor((y1 - y0 - .35) / h), dx = (x1 - x0 - nx * w) / 2, F = [], E = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = x0 + dx + (i + .5) * w, y = y0 + (y1 - y0 - ny * h) / 2 + (j + .5) * h; if (![-1, 1].every(a => [-1, 1].every(b => garder(x + a * w * .48, y + b * h * .48)))) continue; add(x, y, .03, 0, 0, V(w - .02, h - .02, .04), new THREE.Color('#ffffff')) }
    const bm = new THREE.MeshStandardMaterial({ color: '#2a2d31', roughness: .5 }), gl = new THREE.MeshStandardMaterial({ map: cellules(), roughness: .12, metalness: .2, envMap: reflet(), envMapIntensity: .45 }); return L.length ? [instances(unite(), [bm, bm, bm, bm, gl, bm], L)] : [] }
  for (let x = x0 + 1; x < x1; x += 1) add(x, (y0 + y1) / 2, .004, 0, 0, V(.08, y1 - y0, .005), base.clone().multiplyScalar(1.12));
  return L.length ? [instances(unite(), new THREE.MeshStandardMaterial({ roughness: .8 }), L)] : [];
}
let CEL = null;
const cellules = () => { if (CEL) return CEL; const c = document.createElement('canvas'); c.width = 384; c.height = 640; const x = c.getContext('2d'); x.fillStyle = '#3a3f46'; x.fillRect(0, 0, 384, 640); x.fillStyle = '#0c1420'; x.fillRect(8, 8, 368, 624); for (let j = 0; j < 10; j++) for (let i = 0; i < 6; i++) { const g = 25 + 3 * hash(i, j); x.fillStyle = `rgb(${g * .7},${g * 1.15},${g * 2.1})`; x.fillRect(12 + i * 60.4, 12 + j * 61.8, 57, 58); x.fillStyle = 'rgba(150,160,180,.18)'; for (const q of [14, 28, 42]) x.fillRect(12 + i * 60.4 + q, 12 + j * 61.8, 1, 58) } const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return CEL = t };
let BR = null;
/** Une poignée de roseaux : quelques brins serrés, coupés au bout. */
function brins() { if (BR) return BR; const parts = []; for (let i = 0; i < 6; i++) { const x = (i - 2.5) / 6, h = hash(i, 5), z = .3 * h, y = -.5 + .06 * hash(i, 9), p = [x - .1, y, z, x, y, z + .55, x + .1, y, z, x + .08, .5, z - .5, x, .5, z, x - .08, .5, z - .5]; parts.push({ p, c: p.map((_, j) => (j < 9 ? .95 : .55) * (.8 + .3 * h)), u: Array(12).fill(0), i: [0, 1, 4, 0, 4, 5, 1, 2, 3, 1, 3, 4] }); parts.push({ p: [x - .1, y, z, x + .1, y, z, x, y, z + .55, x - .1, y, z - 3, x + .1, y, z - 3], c: [.5, .5, .5, .5, .5, .5, .8, .8, .8, .3, .3, .3, .3, .3, .3], u: Array(10).fill(0), i: [0, 1, 2, 3, 1, 0, 3, 4, 1] }) } return BR = geom(parts) }

/** Pose la couverture d'un pan dans grp. coins : contours des fenêtres de toit, en 3D. */
export function couvrir(grp, f, k, col, coins = []) { k = ANC[k] || k;
  const R = repere(f), T = TUILE[k], G = new THREE.Group(), mg = T ? Math.max(T.w, T.p) + .06 : .3, N = R.Q.length;
  const W = coins.map(c => { const q = c.map(p => { const v = new THREE.Vector3(...p).sub(R.O); return [v.dot(R.X), v.dot(R.Y)] }); return [Math.min(...q.map(p => p[0])) - .07, Math.max(...q.map(p => p[0])) + .07, Math.min(...q.map(p => p[1])) - .12, Math.max(...q.map(p => p[1])) + .1] });
  const dehors = (p, q) => { const i = R.Q.indexOf(p); return R.Q[(i + 1) % N] === q || R.Q[(i + N - 1) % N] === q };
  G.matrixAutoUpdate = false; G.matrix.copy(R.M); G3.r.localClippingEnabled = true;
  for (const Q of morceaux(R.Q)) {
    const xs = Q.map(p => p[0]), ys = Q.map(p => p[1]), b = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], sg = Math.sign(aire(Q)), clip = { clippingPlanes: coupes(R, Q, T && !T.metal ? .045 : k === 'chaume' ? .12 : .02, dehors), clipShadows: true };
    // une tuile est posée si elle touche le morceau (les plans de coupe font le reste) et ne tombe pas dans une fenêtre
    const pres = (x, y, m) => Q.every((p, i) => { const q = Q[(i + 1) % Q.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return l < .001 || ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) / l * sg > -m });
    const libre = (x, y) => !W.some(w => x > w[0] && x < w[1] && y > w[2] && y < w[3]), garder = (x, y) => libre(x, y) && pres(x, y, mg);
    if (!T) for (const o of divers(k, col, { ...R, Q }, k === 'solaire' ? (x, y) => libre(x, y) && pres(x, y, .01) : garder)) { for (const m of [o.material].flat()) { Object.assign(m, clip); m.userData.jet = 1 } G.add(o) }
    else if (T.metal) for (const g of feuilles(k, b[0], b[1], b[2] - .02, b[3])) { const o = new THREE.Mesh(g, jetable(matiere(k, col), clip)); o.castShadow = o.receiveShadow = true; G.add(o) }
    else { const m = jetable(matiere(k, '#ffffff'), clip); for (const o of poses(k, col, b[0], b[1], b[2], b[3], garder)) if (o.L.length) G.add(instances(o.g, m, o.L));
      if (T.croc && !doigt) { const L = [], q = new THREE.Quaternion(), s = new THREE.Vector3(.0035, .02, .012); for (let r = Math.floor(b[2] / T.p); r * T.p < b[3]; r++) for (let i = Math.floor(b[0] / T.w) - 1; i * T.w < b[1]; i++) { const x = (i + .5 + (r & 1 ? T.dec : 0)) * T.w; if (garder(x, r * T.p + .05)) L.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, r * T.p + .004, .011), q, s) }) } if (L.length) G.add(instances(unite(), jetable(new THREE.MeshStandardMaterial({ color: '#c3c8cc', roughness: .3, metalness: .5 }), clip), L)) } }
  }
  grp.add(G);
}
/** Rives : une tuile de rive par rang (terre cuite, béton), une bande de zinc sinon. Les mêmes de près et de loin. */
export function rives(grp, f, k, col) { k = ANC[k] || k; if (k === 'chaume' || k === 'vegetal' || (f.t || 0) <= .05) return;
  const R = repere(f), T = TUILE[k], Q = R.Q, G = new THREE.Group(), sg = Math.sign(aire(Q)); G.matrixAutoUpdate = false; G.matrix.copy(R.M);
  Q.forEach((p, i) => { const q = Q[(i + 1) % Q.length], l = Math.abs(q[1] - p[1]); if (Math.abs(q[0] - p[0]) > .02 || l < .2) return; const x = p[0], s = Math.sign(q[1] - p[1]) * sg, y0 = Math.min(p[1], q[1]), L = [], tc = /^t/.test(k), ep = tc ? .012 : .003, hz = { tmec: .06, tcanp: .075, tige: .07, tgrand: .035, tromane: .055, tflam: .05, tuileb: .045 }[k] || (tc ? .038 : .026), pas = !tc ? l : T.p < .2 ? T.p * 2 : T.p, base = new THREE.Color(tc || T?.metal || /^(lauze|bardeau|shingle)$/.test(k) ? col : '#8c949b');
    for (let r = 0; r * pas < l - .01; r++) { const h = Math.min(pas, l - r * pas), c = tc ? teinte(T, base, r + 11, 5, 0, 0) : base, y = y0 + r * pas + h / 2, m4 = (dx, dz, w, z) => L.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x + s * dx, y - (tc ? .02 : 0), dz), new THREE.Quaternion().setFromEuler(new THREE.Euler(tc ? -.05 : 0, 0, 0)), new THREE.Vector3(w, h + (tc ? .035 : 0), z)), c }); m4(-.045, hz, tc ? .12 : .1, ep); m4(.012, hz - .07, ep, .15) }
    G.add(instances(unite(), jetable(new THREE.MeshStandardMaterial({ roughness: tc ? .92 : .6, metalness: tc ? 0 : .2, map: tc ? grain() : null })), L)) });
  grp.add(G);
}
/** Faîtage : tuiles faîtières rondes à recouvrement (terre cuite, béton), pli de métal (ardoise, zinc, bac), bourrelet (chaume). a, b : ses deux bouts (3D). arete : l'angle de deux pans, en pente. */
let FT = null;
export function faitage(grp, a, b, k, col, pente, arete = false) { k = ANC[k] || k;
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); if (L < .1) return; d.normalize(); const up = new THREE.Vector3(0, 1, 0), X = d, Z = X.clone().cross(up).normalize(), Y = Z.clone().cross(X), G = new THREE.Group(); G.matrixAutoUpdate = false; G.matrix.makeBasis(X, Y, Z).setPosition(A);
  if (/^t/.test(k)) {
    if (!FT) { const n = 12, r = x => x < .06 ? .148 : .13 - .012 * x / .4, parts = nappe(0, .43, 0, 1, 8, n, (x, y) => 0, 0, () => 1, false), g = parts[0]; const xs = [0, .055, .06, .43]; const q = { p: [], c: [], u: [], i: [] }; xs.forEach((x, i) => { for (let j = 0; j <= n; j++) { const an = Math.PI * (j / n * 1.06 - .03), R = r(x); q.p.push(x, R * Math.sin(an) - .015, -R * Math.cos(an)); const o = i === 3 ? .6 : 1; q.c.push(o, o, o); q.u.push(x * 3, j / n) } }); for (let i = 0; i < 3; i++) for (let j = 0; j < n; j++) { const s = i * (n + 1) + j; q.i.push(s, s + n + 1, s + 1, s + 1, s + n + 1, s + n + 2) } FT = geom([q]) }
    const p = .39, n = Math.ceil(L / p), M = matiere(k, '#ffffff').clone(), base = new THREE.Color(col), l = []; M.side = THREE.DoubleSide; for (let i = 0; i < n; i++) l.push({ m: new THREE.Matrix4().makeTranslation(i * L / n, .035, 0).scale(new THREE.Vector3(L / n / p, 1, 1)), c: teinte(TUILE[k], base, i, 77, 0, 0) }); G.add(instances(FT, M, l));
  } else if (k === 'chaume') { const o = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, L, 16, 1).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: new THREE.Color(col).multiplyScalar(.8), roughness: 1, map: grain() })); o.scale.y = .75; o.position.set(L / 2, .12, 0); o.castShadow = true; G.add(o) }
  else { const c = /^(ard|solaire)/.test(k) ? '#8c949b' : new THREE.Color(col).multiplyScalar(k === 'lauze' || k === 'bardeau' ? .85 : 1), m = new THREE.MeshStandardMaterial({ color: c, roughness: /^(lauze|bardeau|shingle|onde)$/.test(k) ? 1 : .6, metalness: /^(lauze|bardeau|shingle|onde)$/.test(k) ? 0 : .2, envMap: reflet(), envMapIntensity: /^(lauze|bardeau|shingle|onde)$/.test(k) ? 0 : .12 }), an = Math.atan(pente * (arete ? .7 : 1)), h = (k === 'bac' ? .05 : k === 'onde' ? .06 : .03) + (arete ? .012 : 0); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(L, .004, .17), m); o.rotation.x = s * an; o.position.set(L / 2, h - Math.sin(an) * .085, s * Math.cos(an) * .085); o.castShadow = true; G.add(o) } const o = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, L, 10).rotateZ(Math.PI / 2), m); o.position.set(L / 2, h + .01, 0); G.add(o) }
  grp.add(G);
}
/** Échantillon : un coin de toit en vrai relief, pour choisir la couverture sur ce que l'on verra. Rendu à part, fermé par fermerAtelier(). */
let AT = null;
export const fermerAtelier = () => { AT?.dispose(); AT?.forceContextLoss(); AT = null };
export function echantillonReel(k, col, w = 216, h = 180) { k = ANC[k] || k;
  const r0 = G3.r; if (!AT) { AT = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); AT.outputColorSpace = THREE.LinearSRGBColorSpace; AT.setPixelRatio(1); AT.setSize(w, h, false); AT.setClearColor('#9cc9ea', 1) }
  THREE.ColorManagement.enabled = false; G3.r = AT;
  try {
    const sc = new THREE.Scene(), S = k === 'solaire' ? 3.4 : k === 'tvern' ? 1.5 : TUILE[k]?.metal ? 1.7 : /^(ard|tuilep|tecaille|bardeau)/.test(k) ? .95 : 1.35, D = S * 1.2, f = { P: [[0, 0, 0], [S * 1.6, 0, 0], [S * 1.6, D, D * .7], [0, D, D * .7]], e0: [0, 0, 0], U: [1, 0], D: [0, 1], t: .7 }; if (/^(membrane|vegetal)$/.test(k)) { f.t = .02; f.P[2][2] = f.P[3][2] = D * .02 }
    sc.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 2)); const l = new THREE.DirectionalLight(0xfff0dc, 2.3); l.position.set(-3, 3.2, 1); sc.add(l);
    const q = f.P.map(p => new THREE.Vector3(p[0], p[2] - .004, p[1])), g = new THREE.BufferGeometry().setFromPoints([q[0], q[2], q[1], q[0], q[3], q[2]]); g.computeVertexNormals(); sc.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: new THREE.Color(col).multiplyScalar(k === 'membrane' ? 1 : .4), side: THREE.DoubleSide }))); couvrir(sc, f, k, col); rives(sc, f, k, col);
    const cam = new THREE.PerspectiveCamera(24, w / h, .1, 50), R = repere(f), c = R.O.clone().addScaledVector(R.X, -S * .8).addScaledVector(R.Y, S * .47); cam.position.copy(c).addScaledVector(R.Z, S * 1.75).addScaledVector(R.Y, -S * 1.15).addScaledVector(R.X, S * .35); cam.up.copy(R.Y); cam.lookAt(c);
    AT.render(sc, cam); sc.traverse(o => o.isInstancedMesh && o.dispose()); return AT.domElement.toDataURL('image/jpeg', .88);
  } finally { G3.r = r0 }
}
