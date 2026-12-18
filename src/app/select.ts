// @ts-nocheck
/* Sélection par rectangle (outil Sélection, à la souris, en glissant depuis le fond du plan) :
   - de gauche à droite : ce qui est entièrement dans le cadre ;
   - de droite à gauche : tout ce que le cadre touche.
   La sélection (S.multi) se supprime d'un coup (Suppr ou bouton de la fiche). */
import { show } from './display';
import { inState, isStr, keepAsDemol, opPh } from './phase';
import { commit, del, put } from './save';
import { C, S, esc, lvlName, rpts, roomsOf } from './state';
import { wallsOf } from './walls';
import { orphanOps, wallCuts } from './rooms';
import { freezeShell } from './shell';
import { isStair, itemsOf, stairOf } from './items';
import { annSel, delAnnots, dimGeo, dimsOf, guidesOf } from './guides';
import { V } from './vars';

const inR = (p, R) => p[0] >= R.x0 && p[0] <= R.x1 && p[1] >= R.y0 && p[1] <= R.y1;
/** Le segment a-b touche le rectangle (Liang-Barsky). */
function segHit(a, b, R) {
  let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] - R.x0], [dx, R.x1 - a[0]], [-dy, a[1] - R.y0], [dy, R.y1 - a[1]]]) {
    if (Math.abs(p) < 1e-12) { if (q < 0) return false; continue }
    const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t } else { if (t < t0) return false; if (t < t1) t1 = t }
  }
  return true;
}
function inPoly(P, x, y) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c } return c }
/** Contour fermé : tout dedans (fenêtre) ou touché (capture). */
function polyPick(P, R, win) {
  if (win) return P.every(p => inR(p, R));
  if (P.some(p => inR(p, R))) return true;
  for (let i = 0; i < P.length; i++) if (segHit(P[i], P[(i + 1) % P.length], R)) return true;
  return inPoly(P, (R.x0 + R.x1) / 2, (R.y0 + R.y1) / 2);
}
const segPick = (a, b, R, win) => win ? inR(a, R) && inR(b, R) : segHit(a, b, R);

export const emptyMulti = () => ({ rooms: [], walls: [], openings: [], items: [], guides: [], dims: [] });
export function boxPick(lid, a, b) {
  const R = { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) }, win = b.x >= a.x, M = emptyMulti();
  for (const r of roomsOf(lid)) if (polyPick(rpts(r), R, win)) M.rooms.push(r.id);
  for (const w of wallsOf(lid)) if (segPick(w.a, w.b, R, win)) M.walls.push(w.id);
  for (const o of Object.values(C.openings || {})) if (o.lvl === lid && inState(opPh(o))) { const h = o.dir === 'h', w = (+o.w || .8) / 2, A = h ? [o.x - w, o.y] : [o.x, o.y - w], B = h ? [o.x + w, o.y] : [o.x, o.y + w]; if (segPick(A, B, R, win)) M.openings.push(o.id) }
  for (const it of itemsOf(lid)) {
    if (isStr(it) && !show('structure')) continue;
    let ok = false;
    if (isStair(it)) { const g = stairOf(it); ok = polyPick([[g.x0, g.y0], [g.x1, g.y0], [g.x1, g.y1], [g.x0, g.y1]], R, win) }
    else if (it.kind === 'poteau') ok = inR([it.x, it.y], R);
    else if (it.a && it.b) ok = segPick(it.a, it.b, R, win);
    if (ok) M.items.push(it.id);
  }
  // une ligne de repère est infinie (jamais « entièrement » dans un cadre) : prise dès que le cadre la croise, dans les deux sens
  for (const g of show('reperes') ? guidesOf(lid) : []) if (g.k === 'p' ? inR(g.p, R) : segHit([g.p[0] - g.u[0] * 500, g.p[1] - g.u[1] * 500], [g.p[0] + g.u[0] * 500, g.p[1] + g.u[1] * 500], R)) M.guides.push(g.id);
  for (const d of show('cotes') ? dimsOf(lid) : []) { const g = dimGeo(d); if (segPick(g.A, g.B, R, win)) M.dims.push(d.id) }
  return M;
}
export const multiCount = M => M ? Object.values(M).reduce((n, l) => n + l.length, 0) : 0;
export function setMulti(M) {
  S.sel = null; S.selO = null; S.selW = null; S.selD = null;
  if (!multiCount(M)) { S.multi = null; if (S.v.k === 'multi') S.v = { k: 'home' }; return }
  S.multi = M; S.v = { k: 'multi', lvl: S.lvl };
}

/** Tout supprimer d'un geste (une seule annulation). */
export function delMulti() {
  const M = S.multi; if (!M || S.ro) return; const lid = S.v.lvl || S.lvl, n = multiCount(M);
  S.multi = null; S.v = { k: 'home' };
  commit(n > 1 ? `${n} éléments supprimés` : 'Élément supprimé', () => {
    for (const id of M.openings) { const o = C.openings[id]; if (o && keepAsDemol(o)) put('openings', { ...o, ph: 'demol' }); else del('openings', id) }
    for (const id of M.items) { const it = C.items[id]; if (it && isStr(it) && keepAsDemol(it)) put('items', { ...it, ph: 'demol' }); else del('items', id) }
    for (const id of M.walls) { const w = C.walls[id]; if (w && keepAsDemol(w)) put('walls', { ...w, ph: 'demol' }); else del('walls', id) }
    // pièces : comme une suppression simple, murs qui les entouraient compris ; la façade reste où elle est
    if (M.rooms.length) { freezeShell(lid); for (const o of orphanOps(lid, M.rooms.filter(id => C.rooms[id] && !keepAsDemol(C.rooms[id])))) if (!M.openings.includes(o.id)) del('openings', o.id) }
    for (const id of M.rooms) { const r = C.rooms[id]; if (!r) continue; if (keepAsDemol(r)) { put('rooms', { ...r, ph: 'demol' }); continue } const { gone, cut } = wallCuts(r); del('rooms', id); for (const w of gone) del('walls', w.id); for (const w of cut) put('walls', w) }
    delAnnots(lid, M.guides, M.dims, true);
  });
}

export function vMulti() {
  const M = S.multi; if (!M) return '';
  const rows = [['rooms', 'pièce'], ['walls', 'mur'], ['openings', 'porte ou fenêtre', 'portes ou fenêtres'], ['items', 'escalier ou structure', 'escaliers ou structures'], ['guides', 'repère'], ['dims', 'cote']].filter(([k]) => M[k].length)
    .map(([k, s1, sn]) => `<li><b>${M[k].length}</b> ${M[k].length > 1 ? sn || s1 + 's' : s1}</li>`).join('');
  return `<button class="back" data-back><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>Plan</button>
  <p class="kick">${esc(lvlName(S.v.lvl || S.lvl))} · sélection</p><h2>${multiCount(M)} élément${multiCount(M) > 1 ? 's' : ''}</h2>
  <ul class="msel">${rows}</ul>
  <p class="note">Glissez de gauche à droite pour prendre ce qui est entièrement dans le cadre, de droite à gauche pour tout ce qu'il touche. Maj : ajouter à la sélection. Suppr pour tout effacer, Échap pour désélectionner.</p>
  ${S.ro ? '' : '<button class="del" data-mdel>Supprimer la sélection</button>'}`;
}

/** Surbrillance de la sélection et cadre en cours. */
export function multiSvg(lid, u) {
  let o = '<g pointer-events="none">';
  const M = S.v.k === 'multi' && S.multi, col = 'var(--acc)';
  if (M) {
    for (const id of M.rooms) { const r = C.rooms[id]; if (r && r.lvl === lid) o += `<polygon points="${rpts(r).map(p => p.join(',')).join(' ')}" fill="var(--acc)" fill-opacity=".12" stroke="${col}" stroke-width="${3 * u}"/>` }
    for (const id of M.walls) { const w = C.walls[id]; if (w) o += `<line x1="${w.a[0]}" y1="${w.a[1]}" x2="${w.b[0]}" y2="${w.b[1]}" stroke="${col}" stroke-opacity=".6" stroke-width="${Math.max(+w.t || .07, 2 * u) + 6 * u}"/>` }
    for (const id of M.openings) { const q = C.openings[id]; if (!q) continue; const w = (+q.w || .8) / 2, h = q.dir === 'h'; o += `<line x1="${h ? q.x - w : q.x}" y1="${h ? q.y : q.y - w}" x2="${h ? q.x + w : q.x}" y2="${h ? q.y : q.y + w}" stroke="${col}" stroke-opacity=".55" stroke-width="${16 * u}"/>` }
    for (const id of M.items) { const it = C.items[id]; if (!it) continue; if (isStair(it)) { const g = stairOf(it); o += `<rect x="${g.x0}" y="${g.y0}" width="${g.x1 - g.x0}" height="${g.y1 - g.y0}" fill="none" stroke="${col}" stroke-width="${3 * u}"/>` } else if (it.kind === 'poteau') o += `<circle cx="${it.x}" cy="${it.y}" r="${.2 + 4 * u}" fill="none" stroke="${col}" stroke-width="${3 * u}"/>`; else if (it.a) o += `<line x1="${it.a[0]}" y1="${it.a[1]}" x2="${it.b[0]}" y2="${it.b[1]}" stroke="${col}" stroke-opacity=".6" stroke-width="${12 * u}"/>` }
  }
  const d = V.drag && V.drag.mode === 'box' && V.drag.moved && V.drag;
  if (d) {
    const win = d.b.x >= d.a.x, x = Math.min(d.a.x, d.b.x), y = Math.min(d.a.y, d.b.y), w = Math.abs(d.b.x - d.a.x), h = Math.abs(d.b.y - d.a.y), c = 'var(--acc)'; // fenêtre : trait plein ; capture : tirets
    o += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" fill-opacity=".07" stroke="${c}" stroke-width="${1.5 * u}"${win ? '' : ` stroke-dasharray="${6 * u} ${4 * u}"`}/>`;
  }
  return o + '</g>';
}
export function init() {
  document.addEventListener('click', e => {
    if (e.target.closest('[data-mdel]')) { delMulti(); return }
  });
}
