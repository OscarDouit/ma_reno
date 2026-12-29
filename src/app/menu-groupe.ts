// @ts-nocheck
/* Réglages communs à plusieurs éléments choisis, dans le menu flottant du plan (voir menu-plan.ts). La liste des éléments reste dans le volet. */
import { C, S, esc, r3, toU, unit, ust } from './state';
import { V } from './vars';
import { commit, put } from './save';
import { askLen, refuse } from './saisie';
import { newClash, wallKindRule } from './rules';
import { OCOL, OGLZ, OK, OMAT, OSHUT, opGeo, tailler } from './openings';
import { PH_O, PH_R, PH_S, PH_W, inState, isStr, opPh, pillL, sPh, wPh } from './phase';
import { TYPES } from './ref';
import { WT, sideWall } from './walls';
import { KN, coll, multi, mursChoisis, refresh, venu } from './select';
import { mursPiece } from './menu-plan';
import { logo, tuile } from './logos';

/** Valeur commune d'un champ ('*' si différentes). */
const same = (L, f) => { const v = new Set(L.map(f)); return v.size === 1 ? [...v][0] : '*' };
const P = (lab, key, opts, cur) => pillL(lab, 'fset', [...(cur === '*' ? [['ms:' + key + ':*', 'Différents']] : []), ...opts.map(([v, n, h]) => ['ms:' + key + ':' + v, n, h])], 'ms:' + key + ':' + cur);
const num = (lab, key, L, f) => { const v = same(L, f); return `<label>${lab}<span class="uin"><input class="f" type="number" step="${ust()}" inputmode="decimal" data-ms="${key}" value="${v === '*' ? '' : toU(v)}" placeholder="${v === '*' ? 'Différentes' : ''}"><i>${unit()}</i></span></label>` };
function secOpen(L) {
  // un réglage se lit et s'applique sur les seules ouvertures qui l'ont (pas de vitrage sur une porte)
  const p = (lab, f, opts, val = o => o[f] || '') => { const Q = L.filter(o => aReglage(o, f)); return Q.length ? P(lab, 'openings.' + f, opts, same(Q, val)) : '' }, al = L.filter(o => aReglage(o, 'sill'));
  const cols = OCOL.map(([c, n, h]) => [c, n + (/^\d/.test(c) ? ' · RAL ' + c : ''), h]);
  return `<div class="fm-p">${P('État', 'openings.ph', Object.entries(PH_O), same(L, o => opPh(o)))}${p('Menuiserie', 'mat', Object.entries(OMAT))}
  ${p('Vitrage', 'glz', Object.entries(OGLZ))}${p('Volets', 'shut', Object.entries(OSHUT))}
  ${p('Teinte', 'col', [['', 'Selon le matériau'], ...cols])}${p('Teinte des volets', 'colV', [['', 'Comme la menuiserie'], ...cols])}
  ${p('Petits bois', 'pb', [['0', 'Aucun'], ['1', '1 traverse'], ['2', '2 traverses'], ['3', '3 traverses']], o => String(+o.pb || 0))}</div>
  <div class="fg fm-f">${num('Largeur', 'openings.w', L, o => +o.w || .8)}${num('Hauteur', 'openings.h', L, o => +o.h || 2)}${al.length ? num('Allège', 'openings.sill', al, o => +o.sill || 0) : ''}</div>`;
}
const secItem = L => { const st = L.filter(isStr); return st.length ? `<div class="fm-p">${P('État', 'items.ph', Object.entries(PH_S), same(st, s => sPh(s)))}</div>` : '' };
const lignes = (li, key, L, cur) => L.map(([k, n, d]) => li(`data-fset="ms:${key}:${k}"`, d, esc(n), cur === k)).join('');
const secRoom = (L, li, plier) => plier('usage', logo('autre'), 'Type de pièce', lignes(li, 'rooms.type', Object.entries(TYPES).map(([k, t]) => [k, t.n, tuile(k)]), same(L, r => r.type || 'autre')), (t => t === '*' ? 'Différents' : esc((TYPES[t] || TYPES.autre).n))(same(L, r => r.type || 'autre')))
  + `<div class="fm-p">${P('État', 'rooms.ph', Object.entries(PH_R), same(L, r => r.ph || 'garde'))}</div>` + mursPiece(L);
const secWall = (L, li) => lignes(li, 'walls.k', Object.entries(WT).map(([k, w]) => [k, w.n, logo(k)]), same(L, w => w.k || 'cloison'))
  + `<div class="fg fm-f">${num('Épaisseur', 'walls.t', L, w => +w.t || WT[w.k || 'cloison'].t)}</div><div class="fm-p">${P('État', 'walls.ph', Object.entries(PH_W), same(L, w => wPh(w)))}</div>`;

export function groupes(li, plier, groupe, sec) {
  const M = multi(); if (!M) return '';
  const h = ['rooms', 'walls', 'openings', 'items'].map(k => {
    const L = k === 'walls' ? mursChoisis(M) : M[k].map(id => coll(k)[id]).filter(Boolean); if (!L.length || S.ro) return '';
    const x = k === 'openings' ? secOpen(L) : k === 'rooms' ? secRoom(L, li, plier) : k === 'walls' ? secWall(L, li) : secItem(L);
    return x && sec(groupe(`${L.length} ${L.length > 1 ? KN[k][1] : KN[k][0]}`, x), 'type');
  }).join('');
  return S.ro ? '' : sec(S.mpick ? '<p class="note">Touchez d\'autres éléments pour les ajouter ou les retirer.</p>' + li('data-mpickoff', logo('fini'), 'Terminer l\'ajout') : li('data-mpick', logo('plusieurs'), 'Ajouter d\'autres éléments'))
    + h + (M.sides.length && Object.entries(M).every(([k, l]) => k === 'sides' || !l.length) ? '' : sec(li('data-mdel', logo('supprimer'), 'Supprimer la sélection', undefined, 'rouge')));
}

// ------------------------------------------------------------------ appliquer un réglage
/** Une ouverture a-t-elle ce réglage ? Une porte n'a pas de vitrage, un passage pas de menuiserie (mêmes règles que sa fiche seule). */
function aReglage(o, f) {
  const K = OK[o.kind] || OK.porte;
  return f === 'mat' || f === 'col' ? !K.bare : f === 'glz' ? !!K.glass : f === 'pb' ? !!K.glass && !['verriere', 'baie', 'oeil'].includes(o.kind) : f === 'shut' ? !!K.ext
    : f === 'colV' ? !!K.ext && ['battants', 'persiennes', 'roulants'].includes(o.shut) : f === 'sill' ? K.t === 'win' && K.s > 0 || K.sym === 'glass' || +o.sill > 0 : true;
}
const LEN = { w: ['Largeur', .3, 20], h: ['Hauteur', .3, 6], sill: ['Allège', 0, 6], t: ['Épaisseur', .02, 1.2] };
/** Largeur, hauteur ou allège de plusieurs ouvertures, avec les règles d'une seule : celles qui n'ont pas la place gardent leur mesure, et on le dit. */
function taillerTout(L, f, v, el) {
  const essai = o => { const g = opGeo(o); if (f === 'w' && g && v > r3(g.a1 - g.a0) + 5e-4) return null; const q = tailler(o, f, v, g); return newClash(o, q) ? null : q };
  if (!L.some(essai)) { refuse(el, L.length > 1 ? 'Pas assez de place sur leurs murs.' : 'Pas assez de place sur son mur.'); return false }
  let n = 0; const p = (x, s) => `${x} ${KN.openings[x > 1 ? 1 : 0]} ${s}${x > 1 ? 's' : ''}`;
  // chacune est essayée à son tour : deux fenêtres voisines ne doivent pas se recouvrir en grandissant
  commit('Ouvertures modifiées', () => { for (const o of L) { const q = essai(o); if (q) { put('openings', q); n++ } } }, { say: () => p(n, 'modifiée') + (n < L.length ? ` · ${L.length - n} inchangée${L.length - n > 1 ? 's' : ''}, faute de place sur le mur` : '') });
}
/** Applique un réglage à tous les éléments du groupe (une seule annulation). Renvoie false si la valeur est refusée : le message est alors sous le champ. */
function applyMulti(key, raw, el) {
  const M = multi(); if (!M || S.ro || raw === '*') return; const [k, f] = key.split('.'), L = k === 'walls' ? mursChoisis(M) : M[k].map(id => coll(k)[id]).filter(x => x && (k !== 'openings' || aReglage(x, f)) && (k !== 'items' || isStr(x))); if (!L.length) return;
  let v = raw; if (LEN[f]) { v = askLen(el, ...LEN[f]); if (v === null) return false }
  if (k === 'openings' && LEN[f]) return taillerTout(L, f, v, el);
  if (k === 'walls' && f === 't') { if (V.epaissir) { V.epaissir(v); refresh(); return } import('./sens-mur').then(m => { m.epaissirChoix(v); refresh() }); return }
  if (k === 'walls' && f === 'k') { for (const w of L) { const no = wallKindRule(w, v); if (no) { import('./save').then(m => m.toast(no, false)); return } } }
  const col = { rooms: 'rooms', walls: 'walls', openings: 'openings', items: 'items' }[k];
  commit(`${L.length} ${L.length > 1 ? KN[k][1] : KN[k][0]} modifié${k === 'rooms' || k === 'openings' ? 'e' : ''}${L.length > 1 ? 's' : ''}`, () => {
    for (const x of L) {
      if (k === 'walls' && x.side) { // le réglage par défaut n'a pas besoin d'un mur tracé
        const s = x.side; if (f === 'k' && v === x.k || f === 'ph' && v === 'garde' ) continue;
        const w = sideWall(s, f === 'k' ? v : x.k, f === 'k' && !s.out ? WT[v].t : s.t, f === 'ph' ? v : undefined);
        venu.set(w.id, x.id); M.sides = M.sides.filter(q => q !== x.id); if (!M.walls.includes(w.id)) M.walls.push(w.id); put('walls', w); continue;
      }
      const n = { ...x, [f]: v }; if (k === 'openings' && f === 'ph') delete n.exist; if (k === 'walls' && f === 'k') n.t = WT[v].t;
      if (k === 'rooms' && f === 'type' && /^Pièce \d+$/.test(x.n)) n.n = TYPES[v].n.split(' /')[0]; // nom provisoire : comme pour une pièce seule
      put(col, n) }
  });
  if (f === 'ph' && !inState(v)) import('./save').then(m => m.toast('Les éléments passés dans l\'autre état restent sélectionnés : choisissez « Avant travaux » ou « Après travaux » pour les voir.', true));
}
document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.ms; if (!k || S.v.k !== 'multi') return; if (applyMulti(k, e.target.value, e.target) !== false) refresh() });
