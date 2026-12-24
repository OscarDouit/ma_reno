/* Première estimation, annoncée avant tout budget (audit passe 4, Q58). Toujours une fourchette : seuls les devis font foi. */
import { C, S, eur, tasks } from './state';
import { byLot, lines } from './qty';
import { supRooms } from './suppose';

/** Environ 20 % de part et d'autre, arrondis à un pas lisible. */
export function fourchette(total: number): [number, number] {
  const pas = total < 2000 ? 100 : total < 10000 ? 500 : total < 100000 ? 1000 : 5000;
  return [Math.max(pas, Math.floor(total * .8 / pas) * pas), Math.ceil(total * 1.2 / pas) * pas];
}
export const texteFourchette = (total: number): string => fourchette(total).map(eur).join(' à ');

/** null : rien à dire (pas de pièce, ou un budget existe déjà) · 0 : il manque des réponses · sinon le total estimé. */
export function estimation(): number | null {
  if ((S as { art?: boolean }).art) return null; // l'artisan ne reçoit pas les budgets : il ne peut pas savoir s'il en manque, ni n'a à voir le total
  if (!Object.keys(C.rooms).length || tasks().some((t: any) => +t.b > 0)) return null;
  if (supRooms().length) return 0;
  const total = Object.values(byLot(lines()) as Record<string, { tot: number }>).reduce((a, x) => a + x.tot, 0);
  return total > 0 ? total : null;
}
/** Encart du Budget vide. */
export function encartEstimation(): string {
  const e = estimation(); if (e == null) return '';
  const n = supRooms().length;
  if (!e) return (S as { ro: boolean }).ro ? '' : `<section class="wcard est" aria-labelledby="est-h"><div><h3 id="est-h">Combien ça va coûter ?</h3><p>Dites ce que vous prévoyez dans ${n > 1 ? `vos ${n} pièces` : 'votre pièce'} : vous aurez une première fourchette, calculée d'après le plan.</p></div><button class="b p s" data-goqty>Obtenir une estimation</button></section>`;
  return `<section class="wcard est" aria-labelledby="est-h"><div><h3 id="est-h">Première estimation : de ${texteFourchette(e)}</h3><p>D'après les surfaces de votre plan et des prix moyens. Seuls les devis font foi.</p></div><button class="b p s" data-goqty>Voir le détail</button></section>`;
}
/** Rappel sous « Vos premiers pas », une fois les travaux confirmés. */
export function ligneEstimation(): string {
  const e = estimation();
  return e ? `<p class="note estl">Première estimation des travaux : <b>de ${texteFourchette(e)}</b>. <button class="lnk" data-goqty>Voir le détail</button></p>` : '';
}
