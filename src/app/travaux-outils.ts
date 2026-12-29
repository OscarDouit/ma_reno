// @ts-nocheck
/* Pièces communes aux écrans Travaux et Budget et à leur fiche (refonte, étape 4) : dessins, lignes, rubriques, état de l'écran. */
import { S, esc, eur, fd, pd } from './state';
import { choixVue } from './onglets';
import { retained } from './pay';
import { pl } from './typo';

const TRACES = {
  outils: 'M14.5 6a4 4 0 0 1 5-1l-2.7 2.7 1.5 1.5L21 6.5a4 4 0 0 1-5.5 5L8 19a2 2 0 0 1-3-3l7.5-7.5A4 4 0 0 1 14.5 6Z',
  personne: 'M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4.5 20.5a7.5 7.5 0 0 1 15 0', euro: 'M17 6.5a6 6 0 1 0 0 11M4 10.5h9M4 13.5h9', plus: 'M12 5v14M5 12h14',
  calendrier: 'M4 6h16v14H4ZM4 10h16M8 3.5V7M16 3.5V7', coche: 'M4 12.5 9.5 18 20 7', note: 'M5 4h14v12l-4 4H5ZM8 9h8M8 13h5',
  lien: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1', piece: 'M4 4h16v16H4ZM12 8.5v7M8.5 12h7',
  supprimer: 'M4 6.5h16M9 6.5V4h6v2.5M6 6.5l1 14h10l1-14M10 10.5v6M14 10.5v6', pdf: 'M6 3h8l4 4v14H6ZM14 3v4h4M9 12h6M9 16h6',
  bouclier: 'M12 3l7.5 3v5.5c0 4.5-3 7.7-7.5 9.5-4.5-1.8-7.5-5-7.5-9.5V6Z', points: 'M5 12h.01M12 12h.01M19 12h.01', metre: 'M3 8h18v8H3ZM7 8v3M11 8v4M15 8v3M19 8v4',
};
export const ic = (k, t = 20, e = 1.8) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${TRACES[k]}"/></svg>`;
export const PLUS = ic('plus', 18, 2.2);
const FLECHE = '<svg class="t4v" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 4l4 4 4-4"/></svg>';
export { FLECHE };

/** « 4 janvier », avec l'année si ce n'est pas celle-ci. */
export const jour = (s) => { const t = typeof s === 'number' ? s : pd(s); return fd(t, { day: 'numeric', month: 'long', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) }); };
export const jourC = (s) => fd(pd(s), { day: 'numeric', month: 'short' });
export const retardTxt = (n) => `En retard de ${pl(n, 'jour')}`;

// ------------------------------------------------------------------ état de l'écran, jamais enregistré
/** finies : tâches terminées montrées · tousP : tous les paiements · plus : « Plus de réglages » ouvert · rub : rubriques dépliées ·
    figeT, figeP : tâches et paiements cochés ici, gardés à leur place jusqu'au changement d'écran · menu : menu ouvert · B : saisie en cours. */
export const E = { page: '', carte: '', finies: false, tousP: false, plus: false, rub: new Set(), figeT: new Map(), figeP: new Set(), menu: '', B: null };

// ------------------------------------------------------------------ morceaux de page
/** Titre, phrase et boutons d'une page, puis le choix de la vue. */
export const tete = (titre, sous, boutons = '', onglet = '', ici = '') => `<div class="t4h"><div><h2>${titre}</h2>${sous ? `<p class="t4s">${sous}</p>` : ''}</div>${boutons ? `<div class="t4b">${boutons}</div>` : ''}</div>${onglet ? `<div class="t4c">${choixVue(onglet, ici)}</div>` : ''}`;
export const bouton = (attr, nom, cls = 'p') => `<button class="b ${cls}" ${attr}>${PLUS}${nom}</button>`;
/** Case à cocher d'un paiement. */
export const caseP = (t, x, nom) => `<button class="t4k" data-tpaytog="${esc(t.id + '|' + x.id)}" aria-pressed="${!!x.p}" title="${x.p ? 'Payé' : 'Noter comme payé'}" aria-label="${x.p ? 'Payé' : 'Noter comme payé'} : ${esc(nom)}, ${eur(+x.m || 0)}"${S.art && !x.p || !S.ro ? '' : ' disabled'}><i>${ic('coche', 15, 3)}</i></button>`;
/** Rubrique repliée de la fiche. */
export const rub = (id, dessin, nom, valeur, corps, cls = '') => `<details class="t4r ${cls}" data-rub="${id}"${E.rub.has(id) ? ' open' : ''}><summary><i>${ic(dessin)}</i><span><b>${nom}</b>${valeur ? `<small>${valeur}</small>` : ''}</span>${FLECHE}</summary><div class="t4rc">${corps}</div></details>`;
export const choix = (L) => `<div class="t4l">${L.map(([attr, nom, on, s]) => `<button type="button" ${attr} aria-pressed="${!!on}"><span>${esc(nom)}</span>${s ? `<small>${s}</small>` : ''}</button>`).join('')}</div>`;
export const action = (attr, dessin, nom, cls = '') => `<button type="button" class="t4a ${cls}" ${attr}><i>${ic(dessin)}</i>${nom}</button>`;
/** Fiche à droite. titre : HTML du titre. */
export const carte = (nom, dessin, titre, sous, corps) => `<aside class="t4f" aria-label="${nom}"><div class="t4fh"><i>${ic(dessin, 21)}</i><div>${titre}${sous || ''}</div><button type="button" class="t4x" data-t4x aria-label="Fermer la fiche" title="Fermer"><svg width="15" height="15" viewBox="0 0 14 14" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12"/></svg></button></div>${corps}</aside>`;
export const prevu = (t) => { const r = retained(t); return r ? +r.m || 0 : +t.b || 0; };
