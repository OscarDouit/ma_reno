/** three.js chargé au premier besoin (audit passe 4, Q48) : 40 % du code de l'application, inutile pour cocher une tâche.
    THREE reste vide tant que load3() n'a pas abouti. Il ne s'emploie donc que dans une fonction appelée après,
    jamais au chargement d'un module. Un nom nouveau de three.js s'ajoute dans trois-lib.ts. */
import { recharger } from './recharge';

export let THREE: typeof import('./trois-lib') = undefined as never;
/** Dessin de la maquette (maquette.ts) et de ses matériaux (tex.ts), chargés avec three.js. */
export let MQ: typeof import('./maquette') = undefined as never;
export let TX: typeof import('./tex') = undefined as never;
/** Visite à hauteur d'yeux (walk.ts) ; ses boutons et ses gestes sont écoutés par visite.ts. */
export let WK: typeof import('./walk') = undefined as never;
let enCours: Promise<void> | null = null;

export const pret3 = (): boolean => !!THREE;
/** Charge three.js une seule fois ; après un échec (réseau coupé), l'appel suivant essaie de nouveau. */
export function load3(): Promise<void> {
  return enCours ??= recharger('trois-lib', () => import('./trois-lib')).then((m) => { THREE = m; MQ = m.MQ; TX = m.TX; WK = m.WK; }, (e) => { enCours = null; throw e; });
}

let vu = false;
/** Préchargement discret, une fois la maison affichée. Le téléphone et « économiser les données » attendent le premier besoin. */
export function precharger3(): void {
  if (vu || THREE) return; vu = true;
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  const charger = () => { load3().catch(() => { vu = false; }); };
  setTimeout(() => 'requestIdleCallback' in window ? requestIdleCallback(charger, { timeout: 4000 }) : charger(), 1200);
}
