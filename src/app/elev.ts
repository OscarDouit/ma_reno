// @ts-nocheck
/* Façades (élévations) et coupe, dessinées depuis le modèle de la maison (niveaux, murs dans leur épaisseur,
   baies, escaliers, toit à deux pans de la vue 3D). Coordonnées en mètres : h horizontal, et y = -z (altitude).
   Conventions : altitudes relatives au plancher du rez-de-chaussée (±0,00), éléments coupés hachurés,
   éléments vus en trait, parties enterrées en tirets. */
import { C, esc, elevs, levels, roomsOf, rpts } from './state';
import { wallModel, wallShift, netPts } from './thick';
import { OK, opens } from './openings';
import { wallsOf, WT } from './walls';
import { isStair, itemsOf, stairOf } from './items';
import { hsp, lowH } from './surfaces';

const FONT = 'Helvetica, Arial, sans-serif';
const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${o.fs}"${o.b ? ' font-weight="bold"' : ''}${o.it ? ' font-style="italic"' : ''} fill="${o.c || '#000'}"${o.a ? ` text-anchor="${o.a}"` : ''}>${esc(s)}</text>`;
const Ln = (x1, y1, x2, y2, w, x = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="${w}"${x}/>`;
const Pg = (P, a) => `<path d="M${P.map(p => p.join(' ')).join('L')}Z" ${a}/>`;
const R = (h0, z0, h1, z1, a) => `<rect x="${Math.min(h0, h1)}" y="${-Math.max(z0, z1)}" width="${Math.abs(h1 - h0)}" height="${Math.abs(z1 - z0)}" ${a}/>`;
/** Altitude écrite à la française : ±0,00, +2,80, −2,40. */
export const alt = z => Math.abs(z) < .005 ? '±0,00' : (z > 0 ? '+' : '-') + Math.abs(z).toFixed(2).replace('.', ',');

const LV = () => levels();
const topLevel = () => { const L = LV().filter(l => roomsOf(l.id).some(r => r.type !== 'exterieur')); return L[L.length - 1] || null };

/** Toit à deux pans de la vue 3D : faîtage dans la grande longueur, débord de 45 cm. */
export function roofModel() {
  const top = topLevel(); if (!top) return null;
  const rs = roomsOf(top.id).filter(r => r.type !== 'exterieur'), ow = wallModel(top.id).outer, E = elevs();
  const xs = [...rs.flatMap(r => rpts(r).map(p => p[0])), ...ow.map(p => p[0])], ys = [...rs.flatMap(r => rpts(r).map(p => p[1])), ...ow.map(p => p[1])];
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), b = E[top.id] + (+top.h || 2.5);
  const along = (x1 - x0) >= (y1 - y0), A = along ? [x0, x1] : [y0, y1], B = along ? [y0, y1] : [x0, x1], o = .45, hr = (B[1] - B[0]) * .42, bm = (B[0] + B[1]) / 2;
  return { along, A, B, o, hr, bm, b, eave: b - .2, ridge: b + hr, th: .22 };
}

/** Vues depuis l'extérieur. h : abscisse vue de face (vers la droite de l'observateur) ; d : éloignement. */
export const SIDES = {
  n: { m: [0, -1], h: (x, y) => -x, d: (x, y) => y },
  s: { m: [0, 1], h: (x, y) => x, d: (x, y) => -y },
  e: { m: [1, 0], h: (x, y) => -y, d: (x, y) => -x },
  w: { m: [-1, 0], h: (x, y) => y, d: (x, y) => x },
};
const CARD = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'];
/** Nom d'une façade d'après la flèche du Nord (angle de la flèche, sens horaire, depuis le haut du plan). */
export function sideName(side, north = 0) {
  const base = { n: 0, e: 90, s: 180, w: 270 }[side], az = ((base - (+north || 0)) % 360 + 360) % 360;
  return CARD[Math.round(az / 45) % 8];
}

// ------------------------------------------------------------------ menuiseries en élévation
function opElev(o, h0, h1, z0, q) {
  const K = OK[o.kind] || OK.porte, hh = +o.h || K.h, z1 = z0 + hh, w = .5 * q, t = .25 * q, m = (h0 + h1) / 2, a = `fill="#fff" stroke="#000" stroke-width="${w}"`;
  let s = '';
  if (K.sym === 'round') { const r = Math.min(h1 - h0, hh) / 2; return `<circle cx="${m}" cy="${-(z0 + z1) / 2}" r="${r}" ${a}/><circle cx="${m}" cy="${-(z0 + z1) / 2}" r="${r * .8}" fill="none" stroke="#000" stroke-width="${t}"/>` }
  s += R(h0, z0, h1, z1, a);
  const i = .05, G = (a0, b0, a1, b1) => R(a0, b0, a1, b1, `fill="none" stroke="#000" stroke-width="${t}"`);
  if (K.sym === 'garage') { for (let z = z0 + .4; z < z1 - .05; z += .4) s += Ln(h0, -z, h1, -z, t); return s }
  if (K.sym === 'none') return R(h0, z0, h1, z1, `fill="#fff" stroke="#000" stroke-width="${w}" stroke-dasharray="${2 * q} ${1 * q}"`);
  if (K.t === 'door' && !K.glass) {
    if (K.sym === 'leaf2') { s += G(h0 + i, z0, m - i / 2, z1 - i) + G(m + i / 2, z0, h1 - i, z1 - i) }
    else s += G(h0 + i, z0, h1 - i, z1 - i);
    const hy = z0 + 1.05; s += `<circle cx="${o.hinge ? h0 + .1 : h1 - .1}" cy="${-hy}" r="${.6 * q}" fill="#000"/>`;
    return s;
  }
  // fenêtres, portes-fenêtres, baies : vitrages
  if (K.sym === 'win2' || K.sym === 'glass') s += G(h0 + i, z0 + i, m - i / 2, z1 - i) + G(m + i / 2, z0 + i, h1 - i, z1 - i);
  else if (K.sym === 'slidewin') s += G(h0 + i, z0 + i, m + .03, z1 - i) + G(m - .03, z0 + i, h1 - i, z1 - i);
  else s += G(h0 + i, z0 + i, h1 - i, z1 - i);
  if (K.sym === 'fixed' || K.sym === 'high') s += Ln(h0 + i, -(z0 + i), h1 - i, -(z1 - i), t * .7);
  return s;
}
/** Baies posées sur une bande de façade. */
function bandOpens(s, lid) {
  const h = Math.abs(s.u[1]) < .01, line = h ? s.a[1] : s.a[0], lo = Math.min(h ? s.a[0] : s.a[1], h ? s.b[0] : s.b[1]) - .01, hi = Math.max(h ? s.a[0] : s.a[1], h ? s.b[0] : s.b[1]) + .01;
  return opens(lid).filter(o => (o.dir === 'h') === h && Math.abs((h ? o.y : o.x) - line) < .03 && (h ? o.x : o.y) > lo && (h ? o.x : o.y) < hi);
}

/** Façade (n, s, e, w : côté du plan) de chaque baie posée sur une façade, dans la phase courante. */
export function opSides() {
  const out = {};
  for (const l of LV()) { const m = wallModel(l.id); for (const s of m.fac) { const sd = Object.keys(SIDES).find(k => Math.abs(SIDES[k].m[0] - s.m[0]) < .01 && Math.abs(SIDES[k].m[1] - s.m[1]) < .01); if (sd) for (const o of bandOpens(s, l.id)) out[o.id] = sd } }
  return out;
}

// ------------------------------------------------------------------ façades
/** Élévation d'un côté : { svg, box:{h0,h1,z0,z1}, marks:[{z,t}] } en mètres (y = -z). */
export function elevation(side, q) {
  const V = SIDES[side], E = elevs(), L = LV(), items = [];
  let h0 = 1e9, h1 = -1e9, z0 = 1e9, z1 = -1e9;
  const ext = (h, z) => { h0 = Math.min(h0, h); h1 = Math.max(h1, h); z0 = Math.min(z0, z); z1 = Math.max(z1, z) };
  L.forEach((l, li) => {
    const m = wallModel(l.id), H = +l.h || 2.5, e = E[l.id], below = e < -.05, top = li === L.length - 1;
    const zb = li === 0 ? e - .2 : e, zt = top ? e + H : e + H + .2;
    for (const s of m.fac) {
      if (Math.abs(s.m[0] - V.m[0]) > .01 || Math.abs(s.m[1] - V.m[1]) > .01) continue;
      const hs = s.q.map(p => V.h(p[0], p[1])), a = Math.min(...hs), b = Math.max(...hs), d = Math.min(...s.q.map(p => V.d(p[0], p[1])));
      ext(a, zb); ext(b, zt);
      let g = R(a, zb, b, zt, below ? `fill="none" stroke="#000" stroke-width="${.25 * q}" stroke-dasharray="${2 * q} ${1.2 * q}"` : `fill="#fff" stroke="#000" stroke-width="${.5 * q}"`);
      if (!below) for (const o of bandOpens(s, l.id)) { const c = s.u[1] === 0 || Math.abs(s.u[1]) < .01 ? o.x : o.y, w = +o.w || .8, p0 = Math.abs(s.u[1]) < .01 ? [c - w / 2, o.y] : [o.x, c - w / 2], p1 = Math.abs(s.u[1]) < .01 ? [c + w / 2, o.y] : [o.x, c + w / 2]; const ha = V.h(...p0), hb = V.h(...p1); g += opElev({ ...o, hinge: ha > hb ? !o.hinge : o.hinge }, Math.min(ha, hb), Math.max(ha, hb), e + (+o.sill || 0), q) }
      items.push({ d, g });
    }
  });
  items.sort((p, r) => r.d - p.d);
  let svg = items.map(x => x.g).join('');
  // toit
  const RM = roofModel();
  if (RM) {
    const eaveSide = RM.along ? (side === 'n' || side === 's') : (side === 'e' || side === 'w');
    const P = (a, bv) => RM.along ? [a, bv] : [bv, a], hp = (a, bv) => V.h(...P(a, bv));
    if (eaveSide) {
      const a = hp(RM.A[0] - RM.o, RM.B[0]), b = hp(RM.A[1] + RM.o, RM.B[0]), lo = Math.min(a, b), hi = Math.max(a, b);
      let r = R(lo, RM.eave, hi, RM.ridge, `fill="#e9e9e9" stroke="#000" stroke-width="${.5 * q}"`);
      for (let z = RM.eave + .3; z < RM.ridge - .05; z += .3) r += Ln(lo, -z, hi, -z, .13 * q);
      svg += r; ext(lo, RM.eave); ext(hi, RM.ridge);
    } else {
      const g0 = hp(RM.A[0], RM.B[0]), g1 = hp(RM.A[0], RM.B[1]), gm = hp(RM.A[0], RM.bm), e0 = hp(RM.A[0], RM.B[0] - RM.o), e1 = hp(RM.A[0], RM.B[1] + RM.o);
      svg += Pg([[g0, -RM.b], [gm, -RM.ridge], [g1, -RM.b]], `fill="#fff" stroke="#000" stroke-width="${.5 * q}"`);
      svg += Pg([[e0, -RM.eave], [gm, -RM.ridge], [e1, -RM.eave], [e1, -(RM.eave + RM.th)], [gm, -(RM.ridge + RM.th)], [e0, -(RM.eave + RM.th)]], `fill="#e9e9e9" stroke="#000" stroke-width="${.5 * q}"`);
      ext(Math.min(e0, e1), RM.eave); ext(Math.max(e0, e1), RM.ridge + RM.th);
    }
  }
  if (h0 > h1) return null;
  // terrain naturel (approché, sous le plancher du rez-de-chaussée)
  svg += Ln(h0 - .5, .2, h1 + .5, .2, .7 * q);
  const marks = L.map(l => ({ z: E[l.id], t: l.n })).filter(x => x.z > -.05);
  if (RM) marks.push({ z: RM.eave, t: 'Égout' }, { z: RM.ridge + RM.th, t: 'Faîtage' });
  return { svg, box: { h0: h0 - .5, h1: h1 + .5, z0: Math.min(z0, -.2), z1 }, marks };
}

/** Repères d'altitude (à droite ou à gauche du dessin). */
export function marksSvg(marks, h, q, left = false) {
  let s = '';
  const used = [];
  for (const mk of marks.sort((a, b) => a.z - b.z)) {
    let y = -mk.z; while (used.some(u => Math.abs(u - y) < 3.2 * q)) y -= 3.2 * q; used.push(y);
    const tri = left ? `M${h} ${-mk.z}l${-1.6 * q} ${-1.6 * q}h${3.2 * q}z` : `M${h} ${-mk.z}l${-1.6 * q} ${-1.6 * q}h${3.2 * q}z`;
    s += Ln(h - 2.5 * q, -mk.z, h + 2.5 * q, -mk.z, .18 * q) + `<path d="${tri}" fill="#000"/>`;
    s += T(left ? h - 3 * q : h + 3 * q, y - .6 * q, `${alt(mk.z)}  ${mk.t}`, { fs: 1.9 * q, a: left ? 'end' : undefined });
  }
  return s;
}

// ------------------------------------------------------------------ coupe
/** Ligne de coupe : { ax:'x' (ligne x = at, vue vers +x) | 'y' (ligne y = at, vue vers -y), at }. */
export function cutDef(opt = {}) {
  const P = []; for (const l of LV()) { P.push(...wallModel(l.id).outer); for (const r of roomsOf(l.id)) if (r.type !== 'exterieur') P.push(...rpts(r)) }
  if (!P.length) return null;
  const x0 = Math.min(...P.map(p => p[0])), x1 = Math.max(...P.map(p => p[0])), y0 = Math.min(...P.map(p => p[1])), y1 = Math.max(...P.map(p => p[1]));
  const st = LV().flatMap(l => itemsOf(l.id).filter(isStair)).map(stairOf)[0];
  // auto : le long de la volée d'escalier (on voit ses marches), sinon en travers de la plus grande dimension
  const ax = opt.cutDir === 'x' || opt.cutDir === 'y' ? opt.cutDir : st ? (st.ax ? 'y' : 'x') : (x1 - x0 >= y1 - y0 ? 'x' : 'y');
  let at = opt.cutAt !== '' && opt.cutAt !== undefined && isFinite(+opt.cutAt) ? +opt.cutAt : null;
  if (at === null) {
    // auto : dans l'escalier (ou au milieu), en s'écartant des murs parallèles au trait de coupe
    const k = ax === 'x' ? 0 : 1, lo = st ? (k ? st.y0 : st.x0) + .1 : (k ? y0 : x0) + .5, hi = st ? (k ? st.y1 : st.x1) - .1 : (k ? y1 : x1) - .5, c = (lo + hi) / 2;
    const lines = [];
    for (const l of LV()) {
      for (const r of roomsOf(l.id)) { const P2 = rpts(r); P2.forEach((a, i) => { const b = P2[(i + 1) % P2.length]; if (Math.abs(a[k] - b[k]) < .01) lines.push(a[k]) }) }
      for (const w of wallsOf(l.id)) if (Math.abs(w.a[k] - w.b[k]) < .01) lines.push(w.a[k]);
    }
    const clear = v => lines.reduce((m, x) => Math.min(m, Math.abs(x - v)), 9);
    let best = c, bc = -1;
    for (let i = 0; i <= 20; i++) { const v = c + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (hi - lo) / 20; if (v < lo || v > hi) continue; const cl = clear(v); if (cl >= .3) { best = v; break } if (cl > bc) { bc = cl; best = v } }
    at = Math.round(best * 100) / 100;
  }
  at = Math.min(Math.max(at, ax === 'x' ? x0 + .05 : y0 + .05), ax === 'x' ? x1 - .05 : y1 - .05);
  return { ax, at, lo: ax === 'x' ? y0 : x0, hi: ax === 'x' ? y1 : x1 };
}
/** Intervalles où une droite (x = at, ou y = at) traverse un polygone, le long de l'autre axe. */
function cross(P, ax, at) {
  const k = ax === 'x' ? 0 : 1, o = 1 - k, ts = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    if ((a[k] > at) !== (b[k] > at)) { const t = (at - a[k]) / (b[k] - a[k]); if (t >= 0 && t < 1) ts.push(a[o] + (b[o] - a[o]) * t) }
  }
  ts.sort((p, r) => p - r); const out = [];
  for (let i = 0; i + 1 < ts.length; i += 2) if (ts[i + 1] - ts[i] > 1e-4) out.push([ts[i], ts[i + 1]]);
  return out;
}
/** Hauteur sous plafond d'une pièce en un point (rampants compris). */
export function ceilAt(r, x, y) {
  const H = hsp(r); if (!r.plaf) return H;
  const lo = lowH(r), P = netPts(r), ax = /x|w|e/.test(r.plaf) ? 0 : 1, vs = P.map(p => p[ax]), v0 = Math.min(...vs), v1 = Math.max(...vs), v = ax ? y : x;
  if (r.plaf[0] === '2') { const D = (v1 - v0) / 2; return lo + (H - lo) * Math.min(1, Math.max(0, Math.min(v - v0, v1 - v) / D)) }
  const f = Math.min(1, Math.max(0, (v - v0) / (v1 - v0)));
  return lo + (H - lo) * (r.plaf === '1n' || r.plaf === '1w' ? f : 1 - f);
}
/** Coupe : { svg, box, marks }. Éléments coupés hachurés (motif hpp à définir dans la planche). */
export function section(cut, q) {
  const E = elevs(), L = LV(), { ax, at } = cut, hatch = `fill="url(#hps)" stroke="#000" stroke-width="${.5 * q}"`, poche = `fill="#000" stroke="#000" stroke-width="${.25 * q}"`;
  const PT = t => ax === 'x' ? [at, t] : [t, at]; // point du plan à l'abscisse t le long de la coupe
  let svg = '', h0 = 1e9, h1 = -1e9, z0 = 1e9, z1 = -1e9;
  const ext = (h, z) => { h0 = Math.min(h0, h); h1 = Math.max(h1, h); z0 = Math.min(z0, z); z1 = Math.max(z1, z) };
  const labels = [], topFac = []; let topZ = 0;
  L.forEach((l, li) => {
    const m = wallModel(l.id), H = +l.h || 2.5, e = E[l.id], top = li === L.length - 1, lid = l.id;
    const spans = [];
    for (const s of m.fac) spans.push(...cross(s.q, ax, at));
    for (const r of roomsOf(lid)) if (r.type !== 'exterieur') spans.push(...cross(rpts(r), ax, at));
    if (!spans.length) return;
    const a = Math.min(...spans.map(s => s[0])), b = Math.max(...spans.map(s => s[1]));
    // plancher bas du niveau
    svg += R(a, e - .2, b, e, hatch); ext(a, e - .2); ext(b, e);
    // murs coupés : façades, murs intérieurs, murs tracés
    const opAt = (dir, line, tol) => opens(lid).find(o => o.dir === dir && Math.abs((dir === 'h' ? o.y : o.x) - line) < tol && Math.abs((dir === 'h' ? o.x : o.y) - at) < (+o.w || .8) / 2);
    const wallCut = (t0, t1, line, tol, style) => {
      const dir = ax === 'x' ? 'h' : 'v', o = opAt(dir, line, tol);
      if (!o) { svg += R(t0, e, t1, e + H, style); return }
      const K = OK[o.kind] || OK.porte, sb = e + (+o.sill || 0), st = Math.min(e + H, sb + (+o.h || K.h));
      if (sb > e + .01) svg += R(t0, e, t1, sb, style);
      if (st < e + H - .01) svg += R(t0, st, t1, e + H, style);
      if (K.glass) svg += Ln((t0 + t1) / 2, -sb, (t0 + t1) / 2, -st, .35 * q) + Ln(t0, -sb, t1, -sb, .25 * q);
    };
    if (top) { topZ = e + H; for (const s of m.fac) topFac.push(...cross(s.q, ax, at)) }
    for (const s of m.fac) for (const [t0, t1] of cross(s.q, ax, at)) { const line = (ax === 'x' ? s.a[1] : s.a[0]); wallCut(t0, t1, line, (s.o1 - s.o0) + .05, s.w && s.w.k !== 'porteur' ? poche : hatch) }
    for (const s of m.inner) {
      const k = ax === 'x' ? 0 : 1; if ((s.a[k] - at) * (s.b[k] - at) > 0 || Math.abs(s.a[k] - s.b[k]) < 1e-6) continue;
      const t = s.a[1 - k] + (s.b[1 - k] - s.a[1 - k]) * (at - s.a[k]) / (s.b[k] - s.a[k]); wallCut(t - s.t / 2, t + s.t / 2, s.a[1 - k], .05, poche);
    }
    for (const w of wallsOf(lid)) {
      if (wallShift(w)) continue; const k = ax === 'x' ? 0 : 1; if ((w.a[k] - at) * (w.b[k] - at) > 0 || Math.abs(w.a[k] - w.b[k]) < 1e-6) continue;
      const tw = Math.max(+w.t || WT[w.k]?.t || .07, .05), t = w.a[1 - k] + (w.b[1 - k] - w.a[1 - k]) * (at - w.a[k]) / (w.b[k] - w.a[k]); wallCut(t - tw / 2, t + tw / 2, w.a[1 - k], .05, w.k === 'porteur' ? hatch : poche);
    }
    // plafond du dernier niveau sans toit au-dessus des pièces : rien (le toit le couvre) ; sinon le plancher du niveau suivant
    if (top) ext(b, e + H);
    // pièces : nom, hauteur, plafond sous rampants
    for (const r of roomsOf(lid)) {
      if (r.type === 'exterieur') continue;
      for (const [t0, t1] of cross(netPts(r), ax, at)) {
        if (r.plaf) { const n = 24; let d = ''; for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n, [x, y] = PT(t); d += (i ? 'L' : 'M') + t + ' ' + -(e + ceilAt(r, x, y)) } svg += `<path d="${d}" fill="none" stroke="#000" stroke-width="${.5 * q}"/>` }
        else if (Math.abs(hsp(r) - H) > .02) svg += Ln(t0, -(e + hsp(r)), t1, -(e + hsp(r)), .35 * q, ` stroke-dasharray="${2 * q} ${1 * q}"`);
        labels.push({ t: (t0 + t1) / 2, z: e + Math.min(1.3, H * .5), n: r.n || '', w: t1 - t0, hs: r.plaf ? `HSP ${lowH(r).toFixed(2).replace('.', ',')} à ${hsp(r).toFixed(2).replace('.', ',')}` : `HSP ${hsp(r).toFixed(2).replace('.', ',')}` });
      }
    }
    // escaliers dont la volée suit la coupe
    for (const s of itemsOf(lid).filter(isStair)) {
      const g = stairOf(s), runAlongCut = ax === 'x' ? !g.ax : g.ax; if (!runAlongCut) continue;
      const k = ax === 'x' ? 0 : 1, lo = ax === 'x' ? g.x0 : g.y0, hi = ax === 'x' ? g.x1 : g.y1; if (at < lo || at > hi) continue;
      let d = ''; for (let i = 0; i <= g.n; i++) { const [px, py] = g.P(i * g.td, 0), t = ax === 'x' ? py : px, [qx, qy] = g.P((i + 1) * g.td, 0), t2 = ax === 'x' ? qy : qx; const z = e + i * g.sh; d += (i ? 'L' : 'M') + t + ' ' + -z; if (i < g.n) d += 'L' + t + ' ' + -(z + g.sh) + 'L' + t2 + ' ' + -(z + g.sh) }
      const [sx, sy] = g.P(0, 0), [ex2, ey2] = g.P(g.L, 0), ts = ax === 'x' ? sy : sx, te = ax === 'x' ? ey2 : ex2;
      svg += `<path d="${d}" fill="none" stroke="#000" stroke-width="${.35 * q}"/>` + Ln(ts, -e, te, -(e + g.H), .25 * q);
    }
  });
  // toit
  const RM = roofModel();
  if (RM) {
    const perp = RM.along ? ax === 'x' : ax === 'y'; // la coupe traverse le faîtage
    if (perp) {
      const e0 = RM.B[0] - RM.o, e1 = RM.B[1] + RM.o;
      svg += Pg([[e0, -RM.eave], [RM.bm, -RM.ridge], [e1, -RM.eave], [e1, -(RM.eave + RM.th)], [RM.bm, -(RM.ridge + RM.th)], [e0, -(RM.eave + RM.th)]], hatch);
      ext(e0, RM.eave); ext(e1, RM.ridge + RM.th);
    } else {
      const c = at, d = Math.abs(c - RM.bm), half = RM.bm - (RM.B[0] - RM.o), z = RM.ridge - (RM.ridge - RM.eave) * Math.min(1, d / half);
      // pignons : les murs de façade coupés montent jusqu'au rampant
      for (const [t0, t1] of topFac) if (z > topZ + .05) svg += R(t0, topZ, t1, z, hatch);
      svg += R(RM.A[0] - RM.o, z, RM.A[1] + RM.o, z + RM.th, hatch); ext(RM.A[0] - RM.o, z); ext(RM.A[1] + RM.o, z + RM.th);
      RM.cutZ = z + RM.th;
    }
  }
  if (h0 > h1) return null;
  for (const lb of labels) { const fs = Math.min(2.3 * q, lb.w / Math.max(4, lb.n.length * .62)); svg += T(lb.t, -lb.z, lb.n.toLocaleUpperCase('fr-FR'), { fs, a: 'middle', b: 1 }) + T(lb.t, -lb.z + fs * 1.4, lb.hs, { fs: fs * .8, a: 'middle' }) }
  svg += Ln(h0 - .5, .2, h1 + .5, .2, .7 * q);
  const marks = L.filter(l => E[l.id] !== undefined).map(l => ({ z: E[l.id], t: l.n }));
  if (RM) marks.push(RM.cutZ ? { z: RM.cutZ, t: 'Toiture' } : { z: RM.ridge + RM.th, t: 'Faîtage' });
  return { svg, box: { h0: h0 - .5, h1: h1 + .5, z0: Math.min(z0, -.2), z1 }, marks };
}
/** Trait de coupe A-A sur un plan (en mètres), flèches vers le sens de la vue. */
export function cutMarkSvg(cut, q) {
  const { ax, at, lo, hi } = cut, a = lo - 1.4, b = hi + 1.4, L = (x1, y1, x2, y2, w, x = '') => Ln(x1, y1, x2, y2, w, x);
  const P = t => ax === 'x' ? [at, t] : [t, at], dv = ax === 'x' ? [1, 0] : [0, -1], al = 1.1;
  let s = '';
  const [ax0, ay0] = P(a), [ax1, ay1] = P(b);
  s += L(ax0, ay0, ax1, ay1, .35 * q, ` stroke-dasharray="${6 * q} ${1.5 * q} ${1 * q} ${1.5 * q}"`);
  for (const [x, y] of [[ax0, ay0], [ax1, ay1]]) {
    const tx = x + dv[0] * al, ty = y + dv[1] * al;
    s += L(x, y, tx, ty, .5 * q) + `<path d="M${tx + dv[0] * 1.6 * q} ${ty + dv[1] * 1.6 * q}L${tx - dv[1] * 1 * q} ${ty + dv[0] * 1 * q}L${tx + dv[1] * 1 * q} ${ty - dv[0] * 1 * q}Z" fill="#000"/>`;
    s += T(x - dv[0] * 1.2 * q * 2 + (ax === 'y' ? 0 : 0), y - dv[1] * 1.2 * q * 2 + 1.2 * q, 'A', { fs: 3.6 * q, a: 'middle', b: 1 });
  }
  return s;
}
export function init() {}
