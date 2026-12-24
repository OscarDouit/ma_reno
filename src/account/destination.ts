/* Où la personne allait, quand un e-mail l'en détourne : mot de passe oublié, premier mot de passe (audit passe 5, NT8).
   L'adresse (?m=<maison>#…) suffit tant que l'on reste sur la page. Le lien de l'e-mail ne la rend pas toujours (modèle
   d'e-mail, adresse de retour refusée) : l'appareil la retient quelques jours, jusqu'à l'ouverture d'une maison. */
const CLE = 'mareno.destination', DUREE = 7 * 864e5;
export type Destination = { m: string; h: string };

export function retenir(m: string, h: string): void {
  try { localStorage.setItem(CLE, JSON.stringify({ m, h, t: Date.now() })); } catch { /* l'adresse de retour suffira */ }
}
export function retenue(): Destination | null {
  try {
    const d = JSON.parse(localStorage.getItem(CLE) || 'null');
    return d && typeof d.m === 'string' && typeof d.h === 'string' && Date.now() - d.t < DUREE ? { m: d.m, h: d.h } : null;
  } catch { return null; }
}
export function oublier(): void {
  try { localStorage.removeItem(CLE); } catch { /* rien à oublier */ }
}

/* Lancement (icône, nouvel onglet) ou page suivante du même onglet ? Tant que l'onglet vit, être sur l'accueil est voulu :
   « Mes maisons », « Précédent », rechargement, déconnexion (audit passe 5, NT9). Lu une seule fois par page. */
function premierePage(): boolean {
  try {
    const vu = sessionStorage.getItem('mareno.onglet');
    sessionStorage.setItem('mareno.onglet', '1');
    return !vu && !document.referrer.startsWith(location.origin + '/'); // lien de l'application ouvert dans un nouvel onglet
  } catch { return false; }
}
export const lancement = premierePage();
