// Quelle maison est ouverte, et avec quels droits.
export type Role = 'proprietaire' | 'coproprietaire' | 'artisan' | 'lecteur';
export type Mode =
  | { kind: 'local'; id?: string } // maison de l'appareil : 'local' (la première) ou 'local-…'
  | { kind: 'sample' } // maison d'exemple : bac à sable, régénérée à chaque ouverture
  | { kind: 'house'; house: string; name: string; role: Role; email: string };

export const ROLES: Record<Role, { n: string; d: string }> = {
  proprietaire: { n: 'Propriétaire', d: 'Modifie tout, gère les membres' },
  coproprietaire: { n: 'Co-propriétaire', d: 'Modifie tout, peut inviter' },
  artisan: { n: 'Artisan', d: 'Consulte tout, met à jour le planning' },
  lecteur: { n: 'Lecteur', d: 'Consulte seulement' },
};

let resolve!: (m: Mode) => void;
/** Résolu quand l'utilisateur a choisi : maison en ligne ou appareil seul. */
export const ready = new Promise<Mode>((r) => (resolve = r));
export let mode: Mode | null = null;
export function choose(m: Mode) {
  mode = m;
  resolve(m);
}

// Préférences gardées sur l'appareil.
const K = { house: 'mareno.house', local: 'mareno.local', invite: 'mareno.invite' };
export const pref = {
  get house() { return localStorage.getItem(K.house); },
  set house(v: string | null) { v ? localStorage.setItem(K.house, v) : localStorage.removeItem(K.house); },
  get local() { return localStorage.getItem(K.local) === '1'; },
  set local(v: boolean) { v ? localStorage.setItem(K.local, '1') : localStorage.removeItem(K.local); },
  get invite() { return localStorage.getItem(K.invite); },
  set invite(v: string | null) { v ? localStorage.setItem(K.invite, v) : localStorage.removeItem(K.invite); },
};
