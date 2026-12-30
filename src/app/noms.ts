// @ts-nocheck
/* Place du nom d'une pièce sur le plan : au milieu, ou juste à côté quand le débattement d'une porte ou un escalier le barrerait. */
import { C, inRoom, isPoly, r3 } from './state';
import { OK, opens } from './openings';
import { NET } from './plomb';
import { V } from './vars';

/** Quarts de cercle balayés par les battants : [gonds, bout du battant fermé, bout ouvert, longueur]. Même géométrie que opSvg. */
export function battants(o) {
  const k = (OK[o.kind] || OK.porte), h = o.dir === 'h', w = +o.w || .8, s = o.side || 1, P = (t, n) => h ? [o.x + t, o.y + n] : [o.x + n, o.y + t];
  const un = (th, l, d) => [P(th, 0), P(th + d * l, 0), P(th, s * l), l], g = o.hinge ? 1 : -1;
  return k.sym === 'leaf1' ? [un(g * w / 2, w, -g)] : k.sym === 'leaf2' || o.kind === 'pf' ? [un(-w / 2, w / 2, 1), un(w / 2, w / 2, -1)] : [];
}
/** Le rectangle [x, y, w, h] touche-t-il ce que balaie ce battant ? */
export function barre([x, y, w, h], [g, a, b, l]) {
  const x0 = Math.max(x, Math.min(g[0], a[0], b[0])), x1 = Math.min(x + w, Math.max(g[0], a[0], b[0])), y0 = Math.max(y, Math.min(g[1], a[1], b[1])), y1 = Math.min(y + h, Math.max(g[1], a[1], b[1]));
  return x1 > x0 && y1 > y0 && Math.hypot(Math.max(x0 - g[0], g[0] - x1, 0), Math.max(y0 - g[1], g[1] - y1, 0)) < l;
}
const croise = (p, q) => p[0] < q[0] + q[2] && p[0] + p[2] > q[0] && p[1] < q[1] + q[3] && p[1] + p[3] > q[1];
const N = 8;
/** Milieu du texte pour cette pièce ; K : son sol, w : largeur du texte, f : taille du nom. Retient sa boîte dans V.noms pour les étiquettes des travaux. */
export function placerNom(r, K, cx, cy, w, f, lid) {
  const boite = (x, y) => [x - w / 2, y - f, w, f * 2.2], poser = (x, y) => { const b = boite(x, y); V.noms?.push({ id: r.id, x: b[0], y: b[1], w: b[2], h: b[3] }); return [r3(x), r3(y)]; };
  if (NET()) return poser(cx, cy);
  const B = opens(lid).map((o) => V.drag?.id === o.id ? V.drag.r : o).filter((o) => o.x > K.x - 1 && o.x < K.x + K.w + 1 && o.y > K.y - 1 && o.y < K.y + K.d + 1).flatMap(battants);
  const E = Object.values(C.items || {}).filter((i) => i.lvl === lid && !i.a && i.kind !== 'poteau').map((i) => { const v = (+i.rot || 0) % 180, L = Math.max(.5, +i.l || 3), F = Math.max(.4, +i.w || .9), a = v ? F : L, b = v ? L : F; return [i.x - a / 2, i.y - b / 2, a, b]; });
  const libre = (x, y) => { const b = boite(x, y); return !B.some((q) => barre(b, q)) && !E.some((q) => croise(b, q)); };
  if (!B.length && !E.length || libre(cx, cy)) return poser(cx, cy);
  const X = [K.x + w / 2 + f * .3, K.x + K.w - w / 2 - f * .3], Y = [K.y + f * 1.3, K.y + K.d - f * 1.5]; let best = null;
  if (X[1] >= X[0] && Y[1] >= Y[0]) for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (const [x, y] of [[X[0] + (X[1] - X[0]) * i / N, Y[0] + (Y[1] - Y[0]) * j / N]]) {
    const d = Math.hypot(x - cx, y - cy); if (best && d >= best[0] || !libre(x, y)) continue;
    const b = boite(x, y); if (isPoly(r) && ![[b[0], b[1]], [b[0] + w, b[1]], [b[0], b[1] + b[3]], [b[0] + w, b[1] + b[3]]].every((p) => inRoom(r, p[0], p[1]))) continue;
    best = [d, x, y];
  }
  return best ? poser(best[1], best[2]) : poser(cx, cy);
}
