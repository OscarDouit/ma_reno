// @ts-nocheck
/* Téléphone : porte d'entrée. Les écrans du téléphone sont dans tel.ts, chargé seulement sur téléphone, pour que
   l'ordinateur ne les télécharge pas. Ici : la mise en page, et ce que l'ordinateur partage avec le téléphone
   (photos à ranger, mesures relevées sur le chantier).
   Téléphone : plus petit côté de l'écran < 600 px et pointeur tactile ; sortie « Version complète » dans la page « ? ». */
import { $, C, S, esc, fd, levels, lvlName, meta, roomIn } from './state';
import { TYPES } from './ref';
import { put, toast } from './save';
import { prepare } from './pay';
import { assetLoad } from '../platform/platform';
import { garderPhoto, reprendrePhotos } from './attente-photos';

/** Téléphone en version complète, gardé sur l'appareil. */
export const FULL = 'mareno.full';
/** Téléphone : décidé une seule fois, par le court script en tête de index.html, avant le premier affichage
    (audit passe 4, Q23). La page prend ainsi tout de suite la mise en page du téléphone, onglets compris. */
export function isPhone() { return document.body.classList.contains('phone'); }

// ------------------------------------------------------------------ écrans du téléphone (tel.ts)
let T = null;
const charger = () => import('./tel').then((m) => { if (T) return; T = m; m.init(); redessiner(); });
const redessiner = () => import('./panels').then((p) => p.renderAll());
/** Contenu du panneau sur téléphone ; null = rendu habituel (3D, lexique, plans en PDF). */
export function phoneSheet(v) {
  if (!S.phone) return null;
  return T ? T.vue(v) : '<div class="skel" aria-hidden="true"><i style="width:30%"></i><i class="skt" style="width:70%"></i><i class="skb"></i><i class="skb"></i></div>';
}
/** Vignettes des photos, au téléphone comme sur ordinateur. */
function loadThumbs() {
  document.querySelectorAll('#sheet img[data-blob]:not([src])').forEach((im) => {
    assetLoad('/_blob/' + im.dataset.blob).then((u) => (im.src = u)).catch(() => {});
  });
}
export function afterPhoneSheet() { loadThumbs(); syncMeasBar(); T?.apres(); }

// ------------------------------------------------------------------ photos et pièces
export const mFmt = (n) => (+n).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' m';
/** Photos prises sans dire où, à ranger dans une tâche ou une pièce. */
export const aRanger = () => meta().ranger || [];
export const pieces = () => { const L = levels().map((l) => l.id); return Object.values(C.rooms).filter((r) => roomIn(r) && r.n).sort((a, b) => L.indexOf(a.lvl) - L.indexOf(b.lvl) || a.n.localeCompare(b.n, 'fr')); };
export const nomPiece = (r) => esc(r.n) + (pieces().some((x) => x !== r && x.n === r.n) ? ` <small>${esc(lvlName(r.lvl))}</small>` : '');
export const pointPiece = (r) => `style="--c:${(TYPES[r.type] || TYPES.autre).c}"><i aria-hidden="true"></i>${nomPiece(r)}`;
/** Allège la photo ou le ticket et le garde ; il part en ligne tout seul, plus tard s'il n'y a pas de réseau. */
export async function upload(file) {
  if (!file) return null;
  const blob = await prepare(file);
  if (blob.size > 20e6) throw new Error('trop lourd');
  return { id: await garderPhoto(blob), n: (file.name || 'photo').replace(/\.[^.]+$/, '') + (blob === file ? '' : '.jpg'), t: blob.type || file.type, z: blob.size };
}
export const sansRanger = (id) => put('meta', { ...meta(), id: 'house', ranger: aRanger().filter((x) => x.id !== id) });
export const ajouter = (coll, o, p) => put(coll, { ...o, pics: [...(o.pics || []), p] });

/** Téléphone en version complète : de quoi revenir, en haut du panneau, jusqu'à ce qu'on le ferme (audit passe 5, NT1). */
const VU = 'mareno.complet.vu';
export function sortieComplete() {
  let vu = false; try { vu = !!sessionStorage.getItem(VU); } catch (_) { /* stockage refusé */ }
  return !document.body.dataset.complet || vu ? '' : '<div class="banner vcomp"><span><b>Version complète</b></span><button class="b s p" data-ptel>Revenir au mode téléphone</button><button class="b s" data-pvu aria-label="Fermer ce message">×</button></div>';
}
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-ptel],[data-pvu]');
  if (!b) return;
  if (b.dataset.pvu !== undefined) { try { sessionStorage.setItem(VU, '1'); } catch (_) { /* stockage refusé */ } b.closest('.vcomp').remove(); return; }
  const u = new URL(location.href);
  u.searchParams.delete('appareil'); u.hash = '';
  try { localStorage.removeItem(FULL); sessionStorage.removeItem(VU); } catch (_) { /* stockage refusé */ }
  location.replace(u.pathname + u.search);
});

export function initPhone() {
  S.phone = isPhone();
  reprendrePhotos(
    () => { if (S.phone && ['chantier', 'ptask', 'proom'].includes(S.v.k)) import('./panels').then((p) => p.safeSheet()); },
    () => toast("Votre rôle ne permet plus d'ajouter des photos à cette maison. Demandez au propriétaire.", false),
  );
  const nav = $('#ptabs');
  if (!S.phone) { if (nav) nav.hidden = true; return; }
  nav.hidden = false; nav.inert = false;
  if (document.body.dataset.ptab === 'page' && !['planning', 'budget', 'dossier'].includes(S.v.k)) { S.mode = 'plan'; S.v = { k: 'chantier' }; }
  S.tool = 'select';
  charger().catch(() => {
    $('#sc').innerHTML = '<h2>L\'application n\'a pas pu se charger</h2><p class="lead">Vérifiez votre connexion, puis réessayez.</p><button class="b p w" id="retel">Réessayer</button>';
    $('#retel').onclick = () => location.reload();
  });
}

// ------------------------------------------------------------------ revue des mesures (tablette, ordinateur)
export const pending = () => Object.values(C.rooms).flatMap((r) => (r.meas || []).filter((m) => m.st === 'new').map((m) => ({ r, m })));
/** Ce que le téléphone a envoyé et qui attend ici : mesures, photos. `chantier` : seulement les photos à ranger.
    Le détail est dans du-telephone.ts, chargé quand il y a quelque chose à montrer. */
let recu = null, manque = false;
export function duTelephone(chantier = false) {
  if (S.phone) return '';
  if (!pending().length) S.mprev = null;
  if (chantier ? S.ro || !aRanger().length : !pending().length && !aRanger().length && !pieces().some((r) => r.pics?.length)) return '';
  if (recu) return recu.bloc(chantier);
  if (!manque) import('./du-telephone').then((m) => { recu = m; import('./panels').then((p) => p.safeSheet()); }, () => { manque = true; addEventListener('online', () => { manque = false; }, { once: true }); });
  return '';
}
/** Bandeau sur le plan (tablette, ordinateur) quand des mesures attendent. */
export function syncMeasBar() {
  const st = document.getElementById('stage'); if (!st) return;
  let el = document.getElementById('mrbar');
  const P = S.phone || S.mode !== 'plan' ? [] : pending();
  const onHome = S.v.k === 'home' || S.v.k === 'level';
  if (!P.length || onHome) { el?.remove(); return; }
  if (!el) { el = document.createElement('button'); el.id = 'mrbar'; el.className = 'mrbar'; el.dataset.mrgo = '1'; st.append(el); }
  const { m } = P[0];
  el.innerHTML = `📏 <b>${P.length} mesure${P.length > 1 ? 's' : ''} relevée${P.length > 1 ? 's' : ''} sur le chantier</b><span>${m.by ? ' · par ' + esc(m.by) : ''} · ${fd(new Date(m.at), { day: 'numeric', month: 'short' })}</span><u>Voir</u>`;
}
document.addEventListener('click', (e) => {
  const g = e.target.closest?.('[data-mrgo],[data-mprev]');
  if (!g) return;
  const P = pending(), [rid, mid] = g.dataset.mprev ? g.dataset.mprev.split('|') : [P[0]?.r.id, P[0]?.m.id];
  if (!rid) return;
  S.mprev = { rid, mid }; S.lvl = C.rooms[rid].lvl; S.v = { k: 'home' };
  import('./panels').then((x) => x.renderAll());
});
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-mphoto]');
  if (b) assetLoad('/_blob/' + b.dataset.mphoto).then((u) => window.open(u, '_blank')).catch(() => toast('La photo ne s\'ouvre pas. Vérifiez votre connexion, puis réessayez.', false));
});
