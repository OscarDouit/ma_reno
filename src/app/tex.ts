// @ts-nocheck
/* Textures de matériaux calculées pixel par pixel (façades et couvertures) : couleur + carte de relief (bump).
   Chaque matériau est une fonction (x, y) → [r, g, b, h] en mètres (x vers la droite, y vers le haut : le haut du
   motif est le haut du mur, ou le faîtage pour une toiture), couleurs THREE en linéaire, h entre 0 et 1.
   Les motifs se raccordent sur leurs bords (bruits périodiques), la texture se répète sans couture. */
import * as THREE from 'three';

/** Générateur pseudo-aléatoire reproductible. */
export const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Hasard fixe pour un entier (une brique, une tuile…). */
export const hash = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296 };
/** Bruit lissé périodique sur [0, 1) × [0, 1) : grille de n × m valeurs interpolées. */
export function vnoise(n, m, R) {
  const v = Array.from({ length: n * m }, R);
  return (u, w) => { const x = ((u % 1) + 1) % 1 * n, y = ((w % 1) + 1) % 1 * m, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, i1 = (i + 1) % n, j1 = (j + 1) % m, a = v[j * n + i], b = v[j * n + i1], c = v[j1 * n + i], d = v[j1 * n + i1], sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy };
}
/** Couleur dérivée : teinte, saturation, luminosité décalées. */
export const shade = (c, dh = 0, ds = 0, dl = 0) => { const o = c.clone(), h = {}; o.getHSL(h); o.setHSL((h.h + dh + 1) % 1, Math.max(0, Math.min(1, h.s + ds)), Math.max(.03, Math.min(.95, h.l + dl))); return o };
const to8 = v => Math.max(0, Math.min(255, Math.round(Math.pow(Math.max(0, v), 1 / 2.2) * 255)));
/** Dessine le motif W × H m à ppm pixels par mètre : { c (couleur), bm (relief) }. */
export function paint(W, H, ppm, fn) {
  const cw = Math.max(8, Math.round(W * ppm)), ch = Math.max(8, Math.round(H * ppm)), c = document.createElement('canvas'), bm = document.createElement('canvas');
  c.width = bm.width = cw; c.height = bm.height = ch; const g = c.getContext('2d'), gb = bm.getContext('2d'), I = g.createImageData(cw, ch), B = gb.createImageData(cw, ch);
  for (let py = 0; py < ch; py++) for (let qx = 0; qx < cw; qx++) {
    const [r, gg, b, h] = fn((qx + .5) / cw * W, H - (py + .5) / ch * H), o = (py * cw + qx) * 4;
    I.data[o] = to8(r); I.data[o + 1] = to8(gg); I.data[o + 2] = to8(b); I.data[o + 3] = 255;
    const hb = Math.round(Math.max(0, Math.min(1, h)) * 255); B.data[o] = B.data[o + 1] = B.data[o + 2] = hb; B.data[o + 3] = 255;
  }
  g.putImageData(I, 0, 0); gb.putImageData(B, 0, 0); return { c, bm };
}
/** Matériau répété à partir des deux canvas. */
export function texMat({ c, bm }, bump = 2, o = {}) {
  const tex = (cv, srgb) => { const x = new THREE.CanvasTexture(cv); x.wrapS = x.wrapT = THREE.RepeatWrapping; if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x };
  const m = new THREE.MeshStandardMaterial({ map: tex(c, true), roughness: .92, side: THREE.DoubleSide, ...o });
  if (bm && bump) { m.bumpMap = tex(bm, false); m.bumpScale = bump }
  return m;
}
const mul = (c, f) => [c.r * f, c.g * f, c.b * f];
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) };

// ------------------------------------------------------------------ façades
/** Enduits : grain de sable, nuages de la chaux (plus marqués à la chaux, presque lisse en isolation par l'extérieur). */
export function enduit(col, k, W, H) {
  const R = rng(5), base = new THREE.Color(col), cl = vnoise(6, 6, R), md = vnoise(40, 40, R), fi = vnoise(160, 160, R), A = k === 'chaux' ? .08 : k === 'ite' ? .025 : .05;
  return paint(W, H, 200, (x, y) => { const u = x / W, v = y / H, n = fi(u, v), m = md(u, v), cc = cl(u, v) * .7 + cl(u * 2 + .3, v * 2) * .3, gr = hash(Math.floor(x * 400), Math.floor(y * 400));
    const f = 1 + A * (cc - .5) * 2 + .05 * (m - .5) + .07 * (n - .5) + .05 * (gr - .5); return [...mul(base, f), .5 + .3 * (n - .5) + .25 * (gr - .5)] });
}
/** Brique : 22 × 6,5 cm, joints de 1 cm en retrait, briques de tons variés (quelques-unes plus cuites, plus sombres). */
export function brique(col, W, H) {
  const R = rng(9), base = new THREE.Color(col), mort = new THREE.Color('#cdc4b3'), fi = vnoise(120, 70, R), md = vnoise(30, 18, R), bw = .22, bh = .065, j = .005;
  return paint(W, H, 400, (x, y) => { const r = Math.floor(y / bh), off = r % 2 ? bw / 2 : 0, xx = x + off, i = Math.floor(xx / bw), lx = xx - i * bw, ly = y - r * bh, e = Math.min(lx, bw - lx, ly, bh - ly);
    const u = x / W, v = y / H, n = fi(u, v), nb = Math.round(W / bw), id = ((i % nb) + nb) % nb, rr = ((r % Math.round(H / bh)) + Math.round(H / bh)) % Math.round(H / bh), q = hash(id, rr), q2 = hash(id + 31, rr + 7);
    if (e < j + (n - .5) * .002) { const f = (.86 + .14 * Math.min(1, e / j)) * (.92 + .12 * md(u, v)); return [...mul(mort, f), .15 + .08 * n] }
    const c = q < .15 ? shade(base, -.01, .05, -.12) : shade(base, (q2 - .5) * .03, (q - .5) * .12, (q2 - .5) * .14), ed = sm(0, .006, e - j), f = (.8 + .2 * ed) * (.88 + .18 * n + .06 * md(u * 3, v * 3));
    return [...mul(c, f), .55 + .35 * ed + .1 * (n - .5)] });
}
/** Bardage bois vertical : lames de 15 cm, fil du bois, joint creux entre les lames. */
export function bardage(col, W, H) {
  const R = rng(13), base = new THREE.Color(col), gr = vnoise(90, 5, R), st = vnoise(400, 10, R), kn = vnoise(12, 12, R), bw = .15;
  return paint(W, H, 260, (x, y) => { const i = Math.floor(x / bw), lx = x - i * bw, q = hash(i, 3), u = x / W, v = y / H, g = gr(u + q, v), s = st(u, v + q);
    if (lx < .006) return [...mul(base, .22), 0];
    const ed = sm(.006, .014, lx) * sm(0, .008, bw - lx), c = shade(base, (q - .5) * .02, 0, (q - .5) * .1), f = (.72 + .28 * ed) * (.8 + .28 * g + .12 * (s - .5)) * (kn(u, v) > .86 ? .8 : 1);
    return [...mul(c, f), .45 + .45 * ed + .1 * (g - .5)] });
}
/** Bardage à clin : planches horizontales de 15 cm qui se recouvrent (ombre sous chaque planche). */
export function clin(col, W, H) {
  const R = rng(17), base = new THREE.Color(col), gr = vnoise(5, 90, R), st = vnoise(10, 400, R), bh = .15;
  return paint(W, H, 260, (x, y) => { const r = Math.floor(y / bh), ly = y - r * bh, q = hash(r, 5), u = x / W, v = y / H, g = gr(u, v + q), s = st(u + q, v), t = ly / bh;
    const c = shade(base, 0, 0, (q - .5) * .08), sh = 1 - .45 * sm(.93, 1, t), f = (.86 + .14 * (1 - t)) * sh * (.82 + .26 * g + .1 * (s - .5));
    return [...mul(c, f), .2 + .75 * (1 - t)] });
}

// ------------------------------------------------------------------ couvertures
/** Ardoises et tuiles plates : rangs décalés, l'ombre du rang du dessus sur le haut du rang, bords des tuiles plates arrondis. */
export function ecailles(col, plate, cw, rh, W, H) {
  const R = rng(plate ? 21 : 23), base = new THREE.Color(col), st = vnoise(plate ? 40 : 8, plate ? 40 : 60, R), fi = vnoise(120, 120, R), nr = Math.round(H / rh), nc = Math.round(W / cw);
  return paint(W, H, plate ? 420 : 360, (x, y) => { const r = Math.floor(y / rh), off = r % 2 ? cw / 2 : 0, xx = x + off, i = Math.floor(xx / cw), lx = xx - i * cw, ly = y - r * rh, u = x / W, v = y / H;
    const id = ((i % nc) + nc) % nc, rr = ((r % nr) + nr) % nr, q = hash(id, rr), q2 = hash(id + 9, rr + 3), gap = .004;
    // coins bas arrondis (tuile plate) : on y voit le rang du dessous, dans l'ombre
    const rc = plate ? .025 : .004, cx = lx < rc ? rc - lx : lx > cw - rc ? lx - (cw - rc) : 0, cy = ly < rc ? rc - ly : 0;
    if (lx < gap || lx > cw - gap || Math.hypot(cx, cy) > rc) return [...mul(base, .3), .05];
    const c = shade(base, (q2 - .5) * (plate ? .02 : .015), (q2 - .5) * (plate ? .08 : .05), (q - .5) * (plate ? .11 : .1) + (plate && q2 > .88 ? -.05 : 0));
    const t = ly / rh, shd = 1 - .5 * sm(.8, 1, t), f = (.85 + .15 * (1 - t)) * shd * (.86 + .2 * st(u, v) + .08 * (fi(u, v) - .5));
    return [...mul(c, f), .25 + .7 * (1 - t) + .05 * (fi(u, v) - .5)] });
}
/** Tuiles canal et mécaniques (romanes, à côtes) : ondulation de la tuile, ombres des recouvrements, tons variés. */
export function ondes(col, canal, cw, rh, W, H) {
  const R = rng(canal ? 25 : 27), base = new THREE.Color(col), fi = vnoise(90, 90, R), md = vnoise(16, 16, R), nr = Math.round(H / rh), nc = Math.round(W / cw);
  const prof = t => canal ? .5 + .5 * Math.cos(2 * Math.PI * t) : (t < .55 ? .3 + .08 * Math.sin(Math.PI * t / .55) : .3 + .65 * Math.sin(Math.PI * (t - .55) / .45));
  return paint(W, H, 300, (x, y) => { const i = Math.floor(x / cw), r = Math.floor(y / rh), off = canal ? (r % 2) * .015 : 0, lx = (x - i * cw + off) / cw, ly = (y - r * rh) / rh, u = x / W, v = y / H;
    const id = ((i % nc) + nc) % nc, rr = ((r % nr) + nr) % nr, q = hash(id, rr), q2 = hash(id + 5, rr + 11), t = ((lx % 1) + 1) % 1;
    const h = prof(t), d = (prof(t + .01) - prof(t - .01)) / .02, light = 1 - .22 * d * (canal ? 1 : .8);
    const c = shade(base, (q2 - .5) * (canal ? .02 : .012), (q2 - .5) * (canal ? .08 : .04), (q - .5) * (canal ? .14 : .07));
    const shd = 1 - .5 * sm(.88, 1, ly) * (.5 + .5 * h), f = (.62 + .38 * h) * light * shd * (.9 + .12 * fi(u, v) + .06 * (md(u, v) - .5));
    return [...mul(c, f), .1 + .55 * h + .3 * (1 - ly)] });
}
/** Zinc à joints debout et bac acier : nervures en relief, reflets du métal. */
export function metal(col, zinc, cw, W, H) {
  const R = rng(29), base = new THREE.Color(col), ln = vnoise(4, 30, R), fi = vnoise(100, 100, R);
  return paint(W, H, 240, (x, y) => { const lx = ((x % cw) + cw) % cw, u = x / W, v = y / H; let h, f;
    if (zinc) { const s = lx < .025 ? 1 : 0; h = s ? 1 : .3; f = s ? (lx < .012 ? 1.25 : .7) : .92 + .12 * ln(u, v) + .03 * (fi(u, v) - .5) }
    else { const t = lx / cw; h = t < .16 ? 1 : t < .22 ? 1 - (t - .16) / .06 : t > .94 ? (t - .94) / .06 : .1; f = t < .16 ? 1.12 : t < .22 ? .7 : t > .94 ? 1.05 : .95 + .05 * ln(u, v) }
    return [...mul(base, f), h] });
}
/** Chaume : brins de paille dans le sens de la pente. */
export function chaume(col, W, H) {
  const R = rng(31), base = new THREE.Color(col), a = vnoise(220, 10, R), b = vnoise(60, 4, R), c2 = vnoise(500, 20, R);
  return paint(W, H, 260, (x, y) => { const u = x / W, v = y / H, n = a(u, v) * .6 + b(u, v) * .25 + c2(u, v) * .15, c = shade(base, (b(u * 2, v) - .5) * .03, 0, 0);
    return [...mul(c, .55 + .7 * n), n] });
}
/** Toiture végétalisée : touffes de sedum et de mousses, tons verts à jaunes. */
export function vegetal(col, W, H) {
  const R = rng(33), base = new THREE.Color(col), a = vnoise(14, 14, R), b = vnoise(50, 50, R), c2 = vnoise(160, 160, R);
  return paint(W, H, 220, (x, y) => { const u = x / W, v = y / H, n = a(u, v) * .5 + b(u, v) * .3 + c2(u, v) * .2, c = shade(base, (a(u + .5, v) - .5) * .08, (b(u, v + .3) - .5) * .2, (n - .5) * .25);
    return [...mul(c, .65 + .55 * c2(u, v)), n] });
}
/** Membrane ou toit plat : surface lisse, lés soudés. */
export function membrane(col, W, H) {
  const R = rng(35), base = new THREE.Color(col), a = vnoise(10, 10, R), b = vnoise(120, 120, R);
  return paint(W, H, 160, (x, y) => { const s = ((y % 1) + 1) % 1, seam = s < .02 ? .85 : 1, u = x / W, v = y / H; return [...mul(base, seam * (.94 + .08 * a(u, v) + .04 * (b(u, v) - .5))), s < .02 ? .8 : .4] });
}

// ------------------------------------------------------------------ sols et murs intérieurs
/** Lames de bois (parquet, plancher ancien, stratifié, lambris) : fil du bois, bouts de lames décalés, joints fins.
    vert : lames verticales (lambris) ; sinon dans le sens x. */
export function lames(col, { w = .09, L = 1.2, n = 8, old = false, lam = false, vert = false } = {}) {
  const R = rng(old ? 41 : lam ? 43 : 45), base = new THREE.Color(col), W = L * 2, H = w * n, gr = vnoise(5, 140, R), st = vnoise(8, 500, R), kn = vnoise(16, 16, R);
  const P = paint(W, H, old ? 260 : 320, (x, y) => { const r = Math.floor(y / w), ly = y - r * w, q = hash(r, 1), off = q * L, xx = ((x + off) % L + L) % L, seg = Math.floor((x + off) / L), q2 = hash(r, seg + 7);
    const gap = old ? .003 : .0012, ed = Math.min(ly, w - ly, xx, L - xx);
    if (ed < gap) return [...mul(base, old ? .3 : .55), 0];
    const u = x / W, v = y / H, g = gr(v + q2, u * 1.7 + q), s = st(v + q, u + q2), k = !lam && kn(u + q2, v) > (old ? .8 : .88) ? .75 : 1;
    const c = shade(base, (q2 - .5) * .02, (q2 - .5) * (lam ? .03 : .08), (q2 - .5) * (lam ? .05 : old ? .16 : .1)), f = (.8 + .28 * g + .12 * (s - .5)) * k * (.92 + .08 * sm(0, .004, ed));
    return [...mul(c, f), .55 + .35 * sm(gap, gap + .003, ed) + .1 * (g - .5)] });
  if (!vert) return { ...P, W, H };
  // lambris : on tourne le motif d'un quart de tour (lames verticales)
  const rot = cv => { const o = document.createElement('canvas'); o.width = cv.height; o.height = cv.width; const g = o.getContext('2d'); g.translate(o.width, 0); g.rotate(Math.PI / 2); g.drawImage(cv, 0, 0); return o };
  return { c: rot(P.c), bm: rot(P.bm), W: H, H: W };
}
/** Carreaux : sx × sy m, joints de j m, posés droits ou décalés (métro), émaillés ou mats, pierre (veinée). */
export function carreaux(col, { sx = .6, sy = .6, j = .003, joint = '#c9c5bd', off = false, nx = 4, ny = 4, stone = false, glaze = false } = {}) {
  const R = rng(stone ? 47 : 49), base = new THREE.Color(col), jc = new THREE.Color(joint), W = sx * nx, H = sy * ny, md = vnoise(10, 10, R), fi = vnoise(90, 90, R), vn = vnoise(30, 6, R);
  const P = paint(W, H, Math.min(500, Math.max(160, 60 / Math.min(sx, sy))), (x, y) => { const r = Math.floor(y / sy), xo = off && r % 2 ? sx / 2 : 0, xx = x + xo, i = Math.floor(xx / sx), lx = xx - i * sx, ly = y - r * sy, e = Math.min(lx, sx - lx, ly, sy - ly);
    const id = ((i % nx) + nx) % nx, rr = ((r % ny) + ny) % ny, q = hash(id, rr), u = x / W, v = y / H;
    if (e < j / 2) return [...mul(jc, .85 + .1 * fi(u, v)), .1];
    const c = shade(base, 0, (q - .5) * (stone ? .06 : .02), (q - .5) * (stone ? .1 : .04)), vein = stone ? .9 + .14 * vn(u + q, v * 2 + q) : 1, gl = glaze ? 1 + .08 * sm(.7, 1, md(u * 3, v * 3)) : 1;
    const f = vein * gl * (.95 + .07 * md(u, v) + (stone ? .08 : .03) * (fi(u, v) - .5)) * (.9 + .1 * sm(0, .004, e - j / 2));
    return [...mul(c, f), .6 + .3 * sm(0, .003, e - j / 2) + .05 * fi(u, v)] });
  return { ...P, W, H };
}
/** Carreaux de ciment 20 × 20 : fond crème, rosace (quarts de cercle aux coins, losange au centre) dans la teinte choisie. */
export function ciment(col) {
  const R = rng(51), acc = new THREE.Color(col), cream = new THREE.Color('#e9e2d2'), mid = shade(acc, 0, -.1, .22), s = .2, n = 4, W = s * n, fi = vnoise(60, 60, R);
  const P = paint(W, W, 400, (x, y) => { const i = Math.floor(x / s), r = Math.floor(y / s), lx = (x - i * s) / s, ly = (y - r * s) / s, e = Math.min(lx, 1 - lx, ly, 1 - ly) * s, u = x / W, v = y / W;
    if (e < .0012) return [...mul(new THREE.Color('#bfb8aa'), 1), .2];
    const dc = Math.min(Math.hypot(lx, ly), Math.hypot(1 - lx, ly), Math.hypot(lx, 1 - ly), Math.hypot(1 - lx, 1 - ly)), dm = Math.abs(lx - .5) + Math.abs(ly - .5);
    const c = dm < .2 ? acc : dm < .26 ? cream : dc < .32 ? mid : dc < .4 ? acc : cream, q = hash(i, r);
    return [...mul(c, (.93 + .06 * q) * (.95 + .07 * fi(u, v))), .6] });
  return { ...P, W, H: W };
}
/** Tomettes hexagonales (terre cuite, 16 cm entre plats), tons très variés, joints sableux. */
export function tomettes(col) {
  const R = rng(53), base = new THREE.Color(col), a = .16 / Math.sqrt(3), hx = 1.5 * a, hy = Math.sqrt(3) * a, nx = 6, ny = 5, W = hx * nx, H = hy * ny, jc = new THREE.Color('#cbbfa8'), fi = vnoise(80, 80, R), md = vnoise(12, 12, R);
  const P = paint(W, H, 420, (x, y) => { let best = [], c0 = Math.floor(x / hx);
    for (let c = c0 - 1; c <= c0 + 1; c++) { const oy = (((c % 2) + 2) % 2) * hy / 2, r0 = Math.round((y - oy) / hy); for (let r = r0 - 1; r <= r0 + 1; r++) { const cx = c * hx, cy = r * hy + oy, d = Math.hypot(x - cx, y - cy); best.push([d, c, r, cx, cy]) } }
    best.sort((p, q) => p[0] - q[0]); const [d1, c, r, cx, cy] = best[0], [d2, , , dx, dy] = best[1], L = Math.hypot(dx - cx, dy - cy) || 1, e = (d2 * d2 - d1 * d1) / (2 * L), u = x / W, v = y / H;
    if (e < .003) return [...mul(jc, .9 + .1 * fi(u, v)), .1];
    const id = ((c % nx) + nx) % nx, rr = ((r % ny) + ny) % ny, q = hash(id, rr), q2 = hash(id + 3, rr + 5), cl = shade(base, (q2 - .5) * .04, (q - .5) * .15, (q - .5) * .22);
    return [...mul(cl, (.88 + .16 * md(u + q, v)) * (.94 + .08 * fi(u, v)) * (.88 + .12 * sm(.003, .01, e))), .5 + .4 * sm(.003, .01, e)] });
  return { ...P, W, H };
}
/** Surfaces continues : béton ciré (nuages et passes de lissage), moquette (fibres), vinyle, peinture, papier peint rayé. */
export function uni(col, k) {
  const R = rng(55), base = new THREE.Color(col), W = 2, H = 2, cl = vnoise(5, 5, R), md = vnoise(28, 28, R), tr = vnoise(14, 3, R), fi = vnoise(180, 180, R);
  const P = paint(W, H, k === 'moquette' ? 300 : 160, (x, y) => { const u = x / W, v = y / H, gr = hash(Math.floor(x * 300), Math.floor(y * 300)); let f = 1, h = .5;
    if (k === 'beton') { const t = tr(u + .2 * cl(u, v), v); f = 1 + .14 * (cl(u, v) - .5) + .08 * (t - .5) + .04 * (fi(u, v) - .5); h = .5 + .2 * t }
    else if (k === 'moquette') { f = .9 + .12 * gr + .06 * (md(u, v) - .5); h = .3 + .5 * gr }
    else if (k === 'vinyle') { f = .97 + .04 * cl(u, v) + .02 * (fi(u, v) - .5); h = .5 }
    else if (k === 'papier') { const sx = ((x % .1) + .1) % .1, st = sx < .05 ? 1 : .93, d = Math.abs(sx - .05) < .0015 || sx < .0015 ? .9 : 1; f = st * d * (.98 + .03 * fi(u, v)); h = .5 + .1 * fi(u, v) }
    else if (k === 'chaux') { f = 1 + .1 * (cl(u, v) - .5) + .05 * (md(u, v) - .5) + .04 * (gr - .5); h = .5 + .25 * (gr - .5) }
    else { f = 1 + .015 * (cl(u, v) - .5) + .015 * (gr - .5); h = .5 + .15 * (fi(u, v) - .5) }
    return [...mul(base, f), h] });
  return { ...P, W, H };
}
/** Plafond à solives apparentes : solives de bois de 8 cm tous les 40 cm, plâtre ou enduit entre elles. */
export function solives(col, entre = '#ece7dc') {
  const R = rng(57), base = new THREE.Color(col), pl = new THREE.Color(entre), gr = vnoise(5, 120, R), st = vnoise(8, 400, R), cl = vnoise(6, 6, R), sp = .4, bw = .08, n = 5, W = 2, H = sp * n;
  const P = paint(W, H, 220, (x, y) => { const r = Math.floor(y / sp), ly = y - r * sp, u = x / W, v = y / H, q = hash(r, 2);
    if (ly < bw) { const e = Math.min(ly, bw - ly), f = (.75 + .3 * gr(v + q, u) + .1 * (st(v, u + q) - .5)) * (.8 + .2 * sm(0, .012, e)); return [...mul(shade(base, 0, 0, (q - .5) * .1), f), .6 + .4 * sm(0, .012, e)] }
    const sh = 1 - .3 * (1 - sm(0, .05, ly - bw)) - .15 * (1 - sm(0, .05, sp - ly)); return [...mul(pl, sh * (.96 + .06 * cl(u, v))), .1] });
  return { ...P, W, H };
}
