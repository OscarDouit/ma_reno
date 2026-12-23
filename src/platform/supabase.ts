// Stockage en ligne (Supabase) : comptes, maisons partagées, synchronisation en temps réel.
// Même interface que le stockage local : l'application ne voit pas la différence.
import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import * as idb from './idb';
import { same } from '../app/fusion';
import { ecart, fichiersCaches, masquer, poser, RESERVEES } from './montants';
import type { Assets, Database, Json, QuerySnap, Sample, SingleSnap } from './types';

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Client Supabase, ou null si l'app est construite sans (mode local seulement). */
export const sb: SupabaseClient | null =
  URL_ && KEY ? createClient(URL_, KEY, { auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true } }) : null;

/** Compte gardé sur l'appareil, lu sans réseau ; null si personne n'est connecté. */
function stored(k: 'id' | 'email'): string | null {
  try {
    return JSON.parse(localStorage.getItem((sb!.auth as any).storageKey) ?? 'null')?.user?.[k] ?? null;
  } catch {
    return null;
  }
}
export const storedEmail = () => stored('email');
export const storedId = () => stored('id');

export const COLLS = ['levels', 'rooms', 'tasks', 'openings', 'elec', 'circuits', 'plomb', 'walls', 'items', 'meta'] as const;
/** Identifiant de cet onglet : on ignore l'écho de nos propres écritures. */
const CLIENT = Math.random().toString(36).slice(2, 12);

/** Attend `ms`, ou moins si le réseau revient avant. */
export const pause = (ms: number) =>
  new Promise<void>((r) => {
    const fin = () => { clearTimeout(t); globalThis.removeEventListener?.('online', fin); r(); };
    const t = setTimeout(fin, ms);
    globalThis.addEventListener?.('online', fin);
  });

type Err = Error & { code?: string };
const err = (code: string, msg: string): Err => Object.assign(new Error(msg), { code });

/** Traduit une erreur Supabase dans les codes que l'application connaît. */
function mapError(e: any): Err {
  const code = String(e?.code ?? '');
  const msg = String(e?.message ?? e ?? '');
  if (code === '42501' || /row-level security|permission denied/i.test(msg)) return err('invalid_argument', msg);
  if (code === 'PGRST301' || /JWT/i.test(msg)) return err('session_expired', msg);
  if (e instanceof TypeError || /fetch|network|Failed to|Load failed/i.test(msg) || !navigator.onLine)
    return err('unavailable', msg);
  if (code === '23514' && /coll_check/.test(msg)) return err('walls_missing', msg);
  if (code === '23514' && /pg_column_size|docs_data_check|docs_check/.test(msg)) return err('quota_exceeded', msg);
  return err(code || 'unknown', msg);
}

/** Retire de l'appareil d'un artisan les montants des autres, gardés avant qu'il n'y ait plus droit (audit passe 4, Q42). */
export async function purgerCopies(house: string, moi: string | null) {
  for (const coll of RESERVEES) {
    const k = `cache/${house}/${coll}`, local = await idb.get<Record<string, Json>>('docs', k).catch(() => undefined);
    if (!local) continue;
    const vu = Object.fromEntries(Object.entries(local).map(([id, d]) => [id, masquer(coll, d, moi)]));
    if (same(vu, local)) continue;
    await idb.put('docs', k, vu).catch(() => {});
    for (const id in local) oublierFichiers(local[id], vu[id]);
  }
}
const oublierFichiers = (avant: Json, apres: Json) => { for (const f of fichiersCaches(avant, apres)) idb.remove('blobs', f).catch(() => {}); };

// ------------------------------------------------------------------ base de données d'une maison
/** `artisan` : les tâches et la fiche de la maison sont lues dans docs_artisan, sans les montants des autres, et une tâche
    s'écrit par artisan_task (migration 0011). Tant qu'elle n'est pas exécutée : mêmes règles, appliquées ici. */
export function houseDb(house: string, client: SupabaseClient = sb!, artisan = false): Database & { close(): void; resync(coll: string): Promise<void> } {
  const cache = new Map<string, Map<string, Json>>(); // coll -> id -> data
  const fresh = new Set<string>(); // collections lues depuis le serveur
  const subs = new Map<string, Set<(fromCache: boolean) => void>>();
  const cacheKey = (coll: string) => `cache/${house}/${coll}`;

  const moi = artisan ? storedId() : null;
  const reserve = (coll: string) => artisan && RESERVEES.includes(coll);
  const vu = (coll: string, d: Json) => (reserve(coll) ? masquer(coll, d, moi) : d);
  /** La table docs_artisan existe-t-elle ? Non : redemandé à chaque lecture, la migration peut venir page ouverte. */
  let copies: boolean | null = null, demande: Promise<boolean> | null = null;
  function avecCopies(): Promise<boolean> {
    if (!artisan || copies) return Promise.resolve(artisan);
    return (demande ??= (async () => {
      try {
        const { error } = await client.from('docs_artisan').select('id').eq('house_id', house).limit(1);
        if (error && !['PGRST205', '42P01'].includes(error.code)) throw mapError(error);
        const avant = copies;
        copies = !error;
        if (avant === false && copies && channel) { client.removeChannel(channel); channel = null; live(); } // temps réel : écouter aussi les copies
        return copies;
      } finally { demande = null; }
    })());
  }

  // Changements reçus ou enregistrés, dans l'ordre : une lecture commencée avant eux ne doit pas les effacer.
  let clock = 0;
  const changes = new Map<string, Map<string, { n: number; data: Json | null }>>(); // coll -> id
  function change(coll: string, id: string, data: Json | null) {
    if (!changes.has(coll)) changes.set(coll, new Map());
    changes.get(coll)!.set(id, { n: ++clock, data });
    const m = cache.get(coll), avant = m?.get(id);
    if (avant && data && reserve(coll)) oublierFichiers(avant, data); // tâche retirée à l'artisan
    if (!m) return; // pas encore lue : appliqué à la fin de la lecture
    if (data) m.set(id, data);
    else m.delete(id);
  }
  function replay(coll: string, m: Map<string, Json>, since: number) {
    changes.get(coll)?.forEach(({ n, data }, id) => {
      if (n <= since) return;
      if (data) m.set(id, data);
      else m.delete(id);
    });
    return m;
  }
  /** Sans session valable, la base répondrait « rien » ou « interdit » au lieu de « reconnectez-vous ». */
  async function signedIn() {
    const r = await client.auth?.getSession();
    if (r && !r.data.session) throw r.error ? err('unavailable', r.error.message) : err('session_expired', 'pas de session');
  }

  const emit = (coll: string, fromCache: boolean) => subs.get(coll)?.forEach((fn) => fn(fromCache));
  const store = (coll: string) => {
    const m = cache.get(coll);
    if (m) idb.put('docs', cacheKey(coll), Object.fromEntries(m)).catch(() => {});
  };
  const pendingEmit = new Set<string>();
  const emitSoon = (coll: string) => {
    if (pendingEmit.has(coll)) return;
    pendingEmit.add(coll);
    queueMicrotask(() => {
      pendingEmit.delete(coll);
      if (!cache.has(coll)) return;
      emit(coll, !fresh.has(coll));
      store(coll);
    });
  };

  async function fetchColl(coll: string) {
    await signedIn();
    const table = reserve(coll) && (await avecCopies()) ? 'docs_artisan' : 'docs';
    const since = clock;
    const m = new Map<string, Json>();
    for (let from = 0; ; from += 1000) {
      const { data, error } = await client
        .from(table)
        .select('id,data')
        .eq('house_id', house)
        .eq('coll', coll)
        .eq('deleted', false)
        .order('id')
        .range(from, from + 999);
      if (error) throw mapError(error);
      for (const r of data ?? []) if (r.data) m.set(r.id, vu(coll, r.data as Json));
      if (!data || data.length < 1000) break;
    }
    if (reserve(coll)) cache.get(coll)?.forEach((d, id) => { const n = m.get(id); if (n) oublierFichiers(d, n); });
    cache.set(coll, replay(coll, m, since));
    fresh.add(coll);
    emit(coll, false);
    store(coll);
  }

  const loading = new Map<string, Promise<void>>();
  function load(coll: string) {
    if (!loading.has(coll)) {
      loading.set(coll, (async () => {
        // D'abord la copie de l'appareil (affichage immédiat, hors ligne), puis le serveur.
        if (coll === 'tasks' && artisan) await purgerCopies(house, moi);
        const local = await idb.get<Record<string, Json>>('docs', cacheKey(coll)).catch(() => undefined);
        if (local && !fresh.has(coll)) {
          cache.set(coll, replay(coll, new Map(Object.entries(local).map(([id, d]) => [id, vu(coll, d)])), 0));
          emit(coll, true);
        }
        for (let i = 0; ; i++) {
          try {
            await fetchColl(coll);
            return;
          } catch (e) {
            if ((e as Err).code !== 'unavailable') throw e;
            await pause(Math.min(15000, 800 * 2 ** i));
          }
        }
      })());
    }
    return loading.get(coll)!;
  }

  // Temps réel : une seule souscription pour toute la maison.
  let channel: RealtimeChannel | null = null;
  let joinedOnce = false, ferme = false;
  function live() {
    if (channel || ferme) return;
    if (artisan && copies === null) { // table inconnue : s'y abonner ferait échouer tout le temps réel
      avecCopies().then(live, () => pause(5000).then(live));
      return;
    }
    const table = (name: string) => ({ event: '*' as const, schema: 'public', table: name, filter: 'house_id=eq.' + house });
    const recu = (copie: boolean) => (p: any) => {
      const r = p.new;
      if (!r || !r.coll || r.client === CLIENT || copie !== (!!copies && reserve(r.coll))) return;
      change(r.coll, r.id, r.deleted || !r.data ? null : vu(r.coll, r.data));
      emitSoon(r.coll);
    };
    channel = client.channel('house:' + house + (copies ? ':copies' : '')).on('postgres_changes', table('docs'), recu(false));
    if (copies) channel.on('postgres_changes', table('docs_artisan'), recu(true));
    channel
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') return;
        // Après une coupure, on relit tout : des changements ont pu être manqués.
        if (joinedOnce) for (const c of fresh) fetchColl(c).catch(() => {});
        joinedOnce = true;
      });
  }

  function subscribe(coll: string, fn: (fromCache: boolean) => void, error?: (e: unknown) => void) {
    if (!subs.has(coll)) subs.set(coll, new Set());
    subs.get(coll)!.add(fn);
    live();
    if (cache.has(coll)) queueMicrotask(() => fn(!fresh.has(coll)));
    load(coll).catch((e) => error?.(e));
    return () => subs.get(coll)?.delete(fn);
  }

  /** L'artisan n'envoie que son avancement et ses paiements : une tâche entière écraserait les montants qu'il n'a pas reçus. */
  async function writeArtisan(id: string, data: Json) {
    const since = clock, e = ecart(cache.get('tasks')?.get(id), data);
    let rendu: Json = data;
    try {
      await signedIn();
      const { data: r, error } = await client.rpc('artisan_task', { h: house, i: id, etat: e.etat, paiements: e.paiements, onglet: CLIENT });
      if (error?.code === 'PGRST202') {
        // avant la migration 0011 : la tâche complète est relue, et seul ce qui a changé y est posé
        const { data: l, error: e1 } = await client.from('docs').select('data').eq('house_id', house).eq('coll', 'tasks').eq('id', id).eq('deleted', false).limit(1);
        if (e1) throw e1;
        const n = l?.[0]?.data && poser(l[0].data as Json, e, moi);
        if (!n) throw err('42501', l?.[0] ? "Cette tâche ne vous est pas confiée" : "Cette tâche n'existe plus");
        const { error: e2 } = await client.from('docs').upsert({ house_id: house, coll: 'tasks', id, data: n, deleted: false, client: CLIENT }, { onConflict: 'house_id,coll,id' });
        if (e2) throw e2;
        rendu = masquer('tasks', n, moi);
      } else if (error) throw error;
      else rendu = vu('tasks', r as Json);
    } catch (x) {
      const m = mapError(x);
      if (m.code === 'invalid_argument') fetchColl('tasks').catch(() => {});
      throw m;
    }
    if ((changes.get('tasks')?.get(id)?.n ?? 0) > since) { fetchColl('tasks').catch(() => {}); return; }
    change('tasks', id, rendu);
    if (!cache.has('tasks')) return;
    store('tasks');
    if (!same(rendu, data)) setTimeout(() => emit('tasks', !fresh.has('tasks')), 0); // la base a gardé autre chose que ce qui est affiché
  }

  async function write(coll: string, id: string, data: Json | null) {
    if (artisan) {
      if (coll !== 'tasks' || !data) throw err('invalid_argument', 'droits insuffisants');
      return writeArtisan(id, data);
    }
    // La copie de l'appareil ne contient que ce que la base a : ce qui attend est gardé à part, dans la file de save.ts.
    const since = clock;
    let error: any;
    try {
      await signedIn();
      ({ error } = await client
        .from('docs')
        .upsert({ house_id: house, coll, id, data, deleted: !data, client: CLIENT }, { onConflict: 'house_id,coll,id' }));
    } catch (e) {
      error = e;
    }
    if (error) {
      const e = mapError(error);
      // Refusé : on revient à l'état du serveur pour ne pas afficher une modification fantôme.
      if (e.code === 'invalid_argument') fetchColl(coll).catch(() => {});
      throw e;
    }
    // Un autre a écrit le même élément pendant l'envoi : seule la base sait qui est passé en dernier.
    if ((changes.get(coll)?.get(id)?.n ?? 0) > since) fetchColl(coll).catch(() => {});
    else {
      change(coll, id, data);
      if (cache.has(coll)) store(coll);
    }
    if (coll === 'meta' && id === 'house' && data && typeof data.name === 'string' && data.name.trim())
      client.from('houses').update({ name: data.name.trim().slice(0, 80) }).eq('id', house).then(() => {}, () => {});
  }

  async function read(coll: string, id: string): Promise<Json | null> {
    await signedIn();
    const table = reserve(coll) && (await avecCopies()) ? 'docs_artisan' : 'docs';
    const { data, error } = await client.from(table).select('data').eq('house_id', house).eq('coll', coll).eq('id', id).eq('deleted', false).limit(1);
    if (error) throw mapError(error);
    const d = data?.[0]?.data as Json | undefined;
    return d ? vu(coll, d) : null;
  }

  const split = (path: string) => {
    const i = path.indexOf('/');
    return [path.slice(0, i), path.slice(i + 1)] as const;
  };

  return {
    collection(name) {
      return {
        onSnapshot(next, error) {
          return subscribe(name, (fromCache) => {
            const m = cache.get(name) ?? new Map();
            const snap: QuerySnap = {
              docs: [...m].map(([id, v]) => ({ id, data: () => v })),
              metadata: { fromCache },
            };
            next(snap);
          }, error);
        },
      };
    },
    doc(path) {
      const [coll, id] = split(path);
      return {
        set: (data) => write(coll, id, data),
        delete: () => write(coll, id, null),
        read: () => read(coll, id),
        onSnapshot(next, error) {
          return subscribe(coll, (fromCache) => {
            const v = cache.get(coll)?.get(id);
            const snap: SingleSnap = { exists: v !== undefined, data: () => v, metadata: { fromCache } };
            next(snap);
          }, error);
        },
      };
    },
    close() {
      ferme = true;
      if (channel) client.removeChannel(channel);
      channel = null;
    },
    resync: fetchColl,
  };
}

// ------------------------------------------------------------------ fichiers d'une maison
export const assetPath = (house: string, id: string) => `${house}/${id}`;

export function houseAssets(house: string): Assets & { fetch(id: string): Promise<Blob> } {
  const bucket = () => sb!.storage.from('assets');
  return {
    async upload(blob, given) {
      const id = given ?? 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      if (given) {
        // envoi différé : sans session, la base répondrait « interdit » et la photo serait abandonnée
        const { data, error } = await sb!.auth.getSession();
        if (!data.session) throw error ? err('unavailable', error.message) : err('session_expired', 'pas de session');
      }
      const { error } = await bucket().upload(assetPath(house, id), blob, { contentType: blob.type || undefined });
      // déjà en ligne : la réponse du premier envoi s'était perdue
      if (error && !(given && /already exists|duplicate/i.test(error.message))) throw mapError(error);
      await idb.put('blobs', id, blob).catch(() => {}); // copie locale : pas de retéléchargement
      return { id };
    },
    async delete(id) {
      await bucket().remove([assetPath(house, id)]);
      await idb.remove('blobs', id).catch(() => {});
    },
    async fetch(id) {
      const { data, error } = await bucket().download(assetPath(house, id));
      if (error || !data) throw mapError(error ?? new Error('Fichier introuvable'));
      await idb.put('blobs', id, data).catch(() => {});
      return data;
    },
  };
}

// ------------------------------------------------------------------ détection de plan (IA, côté serveur)
export function serverSample(): Sample {
  const token = async () => (await sb!.auth.getSession()).data.session?.access_token ?? '';
  return {
    async limits() {
      const r = await fetch('/api/detect', { headers: { authorization: 'Bearer ' + (await token()) } });
      if (!r.ok) return { images: false };
      const j = await r.json().catch(() => ({}));
      return { images: !!j.enabled };
    },
    async json(prompt, { images, signal }) {
      const fd = new FormData();
      fd.set('prompt', prompt);
      images.forEach((b, i) => fd.append('image', b, `plan${i}.jpg`));
      let r: Response;
      try {
        r = await fetch('/api/detect', { method: 'POST', body: fd, signal, headers: { authorization: 'Bearer ' + (await token()) } });
      } catch (e) {
        if ((e as Error).name === 'AbortError') throw err('cancelled', 'annulé');
        throw err('unavailable', String(e));
      }
      const j = await r.json().catch(() => null);
      if (!r.ok || !j) throw err((j && j.code) || (r.status === 401 ? 'session_expired' : r.status === 429 ? 'rate_limited' : 'failed'), 'détection');
      return j.result;
    },
  };
}
