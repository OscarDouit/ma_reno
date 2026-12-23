// Point d'entrée des services : base de données, fichiers, IA.
// Selon le choix fait à l'ouverture : maison en ligne (Supabase) ou appareil seul (IndexedDB).
import { ready } from '../account/session';
import { localAssets, localDb, localDbFor, setRemoteAssets } from './local';
import { houseAssets, houseDb, sb, serverSample } from './supabase';
import type { Platform } from './types';

export { assetLoad, assetSrc, setAssetListener } from './local';

let services: Promise<Record<string, unknown>> | null = null;
function get() {
  services ??= ready.then((m) => {
    if (m.kind === 'sample') return { db: localDbFor('house/exemple/'), assets: localAssets };
    if (m.kind === 'local' && m.id && m.id !== 'local') return { db: localDbFor(`house/${m.id}/`), assets: localAssets };
    if (m.kind === 'local' || !sb) return { db: localDb, assets: localAssets };
    const assets = houseAssets(m.house);
    setRemoteAssets((id) => assets.fetch(id));
    return { db: houseDb(m.house, sb, m.role === 'artisan'), assets, sample: serverSample() };
  });
  return services;
}

export const platform: Platform = {
  async use(name: string): Promise<any> {
    const s = await get();
    if (s[name]) return s[name];
    throw Object.assign(new Error('indisponible'), { code: 'not_granted' });
  },
};
