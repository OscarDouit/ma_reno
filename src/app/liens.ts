/* Ordre entre les tâches et effet d'un retard (audit passe 4, Q37). Calcul seul, sans écran ni enregistrement.
   - t.after (liste d'identifiants) : liens choisis par la personne, liste vide comprise ;
   - sans t.after, les liens sont proposés : la tâche vient après celles d'un lot précédent déjà finies à son début.
   Une tâche ne peut jamais attendre une tâche qui l'attend déjà. */
import { finDe, ordre } from './enchainement';

export type Tache = { id: string; d: string; w: number; lot?: string; st?: string; after?: string[] | null };
export type Change = { d?: string; w?: number; after?: string[] | null };
export type Report = { id: string; d: string };
type Graphe = Map<string, Set<string>>;

export const fin = (t: Tache): string => finDe(t.d, +t.w || 1);
// « Autre » n'a pas de place connue dans l'ordre du chantier : aucun lien n'est proposé
const rang = (t: Tache): number => ordre(false).indexOf(t.lot && t.lot !== 'autre' ? t.lot : '?');
const choisi = (t: Tache): t is Tache & { after: string[] } => Array.isArray(t.after);

/** `a` attend-elle `b`, directement ou non ? */
function attend(g: Graphe, a: string, b: string, vu = new Set<string>()): boolean {
  for (const p of g.get(a) || []) if (p === b || !vu.has(p) && (vu.add(p), attend(g, p, b, vu))) return true;
  return false;
}
/** Liens choisis seulement. Deux personnes peuvent en ajouter en même temps : celui qui fermerait une boucle est ignoré. */
function choisis(T: Tache[]): Graphe {
  const g: Graphe = new Map(T.map((t) => [t.id, new Set<string>()]));
  for (const t of T) if (choisi(t)) for (const p of t.after) if (p !== t.id && g.has(p) && !attend(g, p, t.id)) g.get(t.id)!.add(p);
  return g;
}
/** Pour chaque tâche, celles qu'elle attend. Les liens proposés se limitent aux plus proches (peinture après sols, pas après démolition). */
export function graphe(T: Tache[]): Graphe {
  const g = choisis(T), D = T.filter((t) => t.d).sort((a, b) => a.d.localeCompare(b.d));
  for (const t of D) {
    if (choisi(t) || rang(t) < 0) continue;
    const avant = D.filter((p) => rang(p) >= 0 && rang(p) < rang(t) && fin(p) <= t.d).reverse(), S = g.get(t.id)!;
    for (const p of avant) if (![...S].some((q) => attend(g, q, p.id)) && !attend(g, p.id, t.id)) S.add(p.id);
  }
  return g;
}
export const avantElle = (T: Tache[], id: string): string[] => [...(graphe(T).get(id) || [])];
/** Tâches que l'on peut lui faire attendre sans créer de boucle. */
export function possibles(T: Tache[], id: string): string[] {
  const g = choisis(T);
  return T.filter((p) => p.id !== id && p.d && !attend(g, p.id, id)).map((p) => p.id);
}

/** Effet d'un changement : les tâches à décaler et leur nouveau début. Rien n'avance, et une tâche commencée ou finie ne bouge pas.
    T : les tâches avant le changement, dont on tire les liens. */
export function suite(T: Tache[], id: string, c: Change): Report[] {
  const vieux = T.find((t) => t.id === id); if (!vieux?.d) return [];
  const neuf = { ...vieux, ...c }, liens = 'after' in c, g = graphe(liens ? T.map((t) => (t.id === id ? { ...t, after: c.after } : t)) : T);
  const par = new Map(T.map((t) => [t.id, t])), out: Report[] = [], bout = new Map<string, string>();
  const libre = (t: Tache) => (t.st || 'todo') === 'todo';
  if (liens && libre(neuf)) {
    const lim = [...g.get(id)!].map((p) => par.get(p)!).filter((p) => p.d).map(fin).sort().at(-1);
    if (lim && lim > neuf.d) { neuf.d = lim; out.push({ id, d: lim }); }
  }
  if (fin(neuf) <= fin(vieux)) return out;
  bout.set(id, fin(neuf));
  // chaque tâche est vue après toutes celles qu'elle attend
  const file: string[] = [], vu = new Set<string>();
  const voir = (x: string) => { if (vu.has(x)) return; vu.add(x); for (const p of g.get(x)!) voir(p); file.push(x); };
  for (const t of T) voir(t.id);
  for (const x of file) {
    const t = par.get(x)!; if (x === id || !t.d) continue;
    const lim = [...g.get(x)!].map((p) => bout.get(p)).filter((b): b is string => !!b).sort().at(-1);
    if (!lim || lim <= t.d) continue;
    // commencée : elle garde sa date, mais ce qui la suit attend aussi le retard
    if (!libre(t)) { bout.set(x, lim > fin(t) ? lim : fin(t)); continue; }
    out.push({ id: x, d: lim }); bout.set(x, finDe(lim, +t.w || 1));
  }
  return out;
}
/** Tâches attendues qui ne seront pas finies au nouveau début, quand on avance une tâche. */
export function tropTot(T: Tache[], id: string, d: string): string[] {
  const t = T.find((x) => x.id === id); if (!t || d >= t.d) return [];
  return avantElle(T, id).filter((p) => { const f = fin(T.find((x) => x.id === p)!); return f > d && f <= t.d; });
}
