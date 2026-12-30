/* Tâche commencée puis laissée : gardée quand on change d'écran, de maison ou que la page se recharge, jusqu'à la fermeture de l'onglet
   du navigateur. Rien ne va dans la maison avant « Ajouter la tâche ». Un tiroir par appareil : la saisie n'y a pas la même forme. */
export type Brouillon = { cle: string; page?: string; [champ: string]: unknown };

const MAX = 5;
export function tiroir(appareil: 'bureau' | 'tel') {
  const K = `mareno.tache.${appareil}.${new URLSearchParams(location.search).get('m') || ''}`;
  let L: Brouillon[] = [];
  try { const x = JSON.parse(sessionStorage.getItem(K) || '[]'); if (Array.isArray(x)) L = x; } catch { /* stockage refusé ou illisible : la mémoire suffit */ }
  const ecrire = () => { try { if (L.length) sessionStorage.setItem(K, JSON.stringify(L)); else sessionStorage.removeItem(K); } catch { /* stockage refusé */ } };
  return {
    /** Range ce brouillon à la place du précédent de même clé ; le dernier touché est le dernier de la liste. */
    garder(b: Brouillon) { L = [...L.filter((x) => x.cle !== b.cle), { ...b }].slice(-MAX); ecrire(); },
    oter(cle: string) { L = L.filter((x) => x.cle !== cle); ecrire(); },
    lire: (cle: string): Brouillon | undefined => L.find((x) => x.cle === cle),
    /** Le dernier touché, dans cette page si elle est donnée. */
    dernier: (page?: string): Brouillon | undefined => L.filter((x) => !page || x.page === page).pop(),
  };
}
