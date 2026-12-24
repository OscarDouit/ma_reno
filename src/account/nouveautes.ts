// Ce que les autres ont changé dans une maison : « Depuis hier : Léa a ajouté 2 tâches » (audit passe 4, Q63).
// Compté par la base (house_news, migration 0010) ; le texte s'écrit ici.
export type News = { who: string | null; coll: string; added: number; changed: number; removed: number };

/** Nom de chaque sorte d'élément (singulier, pluriel), les plus parlantes d'abord. */
const NOUNS: [string, string, string][] = [
  ['tasks', 'tâche', 'tâches'], ['rooms', 'pièce', 'pièces'], ['walls', 'mur', 'murs'], ['openings', 'ouverture', 'ouvertures'],
  ['items', 'objet', 'objets'], ['elec', 'équipement électrique', 'équipements électriques'], ['circuits', 'circuit', 'circuits'],
  ['plomb', 'élément de plomberie', 'éléments de plomberie'], ['levels', 'niveau', 'niveaux'], ['meta', 'réglage de la maison', 'réglages de la maison'],
];
const list = (a: string[]) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' et ' + a[a.length - 1] : a[0]);

/** Une phrase par personne, sans point final : « Léa a ajouté 2 tâches et modifié 1 pièce ». `max` : actions citées, le reste est compté. */
export function newsLines(rows: News[], max = 3): string[] {
  const people = new Map<string, News[]>();
  for (const r of rows) { const w = r.who || 'Un ancien membre'; people.set(w, [...(people.get(w) ?? []), r]); }
  return [...people].map(([who, rs]) => {
    const acts: [verb: string, n: number, noun: string][] = [];
    for (const [verb, k] of [['ajouté', 'added'], ['modifié', 'changed'], ['supprimé', 'removed']] as const)
      for (const [coll, one, many] of NOUNS) {
        const n = rs.filter((r) => r.coll === coll).reduce((a, r) => a + r[k], 0);
        if (n) acts.push([verb, n, n > 1 ? many : one]);
      }
    if (!acts.length) return '';
    const shown = acts.slice(0, max), rest = acts.slice(max).reduce((a, x) => a + x[1], 0);
    const parts = shown.map(([v, n, w], i) => `${i && shown[i - 1][0] === v ? '' : v + ' '}${n} ${w}`);
    if (rest) parts.push(`fait ${rest} autre${rest > 1 ? 's' : ''} changement${rest > 1 ? 's' : ''}`);
    return `${who} a ${list(parts)}`;
  }).filter(Boolean);
}

/** « Depuis ce matin », « Depuis hier », « Depuis lundi », « Depuis le 3 décembre ». */
export function sinceTxt(iso: string, now = new Date()): string {
  const d = new Date(iso), day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const n = Math.round((day(now) - day(d)) / 864e5);
  if (n <= 0) return `Depuis ${d.toLocaleTimeString('fr-FR', { hour: 'numeric', minute: '2-digit' }).replace(':', ' h ')}`;
  if (n === 1) return 'Depuis hier';
  if (n < 7) return 'Depuis ' + d.toLocaleDateString('fr-FR', { weekday: 'long' });
  return 'Depuis le ' + d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) }).replace(/^1 /, '1er ');
}
