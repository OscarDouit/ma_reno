// Point d'entrée des services : base de données, fichiers, IA.
import { localAssets, localDb } from './local';
import type { Platform } from './types';

export { assetLoad, assetSrc, setAssetListener } from './local';

export const platform: Platform = {
  use(name: string): Promise<any> {
    if (name === 'db') return Promise.resolve(localDb);
    if (name === 'assets') return Promise.resolve(localAssets);
    // La détection automatique de plan passera par une fonction serveur (étape 2).
    return Promise.reject(new Error('indisponible'));
  },
};
