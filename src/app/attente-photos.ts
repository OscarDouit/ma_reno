/* Photos prises sur le chantier : gardées d'abord sur l'appareil, envoyées ensuite (audit passe 4, Q45).
   La photo reçoit son identifiant tout de suite : la tâche peut la citer, et la miniature s'afficher, sans réseau.
   Une marque par photo à envoyer, rangée par maison et par compte, survit à la fermeture de la page ; elle ne part
   qu'une fois la photo en ligne. Le reste (tâches, pièces) passe par la file de save.ts. */
import { mode, ready } from '../account/session';
import * as idb from '../platform/idb';
import { platform } from '../platform/platform';
import { pause } from '../platform/supabase';

const REESSAI = 60_000; // après une erreur du serveur, sans attendre le retour du réseau
const attente = new Set<string>();
let suivi: () => void = () => {};
let refus: () => void = () => {};
let echec = false; // le dernier essai a échoué
let envoi = false;
let encore = false;
let minuteur: ReturnType<typeof setTimeout> | undefined;

const enLigne = () => mode?.kind === 'house';
const prefixe = () => (mode?.kind === 'house' ? `photo/${mode.house}/${mode.email}/` : '');

/** Photos qui attendent vraiment (réseau coupé ou envoi raté) ; celles qui sont en train de partir ne comptent pas. */
export const photosBloquees = (): ReadonlySet<string> => (echec || navigator.onLine === false ? attente : new Set<string>());

/** Garde une photo et renvoie son identifiant ; l'envoi se fait en arrière-plan. */
export async function garderPhoto(blob: Blob): Promise<string> {
  const assets = await platform.use('assets');
  if (!enLigne()) return (await assets.upload(blob)).id;
  const id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  try {
    await idb.put('blobs', id, blob);
    await idb.put('docs', prefixe() + id, { at: Date.now() });
    // place insuffisante : l'écriture peut être annulée après coup, on relit
    if (!(await idb.get('blobs', id)) || !(await idb.get('docs', prefixe() + id))) throw new Error('photo non gardée');
  } catch {
    return (await assets.upload(blob, id)).id; // l'appareil ne garde rien : il faut le réseau tout de suite
  }
  attente.add(id);
  void envoyer();
  return id;
}

async function envoyer() {
  if (!enLigne()) return;
  if (envoi) { encore = true; return; }
  envoi = true;
  clearTimeout(minuteur);
  let rate = false;
  try {
    const assets = await platform.use('assets');
    do {
      encore = rate = false;
      for (const id of [...attente]) {
        for (let essai = 0; ; essai++) {
          try {
            const blob = await idb.get<Blob>('blobs', id);
            if (blob) await assets.upload(blob, id);
          } catch (e) {
            const code = (e as { code?: string }).code;
            if (code === 'unavailable') { signaler(true); await pause(Math.min(15_000, 800 * 2 ** essai)); continue; }
            if (code !== 'invalid_argument') { rate = true; break; }
            refus(); // plus le droit d'ajouter des photos à cette maison
          }
          attente.delete(id);
          await idb.remove('docs', prefixe() + id).catch(() => {});
          break;
        }
      }
    } while (encore);
  } catch {
    rate = true;
  } finally {
    envoi = false;
  }
  if (rate) minuteur = setTimeout(envoyer, REESSAI);
  signaler(rate);
}
function signaler(v: boolean) { echec = v; suivi(); }

/** Reprend l'envoi des photos gardées. `change` : la liste des photos bloquées a pu changer · `refuse` : droits perdus. */
export async function reprendrePhotos(change: () => void, refuse: () => void) {
  suivi = change; refus = refuse;
  await ready;
  if (!enLigne()) return;
  addEventListener('online', () => void envoyer());
  addEventListener('offline', () => suivi());
  addEventListener('mareno-session', () => void envoyer());
  for (const [k] of await idb.entries('docs', prefixe()).catch(() => [])) attente.add(k.slice(prefixe().length));
  if (attente.size) { suivi(); void envoyer(); }
}
