// @ts-nocheck
/* Parcours débutant : type de projet facultatif (rafraîchir, rénover, agrandir), qui met ses métiers en tête, et première tâche. */
import { S, meta } from './state';
import { LOTS } from './ref';
import { commit, put, toast } from './save';
import { saisir } from './travaux';

export const PROJ = {
  rafraichir: { n: 'Rafraîchir', d: 'Peinture, sols, petits travaux', lots: ['peint', 'sol'] },
  renover: { n: 'Rénover', d: 'Électricité, plomberie, isolation…', lots: ['elec', 'plomb', 'iso', 'chauf'] },
  agrandir: { n: 'Agrandir', d: 'Extension, véranda, combles', lots: ['demol', 'toit', 'menu', 'iso'] },
};
/** Choix du type de projet (facultatif). */
export function projPick(cur = meta().proj || '') {
  return `<div class="projp" role="group" aria-label="Quel type de projet ? (facultatif)"><span>Votre projet <small>(facultatif)</small></span>${Object.entries(PROJ).map(([k, p]) => `<button type="button" data-proj="${k}" aria-pressed="${cur === k}" title="${p.d}">${p.n}</button>`).join('')}</div>`;
}


/** Ce que le type de projet change, en clair. */
const projWhy = (k) => `nous proposerons d'abord : ${PROJ[k].lots.map((l) => LOTS[l].n.toLowerCase()).join(', ')}`;
/** Fiche de la maison : rappel discret du projet choisi à la création, ou choix s'il n'a pas été fait (audit passe 2, N14). */
export function projLine() {
  const k = meta().proj;
  if (!k || !PROJ[k]) return `<div class="projw">${projPick()}</div>`;
  return `<div class="projw"><p class="projr">Type de projet : <b>${PROJ[k].n}</b> · ${projWhy(k)}. ${S.ro ? '' : '<button class="lnk" data-projchg>Changer</button>'}</p></div>`;
}
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-projchg]'); if (b) b.closest('.projw').innerHTML = projPick(); });

/** Métiers dans l'ordre où la fiche « Nouvelle tâche » les propose : ceux du projet d'abord. */
export const metiers = () => { const L = PROJ[meta().proj]?.lots || []; return [...L, ...Object.keys(LOTS).filter((k) => !L.includes(k))]; };

document.addEventListener('click', (e) => {
  const p = e.target.closest?.('[data-proj]');
  if (p && !S.ro) {
    const k = meta().proj === p.dataset.proj ? '' : p.dataset.proj;
    commit('', () => put('meta', { ...meta(), id: 'house', proj: k }));
    p.parentElement.querySelectorAll('[data-proj]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.proj === k)));
    if (k === 'agrandir') toast('L\'extension se dessinera dans « Après travaux ».', false); // le reste est déjà écrit sous le titre
    return;
  }
});
/** « Noter une première tâche » ouvre la même fiche que « Ajouter une tâche », sur un écran où la tâche se verra :
    depuis le Budget ou les Autorisations, on passe d'abord à la liste. */
document.addEventListener('click', async (e) => {
  if (!e.target.closest?.('[data-first]') || S.ro) return;
  if (!S.phone && ['budget', 'dossier', 'artisans'].includes(S.v.k)) (await import('./nav')).go('chantier');
  saisir('tache');
});
