// @ts-nocheck
/* Plan de toiture (onglet Plan, bouton « Toit » au-dessus des niveaux) et dessin du plan de toiture imprimé.
   La toiture se dessine en « pans de toit » : des rectangles posés sur la maison, chacun avec sa forme
   (2 pans, 4 pans, appentis, toit plat), son sens, sa pente, son débord, sa couverture et son état.
   Plusieurs pans dans des sens différents (maison en L, pignon en avancée, appentis) se croisent comme
   de vrais toits : les façades, la coupe, la 3D et le plan de toiture du dossier en découlent.
   - Sélection : toucher un pan ; glisser pour le déplacer, poignées pour le redimensionner (aimantées aux murs).
   - « + Pan de toit » : tracer un rectangle. « + Fenêtre de toit » : toucher un pan.
   Tant qu'on n'a rien modifié, les pans sont déduits de la maison (roof.ts, autoSecs). */
import { S, esc, elevs, levels, meta, roomsOf, rpts, uid, toU, fromU, unit, ust } from './state';
import { commit, put } from './save';
import { PH_COL, newPh, phase, pillL } from './phase';
import { RMATS, RTEI, RSHUT, rwColIn, matCol, matTxt, roofTeis, secMatP, secTeiP, RTYPES, RWIN, ROOFLIVE, atticH, baseZ, topLevel, mainSec, panAt, roofCfg, roofChanges, roofDrawn, roofGeom, roofSecs, roofWins, toPan, winCorners, fromPan, winDims, winLabel, winPos, winMove, zOn } from './roof';
import { OCOL, OGLZ, OMAT } from './openings';
import { newCond } from './suppose';
import { show } from './display';
import { champTip, tip } from './gloss';
import { pl } from './typo';
import { crumb } from './panels';
import { NET } from './plomb';
import { quitterDossier } from './retour-dossier';

const saveR = (v, msg = '') => { const M = meta(); commit(msg, () => put('meta', { ...M, id: 'house', roof: { ...(M.roof || {}), ...v } })) };
const WPH = { garde: 'Existante', neuf: 'À créer', demol: 'À supprimer' };
/** « Au milieu » ou « 1,20 m vers le haut du plan ». */
const ridTxt = (f, W, d) => { const e = (f - .5) * W; return Math.abs(e) < .03 ? 'au milieu' : `${Math.abs(e).toFixed(2).replace('.', ',')} m vers ${d === 'x' ? (e < 0 ? 'le haut du plan' : 'le bas du plan') : (e < 0 ? 'la gauche' : 'la droite')}` };
const fz = v => (+v).toFixed(2).replace('.', ',') + ' m';
const SPH = { garde: 'Existant', neuf: 'À créer', demol: 'À supprimer' };
let ADD = null, SEL = null, SELS = null, dr = null, MES = null, SELD = null, HOV = null;
const sheet = () => import('./panels').then(m => m.sheet());
const plan = () => import('./plan').then(m => m.drawPlan());
const tools = () => import('./tools').then(m => m.toolsUI());
const both = () => { plan(); sheet(); tools() };
/** Pans de toit modifiables : à la première modification, les pans déduits sont enregistrés. */
/** Sens du faîtage figé : couper ou agrandir un toit ne le fait plus tourner. */
const dirOf = x => (x.dir || 'auto') !== 'auto' ? x.dir : (x.x1 - x.x0) >= (x.y1 - x.y0) ? 'x' : 'y';
const editable = () => (ROOFLIVE.secs || roofSecs()).map(x => roofDrawn() || x.type !== '2p' ? { ...x } : { ...x, dir: dirOf(x) });
const saveSecs = (L, msg) => saveR({ secs: L }, msg);
const secById = id => (ROOFLIVE.secs || roofSecs()).find(x => x.id === id);
const hidden = () => phase() === 'projet' ? 'demol' : 'neuf';

/** Résumé d'une ligne. */
export function roofSummary() {
  const SC = roofSecs().filter(x => x.ph !== 'demol'), c = roofCfg(), n = c.win.length, ch = roofChanges(), m = mainSec();
  const forme = SC.length > 1 ? `${SC.length} toits` : m ? RTYPES[m.type] + (m.type !== 'plat' ? ' ' + m.pente + '°' : '') : '';
  const mat = m ? matTxt(m.mat, m.tei).toLowerCase() + (ch.mat ? ' → ' + matTxt(secMatP(ch.matS[0]), secTeiP(ch.matS[0])).toLowerCase() : '') : '';
  return [forme, mat, n ? `${n} fenêtre${n > 1 ? 's' : ''} de toit${ch.neuf.length ? ` (${ch.neuf.length} à créer)` : ''}` : ''].filter(Boolean).join(' · ');
}
const secLine = x => [RTYPES[x.type]?.replace(/ \(.*\)/, ''), x.type !== 'plat' ? x.pente + '°' : '', (x.ph === 'garde' && phase() === 'projet' ? matTxt(secMatP(x), secTeiP(x)) : matTxt(x.mat, x.tei)).toLowerCase()].filter(Boolean).join(' · ');

/** Flèches de pente (vers le bas) et angle, au centre de chaque pan. */
function arrows(G, q, col, fs, halo = '') {
  let o = '';
  for (const pn of G.pans) { if (!pn.deg) continue;
    const c = pn.P.reduce((a, p) => [a[0] + p[0] / pn.P.length, a[1] + p[1] / pn.P.length], [0, 0]), L = 1.1, dx = -pn.D[0], dy = -pn.D[1], b = [c[0] + dx * L, c[1] + dy * L], a0 = [c[0] - dx * L * .3, c[1] - dy * L * .3];
    o += `<line x1="${a0[0]}" y1="${a0[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${col}" stroke-width="${.3 * q}"/><path d="M${b[0] + dx * .25} ${b[1] + dy * .25}L${b[0] - dy * .14} ${b[1] + dx * .14}L${b[0] + dy * .14} ${b[1] - dx * .14}Z" fill="${col}"/>`;
    o += `<text x="${a0[0] - dy * .35}" y="${a0[1] + dx * .35 + fs * .35}" font-family="Helvetica, Arial, sans-serif" font-size="${fs}" text-anchor="middle" fill="${col}"${halo}>${pn.deg}°</text>`;
  }
  return o;
}
/** Vue de dessus de la toiture, en mètres du plan (plan de toiture imprimé). */
export function roofTop(G, wins, q) {
  let o = '';
  const path = P => 'M' + P.map(p => p[0] + ' ' + p[1]).join('L') + 'Z';
  for (const pn of G.pans) o += `<path d="${path(pn.P)}" fill="#f1f1f1" stroke="#000" stroke-width="${.5 * q}"/>`;
  o += arrows(G, q, '#000', 2.8 * q);
  for (const w of wins) {
    const cs = winCorners(G, w); if (!cs) continue;
    o += `<path d="${path(cs)}" fill="#9aa4ae" fill-opacity=".9" stroke="#000" stroke-width="${.4 * q}"${w.ph === 'demol' ? ` stroke-dasharray="${1.2 * q} ${.8 * q}"` : ''}/>`;
    const c = cs.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]); o += `<text x="${c[0]}" y="${c[1] - .7}" font-family="Helvetica, Arial, sans-serif" font-size="${2.6 * q}" text-anchor="middle">${winLabel(w, '×')}${w.ph === 'neuf' ? ' créée' : w.ph === 'demol' ? ' à supprimer' : ''}</text>`;
  }
  return o;
}

// ------------------------------------------------------------------ dessin sur le plan
/** Le plan dessiné sous le toit : chargé à la première ouverture de la toiture, pour ne pas alourdir le démarrage. */
let PST = null, pst = null;
const sousToit = () => { PST || (pst ||= import('./plan-sous-toit').then(m => { PST = m; if (S.roofEd) plan() }, e => { pst = null; console.warn('Plan sous le toit non chargé', e) })); return PST };
/** Couleur du toit sur le plan : ses traits se distinguent des murs, dessinés en noir dessous. */
const TOIT = '#1d4fb8';
/** Le plan de toiture dans la zone du plan (u : mètres par pixel). */
export function roofEdSvg(u) {
  let o = '';
  const path = P => 'M' + P.map(p => p[0] + ' ' + p[1]).join('L') + 'Z';
  // la maison dessous : le plan dessiné, avec ses vrais murs
  try { o += sousToit()?.planSousToit(u) || '' } catch (e) { console.warn('Plan sous le toit impossible', e) }
  const G = roofGeom();
  if (G) {
    o += `<g pointer-events="none">${G.pans.map(pn => `<path d="${path(pn.P)}" fill="${pn.col}" fill-opacity=".32" stroke="${TOIT}" stroke-width="${2 * u}" stroke-linejoin="round"/>`).join('')}`;
    o += arrows(G, 6.7 * u, TOIT, Math.max(13 * u, .26), ` font-weight="700" paint-order="stroke" stroke="#fff" stroke-opacity=".9" stroke-width="${3.5 * u}"`) + '</g>';
  }
  try { o += PST?.nomsSousToit(u) || '' } catch (e) {}
  // zones de sélection (les petits pans par-dessus les grands)
  const SC = (ROOFLIVE.secs || roofSecs()).filter(x => x.ph !== hidden());
  for (const x of SC.slice().sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0)))
    o += `<rect data-rsec="${esc(x.id)}" x="${x.x0}" y="${x.y0}" width="${x.x1 - x.x0}" height="${x.y1 - x.y0}" fill="transparent" stroke="${x.ph === 'neuf' ? PH_COL.neuf : TOIT}" stroke-opacity="${x.ph === 'neuf' ? .95 : .7}" stroke-width="${(x.ph === 'neuf' ? 2 : 1.2) * u}" stroke-dasharray="${6 * u} ${4 * u}" style="cursor:${ADD ? 'crosshair' : 'move'}"/>`;
  if (G) for (const w0 of roofWins()) {
    const w = dr && dr.k === 'win' && dr.id === w0.id && dr.w ? { ...w0, ...dr.w } : w0, cs = winCorners(G, w); if (!cs) continue; const sel = SEL === w.id;
    o += `<path d="${path(cs)}" fill="${PH_COL[w.ph || 'garde'] || '#888'}" fill-opacity=".95" stroke="${sel ? 'var(--acc)' : '#fff'}" stroke-width="${(sel ? 3 : 1.2) * u}"${w.ph === 'demol' ? ` stroke-dasharray="${4 * u} ${3 * u}"` : ''} data-rwin="${w.id}" style="cursor:grab"/>`;
  }
  // pan sélectionné : contour et poignées
  const s = SELS && SC.find(x => x.id === SELS);
  if (s) {
    o += `<rect x="${s.x0}" y="${s.y0}" width="${s.x1 - s.x0}" height="${s.y1 - s.y0}" fill="none" stroke="var(--acc)" stroke-width="${2.5 * u}" pointer-events="none"/>`;
    const hs = 11 * u, mx = (s.x0 + s.x1) / 2, my = (s.y0 + s.y1) / 2;
    for (const [h, x, y] of [['x0y0', s.x0, s.y0], ['x1y0', s.x1, s.y0], ['x1y1', s.x1, s.y1], ['x0y1', s.x0, s.y1], ['y0', mx, s.y0], ['x1', s.x1, my], ['y1', mx, s.y1], ['x0', s.x0, my]])
      o += `<rect data-rh="${h}" x="${x - hs / 2}" y="${y - hs / 2}" width="${hs}" height="${hs}" rx="${2 * u}" fill="#fff" stroke="var(--acc)" stroke-width="${2 * u}" style="cursor:${h.length > 2 ? (h === 'x0y0' || h === 'x1y1' ? 'nwse' : 'nesw') : h[0] === 'x' ? 'ew' : 'ns'}-resize"/>`;
  }
  // cotes : dimensions des pans, position de la fenêtre sélectionnée, mesure du Mètre
  if (ADD !== 'sec') for (const x of s ? [s] : SC.length > 1 || !G ? [] : SC) o += secDims(x, u);
  const wsel = G && (dr && dr.k === 'win' && dr.w ? { ...roofCfg().win.find(z => z.id === dr.id), ...dr.w } : SEL && roofCfg().win.find(z => z.id === SEL));
  if (wsel) o += winDimsSvg(G, wsel, u);
  if (show('cotes')) o += dimsSvg(G, u);
  if (MES && MES.a) o += mesSvg(G, u);
  else if (ADD === 'mes' && HOV) o += snapRing(HOV, u);
  // ligne d'alignement : la fenêtre de toit glissée tombe sur une cote (bord ou milieu)
  if (dr && dr.k === 'win' && dr.al) { const vb = document.getElementById('plan').viewBox.baseVal, st = `stroke="var(--acc)" stroke-width="${1.4 * u}" stroke-dasharray="${5 * u} ${4 * u}" pointer-events="none"`;
    if (dr.al.x != null) o += `<line x1="${dr.al.x}" y1="${vb.y}" x2="${dr.al.x}" y2="${vb.y + vb.height}" ${st}/>`;
    if (dr.al.y != null) o += `<line x1="${vb.x}" y1="${dr.al.y}" x2="${vb.x + vb.width}" y2="${dr.al.y}" ${st}/>` }
  if (dr && dr.k === 'new' && dr.r) { const r = dr.r; o += `<rect x="${r.x0}" y="${r.y0}" width="${r.x1 - r.x0}" height="${r.y1 - r.y0}" fill="var(--acc)" fill-opacity=".12" stroke="var(--acc)" stroke-width="${2 * u}" stroke-dasharray="${6 * u} ${4 * u}" pointer-events="none"/>` }
  return o;
}
const fm = v => (Math.round(v * 100) / 100).toFixed(2).replace('.', ',') + ' m';
/** Ligne de cote entre a et b (plan, en m), texte t au milieu ; u : mètres par pixel. */
function dimL(a, b, t, u, col = 'var(--acc)') {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < .02) return '';
  const ux = dx / L, uy = dy / L, n = [-uy, ux], k = 4.5 * u, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let an = Math.atan2(dy, dx) * 180 / Math.PI; if (an > 90) an -= 180; if (an < -90) an += 180;
  const tick = P => `<line x1="${P[0] - (ux + n[0]) * k}" y1="${P[1] - (uy + n[1]) * k}" x2="${P[0] + (ux + n[0]) * k}" y2="${P[1] + (uy + n[1]) * k}" stroke="${col}" stroke-width="${1.8 * u}"/>`;
  const fs = 12 * u, tw = t.length * fs * .55;
  return `<g pointer-events="none"><line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${col}" stroke-width="${1.3 * u}"/>${tick(a)}${tick(b)}`
    + `<g transform="translate(${m[0]} ${m[1]}) rotate(${an})"><rect x="${-tw / 2 - 4 * u}" y="${-fs * 1.05 - 5 * u}" width="${tw + 8 * u}" height="${fs * 1.35}" rx="${3 * u}" fill="#fff" fill-opacity=".92"/><text x="0" y="${-5 * u - fs * .2}" font-size="${fs}" font-weight="650" text-anchor="middle" fill="${col}">${esc(t)}</text></g></g>`;
}
/** Cotes d'un pan de toit : largeur et profondeur (aux murs), à l'extérieur du débord. */
function secDims(x, u) {
  const d = (+x.deb || 0) + 22 * u, e = (p, q) => `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="var(--acc)" stroke-width="${.8 * u}" stroke-opacity=".6" pointer-events="none"/>`;
  return e([x.x0, x.y0], [x.x0, x.y0 - d - 4 * u]) + e([x.x1, x.y0], [x.x1, x.y0 - d - 4 * u]) + dimL([x.x0, x.y0 - d], [x.x1, x.y0 - d], fm(x.x1 - x.x0), u)
    + e([x.x1, x.y0], [x.x1 + d + 4 * u, x.y0]) + e([x.x1, x.y1], [x.x1 + d + 4 * u, x.y1]) + dimL([x.x1 + d, x.y0], [x.x1 + d, x.y1], fm(x.y1 - x.y0), u);
}
/** Cotes d'une fenêtre de toit, en vraie grandeur le long de la pente : égout, faîtage, rives. */
function winDimsSvg(G, w, u) {
  const P = winPos(G, w); if (!P) return ''; const pn = P.pn, pt = (a, b) => { const q = fromPan(pn, a, b); return [q[0], q[1]] };
  const [a, b] = P.sp, lo = w.u - P.ww / 2, hi = w.u + P.ww / 2;
  return dimL(pt(w.u, P.v0), pt(w.u, w.v - P.wh / 2), fm(P.eave), u) + dimL(pt(w.u, w.v + P.wh / 2), pt(w.u, P.v1), fm(P.ridge), u)
    + dimL(pt(a, w.v), pt(lo, w.v), fm(lo - a), u) + dimL(pt(hi, w.v), pt(b, w.v), fm(b - hi), u);
}
/** Accroches du Mètre sur le plan de toiture : coins et bords des pans, des fenêtres, de la maison. */
/** Point du Mètre : accroches, et depuis le premier point, verrou horizontal / vertical (Maj : angle libre). */
function mesPt(x, y, t, free, from = MES && MES.a && !MES.done ? MES.a : null, skip = null) {
  const a = from, v = snapV([x, y], t * 1.6, skip); if (v) return v; // un point déjà tracé (bout de cote, coin) passe avant le verrou d'axe
  if (!a || free) return mesSnap(x, y, t, skip);
  const dx = x - a[0], dy = y - a[1], ang = Math.abs(Math.atan2(dy, dx) * 180 / Math.PI) % 90; if (Math.hypot(dx, dy) < t || (ang > 8 && ang < 82)) return mesSnap(x, y, t, skip);
  const h = Math.abs(dx) >= Math.abs(dy), q = mesSnap(h ? x : a[0], h ? a[1] : y, t, skip);
  // on garde l'axe : seule la coordonnée libre profite de l'accroche
  return h ? [q[0], a[1]] : [a[0], q[1]];
}
/** Contours qui accrochent le Mètre : pans, fenêtres, pans dessinés, maison, et les cotes déjà posées (bouts et traits). */
function snapPolys(skip) {
  const G = roofGeom(), polys = [];
  if (G) { for (const pn of G.pans) polys.push(pn.P.map(p => [p[0], p[1]])); for (const w of roofWins()) { const cs = winCorners(G, w); if (cs) polys.push(cs.map(p => [p[0], p[1]])) } }
  for (const z of (ROOFLIVE.secs || roofSecs())) polys.push([[z.x0, z.y0], [z.x1, z.y0], [z.x1, z.y1], [z.x0, z.y1]]);
  try { polys.push(...(PST?.mursSousToit() || [])) } catch (e) {}
  for (const d of liveDims()) if (d.id !== skip) polys.push([d.a, d.b]);
  return polys;
}
/** Sommet le plus proche (ou null). */
function snapV(p, t, skip) { let best = null, bd = t * .9; for (const P of snapPolys(skip)) for (const q of P) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = [q[0], q[1]] } } return best }
/** Accroche par axe : x du trait vertical le plus proche, y du trait horizontal le plus proche (angles de murs et de toit, croisements). */
function axisSnap(p, t, skip) {
  let x = null, y = null, bx = t, by = t;
  for (const P of snapPolys(skip)) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length];
    if (Math.abs(a[0] - b[0]) < 1e-4 && p[1] >= Math.min(a[1], b[1]) - t && p[1] <= Math.max(a[1], b[1]) + t) { const d = Math.abs(p[0] - a[0]); if (d < bx) { bx = d; x = a[0] } }
    if (Math.abs(a[1] - b[1]) < 1e-4 && p[0] >= Math.min(a[0], b[0]) - t && p[0] <= Math.max(a[0], b[0]) + t) { const d = Math.abs(p[1] - a[1]); if (d < by) { by = d; y = a[1] } } }
  return { x, y, dx: x == null ? null : x - p[0], dy: y == null ? null : y - p[1] };
}
/** Accroche la plus proche d'un point (coin en priorité, sinon trait : murs de façade en pointillés, bords du toit, fenêtres, cotes), ou null. */
function snapAny(p, t, skip) {
  const v = snapV(p, t, skip); if (v) return v; let best = null, bd = t;
  for (const P of snapPolys(skip)) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; if (L2 < 1e-6) continue;
    const k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)), q = [a[0] + k * dx, a[1] + k * dy], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = q } }
  return best;
}
function mesSnap(x, y, t, skip = null) {
  const polys = snapPolys(skip); let best = snapV([x, y], t, skip), bd = t * .8; if (best) return best;
  { const A = axisSnap([x, y], t, skip); if (A.x != null && A.y != null) return [A.x, A.y] }
  for (const P of polys) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; if (L2 < 1e-6) continue;
    const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)), q = [a[0] + k * dx, a[1] + k * dy], d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = q } }
  return best || [Math.round(x * 100) / 100, Math.round(y * 100) / 100];
}
/** Mesure du Mètre : longueur en plan et, sur un même pan, en vraie grandeur le long du toit. */
function mesLen(G, a, b) {
  const dp = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!G) return { dp, dr: null };
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], pa = panAt(G, ...m); if (!pa || !(pa.t > 1e-3)) return { dp, dr: null };
  const ins = q => { const e = .02, c = [q[0] + (m[0] - q[0]) * e, q[1] + (m[1] - q[1]) * e]; return panAt(G, ...c) === pa };
  if (!ins(a) || !ins(b)) return { dp, dr: null };
  return { dp, dr: Math.hypot(dp, zOn(pa, ...b) - zOn(pa, ...a)) };
}
/** Texte de la mesure en cours : vraie grandeur sur un même pan, et en plan. */
function mesTxt(G, a, b) { const L = mesLen(G, a, b); return L.dr != null && Math.abs(L.dr - L.dp) > .005 ? `${fm(L.dr)} sur le toit · ${fm(L.dp)} en plan` : fm(L.dp) }
/** Une cote du toit : trait, deux points et étiquette au milieu (cotes gardées) ou au bout (mesure en cours). */
function mesDraw(a, b, t, u, col, atEnd) {
  const dot = p => `<circle cx="${p[0]}" cy="${p[1]}" r="${3.5 * u}" fill="#fff" stroke="${col}" stroke-width="${2 * u}"/>`;
  const fs = 12 * u, tw = t.length * fs * .47 + 12 * u, m = atEnd ? b : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], bx = atEnd ? m[0] + 10 * u : m[0] - tw / 2, by = atEnd ? m[1] - 10 * u - fs * 1.5 : m[1] - fs * .75;
  return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#fff" stroke-width="${4 * u}" stroke-linecap="round" opacity=".8"/><line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${col}" stroke-width="${2 * u}"${atEnd ? ` stroke-dasharray="${7 * u} ${4 * u}"` : ''}/>${dot(a)}${dot(b)}`
    + `<rect x="${bx}" y="${by}" width="${tw}" height="${fs * 1.5}" rx="${4 * u}" fill="${col}"/><text x="${bx + 6 * u}" y="${by + fs * 1.08}" font-size="${fs}" font-weight="650" fill="#fff">${esc(t)}</text>`;
}
const rdims = () => (roofCfg().dims || []).filter(d => d && d.a && d.b);
/** Cotes avec celle qu'on fait glisser à sa place provisoire. */
const liveDims = () => rdims().map(d => dr && dr.k === 'dim' && dr.id === d.id && dr.n ? { ...d, ...dr.n } : d);
const r3p = p => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000];
/** Cotes gardées sur la vue toit (sélectionnables). */
function dimsSvg(G, u) {
  return liveDims().map(d => { const on = d.id === SELD || (dr && dr.k === 'dim' && dr.id === d.id), h = p => on ? `<circle cx="${p[0]}" cy="${p[1]}" r="${6 * u}" fill="#fff" stroke="var(--acc)" stroke-width="${2.5 * u}" style="cursor:move"/>` : '';
    return `<g data-rdim="${esc(d.id)}" style="cursor:${ADD ? 'crosshair' : 'move'}">${mesDraw(d.a, d.b, mesTxt(G, d.a, d.b), u, on ? 'var(--acc)' : '#1d4fb8', false)}<line x1="${d.a[0]}" y1="${d.a[1]}" x2="${d.b[0]}" y2="${d.b[1]}" stroke="transparent" stroke-width="${14 * u}"/>${h(d.a)}${h(d.b)}</g>` }).join('');
}
/** Mesure terminée : gardée comme cote du toit. */
function keepMes(a, b) { if (Math.hypot(b[0] - a[0], b[1] - a[1]) < .01) return; saveR({ dims: [...rdims(), { id: uid('rd'), a: r3p(a), b: r3p(b) }] }, 'Cote ajoutée') }
/** Cercle d'accroche : le Mètre est pris sur un point déjà tracé. */
function snapRing(p, u) { return `<circle cx="${p[0]}" cy="${p[1]}" r="${9 * u}" fill="#2f6fd6" fill-opacity=".15" stroke="#2f6fd6" stroke-width="${1.5 * u}" pointer-events="none"/>` }
function mesSvg(G, u) {
  const { a, b } = MES, col = '#2f6fd6'; if (!b) return `<circle cx="${a[0]}" cy="${a[1]}" r="${4 * u}" fill="#fff" stroke="${col}" stroke-width="${2 * u}" pointer-events="none"/>`;
  const onV = !MES.typed && snapPolys(null).some(P => P.some(q => Math.abs(q[0] - b[0]) < 1e-6 && Math.abs(q[1] - b[1]) < 1e-6));
  return (onV ? snapRing(b, u) : '') + `<g pointer-events="none">${mesDraw(a, b, MES.typed ? `→ ${MES.typed} ${unit()}` : mesTxt(G, a, b), u, col, true)}</g>`;
}
/** Barre du Mètre (comme sur le plan) : saisie de la distance pendant une mesure. */
export function roofOkp() {
  if (SELD && ADD !== 'mes' && !S.ro) { const d = rdims().find(x => x.id === SELD); if (d) { const L = mesLen(roofGeom(), d.a, d.b), v = L.dr != null && Math.abs(L.dr - L.dp) > .005 ? L.dr : L.dp; return `<div class="tz-okp"><div class="grp wk mtg" role="group" aria-label="Cote"><label class="wlen" title="Nouvelle longueur puis Entrée"><input data-rdlen type="text" inputmode="decimal" enterkeyhint="done" value="${String(toU(v)).replace('.', ',')}" aria-label="Longueur de la cote" autocomplete="off"><span>${unit()}</span></label><span class="mtn">${L.dr != null && Math.abs(L.dr - L.dp) > .005 ? 'sur le toit · ' + fm(L.dp) + ' en plan' : 'Longueur'}</span><button data-rddel>Supprimer</button></div></div>` } }
  if (ADD !== 'mes') return '';
  const on = MES && MES.a && !MES.done, G = roofGeom();
  return `<div class="tz-okp"><div class="grp wk mtg" role="group" aria-label="Mètre">${on ? `<label class="wlen" title="Tapez la distance puis Entrée"><input data-rmlen type="text" inputmode="decimal" enterkeyhint="done" placeholder="${String(toU(1.2)).replace('.', ',')}" aria-label="Distance" autocomplete="off"><span>${unit()}</span></label><span class="mtn">Distance : tapez la valeur, Entrée</span>`
    : `<span class="mtn">${rdims().length ? pl(rdims().length, 'cote') + ' sur le toit' : 'Touchez le premier point'}</span>${rdims().length && !S.ro ? '<button data-rdundo>Retirer la dernière</button><button data-rdclear>Tout effacer</button>' : ''}`}</div></div>`;
}
/** Outils de la barre du bas en mode toiture. */
export function roofDock() {
  if (S.ro) return '';
  return `<div class="grp" role="group" aria-label="Toiture"><button data-radd="" aria-pressed="${!ADD}" title="Sélectionner, déplacer, redimensionner">Sélection</button><button data-radd="sec" aria-pressed="${ADD === 'sec'}" title="Tracer un rectangle de toit">+ Toit</button><button data-radd="win" aria-pressed="${ADD === 'win'}" title="Toucher un pan pour poser une fenêtre de toit">+ Fenêtre de toit</button><button data-radd="mes" aria-pressed="${ADD === 'mes'}" title="Mesurer sur le toit : longueur en plan et en vraie grandeur le long de la pente">Mètre</button></div>`;
}
export function roofHint() {
  return ADD === 'sec' ? 'Tracez le rectangle couvert par ce toit : il s\'aimante aux murs. Faîtage, pente et sens se règlent ensuite dans le panneau.'
    : ADD === 'win' ? 'Touchez un pan du toit pour y poser une fenêtre de toit.'
    : ADD === 'mes' ? 'Mètre : deux points, calé sur les axes (Maj : libre). Ou tapez une longueur puis Entrée.'
    : 'Plan de toiture : touchez un toit pour le régler, glissez-le ou tirez ses poignées. Un toit par partie de la maison (corps principal, aile, appentis).';
}
export const roofBtn = () => `<div class="lvr roofr"><button data-roofed aria-pressed="${!!S.roofEd}" title="Plan de toiture : formes, pentes, fenêtres de toit">Toit</button><span class="lvc"></span></div>`;

let FROM = ''; // « dossier » si l'on vient du Dossier : le retour y ramène (audit passe 5, NO3)
export const roofFrom = () => FROM;
/** Le plan de toiture est-il affiché, avec son panneau ? */
export const enToiture = () => !!S.roofEd && S.mode === 'plan' && !NET() && ['home', 'roof', 'room'].includes(S.v.k);
/** Entrer dans le plan de toiture (depuis le Plan ou le Dossier). */
export function enterRoof(from = '') {
  FROM = from;
  const L = levels().filter(l => roomsOf(l.id).some(r => r.type !== 'exterieur')), top = L[L.length - 1];
  S.roofEd = true; S.layer = 'archi'; S.tool = 'pan'; if (top) S.lvl = top.id; S.sel = null; S.selO = null; S.v = { k: 'roof' }; ADD = null;
  import('./panels').then(m => m.renderAll());
}
export function exitRoof() { if (!S.roofEd) return; S.roofEd = false; FROM = ''; S.tool = 'select'; ADD = null; SEL = null; SELS = null; MES = null; SELD = null; if (S.v.k === 'roof') S.v = { k: 'home' } }

// ------------------------------------------------------------------ panneau
const TY = () => Object.entries(RTYPES);
/** Champ de longueur dans l'unité choisie. */
const lin = (attrs, v, mn = 0) => `<span class="uin"><input class="f" type="number" inputmode="decimal" step="${ust()}" min="${toU(mn)}" ${attrs} value="${toU(v)}"><i>${unit()}</i></span>`;
/** Réglages d'une fenêtre de toit : taille du commerce ou sur mesure, position cotée sur le pan. */
function winEd(w) {
  const G = roofGeom(), P = G && winPos(G, w), [cw, ch] = winDims(w);
  const sizes = [...Object.keys(RWIN).map(k => ['sz:' + k, k.replace('x', ' × ') + ' cm']), ['sz:sur', 'Sur mesure']];
  return `<div class="rse"><div class="rseh"><b>Fenêtre de toit ${winLabel(w)} cm</b><button class="lnk" data-rwsel>Fermer</button></div>
  <div class="pills">${pillL('Taille', 'rfw', sizes, 'sz:' + (w.sz || '78x98'))}</div>
  ${w.sz === 'sur' ? `<div class="fg"><label>Largeur${lin('data-rfwn="cw"', cw, .3)}</label><label>Hauteur (le long de la pente)${lin('data-rfwn="ch"', ch, .3)}</label></div>` : '<p class="note" style="margin:0 0 8px">Tailles courantes des fenêtres de toit (largeur × hauteur, en cm). Pour une autre taille, choisissez « Sur mesure ».</p>'}
  <p class="ntl" style="margin-top:10px">Menuiserie</p>
  <div class="pills">${pillL('Matériau', 'rfw', Object.entries(OMAT).map(([k, n]) => ['mat:' + k, n]), 'mat:' + (w.mat || ''))}${pillL('Vitrage', 'rfw', Object.entries(OGLZ).map(([k, n]) => ['glz:' + k, n]), 'glz:' + (w.glz || ''))}</div>
  <div class="pills">${pillL('Teinte intérieure', 'rfw', [['col:', 'Selon le matériau (' + ((OCOL.find(c => c[0] === rwColIn({ ...w, col: '' })) || [])[1] || '') + ')'], ...OCOL.map(c => ['col:' + c[0], c[1], c[2]])], 'col:' + (w.col || ''))}${pillL('Habillage extérieur', 'rfw', [['colE:', 'Gris terre d\'ombre (standard)'], ...OCOL.map(c => ['colE:' + c[0], c[1], c[2]])], 'colE:' + (w.colE || ''))}</div>
  <div class="pills">${pillL('Occultation', 'rfw', Object.entries(RSHUT).map(([k, n]) => ['shut:' + k, n]), 'shut:' + (w.shut || ''))}${w.shut && w.shut !== 'aucun' ? pillL('Teinte', 'rfw', [['colV:', 'Comme l\'habillage'], ...OCOL.map(c => ['colV:' + c[0], c[1], c[2]])], 'colV:' + (w.colV || '')) : ''}</div>
  ${P ? `<p class="ntl" style="margin-top:10px">Position sur le pan <small>(vraie grandeur, le long du toit)</small></p>
  <div class="fg">${champTip('egout', `<label>Depuis l'égout${lin('data-rfwp="eave"', P.eave)}</label>`)}${champTip('faitage', `<label>Jusqu'au faîtage${lin('data-rfwp="ridge"', P.ridge)}</label>`)}
  ${champTip('rive', `<label>Depuis la rive gauche${lin('data-rfwp="left"', P.left)}</label>`)}<label>Depuis la rive droite${lin('data-rfwp="right"', P.right)}</label></div>
  <p class="note" style="margin:4px 0 8px">Gauche et droite vues de face, depuis le bas de la pente. L'égout est le bord bas du toit, débord compris. Les cotes s'affichent sur le plan.</p>` : ''}
  <div class="pills">${pillL('État', 'rfw', Object.entries(WPH).map(([k, n]) => ['ph:' + k, n, PH_COL[k]]), 'ph:' + (w.ph || 'garde'))}</div><button class="lnk dz" data-rfwdel>Supprimer cette fenêtre de toit</button></div>`;
}
/** Dessus du dernier niveau habité (là où commenceraient les combles). */
const baseZ0 = () => { const t = topLevel(); return t ? (elevs()[t.id] ?? 0) + (+t.h || 2.5) + .2 : 0 };
/** Crée le niveau des combles et une pièce « Combles » sur l'emprise du dernier niveau. */
function makeAttic() {
  const t = topLevel(), G = roofGeom(); if (!t || !G) return; const P = roomsOf(t.id).filter(r => r.type !== 'exterieur').flatMap(rpts); if (!P.length) return;
  const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys), L = levels(), id = uid('l'), rid = uid('r');
  // sans muret : le toit reste où il est (il monte seulement de l'épaisseur du plancher)
  const h = Math.max(1.5, Math.round((G.top - G.th - baseZ0() + .2) * 20) / 20);
  S.lvl = id; S.roofEd = false; S.sel = null; S.v = { k: 'room', id: rid };
  commit('Combles créés', () => { put('levels', { id, n: 'Combles', h, o: L[L.length - 1].o + 1, ground: false });
    put('rooms', { id: rid, lvl: id, n: 'Combles', type: 'combles', cmb: 'able', lo: 0, ...newCond(), notes: '', floor: '', ph: newPh(), x, y, w: Math.round((Math.max(...xs) - x) * 100) / 100, d: Math.round((Math.max(...ys) - y) * 100) / 100 }) });
  both();
}
const LOW = { auto: ['Automatique (adossé)', 'auto', false], n: ['En haut du plan', 'x', false], s: ['En bas du plan', 'x', true], w: ['À gauche', 'y', false], e: ['À droite', 'y', true] };
const lowOf = x => (x.dir || 'auto') === 'auto' ? 'auto' : x.dir === 'x' ? (x.flip ? 's' : 'n') : (x.flip ? 'e' : 'w');
export function vRoofEd() {
  const ro = S.ro, SC = roofSecs(), s = SELS && SC.find(x => x.id === SELS), w = SEL && roofCfg().win.find(x => x.id === SEL), mats = Object.entries(RMATS).filter(([k, v]) => !v[2] || (s && (s.mat === k || s.matP === k))).map(([k, [n, h]]) => [k, n, h]), teis = (k, key, none) => roofTeis(k).length ? pillL(key === 'tei' ? 'Teinte' : 'Teinte après travaux', 'rsf', [[key + ':', none], ...roofTeis(k).map(t => [key + ':' + t, RTEI[t][0], RTEI[t][1]])], key + ':' + ((s && s[key]) || '')) : '', pj = phase() === 'projet';
  const row = x => `<button class="rsr${x.id === SELS ? ' on' : ''}" data-rsel="${esc(x.id)}"><i style="background:${matCol(x.mat, x.tei)}"></i><span><b>${esc(x.n || 'Toit')}</b><small>${esc(secLine(x))}</small></span>${x.ph !== 'garde' ? `<em style="--c:${PH_COL[x.ph]}">${SPH[x.ph]}</em>` : ''}</button>`;
  let ed = '';
  if (s) {
    const f = (k, v) => `${k}:${v}`;
    ed = `<div class="rse"><div class="rseh"><input class="f" data-rsn value="${esc(s.n || '')}" placeholder="Nom du toit (ex. : aile nord)" aria-label="Nom du toit"${ro ? ' disabled' : ''}><button class="lnk" data-rsel="">Fermer</button></div>
    <div class="pills">${pillL('Forme', 'rsf', TY().map(([k, n]) => [f('type', k), n]), f('type', s.type))}
    ${s.type === '2p' ? pillL('Faîtage' + tip('faitage'), 'rsf', [['dir:auto', 'Dans la longueur'], ['dir:x', 'Gauche – droite'], ['dir:y', 'Haut – bas']], f('dir', s.dir || 'auto')) : ''}
    ${s.type === '1p' ? pillL('Bas de la pente', 'rsf', Object.entries(LOW).map(([k, [n]]) => [f('low', k), n]), f('low', lowOf(s))) : ''}
    ${pillL('État', 'rsf', Object.entries(SPH).map(([k, n]) => [f('ph', k), n, PH_COL[k]]), f('ph', s.ph || 'garde'))}</div>
    ${s.type === '2p' ? (() => { const d = dirOf(s), W = d === 'x' ? s.y1 - s.y0 : s.x1 - s.x0, f = s.rid != null && s.rid !== '' ? +s.rid : .5; return `<label class="rfr"><span>Position du faîtage <b data-rfl="rid">${ridTxt(f, W, d)}</b></span><input type="range" min=".15" max=".85" step=".01" value="${f}" data-rss="rid" data-w="${W}" data-d="${d}"${ro ? ' disabled' : ''}></label>` })() : ''}
    ${s.type !== 'plat' ? `<label class="rfr"><span>${s.type === '2p' && s.rid != null && Math.abs(+s.rid - .5) > .005 ? 'Pente du côté court' : 'Pente'} <b data-rfl="pente">${s.pente}°</b></span><input type="range" min="3" max="60" step="1" value="${s.pente}" data-rss="pente"${ro ? ' disabled' : ''}></label>
    <label class="rfr"><span>Débord <b data-rfl="deb">${String(s.deb).replace('.', ',')} m</b></span><input type="range" min="0" max="1" step=".05" value="${s.deb}" data-rss="deb"${ro ? ' disabled' : ''}></label>
    ${(() => { const za = Math.round(baseZ(s) * 20) / 20, z = s.zb != null && s.zb !== '' ? +s.zb : za; return `<label class="rfr"><span>Base du toit <b data-rfl="zb">${fz(z)}</b>${s.zb != null && s.zb !== '' && !ro ? ' <button class="lnk" data-rszauto>Automatique</button>' : ' <small>automatique</small>'}</span><input type="range" min="${Math.max(.5, za - 3).toFixed(2)}" max="${(za + 4).toFixed(2)}" step=".05" value="${z}" data-rss="zb"${ro ? ' disabled' : ''}></label><p class="note" style="margin:-4px 0 0">Hauteur des murs sous ce toit, depuis le sol du rez-de-chaussée. Montez-la pour un volume plus haut que le reste (longère, grange) : le mur qui dépasse se dessine sur les façades.</p>` })()}` : ''}
    <div class="pills">${s.ph === 'neuf' ? pillL('Couverture', 'rsf', mats.map(([k, n, h]) => [f('mat', k), n, h]), f('mat', s.mat)) + teis(s.mat, 'tei', 'Non précisée') : pillL('Couverture existante', 'rsf', mats.map(([k, n, h]) => [f('mat', k), n, h]), f('mat', s.mat)) + teis(s.mat, 'tei', 'Non précisée') + pillL('Après travaux', 'rsf', [['matP:', 'Inchangée'], ...mats.map(([k, n, h]) => [f('matP', k), n, h])], f('matP', s.matP || '')) + teis(secMatP(s), 'teiP', s.matP && s.matP !== s.mat ? 'Non précisée' : 'Inchangée')}</div>
    ${RMATS[s.mat]?.[2] ? '<p class="note" style="margin:4px 0 0">Précisez la forme de la tuile (plate, canal, romane, mécanique…) : c\'est ce que la mairie demande.</p>' : ''}
    ${ro ? '' : `<button class="lnk dz" data-rsdel>${pj && s.ph === 'garde' ? 'Démolir ce toit' : 'Supprimer ce toit'}</button>`}</div>`;
  }
  const wed = w && !ro ? winEd(w) : '';
  const G = roofGeom(), noAttic = !ro && G && G.top - G.th - baseZ0() > 1.2 && !levels().some(l => atticH(l) != null);
  return `${crumb(FROM ? 'Dossier' : 'Plan', 'Toiture')}<p class="kick">Plan · ${pj ? 'après travaux' : 'aujourd\'hui'}</p><h2>Toiture</h2>
  <p class="lead">Dessinez un toit pour chaque partie de la maison (corps principal, aile, extension), avec sa forme et sa pente. Les façades, la coupe, la 3D et le dossier de mairie suivent.</p>
  ${noAttic ? `<div class="rse"><div class="rseh"><b>Combles</b></div><p class="note" style="margin:0 0 8px">Sous ce toit, il y a ${fz(G.top - G.th - baseZ0())} au faîtage. Créez le niveau des combles : hauteurs et surfaces de plus de 1,80 m seront calculées d'après la toiture.</p><button class="b p" data-rattic>Créer les combles</button></div>` : ''}
  ${wed}${ed}
  <p class="ntl" style="margin-top:16px">Toits de la maison</p><div class="rsl">${SC.filter(x => x.ph !== hidden()).map(row).join('')}</div>
  ${ro ? '' : `<div class="insb"><button class="b${ADD === 'sec' ? ' p' : ''}" data-radd="sec">+ Toit</button><button class="b${ADD === 'win' ? ' p' : ''}" data-radd="win">+ Fenêtre de toit</button></div>`}
  <p class="note">${roofDrawn() ? 'Pour une maison en L ou une avancée, dessinez un toit par aile : ils se croisent comme dans la réalité.' : 'Toits déduits de la maison (corps principal et extensions). Modifiez-les librement.'}${pj ? '' : ' Choisissez « Après travaux » pour dessiner les toits à créer.'}</p>
  ${roofDrawn() && !ro ? '<button class="lnk" data-rreset>Revenir aux toits déduits de la maison</button>' : ''}`;
}

// ------------------------------------------------------------------ aimantation
function snapLists(skip) {
  const xs = [], ys = [];
  for (const p of PST?.coinsSousToit() || []) { xs.push(p[0]); ys.push(p[1]) }
  for (const x of (ROOFLIVE.secs || roofSecs())) if (x.id !== skip) { xs.push(x.x0, x.x1); ys.push(x.y0, x.y1) }
  return { xs, ys };
}
const r2 = v => Math.round(v * 100) / 100;
function sn(v, list, tol) { let b = null, bd = tol; for (const c of list) { const d = Math.abs(c - v); if (d < bd) { bd = d; b = c } } return b != null ? r2(b) : r2(v) }
const tolU = (e = null) => { const svg = document.getElementById('plan'), vb = svg.viewBox.baseVal; return (e && e.pointerType === 'touch' ? 22 : 12) * vb.width / Math.max(1, svg.clientWidth) };
const at = e => { const svg = document.getElementById('plan'), pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const r = pt.matrixTransform(svg.getScreenCTM().inverse()); return [r.x, r.y] };

export function init() {
  const pl = document.getElementById('plan');
  pl.addEventListener('pointerdown', e => {
    if (!S.roofEd || S.mode !== 'plan' || S.ro || e.button !== 0) return;
    const [x, y] = at(e), stop = () => { e.stopImmediatePropagation(); e.preventDefault(); try { pl.setPointerCapture(e.pointerId) } catch (_) {} };
    const dEl = !ADD && e.target.closest('[data-rdim]');
    if (dEl) { stop(); const d = rdims().find(z => z.id === dEl.dataset.rdim); if (!d) return; const t = tolU(), end = Math.hypot(x - d.a[0], y - d.a[1]) < t ? 'a' : Math.hypot(x - d.b[0], y - d.b[1]) < t ? 'b' : null;
      dr = { k: 'dim', id: d.id, end, p0: [x, y], o: { a: d.a, b: d.b }, t, moved: false }; SEL = null; SELS = null; return }
    if (SELD && !ADD) { SELD = null; plan(); tools() }
    if (ADD === 'mes') { stop(); const q = mesPt(x, y, tolU(e), e.shiftKey); HOV = null; if (!MES || !MES.a) MES = { a: q, b: null }; else { keepMes(MES.a, q); MES = null } both(); return }
    if (ADD === 'sec') { stop(); const L = snapLists(), t = tolU(), p = [sn(x, L.xs, t), sn(y, L.ys, t)]; dr = { k: 'new', a: p, L, t, r: null }; return }
    if (ADD === 'win') { const G = roofGeom(), pn = G && panAt(G, x, y); if (!pn) return; stop(); const [u, v] = toPan(pn, x, y), id = uid('rw'); saveR({ win: [...roofCfg().win, { id, r: pn.r, pan: pn.li, u: r2(u), v: r2(v), sz: '78x98', ph: newPh() }] }, 'Fenêtre de toit ajoutée'); ADD = null; SEL = id; SELS = null; S.v = { k: 'roof' }; both(); return }
    const h = e.target.closest('[data-rh]');
    if (h && SELS) { stop(); dr = { k: 'rs', id: SELS, h: h.dataset.rh, o: editable().find(x => x.id === SELS), L: snapLists(SELS), t: tolU() }; return }
    const wEl = e.target.closest('[data-rwin]');
    if (wEl) { stop(); dr = { k: 'win', id: wEl.dataset.rwin, x0: x, y0: y, el: wEl, moved: false }; return }
    const sEl = e.target.closest('[data-rsec]');
    if (sEl) { stop(); const id = sEl.dataset.rsec, was = SELS === id && !SEL; /* au doigt, un pan se sélectionne avant de se glisser (Q13) */ if (SELS !== id || SEL) { SELS = id; SEL = null; S.v = { k: 'roof' }; sheet() } dr = { k: 'mv', id, a: [x, y], o: editable().find(x => x.id === id), L: snapLists(id), t: tolU(), moved: false }; if (e.pointerType !== 'mouse' && !was) dr = null; plan(); return }
    if (SELS || SEL) { SELS = null; SEL = null; sheet(); plan() }
  }, true);
  document.addEventListener('pointermove', e => {
    if (!dr && ADD === 'mes' && MES && MES.a && !MES.done && S.roofEd && e.target.closest && e.target.closest('#plan')) { const [x, y] = at(e); MES.b = mesPt(x, y, tolU(e), e.shiftKey); plan(); return }
    if (!dr && ADD === 'mes' && S.roofEd && (!MES || !MES.a)) { const inP = e.target.closest && e.target.closest('#plan'), h = inP ? (([x, y]) => snapV([x, y], tolU(e) * 1.6))(at(e)) : null; if (String(h) !== String(HOV)) { HOV = h; plan() } }
    if (!dr) return; const [x, y] = at(e);
    if (dr.k === 'new') { const p = [sn(x, dr.L.xs, dr.t), sn(y, dr.L.ys, dr.t)], a = dr.a; dr.r = { x0: Math.min(a[0], p[0]), x1: Math.max(a[0], p[0]), y0: Math.min(a[1], p[1]), y1: Math.max(a[1], p[1]) }; plan(); return }
    if (dr.k === 'dim') {
      if (!dr.moved && Math.hypot(x - dr.p0[0], y - dr.p0[1]) < dr.t * .5) return; dr.moved = true; const o = dr.o;
      if (dr.end) { const other = dr.end === 'a' ? o.b : o.a, q = r3p(mesPt(x, y, dr.t, e.shiftKey, other, dr.id)); dr.n = dr.end === 'a' ? { a: q, b: o.b } : { a: o.a, b: q } }
      else { let dx = x - dr.p0[0], dy = y - dr.p0[1]; const na = [o.a[0] + dx, o.a[1] + dy], nb = [o.b[0] + dx, o.b[1] + dy];
        // chaque axe s'accroche à part : x sur un mur ou un bord vertical, y sur un horizontal (dans un angle, les deux), coins compris
        let cx = null, cy = null;
        for (const q of [na, nb]) { const v = snapV(q, dr.t, dr.id), A = axisSnap(q, dr.t, dr.id), ex = v ? v[0] - q[0] : A.dx, ey = v ? v[1] - q[1] : A.dy;
          if (ex != null && (cx == null || Math.abs(ex) < Math.abs(cx))) cx = ex; if (ey != null && (cy == null || Math.abs(ey) < Math.abs(cy))) cy = ey }
        if (cx == null && cy == null) { const c = [[na, snapAny(na, dr.t, dr.id)], [nb, snapAny(nb, dr.t, dr.id)]].filter(z => z[1]).sort((u, v) => Math.hypot(u[1][0] - u[0][0], u[1][1] - u[0][1]) - Math.hypot(v[1][0] - v[0][0], v[1][1] - v[0][1]))[0]; if (c) { cx = c[1][0] - c[0][0]; cy = c[1][1] - c[0][1] } }
        dx += cx || 0; dy += cy || 0;
        dr.n = { a: r3p([o.a[0] + dx, o.a[1] + dy]), b: r3p([o.b[0] + dx, o.b[1] + dy]) } }
      plan(); return
    }
    if (dr.k === 'win') {
      if (!dr.moved && Math.hypot(x - dr.x0, y - dr.y0) < .15) return; dr.moved = true;
      const G = roofGeom(); if (!G) return; const w0 = roofCfg().win.find(z => z.id === dr.id); if (!w0) return;
      // on garde la prise : la fenêtre suit le doigt sans sauter sous le curseur
      if (!dr.off) { const cs0 = winCorners(G, w0), c0 = cs0 ? [(cs0[0][0] + cs0[2][0]) / 2, (cs0[0][1] + cs0[2][1]) / 2] : [dr.x0, dr.y0]; dr.off = [c0[0] - dr.x0, c0[1] - dr.y0] }
      const place = c => { const pn = panAt(G, c[0], c[1]); if (!pn) return null; const [u, v] = toPan(pn, c[0], c[1]); return { r: pn.r, pan: pn.li, u, v } };
      let c = [x + dr.off[0], y + dr.off[1]], wp = place(c); if (!wp) return;
      // accroche sur les cotes du Mètre (bouts et traits) : bords ou milieu de la fenêtre, axe par axe
      const cs = winCorners(G, { ...w0, ...wp }); if (cs) {
        const X = cs.map(q => q[0]), Y = cs.map(q => q[1]), wx = [Math.min(...X), Math.max(...X), (Math.min(...X) + Math.max(...X)) / 2], wy = [Math.min(...Y), Math.max(...Y), (Math.min(...Y) + Math.max(...Y)) / 2];
        const tx = [], ty = []; if (show('cotes')) for (const d of liveDims()) { tx.push(d.a[0], d.b[0]); ty.push(d.a[1], d.b[1]) }
        const best = (ws, ts) => { let k = null, bd = tolU(e) * 1.2; for (const w of ws) for (const t of ts) { const dd = Math.abs(t - w); if (dd < bd) { bd = dd; k = { d: t - w, t } } } return k };
        const kx = best(wx, tx), ky = best(wy, ty); dr.al = null;
        if (kx || ky) { const c2 = [c[0] + (kx ? kx.d : 0), c[1] + (ky ? ky.d : 0)], w2 = place(c2); if (w2) { wp = w2; dr.al = { x: kx ? kx.t : null, y: ky ? ky.t : null } } }
      }
      dr.w = { r: wp.r, pan: wp.pan, u: Math.round(wp.u * 1000) / 1000, v: Math.round(wp.v * 1000) / 1000 }; plan(); return
    }
    const o = dr.o, L = dr.L, t = dr.t; let n = { ...o };
    if (dr.k === 'mv') {
      const dx = x - dr.a[0], dy = y - dr.a[1]; if (!dr.moved && Math.hypot(dx, dy) < t * .6) return; dr.moved = true;
      const w = o.x1 - o.x0, d = o.y1 - o.y0; let nx = o.x0 + dx, ny = o.y0 + dy;
      const a = sn(nx, L.xs, t), b = sn(nx + w, L.xs, t); nx = a !== r2(nx) ? a : b !== r2(nx + w) ? b - w : r2(nx);
      const c = sn(ny, L.ys, t), f = sn(ny + d, L.ys, t); ny = c !== r2(ny) ? c : f !== r2(ny + d) ? f - d : r2(ny);
      n = { ...o, x0: r2(nx), x1: r2(nx + w), y0: r2(ny), y1: r2(ny + d) };
    } else {
      dr.moved = true; const h = dr.h;
      if (h.includes('x0')) n.x0 = Math.min(sn(x, L.xs, t), o.x1 - .5); if (h.includes('x1')) n.x1 = Math.max(sn(x, L.xs, t), o.x0 + .5);
      if (h.includes('y0')) n.y0 = Math.min(sn(y, L.ys, t), o.y1 - .5); if (h.includes('y1')) n.y1 = Math.max(sn(y, L.ys, t), o.y0 + .5);
    }
    ROOFLIVE.secs = (ROOFLIVE.secs || editable()).map(z => z.id === dr.id ? n : z); plan();
  });
  document.addEventListener('pointerup', () => {
    if (!dr) return; const d = dr; dr = null;
    if (d.k === 'new') {
      const r = d.r; if (r && r.x1 - r.x0 >= .5 && r.y1 - r.y0 >= .5) {
        const m = mainSec(), L = editable(), id = uid('rs');
        L.push({ id, n: 'Toit ' + (L.length + 1), ...r, type: '2p', dir: m && m.type === '2p' ? dirOf(m) : 'auto', flip: false, pente: m && m.type !== 'plat' ? m.pente : 40, deb: m ? m.deb : .3, mat: m ? (m.matP || m.mat) : 'ardoise', matP: '', ph: newPh() });
        saveSecs(L, 'Toit ajouté'); SELS = id; SEL = null; ADD = null; S.v = { k: 'roof' };
      }
      both(); return
    }
    if (d.k === 'dim') { if (d.moved && d.n) saveR({ dims: rdims().map(z => z.id === d.id ? { ...z, ...d.n } : z) }, d.end ? 'Cote allongée' : 'Cote déplacée'); SELD = d.id; S.v = { k: 'roof' }; both(); return }
    if (d.k === 'win') { if (d.moved && d.w) saveR({ win: roofCfg().win.map(x => x.id === d.id ? { ...x, ...d.w } : x) }, 'Fenêtre de toit déplacée'); SEL = d.id; SELS = null; S.v = { k: 'roof' }; both(); return }
    if (d.moved && ROOFLIVE.secs) saveSecs(ROOFLIVE.secs, d.k === 'mv' ? 'Toit déplacé' : 'Toit redimensionné');
    ROOFLIVE.secs = null; both();
  });
  // geste interrompu par le système, ou Échap : le toit reprend sa place (audit passe 4, Q10)
  const drop = () => { if (!dr) return false; dr = null; ROOFLIVE.secs = null; both(); return true };
  document.addEventListener('pointercancel', drop);
  addEventListener('keydown', e => { if (e.key === 'Escape' && drop()) { e.preventDefault(); e.stopImmediatePropagation() } }, true);
  // clics : boutons du panneau et de la barre
  document.addEventListener('click', e => {
    if (e.target.closest('[data-roofed]')) { if (S.roofEd) { exitRoof(); import('./panels').then(m => m.renderAll()) } else enterRoof(); return }
    const rg = e.target.closest('[data-roofgo]'); if (rg) { quitterDossier(rg, '[data-roofgo]'); import('./nav').then(m => { m.go('plan'); enterRoof('dossier') }); return }
    if (S.ro) return;
    const ad = e.target.closest('[data-radd]'); if (ad) { const v = ad.dataset.radd || null; ADD = ADD === v ? null : v; MES = null; HOV = null; if (ADD) { SEL = null; SELS = null } S.v = { k: 'roof' }; both(); return }
    const rs = e.target.closest('[data-rsel]'); if (rs) { SELS = rs.dataset.rsel || null; SEL = null; S.v = { k: 'roof' }; both(); return }
    if (e.target.closest('[data-rwsel]')) { SEL = null; both(); return }
    const p = e.target.closest('[data-rsf]'); if (p && !p.matches('.pill') && SELS) {
      const [k, v] = p.dataset.rsf.split(':'); let patch = { [k]: v };
      if (k === 'low') { const [, dir, flip] = LOW[v]; patch = { dir, flip } }
      if (k === 'type') { const s = secById(SELS); patch.dir = 'auto'; patch.flip = false; if (v === '1p' && s.pente > 25) patch.pente = 15; if ((v === '2p' || v === '4p') && s.pente < 20) patch.pente = 40 }
      if (k === 'ph' && v === 'neuf') { patch.matP = ''; patch.teiP = '' }
      { const s0 = secById(SELS); if (k === 'mat' && !roofTeis(v).includes(s0.tei)) patch.tei = ''; if (k === 'matP' && !roofTeis(v || s0.mat).includes(s0.teiP)) patch.teiP = '' }
      saveSecs(editable().map(x => x.id === SELS ? { ...x, ...patch } : x), 'Toit modifié'); both(); return
    }
    if (e.target.closest('[data-rsdel]') && SELS) {
      const s = secById(SELS), keep = phase() === 'projet' && s.ph === 'garde';
      const L = keep ? editable().map(x => x.id === SELS ? { ...x, ph: 'demol' } : x) : editable().filter(x => x.id !== SELS);
      const M = meta(), W = roofCfg().win; commit(keep ? 'Toit à démolir' : 'Toit supprimé', () => put('meta', { ...M, id: 'house', roof: { ...(M.roof || {}), secs: L, win: keep ? W : W.filter(w => (w.r || 'main') !== SELS) } }));
      SELS = null; both(); return
    }
    if (e.target.closest('[data-rszauto]') && SELS) { saveSecs(editable().map(x => { if (x.id !== SELS) return x; const y = { ...x }; delete y.zb; return y }), 'Base du toit automatique'); both(); return }
    if (e.target.closest('[data-rattic]')) { makeAttic(); return }
    if (e.target.closest('[data-rdundo]')) { saveR({ dims: rdims().slice(0, -1) }, 'Dernière cote retirée'); both(); return }
    if (e.target.closest('[data-rdclear]')) { saveR({ dims: [] }, 'Cotes du toit effacées'); SELD = null; both(); return }
    if (e.target.closest('[data-rddel]') && SELD) { saveR({ dims: rdims().filter(d => d.id !== SELD) }, 'Cote supprimée'); SELD = null; both(); return }
    if (e.target.closest('[data-rreset]')) { const M = meta(), R = { ...(M.roof || {}) }; delete R.secs; commit('Toiture recalculée', () => put('meta', { ...M, id: 'house', roof: R })); SELS = null; both(); return }
    const w = e.target.closest('[data-rfw]'); if (w && !w.matches('.pill') && SEL) { const [k, v] = w.dataset.rfw.split(':'); saveR({ win: roofCfg().win.map(x => { if (x.id !== SEL) return x; const y = { ...x, [k]: v }; if (k === 'sz' && v === 'sur' && !x.cw) { const [a, b] = winDims(x); y.cw = a; y.ch = b } return y }) }, 'Fenêtre de toit modifiée'); both(); return }
    if (e.target.closest('[data-rfwdel]') && SEL) { saveR({ win: roofCfg().win.filter(x => x.id !== SEL) }, 'Fenêtre de toit supprimée'); SEL = null; both(); return }
  });
  document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.rss; if (!k) return; const l = document.querySelector(`[data-rfl="${k}"]`); if (l) l.textContent = k === 'pente' ? e.target.value + '°' : k === 'zb' ? fz(e.target.value) : k === 'rid' ? ridTxt(+e.target.value, +e.target.dataset.w, e.target.dataset.d) : String(e.target.value).replace('.', ',') + ' m'; if (SELS) { ROOFLIVE.secs = editable().map(x => x.id === SELS ? { ...x, [k]: +e.target.value } : x); plan() } });
  // saisie de la distance du Mètre : aperçu en direct, Entrée pour poser
  document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.rmlen !== undefined && MES) { MES.typed = e.target.value; plan() } });
  document.addEventListener('keydown', e => {
    const t = e.target; if (!t.dataset || t.dataset.rdlen === undefined || !SELD) return; e.stopPropagation(); if (e.key !== 'Enter') return; e.preventDefault();
    const d = rdims().find(z => z.id === SELD), v = fromU(t.value); if (!d || !(v > 0)) return; const dp = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]); if (dp < 1e-3) return;
    const L = mesLen(roofGeom(), d.a, d.b), k = L.dr != null && L.dr > 0 ? dp / L.dr : 1, n = v * k;
    saveR({ dims: rdims().map(z => z.id === SELD ? { ...z, b: r3p([d.a[0] + (d.b[0] - d.a[0]) / dp * n, d.a[1] + (d.b[1] - d.a[1]) / dp * n]) } : z) }, 'Longueur de la cote'); both();
  }, true);
  document.addEventListener('keydown', e => {
    const t = e.target; if (!t.dataset || t.dataset.rmlen === undefined) return; e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); MES = null; both(); return }
    if (e.key !== 'Enter' || !MES || !MES.a || !MES.b) return; e.preventDefault();
    const v = fromU(t.value), a = MES.a, b = MES.b, dp = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (isFinite(v) && v > 0 && dp > 1e-3) { const L = mesLen(roofGeom(), a, b), k = L.dr != null && L.dr > 0 ? dp / L.dr : 1, d = v * k; keepMes(a, [Math.round((a[0] + (b[0] - a[0]) / dp * d) * 1000) / 1000, Math.round((a[1] + (b[1] - a[1]) / dp * d) * 1000) / 1000]); MES = null }
    else MES.typed = '';
    both();
  }, true);
  document.addEventListener('change', e => {
    const d = e.target.dataset || {};
    if (d.rss && SELS && !S.ro) { const L = editable(); ROOFLIVE.secs = null; saveSecs(L.map(x => x.id === SELS ? { ...x, [d.rss]: +e.target.value } : x), 'Toit modifié'); both(); return }
    if ((d.rfwn || d.rfwp) && SEL && !S.ro) {
      const v = fromU(e.target.value), W = roofCfg().win, w = W.find(x => x.id === SEL); if (!w || !isFinite(v)) { sheet(); return }
      let patch;
      if (d.rfwn) patch = { [d.rfwn]: Math.min(2.5, Math.max(.3, v)) };
      else { const G = roofGeom(); patch = G && winMove(G, w, d.rfwp, Math.max(0, v)); if (!patch) { sheet(); return } }
      saveR({ win: W.map(x => x.id === SEL ? { ...x, ...patch } : x) }, d.rfwn ? 'Fenêtre de toit sur mesure' : 'Fenêtre de toit placée'); both(); return
    }
    if (d.rsn !== undefined && SELS && !S.ro) { saveSecs(editable().map(x => x.id === SELS ? { ...x, n: e.target.value.trim().slice(0, 40) } : x), 'Toit renommé'); sheet() }
  });
  document.addEventListener('keydown', e => {
    if (!S.roofEd || S.mode !== 'plan' || S.ro || (e.target.closest && e.target.closest('input,textarea,select'))) return;
    if (ADD === 'mes' && MES && MES.a && !MES.done && /^[0-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) { const inp = document.querySelector('[data-rmlen]'); if (inp) { e.preventDefault(); e.stopImmediatePropagation(); inp.value = e.key; inp.focus(); MES.typed = e.key; plan() } return }
    if (e.key === 'Escape' && (ADD || SELS || SEL || SELD)) { MES = null; SELD = null; ADD = null; SELS = null; SEL = null; both(); e.stopImmediatePropagation(); return }
    if (document.activeElement !== pl) return; // Suppr n'agit que si le plan a le focus (audit passe 4, Q14)
    if ((e.key === 'Delete' || e.key === 'Backspace') && SELD && !SELS && !SEL) { e.preventDefault(); e.stopImmediatePropagation(); saveR({ dims: rdims().filter(d => d.id !== SELD) }, 'Cote supprimée'); SELD = null; both(); return }
    if ((e.key === 'Delete' || e.key === 'Backspace') && (SELS || SEL)) { e.preventDefault(); e.stopImmediatePropagation(); document.querySelector(SEL ? '[data-rfwdel]' : '[data-rsdel]')?.click() }
  }, true);
}
