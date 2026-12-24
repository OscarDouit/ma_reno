/** Outils PDF (dossiers /assets/pdf/, voir vite.config.ts) : hors du cache de départ, gardés sur l'appareil au premier usage
    (audit passe 4, Q48). Le service worker s'en charge dès qu'il est actif ; garderOutils() rattrape ce qui a été chargé avant lui. */
const BOITE = 'mareno-pdf', DOSSIER = '/assets/pdf/';

/** Garde les outils PDF déjà chargés par cette page. Renvoie false si l'appareil ne peut rien garder. */
export async function garderOutils(): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  const vus = performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.startsWith(location.origin + DOSSIER));
  try {
    const b = await caches.open(BOITE);
    await Promise.all([...new Set(vus)].map(async (u) => { if (!await b.match(u)) await b.add(u); }));
    return true;
  } catch { return false; }
}

/** Message quand un PDF n'a pas pu être créé : sans réseau, l'outil n'est peut-être pas encore sur l'appareil. */
export const echecPdf = (): string => navigator.onLine
  ? 'Le PDF n\'a pas pu être créé. Rien n\'est perdu : réessayez.'
  : 'Créer un PDF demande une connexion la première fois. Rien n\'est perdu : réessayez une fois connecté.';
