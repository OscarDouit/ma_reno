// Droits qui ne se réduisent pas à « lecture seule » (audit passe 4, Q42 et Q43). La base applique les mêmes règles (migration 0011).
import { mode } from '../account/session';
import { storedId } from '../platform/supabase';
import { S } from './state';

type Tache = { mb?: string; b?: number; s?: number; pay?: unknown[]; dv?: unknown[] };
let moi: string | null | undefined;
/** Compte connecté sur cet appareil. */
export const monId = () => (moi === undefined ? (moi = mode?.kind === 'house' ? storedId() : null) : moi);
/** Maître d'œuvre : modifie tout le planning ; le plan, les montants et le partage restent en lecture. */
export const moe = () => mode?.kind === 'house' && mode.role === 'maitre_oeuvre';
/** Planning en lecture seule : dates, durées, liens, intitulés, pièces. À utiliser à la place de S.ro pour les tâches. */
export const roT = () => S.ro && !moe();
/** Montants de cette tâche visibles : tous, sauf pour l'artisan à qui elle n'est pas confiée. */
export const voit = (t: Tache) => !S.art || (!!t.mb && t.mb === monId());
/** Tâche chiffrée ou confiée : le maître d'œuvre ne la supprime pas. */
export const chiffree = (t: Tache) => !!(+t.b! || +t.s! || t.mb || t.pay?.length || t.dv?.length);
