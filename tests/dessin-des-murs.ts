// @ts-nocheck
/* Lit les murs du plan dans son SVG : la référence des essais, sans passer par le code qui les calcule. */
import { bodySvg } from '../src/app/thick';
import { wallsSvg } from '../src/app/walls';
import { inPoly, segDist } from '../src/app/geom';

/** Rectangles noirs du plan, tels que dessinés : [coins]. */
export function dessin() {
  const u = 1e-7, out = [], N = s => s.split(/[ ,L]+/).map(Number);
  const bandes = [...bodySvg('l', u).matchAll(/<path d="(M[^"]+Z)"/g)].flatMap(m => m[1].split('Z').filter(Boolean).map(p => N(p.slice(1))));
  for (const n of bandes) out.push([0, 2, 4, 6].map(i => [n[i], n[i + 1]]));
  const traits = s => { for (const m of s.matchAll(/<line x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)" stroke="#16171b" stroke-width="([^"]+)"( stroke-linecap="square")?/g)) {
    const [x1, y1, x2, y2, t] = m.slice(1, 6).map(Number), l = Math.hypot(x2 - x1, y2 - y1), v = [(x2 - x1) / l, (y2 - y1) / l], e = m[6] ? t / 2 : 0, h = t / 2;
    out.push([[x1, y1, -1, 1], [x2, y2, 1, 1], [x2, y2, 1, -1], [x1, y1, -1, -1]].map(([x, y, s, c]) => [x + v[0] * e * s - v[1] * h * c, y + v[1] * e * s + v[0] * h * c])) } };
  traits(bodySvg('l', u)); traits(wallsSvg('l', u, true).split('</g>')[0]);
  return out.filter(q => Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) > .02 && Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1]) > .02);
}
export const dans = (Q, p, m = .002) => Q.some(q => inPoly(q, p[0], p[1]) && q.every((a, i) => segDist(p, a, q[(i + 1) % 4]) > m));
