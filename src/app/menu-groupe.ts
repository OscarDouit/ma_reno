// @ts-nocheck
/* Réglages communs à plusieurs éléments choisis, dans le menu flottant du plan (voir menu-plan.ts). La liste des éléments reste dans le volet. */
import { C, S, esc, toU, unit, ust } from './state';
import { OCOL, OGLZ, OMAT, OSHUT } from './openings';
import { PH_O, PH_R, PH_S, PH_W, isStr, opPh, pillL, sPh, wPh } from './phase';
import { TYPES } from './ref';
import { WT } from './walls';
import { KN, aReglage, coll, multi, mursChoisis } from './select';
import { mursPiece } from './menu-plan';
import { logo, tuile } from './logos';
import { blocSens } from './sens-mur';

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
const secRoom = (L, li, plier) => plier('usage', logo('autre'), 'Type de pièce', lignes(li, 'rooms.type', Object.entries(TYPES).map(([k, t]) => [k, t.n, tuile(k)]), same(L, r => r.type || 'autre')))
  + `<div class="fm-p">${P('État', 'rooms.ph', Object.entries(PH_R), same(L, r => r.ph || 'garde'))}</div>` + mursPiece(L);
const secWall = (L, li, plier) => lignes(li, 'walls.k', Object.entries(WT).map(([k, w]) => [k, w.n, logo(k)]), same(L, w => w.k || 'cloison'))
  + `<div class="fg fm-f">${num('Épaisseur', 'walls.t', L, w => +w.t || WT[w.k || 'cloison'].t)}</div>${blocSens(li, plier)}<div class="fm-p">${P('État', 'walls.ph', Object.entries(PH_W), same(L, w => wPh(w)))}</div>`;

export function groupes(li, plier, groupe) {
  const M = multi(); if (!M) return '';
  const h = ['rooms', 'walls', 'openings', 'items'].map(k => {
    const L = k === 'walls' ? mursChoisis(M) : M[k].map(id => coll(k)[id]).filter(Boolean); if (!L.length || S.ro) return '';
    const x = k === 'openings' ? secOpen(L) : k === 'rooms' ? secRoom(L, li, plier) : k === 'walls' ? secWall(L, li, plier) : secItem(L);
    return x && groupe(`${L.length} ${L.length > 1 ? KN[k][1] : KN[k][0]}`, x);
  }).join('');
  return S.ro ? '' : (S.mpick ? '<p class="note">Touchez d\'autres éléments pour les ajouter ou les retirer.</p>' + li('data-mpickoff', logo('fini'), 'Terminer l\'ajout') : li('data-mpick', logo('plusieurs'), 'Ajouter d\'autres éléments'))
    + h + (M.sides.length && Object.entries(M).every(([k, l]) => k === 'sides' || !l.length) ? '' : li('data-mdel', logo('supprimer'), 'Supprimer la sélection'));
}
