// @ts-nocheck
/* Ordinateur : la maison s'ouvre sur ses tâches quand le chantier est lancé et que l'adresse ne demande rien d'autre (audit
   passe 5, NO8). La liste elle-même est dans travaux-pages.ts ; au téléphone, l'onglet « Chantier » est dans phone.ts. */
import { pd, tasks } from './state';
import { TODAY } from './ref';
import { lateDays } from './etat';
import { pl } from './typo';
import { lire, morceaux } from './adresse';

/** Le chantier a-t-il commencé ? Avant cela, la maison s'ouvre sur son plan. */
export const lance = () => tasks().some((t) => t.st !== 'todo' || (t.d && pd(t.d) <= TODAY));

/** Maison 3D : une ligne vers l'onglet, à la place de l'ancien tableau de bord. */
export function versChantier() {
  const T = tasks(), n = T.filter((t) => lateDays(t) > 0).length, c = T.filter((t) => t.st === 'doing').length;
  return `<button class="lnkrow" data-go="chantier"><span><b>Où en est le chantier</b><small>${c ? pl(c, 'tâche') + ' en cours' : 'aucune tâche en cours'}${n ? ` · <em class="bad">${n} en retard</em>` : ''}</small></span><i aria-hidden="true">›</i></button>`;
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest?.('[data-reprendre]'), s = b && morceaux(b.dataset.reprendre); if (s) (await import('./retour-bureau')).ouvrir(lire(s));
});
