// @ts-nocheck
/* Murs d'épaisseurs différentes (audit passe 6, demande d'Oscar). Les mesures entre murs font foi : quand deux pièces voisines
   ne tombent pas en face, c'est qu'un mur est plus épais qu'on ne l'a supposé. On ne touche jamais aux mesures, on demande quel mur.
   Ici : repérer ces écarts et écrire l'épaisseur de chaque mur sur le plan. Les réponses possibles sont dans releve-placer.ts, chargé avec le menu. */
import { C, S, esc, isPoly, r3, roomsOf, toU } from './state';
import { segDist } from './geom';
import { show } from './display';
import { wallModel } from './thick';
import { opens } from './openings';
import { WT, wallsOf } from './walls';

/** Au-delà, ce n'est plus une épaisseur de mur : la façade a un vrai décroché. */
export const MAX_ECART = .5;
const MIN = .008;
const dot = (p, q) => p[0] * q[0] + p[1] * q[1];
const wt = w => Math.max(+w.t || WT[w.k]?.t || .07, .02);
const sorties = m => {
  const out = [];
  for (const s of m.all) {
    if (!s.out || !s.rid || !C.rooms[s.rid]) continue;
    const p = out.find(q => q.rid === s.rid && q.w === s.w && dot(q.u, s.u) > .999 && Math.abs(q.o1 - s.o1) < 1e-6 && Math.hypot(q.b[0] - s.a[0], q.b[1] - s.a[1]) < .005), n = out.find(q => q !== p && q.rid === s.rid && q.w === s.w && dot(q.u, s.u) > .999 && Math.abs(q.o1 - s.o1) < 1e-6 && Math.hypot(s.b[0] - q.a[0], s.b[1] - q.a[1]) < .005);
    if (p && n) { p.b = n.b; out.splice(out.indexOf(n), 1) } else if (p) p.b = s.b; else if (n) n.a = s.a; else out.push({ rid: s.rid, w: s.w, u: s.u, m: s.m, o0: s.o0, o1: s.o1, a: s.a, b: s.b });
  }
  return out;
};
/** Façades qui s'arrêtent avant celle de la pièce d'à côté : [{ rid, a, b, u, m, w, o0 et o1 (faces du mur), e (ce qui manque), ids (voisines plus loin), autre, x, y }].
    Seulement pour les pièces dessinées par leurs mesures entre murs (`rk`) : les maisons d'avant ne changent pas. */
export function ecartsDe(lid) {
  const A = sorties(wallModel(lid)).filter(s => C.rooms[s.rid].rk != null), out = [], fin = s => dot(s.a, s.m) + s.o1;
  const voulu = (p, q) => (C.rooms[p].ecok || []).includes(q) || (C.rooms[q].ecok || []).includes(p);
  const suit = (s, t) => t.rid !== s.rid && dot(s.u, t.u) > .999 && Math.abs(fin(s) - fin(t)) < MAX_ECART && (Math.abs(dot([t.a[0] - s.b[0], t.a[1] - s.b[1]], s.u)) < .02 || Math.abs(dot([s.a[0] - t.b[0], s.a[1] - t.b[1]], s.u)) < .02);
  for (const s of A) {
    const vu = new Set([s]), Q = [s];
    while (Q.length) { const p = Q.shift(); for (const t of A) if (!vu.has(t) && suit(p, t) && !voulu(s.rid, t.rid)) { vu.add(t); Q.push(t) } }
    // faces intérieures en face, mais murs d'épaisseurs différentes : les mesures tombent juste, il n'y a rien à placer
    const L = [...vu].filter(t => fin(t) - fin(s) >= MIN && dot(t.a, t.m) + t.o0 - dot(s.a, s.m) - s.o0 >= MIN).sort((p, q) => fin(q) - fin(p)); if (!L.length) continue;
    const e = r3(fin(L[0]) - fin(s)); if (e > MAX_ECART) continue;
    // la voisine directe, sinon la plus avancée
    const d = L.find(t => suit(s, t)) || L[0], bout = Math.abs(dot([d.a[0] - s.b[0], d.a[1] - s.b[1]], s.u)) < .02 ? s.b : s.a;
    out.push({ ...s, lvl: lid, e, ids: [...new Set(L.map(t => t.rid))], autre: d.rid, x: bout[0], y: bout[1] });
  }
  return out;
}
/** Les mêmes, pour la vérification du plan. */
export const alertes = lid => ecartsDe(lid).map(s => { const a = C.rooms[s.rid], b = C.rooms[s.autre];
  return { lvl: lid, k: 'warn', ec: s.ids.join(','), cote: cleDe(s), ref: { k: 'room', id: s.rid }, x: s.x, y: s.y, msg: `« ${a.n} » et « ${b.n} » ne tombent pas en face : ${Math.round(s.e * 100)} cm d'écart sur le mur extérieur. Un des murs est sans doute plus épais, ou le mur a vraiment ce décalage.` } });
export const cleDe = s => [...s.a, ...s.b].map(r3).join(',');
/** Écart de l'élément choisi (côté de pièce ou mur tracé), sinon undefined. */
export function ecartSur(v) {
  if (!v) return; const s = v.k === 'wall' ? C.walls[v.id] : v.k === 'side' ? v : null; if (!s || !s.a) return;
  return ecartsDe(s.lvl).find(e => v.k === 'wall' ? e.w && e.w.id === v.id : !e.w && segDist([(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2], s.a, s.b) < .01 && segDist(e.a, s.a, s.b) < .01 && segDist(e.b, s.a, s.b) < .01);
}

/** Le plus long mur que cette pièce partage avec une voisine, comme un côté choisi sur le plan, avec `avec` : la voisine ; sinon null. */
export function murCommun(r) {
  if (!r || r.type === 'exterieur' || r.rk == null) return null;
  const m = wallModel(r.lvl), L = s => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
  const s = m.all.filter(x => x.rid === r.id && !x.out && !x.gap && x.v?.rid && C.rooms[x.v.rid]).sort((p, q) => L(q) - L(p))[0]; if (!s) return null;
  return { k: 'side', lvl: r.lvl, a: s.a.map(r3), b: s.b.map(r3), out: 0, t: r3(s.w ? wt(s.w) : m.T.int), rids: [r.id, s.v.rid], ...(s.w ? { wid: s.w.id } : {}), avec: C.rooms[s.v.rid] };
}

/* ---------- Épaisseurs écrites sur le plan ---------- */
const nb = t => String(toU(r3(t))).replace('.', ',');
/** Une étiquette par mur : pointillés = supposée, trait plein = réglée, orange = un écart est à placer. */
export function etiquettes(lid) {
  const m = wallModel(lid); if (m.failed) return [];
  const E = ecartsDe(lid), out = [], vus = new Set(), sur = (e, s) => (e.w && s.w ? e.w.id === s.w.id : !e.w && !s.w) && segDist([(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2], s.a, s.b) < .01;
  const mis = (a, b, sh, t, k) => out.push({ a, b, sh, t, k });
  for (const e of E) mis(e.a, e.b, [e.m[0] * (e.o0 + e.o1) / 2, e.m[1] * (e.o0 + e.o1) / 2], r3(e.o1 - e.o0 + e.e), 'ecart');
  for (const s of m.fac) { if (s.w) vus.add(s.w.id); if (E.some(e => sur(e, s))) continue; mis(s.a, s.b, [s.m[0] * (s.o0 + s.o1) / 2, s.m[1] * (s.o0 + s.o1) / 2], r3(s.o1 - s.o0), s.w ? 'sur' : 'auto') }
  for (const s of m.inner) mis(s.a, s.b, s.sh || [0, 0], s.t, 'auto');
  for (const w of wallsOf(lid)) if (!vus.has(w.id)) mis(w.a, w.b, m.free.get(w.id) || [0, 0], wt(w), 'sur');
  return out;
}
export const etiquettesVisibles = () => show('epais') && S.mode === 'plan' && ['select', 'draw'].includes(S.tool) && !S.phone && S.layer !== 'elec' && S.layer !== 'plomb';
export function epaisSvg(lid, u) {
  let o = ''; const P = [], H = 7.5 * u, O = opens(lid);
  for (const s of etiquettes(lid)) {
    const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); if (L < 44 * u) continue;
    const x = nb(s.t) + (s.k === 'ecart' ? ' ?' : ''), W = (x.length * 3.3 + 5) * u, at = k => [s.a[0] + (s.b[0] - s.a[0]) * k + s.sh[0], s.a[1] + (s.b[1] - s.a[1]) * k + s.sh[1]];
    // à l'écart des portes, des fenêtres et des autres étiquettes ; au milieu en dernier, la poignée de la pièce y est
    const libre = ([px, py]) => !O.some(q => { const w = (+q.w || .8) / 2, h = q.dir === 'h'; return Math.abs(px - q.x) < (h ? w : .3) + W && Math.abs(py - q.y) < (h ? .3 : w) + H }) && !P.some(q => Math.abs(q[0] - px) < q[2] + W && Math.abs(q[1] - py) < 2.2 * H);
    const p = [.34, .66, .2, .8, .5].map(at).find(libre); if (!p) { if (s.k !== 'ecart') continue }
    const [px, py] = p || at(.34); P.push([px, py, W]);
    const c = s.k === 'ecart' ? '#b45309' : '#16171b';
    o += `<g data-epais="${s.k}"><rect x="${px - W}" y="${py - H}" width="${2 * W}" height="${2 * H}" rx="${4 * u}" fill="${s.k === 'ecart' ? '#ffe9c7' : '#fff'}" stroke="${c}" stroke-opacity="${s.k === 'auto' ? .6 : 1}" stroke-width="${(s.k === 'auto' ? 1 : 1.5) * u}"${s.k === 'auto' ? ` stroke-dasharray="${2.4 * u} ${2 * u}"` : ''}/><text x="${px}" y="${py + 3.8 * u}" text-anchor="middle" font-size="${10.5 * u}" font-weight="${s.k === 'auto' ? 600 : 750}" fill="${s.k === 'ecart' ? '#8a3d05' : c}">${esc(x)}</text></g>`;
  }
  return o ? `<g pointer-events="none">${o}</g>` : '';
}
