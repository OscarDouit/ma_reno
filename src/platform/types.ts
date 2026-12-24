// Interface de stockage commune : locale (IndexedDB) aujourd'hui, Supabase ensuite.
// Elle reprend la forme utilisée par l'application (collections, documents, abonnements).
export type Json = Record<string, unknown>;

export interface DocSnap {
  id: string;
  data(): Json | undefined;
}
export interface QuerySnap {
  docs: DocSnap[];
  metadata: { fromCache: boolean };
}
export interface SingleSnap {
  exists: boolean;
  data(): Json | undefined;
  metadata: { fromCache: boolean };
}

export interface Collection {
  onSnapshot(next: (s: QuerySnap) => void, error?: (e: unknown) => void): () => void;
}
export interface DocRef {
  set(data: Json): Promise<void>;
  delete(): Promise<void>;
  /** Version de la base en ce moment (maison en ligne seulement) ; null si absent ou supprimé. */
  read?(): Promise<Json | null>;
  onSnapshot(next: (s: SingleSnap) => void, error?: (e: unknown) => void): () => void;
}
export interface Database {
  collection(name: string): Collection;
  doc(path: string): DocRef;
}

export interface Assets {
  /** `id` : identifiant déjà donné au fichier (photo prise hors ligne) ; le renvoyer deux fois est sans effet. */
  upload(blob: Blob, id?: string): Promise<{ id: string }>;
  delete(id: string): Promise<void>;
}

/** Détection automatique de plan (IA). Pas encore branchée hors de Claude. */
export interface Sample {
  limits(): Promise<{ images: boolean }>;
  json(prompt: string, opts: { images: Blob[]; signal?: AbortSignal; modelTier?: string }): Promise<unknown>;
}

export interface Platform {
  use(name: 'db'): Promise<Database>;
  use(name: 'assets'): Promise<Assets>;
  use(name: 'sample'): Promise<Sample>;
  use(name: string): Promise<unknown>;
}
