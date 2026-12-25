// @ts-nocheck
/* Sélection multiple : par rectangle (outil Sélection, à la souris, en glissant depuis le fond du plan), par Maj / Ctrl / ⌘ + clic,
   ou au doigt avec « Sélectionner plusieurs ». La fiche regroupe par type et modifie ensemble les réglages communs ; chaque élément s'ouvre seul
   (S.mback garde la sélection pour y revenir). Rectangle :
   - de gauche à droite : ce qui est entièrement dans le cadre ;
   - de droite à gauche : tout ce que le cadre touche.
   La sélection (S.multi) se supprime d'un coup (Suppr ou bouton de la fiche). */
import { murVu, netPts, solSvg } from './thick';
import { without } from './forme';
import { show } from './display';
import { inState, isStr, keepAsDemol, opPh } from './phase';
import { commit, del, put } from './save';
import { C, S, esc, fromU, lvlName, rpts, roomsOf, toU, unit } from './state';
import { OK, defCol } from './openings';
import { WT, memeCote, mursDesPieces, sideKey, sideKind, sideNow, sideWall, sidesOf } from './walls';
import { wallKindRule } from './rules';
import { structName } from './struct';
import { wallsOf } from './walls';
import { orphanOps, wallCuts } from './rooms';
import { freezeShell, pruneShell, roomPts } from './shell';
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

export const emptyMulti = () => ({ rooms: [], walls: [], sides: [], openings: [], items: [], guides: [], dims: [] });
export function boxPick(lid, a, b) {
  const R = { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) }, win = b.x >= a.x, M = emptyMulti();
  for (const r of roomsOf(lid)) if (polyPick(netPts(r), R, win)) M.rooms.push(r.id);
  for (const w of wallsOf(lid)) { const m = murVu(w); if (segPick(m.a, m.b, R, win)) M.walls.push(w.id) }
  // murs des pièces : seulement ceux qui tiennent dans le cadre sans leur pièce (sinon la pièce suffit)
  if (win) for (const s of sidesOf(lid)) if (segPick(s.a, s.b, R, true)) { const q = sideNow(sideKey(s), lid)?.side; if (q && !q.rids.some(id => M.rooms.includes(id))) M.sides.push(sideKey(s)) }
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
/* Un côté de pièce (sides) devient un mur tracé dès qu'on le règle, et redevient un côté si on annule : la sélection suit. */
const venu = new Map();
export function multi() {
  const M = S.multi; if (!M || S.v.k !== 'multi') return M; const lid = S.v.lvl || S.lvl, W = new Set(), D = new Set();
  const cote = k => { const q = sideNow(k, lid); if (q?.wall) { venu.set(q.wall, k); W.add(q.wall) } else if (q) D.add(k) };
  for (const id of M.walls) if (C.walls[id]) W.add(id); else if (venu.has(id)) cote(venu.get(id));
  for (const k of M.sides) cote(k);
  M.walls = [...W]; M.sides = [...D]; return M;
}
/** Tous les murs choisis, côtés de pièce compris, sous la même forme. */
export const mursChoisis = M => [...M.walls.map(id => C.walls[id]).filter(Boolean), ...M.sides.map(k => sideNow(k, S.v.lvl || S.lvl)?.side).filter(Boolean).map(s => ({ side: s, id: sideKey(s), k: sideKind(s), t: s.t, a: s.a, b: s.b }))];
export const multiCount = M => M ? Object.values(M).reduce((n, l) => n + l.length, 0) : 0;
export function setMulti(M) {
  S.sel = null; S.selO = null; S.selW = null; S.selD = null;
  if (!multiCount(M)) { S.multi = null; if (S.v.k === 'multi') S.v = { k: 'home' }; return }
  S.multi = M; S.v = { k: 'multi', lvl: S.lvl };
}

/** Tout supprimer d'un geste (une seule annulation). */
export function delMulti() {
  const M = multi(); if (!M || S.ro) return; const lid = S.v.lvl || S.lvl, n = multiCount(M) - M.sides.length;
  // un mur entre deux pièces ne s'enlève pas sans réunir les pièces : cela se fait mur par mur
  if (!n) { import('./save').then(m => m.toast('Ces murs entourent des pièces : choisissez-en un seul pour le supprimer', false)); return }
  S.multi = null; S.v = { k: 'home' };
  commit(n > 1 ? `${n} éléments supprimés` : 'Élément supprimé', () => {
    for (const id of M.openings) { const o = C.openings[id]; if (o && keepAsDemol(o)) put('openings', { ...o, ph: 'demol' }); else del('openings', id) }
    for (const id of M.items) { const it = C.items[id]; if (it && isStr(it) && keepAsDemol(it)) put('items', { ...it, ph: 'demol' }); else del('items', id) }
    for (const id of M.walls) { const w = C.walls[id]; if (w && keepAsDemol(w)) put('walls', { ...w, ph: 'demol' }); else del('walls', id) }
    // pièces : comme une suppression simple, murs qui les entouraient compris ; la façade reste où elle est
    const gonePts = roomPts(M.rooms.filter(id => C.rooms[id] && !keepAsDemol(C.rooms[id])));
    if (M.rooms.length) { freezeShell(lid, M.rooms.filter(id => C.rooms[id] && !keepAsDemol(C.rooms[id]))); for (const o of orphanOps(lid, M.rooms.filter(id => C.rooms[id] && !keepAsDemol(C.rooms[id])))) if (!M.openings.includes(o.id)) del('openings', o.id) }
    for (const id of M.rooms) { const r = C.rooms[id]; if (!r) continue; if (keepAsDemol(r)) { put('rooms', { ...r, ph: 'demol' }); continue } const { gone, cut } = wallCuts(r), H = without(r); if (H && !M.rooms.includes(H.id)) put('rooms', H); del('rooms', id); for (const w of gone) del('walls', w.id); for (const w of cut) put('walls', w) }
    pruneShell(lid, gonePts); // pièces isolées : leur façade part avec elles
    delAnnots(lid, M.guides, M.dims, true);
  });
}

/** Sélection en cours ramenée à une sélection multiple (l'élément seul ouvert, s'il y en a un). */
function fromSingle() {
  const M = emptyMulti(), v = S.v;
  if (v.k === 'room' && C.rooms[v.id]) M.rooms.push(v.id); else if (v.k === 'open' && C.openings[v.id]) M.openings.push(v.id);
  else if (v.k === 'wall' && C.walls[v.id]) M.walls.push(v.id); else if (v.k === 'side') M.sides.push(sideKey(v)); else if (v.k === 'item' && C.items[v.id]) M.items.push(v.id);
  return M;
}
/** Ajoute ou retire un élément (Maj, Ctrl ou ⌘ + clic ; au doigt, mode « Sélectionner plusieurs »). */
export function toggleMulti(k, id) {
  const M = S.v.k === 'multi' && S.multi ? { ...S.multi } : S.mback && S.v.k !== 'multi' ? { ...S.mback } : fromSingle();
  // un côté déjà pris autrement (façade entière, ou morceau devant une pièce) : c'est le même mur
  if (k === 'sides') { const P = q => { const [a, b, c, d] = q.split(',').map(Number); return { a: [a, b], b: [c, d] } }; id = M.sides.find(q => memeCote(P(q), P(id))) || id }
  const has = M[k].includes(id); M[k] = has ? M[k].filter(x => x !== id) : [...M[k], id]; S.mback = null;
  setMulti(M); if (!multiCount(M)) S.mpick = false;
}
/** Bouton en tête des fiches d'un élément : passer en sélection multiple, ou revenir à la sélection d'où l'on vient. */
export function multiBar() {
  if (S.ro || S.mode !== 'plan' || !['room', 'open', 'wall', 'side', 'item'].includes(S.v.k)) return '';
  const back = S.mback && multiCount(S.mback) ? `<button class="b s" data-mback>← Retour à la sélection (${multiCount(S.mback)})</button>` : '';
  return back ? `<div class="mbar">${back}</div>` : ''; // « Plusieurs » est dans la barre d'outils (constat 5)
}

// ------------------------------------------------------------------ fiche de la sélection
export const KN = { rooms: ['pièce', 'pièces'], walls: ['mur', 'murs'], openings: ['porte ou fenêtre', 'portes ou fenêtres'], items: ['escalier ou structure', 'escaliers ou structures'], guides: ['repère', 'repères'], dims: ['cote', 'cotes'] };
export const coll = k => ({ rooms: C.rooms, walls: C.walls, openings: C.openings, items: C.items }[k] || {});
const opName = o => `${(OK[o.kind] || OK.porte).n} ${Math.round((+o.w || .8) * 100)} × ${Math.round((+o.h || 2) * 100)}`;
const elName = (k, x) => k === 'rooms' ? x.n || 'Pièce' : k === 'openings' ? opName(x) : k === 'walls' ? `${x.side ? (x.side.out ? 'Mur de façade' : 'Mur intérieur') : (WT[x.k] || WT.cloison).n} ${toU(Math.hypot(x.b[0] - x.a[0], x.b[1] - x.a[1]))} ${unit()}` : (() => { try { return structName(x) } catch (e) { return x.kind || 'Élément' } })();

export function vMulti() {
  const M = multi(); if (!M) return '';
  const n = multiCount(M), nb = k => M[k].length + (k === 'walls' ? M.sides.length : 0), kinds = Object.keys(KN).filter(nb), ro = S.ro;
  const sec = k => {
    const L = k === 'walls' ? mursChoisis(M) : M[k].map(id => coll(k)[id]).filter(Boolean), c = nb(k), g = x => x.side ? 'sides' : k;
    const list = ['guides', 'dims'].includes(k) ? '' : `<ul class="mlist">${L.map(x => `<li><button class="lnk" data-mopen="${g(x)}:${esc(x.id)}">${esc(elName(k, x))}</button>${ro ? '' : `<button class="ic mx" data-mrem="${g(x)}:${esc(x.id)}" title="Retirer de la sélection" aria-label="Retirer de la sélection">×</button>`}</li>`).join('')}</ul>`;
    return `<section class="msec"><div class="msh"><b>${c} ${c > 1 ? KN[k][1] : KN[k][0]}</b>${kinds.length > 1 ? `<button class="lnk" data-monly="${k}">Ne garder que ce groupe</button>` : ''}</div>${list}</section>`;
  };
  return `<button class="back" data-back><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>Plan</button>
  <p class="kick">${esc(lvlName(S.v.lvl || S.lvl))} · sélection</p><h2>${n} élément${n > 1 ? 's' : ''}</h2>
  ${kinds.map(sec).join('')}
  <p class="note">Touchez un nom pour régler cet élément seul. Maj, Ctrl ou ⌘ + clic : ajouter ou retirer ; glisser un cadre : de gauche à droite, ce qui est entièrement dedans, de droite à gauche, tout ce qu'il touche. Suppr pour tout effacer, Échap pour désélectionner.</p>`;
}

/** Côtés de pièce devenus des murs tracés : [id du mur, repère du côté]. Ils restent choisis, et le redeviennent si on annule. */
export function devenus(L) { const M = S.multi; if (!M) return; for (const [id, k] of L) { if (k) { venu.set(id, k); M.sides = M.sides.filter(q => q !== k) } if (!M.walls.includes(id)) M.walls.push(id) } }
/** Applique un réglage à tous les éléments du groupe (une seule annulation). */
function applyMulti(key, raw) {
  const M = multi(); if (!M || S.ro || raw === '*') return; const [k, f] = key.split('.'), L = k === 'walls' ? mursChoisis(M) : M[k].map(id => coll(k)[id]).filter(Boolean); if (!L.length) return;
  let v = raw; if (['w', 'h', 'sill', 't'].includes(f)) { v = fromU(raw); if (!isFinite(v)) return; v = Math.max(f === 'sill' ? 0 : f === 't' ? .03 : .3, v) }
  if (k === 'walls' && f === 't') { import('./sens-mur').then(m => { m.epaissirChoix(v); refresh() }); return }
  if (k === 'walls' && f === 'k') { for (const w of L) { const no = wallKindRule(w, v); if (no) { import('./save').then(m => m.toast(no, false)); return } } }
  const col = { rooms: 'rooms', walls: 'walls', openings: 'openings', items: 'items' }[k];
  commit(`${L.length} ${L.length > 1 ? KN[k][1] : KN[k][0]} modifié${L.length > 1 ? 's' : ''}`, () => {
    for (const x of L) {
      if (x.side) { // le réglage par défaut n'a pas besoin d'un mur tracé
        const s = x.side; if (f === 'k' && v === x.k || f === 'ph' && v === 'garde' ) continue;
        const w = sideWall(s, f === 'k' ? v : x.k, f === 'k' && !s.out ? WT[v].t : s.t, f === 'ph' ? v : undefined);
        venu.set(w.id, x.id); M.sides = M.sides.filter(q => q !== x.id); if (!M.walls.includes(w.id)) M.walls.push(w.id); put('walls', w); continue;
      }
      if (k === 'items' && !isStr(x)) continue; const n = { ...x, [f]: v }; if (k === 'openings' && f === 'ph') delete n.exist; if (k === 'walls' && f === 'k') n.t = WT[v].t; put(col, n) }
  });
  if (f === 'ph' && !inState(v)) import('./save').then(m => m.toast('Les éléments passés dans l\'autre état restent sélectionnés : choisissez « Aujourd\'hui » ou « Après travaux » pour les voir.', true));
}
const refresh = () => { import('./panels').then(m => m.sheet()); import('./plan').then(m => m.drawPlan()) };

/** Surbrillance de la sélection et cadre en cours. */
export function multiSvg(lid, u) {
  let o = '<g pointer-events="none">';
  const M = S.v.k === 'multi' && multi(), col = 'var(--acc)';
  if (M) {
    for (const id of M.rooms) { const r = C.rooms[id]; if (r && r.lvl === lid) o += solSvg(r, `fill="var(--acc)" fill-opacity=".12" stroke="${col}" stroke-width="${3 * u}"`) }
    for (const id of M.walls) { const w = C.walls[id]; if (w) o += `<line x1="${w.a[0]}" y1="${w.a[1]}" x2="${w.b[0]}" y2="${w.b[1]}" stroke="${col}" stroke-opacity=".6" stroke-width="${Math.max(+w.t || .07, 2 * u) + 6 * u}"/>` }
    for (const k of M.sides) { const s = sideNow(k, lid)?.side; if (s) o += `<line data-mside="1" x1="${s.a[0] + s.mid[0]}" y1="${s.a[1] + s.mid[1]}" x2="${s.b[0] + s.mid[0]}" y2="${s.b[1] + s.mid[1]}" stroke="${col}" stroke-opacity=".6" stroke-width="${Math.max(s.t, 2 * u) + 6 * u}"/>` }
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
    if (e.target.closest('[data-rmurs]') && !S.ro) { const M = emptyMulti(), rs = (S.v.k === 'multi' ? S.multi.rooms : [S.v.id]).map(r => C.rooms[r]).filter(Boolean); for (const q of mursDesPieces(rs)) if (q.w) M.walls.push(q.w.id); else M.sides.push(sideKey(q.side)); setMulti(M); refresh(); return }
    if (e.target.closest('[data-mdel]')) { delMulti(); return }
    if (e.target.closest('[data-mpick]')) { if (S.v.k !== 'multi') { const M = fromSingle(), B = S.mback; if (B) for (const k of Object.keys(M)) M[k] = [...new Set([...(B[k] || []), ...M[k]])]; S.mback = null; setMulti(M) } S.mpick = true; refresh(); return }
    if (e.target.closest('[data-mpickoff]')) { S.mpick = false; refresh(); return }
    if (e.target.closest('[data-mback]')) { const M = S.mback; S.mback = null; setMulti(M); refresh(); return }
    const rm = e.target.closest('[data-mrem]'); if (rm) { const [k, id] = rm.dataset.mrem.split(':'); toggleMulti(k, id); refresh(); return }
    const on = e.target.closest('[data-monly]'); if (on && S.multi) { const k = on.dataset.monly, M = emptyMulti(); M[k] = S.multi[k].slice(); if (k === 'walls') M.sides = S.multi.sides.slice(); setMulti(M); refresh(); return }
    const op = e.target.closest('[data-mopen]'); if (op && S.multi) { const [k, id] = op.dataset.mopen.split(':'), M = S.multi, cote = k === 'sides' && sideNow(id, S.v.lvl || S.lvl)?.side; S.mpick = false; setMulti(null); S.mback = M;
      if (k === 'rooms') { S.sel = id; S.v = { k: 'room', id } } else if (k === 'openings') { S.selO = id; S.v = { k: 'open', id } } else if (k === 'walls') { S.selW = id; S.v = { k: 'wall', id } } else if (k === 'sides') { if (cote) S.v = cote } else S.v = { k: 'item', id };
      refresh(); return }
  });
  document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.ms; if (!k || S.v.k !== 'multi') return; applyMulti(k, e.target.value); refresh() });
}
