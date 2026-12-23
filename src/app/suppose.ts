// @ts-nocheck
/* « Rénover » supposé, pas choisi (audit passe 4, Q19).
   Une pièce qu'on vient de dessiner n'a pas encore de réponse à « Que prévoyez-vous ? ». On suppose des travaux d'après le
   type de projet pour que l'estimation ait un sens, mais la pièce le dit (`sup`) : aucun choix n'est coché, et l'estimation
   demande de confirmer avant d'aller dans le budget. Les pièces déjà enregistrées n'ont pas `sup` : leur choix reste un choix. */
import { C, S, esc, meta } from './state';
import { newPh } from './phase';
import { commit, put } from './save';

/** État d'une pièce neuve sur le plan. Dessinée en « Après travaux », elle est à créer : rien à supposer. */
export const newCond = () => newPh() === 'neuf' ? { cond: 'renover' } : { cond: meta().proj === 'rafraichir' ? 'rafraichir' : 'renover', sup: 1 };
/** La pièce attend encore une réponse. */
export const isSup = (r) => !!r.sup && r.ph !== 'neuf' && r.ph !== 'demol';
/** La pièce avec une réponse : `set` vient de planSet (panels.ts). */
export const chosen = (r, set = {}) => { const n = { ...r, ...set }; delete n.sup; return n };
export const supRooms = () => Object.values(C.rooms).filter((r) => isSup(r) && r.type !== 'exterieur' && C.levels[r.lvl]);
const VERB = { renover: 'à rénover', rafraichir: 'à rafraîchir' };

/** Question en tête de l'estimation, tant que des pièces sont supposées. */
export function supBox() {
  const L = supRooms(); if (!L.length) return '';
  const n = L.length, s = n > 1 ? 's' : '', K = [...new Set(L.map((r) => r.cond))], v = K.length === 1 ? VERB[K[0]] : 'à rénover ou à rafraîchir';
  return `<div class="banner supb" id="qsup"><p><b>${n} pièce${s} supposée${s} ${v}.</b> Vous n'avez pas encore dit ce que vous y prévoyez : ce montant est provisoire.</p>
   <div class="supl">${L.map((r) => `<button class="lnk" data-editplan="${esc(r.id)}" aria-label="Choisir pour ${esc(r.n)}">${esc(r.n)}</button>`).join('')}</div>
   ${S.ro ? '' : `<button class="b s p" data-supok>Confirmer${n > 1 ? ` les ${n} pièces` : ''}</button>`}</div>`;
}
document.addEventListener('click', (e) => {
  if (!e.target.closest?.('[data-supok]') || S.ro) return;
  const L = supRooms(); if (!L.length) return;
  commit(`${L.length} pièce${L.length > 1 ? 's' : ''} confirmée${L.length > 1 ? 's' : ''}`, () => L.forEach((r) => put('rooms', chosen(r))));
});
