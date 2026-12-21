// @ts-nocheck
/* Finition des façades : matériau et teinte, existant et après travaux (meta.fac = { mat, tei, matP, teiP }).
   - en 3D : une peau texturée sur la face extérieure des façades (enduit, pierre, moellons, brique, bardage) ;
   - dans le dossier : la notice DPC11 (ligne Façades), la description du cerfa et la démarche
     (changer l'aspect des façades demande une déclaration préalable). */
import * as THREE from 'three';
import { S, esc, meta } from './state';
import { commit, put } from './save';
import { pillL } from './phase';

/** Finitions : [libellé, couleur par défaut]. */
export const FMATS = {
  enduit: ['Enduit', '#e7dfcf'], chaux: ['Enduit à la chaux', '#e4d9c3'], pierre: ['Pierre apparente', '#bcae94'], moellons: ['Moellons rejointoyés à la chaux', '#ad9f87'],
  brique: ['Brique', '#a35c40'], bardage: ['Bardage bois vertical', '#9a7652'], clin: ['Bardage bois à clin (horizontal)', '#9a7652'], ite: ['Isolation par l\'extérieur, enduit', '#ebe4d6'],
};
/** Teintes proposées selon la finition. */
export const FTEI = {
  blanc: ['Blanc cassé', '#efe9dc'], sable: ['Ton sable', '#e2cfa8'], pierre: ['Ton pierre', '#d6c7a9'], ocre: ['Ocre clair', '#dcb47c'], gris: ['Gris clair', '#cfccc4'], rose: ['Rosé', '#e3c2ae'],
  calcaire: ['Calcaire blond', '#cfbf9b'], granit: ['Granit gris', '#9d9a93'], gres: ['Grès roux', '#b48a68'], schiste: ['Schiste sombre', '#6f6a63'],
  rouge: ['Rouge', '#a35c40'], rosb: ['Rose orangé', '#c27a5c'],
  naturel: ['Bois naturel', '#a87d52'], grise: ['Bois grisé', '#8f8a80'], brun: ['Lasure brune', '#6b4a32'], noir: ['Noir', '#2e2e2e'], anthra: ['Gris anthracite', '#3d4145'],
};
const FAM = { enduit: 'e', chaux: 'e', ite: 'e', pierre: 'p', moellons: 'p', brique: 'b', bardage: 'w', clin: 'w' };
const TF = { e: ['blanc', 'sable', 'pierre', 'ocre', 'gris', 'rose'], p: ['calcaire', 'granit', 'gres', 'schiste'], b: ['rouge', 'rosb'], w: ['naturel', 'grise', 'brun', 'noir', 'anthra'] };
export const facTeis = k => TF[FAM[k]] || [];
const okT = (k, t) => !!t && facTeis(k).includes(t);
export const facTxt = (k, t) => (FMATS[k]?.[0] || '') + (okT(k, t) ? ', ' + FTEI[t][0].toLowerCase() : '');
export const facColor = (k, t) => (okT(k, t) ? FTEI[t] : FMATS[k] || FMATS.enduit)[1];

export const facCfg = () => ({ mat: 'enduit', tei: '', matP: '', teiP: '', ...(meta().fac || {}) });
const pMat = F => F.matP || F.mat;
const pTei = F => F.teiP || (F.matP && F.matP !== F.mat ? '' : F.tei || '');
/** Finition et teinte dans l'état (existant / projet). */
export const facNow = (ph = S.phase) => { const F = facCfg(); return ph === 'projet' ? { k: pMat(F), t: pTei(F) } : { k: F.mat, t: F.tei } };
/** L'aspect des façades change-t-il ? */
export function facChanges() { const F = facCfg(); return !!((F.matP && F.matP !== F.mat) || (F.teiP && F.teiP !== (F.tei || ''))) }
export const facBefore = () => { const F = facCfg(); return facTxt(F.mat, F.tei) };
export const facAfter = () => { const F = facCfg(); return facTxt(pMat(F), pTei(F)) };

// ------------------------------------------------------------------ panneau
/** Ouvert ou fermé par l'utilisateur : gardé quand le panneau est redessiné (sinon il se replie à chaque choix). */
let FOPEN = null;
export function facBlock() {
  const F = facCfg(), ro = S.ro, M = Object.entries(FMATS), sw = (k, t) => `<i class="facsw" style="background:${facColor(k, t)}"></i>`;
  const teis = (k, key, none) => facTeis(k).length ? pillL(key === 'tei' ? 'Teinte' : 'Teinte après travaux', 'fset', [['facf:' + key + ':', none], ...facTeis(k).map(t => ['facf:' + key + ':' + t, FTEI[t][0], FTEI[t][1]])], 'facf:' + key + ':' + (F[key] || '')) : '';
  const ch = facChanges();
  return `<details class="add lset facb"${(FOPEN ?? ch) ? ' open' : ''}><summary>${sw(F.mat, F.tei)}Façades <small>${esc(facBefore().toLowerCase())}${ch ? ' → ' + esc(facAfter().toLowerCase()) : ''}</small></summary>
  <div class="pills">${pillL('Finition actuelle', 'fset', M.map(([k, [n, h]]) => ['facf:mat:' + k, n, h]), 'facf:mat:' + F.mat)}${teis(F.mat, 'tei', 'Non précisée')}</div>
  <div class="pills">${pillL('Après travaux', 'fset', [['facf:matP:', 'Inchangée'], ...M.map(([k, [n, h]]) => ['facf:matP:' + k, n, h])], 'facf:matP:' + (F.matP || ''))}${teis(pMat(F), 'teiP', F.matP && F.matP !== F.mat ? 'Non précisée' : 'Inchangée')}</div>
  <p class="note" style="margin-top:6px">Visible en 3D. Changer l'aspect des façades (ravalement d'une autre teinte, enduit, bardage, isolation par l'extérieur) demande une déclaration préalable : c'est repris dans le Dossier.</p></details>`;
}

// ------------------------------------------------------------------ 3D
const TX = {};
/** Petit générateur pseudo-aléatoire reproductible. */
const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Bruit lissé périodique (valeurs sur une grille n × m, interpolées) : grain de la pierre et irrégularité des joints. */
function vnoise(n, m, R) { const v = Array.from({ length: n * m }, R); return (u, w) => { const x = ((u % 1) + 1) % 1 * n, y = ((w % 1) + 1) % 1 * m, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, a = v[j * n + i], b = v[j * n + (i + 1) % n], c = v[((j + 1) % m) * n + i], d = v[((j + 1) % m) * n + (i + 1) % n], sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy } }
/** Maçonnerie calculée pixel par pixel : pour chaque point, la pierre où il tombe et sa distance au joint.
    moellons : pierres irrégulières (cellules de Voronoï sur un motif qui se raccorde, aplaties en assises), joints larges à la chaux ;
    pierre de taille : assises régulières, joints fins. Renvoie la couleur et une carte de relief (bump). */
function masonry(k, col, W, H, px) {
  const R = rng(k === 'moellons' ? 7 : 3), cw = Math.round(px * W), ch = Math.round(px * H), base = new THREE.Color(col), mortar = base.clone().lerp(new THREE.Color('#ddd3bf'), k === 'moellons' ? .72 : .55);
  const N1 = vnoise(24, 24, R), N2 = vnoise(96, 96, R), N3 = vnoise(9, 9, R);
  // les pierres : centre, teinte propre (variations de la carrière), relief
  const stones = []; const tone = () => { const c = base.clone(), hsl = {}; c.getHSL(hsl); const mo = k === 'moellons', odd = mo ? R() : 1; let dh = (R() - .5) * (mo ? .03 : .015), ds = (R() - .5) * (mo ? .16 : .07), dl = (R() - .5) * (mo ? .2 : .1);
    if (odd < .14) { dh -= .02; ds += .12; dl -= .05 } else if (odd < .3) { ds -= .14; dl += .03 } else if (odd < .38) dl -= .12;
    c.setHSL((hsl.h + dh + 1) % 1, Math.max(0, Math.min(1, hsl.s + ds)), Math.max(.08, Math.min(.92, hsl.l + dl))); return c };
  let cell;
  if (k === 'moellons') {
    // assises irrégulières : points jetés par rangées, distance étirée en largeur (pierres plus longues que hautes)
    const rows = Math.max(1, Math.round(H / .2)), rh = H / rows;
    for (let r = 0; r < rows; r++) { const n = Math.max(1, Math.round(W / (.3 + R() * .08))), cwm = W / n, sh = R() * cwm;
      for (let q = 0; q < n; q++) stones.push({ x: (sh + q * cwm + (R() - .5) * cwm * .5 + W) % W, y: (r + .5 + (R() - .5) * .4) * rh, c: tone(), b: .8 + R() * .2 }) }
    const S = 1.7, KR = .009; // étirement horizontal ; arrondi des angles (m)
    const wrap = (d, P) => d - Math.round(d / P) * P;
    cell = (x, y) => { const D = stones.map(s => { const dx = wrap(s.x - x, W) / S, dy = wrap(s.y - y, H); return { s, dx, dy, d: dx * dx + dy * dy } }).filter(z => z.d < .16).sort((p, q) => p.d - q.d);
      const a = D[0]; let acc = 0;
      // distance à chaque médiatrice voisine, combinées en minimum adouci : des pierres aux angles arrondis
      for (let i = 1; i < Math.min(D.length, 7); i++) { const b = D[i], ux = b.dx - a.dx, uy = b.dy - a.dy, L = Math.hypot(ux, uy) || 1, e = Math.abs((-(a.dx + b.dx) / 2) * ux + (-(a.dy + b.dy) / 2) * uy) / L; acc += Math.exp(-e / KR) }
      const e = Math.max(0, -KR * Math.log(acc || 1e-9));
      return { s: a.s, e, gx: -a.dx / .14, gy: a.dy / .1 } };
  } else {
    // pierre de taille : assises de 24 à 34 cm, blocs de 40 à 80 cm, joints décalés
    const rows = []; let y = 0; while (y < H - .05) { const h = Math.min(H - y, .3 + R() * .12); const bl = []; let x = R() * .5; const x0 = x; while (x < x0 + W - .001) { let w = Math.min(x0 + W - x, .5 + R() * .45); if (x0 + W - x - w < .3) w = x0 + W - x; bl.push({ x, w, c: tone(), b: .85 + R() * .15 }); x += w } rows.push({ y, h, bl, x0 }); y += h }
    if (rows.length) { const l = rows[rows.length - 1]; l.h = H - l.y }
    cell = (x, y) => { const r = rows.find(r => y >= r.y && y < r.y + r.h) || rows[rows.length - 1]; let xx = x; while (xx < r.x0) xx += W; while (xx >= r.x0 + W) xx -= W;
      const b = r.bl.find(b => xx >= b.x && xx < b.x + b.w) || r.bl[r.bl.length - 1]; const e = Math.min(xx - b.x, b.x + b.w - xx, y - r.y, r.y + r.h - y);
      return { s: b, e, gx: ((xx - b.x) / b.w - .5) * 2, gy: ((y - r.y) / r.h - .5) * 2 } };
  }
  const c = document.createElement('canvas'), bm = document.createElement('canvas'); c.width = bm.width = cw; c.height = bm.height = ch;
  const g = c.getContext('2d'), gb = bm.getContext('2d'), I = g.createImageData(cw, ch), B = gb.createImageData(cw, ch), jw = k === 'moellons' ? .016 : .006;
  for (let py = 0; py < ch; py++) for (let qx = 0; qx < cw; qx++) {
    const x = (qx + .5) / px, y = H - (py + .5) / px, u = x / W, v = y / H, Z = cell(x, y), irr = k === 'moellons' ? .7 + .7 * N3(u * 2, v * 2) : 1, j = jw * irr;
    const g1 = N2(u, v), g2 = N1(u, v), g3 = N3(u, v); let r, gg, bl, h;
    if (Z.e < j) { // joint : chaux, grain fin, un peu en retrait et ombré contre les pierres
      const ao = .82 + .18 * Math.min(1, Z.e / j), f = (.9 + .16 * g1) * ao; r = mortar.r * f; gg = mortar.g * f; bl = mortar.b * f; h = .12 + .1 * g1 }
    else { // pierre : teinte propre, veines et grain, bords arrondis (plus sombres), éclairée par le haut
      const t = Math.min(1, (Z.e - j) / (k === 'moellons' ? .03 : .012)), rd = Math.sqrt(t), lit = 1 + (k === 'moellons' ? -.06 * Z.gy : .025 * Z.gy), f = (.78 + .22 * rd) * (.86 + .2 * g1 + .1 * (g2 - .5)) * lit * Z.s.b;
      r = Z.s.c.r * f; gg = Z.s.c.g * f; bl = Z.s.c.b * f; h = .45 + .45 * rd * (.8 + .3 * g3) + .08 * g1 }
    const o = (py * cw + qx) * 4, to = v => Math.max(0, Math.min(255, Math.round(Math.pow(Math.max(0, v), 1 / 2.2) * 255)));
    // couleurs THREE en linéaire : on repasse en sRGB pour le canvas
    I.data[o] = to(r); I.data[o + 1] = to(gg); I.data[o + 2] = to(bl); I.data[o + 3] = 255; const hb = Math.round(Math.max(0, Math.min(1, h)) * 255); B.data[o] = B.data[o + 1] = B.data[o + 2] = hb; B.data[o + 3] = 255 }
  g.putImageData(I, 0, 0); gb.putImageData(B, 0, 0); return { c, bm };
}
/** Texture de façade (canvas) : { m, W, H } (taille du motif en mètres). */
export function facTex(k, t) {
  const col = facColor(k, t), key = k + col; if (TX[key]) return TX[key];
  const fam = FAM[k] || 'e', W = fam === 'b' ? 1.32 : fam === 'w' ? 1.2 : fam === 'p' ? 2.4 : 2, H = fam === 'b' ? .78 : fam === 'w' ? (k === 'clin' ? 1.2 : 2) : fam === 'p' ? 2.4 : 2;
  let c, bm = null;
  if (fam === 'p') ({ c, bm } = masonry(k, col, W, H, 220));
  else {
    c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * H / W); const g = c.getContext('2d'), sx = c.width / W, sy = c.height / H;
    const base = new THREE.Color(col).offsetHSL(0, -.1, .07), sh = f => '#' + base.clone().multiplyScalar(f).getHexString(); let seed = 11; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    g.fillStyle = sh(1); g.fillRect(0, 0, c.width, c.height);
    if (fam === 'e') { for (let i = 0; i < 7000; i++) { g.fillStyle = sh(.93 + rnd() * .12); g.fillRect(rnd() * c.width, rnd() * c.height, 2, 2) } }
    else if (fam === 'b') { g.fillStyle = '#d8d1c4'; g.fillRect(0, 0, c.width, c.height); const bw = .22, bh = .065; for (let r = 0; r * bh < H - .001; r++) { const off = r % 2 ? bw / 2 : 0; for (let x = -off; x < W; x += bw) { g.fillStyle = sh(.82 + rnd() * .3); g.fillRect((x + .006) * sx, (r * bh + .006) * sy, (bw - .012) * sx, (bh - .012) * sy) } } }
    else { const bw = k === 'clin' ? .15 : .14; if (k === 'clin') { for (let r = 0; r * bw < H - .001; r++) { const gr = g.createLinearGradient(0, r * bw * sy, 0, (r + 1) * bw * sy); gr.addColorStop(0, sh(.75)); gr.addColorStop(.25, sh(1.05)); gr.addColorStop(1, sh(.95)); g.fillStyle = gr; g.fillRect(0, r * bw * sy, c.width, bw * sy) } }
      else for (let i = 0; i * bw < W - .001; i++) { g.fillStyle = sh(.88 + rnd() * .2); g.fillRect(i * bw * sx, 0, bw * sx, c.height); g.fillStyle = sh(.55); g.fillRect(i * bw * sx, 0, 3, c.height) } }
  }
  const tex = (cv, srgb) => { const x = new THREE.CanvasTexture(cv); x.wrapS = x.wrapT = THREE.RepeatWrapping; if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x };
  const m = new THREE.MeshStandardMaterial({ map: tex(c, true), roughness: .95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -1 });
  if (bm) { m.bumpMap = tex(bm, false); m.bumpScale = 2.5 }
  return TX[key] = { m, W, H };
}

export function init() {
  document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('facb')) FOPEN = e.target.open }, true);
  document.addEventListener('change', e => {
    const el = e.target, k = el.dataset && el.dataset.facf; if (!k || S.ro) return;
    const M = meta(), F = { ...facCfg(), [k]: el.value };
    if (k === 'mat' && !facTeis(el.value).includes(F.tei)) F.tei = '';
    if (k === 'matP' && !facTeis(el.value || F.mat).includes(F.teiP)) F.teiP = '';
    commit('Façades modifiées', () => put('meta', { ...M, id: 'house', fac: F }));
    import('./panels').then(m => m.sheet());
  });
}
