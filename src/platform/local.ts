// Stockage local : tout reste dans le navigateur (IndexedDB), y compris hors ligne.
// Les autres onglets ouverts sont prévenus des changements (BroadcastChannel).
import * as idb from './idb';
import type { Assets, Database, Json, QuerySnap, SingleSnap } from './types';

const HOUSE0 = 'house/local/'; // la maison de l'appareil ; l'exemple a son propre préfixe (house/exemple/)
const chan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('ma-reno') : null;
type Listener = () => void;
const listeners = new Map<string, Set<Listener>>();

function watch(key: string, fn: Listener): () => void {
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key)!.add(fn);
  return () => listeners.get(key)?.delete(fn);
}
function notify(key: string, local: boolean) {
  listeners.get(key)?.forEach((fn) => fn());
  if (local) chan?.postMessage(key);
}
chan?.addEventListener('message', (e) => notify(String(e.data), false));

const collOf = (path: string) => path.split('/')[0];

/** Base dans le navigateur, sous un préfixe (une maison). */
export function localDbFor(HOUSE: string): Database {
  return {
  collection(name) {
    return {
      onSnapshot(next, error) {
        const emit = async () => {
          try {
            const rows = await idb.entries<Json>('docs', HOUSE + name + '/');
            const snap: QuerySnap = {
              docs: rows.map(([k, v]) => ({ id: k.slice((HOUSE + name + '/').length), data: () => v })),
              metadata: { fromCache: false },
            };
            next(snap);
          } catch (e) {
            error?.(e);
          }
        };
        emit();
        return watch(name, emit);
      },
    };
  },
  doc(path) {
    const key = HOUSE + path;
    return {
      async set(data) {
        await idb.put('docs', key, data);
        chan?.postMessage(collOf(path)); // les autres onglets relisent ; celui-ci a déjà l'état à jour
      },
      async delete() {
        await idb.remove('docs', key);
        chan?.postMessage(collOf(path));
      },
      onSnapshot(next, error) {
        const emit = async () => {
          try {
            const v = await idb.get<Json>('docs', key);
            const snap: SingleSnap = { exists: v !== undefined, data: () => v, metadata: { fromCache: false } };
            next(snap);
          } catch (e) {
            error?.(e);
          }
        };
        emit();
        return watch(collOf(path), emit);
      },
    };
  },
};
}
export const localDb = localDbFor(HOUSE0);

// ---------- fichiers ----------
export const localAssets: Assets = {
  async upload(blob) {
    const id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    await idb.put('blobs', id, blob);
    return { id };
  },
  async delete(id) {
    await idb.remove('blobs', id);
    const u = urls.get(id);
    if (u) URL.revokeObjectURL(u);
    urls.delete(id);
  },
};

const urls = new Map<string, string>();
const loading = new Set<string>();
let onReady: () => void = () => {};
let remote: ((id: string) => Promise<Blob>) | null = null;
/** Source des fichiers absents de l'appareil (maison en ligne). */
export function setRemoteAssets(fn: (id: string) => Promise<Blob>) {
  remote = fn;
}
export function setAssetListener(fn: () => void) {
  onReady = fn;
}
const BLOB = '/_blob/';

/** Adresse affichable d'un fichier enregistré ; vide le temps du chargement (un nouveau rendu suit). */
export function assetSrc(url: string): string {
  if (!url || !url.startsWith(BLOB)) return url;
  const id = url.slice(BLOB.length);
  const u = urls.get(id);
  if (u) return u;
  if (!loading.has(id)) {
    loading.add(id);
    assetLoad(url).then(() => onReady(), () => loading.delete(id));
  }
  return '';
}

export async function assetLoad(url: string): Promise<string> {
  if (!url || !url.startsWith(BLOB)) return url;
  const id = url.slice(BLOB.length);
  const cached = urls.get(id);
  if (cached) return cached;
  const blob = (await idb.get<Blob>('blobs', id).catch(() => undefined)) ?? (remote ? await remote(id) : undefined);
  if (!blob) throw new Error('Fichier introuvable');
  const u = URL.createObjectURL(blob);
  urls.set(id, u);
  return u;
}
