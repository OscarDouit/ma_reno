import { request } from '@playwright/test';

/** Adresse et clé de la base pendant les tests : elles n'existent pas (voir base-simulee.ts). */
export const ADRESSE_FICTIVE = 'https://base.exemple.invalid';
export const CLE_FICTIVE = 'cle-fictive';
/** Clé secrète des fonctions de api/, pour base.requeteServeur seulement. */
export const CLE_SECRETE_FICTIVE = 'cle-secrete-fictive';

/** Refuse un serveur déjà ouvert sur le port 4173 dont la construction contient l'adresse de la vraie base. */
export default async function preparation() {
  const r = await request.newContext({ baseURL: 'http://localhost:4173' });
  try {
    const page = await (await r.get('/')).text();
    const scripts = [...page.matchAll(/(?:src|href)="([^"]+\.js)"/g)].map((m) => m[1]);
    const code = (await Promise.all(scripts.map(async (s) => (await r.get(s)).text()))).join('\n');
    if (!code.includes(ADRESSE_FICTIVE))
      throw new Error(`Le serveur du port 4173 n'est pas construit avec ${ADRESSE_FICTIVE}. Arrêtez-le, puis relancez npm run e2e.`);
  } finally {
    await r.dispose();
  }
}
