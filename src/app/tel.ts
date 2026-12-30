// @ts-nocheck
/* Les écrans du téléphone (refonte de l'interface, étape 5), chargés par phone.ts.
   - En bas : Maison (Plan, 3D), Travaux (Tâches, Artisans, Calendrier, Autorisations), Budget, et un bouton + pour tout ajouter.
   - Une fiche (tâche, artisan, pièce, dépense, formulaire) monte du bas, par-dessus l'écran d'où l'on vient. Le geste retour
     recule d'un pas ; × ferme tout et rend cet écran, à la même hauteur.
   - « Une photo » ouvre l'appareil photo tout de suite, puis demande « C'est où ? » (tâche, pièce, à reprendre ou plus tard).
     En attendant d'être rangée, la photo est dans meta.ranger ; celles d'une pièce sont dans son champ pics.
   - Le plan est en lecture seule ; toucher une pièce permet d'écrire ses mesures réelles (le plan ne change pas : elles sont
     proposées sur ordinateur, à appliquer ou ignorer).
   - Ce qui demande de la précision affiche « Ceci se prépare sur un grand écran ».
   Formulaires d'ajout, artisans, autorisations et pièces : tel-fiches.ts. */
import '../styles/refonte-tel.css';
import { $, C, S, end, esc, eur, fd, meta, pd, roomIn, tasks, uid, ymd } from './state';
import { STL, TODAY } from './ref';
import { commit, hideToast, put, toast } from './save';
import { canPay, savePay, withPast } from './pay';
import { moe, roT, voit } from './droits';
import { secret } from './montants-artisan';
import { totals } from './panels';
import { mode } from '../account/session';
import { assetLoad } from '../platform/platform';
import { dOu, formulaireFini, reculer, retour } from './retour';
import { photosBloquees } from './attente-photos';
import { lienTache } from './lien-tache';
import { adresse } from './adresse';
import { accepterDevis, artisansDe, devisDe, idArtisan, nous, aChoisir } from './artisans';
import { FULL, aRanger, ajouter, pieces, pointPiece, sansRanger, upload } from './phone';
import { fr, pl } from './typo';
import { V } from './vars';
import { lateDays } from './etat';
import { mark, refocus } from './focus';
import * as F from './tel-fiches';
import { fermerListe, initMaison, maison, versMaison } from './tel-maison';
export { fermerListe };

/** Le code QR se dessine quand on l'ouvre (qr.ts, chargé à ce moment). */
document.addEventListener('toggle', (e) => { const b = e.target.matches?.('.pqr[open]') && e.target.querySelector('.pqrc'); if (b && !b.innerHTML) import('./qr').then((m) => { b.innerHTML = m.qrSvg(lien(b.dataset.h)); }, () => { b.textContent = 'Le code ne s\'affiche pas. Vérifiez votre connexion, puis réessayez.'; }); }, true);

// ------------------------------------------------------------------ dessins, les mêmes que sur ordinateur
export const IC = {
  coche: 'M4 12.5 9.5 18 20 7', personne: 'M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4.5 20.5a7.5 7.5 0 0 1 15 0', calendrier: 'M4 6h16v14H4ZM4 10h16M8 3.5V7M16 3.5V7', pdf: 'M6 3h8l4 4v14H6ZM14 3v4h4M9 12h6M9 16h6',
  outils: 'M14.5 6a4 4 0 0 1 5-1l-2.7 2.7 1.5 1.5L21 6.5a4 4 0 0 1-5.5 5L8 19a2 2 0 0 1-3-3l7.5-7.5A4 4 0 0 1 14.5 6Z', image: 'M3 5h18v14H3ZM3 16l5-5 4 4 3-3 6 5M14.6 9a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0',
  euro: 'M17 6.5a6 6 0 1 0 0 11M4 10.5h9M4 13.5h9', metre: 'M3 8h18v8H3ZM7 8v3M11 8v4M15 8v3M19 8v3', note: 'M5 4h14v12l-4 4H5ZM8 9h8M8 13h5',
  piece: 'M4 4h16v16H4ZM4 13h9M13 4v16', cube: 'M12 3 4 7.5v9l8 4.5 8-4.5v-9ZM4 7.5l8 4.5 8-4.5M12 12v9', niveaux: 'm12 3 9 4.5-9 4.5-9-4.5ZM3 12l9 4.5 9-4.5M3 16.5 12 21l9-4.5',
  oeil: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM9.2 12a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0-5.6 0', eclair: 'M13 2.5 5 13.5h6l-1 8 8-11h-6Z', goutte: 'M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3Z',
};
export const trait = (k, t = 22) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
const COCHE = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="m3 8.5 3.5 3.5L13 4.5"/></svg>';

// ------------------------------------------------------------------ aller d'un écran à l'autre
/** Écrans qui remplissent la page ; tout le reste est une fiche. */
const RACINES = ['chantier', 'artisans', 'planning', 'dossier', 'budget', 'home'];
const ONGLET = { home: 'maison', chantier: 'travaux', artisans: 'travaux', planning: 'travaux', dossier: 'travaux', budget: 'budget' };
/** Écran sous une fiche ouverte sans être passé par un onglet. */
const SOUS = { ppay: 'budget', pexp: 'budget', artisan: 'artisans', pdpc: 'dossier', proom: 'home', room: 'home' };
/** Fiches qui montent du bas. La pièce choisie sur le plan garde le plan au-dessus d'elle (proom). */
const COUCHES = { ptask: (v) => vTask(v.id), artisan: (v) => F.vArtisan(v.id), ppay: vPaye, pexp: (v) => vExp(v.id), pou: vOu, prep: (v) => (roT() ? null : vRep(v.id)), pphoto: () => (moe() ? vPhotoTache() : null), pbig: vBig,
  padd: vAjouter, pmes: F.vMesurer, pform: (v) => F.vForm(v), pdpc: F.vPhotosDossier };
/** Anciens écrans du téléphone, encore dans des liens. */
const ANCIENS = { ptasks: 'chantier', pdep: 'budget', pbud: 'budget', pplus: 'chantier' };

const uneFiche = (v) => !RACINES.includes(v.k);
export const go = (v, m) => {
  const avant = S.mode, sousPlan = v.k in COUCHES && S.fond?.k === 'home' && !m;
  if (!sousPlan && !m && v.k !== 'home') m = 'plan';
  if (m) S.mode = m;
  S.v = v;
  if (v.k !== 'proom' && v.k !== 'room') S.sel = null;
  import('./panels').then((p) => {
    // par-dessus la 3D, la maison n'a pas à être refaite
    if (avant === S.mode && v.k in COUCHES) p.sheet(); else p.renderAll(avant !== S.mode);
    if (!uneFiche(v)) $('#sheet').scrollTop = 0;
  });
};
export const redessiner = () => import('./panels').then((p) => p.sheet());
/** × : rend l'écran sous la fiche. */
export function fermer() {
  const f = S.fond || { k: 'chantier', mode: 'plan' };
  document.activeElement?.blur?.();
  S.v = { k: f.k }; S.sel = null;
  const avant = S.mode; S.mode = f.mode;
  import('./panels').then((p) => { if (avant === S.mode && f.k !== 'home') p.sheet(); else p.renderAll(avant !== S.mode); });
}
/** Change de vue et enregistre d'un bloc ; le geste retour ne ramène pas à la question à laquelle on vient de répondre. */
export function ranger(v, msg, fn) {
  formulaireFini();
  document.activeElement?.blur?.(); // un champ encore actif retiendrait le dessin du panneau
  S.v = v; S.sel = null;
  commit(msg, fn);
}
/** Ce qui est sous la fiche, sans rien changer : l'écran rouvert après un formulaire. */
export const dessous = () => { if (S.fond) S.mode = S.fond.mode; return { k: S.fond?.k || 'chantier' }; };

/** Mise en page : page (Travaux, Budget), plan ou 3D ; « sheet » quand la pièce choisie est sous le plan ou la 3D. */
function placer() {
  const b = document.body, k = S.v.k, page = S.fond?.k !== 'home' && k in COUCHES || !(k === 'home' || k in COUCHES || ['proom', 'room', 'dev', 'circ', 'net3'].includes(k)), was = b.dataset.ptab;
  b.dataset.ptab = page ? 'page' : (S.mode === '3d' ? '3d' : 'plan') + (k === 'home' || k in COUCHES ? '' : 'sheet');
  b.classList.toggle('feu', k in COUCHES);
  if (was !== b.dataset.ptab && S.mode === 'plan') requestAnimationFrame(() => import('./plan').then((p) => p.drawPlan()));
  if (was !== b.dataset.ptab && S.mode === '3d' && b.dataset.ptab !== 'page') requestAnimationFrame(() => dispatchEvent(new Event('resize')));
  const t = page ? ONGLET[k in COUCHES ? S.fond?.k : k] || (k === 'print' ? 'maison' : 'travaux') : 'maison';
  for (const x of document.querySelectorAll('#ptabs [data-ptab]')) x.setAttribute('aria-current', String(x.dataset.ptab === t));
  // fiche ouverte : le reste n'est ni touché ni lu
  $('#ptabs').inert = document.querySelector('header').inert = $('#stage').inert = k in COUCHES;
  $('#stage').style.visibility = '';
  const n = enRetard().length, B = $('#pretard'); B.hidden = !n; B.textContent = n;
  B.parentElement.parentElement.setAttribute('aria-label', n ? `Budget, ${pl(n, 'paiement')} en retard` : 'Budget');
  $('#pajout').hidden = !ajouts().length;
}
let cle = '', haut = 0, focusSur = '';
/** Ce qui a ouvert la fiche : le focus y revient quand elle se ferme. Le dernier bouton touché, car l'iPhone ne donne pas le focus aux boutons. */
let touche = null, ouvreur = null, rendre = false;
document.addEventListener('click', (e) => { touche = e.target.closest?.('button,a[href],[tabindex="0"]') || null; }, true);
const cleDe = (v) => JSON.stringify([v.k, v.id, v.m]);
/** Contenu du panneau ; null = rendu habituel (3D, lexique, plans en PDF). */
export function vue(v) {
  if (v.k === 'task') v = S.v = { k: 'ptask', id: v.id };
  if (v.k === 'chantier' && v.m) { toutes = true; v = S.v = { k: 'chantier' }; }
  if (ANCIENS[v.k]) v = S.v = { k: ANCIENS[v.k] };
  if (v.k === 'artisans' && S.art) v = S.v = { k: 'chantier' };
  for (const id of before.keys()) if (C.tasks[id]?.st !== 'done') before.delete(id); // rouverte entre-temps, ici ou par quelqu'un d'autre
  haut = cle === cleDe(v) ? document.querySelector('#sc .pfeu')?.scrollTop || 0 : 0;
  if (cle !== cleDe(v)) {
    const dessus = cle && JSON.parse(cle)[0] in COUCHES;
    if (v.k in COUCHES && !dessus) ouvreur = touche?.isConnected ? mark($('#app'), touche) : null;
    rendre = !uneFiche(v) && !!dessus;
  }
  if (cle !== cleDe(v)) { focusSur = v.k in COUCHES ? '.pfeu' : ''; if (!uneFiche(v) && S.fond?.k !== v.k) { gardees.clear(); payes.clear(); } }
  cle = cleDe(v);
  if (!uneFiche(v)) { S.fond = { k: v.k, mode: S.mode }; if (ONGLET[v.k] === 'travaux') S.travaux = v.k; return v.k === 'home' ? '' : base(v.k); }
  if (v.k === 'proom') { S.fond = { k: 'home', mode: 'plan' }; return F.vPiece(v.id) ?? retomber(); }
  if (!(v.k in COUCHES)) return ['room', 'dev', 'circ', 'net3', 'gloss', 'print'].includes(v.k) ? null : (S.v = { k: 'pbig', id: adresse().slice(1) }, vue(S.v));
  if (!S.fond) S.fond = { k: SOUS[v.k] || 'chantier', mode: 'plan' };
  const h = COUCHES[v.k](v);
  return h == null ? retomber() : (S.fond.k === 'home' ? '' : `<div class="pbase" inert>${base(S.fond.k)}</div>`) + h;
}
const retomber = () => { S.v = { k: S.fond?.k || 'chantier' }; return vue(S.v); };
const base = (k) => ({ chantier: vTravaux, artisans: F.vArtisans, planning: vCalendrier, dossier: F.vAutorisations, budget: vBudget })[k]();
export function apres() {
  ticketBack(); F.apres(); placer(); maison(); retour();
  const f = document.querySelector('#sc .pfeu');
  if (f && haut) f.scrollTop = haut;
  if (focusSur && f) { focusSur = ''; f.focus({ preventScroll: true }); }
  if (rendre) { rendre = false; const k = ouvreur; ouvreur = null; queueMicrotask(() => { if (document.activeElement === document.body) refocus($('#app'), k, false); }); }
}

/** Fiche qui monte du bas : titre, précision, contenu. `mal` : la précision est un retard. */
export function feuille(titre, sous, corps, mal = false) {
  const p = dOu(), nom = p && ({ ppay: () => (C.tasks[p.id]?.pay || []).find((x) => x.id === p.m)?.n || 'Paiement', ptask: () => C.tasks[p.id]?.t, proom: () => C.rooms[p.id]?.n, room: () => C.rooms[p.id]?.n, artisan: () => artisansDe().find((a) => a.id === p.id)?.n })[p.k]?.();
  return `<div class="pfond" data-pferme></div><section class="pfeu" role="dialog" aria-modal="true" aria-label="${esc(titre)}" tabindex="-1">
   <div class="pfh"><div>${nom ? `<button class="pfr" data-pret>‹ ${esc(nom)}</button>` : ''}<h2>${esc(titre)}</h2>${sous ? `<p class="${mal ? 'mal' : ''}">${sous}</p>` : ''}</div><button class="pfx" data-pferme aria-label="Fermer"><svg width="15" height="15" viewBox="0 0 14 14" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12"/></svg></button></div>
   ${corps}</section>`;
}

// ------------------------------------------------------------------ tâches
const open = (t) => t.st !== 'done';
export const byStart = (a, b) => pd(a.d) - pd(b.d);
/** Avancement d'une tâche : inactif pour le lecteur seulement, l'artisan le met à jour (audit passe 4, Q5). */
const stRo = () => (roT() && !S.art ? ' disabled' : '');
/** Jour écrit court, avec l'année si ce n'est pas celle-ci. */
export const jour = (s) => fd(pd(s), { day: 'numeric', month: 'short', ...(String(s).slice(0, 4) === ymd(TODAY).slice(0, 4) ? {} : { year: 'numeric' }) }).replace(/^1 /, '1er ');
const long = (t) => fd(t, { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ');

/** État d'avant « Terminé », rendu si l'on décoche. En mémoire : la base refuse à l'artisan un champ de plus dans la tâche. */
const before = new Map();
/** Tâches cochées ici : elles gardent leur place jusqu'au changement d'écran, le doigt ne tombe pas sur la suivante. */
const gardees = new Map();
/** Paiements cochés ici, gardés à leur place de la même façon. */
const payes = new Set();
function remember(t, st) { if (st === 'done') before.set(t.id, t.st); else before.delete(t.id); }
const aMoi = (t) => !!S.art && voit(t);
let toutes = false; // artisan : « Toutes », au lieu des siennes
let finies = false; // tâches terminées dépliées
const groupe = (t) => (t.st === 'done' ? 'Terminées' : lateDays(t) > 0 ? 'En retard' : t.st === 'doing' ? 'En cours' : 'Ensuite');

/** Où en est la tâche, en quelques mots. */
export function etat(t) {
  const n = lateDays(t), r = t.rep && t.st !== 'done' ? 'À reprendre · ' : '';
  if (t.st === 'done') return 'Terminée';
  if (n) return `${r}En retard de ${pl(n, 'jour')}`;
  if (!t.d) return r + 'Pas de date';
  if (t.st === 'doing') return `${r}Jusqu'au ${jour(ymd(end(t)))}`;
  return r + (pd(t.d) < TODAY ? `Devait commencer le ${jour(t.d)}` : pd(t.d) === TODAY ? "Commence aujourd'hui" : `Le ${jour(t.d)}`);
}
const ton = (t) => (t.st === 'done' ? 'ok' : lateDays(t) ? 'mal' : '');
/** Une tâche dans une fiche : sans case à cocher. */
export const ligneTache = (t, plus = '') => `<div role="listitem"><button class="pli2" data-pgo="ptask" data-id="${esc(t.id)}"><i class="pbar ${ton(t)}"></i><span><b>${esc(t.t || 'Tâche')}</b><small class="${lateDays(t) ? 'mal' : ''}">${etat(t)}</small>${plus ? `<small>${plus}</small>` : ''}</span></button></div>`;
/** « C'est commencé » : à partir du jour prévu, pour qui peut changer l'avancement (audit passe 5, NT13). */
const commencer = (t) => (t.st === 'todo' && groupe(t) === 'Ensuite' && t.d && pd(t.d) <= TODAY && !stRo() ? `<button class="b s pcomm" data-pcomm="${esc(t.id)}" aria-label="C'est commencé : ${esc(t.t || 'Tâche')}">C'est commencé</button>` : '');
function ligne(t) {
  const fait = t.st === 'done';
  return `<div class="ptr" role="listitem"><button class="pchk" data-pchk="${esc(t.id)}" aria-pressed="${fait}" aria-label="${fait ? 'Rouvrir' : 'Marquer terminée'} : ${esc(t.t)}"${stRo()}><i>${fait ? COCHE : ''}</i></button>
   <button class="ptb" data-pgo="ptask" data-id="${esc(t.id)}"><span><b>${esc(t.t || 'Tâche')}</b><small class="${lateDays(t) ? 'mal' : fait ? 'bon' : ''}">${fait && !gardees.has(t.id) && t.a ? esc(t.a) : etat(t)}</small></span><i class="pbar ${ton(t)}"></i></button>${commencer(t)}</div>`;
}
export const carte = (L) => `<div class="pcarte" role="list">${L.join('')}</div>`;

/** Haut des quatre écrans de Travaux : une phrase, puis le choix de l'écran. */
export function tete(titre, corps, sous) {
  const T = tasks(), n = T.filter((t) => !open(t)).length, fin = T.length ? Math.max(...T.filter((t) => t.d).map(end)) : 0;
  const s = sous ?? (!T.length ? '' : n === T.length ? 'Tout est terminé.' : `${n ? `${pl(n, 'terminée')} sur ${T.length}` : pl(T.length, 'tâche')}.${fin > 0 ? ` Fin prévue le ${long(fin)}.` : ''}`);
  return `<h2 class="pt">${titre}</h2>${s ? `<p class="psous">${s}</p>` : ''}
  <div class="pvues" role="group" aria-label="Façon de voir les travaux">${[['chantier', 'Tâches', 'coche'], ...(S.art ? [] : [['artisans', 'Artisans', 'personne']]), ['planning', 'Calendrier', 'calendrier'], ['dossier', 'Autorisations', 'pdf']].map(([k, nom, i]) => `<button data-pgo="${k}" aria-pressed="${(uneFiche(S.v) ? S.fond?.k : S.v.k) === k}"><span>${trait(i, 20)}</span>${nom}</button>`).join('')}</div>${corps}`;
}
/** Photos gardées sur le téléphone, faute de réseau. */
function attenteTxt() {
  const n = photosBloquees().size;
  return n ? `<p class="note pattn">${n > 1 ? `${n} photos sont gardées` : 'Une photo est gardée'} sur ce téléphone. ${n > 1 ? 'Elles partiront' : 'Elle partira'} au retour du réseau.</p>` : '';
}
function vTravaux() {
  const A = tasks().sort(byStart), M = A.filter(aMoi), choix = M.length && M.length < A.length, T = choix && !toutes ? M : A, tri = S.ro ? [] : aRanger();
  const cours = T.filter((t) => t.st === 'doing').length, ou = (t) => gardees.get(t.id) ?? groupe(t), g = (n) => T.filter((t) => ou(t) === n), nf = g('Terminées');
  const sec = (n) => (g(n).length ? `<h3>${n}</h3>${carte(g(n).map(ligne))}` : '');
  return tete(cours ? `${pl(cours, 'tâche')} en cours` : A.length ? 'Aucune tâche en cours' : 'Aucune tâche pour l\'instant', `
  ${V.nouveau?.() || ''}${attenteTxt()}
  ${tri.length ? `<button class="prang" data-pgo="pou" data-id="${esc(tri[0].id)}"><span><b>${pl(tri.length, 'photo')} à ranger</b><small>Dites où ${tri.length > 1 ? 'elles vont' : 'elle va'}</small></span><i aria-hidden="true">›</i></button>` : ''}
  ${S.art && A.length && !M.length ? '<p class="note pwarn">Aucune tâche ne vous est confiée pour l\'instant. Demandez au propriétaire de vous confier les vôtres : elles s\'afficheront ici en premier.</p>' : ''}
  ${choix ? `<div class="pseg pfil" role="group" aria-label="Tâches affichées">${[['', `Les miennes (${M.length})`], ['1', `Toutes (${A.length})`]].map(([k, n]) => `<button data-pfil="${k}" aria-pressed="${toutes === !!k}">${n}</button>`).join('')}</div>` : ''}
  ${sec('En retard')}${sec('En cours')}${sec('Ensuite')}
  ${nf.length ? `${finies ? sec('Terminées') : ''}<button class="pvoir" data-pfinies aria-expanded="${finies}">${finies ? 'Cacher les tâches terminées' : nf.length > 1 ? `Voir les ${nf.length} tâches terminées` : 'Voir la tâche terminée'}</button>` : ''}
  ${A.length || roT() ? '' : '<p class="lead">Notez le premier travail à faire avec le bouton +, en bas à droite.</p>'}`);
}
/** Tâches ouvertes, mois par mois. */
function vCalendrier() {
  const T = tasks().filter((t) => open(t) && t.d).sort(byStart), G = [];
  for (const t of T) { const m = fd(pd(t.d), { month: 'long', year: 'numeric' }); if (G.at(-1)?.m !== m) G.push({ m, L: [] }); G.at(-1).L.push(t); }
  return tete('Calendrier', G.map((g) => `<h3>${g.m[0].toUpperCase() + g.m.slice(1)}</h3>${carte(g.L.map((t) => `<div role="listitem"><button class="pli2 pcal" data-pgo="ptask" data-id="${esc(t.id)}"><em>${new Date(pd(t.d)).getDate()}</em><i class="pbar ${ton(t)}"></i><span><b>${esc(t.t || 'Tâche')}</b><small class="${lateDays(t) ? 'mal' : ''}">${lateDays(t) ? etat(t) + ', ' : pl(+t.w || 1, 'semaine') + ', '}${aChoisir(t.a) ? 'à confier' : esc(t.a)}</small></span></button></div>`))}`).join('') || '<p class="lead">Rien de prévu pour l\'instant.</p>') + envoi("M'envoyer le calendrier par e-mail", '#planning', 'Calendrier');
}

const vignette = (p) => { const b = photosBloquees().has(p.id); return `<button class="ppic${b ? ' att' : ''}" data-ppic="${esc(p.id)}" aria-label="Ouvrir la photo du ${fd(pd(p.d || ymd(TODAY)))}${b ? ', pas encore envoyée' : ''}"><img alt="" data-blob="${esc(p.id)}"></button>`; };
/** Photos d'une tâche ou d'une pièce, et de quoi en ajouter. */
export function photos(o, quoi, ro) {
  const L = o.pics || [];
  return ro && !L.length ? '' : `<h3>Photos</h3><div class="ppics">${L.map(vignette).join('')}${ro ? '' : `<button class="ppadd" data-pact="photo" data-${quoi}="${esc(o.id)}">${trait('image', 24)}Prendre une photo</button>`}</div>${L.some((p) => photosBloquees().has(p.id)) ? attenteTxt() : ''}`;
}
/** Calque du plan utile à un corps de métier (audit passe 5, NT10). */
const CALQUE = { elec: ['elec', 'avec l\'électricité'], plomb: ['plomb', 'avec la plomberie'] };
function vTask(id) {
  const t = C.tasks[id];
  if (!t) return null;
  const rs = (t.rooms || []).map((r) => C.rooms[r]).filter((r) => r?.n && roomIn(r)), v = voit(t), n = lateDays(t), P = (t.pay || []).slice().sort((a, b) => !!a.p - !!b.p || (a.p ? (b.pd || '').localeCompare(a.pd || '') : (a.d || '9').localeCompare(b.d || '9'))), D = v && !S.art ? t.dv || [] : [], pris = D.some((x) => x.ok);
  const lui = aChoisir(t.a) ? 'À confier' : t.a, el = !aChoisir(t.a) && !nous(t.a) && !S.art, cl = t.id + ' p', vus = tout.has(cl) ? P : P.slice(0, 8);
  return feuille(t.t || 'Tâche', `${t.rep ? 'À reprendre · ' : ''}${n ? `En retard de ${pl(n, 'jour')}` : t.d ? `Du ${jour(t.d)} au ${jour(ymd(end(t)))}` : 'Pas de date'}`, `
  <div class="pseg" role="group" aria-label="Avancement">${['todo', 'doing', 'done'].map((s) => `<button data-pst="${s}" aria-pressed="${t.st === s}"${stRo()}>${STL[s]}</button>`).join('')}</div>
  <div class="pdeux"><div><small>Artisan</small>${el ? `<button class="plien" data-pgo="artisan" data-id="${idArtisan(t.a)}">${esc(lui)}</button>` : `<b>${esc(lui)}</b>`}</div>${v ? `<div><small>Budget</small><b>${+t.b ? eur(+t.b) : 'À fixer'}</b></div>` : ''}</div>
  ${v ? '' : secret()}
  ${D.length || v && !S.ro && open(t) && !nous(t.a) ? `<h3>Devis</h3>${D.length ? `<div class="pdv2" role="list">${D.map((x) => `<div role="listitem"><span><b>${esc(x.a || 'Artisan')}</b><small>${eur(+x.m || 0)}</small></span>${x.ok || pris || S.ro ? `<em>${x.ok ? 'Accepté' : pris ? 'Écarté' : 'Reçu'}</em>` : `<button class="b p" data-pdvok="${esc(x.id)}" aria-label="Accepter le devis de ${esc(x.a || 'cet artisan')}">Accepter</button>`}</div>`).join('')}</div>` : ''}${S.ro || pris || !open(t) ? '' : `<button class="b w pbig2" data-pgo="pform" data-id="devis" data-m="${esc(t.id)}">Ajouter un devis</button>`}` : ''}
  ${v && P.length ? `<h3>Paiements</h3>${P.length ? `<div role="list">${vus.map((x) => lignePaie({ t, x }, true)).join('')}</div>${P.length > vus.length ? `<button class="pvoir" data-ptout="${esc(cl)}">Voir les ${P.length - vus.length} autres</button>` : ''}` : ''}` : ''}
  ${!v || !canPay() ? '' : `<button class="b w pbig2" data-pgo="pexp" data-id="${esc(t.id)}">Noter une dépense</button>`}
  ${photos(t, 'id', roT())}
  ${rs.length ? `<h3>Voir sur le plan${CALQUE[t.lot] ? `, ${CALQUE[t.lot][1]}` : ''}</h3><div class="rqps">${rs.map((r) => `<button type="button" class="rqp" data-ppiece="${esc(r.id)}" data-lot="${esc(t.lot || '')}" ${pointPiece(r)}</button>`).join('')}</div>` : ''}
  ${t.notes ? `<h3>Notes</h3><p class="pnotes">${esc(t.notes)}</p>` : ''}
  ${lienTache(t)}${envoi("M'envoyer cette tâche par e-mail", '#planning/tache/' + encodeURIComponent(t.id), t.t || 'Tâche')}`, n > 0);
}

// ------------------------------------------------------------------ budget
export const tout = new Set(); // listes dépliées
const parDate = (a, b) => (b.x.pd || '').localeCompare(a.x.pd || '');
/** Au centime près : eur() arrondit les grands montants. */
export const exact = (n) => (Math.round(n * 100) % 100 ? n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }) : eur(n));
const paies = () => tasks().filter(voit).flatMap((t) => (t.pay || []).map((x) => ({ t, x })));
const tard = (x) => !!x.d && pd(x.d) < TODAY;
const enRetard = () => paies().filter(({ x }) => !x.p && tard(x));
/** Un paiement : la case le marque payé, le reste ouvre sa fiche. `ici` : dans la fiche de sa tâche ; `artisan` : dans celle de l'artisan, avec le nom de la tâche. */
export function lignePaie({ t, x }, ici = false, artisan = false) {
  const nom = (x.n || (x.p ? 'Dépense' : 'Paiement')) + (artisan ? ', ' + t.t : ''), l = !x.p && tard(x), quand = x.p ? 'Payé' + (x.pd ? ' le ' + jour(x.pd) : '') : x.d ? (l ? 'En retard, prévu le ' : ici ? 'Le ' : 'le ') + jour(x.d) : ici ? 'Sans date' : 'sans date';
  return `<div class="ptr" role="listitem"><button class="pchk" data-ppaid="${esc(t.id)}|${esc(x.id)}" aria-pressed="${!!x.p}" aria-label="${x.p ? 'Remettre à payer' : 'Marquer payé'} : ${esc(nom)}${artisan ? '' : ', ' + esc(t.t)}"${canPay() && !(S.art && x.p) ? '' : ' disabled'}><i>${x.p ? COCHE : ''}</i></button>
   <button class="ptb" data-pgo="ppay" data-id="${esc(t.id)}" data-m="${esc(x.id)}"><span><b>${esc(ici ? nom : t.t)}</b><small class="${l ? 'mal' : x.p ? 'bon' : ''}">${ici || x.p ? quand : `${esc(nom)}, ${l ? 'prévu le ' + jour(x.d) : quand}`}</small></span><strong>${eur(+x.m || 0)}</strong></button></div>`;
}
/** Dépenses payées, mois par mois. */
function faites(L) {
  const N = 30, W = tout.has('dep') ? L : L.slice(0, N), G = [];
  for (const y of W) { const m = y.x.pd ? fd(pd(y.x.pd), { month: 'long', year: 'numeric' }) : 'Sans date'; if (G.at(-1)?.m !== m) G.push({ m, L: [] }); G.at(-1).L.push(y); }
  return G.map((g) => `<h3>${g.m[0].toUpperCase() + g.m.slice(1)}</h3><div class="pcarte" role="list">${g.L.map(({ t, x }) => `<div role="listitem"><button class="pli2" data-pgo="ppay" data-id="${esc(t.id)}" data-m="${esc(x.id)}"><span><b>${esc(x.n || 'Dépense')}</b><small>${esc(t.t)}${(x.f || []).length ? ' · ticket' : ''}</small></span><strong>${eur(+x.m || 0)}</strong></button></div>`).join('')}</div>`).join('')
    + (L.length > W.length ? `<button class="pvoir" data-ptout="dep">Voir les ${L.length - W.length} plus anciennes</button>` : '');
}
let depVues = false; // dépenses payées dépliées
function vBudget() {
  const P = paies(), M = meta(), { tb, ts } = totals(), env = +M.env || 0, libre = env - tb - Math.round(tb * (+M.marge || 0) / 100), reste = Math.max(0, tb - ts), sur = Math.max(env, tb, ts, 1);
  if (S.art && !tasks().some(voit)) return '<h2 class="pt">Vos montants</h2><p class="lead">Aucune tâche ne vous est confiée pour l\'instant. Demandez au propriétaire de vous confier les vôtres, depuis leur fiche.</p>';
  const L = P.filter(({ x }) => !x.p || payes.has(x.id)).sort((a, b) => (a.x.d || '9').localeCompare(b.x.d || '9')), F = P.filter(({ x }) => x.p && !payes.has(x.id)).sort(parDate);
  const sec = (n, Q, cls = '') => (Q.length ? `<h3 class="pdt"><span>${n}</span><span class="${cls}">${eur(Q.reduce((s, { x }) => s + (x.p ? 0 : +x.m || 0), 0))}</span></h3>${carte(Q.map((y) => lignePaie(y)))}` : '');
  return `<h2 class="pt">${S.art ? 'Vos montants' : !env ? `${eur(tb)} prévus` : libre >= 0 ? `${eur(libre)} encore libres` : `${eur(-libre)} de trop`}</h2>
  <p class="psous">${S.art ? 'Seulement ceux des tâches qui vous sont confiées.' : env ? 'Une fois tout payé, imprévus compris.' : 'Écrivez votre budget total sur ordinateur pour voir ce qui reste libre.'}</p>
  <div class="pcarte pbarre"><div aria-hidden="true"><i class="ok" style="width:${ts / sur * 100}%"></i><i style="width:${reste / sur * 100}%"></i></div><dl><div><dt><i class="ok"></i>Payé</dt><dd>${eur(ts)}</dd></div><div><dt><i></i>Reste à payer</dt><dd>${eur(reste)}</dd></div></dl></div>
  ${sec('En retard', L.filter(({ x }) => tard(x)), 'mal')}${sec('À venir', L.filter(({ x }) => !tard(x)))}
  ${L.length ? '' : '<p class="lead">Aucun paiement à venir.</p>'}
  ${F.length ? `<button class="pvoir" data-pdepv aria-expanded="${depVues}">${depVues ? 'Cacher les dépenses payées' : F.length > 1 ? `Voir les ${F.length} dépenses payées` : 'Voir la dépense payée'}</button>${depVues ? faites(F) : ''}` : ''}${envoi("M'envoyer le budget par e-mail", '#budget', 'Budget')}`;
}
/** Paiement affiché par une fiche, s'il existe et si le rôle le voit. */
export const paiement = (v) => { const t = C.tasks[v.id]; return t && voit(t) ? (t.pay || []).find((x) => x.id === v.m) : null; };
export const montant = (s) => parseFloat(String(s).replace(/[\s€]/g, '').replace(',', '.'));
function vPaye(v) { const x = paiement(v); return x ? F.vPay(C.tasks[v.id], x) : null; }

// Brouillon de la dépense (audit passe 4, Q17) : gardé quand on change d'écran, et si le téléphone recharge la page
// (l'appareil photo peut l'y pousser). La photo, elle, n'est gardée qu'en mémoire.
const DKEY = 'mareno.depense.' + (new URLSearchParams(location.search).get('m') || '');
let ticket = null;
function draft() { try { return JSON.parse(sessionStorage.getItem(DKEY)) || {}; } catch (_) { return {}; } }
function saveDraft(f) {
  const d = { m: f.m.value, n: f.n.value, t: f.dataset.t };
  try { if (d.m || d.n || ticket) sessionStorage.setItem(DKEY, JSON.stringify(d)); else sessionStorage.removeItem(DKEY); } catch (_) { /* stockage refusé */ }
}
function dropDraft() { ticket = null; try { sessionStorage.removeItem(DKEY); } catch (_) { /* stockage refusé */ } }
/** Remet la photo du ticket dans le formulaire redessiné. */
function ticketBack() {
  const i = ticket && document.querySelector('[data-pexpform] input[type=file]');
  if (i && !i.files.length) { i.files = ticket; ticketName(i); }
}
export const ticketName = (i) => { i.closest('.pfile').querySelector('small').textContent = i.files?.[0] ? '✓ ' + i.files[0].name : 'Facultatif'; };
export const fichier = (nom, attr) => `<label class="pfile">${trait('image', 24)}<span><b>${nom}</b><small>Facultatif</small></span><input type="file" name="f" ${attr} hidden></label>`;
function vExp(tid) {
  const T = tasks().filter((t) => open(t) && voit(t)).sort((a, b) => (b.st === 'doing') - (a.st === 'doing') || byStart(a, b));
  const L = [...T, ...tasks().filter((t) => !open(t) && voit(t))], D = draft(), sel = tid || (C.tasks[D.t] && voit(C.tasks[D.t]) && D.t) || L[0]?.id || '';
  // annoncé en arrivant, pas quand la page se redessine pendant la saisie
  const repris = (D.m || D.n || ticket) && (!document.querySelector('[data-pexpform]') || document.querySelector('.pdraft'));
  if (!L.length) return feuille('Noter une dépense', '', `<p class="lead">${S.art ? 'Une dépense se note sur une tâche qui vous est confiée. Demandez au propriétaire de vous confier les vôtres, depuis leur fiche.' : 'Une dépense se rattache à une tâche. Ajoutez d\'abord la tâche avec le bouton +.'}</p>`);
  return feuille('Noter une dépense', '', `${repris ? '<p class="note pdraft">Votre brouillon est repris. <button type="button" class="lnk" data-pdraft>Effacer</button></p>' : ''}
  <form class="pform" data-pexpform data-t="${esc(sel)}">
   <label>Montant en euros<input class="f pamount" name="m" inputmode="decimal" placeholder="0" autocomplete="off" required value="${esc(D.m || '')}"></label>
   <div class="pchoix"><p class="plbl">Pour quelle tâche ?</p>${pastilles(L, (t) => `<button type="button" class="rqp" data-pexpt="${esc(t.id)}" aria-pressed="${t.id === sel}">${esc(t.t)}</button>`, 4, sel)}</div>
   <label>Note<input class="f" name="n" maxlength="80" placeholder="Ex. : raccords PER, Brico Dépôt" value="${esc(D.n || '')}"></label>
   ${S.art ? '<p class="note">Les photos de tickets sont réservées au propriétaire de la maison : gardez le ticket, il pourra le joindre.</p>' : fichier('Photo du ticket', 'accept="image/*,application/pdf" capture="environment"')}
   <p class="gmsg" role="alert" hidden></p>
   <button class="b p w pbigbtn" type="submit">Noter la dépense</button>
  </form>`);
}

// ------------------------------------------------------------------ bouton +
/** Pièces dont une mesure peut se noter : pas celles de forme libre. */
export const mesurables = () => Object.values(C.rooms).filter((r) => roomIn(r) && !(Array.isArray(r.poly) && r.poly.length > 2));
/** Ce que le rôle permet et qui peut aboutir (audit passe 5, NT5 et NT15) : jamais une ligne grisée. */
function ajouts() {
  const T = tasks(), ouvre = (k, id = '') => `data-pgo="${k}"${id ? ` data-id="${id}"` : ''} data-pplus`;
  return [
    !roT() && ['Une tâche', 'Un travail à faire', 'outils', ouvre('pform', 'tache')],
    !S.ro && T.some((t) => open(t) && devisDe(t).e !== 'ok') && ['Un devis', 'Le prix reçu d\'un artisan', 'pdf', ouvre('pform', 'devis')],
    // le maître d'œuvre ne modifie pas la fiche de la maison, où attend une photo à ranger : il choisit la tâche d'abord
    !S.ro ? ['Une photo', 'Rangée dans la bonne pièce', 'image', 'data-pact="photo"'] : moe() && T.some(open) && ['Une photo', 'Rangée dans la bonne tâche', 'image', ouvre('pphoto')],
    canPay() && T.some(voit) && ['Une dépense', 'Un paiement, une facture', 'euro', ouvre('pexp')],
    !S.ro && mesurables().length > 0 && ['Une mesure', 'Dans une pièce', 'metre', ouvre('pmes')],
    !roT() && ['Un point à reprendre', 'Un défaut à corriger', 'note', ouvre('prep')],
  ].filter(Boolean);
}
function vAjouter() {
  const L = ajouts();
  return L.length ? feuille('Ajouter', '', `<div class="pajouts">${L.map(([n, s, i, a]) => `<button ${a}><span>${trait(i, 24)}</span><span><b>${n}</b><small>${s}</small></span></button>`).join('')}</div>`) : null;
}

// ------------------------------------------------------------------ photo prise : « C'est où ? », puis « À reprendre »
/** Pastilles de choix : les premières, le reste derrière « Autre… ». Un choix déjà fait reste visible. */
export function pastilles(L, pill, n, sel) {
  const a = L.slice(0, n), b = L.slice(n);
  return `<div class="rqps">${a.map(pill).join('')}${b.length ? '<button type="button" class="rqp" data-pautre aria-expanded="false">Autre…</button>' : ''}</div>${b.length ? `<div class="rqps rqmore"${b.some((x) => x.id === sel) ? '' : ' hidden'}>${b.map(pill).join('')}</div>` : ''}`;
}
const enCoursDabord = () => tasks().filter(open).sort((a, b) => (b.st === 'doing') - (a.st === 'doing') || byStart(a, b));
function vOu(v) {
  const p = !S.ro && aRanger().find((x) => x.id === v.id); if (!p) return null;
  const T = enCoursDabord(), doing = T.filter((t) => t.st === 'doing').length;
  // les pièces en travaux d'abord
  const act = new Set(T.filter((t) => t.st === 'doing').flatMap((t) => t.rooms || [])), R = pieces().sort((a, b) => act.has(b.id) - act.has(a.id)), n = aRanger().length;
  return feuille('C\'est où ?', n > 1 ? `${n} photos à ranger` : 'La photo est gardée. Dites où la ranger.', `
  <button class="ppic pgrand" data-ppic="${esc(p.id)}" aria-label="Agrandir la photo"><img alt="" data-blob="${esc(p.id)}"></button>
  ${T.length ? `<section class="pchoix"><p class="plbl">Une tâche</p>${pastilles(T, (t) => `<button type="button" class="rqp" data-pout="${esc(t.id)}">${esc(t.t || 'Tâche')}</button>`, Math.min(4, Math.max(3, doing)))}</section>` : ''}
  ${R.length ? `<section class="pchoix"><p class="plbl">${T.length ? 'Ou une pièce' : 'Une pièce'}</p>${pastilles(R, (r) => `<button type="button" class="rqp" data-poup="${esc(r.id)}" ${pointPiece(r)}</button>`, 6)}</section>` : ''}
  <button class="b w pbig2" data-pgo="prep" data-id="${esc(p.id)}">C'est un point à reprendre</button>
  <div class="row2"><button class="glink" data-pferme>Plus tard</button><button class="glink" data-poux>Supprimer la photo</button></div>`);
}
/** Maître d'œuvre : la tâche d'abord, puis l'appareil photo. */
function vPhotoTache() {
  return feuille('Photo de quelle tâche ?', '', `<p class="note">Choisissez la tâche : l'appareil photo s'ouvre, et la photo s'y range.</p>
  <section class="pchoix">${pastilles(enCoursDabord(), (t) => `<button type="button" class="rqp" data-pphoto="${esc(t.id)}">${esc(t.t || 'Tâche')}</button>`, 6)}</section>`);
}
// Brouillon de « À reprendre » : l'appareil photo peut pousser le téléphone à recharger la page. La photo, elle, est déjà gardée.
const RKEY = 'mareno.reprise.' + (new URLSearchParams(location.search).get('m') || '');
function reprise() { try { return JSON.parse(sessionStorage.getItem(RKEY)) || {}; } catch (_) { return {}; } }
function saveReprise(d) { try { if (d && (d.x || d.r)) sessionStorage.setItem(RKEY, JSON.stringify(d)); else sessionStorage.removeItem(RKEY); } catch (_) { /* stockage refusé */ } }
const lireReprise = (f) => ({ x: f.x.value, r: f.dataset.r, p: f.dataset.p });
function vRep(id) {
  let D = reprise();
  if (id && D.p && D.p !== id) D = {};
  const p = aRanger().find((x) => x.id === (id || D.p)), sel = C.rooms[D.r] ? D.r : '', R = pieces();
  return feuille('Un point à reprendre', '', `<form class="pform" data-prform data-r="${esc(sel)}" data-p="${esc(p?.id || '')}">
   <label>Que faut-il reprendre ?<input class="f" name="x" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="Prise de travers" value="${esc(D.x || '')}"></label>
   ${R.length ? `<div class="pchoix"><p class="plbl">Dans quelle pièce ?</p>${pastilles(R, (r) => `<button type="button" class="rqp" data-prr="${esc(r.id)}" aria-pressed="${r.id === sel}" ${pointPiece(r)}</button>`, 6, sel)}</div>` : ''}
   ${p ? `<button type="button" class="ppic pgrand" data-ppic="${esc(p.id)}" aria-label="Agrandir la photo"><img alt="" data-blob="${esc(p.id)}"></button>` : S.ro ? '' : `<button type="button" class="ppadd" data-pact="photo">${trait('image', 24)}Prendre la photo</button>`}
   <p class="gmsg" role="alert" hidden></p>
   <button class="b p w pbigbtn" type="submit">Noter ce point</button>
  </form>`);
}
/** Ouvre l'appareil photo tout de suite. La photo va dans la tâche ou la pièce d'où l'on vient ; sinon on demande « C'est où ? ». */
function prendrePhoto({ task, room, fiche }) {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = 'image/*'; i.setAttribute('capture', 'environment');
  i.onchange = async () => {
    const f = i.files?.[0];
    if (!f) return;
    toast('Un instant, la photo se prépare…', false);
    let p;
    try { p = { ...(await upload(f)), d: ymd(Date.now()) }; } catch (_) { toast('La photo n\'a pas pu être gardée : il manque peut-être de la place sur ce téléphone. Libérez-en, puis reprenez la photo.', false); return; }
    const t = C.tasks[task], r = C.rooms[room];
    if (t && fiche) ranger({ k: 'ptask', id: t.id }, 'Photo ajoutée à « ' + t.t + ' »', () => ajouter('tasks', t, p));
    else if (t) commit('Photo ajoutée à « ' + t.t + ' »', () => ajouter('tasks', t, p));
    else if (r) commit('Photo ajoutée à « ' + r.n + ' »', () => ajouter('rooms', r, p));
    else {
      if (S.v.k === 'prep') { S.v = { k: 'prep', id: p.id }; saveReprise({ ...reprise(), p: p.id }); } else { if (S.v.k === 'padd') formulaireFini(); S.v = { k: 'pou', id: p.id }; }
      document.activeElement?.blur?.();
      commit('', () => put('meta', { ...meta(), id: 'house', ranger: [...aRanger(), p] }), { label: 'Photo prise' });
      hideToast();
    }
  };
  i.click();
}

// ------------------------------------------------------------------ à continuer sur un plus grand écran
/** Lien vers un écran de cette maison : le même s'ouvre sur l'autre appareil (audit passe 5, NT16). */
const lien = (h) => location.origin + location.pathname + (mode?.kind === 'house' ? '?m=' + encodeURIComponent(mode.house) : '') + h;
/** E-mail à soi-même, avec le lien de l'écran. */
const courrier = (h, quoi) => esc(`mailto:${mode?.kind === 'house' ? encodeURIComponent(mode.email) : ''}?subject=${encodeURIComponent('Ma Réno · ' + quoi)}&body=${encodeURIComponent(fr('À ouvrir sur tablette ou ordinateur : ') + lien(h))}`);
/** Sous un écran qui se modifie sur ordinateur ; rien en lecture seule, ni sans compte (la maison n'est pas ailleurs). */
const envoi = (txt, h, quoi) => (mode?.kind === 'house' && !roT() ? `<a class="pvoir penv" href="${courrier(h, quoi)}">${txt}</a>` : '');
function vBig(v) {
  const h = '#' + (v.id || ''), loc = mode?.kind !== 'house';
  return feuille('Ceci se prépare sur un grand écran', '', `<p class="lead">Dessiner le plan, la toiture ou les réseaux demande de la précision : ouvrez la maison sur une tablette ou un ordinateur.</p>
  <div class="pbiga">
   <a class="b p w" href="${courrier(h, meta().name || 'Ma maison')}">M'envoyer le lien par e-mail</a>
   ${navigator.share ? `<button class="b w" data-pshare="${esc(h)}">Partager le lien…</button>` : ''}
   ${loc && mode?.kind !== 'sample' ? '' : `<details class="pqr"><summary>Afficher un code QR à scanner</summary><div class="pqrc" data-h="${esc(h)}"></div><p class="note">Visez ce code avec l'appareil photo de la tablette.</p></details>`}
   ${loc ? '<p class="note">Sans compte, la maison reste sur ce téléphone. Pour la reprendre ailleurs : « Partager ou imprimer », en haut, puis « Une copie complète de la maison ».</p>' : ''}
  </div>
  <button class="glink" data-pfull>Afficher quand même la version complète</button>`);
}

// ------------------------------------------------------------------ actions
/** Sort du mode téléphone, gardé sur l'appareil. */
export function versionComplete() { try { localStorage.setItem(FULL, '1'); } catch (_) { /* stockage refusé */ } location.replace(location.pathname + location.search.replace(/([?&])appareil=telephone&?/, '$1').replace(/[?&]$/, '')); }
let recule = 0; // dernier retour : un double appui ne recule qu'une fois
function reculerOuFermer() {
  if (Date.now() - recule < 500) return;
  recule = Date.now();
  if (!reculer()) { formulaireFini(); fermer(); }
}
const ACTIONS = '[data-pferme],[data-pgo],[data-pchk],[data-pst],[data-pcomm],[data-pact],[data-pfull],[data-pshare],[data-pexpt],[data-ppic],[data-pdraft],[data-pautre],[data-pout],[data-poup],[data-poux],[data-prr],[data-pret],[data-pphoto],[data-pfil],[data-pfinies],[data-pdepv],[data-ptout],[data-ppdel],[data-ppiece],[data-pdvok],[data-ppaid],[data-psolde],[data-go]';
function agir(b, e) {
  const d = b.dataset;
  if (d.pferme !== undefined) { if (b.closest('.pcard') || S.v.k === 'proom') { S.sel = null; go({ k: 'home' }); } else fermer(); return; }
  if (d.pgo) {
    if (d.pplus !== undefined || d.pgo === 'prep' && S.v.k === 'pou') formulaireFini(); // le geste retour ne ramène ni à la liste du bouton +, ni à la question
    go({ k: d.pgo, ...(d.id ? { id: d.id } : {}), ...(d.m ? { m: d.m } : {}) }); return;
  }
  if (d.pret !== undefined) { reculerOuFermer(); return; }
  if (d.pphoto) { prendrePhoto({ task: d.pphoto, fiche: true }); return; }
  if (d.pchk) {
    const t = C.tasks[d.pchk]; if (!t || stRo()) return;
    const st = t.st === 'done' ? before.get(t.id) || 'doing' : 'done';
    if (!gardees.has(t.id)) gardees.set(t.id, groupe(t));
    remember(t, st);
    commit(st === 'done' ? '« ' + t.t + ' » terminée' : '« ' + t.t + ' » rouverte', () => put('tasks', { ...t, st }));
    return;
  }
  if (d.pcomm) {
    const t = C.tasks[d.pcomm]; if (!t || stRo() || t.st !== 'todo') return;
    if (!gardees.has(t.id)) gardees.set(t.id, groupe(t));
    commit('« ' + t.t + ' » commencée', () => put('tasks', { ...t, st: 'doing' }));
    return;
  }
  if (d.pst) {
    const t = C.tasks[S.v.id]; if (!t || stRo() || t.st === d.pst) return;
    remember(t, d.pst);
    commit('Tâche ' + STL[d.pst].toLowerCase(), () => put('tasks', { ...t, st: d.pst }));
    return;
  }
  if (d.ppaid) {
    const [tid, pid] = d.ppaid.split('|'), t = C.tasks[tid], x = t && (t.pay || []).find((y) => y.id === pid); if (!x || !canPay() || S.art && x.p) return;
    if (S.v.k === 'budget') payes.add(pid); if (S.v.k === 'artisan') F.garder(pid);
    const today = ymd(Date.now()), sans = ({ pd: _, ...y }) => ({ ...y, p: false, d: y.d || today });
    savePay({ ...t, pay: t.pay.map((y) => y.id !== pid ? y : x.p ? sans(y) : { ...y, p: true, pd: today }) }, x.p ? 'Remis à payer' : `« ${x.n || 'Paiement'} » payé · ${eur(+x.m || 0)}`);
    return;
  }
  if (d.pdvok) { accepterDevis(S.v.id, d.pdvok); return; }
  if (d.pfil !== undefined) { toutes = !!d.pfil; void redessiner(); return; }
  if (d.pfinies !== undefined) { finies = !finies; void redessiner(); return; }
  if (d.pdepv !== undefined) { depVues = !depVues; void redessiner(); return; }
  if (d.ptout) { tout.add(d.ptout); void redessiner(); return; }
  if (d.ppiece) {
    const r = C.rooms[d.ppiece]; if (!r) return;
    if (S.v.k === 'pmes') formulaireFini();
    S.lvl = r.lvl; S.layer = CALQUE[d.lot]?.[0] || 'archi'; S.selO = S.selW = S.selD = null; S.tool = 'select';
    import('./plan').then((p) => { p.Z.free = false; S.sel = r.id; go({ k: 'proom', id: r.id }, 'plan'); });
    return;
  }
  if (d.ppdel !== undefined) { F.supprimer(); return; }
  if (d.pact === 'photo') { prendrePhoto({ task: d.id, room: d.piece }); return; }
  if (d.pautre !== undefined) { const m = b.closest('.pchoix').querySelector('.rqmore'); m.hidden = !m.hidden; b.setAttribute('aria-expanded', String(!m.hidden)); return; }
  if (d.pout || d.poup) {
    const p = aRanger().find((x) => x.id === S.v.id), t = C.tasks[d.pout], r = C.rooms[d.poup];
    if (!p || !(t || r) || S.ro) return;
    if (t) ranger({ k: 'ptask', id: t.id }, 'Photo ajoutée à « ' + t.t + ' »', () => { ajouter('tasks', t, p); sansRanger(p.id); });
    else ranger(dessous(), 'Photo ajoutée à « ' + r.n + ' »', () => { ajouter('rooms', r, p); sansRanger(p.id); });
    return;
  }
  if (d.poux !== undefined) { const id = S.v.id; if (!S.ro) ranger(dessous(), 'Photo supprimée', () => sansRanger(id)); return; }
  if (d.prr) {
    const f = b.closest('form'), on = f.dataset.r !== d.prr;
    f.dataset.r = on ? d.prr : '';
    f.querySelectorAll('[data-prr]').forEach((x) => x.setAttribute('aria-pressed', String(on && x === b)));
    saveReprise(lireReprise(f)); return;
  }
  if (d.pfull !== undefined) { versionComplete(); return; }
  if (d.pshare !== undefined) { navigator.share?.({ title: 'Ma Réno · ' + (meta().name || 'Ma maison'), url: lien(d.pshare) }).catch(() => {}); return; }
  if (d.pexpt) { const f = b.closest('form'); f.dataset.t = d.pexpt; delete f.dataset.solde; f.querySelector('.gmsg').hidden = true; f.querySelectorAll('[data-pexpt]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); saveDraft(f); return; }
  if (d.pdraft !== undefined) { dropDraft(); void redessiner(); return; }
  if (d.psolde !== undefined) { const f = b.closest('form'); f.dataset.solde = d.psolde; f.requestSubmit(); return; }
  if (d.ppic) assetLoad('/_blob/' + d.ppic).then((u) => window.open(u, '_blank')).catch(() => toast('La photo ne s\'ouvre pas. Vérifiez votre connexion, puis réessayez.', false));
}

async function noterDepense(f) {
  const m = montant(f.m.value), t = C.tasks[f.dataset.t], msg = f.querySelector('.gmsg');
  const say = (x) => { msg.textContent = x; msg.hidden = !x; };
  if (!isFinite(m) || m <= 0) return say('Écrivez d\'abord le montant.');
  if (!t) return say('Choisissez la tâche.');
  // Un paiement prévu de ce montant attend d'être réglé : on propose de le solder (audit passe 3, P2)
  const due = (t.pay || []).filter((x) => !x.p && Math.abs((+x.m || 0) - m) <= Math.max(1, (+x.m || 0) * .02)).sort((a, b) => (a.d || '').localeCompare(b.d || ''))[0];
  if (due && f.dataset.solde === undefined) {
    msg.innerHTML = `<span class="pwarn"><b>C'est « ${esc(due.n || 'Paiement')} » ?</b> ${eur(+due.m || 0)} prévus${due.d ? ' le ' + jour(due.d) : ''} pour cette tâche.</span><span class="row2"><button type="button" class="b p" data-psolde="${esc(due.id)}">Oui, le solder</button><button type="button" class="b" data-psolde="">Non, autre dépense</button></span>`;
    msg.hidden = false; msg.scrollIntoView({ block: 'center' }); return;
  }
  f.querySelector('[type=submit]').disabled = true;
  let pj = null;
  try { pj = f.f?.files?.[0] ? await upload(f.f.files[0]) : null; } catch (_) { toast('La dépense est notée, mais sans la photo du ticket : gardez le ticket.', false); }
  const cur = C.tasks[t.id], today = ymd(Date.now()), sid = f.dataset.solde, n = f.n.value.trim() || 'Dépense';
  dropDraft(); formulaireFini();
  document.activeElement?.blur?.(); S.v = dessous();
  if (sid) savePay({ ...cur, pay: (cur.pay || []).map((x) => x.id === sid ? { ...x, m: Math.round(m * 100) / 100, p: true, pd: today, ...(pj ? { f: [...(x.f || []), pj] } : {}) } : x) }, 'Paiement soldé · ' + eur(m));
  else savePay({ ...cur, pay: [...withPast(cur), { id: uid('p'), n, m: Math.round(m * 100) / 100, d: today, p: true, pd: today, ...(pj ? { f: [pj] } : {}) }] }, 'Dépense notée · ' + eur(m));
  void redessiner();
}
function noterReprise(f) {
  const x = f.x.value.trim(), p = aRanger().find((y) => y.id === f.dataset.p), msg = f.querySelector('.gmsg');
  if (roT()) return;
  if (!x) { msg.textContent = 'Écrivez d\'abord ce qu\'il faut reprendre.'; msg.hidden = false; f.x.focus(); return; }
  const t = { id: uid('t'), t: x, lot: 'autre', rooms: C.rooms[f.dataset.r] ? [f.dataset.r] : [], d: ymd(Date.now()), w: 1, b: 0, s: 0, st: 'todo', a: '', rep: true,
    notes: 'À reprendre, noté sur le chantier le ' + long(Date.now()) + '.', ...(p ? { pics: [p] } : {}) };
  saveReprise(null);
  S.mode = 'plan';
  ranger({ k: 'chantier' }, 'À reprendre : « ' + x + ' »', () => { put('tasks', t); if (p) sansRanger(p.id); });
}

export function init() {
  initMaison(); F.init();
  $('#ptabs').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'pajout') { go({ k: 'padd' }); return; }
    S.selO = S.selW = null;
    if (b.dataset.ptab === 'maison') { if (document.body.dataset.ptab === 'page') { S.layer = 'archi'; S.n3 = { e: false, p: false }; } /* d'un autre onglet : les pièces, pas le réseau laissé ouvert */ versMaison(S.maison); return; }
    go({ k: b.dataset.ptab === 'budget' ? 'budget' : ONGLET[S.v.k] === 'travaux' ? 'chantier' : S.travaux || 'chantier' }, 'plan'); // déjà là : retour à la liste des tâches
  });
  // un autre appui entre-temps : le suivant est voulu
  document.addEventListener('click', (e) => { if (!e.target.closest?.('[data-pret]')) recule = 0; }, true);
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.(ACTIONS);
    if (!b || b.closest('dialog') || !$('#app').contains(b)) return;
    if (b.dataset.go === undefined) agir(b, e);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.v.k in COUCHES && !document.querySelector('dialog[open],.gate,#hmpop')) { e.preventDefault(); e.stopPropagation(); fermer(); } }, true);
  const choisi = (f) => {
    ticketName(f);
    if (f.form?.matches('[data-ppform]')) F.saisir('f', f.files?.length ? f.files : undefined);
    if (f.form?.matches('[data-pexpform]')) { ticket = f.files?.length ? f.files : null; saveDraft(f.form); }
  };
  document.addEventListener('change', (e) => { const f = e.target.closest?.('.pfile input'); if (f) choisi(f); });
  // le panneau a pu se redessiner pendant que l'appareil photo était ouvert : la photo va au nouveau formulaire
  document.addEventListener('click', (e) => {
    const f = e.target.closest?.('.pfile input');
    if (f) f.onchange = () => { if (!f.isConnected) { choisi(f); ticketBack(); F.apres(); } };
  });
  document.addEventListener('input', (e) => {
    const f = e.target.form; if (!f) return;
    if (f.matches('[data-pexpform]')) { delete f.dataset.solde; f.querySelector('.gmsg').hidden = true; saveDraft(f); }
    if (f.matches('[data-prform]')) { f.querySelector('.gmsg').hidden = true; saveReprise(lireReprise(f)); }
    if (f.matches('[data-ppform]') && e.target.type !== 'file') { f.querySelector('.gmsg').hidden = true; F.saisir(e.target.name, e.target.value); }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.matches('[data-pexpform]')) { e.preventDefault(); void noterDepense(f); }
    if (f.matches('[data-prform]')) { e.preventDefault(); noterReprise(f); }
    if (f.matches('[data-ppform]')) { e.preventDefault(); void F.corriger(f); }
  });
}
