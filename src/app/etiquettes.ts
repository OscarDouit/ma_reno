// @ts-nocheck
/* Place des textes sur le plan imprimé : chacun cherche un endroit libre, et s'efface plutôt que d'en recouvrir un autre.
   Coordonnées du plan (m) ; `q` : 1 mm du papier. Une boîte est [x0, y0, x1, y1]. */
import { inPoly } from './geom';

const croise = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const PROCHE = [0, -.5, .5, -1, 1]; // déplacements essayés, du plus proche au plus loin

/** `murs` : contours des murs du niveau. */
export function etiquettes(murs, q) {
  const textes = [], traits = [], battants = [], M = murs.map(Q => ({ Q, b: [Math.min(...Q.map(p => p[0])), Math.min(...Q.map(p => p[1])), Math.max(...Q.map(p => p[0])), Math.max(...Q.map(p => p[1]))] }));
  const libre = b => !textes.some(t => croise(b, t)) && !traits.some(t => croise(b, t));
  const grille = b => { const out = []; for (let i = 0; i <= 12; i++) for (let j = 0; j <= 4; j++) { const [u, v] = b[2] - b[0] > b[3] - b[1] ? [i / 12, j / 4] : [j / 4, i / 12]; out.push([b[0] + (b[2] - b[0]) * u, b[1] + (b[3] - b[1]) * v]) } return out };
  const surMur = b => { const L = M.filter(m => croise(m.b, b)); return L.length > 0 && grille(b).some(p => L.some(m => inPoly(m.Q, p[0], p[1]))) };
  const dans = (P, b) => grille(b).every(p => inPoly(P, p[0], p[1])) && !P.some(p => p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3]);
  const E = {
    /** Boîte prise par un texte, une ligne ou le battant d'une porte. */
    prend: b => { textes.push(b); return b },
    trait: b => traits.push([b[0] - .2 * q, b[1] - .2 * q, b[2] + .2 * q, b[3] + .2 * q]),
    battant: b => battants.push(b),
    /** Nom, surface et hauteur d'une pièce de contour P, au plus près de c : { f (taille), c, rot, m2, hsp }, ou null si rien ne tient. */
    nom({ P, c, nom, m2, hsp, f0 }, larg) {
      const X = P.map(p => p[0]), Y = P.map(p => p[1]), W = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)], pas = [(W[2] - W[0]) / 14, (W[3] - W[1]) / 14], C = [c];
      for (let i = 1; i < 14; i++) for (let j = 1; j < 14; j++) C.push([W[0] + pas[0] * i, W[1] + pas[1] * j]);
      const r = p => Math.hypot(p[0] - c[0], p[1] - c[1]); C.sort((a, b) => r(a) - r(b));
      const T = [f0, 2.2, 1.9, 1.7].filter(f => f <= f0), essais = [...[1, 0].flatMap(h => T.map(f => [f, 1, h])), [1.5, 1, 0], [1.3, 1, 0], [1.3, 0, 0]].filter(e => !e[2] || hsp);
      for (const [f, s, h] of essais) {
        const w = Math.max(larg(nom, 1) * f, s ? larg(m2) * f * .85 : 0, h ? larg(hsp) * Math.min(1.6, f * .7) : 0) / 2 + .5, a = -.3 - .8 * f - .4, b = (h ? 2 * f + 1 : s ? f + 1 : 0) + .3;
        for (const rot of [0, 1]) for (const evite of [1, 0]) for (const p of C) {
          const B = (rot ? [a, -w, b, w] : [-w, a, w, b]).map((v, i) => p[i % 2] + v * q);
          if (B[0] < W[0] || B[1] < W[1] || B[2] > W[2] || B[3] > W[3] || !libre(B) || evite && battants.some(x => croise(B, x)) || !dans(P, B)) continue;
          textes.push(B); return { f, c: p, rot, m2: s, hsp: h };
        }
      }
      return null;
    },
    /** Dimensions d'une baie (h : mur horizontal, c : son milieu, s : côté du battant, w : largeur, T : épaisseur du mur, vide : passage sans vitrage), pour un texte de largeur `l` à la taille 1 : { c, fs, h }. */
    baie({ h, c, s, w, T, vide }, l) {
      for (const fs of [1.6, 1.3]) {
        const L = (l * fs / 2 + .3) * q, H = (fs * .4 + .25) * q, L1 = [];
        for (const d of [0, 1.8, 3.6]) for (const z of [-s, s]) for (const t of PROCHE) L1.push([t * w * .8, z * (T / 2 + (1.9 + fs * .45 + d) * q)]);
        if (vide && 2 * L < w - .8 * q && 2 * H < T) L1.splice(2 * PROCHE.length, 0, [0, 0]); // dans l'épaisseur du mur, au milieu du passage
        for (const evite of [1, 0]) for (const [t, n] of L1) {
          const p = h ? [c[0] + t, c[1] + n] : [c[0] + n, c[1] + t], B = h ? [p[0] - L, p[1] - H, p[0] + L, p[1] + H] : [p[0] - H, p[1] - L, p[0] + H, p[1] + L];
          if (!libre(B) || n && (surMur(B) || evite && battants.some(x => croise(B, x)))) continue;
          textes.push(B); return { c: p, fs, h };
        }
      }
      return null;
    },
    /** Où tracer la cote d'une pièce de a à b, entre les murs u et v : position de sa ligne, ou null. `l` : largeur du texte ; `coupe` : trait de coupe parallèle, à ne pas longer. */
    cote(h, a, b, u, v, l, coupe = null) {
      if (b - a < l + 4 * q || v - u < 7 * q) return null;
      const m = (a + b) / 2, D = [7.1 * q]; for (let d = 3.4 * q; d < v - u - 1.5 * q; d += .8 * q) D.push(d);
      for (const d of D) {
        const n = u + d; if (n > v - 1.5 * q || coupe != null && Math.abs(n - coupe) < 2 * q) continue; const bo = (t0, n0, t1, n1) => h ? [t0, n0, t1, n1] : [n0, t0, n1, t1];
        const t = bo(m - l / 2 - .3 * q, n - 2.7 * q, m + l / 2 + .3 * q, n - .6 * q), x = bo(a, n - .3 * q, b, n + .3 * q);
        const bouts = [a, b].map(p => bo(p - 1.4 * q, n - 1.4 * q, p + 1.4 * q, n + 1.4 * q)); // traits obliques
        if (!libre(t) || textes.some(z => croise(x, z) || bouts.some(b => croise(b, z)))) continue;
        textes.push(t); traits.push(x); return n;
      }
      return null;
    },
  };
  return E;
}
export function init() {}
