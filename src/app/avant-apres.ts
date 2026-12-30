// @ts-nocheck
/* Avant et après travaux (refonte, étape 3) : deux petites images de la maison, à cliquer pour passer de l'une à l'autre.
   Ce qui change avant travaux change aussi après ; l'inverse, jamais. Une porte, un mur ou un escalier changé après travaux se dédouble :
   l'ancien reste avant, à démolir, le nouveau est à créer. Les pièces gardent leurs deux mesures dans le même objet (`ap`, state.ts).
   Chargé à la demande par menu.ts. */
import { $, C, S, brut, esc, inRoom, levels, r3, rlabel, roomsOf, rpts, tasks, uid } from './state';
import { V } from './vars';
import { segDist } from './geom';
import { demolWalls, isStr, opPh, phase, setPhase, sPh, wPh } from './phase';
import { same } from './fusion';
import { commit, del, put } from './save';
import { OK, onWall, opens } from './openings';
import { bodySvg, opBand } from './thick';
import { wallsOf } from './walls';
import { isStair } from './items';
import { structName } from './struct';
import { delRoom } from './rooms';
import { renderAll } from './panels';
import { bas } from './zoom';
import { barre, battants } from './noms';
import { STL } from './ref';
import '../styles/avant-apres.css';

const dans = (ph, fn) => { const o = S.phase; S.phase = ph; try { return fn(); } finally { S.phase = o; } };
const DOUBLE = ['openings', 'walls', 'items'];
const st = (c, x) => c === 'openings' ? opPh(x) : c === 'walls' ? wPh(x) : c === 'items' && isStr(x) ? sPh(x) : x.ph || 'garde';

const FORME = ['x', 'y', 'w', 'd', 'poly', 'rk', 'nu', 'dans', 'angles'];
/** Pièces réunies après travaux (`nul`) : les démolir, ou y renoncer, vaut pour toutes. Si l'une a été gardée seule entre-temps, elles se séparent : aucune ne disparaît. */
function reunies(ops) {
  for (const { col, id, before, after } of [...ops]) {
    const r = C.rooms[id]; if (col !== 'rooms' || !before || !after || !r) continue; const a = after.ph === 'demol'; if ((before.ph === 'demol') === a) continue;
    const L = Object.values(C.rooms).filter((q) => q.nul === id);
    if (a) { for (const q of L) if (!['demol', 'neuf'].includes(q.ph)) put('rooms', { ...q, ph: 'demol', phA: q.ph || 'garde', avec: id }); continue; }
    const seule = L.some((q) => q.ph !== 'demol');
    for (const q of L) if (q.avec === id || seule && q.ph !== 'demol') { const { avec, phA, nul, ...z } = q; put('rooms', { ...z, ph: phA || q.ph || 'garde', ...(seule ? {} : { nul }) }); }
    if (seule) dans('projet', () => { const v = C.rooms[id], b = brut(v); put('rooms', { ...v, ...Object.fromEntries(FORME.map((k) => [k, b[k]])) }); });
  }
}
/** Les pièces qui ne font plus qu'une avec celle-ci après travaux. */
const avecElle = (r) => Object.values(C.rooms).filter((q) => q.id !== r.id && q.ph === 'demol' && (q.avec === r.id || r.avec && (q.id === r.avec || q.avec === r.avec)));
const et = (L) => L.length > 1 ? `${L.slice(0, -1).join(', ')} et ${L.at(-1)}` : L[0];

// ------------------------------------------------------------------ un changement fait après travaux ne touche jamais l'avant
/** À la fin de chaque action (save.ts) : `ops` est complété par ce qu'elle entraîne. */
V.apres = (ops) => {
  reunies(ops);
  // porte, mur, structure ou escalier changé pour lui-même : il se dédouble. Une porte ou un escalier qui ne fait que suivre une pièce garde ses deux places (`ap`).
  const suit = ops.some((o) => ['rooms', 'levels'].includes(o.col) && !same(o.before?.ap, o.after?.ap));
  const fait = [...ops], purge = fait.some((o) => o.col === 'levels' && !o.after);
  if (phase() === 'projet' && !purge) for (const { col, id, before, after } of fait) {
    if (!DOUBLE.includes(col) || !before || ['neuf', 'demol'].includes(st(col, before)) || before.ne) continue;
    const cur = C[col][id], b = cur && brut(cur);
    if (!after) { if (!cur && !fait.some((o) => o.col === col && o.id === id && o.after)) put(col, { ...before, ph: 'demol' }); continue; }
    if (b?.ap && !(suit && col !== 'walls') && !same(before.ap, b.ap) && !['neuf', 'demol'].includes(st(col, b))) {
      const { ap, ...vieux } = b, { ap: _, ...neuf } = cur;
      put(col, { ...neuf, ph: 'neuf' }); put(col, { ...vieux, id: uid(col[0]), ph: 'demol', de: id });
    }
  }
  // une pièce ou un mur démoli emporte ses portes et fenêtres ; gardé finalement, il les rend, sauf sur un mur qui reste à démolir
  for (const c of ['rooms', 'walls']) for (const { col, id, before, after } of fait) {
    if (col !== c || !after || !C[c][id]) continue;
    const b = before ? st(c, before) : '', a = st(c, after); if (b === a) continue;
    if (a === 'demol') {
      const L = c === 'rooms' ? dans('projet', () => { const r = C.rooms[id], R = roomsOf(r.lvl).filter((q) => q.type !== 'exterieur'); return opens(r.lvl).filter((o) => onWall(o, r) && !R.some((q) => onWall(o, q)) && !wallsOf(r.lvl).some((w) => segDist([o.x, o.y], w.a, w.b) < .05)); }) : [];
      for (const o of L) if (opPh(o) === 'neuf') del('openings', o.id); else put('openings', { ...o, ph: 'demol', phA: opPh(o), avec: id });
      for (const x of fait) { const o = x.col === 'openings' && x.before && x.after && C.openings[x.id]; if (o && opPh(o) === 'demol' && opPh(x.before) !== 'demol' && !o.avec) put('openings', { ...o, phA: opPh(x.before), avec: id }); }
    } else if (b === 'demol') for (const o of Object.values(C.openings)) if (o.avec === id && opPh(o) === 'demol') {
      const w = demolWalls(o.lvl).find((w) => segDist([o.x, o.y], w.a, w.b) < .05), { avec, phA, ...q } = o;
      put('openings', w ? { ...o, avec: w.id } : { ...q, ph: phA || 'garde' });
    }
  }
};

// ------------------------------------------------------------------ les deux images
const niveau = () => C.levels[S.lvl] ? S.lvl : (levels().find((l) => l.ground) || levels()[0])?.id;
/** Rien à comparer tant que la maison n'a pas deux pièces et une porte : le guide y mène. */
export const deuxOui = () => S.ready && (phase() === 'projet' || ['rooms', 'openings', 'walls', 'items'].some((c) => Object.values(C[c]).some((x) => x.ph && x.ph !== 'garde')) || Object.keys(C.openings).length > 0 && Object.values(C.rooms).filter((r) => r.type !== 'exterieur').length > 1);
const tout = (lid) => [...Object.values(C.rooms).filter((r) => r.lvl === lid).map((r) => ['rooms', r]), ...Object.values(C.openings).filter((o) => o.lvl === lid).map((o) => ['openings', o]), ...Object.values(C.walls).filter((w) => w.lvl === lid).map((w) => ['walls', w]), ...Object.values(C.items).filter((i) => i.lvl === lid).map((i) => ['items', i])];
const chemin = (P) => 'M' + P.map((p) => p.map(r3).join(' ')).join('L') + 'Z';
const bande = (o) => { const B = opBand(o), c = B ? B.o : o, T = Math.max(.18, B ? B.T : .2), w = +o.w || .8, h = o.dir === 'h'; return [c.x - (h ? w : T) / 2, c.y - (h ? T : w) / 2, h ? w : T, h ? T : w].map(r3); };
function image(lid, ph) {
  return dans(ph, () => {
    const R = roomsOf(lid), T = ph === 'projet' ? tout(lid) : [], neuf = T.filter(([c, x]) => st(c, x) === 'neuf'), demol = T.filter(([c, x]) => st(c, x) === 'demol'), D = (c, L) => L.filter((x) => x[0] === c).map((x) => x[1]);
    const trait = (w, k) => `<path d="M${w.a.join(' ')}L${w.b.join(' ')}" stroke="${k}" stroke-width="${Math.max(.22, +w.t || 0)}"/>`;
    const svg = R.map((r) => `<path d="${chemin(rpts(r))}" fill="${r.type === 'exterieur' ? 'none' : '#fff'}"${r.type === 'exterieur' ? ' stroke="#55585f" stroke-width=".08" stroke-dasharray=".25 .2"' : ''}/>`).join('')
      + bodySvg(lid, .05, R, wallsOf(lid), '#24262c', '#24262c', .05, undefined, ph === 'projet' ? { col: 'var(--c-neuf)', fill: 'var(--c-neuf)' } : null)
      + wallsOf(lid).map((w) => trait(w, wPh(w) === 'neuf' && ph === 'projet' ? 'var(--c-neuf)' : '#24262c')).join('')
      + D('rooms', neuf).filter((r) => r.type === 'exterieur').map((r) => `<path d="${chemin(rpts(r))}" fill="none" stroke="var(--c-neuf)" stroke-width=".3"/>`).join('')
      + opens(lid).map((o) => { const [x, y, w, h] = bande(o), n = ph === 'projet' && opPh(o) === 'neuf'; return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"${n ? ' stroke="var(--c-neuf)" stroke-width=".14"' : ''}/>`; }).join('')
      + D('rooms', demol).map((r) => `<path d="${chemin(rpts(r))}" fill="var(--c-demol)" stroke="var(--c-demol)" stroke-width=".25"/>`).join('') + D('walls', demol).map((w) => trait(w, 'var(--c-demol)')).join('')
      + D('openings', demol).map((o) => { const [x, y, w, h] = bande(o); return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--c-demol)" stroke="var(--c-demol)" stroke-width=".12"/>`; }).join('');
    return { svg, neuf: neuf.length, demol: demol.filter(([, x]) => !x.avec).length };
  });
}
/** Ce qui change sur ce niveau. */
function cadre(lid) {
  const P = ['existant', 'projet'].flatMap((ph) => dans(ph, () => Object.values(C.rooms).filter((r) => r.lvl === lid).flatMap(rpts))).concat(Object.values(C.walls).filter((w) => w.lvl === lid).flatMap((w) => [w.a, w.b]));
  if (!P.length) return '0 0 10 8'; const X = P.map((p) => p[0]), Y = P.map((p) => p[1]), m = .6, x = Math.min(...X) - m, y = Math.min(...Y) - m;
  return [x, y, Math.max(...X) + m - x, Math.max(...Y) + m - y].map(r3).join(' ');
}
let clef = '', fait = '';
/** Les deux images de la maison, avant et après travaux ; un clic change de moment. */
export function deuxMaisons() {
  const lid = niveau(); if (!lid || !deuxOui()) return '';
  const k = JSON.stringify([lid, tout(lid).map(([, x]) => x), Object.values(C.rooms).filter((r) => r.lvl === lid).map((r) => r.ap), C.levels[lid].shell, C.levels[lid].ext, C.levels[lid].int, phase(), S.mode, S.ro]);
  if (k === clef) return fait;
  const vb = cadre(lid), cur = phase(), un = (ph, nom) => {
    const I = image(lid, ph), on = cur === ph, dit = ph === 'projet' ? [I.demol && `${I.demol} à démolir`, I.neuf && `${I.neuf} à créer`].filter(Boolean).join(', ') || (tout(lid).some(([, x]) => x.ap || x.ne || x.nul) ? 'Mesures changées' : 'Aucun changement') : '';
    return `<button type="button" data-phase="${ph}" aria-pressed="${on}"><svg viewBox="${vb}" aria-hidden="true">${I.svg}</svg><span class="ddt"><b>${nom}</b>${dit ? `<small>${dit}</small>` : ''}<em>${on ? S.ro || S.phone || S.mode !== 'plan' ? 'Vous êtes ici' : 'Vous dessinez ici' : S.phone ? 'Touchez pour voir' : 'Cliquez pour voir'}</em></span></button>`;
  };
  clef = k; return fait = `<div class="deux" role="group" aria-label="Avant ou après travaux">${un('existant', 'Avant travaux')}${un('projet', 'Après travaux')}</div>`;
}

let tard = 0;
/** Petit écran, fenêtre basse et téléphone n'ont pas la place à gauche : deux boutons dans la barre du haut (tools.ts), et au téléphone les images en bas. */
const grand = () => !S.phone && !bas() && innerWidth > 860;
/** Pose les images sur le plan et la 3D, et le fond bleu d'« Après travaux ». Les images attendent la fin d'un geste. */
export function monter() {
  const ap = phase() === 'projet'; document.body.classList.toggle('ap', ap);
  const ici = grand() && ['plan', '3d'].includes(S.mode) && !S.walk && !S.roofEd && S.ready && !$('#app').classList.contains('dos') && !$('#app').classList.contains('wide');
  // téléphone : l'écran Maison les pose en bas (tel-maison.ts)
  if (S.phone) { document.getElementById('deux')?.remove(); if (!tard) tard = setTimeout(function tel() { if (V.drag) { tard = setTimeout(tel, 200); return; } tard = 0; if (!document.getElementById('pmbas')?.vu?.endsWith(V.deuxTel())) V.maison?.(); }, 60); return; }
  let e = document.getElementById('deux');
  if (!ici || !deuxOui()) { e?.remove(); document.body.classList.remove('adeux'); return; }
  if (!e) { e = document.createElement('div'); e.id = 'deux'; $('#hint').before(e); }
  document.body.classList.add('adeux');
  const poser = () => { tard = 0; if (V.drag) { tard = setTimeout(poser, 200); return; } const h = deuxMaisons(); if (e.clef === clef && e.firstChild) return; const q = e.contains(document.activeElement) && document.activeElement.dataset.phase; e.innerHTML = h; e.clef = clef; if (q) e.querySelector(`[data-phase=${q}]`)?.focus({ preventScroll: true }); };
  if (!e.firstChild || e.querySelector('[aria-pressed=true]')?.dataset.phase !== phase()) { clearTimeout(tard); poser(); } else if (!tard) tard = setTimeout(poser, 120);
}
V.deux = monter;
V.deuxTel = () => deuxOui() ? deuxMaisons() : '';

// ------------------------------------------------------------------ chaque changement porte son nom sur le plan
/** Chaque étiquette prend la première place qui ne cache ni une autre étiquette, ni un nom de pièce, ni un battant, et qui tient à l'écran. */
V.etiquettes = (lid, u, band) => {
  const L = [], croise = (p, q) => p.x < q.x + q.w && p.x + p.w > q.x && p.y < q.y + q.h && p.y + p.h > q.y, noms = V.noms || [], [vx, vy, vw, vh] = V.vbP, B = opens(lid).flatMap(battants), f = 12 * u, h = 20 * u;
  const mets = (P, d) => {
    const w = (d ? 74 : 60) * u; let best = null;
    P.forEach(([x, y], i) => {
      const q = { x: x - w / 2, y: y - h / 2, w, h }, m = 4 * u, dehors = q.x < vx + m || q.x + w > vx + vw - m || q.y < vy + m || q.y + h > vy + vh - m;
      const n = (L.some((o) => croise(o, q)) ? 100 : 0) + (dehors ? 20 : 0) + (noms.some((o) => croise(o, q)) ? 10 : 0) + (B.some((b) => barre([q.x, q.y, w, h], b)) ? 3 : 0) + i / 10;
      if (!best || n < best.n) best = { ...q, n };
    });
    if (!best || best.n >= 100) return;
    const c = best.x + w / 2, y = best.y + h / 2;
    L.push({ ...best, s: `<g data-etq="${d ? 'demol' : 'neuf'}"><rect x="${best.x}" y="${best.y}" width="${w}" height="${h}" rx="${6 * u}" fill="var(--c-${d ? 'demol' : 'neuf'})"/><text x="${c}" y="${y + f * .36}" text-anchor="middle" font-size="${f}" font-weight="700" fill="${d ? '#16171b' : '#fff'}">${d ? 'À démolir' : 'À créer'}</text></g>` });
  };
  const T = tout(lid).map(([c, x]) => [c, x, st(c, x)]).filter((x) => x[2] === 'neuf' || x[2] === 'demol'), R0 = roomsOf(lid);
  const sur = (a, b) => [.5, .32, .68, .2, .8, .1, .9].map((k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
  const places = {
    rooms: (r) => { const n = noms.find((o) => o.id === r.id); if (!n) return [rlabel(r)]; const x = n.x + n.w / 2, y = n.y + n.h / 2; return [[x, n.y + n.h + 13 * u], [x, n.y - 13 * u], [n.x + n.w + 42 * u, y], [n.x - 42 * u, y]]; },
    // sur le mur, sinon juste à côté : au téléphone, le nom de la pièce peut être tout contre
    walls: (w) => { const l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, nx = (w.a[1] - w.b[1]) / l, ny = (w.b[0] - w.a[0]) / l, e = (Math.abs(nx) * 42 + Math.abs(ny) * 15) * u, P = sur(w.a, w.b); return [...P, ...[1, -1].flatMap((s) => P.slice(0, 3).map(([x, y]) => [x + s * nx * e, y + s * ny * e]))]; },
    items: (i) => i.a ? sur(i.a, i.b) : [[i.x, i.y + 18 * u], [i.x, i.y - 18 * u]],
    openings: (o) => {
      const { c, T } = band(o), H = o.dir === 'h', s = R0.some((r) => inRoom(r, H ? c.x : c.x + .5, H ? c.y + .5 : c.y)) ? -1 : 1, w = (+o.w || .8) / 2, dl = ((opPh(o) === 'demol' ? 37 : 30) + 6) * u, n = T / 2 + (H ? 18 * u : dl), l = w + (H ? dl : 18 * u);
      return H ? [[c.x, c.y + s * n], [c.x - l, c.y], [c.x + l, c.y], [c.x, c.y - s * n]] : [[c.x + s * n, c.y], [c.x, c.y - l], [c.x, c.y + l], [c.x - s * n, c.y]];
    } };
  for (const [c, x, p] of T) { if (x.avec || x.id === S.selO || x.id === S.selW || S.v.id === x.id && c !== 'rooms') continue; mets(places[c](x), p === 'demol'); }
  V.etq = L;
  return L.length ? `<g pointer-events="none">${L.map((x) => x.s).join('')}</g>` : '';
};

// ------------------------------------------------------------------ fiche d'un élément à démolir
const QUOI = { room: 'rooms', open: 'openings', wall: 'walls', item: 'items' };
const choisi = () => { const c = QUOI[S.v.k], x = c && C[c]?.[S.v.id]; return x ? [c, x] : null; };
const autour = (w) => dans('existant', () => { const m = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2], l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, n = [(w.a[1] - w.b[1]) / l, (w.b[0] - w.a[0]) / l]; return [1, -1].map((s) => roomsOf(w.lvl).find((r) => inRoom(r, m[0] + s * n[0] * .4, m[1] + s * n[1] * .4))).filter(Boolean); });
function dire(c, x) {
  if (c === 'rooms') return { t: `${x.n} à démolir`, ou: avecElle(x).length ? `Réunie après travaux avec ${et(avecElle(x).map((q) => q.n))} : ${avecElle(x).length > 1 ? 'toutes' : 'les deux'} sont à démolir. Vous pouvez en garder une seule.` : '', tache: `Démolir : ${x.n}`, r: x.id, garder: 'Garder cette pièce' };
  if (c === 'walls') { const R = autour(x), ou = R.length > 1 ? `entre ${R[0].n} et ${R[1].n}` : R[0] ? `de ${R[0].n}` : ''; return { t: 'Mur à démolir', ou, tache: `Démolir le mur ${ou}`.trim(), r: R[0]?.id || '', garder: 'Garder ce mur' }; }
  const n = c === 'openings' ? (OK[x.kind] || OK.porte).n : isStair(x) ? 'Escalier' : structName(x), r = dans('existant', () => roomsOf(x.lvl).find((q) => c === 'openings' ? onWall(x, q) : inRoom(q, x.a ? (x.a[0] + x.b[0]) / 2 : x.x, x.a ? (x.a[1] + x.b[1]) / 2 : x.y)));
  return { t: x.de && C[c][x.de] ? `${n} : ancienne place` : `${n} à retirer`, ou: r ? `dans ${r.n}` : '', tache: `Retirer : ${n.charAt(0).toLowerCase() + n.slice(1)}${r ? ', ' + r.n : ''}`, r: r?.id || '', garder: 'Remettre comme avant' };
}
/** Fiche d'un élément à démolir, vu après travaux ; ou la question posée avant de supprimer une pièce. */
let question = null;
V.fiche = ({ li, sec, note, logo, tuile }) => {
  const q = choisi(); if (!q) { question = null; return null; } const [c, x] = q;
  if (question && (question !== x.id || phase() === 'projet')) question = null;
  if (question) return { t: `Pourquoi retirer ${esc(x.n)} ?`, logo: tuile(x.type), seul: 1, h: sec(li('data-avq="demolir"', logo('outils') || logo('supprimer'), 'Je vais la démolir<small>Elle reste dans « Avant travaux » et passe en jaune dans « Après travaux ».</small>', undefined, 'jaune') + li('data-avq="faux"', logo('effacer'), "Je l'ai mal dessinée<small>Elle disparaît des deux plans, avant et après.</small>", undefined, 'rouge')) + sec(li('data-avq="rien"', logo('sens'), 'Ne rien changer')) };
  if (phase() !== 'projet' || st(c, x) !== 'demol') return null;
  const d = dire(c, x), T = tasks().find((t) => t.t === d.tache);
  return { t: esc(d.t), logo: c === 'rooms' ? tuile(x.type) : logo(c === 'openings' ? x.kind : c === 'walls' ? (x.k === 'porteur' ? 'porteur' : 'cloison') : isStair(x) ? 'escalier' : x.kind === 'poteau' ? 'poteau' : 'poutre'), seul: 1,
    h: (d.ou ? note(esc(d.ou.charAt(0).toUpperCase() + d.ou.slice(1))) : '')
      + (T ? `<div class="fm-s"><b class="fm-gt">La tâche prévue</b><button type="button" class="fm-li" data-task="${esc(T.id)}"><i class="fm-lo" aria-hidden="true">${logo('outils') || ''}</i><span>${esc(T.t)}<small>${esc(STL[T.st] || '')}</small></span></button></div>`
        : S.ro ? '' : `<div class="fm-s"><button type="button" class="b p w" data-new="${esc(d.r)}" data-titre="${esc(d.tache)}" data-lot="demol">Ajouter la tâche</button>${note('Elle rejoint vos travaux, avec sa date et son artisan.')}</div>`)
      + (S.ro ? '' : sec(li('data-garder', logo('sens'), d.garder))) };
};
/** Avant de supprimer une pièce de la maison d'aujourd'hui : est-elle à démolir, ou mal dessinée ? `true` : la question est posée. */
V.demander = (r) => {
  if (S.mode !== 'plan' || S.phone || S.ro || phase() !== 'existant' || (r.ph || 'garde') !== 'garde' || !deuxOui()) return false;
  if (question === r.id) return true;
  question = r.id; S.tool = 'select'; S.sel = r.id; S.selO = S.selW = null; S.v = { k: 'room', id: r.id }; renderAll();
  setTimeout(() => document.querySelector('#fmenu [data-avq]')?.focus({ preventScroll: true }), 30); return true;
};
function garder(c, x) {
  commit(c === 'rooms' ? `${x.n} : on la garde` : 'Remis comme avant', () => {
    if (x.de && C[c][x.de]) { const { de, phA, avec, ...q } = x; del(c, x.id); put(c, { ...q, id: de, ph: 'garde' }); S.v = { ...S.v, id: de }; if (c === 'openings') S.selO = de; if (c === 'walls') S.selW = de; return; }
    const { de, phA, avec, ...q } = x; put(c, { ...q, ph: phA || 'garde' });
  });
}
document.addEventListener('click', (e) => {
  const g = e.target.closest?.('[data-garder],[data-avq]'); if (!g || S.ro) return; const q = choisi(); if (!q) return;
  if (g.dataset.garder !== undefined) { garder(...q); return; }
  const r = q[1], a = g.dataset.avq; question = null;
  if (a === 'rien') renderAll();
  else if (a === 'faux') delRoom(r.id, true);
  else { setPhase('projet'); commit(`${r.n} : à démolir. Vous êtes dans « Après travaux ».`, () => put('rooms', { ...r, ph: 'demol' })); S.sel = r.id; S.v = { k: 'room', id: r.id }; renderAll(); }
});
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !question || S.mode !== 'plan') return; e.preventDefault(); e.stopPropagation(); question = null; renderAll(); }, true);
