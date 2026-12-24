// @ts-nocheck
/* Règles de pose : ce qui ne peut factuellement aller que sur un mur porteur, ou que sur une cloison, en façade ou à l'intérieur.
   Le type d'un mur se lit ainsi : un mur tracé garde le sien (porteur / cloison) ; un bord de pièce qui donne sur l'extérieur
   est une façade, porteuse ; un bord entre deux pièces sans mur tracé dessus est de type inconnu (rien n'est refusé dessus). */
import { inState, opPh, sPh } from './phase';
import { C, S, inRoom, roomsOf, rsides } from './state';
import { commit, put } from './save';
import { segDist } from './geom';
import { wallsOf } from './walls';
import { wallModel } from './thick';

const inside = (lid, x, y) => roomsOf(lid).some(r => r.type !== 'exterieur' && inRoom(r, x, y));
/** Mur tracé posé sur le segment a-b (dans son axe). */
function drawnOn(lid, a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) return null;
  const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return wallsOf(lid).find(w => { const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], l = Math.hypot(dx, dy); return l > .05 && Math.abs(dx / l * uy - dy / l * ux) < .05 && segDist(m, w.a, w.b) < .12 }) || null;
}
/** Nature du mur en un point d'une ligne de direction (ux,uy) : { porteur: true|false|null, ext: façade ?, wall }. */
export function wallAt(lid, p, ux, uy) {
  const a = [p[0] - ux * .05, p[1] - uy * .05], b = [p[0] + ux * .05, p[1] + uy * .05], w = drawnOn(lid, a, b);
  const nx = -uy, ny = ux, d = .25, A = inside(lid, p[0] + nx * d, p[1] + ny * d), B = inside(lid, p[0] - nx * d, p[1] - ny * d), ext = A !== B;
  return { porteur: w ? w.k === 'porteur' : ext ? true : null, ext, wall: w };
}
export const opAt = o => wallAt(o.lvl, [o.x, o.y], o.dir === 'h' ? 1 : 0, o.dir === 'h' ? 0 : 1);

/** Ouverture : null si elle a le droit d'être là, sinon la raison. */
export function openRule(o) {
  const W = opAt(o);
  if ((o.kind === 'entree' || o.kind === 'garage') && !W.ext) return `Une ${o.kind === 'entree' ? 'porte d\'entrée' : 'porte de garage'} se pose en façade, sur un mur qui donne dehors.`;
  if (o.kind === 'verriere' && W.ext) return 'Une verrière intérieure se pose entre deux pièces, pas en façade.';
  return null;
}

/** Deux ouvertures existent en même temps (une supprimée et une à créer peuvent occuper la même place). */
const coexist = (a, b) => (a !== 'neuf' && b !== 'neuf') || (a !== 'demol' && b !== 'demol');
/** Autre ouverture déjà posée à cet endroit du mur, à la même hauteur (audit passe 4, Q54), ou null. */
export function openClash(o) {
  const h = o.dir === 'h', w = +o.w || .8, b = +o.sill || 0, t = b + (+o.h || 2), ph = opPh(o);
  return Object.values(C.openings || {}).find(q => q.id !== o.id && q.lvl === o.lvl && q.dir === o.dir && Math.abs((h ? q.y - o.y : q.x - o.x)) < .1
    && Math.abs(h ? q.x - o.x : q.y - o.y) < (w + (+q.w || .8)) / 2 - .005 && (+q.sill || 0) < t - .005 && (+q.sill || 0) + (+q.h || 2) > b + .005 && coexist(ph, opPh(q))) || null;
}
/** Pourquoi une ouverture ne peut pas être posée là (règle de pose ou place prise), ou null. */
export const whyNot = o => openRule(o) || (openClash(o) ? 'Déjà une porte ou une fenêtre à cet endroit : posez celle-ci à côté.' : null);

/** Une ouverture changée (place, taille, modèle) en recouvre-t-elle une autre ? Un recouvrement déjà enregistré ne bloque rien. */
export const newClash = (o, n) => (openClash(n) && !openClash(o) ? 'Elle recouvrirait une autre porte ou fenêtre du même mur.' : null);

/** Avertissement (sans refus) : ce qui est possible mais demande des travaux de structure. */
export function openWarn(o) {
  if (o.kind === 'galandage' && opAt(o).porteur === true) return 'Galandage dans un mur porteur : il faut ouvrir le mur sur la porte et sa poche (environ 2 fois sa largeur) avec un IPN ou un linteau dimensionné par un bureau d\'études, ou loger le châssis dans un doublage.';
  return null;
}
export const onPorteur = o => opAt(o).porteur === true;
/** Point pris dans l'épaisseur d'une façade (bande dessinée, ± 5 cm), sinon null ; avec la direction du mur. */
function inFac(lid, p) {
  for (const f of wallModel(lid).fac) {
    const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]), t = (p[0] - f.a[0]) * f.u[0] + (p[1] - f.a[1]) * f.u[1], o = (p[0] - f.a[0]) * f.m[0] + (p[1] - f.a[1]) * f.m[1];
    if (t > -f.o1 - .05 && t < L + f.o1 + .05 && o > f.o0 - .05 && o < f.o1 + .05) return f;
  }
  return null;
}
/** Une extrémité de poutre est appuyée : sur un mur porteur, une façade ou un poteau. */
function supported(lid, p) {
  if (inFac(lid, p)) return true;
  if (Object.values(C.items || {}).some(s => s.lvl === lid && s.kind === 'poteau' && Math.hypot(s.x - p[0], s.y - p[1]) < (+s.c || .2) / 2 + .15)) return true;
  if (wallsOf(lid).some(w => w.k === 'porteur' && segDist(p, w.a, w.b) < .25)) return true;
  // bord de pièce sans cloison tracée dessus : mur de type inconnu, qui peut porter
  if (roomsOf(lid).some(r => r.type !== 'exterieur' && rsides(r).some(sd => segDist(p, sd.a, sd.b) < .15)) && !wallsOf(lid).some(w => w.k !== 'porteur' && segDist(p, w.a, w.b) < .1)) return true;
  // façade : à moins de 25 cm, d'un côté c'est l'intérieur de la maison et de l'autre l'extérieur
  const pts = [[.25, 0], [-.25, 0], [0, .25], [0, -.25]].map(([dx, dy]) => inside(lid, p[0] + dx, p[1] + dy));
  return pts.some(Boolean) && pts.some(v => !v);
}
/** Poutre : posée dans un mur porteur, ou ses deux extrémités appuyées (murs porteurs, façades, poteaux). */
export function beamRule(s) {
  const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); if (L < .05) return null;
  const ux = (s.b[0] - s.a[0]) / L, uy = (s.b[1] - s.a[1]) / L, W = wallAt(s.lvl, [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], ux, uy);
  // dans une cloison : possible seulement si la poutre s'appuie à ses deux bouts (la cloison, elle, ne porte rien)
  if (W.wall && W.wall.k === 'cloison') return supported(s.lvl, s.a) && supported(s.lvl, s.b) ? null : 'Une cloison ne porte rien : appuyez la poutre à ses deux bouts sur des murs porteurs, une façade ou des poteaux, ou passez ce mur en porteur.';
  if (W.porteur === true) return null;
  // posée dans l'épaisseur d'une façade, dans son axe
  { const F = inFac(s.lvl, [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2]); if (F && Math.abs(F.u[0] * uy - F.u[1] * ux) < .05) return null }
  // bord entre deux pièces, sans mur tracé : type inconnu, on laisse faire
  const m = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];
  if (!W.wall && roomsOf(s.lvl).some(r => r.type !== 'exterieur' && rsides(r).some(sd => Math.abs((sd.b[0] - sd.a[0]) / sd.L * uy - (sd.b[1] - sd.a[1]) / sd.L * ux) < .05 && segDist(m, sd.a, sd.b) < .05))) return null;
  if (supported(s.lvl, s.a) && supported(s.lvl, s.b)) return null;
  return 'Une poutre doit s\'appuyer sur un mur porteur, une façade ou des poteaux à ses deux extrémités. Tracez le mur en « porteur » ou posez des poteaux.';
}

/** Changer le type d'un mur tracé : refusé s'il porte quelque chose qui ne va pas avec. */
export function wallKindRule(w, k) {
  const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); if (L < .01) return null;
  const ux = (w.b[0] - w.a[0]) / L, uy = (w.b[1] - w.a[1]) / L, on = p => segDist(p, w.a, w.b) < .03;
  if (k === 'cloison' && Object.values(C.items || {}).some(s => s.lvl === w.lvl && s.kind === 'poutre' && (() => { const l = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); return l > .05 && Math.abs((s.b[0] - s.a[0]) / l * uy - (s.b[1] - s.a[1]) / l * ux) < .05 && on([(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2]) })())) return 'Une poutre est posée dans ce mur : il reste porteur tant qu\'elle y est.';
  return null;
}

/** Une poutre passe au-dessus de l'ouverture (dans son axe, entre ses appuis). */
export const hasBeamOver = o => !!beamOverOf(o);
/** Poutre posée au-dessus de l'ouverture (dans l'axe du mur), sinon undefined. */
export function beamOverOf(o) {
  return Object.values(C.items || {}).find(s => {
    if (s.lvl !== o.lvl || s.kind !== 'poutre' || sPh(s) === 'demol') return false;
    const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); if (L < .05) return false;
    const ux = (s.b[0] - s.a[0]) / L, uy = (s.b[1] - s.a[1]) / L, t = (o.x - s.a[0]) * ux + (o.y - s.a[1]) * uy, n = Math.abs((o.x - s.a[0]) * uy - (o.y - s.a[1]) * ux);
    return (o.dir === 'h' ? Math.abs(uy) < .05 : Math.abs(ux) < .05) && n < .15 && t > 0 && t < L;
  });
}
/** Ouverture dans un mur tracé en porteur. */
// en façade, une baie a toujours son linteau (comme sur les façades non tracées) : l'alerte ne vise que les porteurs intérieurs
const inDrawnPorteur = o => { const W = opAt(o); return !!W.wall && W.wall.k === 'porteur' && !W.ext };

/** Murs extérieurs de deux pièces voisines presque en face, à moins de 15 cm : deux mesures qui ne tombent pas juste entre elles.
    Seulement pour les pièces dessinées par leurs mesures entre murs (`rk`), et tant qu'on n'a pas dit que c'est voulu. */
function ecarts(lid) {
  const A = wallModel(lid).all.filter(s => s.out && s.rid && C.rooms[s.rid]), out = [], seen = new Set();
  for (const s of A) for (const t of A) {
    if (s.rid === t.rid || s.u[0] * t.u[0] + s.u[1] * t.u[1] < .999) continue;
    const dx = t.a[0] - s.b[0], dy = t.a[1] - s.b[1], e = Math.abs(dx * s.n[0] + dy * s.n[1]); if (e < .008 || e > .151 || Math.abs(dx * s.u[0] + dy * s.u[1]) > .02) continue;
    const [a, b] = [C.rooms[s.rid], C.rooms[t.rid]].sort((p, q) => (+q.rk || 0) - (+p.rk || 0)); if (a.rk == null || b.rk == null || (a.ecok || []).includes(b.id)) continue;
    const c = Math.round(e * 100), k = a.id + b.id + c + (Math.abs(s.u[0]) > .5); if (seen.has(k)) continue; seen.add(k);
    out.push({ lvl: lid, k: 'warn', ec: b.id, ref: { k: 'room', id: a.id }, x: s.b[0], y: s.b[1], msg: `« ${a.n} » et « ${b.n} » ne tombent pas en face : ${c} cm d'écart sur le mur extérieur. Une mesure est sans doute à reprendre, ou le mur a vraiment ce décalage.` });
  }
  return out;
}

/** Vérification de tout ce qui est posé : [{ lvl, k:'err'|'warn', ref:{k:'open'|'item', id}, x, y, msg }].
    err : contraire aux règles de pose ; warn : possible, mais il manque quelque chose (souvent l'IPN). */
export function checkAll() {
  const out = Object.keys(C.levels || {}).flatMap(ecarts);
  for (const o of Object.values(C.openings)) {
    if (!inState(opPh(o))) continue; // masquée dans ce mode (à créer en existant, supprimée en projet)
    const e = openRule(o);
    if (e) { out.push({ lvl: o.lvl, k: 'err', ref: { k: 'open', id: o.id }, x: o.x, y: o.y, msg: e }); continue }
    if (hasBeamOver(o) || opPh(o) !== 'neuf') continue; // ouverture existante : son linteau est déjà là
    if (openWarn(o)) out.push({ lvl: o.lvl, k: 'warn', ref: { k: 'open', id: o.id }, x: o.x, y: o.y, msg: 'Galandage dans un mur porteur sans IPN ni poutre sur la porte et sa poche.' });
    else if (inDrawnPorteur(o)) out.push({ lvl: o.lvl, k: 'warn', ref: { k: 'open', id: o.id }, x: o.x, y: o.y, msg: 'Ouverture dans un mur porteur sans linteau ni poutre au-dessus.' });
  }
  for (const s of Object.values(C.items || {})) if (s.kind === 'poutre' && inState(sPh(s))) {
    const e = beamRule(s); if (e) out.push({ lvl: s.lvl, k: 'err', ref: { k: 'item', id: s.id }, x: (s.a[0] + s.b[0]) / 2, y: (s.a[1] + s.b[1]) / 2, msg: e });
  }
  return out;
}
/** Repères au plan autour des éléments à revoir du niveau. */
/** Anomalies d'un élément, à afficher en tête de sa fiche (même texte que la vérification du plan). */
/** Boutons pour poser ce qui manque au-dessus d'une ouverture : linteau (petite ouverture, en premier) ou IPN (grande ouverture, galandage). */
export function beamBtns(id, cls = 'b w') {
  const o = C.openings[id]; if (!o) return '';
  const big = o.kind === 'galandage' || (+o.w || .8) > LINTEAU_MAX;
  const L = `<button class="${cls}" data-ipnover="${id}" data-bp="beton" title="Linteau béton, 20 cm d'appui de chaque côté">Poser un linteau</button>`, I = `<button class="${cls}" data-ipnover="${id}" data-bp="IPN" title="IPN acier, 20 cm d'appui de chaque côté">Poser un IPN</button>`;
  return `<div class="row2 bmb">${big ? I + L : L + I}</div><p class="note" style="margin:2px 0 10px">Elle existe déjà ? <button class="lnk" data-oph="garde">Marquer comme existante</button> (son linteau est en place).</p>`;
}
/** Au-delà de cette largeur (m), on propose d'abord l'IPN plutôt qu'un linteau. */
export const LINTEAU_MAX = 1.2;
export function issueBox(k, id) {
  const A = checkAll().filter(c => c.ref.k === k && c.ref.id === id); if (!A.length) return '';
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  return `<div class="chk iss">${A.map(c => `<div class="${c.k}"><i aria-hidden="true">!</i><span><b>${c.ec ? 'Écart de mesure' : c.k === 'err' ? 'Mal placé' : 'À compléter'}</b>${esc(c.msg)}${c.ec && !S.ro ? ` <button type="button" class="lnk" data-ecok="${esc(c.ref.id + ':' + c.ec)}">C'est voulu</button>` : ''}</span></div>`).join('')}</div>${A.some(c => c.k === 'warn') && k === 'open' && !S.ro ? beamBtns(id) : ''}`;
}
export function checkSvg(lid, u) {
  return checkAll().filter(c => c.lvl === lid).map(c => { const col = c.k === 'err' ? '#d8322a' : '#b45309', r = 16 * u;
    return `<g pointer-events="none"><circle cx="${c.x}" cy="${c.y}" r="${r}" fill="${col}" fill-opacity=".12" stroke="${col}" stroke-width="${2.2 * u}" stroke-dasharray="${5 * u} ${3 * u}"/><circle cx="${c.x + r * .75}" cy="${c.y - r * .75}" r="${7 * u}" fill="${col}"/><text x="${c.x + r * .75}" y="${c.y - r * .75}" dy="${3.8 * u}" text-anchor="middle" font-size="${10.5 * u}" font-weight="900" fill="#fff">!</text></g>` }).join('');
}

/** Toucher une ligne de la vérification : on va au niveau de l'élément et on le sélectionne. */
export function init() {
  document.addEventListener('click', e => {
    const z = e.target.closest('[data-ecok]');
    if (z && !S.ro) { const [i, o] = z.dataset.ecok.split(':'), r = C.rooms[i]; if (r) commit('Écart noté comme voulu', () => put('rooms', { ...r, ecok: [...(r.ecok || []), o] })); return }
    const b = e.target.closest('[data-chk]'); if (!b) return;
    const [k, id] = b.dataset.chk.split(':'), x = k === 'open' ? C.openings[id] : k === 'room' ? C.rooms[id] : C.items[id]; if (!x) return;
    S.lvl = x.lvl; S.mode = 'plan'; S.tool = 'select'; S.sel = null; S.selW = null;
    if (k === 'open') { S.selO = id; S.v = { k: 'open', id } } else if (k === 'room') { S.selO = null; S.sel = id; S.v = { k: 'room', id } } else { S.selO = null; S.v = { k: 'item', id } }
    import('./panels').then(m => m.renderAll());
  });
}
