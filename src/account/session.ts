// Quelle maison est ouverte, et avec quels droits.
export type Role = 'proprietaire' | 'coproprietaire' | 'maitre_oeuvre' | 'artisan' | 'lecteur';
export type Mode =
  | { kind: 'local'; id?: string } // maison de l'appareil : 'local' (la première) ou 'local-…'
  | { kind: 'sample' } // maison d'exemple : bac à sable, régénérée à chaque ouverture
  | { kind: 'house'; house: string; name: string; role: Role; email: string };

/** Chaque rôle, décrit une seule fois (audit passe 4, Q30) : `n` son nom, `d` ce qu'il permet, dit à la personne qui partage,
    `vous` la même chose dite à la personne concernée (e-mail d'invitation, connexion, partage).
    Phrases complètes : ne pas coller un nom de rôle derrière « que », « de » ou « pour » (« en tant que artisan »).
    Lu aussi par la fonction serveur api/share.ts : rien du navigateur ne doit s'exécuter au chargement de ce fichier. */
export const ROLES: Record<Role, { n: string; d: string; vous: string }> = {
  proprietaire: { n: 'Propriétaire', d: 'Modifie tout et gère les membres.', vous: 'Vous pouvez tout modifier et gérer les membres.' },
  coproprietaire: { n: 'Co-propriétaire', d: "Modifie tout et invite d'autres personnes.", vous: "Vous pouvez tout modifier et inviter d'autres personnes." },
  maitre_oeuvre: { n: "Maître d'œuvre", d: 'Voit tout, montants compris, et modifie tout le calendrier : tâches, dates et liens.', vous: 'Vous voyez tout et vous modifiez tout le calendrier : tâches, dates et liens.' },
  artisan: { n: 'Artisan', d: "Voit le plan et le calendrier, met à jour l'avancement des tâches et note ses dépenses. Ne voit que les montants des tâches que vous lui confiez.", vous: "Vous voyez le plan et le calendrier, vous mettez à jour l'avancement des tâches et vous notez vos dépenses. Vous ne voyez que les montants des tâches qui vous sont confiées." },
  lecteur: { n: 'Lecteur', d: 'Voit tout : plan, 3D, calendrier et budget.', vous: 'Vous voyez tout, sans rien modifier.' },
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
