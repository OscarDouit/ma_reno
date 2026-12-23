// @ts-nocheck
/* Finitions intérieures d'une pièce : sol, murs et plafond, avec leur teinte, existant et après travaux.
   Champs de la pièce : sol, solT, solP, solTP ; mur, murT, murP, murTP ; pla, plaT, plaP, plaTP (plafond).
   - panneau de la pièce : choix par listes (comme les façades) ;
   - 3D : le sol et les faces intérieures des murs reçoivent la texture du matériau (tex.ts), en vue normale
     (pas en vue « couleur par type », qui garde la couleur du type de pièce). */
import { S, esc } from './state';
import { pillL } from './phase';
import { TX } from './trois';
import { masonry } from './facade';

/** Teintes par famille : [clé, libellé, couleur]. */
const T = {
  bois: [['chclair', 'Chêne clair', '#caa47b'], ['chene', 'Chêne naturel', '#a97c50'], ['miel', 'Miel', '#b98a4e'], ['chfonce', 'Chêne foncé', '#6e4a2e'], ['noyer', 'Noyer', '#5c4030'], ['blanchi', 'Blanchi', '#d8cdbd'], ['grisb', 'Gris vieilli', '#9a948a']],
  car: [['blanc', 'Blanc', '#eeeeea'], ['beige', 'Beige', '#d9cdb7'], ['grisc', 'Gris clair', '#c4c3bf'], ['gris', 'Gris', '#8e8d8a'], ['anthra', 'Anthracite', '#3e4043'], ['noir', 'Noir', '#262626'], ['terre', 'Terre cuite', '#b4633f']],
  cim: [['bleu', 'Bleu', '#3f5d7d'], ['vert', 'Vert', '#5a7a5a'], ['noir', 'Noir', '#2e2e2e'], ['terra', 'Terracotta', '#b05a3c'], ['gris', 'Gris', '#7d7c78']],
  tom: [['rouge', 'Rouge', '#a6492c'], ['rose', 'Rose', '#c47a5a'], ['terre', 'Terre cuite', '#b4633f']],
  pie: [['calcaire', 'Calcaire', '#d2c3a2'], ['travertin', 'Travertin', '#d9c8a8'], ['ardoise', 'Ardoise', '#4c5157']],
  bet: [['clair', 'Gris clair', '#bdbab3'], ['gris', 'Gris', '#8f8c86'], ['taupe', 'Taupe', '#9b8f80'], ['blanc', 'Blanc', '#d8d4cc']],
  moq: [['beige', 'Beige', '#c9bba3'], ['gris', 'Gris', '#8d8b87'], ['bleu', 'Bleu nuit', '#2f3b55'], ['vert', 'Vert', '#5d6b4f']],
  pei: [['blanc', 'Blanc', '#f2f0ea'], ['casse', 'Blanc cassé', '#ece6d8'], ['lin', 'Lin', '#e3d9c6'], ['perle', 'Gris perle', '#cfcdc8'], ['sauge', 'Vert sauge', '#a9b39c'], ['bleug', 'Bleu gris', '#8ea0ad'], ['bleu', 'Bleu', '#5f7a94'], ['rose', 'Rose poudré', '#dcbcb0'], ['ocre', 'Ocre', '#d1a660'], ['terra', 'Terracotta', '#c07a5c'], ['vertf', 'Vert foncé', '#3f5446'], ['anthra', 'Anthracite', '#4a4c4e']],
  fai: [['blanc', 'Blanc', '#f0efea'], ['creme', 'Crème', '#ece4d2'], ['vertd', 'Vert d\'eau', '#a8c3b4'], ['bleu', 'Bleu', '#6f8fa8'], ['vertb', 'Vert bouteille', '#2f5446'], ['gris', 'Gris', '#9a9a97'], ['noir', 'Noir', '#262626']],
  pmur: [['calcaire', 'Calcaire', '#cfbf9b'], ['gres', 'Grès', '#b48a68'], ['granit', 'Granit', '#9d9a93']],
  bri: [['rouge', 'Rouge', '#a35c40'], ['rose', 'Rose orangé', '#c27a5c'], ['blanchie', 'Blanchie', '#d8cfc4']],
  lam: [['chclair', 'Chêne clair', '#caa47b'], ['pin', 'Pin', '#d6b483'], ['blancp', 'Peint en blanc', '#efece4'], ['grisp', 'Peint en gris', '#b9bab4'], ['vertp', 'Peint en vert', '#8fa08a']],
};
/** Matériaux : [libellé, famille de teintes]. */
export const SOLS = { parquet: ['Parquet', 'bois'], plancher: ['Plancher ancien (larges lames)', 'bois'], stratifie: ['Stratifié', 'bois'], carrelage: ['Carrelage grand format', 'car'], ancien: ['Carrelage 30 × 30', 'car'], ciment: ['Carreaux de ciment', 'cim'], tomettes: ['Tomettes', 'tom'], pierre: ['Dallage en pierre', 'pie'], beton: ['Béton ciré', 'bet'], vinyle: ['Sol vinyle, lino', 'car'], moquette: ['Moquette', 'moq'] };
export const PLAFS = { peinture: ['Plâtre peint', 'pei'], chaux: ['Enduit à la chaux', 'pei'], lambris: ['Lambris bois', 'lam'], solives: ['Solives apparentes', 'bois'], dalles: ['Faux plafond en dalles', 'car'], beton: ['Béton brut', 'bet'] };
export const MURS = { peinture: ['Peinture', 'pei'], chaux: ['Enduit à la chaux', 'pei'], papier: ['Papier peint rayé', 'pei'], faience: ['Faïence 20 × 20', 'fai'], metro: ['Carrelage métro', 'fai'], lambris: ['Lambris bois', 'lam'], pierre: ['Pierre apparente', 'pmur'], moellons: ['Moellons apparents', 'pmur'], brique: ['Brique apparente', 'bri'] };
const CAT = { sol: SOLS, mur: MURS, pla: PLAFS };
const teis = (what, k) => T[(CAT[what][k] || [])[1]] || [];
const tOk = (what, k, t) => !!t && teis(what, k).some(x => x[0] === t);
/** Couleur du matériau : la teinte choisie, sinon la première de sa famille. */
export const finColor = (what, k, t) => { const L = teis(what, k); return (L.find(x => x[0] === t) || L[0] || [0, 0, '#ddd'])[2] };
export const finTxt = (what, k, t) => !k || !CAT[what][k] ? '' : CAT[what][k][0] + (tOk(what, k, t) ? ', ' + teis(what, k).find(x => x[0] === t)[1].toLowerCase() : '');
/** Sol déduit du texte libre « Sol actuel » quand rien n'est choisi. */
export function solGuess(txt) {
  const s = String(txt || '').toLowerCase();
  return /tomette/.test(s) ? 'tomettes' : /ciment/.test(s) ? 'ciment' : /parquet/.test(s) ? 'parquet' : /plancher|lame/.test(s) ? 'plancher' : /stratifi/.test(s) ? 'stratifie' : /carrel/.test(s) ? 'carrelage' : /b[ée]ton/.test(s) ? 'beton' : /lino|vinyl/.test(s) ? 'vinyle' : /moquette/.test(s) ? 'moquette' : /pierre|dalle/.test(s) ? 'pierre' : '';
}
/** { k, t } du sol ou des murs dans l'état (existant / projet). */
export function finNow(r, what, ph = S.phase) {
  const k0 = r[what] || (what === 'sol' ? solGuess(r.floor) : ''), t0 = r[what + 'T'] || '', kP = r[what + 'P'], tP = r[what + 'TP'];
  if (ph !== 'projet' || !(kP || tP)) return { k: k0, t: t0 };
  const k = kP || k0; return { k, t: tP || (kP && kP !== k0 ? '' : t0) };
}

// ------------------------------------------------------------------ panneau de la pièce
export function finBlock(r) {
  const row = (what, lab) => {
    const C0 = CAT[what], cur = r[what] || '', g = what === 'sol' && !cur ? solGuess(r.floor) : '', kP = r[what + 'P'] || '', kNow = cur || g;
    const tp = (key, k, none) => teis(what, k).length ? pillL(key.endsWith('TP') ? 'Teinte après travaux' : 'Teinte', 'fset', [['rf:' + key + ':', none], ...teis(what, k).map(([v, n, c]) => ['rf:' + key + ':' + v, n, c])], 'rf:' + key + ':' + (r[key] || '')) : '';
    return `<p class="fint">${lab}${!cur && g ? ' <small>(d\'après « ' + esc(r.floor) + ' »)</small>' : ''}</p>
    <div class="pills">${pillL('Actuel', 'fset', [['rf:' + what + ':', g ? esc(C0[g][0]) : 'Non précisé'], ...Object.entries(C0).map(([k, [n, f]]) => ['rf:' + what + ':' + k, n, T[f][0][2]])], 'rf:' + what + ':' + cur)}${kNow ? tp(what + 'T', kNow, 'Non précisée') : ''}</div>
    <div class="pills">${pillL('Après travaux', 'fset', [['rf:' + what + 'P:', 'Inchangé'], ...Object.entries(C0).map(([k, [n, f]]) => ['rf:' + what + 'P:' + k, n, T[f][0][2]])], 'rf:' + what + 'P:' + kP)}${(kP || kNow) ? tp(what + 'TP', kP || kNow, kP && kP !== kNow ? 'Non précisée' : 'Inchangée') : ''}</div>`;
  };
  return `<details class="add lset finb"${FOPEN ? ' open' : ''}><summary>Sol, murs et plafond <small>${esc([finTxt('sol', finNow(r, 'sol', 'existant').k, finNow(r, 'sol', 'existant').t), finTxt('mur', r.mur, r.murT), finTxt('pla', r.pla, r.plaT)].filter(Boolean).join(' · ').toLowerCase() || 'à préciser')}</small></summary>
  ${row('sol', 'Sol')}${row('mur', 'Murs')}${row('pla', 'Plafond')}
  <p class="note" style="margin-top:6px">Visible en 3D (vue normale ; le plafond se voit en zoomant dans la pièce ; la vue « couleur par type » garde la couleur du type de pièce). La 3D montre les finitions d'« Aujourd'hui » ou d'« Après travaux », selon le bouton choisi.</p></details>`;
}
let FOPEN = false;

// ------------------------------------------------------------------ 3D
const MX = {};
/** Matériau du sol ou des murs : { m, W, H } (motif en mètres), ou null si rien n'est choisi. */
export function finMat(what, k, t) {
  if (!k || !CAT[what][k]) return null; const col = finColor(what, k, t), key = what + k + col; if (MX[key]) return MX[key];
  let P, rough = .85;
  if (what === 'sol') {
    P = k === 'parquet' ? TX.lames(col, { w: .09, L: 1.2 }) : k === 'plancher' ? TX.lames(col, { w: .2, L: 2.4, n: 6, old: true }) : k === 'stratifie' ? TX.lames(col, { w: .19, L: 1.28, n: 6, lam: true })
      : k === 'carrelage' ? TX.carreaux(col, { sx: .6, sy: .6, j: .003, glaze: true }) : k === 'ancien' ? TX.carreaux(col, { sx: .3, sy: .3, j: .004, nx: 6, ny: 6 }) : k === 'vinyle' ? TX.uni(col, 'vinyle')
      : k === 'ciment' ? TX.ciment(col) : k === 'tomettes' ? TX.tomettes(col) : k === 'pierre' ? TX.carreaux(col, { sx: .6, sy: .4, j: .005, joint: '#b9b2a4', off: true, nx: 3, ny: 5, stone: true })
      : TX.uni(col, k);
    rough = k === 'carrelage' ? .35 : k === 'beton' ? .55 : k === 'vinyle' ? .5 : k === 'moquette' ? 1 : /parquet|stratifie/.test(k) ? .6 : .85;
  } else if (what === 'pla') {
    P = k === 'lambris' ? TX.lames(col, { w: .09, L: 2.5, n: 8, lam: true }) : k === 'solives' ? TX.solives(col) : k === 'dalles' ? TX.carreaux(col, { sx: .6, sy: .6, j: .016, joint: '#f1f1ee', nx: 3, ny: 3, stone: true }) : TX.uni(col, k === 'beton' ? 'beton' : k);
    rough = .95;
  } else {
    if (k === 'pierre' || k === 'moellons') { const W = 2.4; P = { ...masonry(k === 'pierre' ? 'pierre' : 'moellons', col, W, W, 220), W, H: W } }
    else if (k === 'brique') P = { ...TX.brique(col, 1.32, .78), W: 1.32, H: .78 };
    else if (k === 'faience') P = TX.carreaux(col, { sx: .2, sy: .2, j: .002, joint: '#e8e6e0', nx: 6, ny: 6, glaze: true });
    else if (k === 'metro') P = TX.carreaux(col, { sx: .15, sy: .075, j: .002, joint: '#e8e6e0', off: true, nx: 6, ny: 10, glaze: true });
    else if (k === 'lambris') P = TX.lames(col, { w: .09, L: 2.5, n: 8, lam: true, vert: true });
    else P = TX.uni(col, k);
    rough = /faience|metro/.test(k) ? .3 : .9;
  }
  const bump = what === 'pla' ? (k === 'solives' ? 2.5 : k === 'peinture' ? .2 : 1) : what === 'sol' ? (k === 'moquette' ? 1 : k === 'vinyle' || k === 'beton' ? .4 : 1.6) : (/peinture|papier/.test(k) ? .3 : k === 'chaux' ? .8 : 1.8);
  // plafond : une seule face, tournée vers le bas (invisible depuis la vue du dessus)
  return MX[key] = { m: TX.texMat(P, bump, { roughness: rough, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, ...(what === 'pla' ? { side: 0 } : {}) }), W: P.W, H: P.H };
}

export function init() {
  document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('finb')) FOPEN = e.target.open }, true);
}
