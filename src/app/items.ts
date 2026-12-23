// @ts-nocheck
/* Éléments posés dans les pièces : escaliers ici, poutres et poteaux dans struct.ts.
   Un élément : { id, lvl, kind:'escalier', x, y (centre), w (largeur de passage), l (longueur au sol), rot (sens de montée) }.
   rot : 0 = monte vers la droite, 90 = vers le bas du plan, 180 = vers la gauche, 270 = vers le haut.
   L'escalier monte du niveau où il est posé jusqu'au niveau du dessus ; son arrivée (trémie) est dessinée
   en pointillés au plan de ce niveau-là. */
import { tip } from './gloss';
import { pillL } from './phase';
import { inState, isStr, keepAsDemol, sPh } from './phase';
import { back, renderAll, sheet } from './panels';
import { commit, del, moved, put, toast } from './save';
import { beamRule } from './rules';
import { $, C, S, axSides, elevs, esc, fromU, levels, lvlName, mm, r3, roomsOf, toU, uid, unit, ust } from './state';
import { drawPlan } from './plan';
import { toolsUI } from './tools';
import { V } from './vars';
import { wallsOf } from './walls';
import { alignBox } from './align';
import { isStruct, sDrag, sMove, structName, structSvg, vStruct } from './struct';

export const IK = { escalier: { n: 'Escalier' }, poutre: { n: 'Poutre' }, poteau: { n: 'Poteau' } };
export const isStair = s => (s.kind || 'escalier') === 'escalier';
export const stairsOf = lid => itemsOf(lid).filter(isStair);
export const itemsOf = lid => Object.values(C.items || {}).filter(s => s.lvl === lid && (!isStr(s) || inState(sPh(s))));
const lvlAt = (lid, k) => { const L = levels(), i = L.findIndex(l => l.id === lid); return i < 0 ? null : L[i + k] || null };
export const lvlAbove = lid => lvlAt(lid, 1);
export const lvlBelow = lid => lvlAt(lid, -1);
/** Hauteur à monter : du sol du niveau au sol du niveau du dessus (plancher compris), sinon hauteur sous plafond. */
export function rise(lid) { const up = lvlAbove(lid), E = elevs(); return up ? r3(E[up.id] - E[lid]) : (+(C.levels[lid] || {}).h || 2.5) }
const ROT = [0, 90, 180, 270];
const normRot = r => ROT.includes(+r) ? +r : 0;

/** Géométrie d'un escalier droit : n marches d'environ 19 cm, giron td, repère local (u le long de la montée, v en travers). */
export function stairOf(s) {
  const rot = normRot(s.rot), ax = rot % 180 === 0, dir = rot === 0 || rot === 90 ? 1 : -1, L = Math.max(.5, +s.l || 3), fw = Math.max(.4, +s.w || .9);
  const H = rise(s.lvl), n = Math.max(3, Math.round(H / .19)), td = L / n;
  const P = (u, v) => ax ? [s.x + dir * (u - L / 2), s.y + v] : [s.x + v, s.y + dir * (u - L / 2)];
  const bw = ax ? L : fw, bd = ax ? fw : L;
  return { rot, ax, dir, L, fw, H, n, td, sh: H / n, P, x0: s.x - bw / 2, y0: s.y - bd / 2, x1: s.x + bw / 2, y1: s.y + bd / 2 };
}

/** Symbole d'escalier au plan : volée, marches, flèche de montée (rond au départ, pointe à l'arrivée).
    mode : '' | 'sel' | 'ghost' | 'up' (arrivée vue du niveau du dessus, en pointillés). */
export function stairSvg(s, u, mode = '') {
  const g = stairOf(s), k = mode === 'up' ? '#5b4330' : '#5b4330', w = g.x1 - g.x0, h = g.y1 - g.y0;
  if (mode === 'up') return `<g pointer-events="none"><rect x="${g.x0}" y="${g.y0}" width="${w}" height="${h}" fill="#fff" fill-opacity=".25" stroke="${k}" stroke-width="${1.4 * u}" stroke-dasharray="${5 * u} ${4 * u}"/><path d="M${g.x0} ${g.y0}L${g.x1} ${g.y1}M${g.x1} ${g.y0}L${g.x0} ${g.y1}" stroke="${k}" stroke-opacity=".35" stroke-width="${u}"/></g>`;
  let o = `<g${mode === 'ghost' ? ' opacity=".55" pointer-events="none"' : ` data-item="${esc(s.id)}" style="cursor:${S.tool === 'select' ? 'move' : 'inherit'}"`}>`;
  if (mode === 'sel') o += `<rect x="${g.x0}" y="${g.y0}" width="${w}" height="${h}" fill="none" stroke="var(--acc)" stroke-width="${6 * u}"/>`;
  o += `<rect x="${g.x0}" y="${g.y0}" width="${w}" height="${h}" fill="#f4ead9" stroke="${k}" stroke-width="${1.8 * u}"/>`;
  for (let i = 1; i < g.n; i++) { const [a, b] = g.P(i * g.td, -g.fw / 2), [c, d] = g.P(i * g.td, g.fw / 2); o += `<path d="M${a} ${b}L${c} ${d}" stroke="${k}" stroke-opacity=".6" stroke-width="${u}"/>` }
  const e = g.L - g.td * .35, hh = Math.min(g.fw * .28, .18), [sx, sy] = g.P(g.td * .5, 0), [ex, ey] = g.P(e, 0), [bx, by] = g.P(e - hh, -hh * .6), [cx, cy] = g.P(e - hh, hh * .6);
  o += `<path d="M${sx} ${sy}L${ex} ${ey}M${bx} ${by}L${ex} ${ey}L${cx} ${cy}" fill="none" stroke="${k}" stroke-width="${2 * u}" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${sx}" cy="${sy}" r="${Math.min(.06, g.fw * .08)}" fill="${k}"/>`;
  if (mode === 'sel') {
    const ft = 13 * u;
    o += `<text x="${(g.x0 + g.x1) / 2}" y="${g.y0 - 9 * u}" text-anchor="middle" font-size="${ft}" font-weight="700" fill="var(--acc)" stroke="var(--paper)" stroke-width="${4 * u}" paint-order="stroke">${mm(w)}</text><text transform="translate(${g.x0 - 9 * u} ${(g.y0 + g.y1) / 2}) rotate(-90)" text-anchor="middle" font-size="${ft}" font-weight="700" fill="var(--acc)" stroke="var(--paper)" stroke-width="${4 * u}" paint-order="stroke">${mm(h)}</text>`;
  }
  return o + '</g>';
}

export const selItem = () => S.v.k === 'item' && C.items && C.items[S.v.id] ? S.v.id : null;
/** Éléments d'un niveau, plus l'arrivée des escaliers du niveau du dessous. `ghost` : calque. */
/** part : 'base' (escaliers), 'struct' (poutres, poteaux, dessinés après les ouvertures), sinon tout. */
export function itemsSvg(lid, u, ghost, part = '') {
  let o = '';
  const dn = lvlBelow(lid); if (dn && !ghost && part !== 'struct') for (const s of stairsOf(dn.id)) o += stairSvg(s, u, 'up');
  const sel = selItem();
  // escaliers d'abord, structure par-dessus (une poutre passe au-dessus de tout)
  for (const s0 of [...itemsOf(lid)].filter((s) => part === 'base' ? !isStruct(s) : part === 'struct' ? isStruct(s) : true).sort((a, b) => +isStruct(a) - +isStruct(b))) {
    const s = !ghost && V.drag && V.drag.mode === 'imove' && V.drag.id === s0.id ? V.drag.r : !ghost && V.drag && V.drag.mode === 'side' && V.drag.is && V.drag.is[s0.id] || s0, D = isStruct(s) ? structSvg : stairSvg;
    o += ghost ? `<g pointer-events="none" opacity=".5">${D(s, u, 'ghost')}</g>` : D(s, u, s.id === sel ? 'sel' : '');
  }
  return o;
}
/** Aperçu de l'outil Escalier, sous le curseur. */
export const stairGhost = (u) => S.tool === 'stair' && S.hov && S.hov.k === 'stair' && !V.drag ? stairSvg({ ...newStair(S.hov), id: '_g' }, u, 'ghost') : '';

/** Bords d'accroche : murs et côtés des pièces du niveau. */
function lines(lid) {
  const X = [], Y = [];
  for (const r of roomsOf(lid)) for (const sd of axSides(r)) (sd.dir === 'h' ? Y : X).push(sd.line);
  for (const w of wallsOf(lid)) {
    const t = (+w.t || .07) / 2;
    if (Math.abs(w.a[0] - w.b[0]) < .002) X.push(w.a[0] - t, w.a[0] + t);
    if (Math.abs(w.a[1] - w.b[1]) < .002) Y.push(w.a[1] - t, w.a[1] + t);
  }
  return { X, Y };
}
/** Centre accroché au centimètre ; les bords de l'escalier se collent aux murs et aux pièces proches. */
export function snapItem(s, c, u) {
  const g = stairOf({ ...s, x: c.x, y: c.y }), tol = 12 * u, { X, Y } = lines(s.lvl);
  const best = (vs, a, b) => { let m = null, md = tol; for (const v of vs) for (const e of [a, b]) { const d = v - e; if (Math.abs(d) < md) { md = Math.abs(d); m = d } } return m };
  const dx = best(X, g.x0, g.x1), dy = best(Y, g.y0, g.y1);
  return { x: dx !== null ? r3(c.x + dx) : r3(Math.round(c.x * 100) / 100), y: dy !== null ? r3(c.y + dy) : r3(Math.round(c.y * 100) / 100) };
}
/** Escalier par défaut : 90 cm de large, marches de 24 cm de giron. */
export function newStair(c) {
  const s = { lvl: S.lvl, kind: 'escalier', x: c.x, y: c.y, w: .9, rot: 0 }, n = Math.max(3, Math.round(rise(S.lvl) / .19));
  return { ...s, l: r3(n * .24) };
}
export function hoverItem(p, u) { const s = newStair(p), q = snapItem(s, p, u); S.hov = { k: 'stair', x: q.x, y: q.y } }
export function placeItem(p, u) {
  const s = newStair(p), q = snapItem(s, p, u), id = uid('i');
  S.hov = null; S.sel = null; S.selO = null; S.selW = null; S.v = { k: 'item', id };
  commit('Escalier posé', () => put('items', { ...s, ...q, id }));
}

const nm = s => isStruct(s) ? structName(s) : 'Escalier';
export function delItem(id) { const s = C.items[id]; if (!s) return; if (S.v.k === 'item') S.v = { k: 'home' }; if (isStr(s) && keepAsDemol(s)) { commit(`${nm(s)} : à déposer (en jaune)`, () => put('items', { ...s, ph: 'demol' })); return } commit(`${nm(s)} supprimé${s.kind === 'poutre' && !/^IP|^HE/.test(nm(s)) ? 'e' : ''}`, () => del('items', id)) }
export function rotItem(id, to) { const s = C.items[id]; if (!s || !isStair(s)) return; const r = to === undefined ? (normRot(s.rot) + 90) % 360 : normRot(to); if (r !== normRot(s.rot)) commit('Escalier tourné', () => put('items', { ...s, rot: r })) }
export function moveItem(id, dx, dy) { const s = C.items[id]; if (s) commit('', () => put('items', isStruct(s) ? sMove(s, dx, dy) : { ...s, x: r3(s.x + dx), y: r3(s.y + dy) }), { g: id, say: moved(`${nm(s)} déplacé${s.kind === 'poutre' && !/^IP|^HE/.test(nm(s)) ? 'e' : ''}`) }) }

export function iDragStart(id, p, end) { const s = C.items[id]; return s ? { mode: 'imove', id, o: { ...s }, r: { ...s }, p, end, moved: false } : null }
export function iDragMove(d, p, u) {
  if (!d.moved && !d.end && Math.hypot(p.x - d.p.x, p.y - d.p.y) < .04) return; d.moved = true;
  if (isStruct(d.o)) {
    sDrag(d, p, u); const r = d.r;
    // poteau, poutre : centre ou bouts alignés sur les repères et les cotes
    if (d.end) { const q = r[d.end], s = alignBox(d.o.lvl, q[0], q[0], q[1], q[1], 12 * u); if (s.dx || s.dy) d.r = { ...r, [d.end]: [r3(q[0] + s.dx), r3(q[1] + s.dy)] } }
    else { const P = r.kind === 'poteau' ? [[r.x, r.y]] : [r.a, r.b], X = P.map(q => q[0]), Y = P.map(q => q[1]), s = alignBox(d.o.lvl, Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y), 12 * u); if (s.dx || s.dy) d.r = sMove(r, s.dx, s.dy) }
    return }
  const raw = { x: d.o.x + p.x - d.p.x, y: d.o.y + p.y - d.p.y }, q = snapItem(d.o, raw, u);
  // escalier : un bord ou le milieu s'aligne sur un repère ou un bout de cote, en priorité sur le calage aux murs
  { const g = stairOf({ ...d.o, ...raw }), s = alignBox(d.o.lvl, g.x0, g.x1, g.y0, g.y1, 12 * u), a = V.algn || {};
    if (a.x != null) q.x = r3(raw.x + s.dx); if (a.y != null) q.y = r3(raw.y + s.dy);
    if (a.x == null && a.y == null) { const h = stairOf({ ...d.o, ...q }), t = alignBox(d.o.lvl, h.x0, h.x1, h.y0, h.y1, 12 * u); q.x = r3(q.x + t.dx); q.y = r3(q.y + t.dy) } }
  d.r = { ...d.r, ...q };
}
export function iDragEnd(d) { const s = C.items[d.id], no = s && d.moved && s.kind === 'poutre' && beamRule(d.r); if (no) { toast(no, false); renderAll(); return } if (s && d.moved && JSON.stringify(d.r) !== JSON.stringify(s)) commit(`${nm(s)} déplacé${s.kind === 'poutre' && !/^IP|^HE/.test(nm(s)) ? 'e' : ''}`, () => put('items', isStruct(s) ? d.r : { ...s, x: d.r.x, y: d.r.y })); else renderAll() }

const ARW = { 270: ['↑', 'vers le haut du plan'], 0: ['→', 'vers la droite'], 90: ['↓', 'vers le bas du plan'], 180: ['←', 'vers la gauche'] };
export function vItem(s) {
  if (isStruct(s)) return vStruct(s);
  const g = stairOf(s), up = lvlAbove(s.lvl), cm = v => Math.round(v * 100);
  return `${back('Plan')}<p class="kick">${esc(lvlName(s.lvl))} · élément</p><h2>Escalier</h2>
  <p class="lead">${up ? `Monte au niveau « ${esc(up.n)} »` : 'Pas de niveau au-dessus : il monte sous le plafond'} · ${g.n} marches de ${cm(g.sh)} cm</p>
  <div class="pills">${pillL('Sens de montée', 'irot', [270, 0, 90, 180].map(r => [String(r), ARW[r][0] + ' Monte ' + ARW[r][1]]), String(g.rot))}</div>
  <div class="fg">
   <label>Largeur<span class="uin"><input class="f" type="number" step="${ust()}" min="${toU(.4)}" max="${toU(3)}" inputmode="decimal" data-if="w" value="${toU(g.fw)}"><i>${unit()}</i></span></label>
   <label>Longueur au sol<span class="uin"><input class="f" type="number" step="${ust()}" min="${toU(.5)}" max="${toU(12)}" inputmode="decimal" data-if="l" value="${toU(g.L)}"><i>${unit()}</i></span></label>
  </div>
  <p class="note">Giron${tip('giron')} (profondeur d'une marche) : ${cm(g.td)} cm.${g.td < .21 ? ' C\'est court : un escalier confortable a des marches de 24 à 28 cm, allongez-le si la place le permet.' : ''} Glissez l'escalier pour le déplacer : il se colle aux murs. La touche R le fait tourner.${up ? ` Son arrivée est dessinée en pointillés sur le plan du niveau « ${esc(up.n)} ».` : ''}</p>
  <button class="del" data-idel="${esc(s.id)}">Supprimer cet escalier</button>`;
}

export function init() {
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-irot],[data-idel]'); if (!b || S.ro) return; const d = b.dataset, id = selItem();
    if (d.idel) { delItem(d.idel); return }
    if (d.irot !== undefined && id) rotItem(id, +d.irot);
  });
  document.addEventListener('change', e => {
    const el = e.target, k = el.dataset && el.dataset.if, id = selItem(); if (!k || !id || S.ro) return; const s = C.items[id];
    const v = fromU(el.value); if (!isFinite(v)) { sheet(); return }
    const lim = k === 'w' ? [.4, 3] : [.5, 12];
    commit('Escalier modifié', () => put('items', { ...s, [k]: r3(Math.min(lim[1], Math.max(lim[0], v))) }));
  });
}
