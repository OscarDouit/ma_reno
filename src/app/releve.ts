// @ts-nocheck
/* Murs d'épaisseurs différentes (audit passe 6, demande d'Oscar). Les mesures entre murs font foi : quand deux pièces voisines
   ne tombent pas en face, c'est qu'un mur est plus épais qu'on ne l'a supposé. On ne touche jamais aux mesures, on demande quel mur.
   Ici : repérer ces écarts et écrire l'épaisseur de chaque mur sur le plan. Les réponses possibles sont dans releve-placer.ts, chargé avec le menu. */
import { C, S, esc, isPoly, r3, roomsOf, toU, unit } from './state';
import { inPoly, segDist } from './geom';
import { show } from './display';
import { wallModel } from './thick';
import { opens } from './openings';
import { WT, corps, wallsOf } from './walls';
import { V } from './vars';

/** Au-delà, ce n'est plus une épaisseur de mur : la façade a un vrai décroché. */
export const MAX_ECART = .5;
const MIN = .008;
const dot = (p, q) => p[0] * q[0] + p[1] * q[1];
const wt = w => Math.max(+w.t || WT[w.k]?.t || .07, .02);
/** Côtés de pièce qui donnent dehors, d'un tenant : `L`, leurs morceaux (mur tracé, mur supposé, bout pris dans l'épaisseur d'une voisine) ; le plus long donne l'épaisseur. */
const sorties = m => {
  const G = [], bout = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < .005;
  for (const s of m.all) {
    if (!s.out || !s.rid || !C.rooms[s.rid]) continue;
    const S = G.filter(g => g.rid === s.rid && dot(g.u, s.u) > .999 && (bout(g.b, s.a) || bout(s.b, g.a))), g = { rid: s.rid, u: s.u, m: s.m, a: s.a, b: s.b, L: [s] };
    for (const q of S) { if (bout(q.b, g.a)) g.a = q.a; else g.b = q.b; g.L.push(...q.L); G.splice(G.indexOf(q), 1) }
    G.push(g);
  }
  const long = s => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
  for (const g of G) {
    // morceaux d'un même mur réunis
    const L = []; for (const s of g.L.sort((p, q) => dot(p.a, g.u) - dot(q.a, g.u))) { const p = L.at(-1); if (p && p.w === s.w && Math.abs(p.o1 - s.o1) < 1e-6 && !p.net === !s.net) p.b = s.b; else L.push({ a: s.a, b: s.b, u: s.u, m: s.m, w: s.w, o0: s.o0, o1: s.o1, net: s.net }) }
    g.L = L; g.bouts = []; g.p = L.filter(s => !s.net).sort((p, q) => long(q) - long(p))[0] || L[0]; g.c = dot(g.a, g.m); g.fin = g.c + g.p.o1; g.dans = g.c + g.p.o0;
  }
  // bout du contour pris dans l'épaisseur du mur d'une voisine (pièce fermée contre elle, voir vides.ts) : il appartient à la façade qu'il prolonge
  const N = G.filter(g => g.L.every(s => s.net));
  for (const n of N) { const g = G.find(q => !N.includes(q) && dot(q.u, n.u) > .999 && Math.abs(q.c - n.c) < .005 && (bout(q.b, n.a) || bout(n.b, q.a))); if (g) g.bouts.push(...n.L) }
  // la façade entière, ces bouts compris
  for (const g of G) { const T = [g, ...g.bouts].flatMap(s => [s.a, s.b]).sort((p, q) => dot(p, g.u) - dot(q, g.u)); g.A = T[0]; g.B = T.at(-1) }
  return G.filter(g => !N.includes(g));
};
/** Façades qui s'arrêtent avant celle de la pièce d'à côté : [{ rid, a, b, u, m, w, o0 et o1 (faces du mur), e (ce qui manque dehors), ids (voisines plus loin), autre, x, y, g et h (les deux côtés entiers), l (tous les côtés qui dépassent), s (tous les côtés de cette suite de façades) }].
    Toutes les pièces comptent, quelle que soit la façon dont elles et leurs murs ont été créés. On signale seulement : rien ne bouge sans réponse.
    `tous` : aussi les décrochés notés comme voulus. */
export function ecartsDe(lid, tous = false) {
  const A = sorties(wallModel(lid)), out = [], B = corps(lid);
  const voulu = (p, q) => !tous && ((C.rooms[p].ecok || []).includes(q) || (C.rooms[q].ecok || []).includes(p));
  // l'une au bout de l'autre, ou séparées par l'épaisseur d'un mur
  const bout = (s, t) => { const k = (p, q) => dot([q[0] - p[0], q[1] - p[1]], s.u), g = k(s.b, t.a); if (Math.abs(g) < .02 || Math.abs(k(s.B, t.A)) < .02) return true; if (g < 0 || g > 1.21) return false;
    const d = Math.min(s.dans, t.dans) - .03 - s.c, q = [s.b[0] + s.u[0] * g / 2 + s.m[0] * d, s.b[1] + s.u[1] * g / 2 + s.m[1] * d]; return B.some(c => inPoly(c.q, q[0], q[1])) };
  const pres = (s, t) => Math.min(Math.abs(s.fin - t.fin), Math.abs(s.dans - t.dans)) < MAX_ECART;
  const suit = (s, t) => t.rid !== s.rid && dot(s.u, t.u) > .999 && pres(s, t) && (bout(s, t) || bout(t, s));
  for (const s of A) {
    const vu = new Set([s]), Q = [s];
    while (Q.length) { const p = Q.shift(); for (const t of A) if (!vu.has(t) && suit(p, t) && !voulu(s.rid, t.rid)) { vu.add(t); Q.push(t) } }
    // faces intérieures en face, mais murs d'épaisseurs différentes : les mesures tombent juste, il n'y a rien à placer
    const L = [...vu].filter(t => t.fin - s.fin >= MIN && t.dans - s.dans >= MIN && pres(s, t)).sort((p, q) => q.fin - p.fin); if (!L.length) continue;
    // la voisine directe, sinon la plus avancée
    const d = L.find(t => suit(s, t)) || L[0], x = dot(d.a, s.u) > dot(s.a, s.u) ? s.b : s.a;
    out.push({ ...s.p, rid: s.rid, lvl: lid, e: r3(L[0].fin - s.fin), ids: [...new Set(L.map(t => t.rid))], autre: d.rid, x: x[0], y: x[1], g: s, h: d, l: L, s: vu });
  }
  return out;
}
/** Les mêmes, pour la vérification du plan. */
export const alertes = lid => ecartsDe(lid).map(s => { const a = C.rooms[s.rid], b = C.rooms[s.autre];
  return { lvl: lid, k: 'warn', ec: s.ids.join(','), cote: cleDe(s), ref: { k: 'room', id: s.rid }, x: s.x, y: s.y, msg: `« ${a.n} » et « ${b.n} » ne tombent pas en face : ${Math.round(s.e * 100)} cm d'écart sur le mur extérieur. Un des murs est sans doute plus épais, ou le mur a vraiment ce décalage.` } });
export const cleDe = s => [...s.a, ...s.b].map(r3).join(',');
/** Écart de l'élément choisi (côté de pièce ou mur tracé), qu'il soit en retrait ou qu'il dépasse, sinon undefined. */
export function ecartSur(v, tous = false) {
  if (!v) return; const s = v.k === 'wall' ? C.walls[v.id] : v.k === 'side' ? v : null; if (!s || !s.a) return;
  const E = ecartsDe(s.lvl, tous), sur = g => [...g.L, ...g.bouts].some(p => v.k === 'wall' ? p.w && p.w.id === v.id : !p.w && segDist(p.a, s.a, s.b) < .01 && segDist(p.b, s.a, s.b) < .01);
  return E.find(e => sur(e.g)) || E.find(e => e.l.some(sur));
}

/** Le plus long mur que cette pièce partage avec une voisine, comme un côté choisi sur le plan, avec `avec` : la voisine ; sinon null. */
export function murCommun(r) {
  if (!r || r.type === 'exterieur' || r.rk == null) return null;
  const m = wallModel(r.lvl), L = s => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
  const s = m.all.filter(x => x.rid === r.id && !x.out && !x.gap && x.v?.rid && C.rooms[x.v.rid]).sort((p, q) => L(q) - L(p))[0]; if (!s) return null;
  return { k: 'side', lvl: r.lvl, a: s.a.map(r3), b: s.b.map(r3), out: 0, t: r3(s.w ? wt(s.w) : s.fe ? m.T.ext : m.T.int), rids: [r.id, s.v.rid], ...(s.w ? { wid: s.w.id } : {}), avec: C.rooms[s.v.rid] };
}

/* ---------- Épaisseurs écrites sur le plan ---------- */
const nb = t => String(toU(r3(t))).replace('.', ',');
/** Une étiquette par mur : pointillés = supposée, trait plein = réglée, orange = un écart est à placer ; `t` est toujours l'épaisseur du moment, `e` ce qui la sépare de la façade d'à côté. */
export function etiquettes(lid) {
  const m = wallModel(lid); if (m.failed) return [];
  const E = ecartsDe(lid), out = [], vus = new Set(), sur = (e, s) => (e.w && s.w ? e.w.id === s.w.id : !e.w && !s.w) && segDist([(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2], s.a, s.b) < .01;
  const mis = (a, b, sh, t, k, e) => out.push({ a, b, sh, t, k, e });
  for (const e of E) mis(e.a, e.b, [e.m[0] * (e.o0 + e.o1) / 2, e.m[1] * (e.o0 + e.o1) / 2], r3(e.o1 - e.o0), 'ecart', e.e);
  for (const s of m.fac) { if (s.w) vus.add(s.w.id); if (E.some(e => sur(e, s))) continue; mis(s.a, s.b, [s.m[0] * (s.o0 + s.o1) / 2, s.m[1] * (s.o0 + s.o1) / 2], r3(s.o1 - s.o0), s.w ? 'sur' : 'auto') }
  for (const s of m.inner) mis(s.a, s.b, s.sh || [0, 0], s.t, 'auto');
  for (const w of wallsOf(lid)) if (!vus.has(w.id)) mis(w.a, w.b, m.free.get(w.id) || [0, 0], wt(w), 'sur');
  return out;
}
export const etiquettesVisibles = () => show('epais') && S.mode === 'plan' && ['select', 'draw'].includes(S.tool) && !S.phone && S.layer !== 'elec' && S.layer !== 'plomb';
export function epaisSvg(lid, u) {
  // `etq` : « À créer » et « À démolir », déjà posées par avant-apres.ts
  let o = ''; const P = (V.etq || []).map(q => [q.x + q.w / 2, q.y + q.h / 2, q.w / 2]), H = 7.5 * u, O = opens(lid);
  for (const s of etiquettes(lid)) {
    const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); if (L < 44 * u) continue;
    const x = nb(s.t) + (s.k === 'ecart' ? ' · écart ' + nb(s.e) : ''), W = (x.length * 3.3 + 5) * u, at = k => [s.a[0] + (s.b[0] - s.a[0]) * k + s.sh[0], s.a[1] + (s.b[1] - s.a[1]) * k + s.sh[1]];
    // à l'écart des portes, des fenêtres et des autres étiquettes ; au milieu en dernier, la poignée de la pièce y est
    const libre = ([px, py]) => !O.some(q => { const w = (+q.w || .8) / 2, h = q.dir === 'h'; return Math.abs(px - q.x) < (h ? w : .3) + W && Math.abs(py - q.y) < (h ? .3 : w) + H }) && !P.some(q => Math.abs(q[0] - px) < q[2] + W && Math.abs(q[1] - py) < 2.2 * H);
    const p = [.34, .66, .2, .8, .5].map(at).find(libre); if (!p) { if (s.k !== 'ecart') continue }
    const [px, py] = p || at(.34); P.push([px, py, W]);
    V.bulles?.push({ x: px, y: py, w: W, h: H, t: `Épaisseur du mur : ${nb(s.t)} ${unit()}`, s: s.k === 'ecart' ? `Il ne tombe pas en face du mur voisin : ${nb(s.e)} ${unit()} d'écart.` : S.ro ? '' : s.k === 'auto' ? 'Valeur supposée. Touchez le mur pour mettre la vraie.' : 'Touchez le mur pour la changer.' });
    const c = s.k === 'ecart' ? '#b45309' : '#16171b';
    o += `<g data-epais="${s.k}"><rect x="${px - W}" y="${py - H}" width="${2 * W}" height="${2 * H}" rx="${4 * u}" fill="${s.k === 'ecart' ? '#ffe9c7' : '#fff'}" stroke="${c}" stroke-opacity="${s.k === 'auto' ? .6 : 1}" stroke-width="${(s.k === 'auto' ? 1 : 1.5) * u}"${s.k === 'auto' ? ` stroke-dasharray="${2.4 * u} ${2 * u}"` : ''}/><text x="${px}" y="${py + 3.8 * u}" text-anchor="middle" font-size="${10.5 * u}" font-weight="${s.k === 'auto' ? 600 : 750}" fill="${s.k === 'ecart' ? '#8a3d05' : c}">${esc(x)}</text></g>`;
  }
  return o ? `<g pointer-events="none">${o}</g>` : '';
}
