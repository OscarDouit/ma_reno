/** Morceaux de l'application chargés au besoin (3D, Dossier) : « Réessayer » doit marcher après une coupure.
    Jusqu'à une version récente de Chrome, un import() qui a échoué reste en échec tant que la page est ouverte, même une fois
    le réseau revenu. Après un premier échec, on redemande donc le même fichier sous une adresse que le navigateur ne connaît pas. */
const rates = new Map<string, number>();

/** `nom` : nom du fichier sans son empreinte (« trois-lib »). `charger` : l'import() d'origine. */
export async function recharger<T>(nom: string, charger: () => Promise<T>): Promise<T> {
  try { return await charger(); } catch (e) {
    const n = rates.get(nom) ?? 0; rates.set(nom, n + 1);
    const url = n && adresse(nom, e); if (!url) throw e; // premier échec : la personne décide de réessayer
    return await import(/* @vite-ignore */ `${url}?essai=${n}`) as T;
  }
}
/** Adresse du fichier : dans le message d'erreur, sinon parmi ce que la page a demandé. */
export function adresse(nom: string, e: unknown): string | undefined {
  const vus = [...String((e as Error)?.message ?? '').matchAll(/https?:\/\/[^\s'"]+/g)].map((m) => m[0]).concat(performance.getEntriesByType('resource').map((r) => r.name));
  return vus.map((u) => u.split('?')[0]).find((u) => u.startsWith(location.origin + '/') && u.includes(`/${nom}-`) && u.endsWith('.js'));
}
