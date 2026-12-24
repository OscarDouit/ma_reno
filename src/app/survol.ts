// @ts-nocheck
/* Contour orange de ce qu'un clic prendrait sur le plan : pièce, mur, ouverture ou élément (audit passe 4, Q56).
   Posé par-dessus le dessin, sans redessiner le plan ; le prochain dessin l'efface. Même ordre de priorité que `press` (plan.ts). */
import { $, C, S } from './state';
import { NET } from './plomb';
import { annotAt } from './guides';
import { shapeSvg } from './plan';
import { murVu, wallModel } from './thick';
import { sideAt } from './walls';

const NS = 'http://www.w3.org/2000/svg';
let key = '';
/** Rectangle autour d'un trait épais a-b. */
function band(a, b, t) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (b[0] - a[0]) / L, y = (b[1] - a[1]) / L, h = t / 2;
  return [[a, 1], [b, 1], [b, -1], [a, -1]].map(([p, s], i) => { const e = i === 0 || i === 3 ? -1 : 1; return `${p[0] + x * h * e - y * h * s},${p[1] + y * h * e + x * h * s}`; }).join(' ');
}
/** Ce que vise la souris : [identité, dessin du contour], ou null s'il n'y a rien à annoncer. */
function aim(t, p, u) {
  const at = `fill="none" stroke="var(--acc)" stroke-width="${2.5 * u}" stroke-linejoin="round"`;
  if (t.closest('[data-h],[data-ih],[data-wh]')) return null;
  const el = t.closest('[data-open]') || t.closest('[data-item]');
  if (el) {
    const id = el.dataset.open || el.dataset.item;
    if (el.dataset.open ? S.selO === id : S.v.k === 'item' && S.v.id === id) return null;
    const b = el.getBBox(), m = el.getAttribute('transform');
    return ['e' + id, `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" rx="${3 * u}" ${m ? `transform="${m}" ` : ''}${at}/>`];
  }
  const w = C.walls[t.closest('[data-wall]')?.dataset.wall];
  if (w) return S.selW === w.id && S.v.k === 'wall' ? null : ['w' + w.id, `<polygon points="${murVu(w, 2.5 * u).q.map((q) => q.join(',')).join(' ')}" ${at}/>`];
  if (annotAt(S.lvl, p, u)) return null;
  const s = sideAt(S.lvl, p, u);
  // façade : le contour suit la bande dessinée, décalée vers l'extérieur
  const F = s?.out && wallModel(S.lvl).fac.find((f) => !f.w && Math.hypot(f.a[0] - s.a[0], f.a[1] - s.a[1], f.b[0] - s.b[0], f.b[1] - s.b[1]) < .01);
  if (s) return S.v.k === 'side' && S.v.a + '' === s.a + '' && S.v.b + '' === s.b + '' ? null : ['s' + s.a + s.b, `<polygon points="${F ? F.q.map((q) => q.join(',')).join(' ') : band(...(s.sh ? [s.a, s.b].map((q) => [q[0] + s.sh[0], q[1] + s.sh[1]]) : [s.a, s.b]), s.t + 5 * u)}" ${at}/>`];
  const r = C.rooms[t.closest('[data-room]')?.dataset.room];
  return r && !(S.v.k === 'room' && S.sel === r.id) ? ['r' + r.id, shapeSvg(r, at)] : null;
}
export function clearHover() { key = ''; document.getElementById('hovg')?.remove(); }
/** La souris bouge sans rien tirer. */
export function hover(e, p, u) {
  const a = e.pointerType === 'mouse' && S.tool === 'select' && S.mode === 'plan' && S.ready && !S.ro && !S.phone && !S.roofEd && !NET() && e.target.closest ? aim(e.target, p, u) : null;
  let g = document.getElementById('hovg');
  if (!a) { if (g) clearHover(); return; }
  if (g && key === a[0]) return;
  if (!g) { g = document.createElementNS(NS, 'g'); g.id = 'hovg'; g.setAttribute('pointer-events', 'none'); g.setAttribute('aria-hidden', 'true'); $('#plan').append(g); }
  key = a[0]; g.innerHTML = a[1];
}
