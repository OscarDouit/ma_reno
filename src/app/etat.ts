/* État d'une tâche écrit en toutes lettres : jamais par la seule couleur (audit passe 4, Q26). */
import { end } from './state';
import { DAY, STL, TODAY } from './ref';

/** Jours de retard sur la fin prévue ; 0 si la tâche est faite ou dans les temps. Même calcul que le téléphone. */
export const lateDays = (t: any): number => (t.st === 'done' || !t.d ? 0 : Math.max(0, Math.round((TODAY - end(t)) / DAY)));
export const lateTxt = (t: any): string => { const n = lateDays(t); return n ? `en retard de ${n} jour${n > 1 ? 's' : ''}` : ''; };
export const stateTxt = (t: any): string => [(STL as Record<string, string>)[t.st] || STL.todo, lateTxt(t)].filter(Boolean).join(' · ');
