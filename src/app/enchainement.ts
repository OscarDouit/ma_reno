/* Ordre et durée des travaux reportés depuis le métré (audit passe 4, Q20) : un lot commence quand le précédent
   est fini. Calcul seul, sans écran ni enregistrement. */

/** Lots dans l'ordre du chantier. « Autre » n'y est pas : voir ordre(). */
const ORDRE = ['demol', 'toit', 'menu', 'elec', 'plomb', 'chauf', 'iso', 'sol', 'peint'];
/** « Autre » contient la maçonnerie (juste après la démolition) ou seulement le ravalement (à la fin). */
export const ordre = (maconnerie: boolean): string[] => (maconnerie ? ['demol', 'autre', ...ORDRE.slice(1)] : [...ORDRE, 'autre']);

/** Pose hors taxes faite en une semaine par un artisan : ordre de grandeur, pour ne pas donner deux semaines à tout. */
const POSE_SEMAINE = 2000;
export const semaines = (pose: number): number => Math.min(26, Math.max(1, Math.ceil(pose / POSE_SEMAINE)));

const jour = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const texte = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Date de fin, comptée en jours du calendrier (le changement d'heure ne décale rien). */
export const finDe = (d: string, w: number): string => { const x = jour(d); x.setDate(x.getDate() + w * 7); return texte(x); };

export type Lot = { k: string; pose: number };
export type Prevue = { lot: string; d: string; w: number };
/** Début et durée de chaque nouveau lot. Les tâches déjà prévues gardent leurs dates : la suite commence après elles. */
export function enchainer(nouveaux: Lot[], prevues: Prevue[], depart: string, maconnerie = false): Record<string, { d: string; w: number }> {
  const out: Record<string, { d: string; w: number }> = {};
  let libre = depart;
  for (const k of ordre(maconnerie)) {
    for (const t of prevues) if (t.lot === k && t.d) { const f = finDe(t.d, +t.w || 1); if (f > libre) libre = f; }
    const n = nouveaux.find((x) => x.k === k);
    if (n) { const w = semaines(n.pose); out[k] = { d: libre, w }; libre = finDe(libre, w); }
  }
  return out;
}
