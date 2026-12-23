// Petit accès à IndexedDB : documents (JSON) et fichiers (plans importés, photos).
const DB_NAME = 'ma-reno';
const VERSION = 1;
export type Store = 'docs' | 'blobs';

let dbp: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('docs')) db.createObjectStore('docs');
        if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbp;
}

function wrap<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function get<T = unknown>(store: Store, key: string): Promise<T | undefined> {
  const db = await open();
  return wrap(db.transaction(store).objectStore(store).get(key)) as Promise<T | undefined>;
}

export async function put(store: Store, key: string, value: unknown): Promise<void> {
  const db = await open();
  const tx = db.transaction(store, 'readwrite');
  const req = tx.objectStore(store).put(value, key);
  tx.commit?.(); // sans attendre la réponse : page fermée ou rechargée juste après, l'écriture se termine quand même
  await wrap(req);
}

export async function remove(store: Store, key: string): Promise<void> {
  const db = await open();
  await wrap(db.transaction(store, 'readwrite').objectStore(store).delete(key));
}

/** Retire une entrée seulement si `test` l'accepte, d'un seul tenant : un autre onglet a pu la remplacer. */
export async function removeIf<T>(store: Store, key: string, test: (v: T) => boolean): Promise<void> {
  const db = await open();
  const os = db.transaction(store, 'readwrite').objectStore(store);
  const v = (await wrap(os.get(key))) as T | undefined;
  if (v !== undefined && test(v)) await wrap(os.delete(key));
}

/** Toutes les entrées dont la clé commence par `prefix`. */
export async function entries<T = unknown>(store: Store, prefix: string): Promise<Array<[string, T]>> {
  const db = await open();
  const os = db.transaction(store).objectStore(store);
  const range = IDBKeyRange.bound(prefix, prefix + '￿');
  const [keys, values] = await Promise.all([wrap(os.getAllKeys(range)), wrap(os.getAll(range))]);
  return keys.map((k, i) => [String(k), values[i] as T]);
}

/** Efface toutes les entrées dont la clé commence par `prefix`. */
export async function clearPrefix(store: Store, prefix: string): Promise<void> {
  const db = await open();
  await wrap(db.transaction(store, 'readwrite').objectStore(store).delete(IDBKeyRange.bound(prefix, prefix + '￿')));
}
