// Ce qu'un artisan reçoit et envoie (audit passe 4, Q42) : ses montants seulement, jamais ceux des autres.
// La base applique les mêmes règles (migration 0011) ; tests/roles-sql.test.ts compare les deux. Ici, elles servent :
//   - à purger les copies gardées sur l'appareil d'un artisan avant cette règle ;
//   - tant que la migration 0011 n'est pas exécutée, à cacher ce que la base envoie encore et à ne rien effacer.
import { same } from '../app/fusion';
import type { Json } from './types';

/** Champs d'une tâche qui sont des montants. Tout nouveau champ de ce genre s'ajoute ici et dans tache_artisan (SQL). */
export const MONTANTS = ['b', 's', 'pay', 'dv'] as const;
const FICHE = ['env', 'marge', 'devis', 'aides', 'qty', 'arts'];
/** Collections que l'artisan ne lit pas telles quelles. */
export const RESERVEES = ['tasks', 'meta'];

type Paiement = { id: string; n?: string; m?: number; d?: string; p?: unknown; pd?: string };
const liste = (v: unknown): Paiement[] => (Array.isArray(v) ? v : []);
const paye = (x: Paiement) => x.p === true || x.p === 1;

/** Un élément tel que l'artisan `moi` a le droit de le voir. */
export function masquer(coll: string, d: Json, moi: string | null): Json {
  if (!RESERVEES.includes(coll)) return d;
  const n = { ...d };
  if (coll === 'meta') for (const k of FICHE) delete n[k];
  else if (!moi || d.mb !== moi) for (const k of MONTANTS) delete n[k];
  else if (Array.isArray(d.dv)) n.dv = d.dv.filter((x) => x.ok === 1 || x.ok === true); // pas les devis concurrents
  else delete n.dv;
  return n;
}

/** Identifiants des pièces jointes (devis, factures) que `masquer` retire. */
export function fichiersCaches(d: Json, vu: Json): string[] {
  const ids = (t: Json) => [t.dv, t.pay].flatMap(liste).flatMap((x) => ((x as any).f ?? []).map((f: any) => String(f.id)));
  const garde = new Set(ids(vu));
  return ids(d).filter((id) => !garde.has(id));
}

export type Ecart = { etat: string | null; paiements: Paiement[] | null };
/** Ce que l'artisan a changé depuis `base` : l'état, et les paiements réglés. Le reste ne part pas. */
export function ecart(base: Json | null | undefined, d: Json): Ecart {
  const avant = new Map(liste(base?.pay).map((x) => [x.id, x]));
  const P = liste(d.pay).filter((x) => paye(x) && !same(avant.get(x.id), x));
  return { etat: typeof d.st === 'string' && d.st !== base?.st ? d.st : null, paiements: P.length ? P : null };
}

/** Pose cet écart sur la version complète de la tâche. Null : refusé (la tâche n'est pas confiée à `moi`). */
export function poser(d: Json, e: Ecart, moi: string | null): Json | null {
  const n: Json = { ...d };
  if (e.etat) n.st = e.etat;
  if (!e.paiements) return n;
  if (!moi || d.mb !== moi) return null;
  const avant = liste(d.pay), deja = avant.length ? 0 : +(d.s as number) || 0;
  let pay = [...avant];
  for (const q of e.paiements) {
    const p = pay.find((x) => x.id === q.id);
    if (!p) pay.push({ id: q.id, n: q.n, m: q.m, d: q.d, p: q.p, pd: q.pd });
    else if (!paye(p)) pay = pay.map((x) => (x === p ? { ...x, m: q.m, p: q.p, pd: q.pd } : x));
  }
  // « déjà payé » noté sans détail : il devient une ligne, sinon le total repartirait de zéro
  if (deja > 0 && !pay.some((x) => +x.m! === deja && !x.d)) pay.unshift({ id: 'p-deja', n: 'Déjà payé', m: deja, d: '', p: 1, pd: '' });
  return { ...n, pay, s: Math.round(pay.filter(paye).reduce((a, x) => a + (+x.m! || 0), 0) * 100) / 100 };
}

/** Modification gardée sur l'appareil avant cette règle : seuls restent l'avancement et les paiements notés par l'artisan. */
export function epurer<T extends { data: Json | null; base: Json | null }>(e: T, moi: string | null): T {
  if (!e.data) return { ...e, base: e.base && masquer('tasks', e.base, moi) };
  const data = masquer('tasks', e.data, moi), { paiements } = ecart(e.base, e.data);
  if (paiements && !('pay' in data)) data.pay = paiements; // la base dira si la tâche lui est confiée
  return { ...e, data, base: e.base && masquer('tasks', e.base, moi) };
}
