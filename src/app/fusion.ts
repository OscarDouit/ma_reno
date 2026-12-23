// Fusion à trois : ce que l'on a changé soi-même depuis `base`, posé sur ce que l'autre a fait entre-temps.
// Sert à renvoyer une modification faite hors ligne (Q2) et à n'annuler que ses propres changements (Q4).
type Doc = Record<string, any>;
export type Conflit = { champ: string; mien: unknown; autre: unknown };

/** Champs qui n'ont de sens qu'ensemble : une position ou un contour ne se panache pas. */
const BLOCS: Record<string, string[]> = { rooms: ['x', 'y', 'w', 'd', 'poly'], openings: ['x', 'y', 'dir'] };

const objet = (v: any): v is Doc => !!v && typeof v === 'object' && !Array.isArray(v);
/** Égalité de contenu, sans tenir compte de l'ordre des clés (la base les range à sa façon) ; absent vaut undefined. */
export function same(a: any, b: any): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (!objet(a) || !objet(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => same(a[k], b[k]));
}
/** Liste d'éléments identifiés (paiements, devis…) : elle se fusionne élément par élément. */
const liste = (v: any): v is Doc[] => Array.isArray(v) && v.every((x) => objet(x) && typeof x.id === 'string');

type Choix = 'mien' | 'autre';
function valeur(base: any, mien: any, autre: any, choix: Choix, conflit: () => void): any {
  if (same(mien, base) || same(mien, autre)) return autre;
  if (same(autre, base)) return mien;
  if (objet(mien) && objet(autre)) return champs(objet(base) ? base : {}, mien, autre, choix, conflit);
  if (liste(mien) && liste(autre) && (base == null || liste(base))) {
    const par = (l: Doc[] | null | undefined) => new Map((l ?? []).map((x) => [x.id, x]));
    const B = par(base), M = par(mien), A = par(autre), out: Doc[] = [];
    for (const id of new Set([...A.keys(), ...M.keys()])) {
      const v = valeur(B.get(id), M.get(id), A.get(id), choix, conflit);
      if (v !== undefined) out.push(v);
    }
    return out;
  }
  conflit();
  return choix === 'mien' ? mien : autre;
}
function champs(base: Doc, mien: Doc, autre: Doc, choix: Choix, conflit: (k: string) => void): Doc {
  const out: Doc = {};
  for (const k of new Set([...Object.keys(autre), ...Object.keys(mien)])) {
    const v = valeur(base[k], mien[k], autre[k], choix, () => conflit(k));
    if (v !== undefined) out[k] = v;
  }
  return out;
}

/**
 * Applique à `autre` les différences entre `base` et `mien`. Si les deux ont changé la même chose, `choix` tranche
 * et le champ est cité dans `conflits`.
 */
export function fusion(coll: string, base: Doc | null, mien: Doc, autre: Doc, choix: Choix = 'mien'): { data: Doc; conflits: Conflit[] } {
  const B = base ?? {}, noms = new Set<string>(), bloc = BLOCS[coll] ?? [];
  const data = champs(B, mien, autre, choix, (k) => noms.add(k));
  if (bloc.length) {
    bloc.forEach((k) => noms.delete(k));
    const prendre = (o: Doc) => bloc.map((k) => o[k] ?? null);
    const v = valeur(prendre(B), prendre(mien), prendre(autre), choix, () => noms.add(bloc[0]));
    const src = same(v, prendre(autre)) ? autre : mien;
    for (const k of bloc) if (src[k] === undefined) delete data[k]; else data[k] = src[k];
  }
  // Le montant payé se déduit des paiements : deux dépenses notées en même temps s'ajoutent.
  if (coll === 'tasks' && noms.has('s') && data.pay?.length && !same(mien.pay, autre.pay)) {
    data.s = data.pay.filter((p: Doc) => p.p).reduce((a: number, p: Doc) => a + (+p.m || 0), 0);
    noms.delete('s');
  }
  return { data, conflits: [...noms].map((champ) => ({ champ, mien: mien[champ], autre: autre[champ] })) };
}
