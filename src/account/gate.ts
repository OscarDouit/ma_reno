// Écrans de compte : connexion, choix ou création de la maison, invitations, membres.
// Ils s'affichent par-dessus l'application, qui attend le choix (session.ready) pour charger.
import { titrer } from '../app/titres';
import './account.css';
import * as idb from '../platform/idb';
import { pause, purgerCopies, sb, storedEmail, storedId } from '../platform/supabase';
import { choose, mode, pref, ROLES, type Role } from './session';
import { TYPES } from '../app/ref';
import { loaderHtml } from '../app/loader';
import type { HouseDocs, netOf as NetOf } from '../app/netsum';
import type { watch as WatchOf } from './echeances';
import { newsLines, sinceTxt, type News } from './nouveautes';
import { fr } from '../app/typo';
import { lieu, oublierLieu, reprendreIci } from '../app/reprise';
import { lancement, oublier, retenir, retenue } from './destination';
import { lienSortie, sortie } from './sortie';

type House = { id: string; name: string; role: Role };
const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const logo = `<svg width="40" height="40" viewBox="0 0 28 28" aria-hidden="true"><path d="M3 13 14 4l11 9v12H3z" fill="var(--ink)"/><rect x="11" y="16" width="6" height="9" fill="var(--acc)"/></svg>`;

let root: HTMLElement | null = null;
let onEsc: (() => void) | null = null; // fermeture par Échap du panneau ouvert
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && onEsc) onEsc(); });
/** Fenêtre ouverte : le reste de la page devient inerte (clavier et lecteurs d'écran restent dans la fenêtre). */
function syncInert() {
  const gates = [...document.querySelectorAll<HTMLElement>('body > .gate')], top = gates[gates.length - 1];
  for (const el of [...document.body.children] as HTMLElement[]) {
    if (el.tagName === 'SCRIPT') continue;
    if (top && el !== top) el.setAttribute('inert', '');
    else el.removeAttribute('inert');
  }
}
const openers = new WeakMap<HTMLElement, Element | null>(); // élément qui avait le focus, rendu à la fermeture
let gid = 0;
function show(html: string, opts: { closable?: boolean; page?: boolean } = {}) {
  if (!root) {
    root = document.createElement('div');
    root.className = 'gate';
    // Les clics de l'écran de compte ne descendent pas jusqu'à l'application chargée derrière
    // (attributs communs data-new, data-del, data-back… : audit passe 2, N9).
    root.addEventListener('click', (e) => {
      const d = (e.target as HTMLElement).closest?.('details.umore');
      (e.currentTarget as HTMLElement).querySelectorAll<HTMLDetailsElement>('details.umore[open]').forEach((x) => { if (x !== d) x.open = false; });
      e.stopPropagation();
    });
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    openers.set(root, document.activeElement);
    document.body.append(root);
    syncInert();
  }
  root.classList.toggle('page', !!opts.page);
  onEsc = null;
  root.innerHTML = opts.page
    ? html
    : `<div class="gcard">${opts.closable ? '<button class="gx" data-close aria-label="Fermer">×</button>' : ''}${html}</div>`;
  root.scrollTop = 0;
  const title = root.querySelector<HTMLElement>('h1, h2');
  if (!opts.closable) titrer(title?.textContent);
  if (title) {
    title.id ||= 'gt' + ++gid;
    root.setAttribute('aria-labelledby', title.id);
  } else root.removeAttribute('aria-labelledby');
  const first = root.querySelector<HTMLElement>('[autofocus]');
  if (first) first.focus();
  else if (!root.contains(document.activeElement) && title) {
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }
  return root;
}
function hide() {
  onEsc = null;
  const r = root, back = r ? openers.get(r) : null;
  r?.remove();
  root = null;
  titrer();
  syncInert();
  if (back instanceof HTMLElement && back.isConnected && !back.closest('[inert]')) back.focus({ preventScroll: true });
}
const $ = <T extends HTMLElement = HTMLElement>(s: string) => root!.querySelector<T>(s)!;
function say(msg: string, ok = false) {
  const el = root?.querySelector<HTMLElement>('.gmsg');
  if (el) {
    el.textContent = msg;
    el.classList.toggle('ok', ok);
    el.hidden = !msg;
  }
}
function busy(btn: HTMLButtonElement | null, on: boolean) {
  root?.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.disabled = on));
  if (btn) btn.classList.toggle('wait', on);
}

function authError(e: any): string {
  const m = String(e?.message ?? e ?? '');
  const st = e?.status;
  if (/invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
  if (/email not confirmed/i.test(m)) return "Confirmez d'abord votre adresse avec le lien reçu par e-mail.";
  if (/already registered|already exists/i.test(m)) return 'Un compte existe déjà avec cet e-mail : connectez-vous.';
  if (/password/i.test(m) && /(short|least|weak|characters)/i.test(m)) return 'Mot de passe trop faible : au moins 8 caractères.';
  if (st === 429 || /rate limit|too many/i.test(m)) return 'Trop de tentatives : réessayez dans quelques minutes.';
  if (/invalid.*email|email.*invalid/i.test(m)) return 'Cette adresse e-mail n\'est pas complète. Exemple : prenom@exemple.fr.';
  if (/fetch|network/i.test(m)) return 'Pas de connexion internet. Réessayez une fois connecté.';
  console.warn('compte', m);
  return 'Quelque chose n\'a pas marché. Réessayez dans un instant.';
}

// ------------------------------------------------------------------ adresses
// L'accueil est toujours la racine du site ; une maison a sa propre adresse (?m=<id>, ou ?m=local).
// Le bouton retour du navigateur ramène donc à l'accueil, et un rechargement garde la page en cours.
const houseParam = () => new URLSearchParams(location.search).get('m');
/** Maison de l'appareil (sans compte) : 'local' ou 'local-…'. */
const isLocalId = (id: string | null | undefined) => !!id && (id === 'local' || /^local-[\w-]+$/.test(id));
/** Maison en ligne demandée par l'adresse, ou null. */
const onlineParam = () => { const m = houseParam(); return m && m !== 'exemple' && !isLocalId(m) ? m : null; };
const homeUrl = () => location.pathname;
const houseUrl = (id: string) => `${location.pathname}?m=${encodeURIComponent(id)}`;
export const accountsEnabled = !!sb;
export function goHome() {
  location.assign(homeUrl());
}
/** `ecran` : adresse d'écran voulue ; sinon, là où l'on en était. */
function openById(h: { id: string }, ecran?: string) {
  try { localStorage.setItem('mareno-at-' + h.id, new Date().toISOString()); } catch {}
  location.assign(houseUrl(h.id) + (ecran ?? reprendreIci(h.id)));
}
// « Commencer ma maison » change l'adresse sans recharger : « Précédent » et « Suivant » passent donc ici (audit passe 5, NO6).
let ici = houseParam();
addEventListener('popstate', async () => {
  const m = houseParam();
  if (m === ici) return;
  ici = m;
  if (!m && !(await localHouses()).length) pref.local = false; // rien n'a été dessiné : retour au premier écran
  location.reload();
}, true);

// ------------------------------------------------------------------ démarrage
export async function start() {
  const qs = new URLSearchParams(location.search);
  const inv = qs.get('invite');
  if (inv) {
    pref.invite = inv;
    qs.delete('invite');
    history.replaceState(null, '', location.pathname + (qs.size ? '?' + qs : '') + location.hash);
  }
  // Maison d'exemple : bac à sable régénéré à chaque ouverture, avec ou sans compte
  if (houseParam() === 'exemple') {
    await idb.clearPrefix('docs', 'house/exemple/').catch(() => {});
    await reglerSortie();
    hide();
    return choose({ kind: 'sample' });
  }
  if (!sb) return choose({ kind: 'local', id: isLocalId(houseParam()) ? houseParam()! : 'local' });

  const link = await authLink();
  // Lancement à l'accueil : la dernière maison se rouvre là où on l'avait laissée (audit passe 5, NT9)
  if (lancement && !link && !pref.invite && [...new URLSearchParams(location.search).keys()].every((k) => k === 'appareil' || k === 'debug')) {
    const h = await derniere();
    if (h) {
      const url = houseUrl(h.id) + extra(), ou = reprendreIci(h.id);
      if (ou) return location.replace(url + ou); // l'écran retenu se rend au chargement (reprise.ts)
      history.replaceState(null, '', url + location.hash);
      ici = h.id;
    }
  }
  // Maison déjà ouverte ici par ce compte : la copie de l'appareil s'affiche tout de suite, la base confirme ensuite (audit passe 4, Q9)
  const known = link || pref.invite ? null : opened()[houseParam() ?? ''];
  if (known && known.email === storedEmail()) {
    pref.local = false;
    open(known, known.email);
    return confirmHouse(known);
  }
  const { data } = await sb.auth.getSession();
  const session = data.session;
  if (link === 'expired') return loginScreen('login', "Ce lien n'est plus valable (il a déjà servi ou il est trop ancien). Demandez-en un nouveau." + (linkError ? ` (${linkError})` : ''));
  if (session && link) return passwordScreen(session.user.email ?? '', link);
  if (!session) {
    if (pref.invite || onlineParam()) return loginScreen(); // lien d'un e-mail de partage : droit à la connexion (audit passe 4, Q36)
    if (isLocalId(houseParam())) {
      pref.local = true; // l'accueil montrera « Mes maisons », même si l'on est arrivé ici par « Suivant » ou par l'adresse
      return openLocal(houseParam()!);
    }
    if (pref.local) return homeScreen(null);
    return welcomeScreen();
  }
  return afterLogin(session.user.email ?? '');
}

/** Réglages de l'adresse à garder en ouvrant une maison (?appareil=…). */
function extra() {
  const qs = new URLSearchParams(location.search);
  qs.delete('m');
  return qs.size ? '&' + qs : '';
}
/** Dernière maison ouverte sur cet appareil, si elle y est encore et si elle est à la personne connectée. */
async function derniere(): Promise<{ id: string; name: string } | null> {
  const id = pref.house;
  if (!id) return null;
  if (isLocalId(id)) {
    const l = await localHouse(id);
    return l.length ? { id, name: String(l.find(([k]) => k === `house/${id}/meta/house`)?.[1]?.name || 'Ma maison') } : null;
  }
  const k = opened()[id], email = storedEmail();
  return sb && k && (!email || email === k.email) ? k : null; // session expirée : l'écran de connexion nommera la maison
}
/** Où mène le bouton qui sort de l'exemple (audit passe 5, NO12) : la dernière maison, « Mes maisons », ou le choix du départ. */
async function reglerSortie() {
  const h = await derniere();
  if (h) return Object.assign(sortie, { href: houseUrl(h.id), txt: `Revenir à « ${h.name} »`, maison: h.id });
  if ((sb && storedEmail()) || (await localHouses()).length) sortie.txt = 'Mes maisons';
  else if (!document.body.classList.contains('phone')) sortie.href = houseUrl('local'); // au téléphone, l'accueil dit d'abord où dessiner
}
document.addEventListener('click', (e) => {
  if (!sortie.maison || e.ctrlKey || e.metaKey || e.shiftKey || !(e.target as Element).closest?.('[data-sortie]')) return;
  e.preventDefault();
  openById({ id: sortie.maison });
});

/** Lien reçu par e-mail : invitation (accès anticipé) ou mot de passe oublié. Ouvre la session et dit quel écran montrer.
    Accepte le lien conseillé (?token_hash=…&type=…), le lien par défaut de Supabase (#access_token=…&type=invite)
    et le retour du lien « mot de passe oublié » (?reset=1, la session est ouverte par le client). */
async function authLink(): Promise<'invite' | 'recovery' | 'expired' | null> {
  const qs = new URLSearchParams(location.search), hs = new URLSearchParams(location.hash.slice(1));
  const th = qs.get('token_hash'), type = qs.get('type') || hs.get('type'), at = hs.get('access_token'), rt = hs.get('refresh_token');
  const welcome = qs.has('welcome'), reset = qs.has('reset');
  if (!th && !at && !welcome && !reset && !hs.get('error_code')) return null;
  for (const k of ['token_hash', 'type', 'welcome', 'reset']) qs.delete(k);
  history.replaceState(null, '', location.pathname.replace(/^\/+/, '/') + (qs.size ? '?' + qs : ''));
  const kind = (t: string | null): 'invite' | 'recovery' | null => (t === 'invite' || t === 'recovery' ? t : null);
  if (hs.get('error_code')) { linkError = hs.get('error_description') ?? hs.get('error_code') ?? ''; return 'expired'; }
  if (th && type) {
    // Validé seulement au clic sur « Continuer » : certaines messageries (Outlook, antivirus) ouvrent les liens
    // d'elles-mêmes pour les vérifier, ce qui consommerait le lien avant la personne.
    const k = kind(type) ?? 'invite';
    await new Promise<void>((ok) => confirmLink(k, ok));
    linking = true;
    const { error } = await sb!.auth.verifyOtp({ token_hash: th, type: type as any });
    setTimeout(() => (linking = false), 1000);
    linkError = error?.message ?? '';
    return error ? 'expired' : k;
  }
  if (at && rt) {
    linking = true;
    const { error } = await sb!.auth.setSession({ access_token: at, refresh_token: rt });
    setTimeout(() => (linking = false), 1000);
    return error ? 'expired' : kind(type) ?? (welcome ? 'invite' : null);
  }
  return welcome ? 'invite' : reset ? 'recovery' : null;
}

let linkError = '';
let linking = false; // lien d'e-mail en cours : la connexion qu'il ouvre mène au choix du mot de passe, pas à l'accueil
function confirmLink(kind: 'invite' | 'recovery', go: () => void) {
  const inv = kind === 'invite';
  show(`<div class="glogo">${logo}<span>Ma Réno</span></div>
  <h1>${inv ? 'Bienvenue sur Ma Réno' : 'Nouveau mot de passe'}</h1>
  <p class="lead">${inv ? 'Votre accès anticipé est prêt. Continuez pour choisir votre mot de passe.' : 'Continuez pour choisir un nouveau mot de passe.'}</p>
  <p class="gmsg" role="alert" hidden></p>
  <button class="b p w" data-golink>Continuer</button>`);
  const btn = $<HTMLButtonElement>('[data-golink]');
  btn.onclick = () => { busy(btn, true); go(); };
}

/** Choix du mot de passe : à l'arrivée par une invitation, ou après « mot de passe oublié ». */
function passwordScreen(email: string, kind: 'invite' | 'recovery') {
  const inv = kind === 'invite';
  show(`<div class="glogo">${logo}<span>Ma Réno</span></div>
  <h1>${inv ? 'Bienvenue sur Ma Réno' : 'Nouveau mot de passe'}</h1>
  <p class="lead">${inv ? `Votre accès anticipé est prêt. Choisissez le mot de passe de votre compte <b>${esc(email)}</b>.` : `Choisissez un nouveau mot de passe pour <b>${esc(email)}</b>.`}</p>
  <form class="gform" novalidate>
   <label>Mot de passe<input class="f" type="password" name="pw" autocomplete="new-password" minlength="8" required autofocus></label>
   <label>Confirmer le mot de passe<input class="f" type="password" name="pw2" autocomplete="new-password" minlength="8" required></label>
   <p class="note">8 caractères minimum.</p>
   <p class="gmsg" role="alert" hidden></p>
   <button class="b p w" type="submit">${inv ? 'Créer mon mot de passe' : 'Enregistrer'}</button>
  </form>`);
  const form = $<HTMLFormElement>('form');
  form.onsubmit = async (e) => {
    e.preventDefault();
    const pw = (form.pw as HTMLInputElement).value, pw2 = (form.pw2 as HTMLInputElement).value;
    if (pw.length < 8) return say('Mot de passe trop court : au moins 8 caractères.');
    if (pw !== pw2) return say('Les deux mots de passe ne sont pas identiques.');
    const btn = form.querySelector<HTMLButtonElement>('[type=submit]');
    busy(btn, true);
    say('');
    const { error } = await sb!.auth.updateUser({ password: pw });
    busy(btn, false);
    if (error) return say(/different from the old|same/i.test(error.message) ? "Choisissez un mot de passe différent de l'ancien." : authError(error));
    arriver(email, inv);
  };
}

/** Mot de passe choisi : on reprend le chemin vers la maison (audit passe 5, NT8). Dans l'ordre : l'invitation ou la maison de
    l'adresse, celle que l'appareil a retenue, la seule maison partagée avec la personne ; sinon « Mes maisons ». */
async function arriver(email: string, nouveau: boolean) {
  if (nouveau) try { sessionStorage.setItem(ACCUEIL, '1'); } catch { /* la phrase d'accueil manquera */ }
  const d = retenue();
  if (!pref.invite && !houseParam()) {
    const houses = await myHouses().catch(() => [] as House[]);
    const h = houses.find((x) => x.id === d?.m) ?? (houses.length === 1 && houses[0].role !== 'proprietaire' ? houses[0] : null);
    if (h) history.replaceState(null, '', houseUrl(ici = h.id));
  }
  if (d?.h && d.m === houseParam() && !location.hash) { // l'écran demandé se lit au chargement de la page
    history.replaceState(null, '', location.pathname + location.search + d.h);
    return location.reload();
  }
  afterLogin(email);
}
const ACCUEIL = 'mareno.accueil';

async function afterLogin(email: string) {
  pref.local = false;
  const code = pref.invite;
  if (code) {
    pref.invite = null;
    hide(); // l'animation de chargement de l'app reste visible pendant ce temps
    const { data, error } = await sb!.rpc('join_house', { invite_code: code });
    if (error) return homeScreen(email, "Cette invitation n'est plus valable : demandez un nouveau lien.");
    return location.replace(houseUrl(data as string));
  }
  const m = houseParam();
  if (!m && new URLSearchParams(location.search).has('admin')) return adminScreen(email);
  if (!m) return homeScreen(email);
  if (isLocalId(m)) return openLocal(m);
  hide(); // pas d'écran intermédiaire : l'animation de chargement de l'app suffit
  let houses: House[];
  try {
    houses = await myHouses();
  } catch {
    // Hors ligne : on rouvre la maison avec la copie de l'appareil.
    const cached = JSON.parse(localStorage.getItem('mareno.last') || 'null');
    if (cached && cached.id === m) return open(cached, email);
    show(`<p class="kick">Pas de connexion</p><h1>La maison ne s'ouvre pas</h1><p class="lead">Vérifiez votre connexion internet puis réessayez.</p><button class="b p w" data-retry>Réessayer</button><button class="glink" data-home>Mes maisons</button>`);
    $('[data-retry]').onclick = () => afterLogin(email);
    $('[data-home]').onclick = goHome;
    return;
  }
  const h = houses.find((x) => x.id === m);
  if (h) return open(h, email);
  remember(m, null);
  await idb.clearPrefix('docs', `cache/${m}/`).catch(() => {}); // plus d'accès : la copie de l'appareil s'efface
  if (sessionStorage.getItem(RETIREE) !== m) return wrongAccountScreen(email);
  sessionStorage.removeItem(RETIREE);
  history.replaceState(null, '', homeUrl());
  homeScreen(email, "Cette maison n'existe plus ou ne vous est plus partagée.");
}
/** Maison que ce compte ouvrait jusqu'ici et dont l'accès vient d'être retiré : ce n'est pas une erreur de compte. */
const RETIREE = 'mareno.retiree';

/** Lien d'une maison ouvert avec un compte qui n'y a pas accès, souvent un autre que celui qui a été invité.
    Ni le nom de la maison ni l'adresse invitée ne sont dits : ce compte n'y a pas droit. */
function wrongAccountScreen(email: string) {
  show(`<div class="glogo">${logo}<span>Ma Réno</span></div>
  <h1>Ce compte n'a pas accès à cette maison</h1>
  <p class="lead">Le compte ouvert ici est <b>${esc(email)}</b>. Si l'invitation est arrivée à une autre adresse, connectez-vous avec cette adresse : la maison s'ouvrira ensuite.</p>
  <p class="gmsg" role="alert" hidden></p>
  <button class="b p w" data-switch>Changer de compte</button>
  <button class="b w" data-home>Rester sur ce compte</button>
  <p class="note">C'est bien l'adresse invitée ? La maison a peut-être été supprimée, ou n'est plus partagée avec vous. Demandez une nouvelle invitation.</p>`);
  const btn = $<HTMLButtonElement>('[data-switch]');
  btn.onclick = async () => {
    busy(btn, true);
    say('');
    const error = await signOut(true); // l'adresse garde la maison : elle s'ouvre après la connexion
    if (!error) return;
    busy(btn, false);
    say(authError(error));
  };
  $('[data-home]').onclick = goHome;
}

/** Maisons en ligne déjà ouvertes sur cet appareil, avec le compte et le rôle du moment. */
type Opened = House & { email: string; vu?: string }; // vu : dernière fois que ce compte a eu la maison sous les yeux, ici
const OPENED = 'mareno.ouvertes';
function opened(): Record<string, Opened> {
  try { return JSON.parse(localStorage.getItem(OPENED) || '{}'); } catch { return {}; }
}
function remember(id: string, h: Opened | null) {
  const all = opened();
  if (h) all[id] = { id: h.id, name: h.name, role: h.role, email: h.email, vu: new Date().toISOString() };
  else { delete all[id]; if (pref.house === id) pref.house = null; } // le prochain lancement ne la cherche plus
  localStorage.setItem(OPENED, JSON.stringify(all));
}
// En quittant la maison : ce que les autres font ensuite sera une nouveauté dans « Mes maisons » (audit passe 4, Q63).
const seen = () => {
  const k = mode?.kind === 'house' && opened()[mode.house];
  if (k) remember(k.id, k);
};
document.addEventListener('visibilitychange', () => { if (document.hidden) seen(); });
addEventListener('pagehide', seen);
/** Maison ouverte depuis la copie de l'appareil : droits vérifiés dès que le réseau le permet. */
async function confirmHouse(k: Opened) {
  for (let i = 0; ; i++) {
    try {
      const { data, error } = await sb!.auth.getSession();
      if (error) throw error;
      if (!data.session) return goHome();
      const h = (await myHouses()).find((x) => x.id === k.id);
      if (h && h.role === k.role) return h.name === k.name ? undefined : remember(k.id, { ...h, email: k.email });
      // rôle changé, ou maison plus partagée : on repart de ce que dit la base
      remember(k.id, h ? { ...h, email: k.email } : null);
      if (!h) sessionStorage.setItem(RETIREE, k.id);
      return location.reload();
    } catch {
      await pause(Math.min(30000, 1000 * 2 ** i));
    }
  }
}

function open(h: House, email: string) {
  pref.house = h.id;
  remember(h.id, { ...h, email });
  localStorage.setItem('mareno.last', JSON.stringify(h));
  oublier();
  hide();
  choose({ kind: 'house', house: h.id, name: h.name, role: h.role, email });
  try {
    if (!sessionStorage.getItem(ACCUEIL)) return;
    sessionStorage.removeItem(ACCUEIL);
    if (h.role !== 'proprietaire') import('./bienvenue').then((b) => b.accueillir(h.id, h.name)).catch(() => {});
  } catch { /* sans gravité */ }
}
function openLocal(id = 'local') {
  pref.house = id;
  oublier();
  hide();
  choose({ kind: 'local', id });
}

async function myHouses(): Promise<House[]> {
  const uid = (await sb!.auth.getUser()).data.user?.id;
  const { data, error } = await sb!.from('members').select('role, houses(id,name)').eq('user_id', uid!);
  if (error) throw error;
  return (data ?? [])
    .map((r: any) => ({ id: r.houses?.id, name: r.houses?.name, role: r.role }))
    .filter((h) => h.id)
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

// ------------------------------------------------------------------ connexion
/** Premier écran (sans compte) : on commence tout de suite ; la connexion est proposée en second. */
function welcomeScreen() {
  const steps = [
    ['Tracez vos pièces', 'En glissant le doigt ou la souris, au centimètre près.'],
    ['Voyez-la en 3D', 'Et visitez-la à hauteur d\'yeux.'],
    ['Suivez le chantier', 'Tâches, artisans, budget, dossier de mairie.'],
  ];
  const q = new URLSearchParams(location.search).get('appareil');
  const phone = q === 'telephone' || (q !== 'complet' && matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 600);
  const site = location.origin + '/';
  show(`<div class="wel${phone ? ' welph' : ''}">
   <section class="welpro">
    <div class="glogo">${logo}<span>Ma Réno</span></div>
    <h1>Dessinez votre maison, pilotez vos travaux.</h1>
    <p class="lead">Un plan simple pièce par pièce, la maison en 3D, le planning, le budget et les démarches de mairie, sans rien installer et sans savoir dessiner.</p>
    <ol class="welsteps">${steps.map(([t, d], i) => `<li><span>${i + 1}</span><b>${t}</b><small>${d}</small></li>`).join('')}</ol>
    <div class="welplan" aria-hidden="true">${thumb(EX_PLAN as any)}</div>
   </section>
   <section class="welgo">
    ${phone ? `<p class="welmini">${logo}<span><b>Ma Réno</b> · dessinez votre maison, pilotez vos travaux.</span></p>` : ''}
    <h2>Bienvenue !</h2>
    <p>Commencez tout de suite, gratuitement. Votre maison est enregistrée dans ce navigateur.</p>
    ${phone ? `<p class="welph-n">Sur téléphone, Ma Réno sert à <b>suivre le chantier</b>. Le plan se dessine sur tablette ou ordinateur.</p>
    <a class="b p w" href="?m=exemple">Visiter la maison d'exemple</a>
    <a class="b w" href="mailto:?subject=${encodeURIComponent('Ma Réno')}&body=${encodeURIComponent('À ouvrir sur ordinateur ou tablette : ' + site)}" aria-label="M'envoyer le lien par e-mail (ouvre votre messagerie)"><svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" style="vertical-align:-3px;margin-right:8px"><rect x="2.5" y="4.5" width="15" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3 5.5l7 5.5 7-5.5" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>M'envoyer le lien par e-mail</a>
    <p class="note" style="margin:-4px 0 0;text-align:center">Pour l'ouvrir ensuite sur ordinateur ou tablette.</p>
    <button class="glink" data-begin>Commencer quand même ici</button>`
    : `<button class="b p w" data-begin autofocus>Commencer ma maison →</button>
    <a class="b w" href="?m=exemple">Visiter la maison d'exemple</a>`}
    <div class="gsep"><span>Vous avez un compte ?</span></div>
    <button class="b w" data-signin>Se connecter</button>
    <p class="note">Les comptes (sauvegarde en ligne, partage avec un artisan ou un proche) sont ouverts sur invitation pendant l'accès anticipé. Ce que vous dessinez maintenant pourra être repris dans votre compte.</p>
   </section>
  </div>`, { page: true });
  $('[data-begin]').onclick = () => {
    pref.local = true;
    pref.invite = null;
    const qs = new URLSearchParams(location.search);
    qs.set('m', ici = 'local');
    history.pushState(null, '', location.pathname + '?' + qs);
    openLocal();
  };
  $('[data-signin]').onclick = () => loginScreen();
}

/** Connexion. Accès anticipé : pas de création de compte ici, les comptes sont ouverts sur invitation (api/invite.ts). */
async function loginScreen(_view: 'login' = 'login', msg = '') {
  let invite = '';
  if (pref.invite) {
    const { data, error } = await sb!.rpc('invite_info', { invite_code: pref.invite });
    const i = Array.isArray(data) ? data[0] : null;
    invite = i
      ? `<p class="banner">Vous avez une invitation pour <b>« ${esc(i.house_name)} »</b>. Votre rôle : ${esc(ROLES[i.role as Role]?.n)}. ${esc(ROLES[i.role as Role]?.vous)} Connectez-vous pour l'ouvrir.</p>`
      // Sans compte ouvert, la base peut refuser de lire l'invitation : elle n'est pas perdue, la connexion la validera.
      : error ? `<p class="banner"><b>Connectez-vous pour ouvrir la maison qu'on partage avec vous.</b></p>`
      : `<p class="banner">Ce lien d'invitation n'est plus valable : demandez-en un nouveau.</p>`;
    if (!i && !error) pref.invite = null;
  } else if (onlineParam()) {
    retenir(onlineParam()!, location.hash); // le mot de passe se choisit parfois depuis un e-mail, dans un autre onglet
    const k = opened()[onlineParam()!]; // déjà ouverte ici : on peut la nommer
    invite = `<p class="banner">${k ? `Connectez-vous pour rouvrir <b>« ${esc(k.name)} »</b>.` : `<b>Connectez-vous pour ouvrir la maison qu'on partage avec vous.</b> Première visite ? Choisissez d'abord votre mot de passe avec l'e-mail « Votre accès à Ma Réno ».`}</p>`;
  }
  show(`<div class="glogo">${logo}<span>Ma Réno</span></div>
  <h1>Connexion</h1>
  ${invite || '<p class="lead">Retrouvez votre maison sur tous vos appareils.</p>'}
  <form class="gform" novalidate>
   <label>E-mail<input class="f" type="email" name="email" autocomplete="email" required autofocus></label>
   <label>Mot de passe<input class="f" type="password" name="pw" autocomplete="current-password" required></label>
   <p class="gmsg" role="alert" ${msg ? '' : 'hidden'}>${esc(msg)}</p>
   <button class="b p w" type="submit">Se connecter</button>
  </form>
  <button class="glink" data-magic>Mot de passe oublié ?</button>
  ${pref.invite ? `<div class="gask"><b>Pas encore de compte ?</b><p class="note">Indiquez votre e-mail ci-dessus, sans mot de passe, puis demandez votre compte.</p><button class="b w" data-ask>Demander mon compte</button></div>` : ''}
  <p class="gswitch">Ma Réno est en accès anticipé : les comptes sont ouverts sur invitation.</p>
  <div class="gsep"><span>ou</span></div>
  <button class="b w" data-local>Continuer sans compte</button>
  <p class="note">Tout reste sur cet appareil, sans partage. Si vous recevez un accès plus tard, vous pourrez reprendre ce que vous avez fait.</p>`);

  const form = $<HTMLFormElement>('form');
  const val = () => ({ email: (form.email as HTMLInputElement).value.trim(), pw: (form.pw as HTMLInputElement).value });
  $('[data-local]').onclick = () => {
    pref.local = true;
    pref.invite = null;
    pref.house = null; // ne pas redemander cette connexion au prochain lancement
    oublier();
    homeScreen(null);
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const { email, pw } = val();
    if (!email) return say('Indiquez votre e-mail.');
    if (!pw) return say('Indiquez votre mot de passe.');
    const btn = form.querySelector<HTMLButtonElement>('[type=submit]');
    busy(btn, true);
    say('');
    const { error } = await sb!.auth.signInWithPassword({ email, password: pw });
    busy(btn, false);
    if (error) return say(authError(error));
    afterLogin(email);
  };
  root!.querySelector<HTMLButtonElement>('[data-ask]')?.addEventListener('click', async (e) => {
    const { email } = val();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      say(email ? 'Cette adresse e-mail n\'est pas complète. Exemple : prenom@exemple.fr.' : 'Indiquez votre e-mail, puis demandez votre compte.');
      return (form.email as HTMLInputElement).focus();
    }
    const btn = e.currentTarget as HTMLButtonElement;
    busy(btn, true);
    say('');
    const { status, data: r } = await apiShare({ invite: pref.invite, email });
    busy(btn, false);
    if (r.code === 'asked') return askedScreen(email, r.mail === 'sent', !!r.kept);
    say(status === 0 ? 'Pas de connexion internet. Réessayez une fois connecté.' : r.code === 'expired' ? "Ce lien d'invitation n'est plus valable : demandez-en un nouveau à la personne qui vous invite."
      : r.code === 'email' ? 'Cette adresse e-mail n\'est pas complète. Exemple : prenom@exemple.fr.' : "Votre demande n'a pas pu partir. Réessayez plus tard, ou prévenez la personne qui vous invite.");
  });
  $('[data-magic]').onclick = async () => {
    const { email } = val();
    if (!email) {
      say('Indiquez votre e-mail, puis touchez « Mot de passe oublié ? » à nouveau.');
      (form.email as HTMLInputElement).focus();
      return;
    }
    busy(null, true);
    // lien vers l'écran « Nouveau mot de passe » ; rien n'est créé pour une adresse inconnue
    const { error } = await sb!.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname + '?reset=1' + (pref.invite ? '&invite=' + encodeURIComponent(pref.invite) : onlineParam() ? '&m=' + encodeURIComponent(onlineParam()!) : '') });
    busy(null, false);
    if (error) return say(authError(error));
    mailScreen(email, 'choisir un nouveau mot de passe');
  };
}

/** Compte demandé depuis un lien d'invitation (audit passe 4, Q41). `kept` : l'invitation s'activera toute seule. */
function askedScreen(email: string, sent: boolean, kept: boolean) {
  show(`<div class="glogo">${logo}<span>Ma Réno</span></div>
  <h1>${sent ? 'Demande envoyée' : kept ? 'Invitation gardée' : 'Demande non envoyée'}</h1>
  <p class="lead">${sent ? `Dès que votre compte est ouvert, vous recevez un e-mail à <b>${esc(email)}</b> pour choisir votre mot de passe. ${kept ? 'La maison y sera déjà.' : "Ouvrez ensuite à nouveau votre lien d'invitation."}`
    : `L'administrateur de Ma Réno n'a pas pu être prévenu. Dites à la personne qui vous invite que <b>${esc(email)}</b> attend un compte.${kept ? ' Une fois le compte ouvert, la maison y sera déjà.' : ''}`}</p>
  <p class="note">Vous avez déjà un compte avec cette adresse ? Connectez-vous : la maison s'ouvrira.</p>
  <button class="b w" data-back>Retour à la connexion</button>`);
  $('[data-back]').onclick = () => loginScreen();
}

function mailScreen(email: string, what: string) {
  show(`<div class="glogo">${logo}<span>Ma Réno</span></div>
  <h1>Regardez vos e-mails</h1>
  <p class="lead">Si un compte existe pour <b>${esc(email)}</b>, un lien vient de lui être envoyé. Ouvrez-le sur cet appareil pour ${what}.</p>
  <p class="note">Rien reçu après quelques minutes ? Regardez dans les indésirables.</p>
  <button class="b w" data-back>Retour</button>`);
  $('[data-back]').onclick = () => loginScreen();
}

// L'onglet reste ouvert pendant qu'on clique sur le lien dans un autre : on suit la connexion.
sb?.auth.onAuthStateChange((ev, s) => {
  if (ev === 'SIGNED_IN' && s && !mode && root && !linking) afterLogin(s.user.email ?? '');
  if (ev === 'TOKEN_REFRESHED') dispatchEvent(new Event('mareno-session')); // les envois en attente peuvent repartir
  if (ev === 'SIGNED_OUT' && mode?.kind === 'house') goHome();
});

// ------------------------------------------------------------------ maisons
// ------------------------------------------------------------------ accueil : mes maisons
export type Next = { k: 'task' | 'pay'; t: string | null; n?: string; m?: number; d: string };
/** Retards et prochaine échéance (audit passe 4, Q44) ; absents tant que la migration 0010 n'est pas exécutée. */
export type Watch = { late_pays?: number; late_amount?: number; late_tasks?: number; next?: Next | null };
type Summary = House & Watch & {
  created_at: string; updated_at: string; owner_email: string | null; members: number; levels: number;
  rooms: number; area: number; tasks: number; tasks_done: number; tasks_doing: number; budget: number; spent: number;
  plan: ThumbItem[]; own_amounts?: boolean;
};
/** Pièce [x, y, w, d, type] ou mur { w: [ax, ay, bx, by], k, t }. */
type ThumbWall = { w: [number, number, number, number]; k?: string; t?: number };
type ThumbRoom = [number, number, number, number, string, ([number, number][] | null)?];
type ThumbItem = ThumbRoom | ThumbWall;
// Contour absolu d'une pièce : son polygone (relatif à x, y) s'il en a un, sinon son rectangle.
const roomPts = ([x, y, w, d, , p]: ThumbRoom): [number, number][] =>
  Array.isArray(p) && p.length > 2 ? p.map(([u, v]) => [x + +u, y + +v]) : [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
const eur = (n: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(+n || 0);
const m2 = (n: number) => (Math.round(n * 10) / 10).toLocaleString('fr-FR') + ' m²'; // comme state.ts
const plural = (n: number, w: string) => `${n.toLocaleString('fr-FR')} ${w}${n > 1 ? 's' : ''}`;
const localAt = (id: string) => { try { return localStorage.getItem('mareno-at-' + id) || ''; } catch { return ''; } };
function ago(iso: string) {
  const s = (Date.parse(iso) - Date.now()) / 1000, rtf = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' });
  for (const [u, k] of [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]] as const)
    if (Math.abs(s) >= k) return rtf.format(Math.round(s / k), u);
  return "à l'instant";
}

/** Miniature du plan : les pièces du rez-de-chaussée à leurs couleurs, puis les murs (porteurs plus épais et foncés). */
function thumb(plan: Summary['plan']) {
  const rooms = plan.filter((p): p is ThumbRoom => Array.isArray(p));
  const walls = plan.filter((p): p is ThumbWall => !Array.isArray(p) && !!p && Array.isArray((p as ThumbWall).w));
  if (!rooms.length && !walls.length) return `<svg viewBox="0 0 160 100" aria-hidden="true"><text x="80" y="54" text-anchor="middle">Plan à dessiner</text></svg>`;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const grow = (x: number, y: number) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const r of rooms) for (const [x, y] of roomPts(r)) grow(x, y);
  for (const { w: [ax, ay, bx, by] } of walls) { grow(ax, ay); grow(bx, by); }
  const pad = Math.max(x1 - x0, y1 - y0) * 0.12 + 0.5, W = x1 - x0 + 2 * pad, H = y1 - y0 + 2 * pad;
  const sw = Math.max(W, H) / 110;
  const wall = ({ w: [ax, ay, bx, by], k, t }: ThumbWall) => {
    const P = k === 'porteur', th = Math.max(+(t ?? 0) || (P ? 0.2 : 0.07), sw * (P ? 2.6 : 1.5));
    return `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="var(--ink)" stroke-width="${th}" stroke-linecap="square"/>`;
  };
  return `<svg viewBox="${x0 - pad} ${y0 - pad} ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${rooms
    .map((r) => { const t = r[4]; return `<polygon points="${roomPts(r).map((q) => q.join(',')).join(' ')}" fill="${(TYPES as any)[t]?.c ?? '#ddd'}" stroke="var(--ink)" stroke-width="${sw}"${t === 'exterieur' ? ` stroke-dasharray="${sw * 3}" fill-opacity=".45"` : ''}/>`; })
    .join('')}${walls.sort((a, b) => +(a.k === 'porteur') - +(b.k === 'porteur')).map(wall).join('')}</svg>`;
}

/** Résumé de la maison dessinée sans compte, lu sur l'appareil. */
function localSummary(id: string, local: [string, Record<string, any>][], netOf: typeof NetOf, watch: typeof WatchOf): Summary | null {
  if (!local.length) return null;
  const get = (c: string) => local.filter(([k]) => k.startsWith(`house/${id}/${c}/`)).map(([, v]) => v);
  const byId = (c: string) => Object.fromEntries(local.filter(([k]) => k.startsWith(`house/${id}/${c}/`)).map(([k, v]) => { const d = k.split('/')[3]; return [d, { ...v, id: d }]; }));
  const lv = get('levels').sort((a, b) => (+a.o || 0) - (+b.o || 0)), rooms = get('rooms'), tasks = get('tasks');
  const g = lv.find((l) => l.ground) ?? lv[0], real = rooms.filter((r) => r.type !== 'exterieur');
  return {
    id, name: get('meta')[0]?.name || 'Ma maison', role: 'proprietaire', created_at: '', updated_at: '', owner_email: null,
    members: 1, levels: lv.length, rooms: real.length, area: netOf({ levels: byId('levels'), rooms: byId('rooms'), walls: byId('walls') }),
    tasks: tasks.length, tasks_done: tasks.filter((t) => t.st === 'done').length, tasks_doing: tasks.filter((t) => t.st === 'doing').length,
    ...watch(tasks),
    budget: tasks.reduce((a, t) => a + (+t.b || 0), 0), spent: tasks.reduce((a, t) => a + (+t.s || 0), 0),
    plan: [
      ...rooms.filter((r) => g && r.lvl === g.id).map((r): ThumbItem => [+r.x || 0, +r.y || 0, +r.w || 0, +r.d || 0, r.type, Array.isArray(r.poly) ? r.poly : null]),
      ...get('walls').filter((w) => g && w.lvl === g.id && Array.isArray(w.a) && Array.isArray(w.b))
        .map((w): ThumbItem => ({ w: [+w.a[0] || 0, +w.a[1] || 0, +w.b[0] || 0, +w.b[1] || 0], k: w.k, t: +w.t || 0 })),
    ],
  };
}

/** Carte de la maison d'exemple : toujours proposée, elle s'ouvre à part (bac à sable). */
const EX_PLAN: ThumbRoom[] = [[0, 0, 5, 4.5, 'sejour'], [5, 0, 4, 3.5, 'cuisine'], [5, 3.5, 1.75, 4, 'entree'], [6.75, 3.5, 2.25, 2, 'escalier'], [6.75, 5.5, 2.25, 2, 'wc'], [0, 4.5, 5, 3, 'bureau'], [0, 7.5, 5, 2.5, 'exterieur']];
function exampleCard() {
  return `<article class="hcard hex">
   <a class="hthumb" href="?m=exemple" aria-label="Visiter la maison d'exemple">${thumb(EX_PLAN as any)}</a>
   <div class="hbody">
    <div class="htop"><h3>Maison de 1920</h3><span class="hexb">Exemple</span></div>
    <p class="hfacts">Rénovation complète : 16 pièces, 16 tâches, budget, dossier de mairie.</p>
    <p class="hfoot">À visiter librement · vos essais ne sont pas gardés</p>
    <a class="b s hexgo" href="?m=exemple">Visiter l'exemple</a>
   </div>
  </article>`;
}
/** Surface de la maison : nette comme sur le plan (audit passe 4, Q51), ou approchée tant que les murs ne sont pas lus. */
const areaHtml = (a: number, net: boolean) => net
  ? `<span data-area title="Surface nette au sol, murs déduits : la même que sur le plan.">${m2(+a)}</span>`
  : `<span data-area title="Surface tracée, murs compris. Sur le plan, chaque pièce est mesurée murs déduits : le total y est un peu plus petit.">environ ${Math.round(+a).toLocaleString('fr-FR')} m²</span>`;
/** Surface nette de maisons en ligne : la base ne connaît que les dimensions tracées, les murs se calculent ici. */
async function netAreas(ids: string[]) {
  const by = new Map<string, HouseDocs>(ids.map((id) => [id, { levels: {}, rooms: {}, walls: {} }]));
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb!.from('docs').select('house_id,coll,id,data').in('house_id', ids).in('coll', ['levels', 'rooms', 'walls'])
      .eq('deleted', false).order('house_id').order('coll').order('id').range(from, from + 999);
    if (error) throw error;
    for (const r of data ?? []) if (r.data) by.get(r.house_id)![r.coll as keyof HouseDocs][r.id] = { ...r.data, id: r.id };
    if (!data || data.length < 1000) break;
  }
  const { netOf } = await import('../app/netsum');
  return new Map([...by].map(([id, d]) => [id, netOf(d)]));
}
const jour = (d: string) => { const [y, m, j] = d.split('-').map(Number); return new Date(y, m - 1, j).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', ...(y === new Date().getFullYear() ? {} : { year: 'numeric' }) }).replace(/^1 /, '1er ').replace(/ /g, '\u00a0'); };
/** Retards et prochaine échéance d'une maison, écrits en toutes lettres (audit passe 4, Q44). Chaque retard mène à l'écran qui le montre (audit passe 5, NT14). */
function watchHtml(h: Watch) {
  const vers = (ou: string, t: string) => `<button type="button" class="lnk" data-voir="${ou}">${t}</button>`;
  const late = [h.late_tasks ? vers('#planning/toutes', `${plural(h.late_tasks, 'tâche')} en retard`) : '', h.late_pays ? vers('#depenses', `${plural(h.late_pays, 'paiement')} en retard (${eur(+h.late_amount!)})`) : ''].filter(Boolean).join('<span class="hsep"> · </span>');
  const x = h.next, what = x && (x.k === 'pay' ? `${x.n || 'Paiement'}${x.t ? `, ${x.t}` : ''} (${eur(+x.m!)})` : `début de « ${x.t || 'Tâche'} »`);
  return (late ? `<p class="hfacts hlate" data-late>${late}</p>` : '') + (x ? `<p class="hfacts" data-next>Prochain : ${esc(what)}, le\u00a0${jour(x.d)}</p>` : '');
}
/** Ordre « À surveiller d'abord » : le plus de retards, puis la somme due, puis l'échéance la plus proche. */
function byWatch(a: Watch, b: Watch) {
  const n = (w: Watch) => (w.late_pays ?? 0) + (w.late_tasks ?? 0);
  return n(b) - n(a) || (+b.late_amount! || 0) - (+a.late_amount! || 0) || (a.next?.d ?? '9999').localeCompare(b.next?.d ?? '9999');
}
/** Ce que les autres ont changé depuis une date ; rien tant que la migration 0010 n'est pas exécutée. */
async function news(house: string, since: string, max?: number) {
  const { data, error } = await sb!.rpc('house_news', { h: house, since });
  return error ? [] : newsLines((data ?? []) as News[], max);
}
/** Artisan : les montants d'une maison ne s'affichent que si la base dit que ce sont les siens (own_amounts, migration 0011 ; audit passe 4, Q42). */
function sansMontants(h: Summary): Summary {
  if (h.role !== 'artisan' || h.own_amounts) return h;
  return { ...h, budget: 0, spent: 0, ...(h.late_pays === undefined ? {} : { late_pays: 0, late_amount: 0 }), next: h.next?.k === 'pay' ? null : h.next };
}
const SORT = 'mareno.tri';
function card(h: Summary, signedIn = true, main = false) {
  const own = h.role === 'proprietaire', dev = isLocalId(h.id);
  const done = h.tasks ? (h.tasks_done / h.tasks) * 100 : 0, doing = h.tasks ? (h.tasks_doing / h.tasks) * 100 : 0;
  const facts = [h.rooms ? plural(h.rooms, 'pièce') : 'Aucune pièce', h.area ? areaHtml(h.area, dev) : '', h.levels > 1 ? plural(h.levels, 'niveau').replace('niveaus', 'niveaux') : '']
    .filter(Boolean).join(' · ');
  return `<article class="hcard" data-id="${esc(h.id)}">
   <button class="hthumb" data-open aria-label="Ouvrir ${esc(h.name)}">${thumb(h.plan ?? [])}</button>
   <div class="hbody">
    <div class="htop"><h3>${esc(h.name)}</h3>${!dev && (own || h.role === 'coproprietaire') ? `<button class="hshare" data-share aria-label="Partager ${esc(h.name)}" title="Partager"><svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><circle cx="7" cy="7" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M2 17c.6-3 2.6-4.5 5-4.5s4.4 1.5 5 4.5M14 5v6M11 8h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>` : ''}<button class="hmore" data-more aria-label="Actions pour ${esc(h.name)}" aria-expanded="false">⋯</button></div>
    <p class="hfacts">${facts}</p>
    ${h.tasks ? `<div class="hprog" role="img" aria-label="${h.tasks_done} tâches terminées sur ${h.tasks}"><span style="width:${done}%"></span><span class="doing" style="width:${doing}%"></span></div>
    <p class="hfacts">${plural(h.tasks_done, 'tâche')} terminée${h.tasks_done > 1 ? 's' : ''} sur ${h.tasks}${h.budget ? ` · ${eur(h.budget)} prévus${h.role === 'artisan' ? ' pour vous' : ''}` : ''}${h.spent ? `, ${eur(h.spent)} payés` : ''}</p>` : '<p class="hfacts">Pas encore de travaux planifiés</p>'}
    ${watchHtml(h)}<p class="hfacts hnews" data-news hidden></p>
    <p class="hgo"><button class="b s${main ? ' p' : ''}" data-open>${!main || h.role !== 'proprietaire' ? 'Ouvrir' : h.rooms || h.tasks ? 'Continuer' + (lieu(h.id) ? ' · ' + esc(lieu(h.id)) : '') : 'Commencer le plan'}</button></p>
    <p class="hfoot">${dev ? `<span class="hrole">Sur cet appareil</span> sans sauvegarde en ligne ni partage${localAt(h.id) ? ' · ouverte ' + ago(localAt(h.id)) : ''}` : `${own ? '' : `<span class="hrole">${ROLES[h.role].n}</span>${h.owner_email ? ` chez ${esc(h.owner_email)} · ` : ' · '}`}${h.members > 1 ? plural(h.members, 'membre') + ' · ' : ''}modifiée ${ago(h.updated_at)}`}</p>
   </div>
   <div class="hmenu" hidden>
    <button data-open>Ouvrir</button>
    ${dev ? `${signedIn ? '<button data-import>Ajouter à mon compte</button>' : ''}<button data-wipe class="danger">Effacer de cet appareil…</button>`
      : `<button data-share>${own || h.role === 'coproprietaire' ? 'Partager…' : 'Voir les membres'}</button>
    ${own || h.role === 'coproprietaire' ? '<button data-ren>Renommer</button>' : ''}
    ${own ? '<button data-del class="danger">Supprimer…</button>' : '<button data-leave class="danger">Quitter cette maison…</button>'}`}
   </div>
   <div class="hask" hidden></div>
  </article>`;
}

async function homeScreen(email: string | null, msg = '') {
  history.replaceState(null, '', homeUrl());
  ici = null;
  show(`<div class="hwrap hload">${loaderHtml('Chargement de vos maisons…')}</div>`, { page: true });
  let list: Summary[] = [];
  if (email) {
    const { data, error } = await sb!.rpc('house_summaries');
    if (!error) list = ((data ?? []) as Summary[]).map(sansMontants);
    else {
      // Ancienne base (0002 pas encore appliquée) : liste simple.
      try {
        list = (await myHouses()).map((h) => ({ ...h, created_at: '', updated_at: new Date().toISOString(), owner_email: null, members: 1, levels: 0, rooms: 0, area: 0, tasks: 0, tasks_done: 0, tasks_doing: 0, budget: 0, spent: 0, plan: [] }));
      } catch {
        msg ||= 'Vos maisons en ligne ne s\'affichent pas. Elles sont en sécurité : vérifiez votre connexion, puis rechargez la page.';
      }
    }
  }
  for (const h of list) if (h.role === 'artisan') purgerCopies(h.id, storedId()).catch(() => {});
  const mine = list.filter((h) => h.role === 'proprietaire'), shared = list.filter((h) => h.role !== 'proprietaire');
  const devs = await localHouses();
  const n = mine.length + devs.length;
  // Un seul bouton principal : la maison la plus récemment modifiée ou ouverte (audit passe 2, N16)
  const when = (h: Summary) => Date.parse(isLocalId(h.id) ? localAt(h.id) : h.updated_at) || 0;
  const top = (n ? [...mine, ...devs] : [...shared]).sort((a, b) => when(b) - when(a))[0]?.id;
  const all = [...mine, ...devs, ...shared], sortable = all.length > 1 && all.every((h) => h.late_pays !== undefined);
  const cards = mine.map((h) => card(h, true, h.id === top)).join('') + devs.map((d) => card(d, !!email, d.id === top)).join('')
    + shared.map((h) => card(h, true, h.id === top)).join(''); // avant « Nouvelle maison » (audit passe 4, Q64)
  show(`<header class="hbar"><div class="glogo">${logo}<span>Ma Réno</span></div>
   <div class="hme">${email ? `<button class="b s hadmb" data-admin title="Administration" aria-label="Administration" hidden>Administration</button><span>${esc(email)}</span><button class="glink" data-out>Se déconnecter</button>` : '<button class="b s" data-login>J\'ai un compte</button>'}</div></header>
  <div class="hwrap">
   <h1>Mes maisons</h1>
   <p class="lead">${n || shared.length ? `${n ? `${plural(n, 'maison')} à vous${shared.length ? `, ${shared.length} partagée${shared.length > 1 ? 's' : ''} avec vous` : ''}` : `${plural(shared.length, 'maison')} partagée${shared.length > 1 ? 's' : ''} avec vous`}.` : 'Créez votre première maison pour commencer.'}</p>
   <p class="gmsg" role="alert" ${msg ? '' : 'hidden'}>${esc(msg)}</p>
   ${sortable ? `<div class="hsort" role="group" aria-label="Ordre des maisons"><button class="ufb" data-hsort="">${n && shared.length ? 'Mes maisons d\'abord' : 'Ordre habituel'}</button><button class="ufb" data-hsort="surveiller">À surveiller d'abord</button></div>` : ''}
   <div class="hgrid">
    ${cards}
    <article class="hnew"><div class="hnewi" aria-hidden="true">+</div><b>Nouvelle maison</b><small>Un nom, puis votre première pièce : environ 2 minutes. Le plan, les travaux et le budget suivent.</small><button class="b${n || !shared.length ? ' p' : ''}" data-new>Créer une maison</button></article>
    ${exampleCard()}
   </div>
   ${email ? '' : `<p class="note hsave">Sans compte, vos maisons restent dans ce navigateur : pensez de temps en temps à « Télécharger une copie » (pastille d'enregistrement, en haut d'une maison). Les comptes (sauvegarde en ligne, partage) sont ouverts sur invitation.</p>`}
   ${email ? `<p class="note">Pour rejoindre la maison de quelqu'un, ouvrez le lien d'invitation qu'il vous a envoyé.</p>` : ''}
  </div>`, { page: true });
  if (email) apiInvite('GET').then(({ data }) => {
    const b = root?.querySelector<HTMLButtonElement>('[data-admin]');
    if (!data?.admin || !b) return;
    b.hidden = false;
    b.onclick = () => adminScreen(email);
  });
  if (list.length) netAreas(list.map((h) => h.id)).then((A) => root?.querySelectorAll<HTMLElement>('.hcard[data-id] [data-area]').forEach((el) => {
    const a = A.get(el.closest<HTMLElement>('.hcard')!.dataset.id!);
    if (a) el.outerHTML = areaHtml(a, true);
  })).catch(() => {}); // sans réseau : la surface approchée reste
  for (const h of list) {
    const k = opened()[h.id];
    if (k?.vu && k.email === email) news(h.id, k.vu, 2).then((l) => {
      const el = l.length ? root?.querySelector<HTMLElement>(`.hcard[data-id="${CSS.escape(h.id)}"] [data-news]`) : null;
      if (el) { el.textContent = `${sinceTxt(k.vu!)} : ${l.join('. ')}.`; el.hidden = false; }
    }).catch(() => {});
  }
  if (sortable) {
    const btns = [...root!.querySelectorAll<HTMLElement>('[data-hsort]')], grid = $('.hgrid'), end = $('.hnew');
    const sort = (k: string) => {
      const order = k ? [...all].sort(byWatch) : all;
      for (const h of order) grid.insertBefore(root!.querySelector(`.hcard[data-id="${CSS.escape(h.id)}"]`)!, end);
      btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hsort === k)));
    };
    btns.forEach((b) => (b.onclick = () => { localStorage.setItem(SORT, b.dataset.hsort!); sort(b.dataset.hsort!); }));
    sort(localStorage.getItem(SORT) === 'surveiller' ? 'surveiller' : '');
  }
  list = [...list, ...devs];

  root!.querySelector<HTMLElement>('[data-out]')?.addEventListener('click', () => signOut());
  root!.querySelectorAll<HTMLElement>('[data-login]').forEach((b) => (b.onclick = () => { pref.local = false; loginScreen(); }));
  $('[data-new]')?.addEventListener('click', () => (email ? createScreen(email, false, false) : localCreateScreen(devs.length > 0)));
  const closeMenus = (except?: Element) => root!.querySelectorAll('.hcard:not(.hex)').forEach((c) => {
    if (c === except) return;
    c.querySelector<HTMLElement>('.hmenu')!.hidden = true;
    c.querySelector('[data-more]')!.setAttribute('aria-expanded', 'false');
  });
  root!.onclick = (e) => { if (!(e.target as Element).closest('.hcard')) closeMenus(); };
  root!.querySelectorAll<HTMLElement>('.hcard:not(.hex)').forEach((c) => {
    const h = list.find((x) => x.id === c.dataset.id)!;
    const menu = c.querySelector<HTMLElement>('.hmenu')!, ask = c.querySelector<HTMLElement>('.hask')!;
    c.querySelectorAll<HTMLElement>('[data-open]').forEach((b) => (b.onclick = () => openById(h)));
    c.querySelectorAll<HTMLElement>('[data-voir]').forEach((b) => (b.onclick = () => openById(h, b.dataset.voir)));
    c.querySelector<HTMLElement>('[data-more]')!.onclick = (e) => {
      e.stopPropagation();
      closeMenus(c);
      menu.hidden = !menu.hidden;
      (e.currentTarget as HTMLElement).setAttribute('aria-expanded', String(!menu.hidden));
    };
    const confirm = (html: string, act: () => PromiseLike<{ error: unknown }>, fail: string) => {
      menu.hidden = true;
      ask.hidden = false;
      ask.innerHTML = html + `<div class="row2"><button class="b s" data-no>Annuler</button><button class="b s p" data-yes>Confirmer</button></div><p class="gmsg" hidden></p>`;
      ask.querySelector<HTMLElement>('[data-no]')!.onclick = () => (ask.hidden = true);
      ask.querySelector<HTMLElement>('[data-yes]')!.onclick = async () => {
        const inp = ask.querySelector<HTMLInputElement>('input');
        if (inp && inp.dataset.must && inp.value.trim().toLowerCase() !== inp.dataset.must.toLowerCase()) {
          inp.focus();
          return;
        }
        ask.querySelectorAll('button').forEach((b) => (b.disabled = true));
        const { error } = await act();
        if (error) {
          const m = ask.querySelector<HTMLElement>('.gmsg')!;
          m.textContent = fail;
          m.hidden = false;
          ask.querySelectorAll('button').forEach((b) => (b.disabled = false));
          return;
        }
        if (pref.house === h.id) pref.house = null;
        homeScreen(email);
      };
      ask.querySelector<HTMLElement>('input,[data-yes]')!.focus();
    };
    c.querySelector<HTMLElement>('[data-import]')?.addEventListener('click', () => createScreen(email!, false, true, h.id));
    c.querySelectorAll<HTMLElement>('[data-share]').forEach((b) => (b.onclick = () =>
      shareScreen({ house: h.id, name: h.name, role: h.role, email: email! }, hide)));
    c.querySelector<HTMLElement>('[data-wipe]')?.addEventListener('click', () =>
      confirm(`<p><b>Effacer « ${esc(h.name)} » de cet appareil ?</b> Elle n'existe nulle part ailleurs : le plan, les travaux et le budget seront perdus.</p>`,
        () => idb.clearPrefix('docs', `house/${h.id}/`).then(() => { oublierLieu(h.id); return { error: null }; }, (error) => ({ error })),
        "La maison n'a pas été effacée. Réessayez dans un instant."));
    c.querySelector<HTMLElement>('[data-ren]')?.addEventListener('click', () =>
      confirm(`<label>Nouveau nom<input class="f" maxlength="80" value="${esc(h.name)}"></label>`,
        () => sb!.rpc('rename_house', { h: h.id, new_name: ask.querySelector('input')!.value }),
        "La maison n'a pas été renommée. Vérifiez votre connexion, puis réessayez."));
    c.querySelector<HTMLElement>('[data-del]')?.addEventListener('click', () =>
      confirm(`<p><b>Supprimer « ${esc(h.name)} » ?</b> Le plan, les travaux, le budget et les fichiers seront effacés pour ${h.members > 1 ? `ses ${h.members} membres` : 'de bon'}. C'est définitif.</p>
        <label>Tapez le nom de la maison pour confirmer<input class="f" data-must="${esc(h.name)}" autocomplete="off"></label>`,
        async () => {
          await sb!.storage.from('assets').list(h.id, { limit: 1000 }).then(({ data }) =>
            data?.length ? sb!.storage.from('assets').remove(data.map((f) => `${h.id}/${f.name}`)) : null).catch(() => {});
          return sb!.from('houses').delete().eq('id', h.id);
        },
        "La maison n'a pas été supprimée. Vérifiez votre connexion, puis réessayez."));
    c.querySelector<HTMLElement>('[data-leave]')?.addEventListener('click', () =>
      confirm(`<p><b>Quitter « ${esc(h.name)} » ?</b> Elle disparaîtra de vos maisons. Pour y revenir, il faudra une nouvelle invitation.</p>`,
        () => sb!.rpc('leave_house', { h: h.id }),
        'Vous êtes toujours membre de cette maison. Réessayez dans un instant.'));
  });
  if (!list.length) root!.querySelector<HTMLElement>('[data-new]')?.focus();
}

async function localHouse(id = 'local') {
  return idb.entries<Record<string, unknown>>('docs', `house/${id}/`).catch(() => []);
}
/** Toutes les maisons dessinées sans compte sur cet appareil. */
async function localHouses(): Promise<Summary[]> {
  const all = await idb.entries<Record<string, any>>('docs', 'house/').catch(() => []);
  const by = new Map<string, [string, Record<string, any>][]>();
  for (const e of all) {
    const id = e[0].split('/')[1];
    if (!isLocalId(id)) continue;
    if (!by.has(id)) by.set(id, []);
    by.get(id)!.push(e);
  }
  if (!by.size) return [];
  const [{ netOf }, { watch }] = await Promise.all([import('../app/netsum'), import('./echeances')]);
  return [...by].map(([id, rows]) => localSummary(id, rows, netOf, watch)!).filter(Boolean)
    .sort((a, b) => (a.id === 'local' ? -1 : b.id === 'local' ? 1 : a.name.localeCompare(b.name, 'fr')));
}

/** Nouvelle maison sans compte : un nom, puis on l'ouvre. */
function localCreateScreen(others: boolean) {
  show(`<div class="glogo">${logo}<span>Ma Réno</span></div><h1>Nouvelle maison</h1>
  <p class="lead">Donnez-lui un nom : son adresse, la ville, ou simplement « La maison ».${others ? ' Vos autres maisons restent intactes.' : ''}</p>
  <form class="gform">
   <label>Nom<input class="f" name="n" maxlength="80" placeholder="Ex. : Maison de Saint-Malo" autofocus></label>
   <fieldset class="gproj"><legend>Quel type de projet ? <small>(facultatif)</small></legend>${[['rafraichir', 'Rafraîchir'], ['renover', 'Rénover'], ['agrandir', 'Agrandir']].map(([k, n]) => `<label><input type="radio" name="pj" value="${k}"><span>${n}</span></label>`).join('')}</fieldset>
   <button class="b p w" type="submit">Créer la maison</button>
  </form>
  <p class="note">Elle est enregistrée dans ce navigateur, sur cet appareil.</p>
  <div class="gsep"><span>ou</span></div>
  <label class="b w gfile">Rouvrir une copie téléchargée (.json)<input type="file" accept=".json,application/json" hidden></label>
  <p class="gmsg" role="alert" hidden></p>
  <button class="glink" data-back>Retour à mes maisons</button>`, { closable: true });
  $('[data-close]').onclick = () => homeScreen(null);
  $('[data-back]').onclick = () => homeScreen(null);
  const form = $<HTMLFormElement>('form');
  const newId = () => (others ? 'local-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) : 'local');
  $<HTMLInputElement>('.gfile input').onchange = async (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j?.app !== 'ma-reno' || !j.data) throw 0;
      const id = newId();
      for (const [coll, rows] of Object.entries(j.data as Record<string, any[]>)) {
        if (!/^[a-z]+$/.test(coll) || !Array.isArray(rows)) continue;
        for (const r of rows) if (r && typeof r.id === 'string') await idb.put('docs', `house/${id}/${coll}/${r.id}`, r);
      }
      pref.local = true;
      openById({ id });
    } catch {
      say("Ce fichier n'est pas une copie de maison Ma Réno. Choisissez un fichier .json téléchargé depuis Ma Réno.");
    }
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const name = (form.elements.namedItem('n') as HTMLInputElement).value.trim() || 'Ma maison';
    const id = others ? 'local-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) : 'local';
    const proj = (form.querySelector('[name=pj]:checked') as HTMLInputElement | null)?.value || '';
    await idb.put('docs', `house/${id}/meta/house`, { id: 'house', name, ...(proj ? { proj } : {}) });
    pref.local = true;
    oublierLieu(id);
    openById({ id });
  };
}

async function createScreen(email: string, first: boolean, importIt = true, from = 'local') {
  const local = await localHouse(from);
  const rooms = local.filter(([k]) => k.startsWith(`house/${from}/rooms/`)).length;
  const meta = local.find(([k]) => k === `house/${from}/meta/house`)?.[1] as { name?: string } | undefined;
  show(`<p class="kick">${first ? 'Bienvenue' : esc(email)}</p><h1>${first ? 'Votre première maison' : 'Nouvelle maison'}</h1>
  <p class="lead">Donnez-lui un nom : son adresse, la ville, ou simplement « La maison ».</p>
  <form class="gform">
   <label>Nom<input class="f" name="n" maxlength="80" value="${esc(meta?.name && meta.name !== 'Ma maison' ? meta.name : '')}" placeholder="Ex. : Maison de Saint-Malo" required autofocus></label>
   ${local.length ? `<label class="gcheck"><input type="checkbox" name="imp" ${importIt ? 'checked' : ''}> Reprendre la maison dessinée sur cet appareil${rooms ? ` (${rooms} pièce${rooms > 1 ? 's' : ''})` : ''}</label>` : ''}
   <p class="gmsg" role="alert" hidden></p>
   <button class="b p w" type="submit">Créer la maison</button>
  </form>
  <button class="glink" data-back>Retour à mes maisons</button>`);
  const form = $<HTMLFormElement>('form');
  root!.querySelector<HTMLElement>('[data-out]')?.addEventListener('click', () => signOut());
  root!.querySelector<HTMLElement>('[data-back]')?.addEventListener('click', () => homeScreen(email));
  form.onsubmit = async (e) => {
    e.preventDefault();
    const name = (form.n as HTMLInputElement).value.trim() || 'Ma maison';
    const imp = (form.imp as HTMLInputElement | undefined)?.checked;
    const btn = form.querySelector<HTMLButtonElement>('[type=submit]');
    busy(btn, true);
    const { data, error } = await sb!.from('houses').insert({ name }).select('id,name').single();
    if (error || !data) {
      busy(btn, false);
      console.warn('maison', error?.message);
      return say('La maison n\'a pas pu être créée. Vérifiez votre connexion, puis réessayez.');
    }
    try {
      if (imp) {
        say('Envoi de votre maison…', true);
        await importLocal(data.id, local, name, from);
      } else {
        await sb!.from('docs').insert({ house_id: data.id, coll: 'meta', id: 'house', data: { name } });
      }
    } catch (err) {
      busy(btn, false);
      console.warn('envoi', err);
      return say("Une partie de la maison n'est pas partie en ligne. Elle reste entière sur cet appareil. Vérifiez votre connexion, puis réessayez.");
    }
    if (imp) await idb.clearPrefix('docs', `house/${from}/`).then(() => oublierLieu(from)).catch(() => {}); // reprise faite : plus proposée
    openById(data);
  };
}

/** Copie la maison locale (et ses fichiers) dans la maison en ligne. */
async function importLocal(house: string, local: [string, Record<string, unknown>][], name: string, from = 'local') {
  const rows = local.map(([k, data]) => {
    const [coll, id] = k.slice(`house/${from}/`.length).split('/');
    return { house_id: house, coll, id, data: coll === 'meta' ? { ...data, name } : data, deleted: false };
  });
  if (!rows.some((r) => r.coll === 'meta')) rows.push({ house_id: house, coll: 'meta', id: 'house', data: { name }, deleted: false });
  // Fichiers cités par une adresse (« /_blob/… », plan importé) ou par leur seul identifiant (photos, devis, factures) :
  // tout texte qui a la forme d'un identifiant est cherché parmi les fichiers de l'appareil.
  const blobs = new Set<string>();
  for (const r of rows) for (const m of JSON.stringify(r.data).matchAll(/\/_blob\/([\w-]+)|"([\w-]{6,80})"/g)) blobs.add(m[1] ?? m[2]);
  for (const id of blobs) {
    const b = await idb.get<Blob>('blobs', id);
    if (!b) continue;
    const { error } = await sb!.storage.from('assets').upload(`${house}/${id}`, b, { upsert: true, contentType: b.type || undefined });
    if (error) throw error;
  }
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await sb!.from('docs').upsert(rows.slice(i, i + 200), { onConflict: 'house_id,coll,id' });
    if (error) throw error;
  }
}

/** `surPlace` : rester à la même adresse, pour se connecter avec un autre compte. Rend l'erreur si le compte est toujours ouvert. */
export async function signOut(surPlace = false) {
  pref.house = null;
  oublier();
  localStorage.removeItem('mareno.last');
  localStorage.removeItem(OPENED);
  const { error } = await sb!.auth.signOut();
  if (error && surPlace) return error;
  if (surPlace) location.reload();
  else location.assign(homeUrl());
  return null;
}

// ------------------------------------------------------------------ accès anticipé : invitations (administrateurs)
async function apiInvite(method: 'GET' | 'POST', body?: unknown, query = '') {
  const token = (await sb!.auth.getSession()).data.session?.access_token;
  if (!token) return { status: 401, data: {} as any };
  try {
    const r = await fetch('/api/invite' + query, { method, headers: { authorization: 'Bearer ' + token, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, data: await r.json().catch(() => ({})) };
  } catch {
    return { status: 0, data: {} as any };
  }
}
/** Fonction serveur du partage. Statut 0 : pas de réseau. */
async function apiShare(body: unknown, token?: string) {
  try {
    const r = await fetch('/api/share', { method: 'POST', headers: { ...(token ? { authorization: 'Bearer ' + token } : {}), 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { status: r.status, data: await r.json().catch(() => ({})) as any };
  } catch {
    return { status: 0, data: {} as any };
  }
}
/** Bloc « Inviter quelqu'un » en bas de « Mes maisons », visible seulement des adresses de ADMIN_EMAILS. */
/** Page d'administration (?admin) : inviter et gérer les comptes. */
async function adminScreen(email: string) {
  history.replaceState(null, '', homeUrl() + '?admin');
  show(`<div class="hwrap hload">${loaderHtml("Chargement de l'administration…")}</div>`, { page: true });
  const { data } = await apiInvite('GET');
  if (!data?.admin) return homeScreen(email);
  show(`<header class="hbar"><div class="glogo">${logo}<span>Ma Réno</span></div>
   <div class="hme"><button class="b s hback" data-homeb aria-label="Mes maisons"><svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Mes maisons</span></button><span>${esc(email)}</span><button class="glink" data-out>Se déconnecter</button></div></header>
  <div class="hwrap"><h1>Administration</h1><p class="lead">Accès anticipé : invitez des personnes et gérez leurs comptes.</p><div data-adm></div></div>`, { page: true });
  root!.querySelector<HTMLElement>('[data-out]')?.addEventListener('click', () => signOut());
  root!.querySelector<HTMLElement>('[data-homeb]')!.onclick = () => homeScreen(email);
  adminInvite();
}
async function adminInvite() {
  const box = root?.querySelector<HTMLElement>('[data-adm]');
  if (!box) return;
  box.innerHTML = `<section class="hadm"><h2>Inviter quelqu'un</h2>
   <p class="note">Saisissez l'e-mail de la personne : elle reçoit un lien pour choisir son mot de passe et ouvrir son compte.</p>
   <form class="hinv" novalidate><input class="f" type="email" name="email" placeholder="adresse@exemple.fr" autocomplete="off" required><button class="b p" type="submit">Inviter</button></form>
   <p class="imsg" role="status" hidden></p>
   <div class="ulist" data-users><div class="uload">${loaderHtml('Chargement des comptes…')}</div></div></section>`;
  const form = box.querySelector<HTMLFormElement>('form')!, out = box.querySelector<HTMLElement>('.imsg')!;
  usersList(box.querySelector<HTMLElement>('[data-users]')!);
  const tell = (m: string, ok = false) => { out.textContent = m; out.classList.toggle('ok', ok); out.hidden = !m; };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const inp = form.email as HTMLInputElement, email = inp.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return tell('Cette adresse e-mail n\'est pas complète. Exemple : prenom@exemple.fr.');
    const btn = form.querySelector<HTMLButtonElement>('button')!;
    btn.disabled = true; btn.classList.add('wait'); tell('');
    const { status, data: r } = await apiInvite('POST', { email });
    btn.disabled = false; btn.classList.remove('wait');
    if (status === 200) { inp.value = ''; usersList(box.querySelector<HTMLElement>('[data-users]')!); return tell(`Invitation envoyée à ${email}.`, true); }
    tell(r?.code === 'exists' ? 'Un compte existe déjà avec cette adresse.' : r?.code === 'rate' ? "Trop d'e-mails envoyés : réessayez dans une heure." : r?.code === 'email' ? 'Cette adresse e-mail n\'est pas complète. Exemple : prenom@exemple.fr.' : status === 0 ? 'Pas de connexion internet. Réessayez une fois connecté.' : (console.warn('invitation', r?.message), "L'invitation n'est pas partie. Réessayez dans un instant."));
  };
}

type AdmUser = { id: string; email: string; name: string; admin: boolean; status: 'invited' | 'active' | 'suspended'; invited_at: string; last_sign_in_at: string | null; houses: number | null; shared: number | null };
let uQ = '', uF = '';
const STATUS = { invited: 'Invitation envoyée', active: 'Actif', suspended: 'Suspendu' };
const dateFr = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

/** Liste des comptes pour l'administrateur : renvoyer l'invitation, modifier, suspendre, supprimer. */
async function usersList(el: HTMLElement) {
  const { status, data } = await apiInvite('GET', undefined, '?users=1');
  if (status !== 200) { el.innerHTML = `<p class="imsg">Les comptes ne s'affichent pas. Vérifiez votre connexion, puis rechargez la page.</p>`; console.warn('comptes', data?.message); return; }
  const users: AdmUser[] = data.users ?? [];
  const row = (u: AdmUser) => `<div class="urow" data-uid="${u.id}">
    <span class="uav">${esc((u.name || u.email).charAt(0).toUpperCase())}</span>
    <div class="uinfo"><b>${esc(u.name || u.email)}</b>${u.name ? `<span class="umail">${esc(u.email)}</span>` : ''}
     <span class="umeta"><i class="ust ${u.status}">${u.admin ? 'Administrateur' : STATUS[u.status]}</i>
      invité le ${dateFr(u.invited_at)} · ${u.last_sign_in_at ? 'connecté ' + ago(u.last_sign_in_at) : 'jamais connecté'} · ${u.houses == null ? `<span title="${esc(data.houses_error ?? '')}">maisons inconnues</span>` : plural(u.houses, 'maison') + (u.shared ? `, ${u.shared} partagée${u.shared > 1 ? 's' : ''}` : '')}</span></div>
    <div class="uact">
     ${u.status === 'invited' ? '<button class="b s" data-u="resend">Renvoyer</button>' : u.status === 'suspended' && !u.admin ? '<button class="b s" data-u="restore">Réactiver</button>' : '<button class="b s" data-u="edit">Modifier</button>'}
     <details class="umore"><summary aria-label="Autres actions pour ${esc(u.email)}">⋯</summary><div class="umenu">
      ${u.status === 'invited' || u.status === 'suspended' ? '<button data-u="edit">Modifier</button>' : ''}
      ${u.admin || u.id === data.me ? '' : `${u.status === 'suspended' ? '' : '<button data-u="suspend">Suspendre</button>'}<button class="danger" data-u="delete">Supprimer…</button>`}
     </div></details>
    </div>
    <p class="imsg umsg" role="status" hidden></p></div>`;
  const cnt = (k: string) => users.filter((u) => u.status === k).length;
  el.innerHTML = `<div class="uhead"><h3>${plural(users.length, 'compte')}</h3>
   <input class="f usearch" type="search" placeholder="Rechercher un nom ou un e-mail" aria-label="Rechercher un compte" value="${esc(uQ)}">
   <div class="ufil" role="group" aria-label="Filtrer par statut">${[['', 'Tous', users.length], ['invited', 'Invitation envoyée', cnt('invited')], ['active', 'Actifs', cnt('active')], ['suspended', 'Suspendus', cnt('suspended')]].filter((x) => !x[0] || x[2]).map(([k, n, c]) => `<button class="ufb" data-ufil="${k}" aria-pressed="${uF === k}">${n} <small>${c}</small></button>`).join('')}</div></div>
   <div class="ulst">${users.map(row).join('')}</div><p class="note unone" hidden>Aucun compte ne correspond.</p>`;
  const apply = () => {
    const q = uQ.trim().toLowerCase();
    let n = 0;
    el.querySelectorAll<HTMLElement>('.urow').forEach((r) => {
      const u = users.find((x) => x.id === r.dataset.uid)!;
      const ok = (!uF || u.status === uF) && (!q || (u.email + ' ' + (u.name || '')).toLowerCase().includes(q));
      r.hidden = !ok; if (ok) n++;
    });
    el.querySelector<HTMLElement>('.unone')!.hidden = n > 0;
  };
  el.querySelector<HTMLInputElement>('.usearch')!.oninput = (e) => { uQ = (e.target as HTMLInputElement).value; apply(); };
  el.querySelectorAll<HTMLElement>('[data-ufil]').forEach((b) => (b.onclick = () => { uF = b.dataset.ufil!; el.querySelectorAll('[data-ufil]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); apply(); }));
  apply();
  const ERR: Record<string, string> = { exists: 'Cette adresse est déjà utilisée par un autre compte.', email: 'Cette adresse e-mail n\'est pas complète. Exemple : prenom@exemple.fr.', rate: "Trop d'e-mails envoyés : réessayez dans une heure.", self: "Ce compte est administrateur : il ne se modifie pas ici.", active: 'Ce compte est déjà actif.', notfound: "Ce compte n'existe plus." };
  const act = async (r: HTMLElement, body: object, okMsg: string) => {
    const msg = r.querySelector<HTMLElement>('.umsg')!;
    r.querySelectorAll('button').forEach((b) => (b.disabled = true));
    const { status: st, data: d } = await apiInvite('POST', body);
    if (st === 200) { await usersList(el); const m = el.querySelector<HTMLElement>(`[data-uid="${(body as any).id}"] .umsg`); if (m && okMsg) { m.textContent = okMsg; m.classList.add('ok'); m.hidden = false; } return; }
    r.querySelectorAll('button').forEach((b) => (b.disabled = false));
    msg.classList.remove('ok'); msg.hidden = false;
    msg.textContent = ERR[d?.code] ?? (st === 0 ? 'Pas de connexion internet. Réessayez une fois connecté.' : (console.warn('comptes', d?.message), 'Le compte n\'a pas changé. Réessayez dans un instant.'));
  };
  el.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-u]'), r = b?.closest<HTMLElement>('[data-uid]');
    if (!b || !r) return;
    const u = users.find((x) => x.id === r.dataset.uid)!, k = b.dataset.u;
    const act2 = r.querySelector<HTMLElement>('.uact')!;
    if (k === 'resend') return act(r, { action: 'resend', id: u.id }, `Invitation renvoyée à ${u.email}.`);
    if (k === 'suspend') return act(r, { action: 'suspend', id: u.id }, 'Compte suspendu : la personne ne peut plus se connecter.');
    if (k === 'restore') return act(r, { action: 'restore', id: u.id }, 'Compte réactivé.');
    if (k === 'delete') {
      act2.innerHTML = `<span class="uconf">Supprimer ce compte${u.houses == null ? ' et les maisons qu\'il a créées' : u.houses ? ` et ${u.houses > 1 ? `ses ${u.houses} maisons` : 'sa maison'}` : ''} ? C'est définitif.</span>
       <button class="b s danger" data-u="delete-ok">Supprimer</button><button class="glink" data-u="cancel">Annuler</button>`;
      return;
    }
    if (k === 'delete-ok') return act(r, { action: 'delete', id: u.id }, '');
    if (k === 'cancel') return usersList(el);
    if (k === 'edit') {
      r.querySelector('.uinfo')!.innerHTML = `<form class="uedit" novalidate>
        <label>Nom<input class="f" name="name" value="${esc(u.name)}" placeholder="Prénom Nom" maxlength="80"></label>
        <label>E-mail<input class="f" type="email" name="email" value="${esc(u.email)}" ${u.admin ? 'disabled' : ''}></label></form>`;
      act2.innerHTML = '<button class="b p s" data-u="save">Enregistrer</button><button class="glink" data-u="cancel">Annuler</button>';
      r.querySelector<HTMLInputElement>('[name=name]')!.focus();
      r.querySelector('form')!.onsubmit = (ev) => { ev.preventDefault(); r.querySelector<HTMLButtonElement>('[data-u=save]')!.click(); };
      return;
    }
    if (k === 'save') {
      const f = r.querySelector<HTMLFormElement>('form')!;
      const body: any = { action: 'update', id: u.id, name: (f.elements.namedItem('name') as HTMLInputElement).value };
      if (!u.admin) body.email = (f.elements.namedItem('email') as HTMLInputElement).value;
      return act(r, body, 'Modifications enregistrées.');
    }
  };
}

// ------------------------------------------------------------------ menu du compte (clic sur le nom de la maison)
export async function accountMenu() {
  if (!sb) return;
  if (mode?.kind === 'sample') {
    show(`<div class="glogo">${logo}<span>Ma Réno</span></div><h1>Maison d'exemple</h1>
    <p class="lead">Une maison complète pour découvrir Ma Réno : modifiez tout librement, rien n'est gardé. À chaque visite, l'exemple repart de zéro.</p>
    ${lienSortie('b p w')}`, { closable: true });
    $('[data-close]').onclick = hide;
    $('[data-sortie]').onclick = (e) => { if (sortie.maison) { e.preventDefault(); openById({ id: sortie.maison }); } }; // les clics de la fenêtre ne remontent pas
    return;
  }
  if (!mode || mode.kind === 'local') {
    show(`<div class="glogo">${logo}<span>Ma Réno</span></div><h1>Sur cet appareil</h1>
    <p class="lead">Votre maison n'est enregistrée que dans ce navigateur. Avec un compte, elle est sauvegardée en ligne, disponible sur votre téléphone et votre ordinateur, et vous pouvez la partager. Ma Réno est en accès anticipé : les comptes sont ouverts sur invitation.</p>
    <button class="b p w" data-acc>Se connecter</button>
    <p class="note">Ce que vous avez déjà fait sera proposé à la création de votre maison en ligne.</p>`, { closable: true });
    $('[data-close]').onclick = hide;
    $('[data-acc]').onclick = () => {
      pref.local = false;
      goHome();
    };
    return;
  }
  shareScreen(mode, hide, 'Pour renommer, supprimer ou quitter cette maison : page « Mes maisons ».');
}

/** Limites et exemples de chaque rôle ; ce qu'il permet est dans ROLES (session.ts). */
const RDET: Record<string, { no: string; ex: string }> = {
  coproprietaire: { no: 'Ne peut pas supprimer la maison.', ex: 'Votre conjoint, un associé' },
  maitre_oeuvre: { no: 'Ne modifie ni le plan ni les montants, ne note aucun paiement et n\'invite personne.', ex: 'Le maître d\'œuvre, l\'architecte' },
  artisan: { no: 'Ne modifie ni le plan ni le budget prévu.', ex: 'L\'électricien, le plombier, le peintre' },
  lecteur: { no: 'Ne modifie rien.', ex: 'Un proche, la banque, un futur acheteur' },
};
/** La base ne connaît pas encore un rôle : migration 0011 pas exécutée. */
const MIGRATION = 'Le rôle « Maître d\'œuvre » n\'est pas encore disponible. Choisissez un autre rôle en attendant.';
/** Partage d'une maison : lien d'invitation et membres. Ouvert depuis l'accueil ou depuis la maison. */
function shareScreen(m: { house: string; name: string; role: Role; email: string }, onClose: () => void, foot = '') {
  const canInvite = m.role === 'proprietaire' || m.role === 'coproprietaire';
  // Le panneau s'ouvre par-dessus la page en cours (l'accueil reste dessous, intact).
  const under = root;
  if (under) {
    root = null;
    const done = onClose;
    onClose = () => {
      hide();
      root = under;
      if (done !== hide) done();
    };
  }
  show(`<p class="kick">${canInvite ? 'Partager' : 'Membres'}</p><h1>${esc(m.name)}</h1>
  <p class="lead">Votre rôle : <b>${ROLES[m.role].n}</b>. ${ROLES[m.role].vous}</p>
  ${canInvite ? `<h2>Inviter quelqu'un</h2>
   <form class="gmail" novalidate><input class="f" type="email" name="email" placeholder="adresse@exemple.fr" autocomplete="off" aria-label="E-mail de la personne">
   <fieldset class="groles"><legend>Ce que cette personne pourra faire</legend>
    ${(['coproprietaire', 'maitre_oeuvre', 'artisan', 'lecteur'] as Role[]).filter((r) => r !== 'coproprietaire' || m.role === 'proprietaire')
      .map((r) => `<label class="grole"><input type="radio" name="g-role" value="${r}" ${r === 'artisan' ? 'checked' : ''}><span><b>${ROLES[r].n}</b><small>${ROLES[r].d}</small><small class="no">${RDET[r].no}</small><em>${RDET[r].ex}</em></span></label>`).join('')}
   </fieldset>
   <button class="b p w" type="submit" data-send>Envoyer l'invitation par e-mail</button></form>
   <p class="imsg" id="g-sent" role="status" hidden></p>
   <button class="glink" data-inv>Préférez envoyer vous-même un lien (SMS, messagerie) ?</button>
   <div id="g-link"></div>` : ''}
  <h2>Membres</h2><ul class="glist mem" id="g-mem"><li class="note">Chargement…</li></ul>
  <div id="g-news"></div>
  <p class="gmsg" role="alert" hidden></p>
  ${foot ? `<p class="note">${foot}</p>` : ''}`, { closable: true });
  $('[data-close]').onclick = onClose;
  onEsc = onClose;
  members(m.house, m.role);
  const box = $('#g-news');
  news(m.house, new Date(Date.now() - 7 * 864e5).toISOString(), 6).then((l) => {
    if (l.length) box.innerHTML = `<h2>Changements des autres membres, ces 7 derniers jours</h2><ul class="gnews">${l.map((x) => `<li>${esc(x)}.</li>`).join('')}</ul>`;
  }).catch(() => {});
  const mf = root!.querySelector<HTMLFormElement>('.gmail');
  if (mf) mf.onsubmit = async (e) => {
    e.preventDefault();
    const inp = mf.email as HTMLInputElement, email = inp.value.trim(), role = (root!.querySelector<HTMLInputElement>('[name=g-role]:checked')?.value || 'artisan') as Role;
    const out = $('#g-sent'), tell = (t: string, ok = false) => { out.textContent = t; out.classList.toggle('ok', ok); out.hidden = !t; };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return tell('Cette adresse e-mail n\'est pas complète. Exemple : prenom@exemple.fr.');
    const btn = $<HTMLButtonElement>('[data-send]');
    btn.disabled = true; btn.classList.add('wait'); tell('');
    const token = (await sb!.auth.getSession()).data.session?.access_token;
    const { status: st, data: r } = await apiShare({ house: m.house, email, role, ask: true }, token);
    btn.disabled = false; btn.classList.remove('wait');
    if (r.code === 'asked') {
      // Adresse sans compte : l'invitation est gardée et le compte demandé, sans second partage (audit passe 4, Q41)
      const sent = r.mail === 'sent';
      if (r.kept) { inp.value = ''; members(m.house, m.role); }
      return tell(r.kept
        ? `Invitation gardée : ${email} n'a pas encore de compte. ${sent ? "L'administrateur de Ma Réno est prévenu. Dès que le compte est ouvert, la maison s'y ajoute toute seule : vous n'avez rien à refaire."
          : "L'administrateur de Ma Réno n'a pas pu être prévenu : invitez cette personne à nouveau plus tard pour relancer la demande. Dès que le compte est ouvert, la maison s'y ajoute toute seule."}`
        : sent ? `Demande envoyée à l'administrateur : ${email} n'a pas encore de compte. Dès que ce compte existe, partagez à nouveau : la maison s'ajoutera à son compte.`
        : `${email} n'a pas encore de compte, et la demande n'est pas partie. Réessayez plus tard.`, sent);
    }
    if (st === 200) {
      inp.value = '';
      members(m.house, m.role);
      const base = r.invited
        ? `${email} n'avait pas de compte : la personne reçoit l'e-mail pour créer son mot de passe, et « ${m.name} » est déjà dans son compte.`
        : `${email} a maintenant accès à « ${m.name} » : la maison apparaît dans ses maisons.`;
      const mail = r.mail === 'sent' ? ' Un e-mail l\'invite à rejoindre la maison.'
        : (console.warn('e-mail', r.mail, r.mail_error), " L'e-mail n'est pas parti : prévenez cette personne vous-même.");
      const suite = role === 'artisan' ? ' Pour lui montrer ses montants, confiez-lui ses tâches : ouvrez une tâche du planning, puis « Confiée à ».' : '';
      return tell(base + mail + suite, r.mail === 'sent');
    }
    tell({ email: 'Cette adresse e-mail n\'est pas complète. Exemple : prenom@exemple.fr.', self: "C'est votre propre adresse.", member: `${email} fait déjà partie de cette maison${r.role ? ` (${ROLES[r.role as Role]?.n.toLowerCase()})` : ''}.`, role: 'Seul le propriétaire peut nommer un co-propriétaire.', migration: MIGRATION, rate: "Trop d'e-mails envoyés : réessayez dans une heure.", forbidden: 'Seuls le propriétaire et les co-propriétaires peuvent partager cette maison.' }[r.code as string]
      ?? (st === 0 ? 'Pas de connexion internet. Réessayez une fois connecté.' : (console.warn('partage', r.message), 'Le partage a échoué. Réessayez dans un instant.')));
  };
  root!.querySelector<HTMLElement>('[data-inv]')?.addEventListener('click', async () => {
    const role = (root!.querySelector<HTMLInputElement>('[name=g-role]:checked')?.value || 'artisan');
    const { data, error } = await sb!.from('invites').insert({ house_id: m.house, role }).select('code').single();
    if (error || !data) return say(error?.code === '23514' ? MIGRATION : "Le lien n'a pas pu être créé. Réessayez dans un instant.");
    const url = `${location.origin}${location.pathname}?invite=${data.code}`;
    $('#g-link').innerHTML = `<p class="note">Lien valable 14 jours. La personne aura le rôle « ${ROLES[role as Role].n} ». Envoyez-le à la personne : elle se connecte, et la maison s'ajoute à son compte. Sans compte, elle peut en demander un depuis ce lien.</p>
     <div class="ginv"><input class="f" readonly value="${esc(url)}" aria-label="Lien d'invitation"><button class="b s" data-copy>${'share' in navigator ? 'Partager' : 'Copier'}</button></div>`;
    $('[data-copy]').onclick = async () => {
      if (typeof navigator.share === 'function') {
        navigator.share({ title: 'Ma Réno', text: `Rejoignez « ${m.name} » sur Ma Réno`, url }).catch(() => {});
      } else {
        await navigator.clipboard.writeText(url).catch(() => $<HTMLInputElement>('#g-link input').select());
        say('Lien copié.', true);
      }
    };
  });
}

async function members(house: string, myRole: Role) {
  const { data, error } = await sb!.from('members').select('user_id,role,email').eq('house_id', house).order('joined_at');
  const ul = root?.querySelector('#g-mem');
  if (!ul) return;
  if (error) {
    ul.innerHTML = '<li class="note">La liste des membres ne s\'affiche pas. Rechargez la page.</li>';
    return;
  }
  // Invitations en attente d'un compte ; la table manque tant que la migration 0009 n'est pas exécutée.
  const { data: wait } = myRole === 'proprietaire' || myRole === 'coproprietaire'
    ? await sb!.from('pending_members').select('email,role').eq('house_id', house).gt('expires_at', new Date().toISOString()).order('created_at') : { data: null };
  const me = (await sb!.auth.getUser()).data.user?.id;
  const owner = myRole === 'proprietaire';
  ul.innerHTML = (data ?? []).map((u: any) => `<li><div><b>${esc(u.email || 'Membre')}${u.user_id === me ? ' (vous)' : ''}</b>
   ${owner && u.user_id !== me
     ? `<select class="f" data-mrole="${esc(u.user_id)}" aria-label="Rôle">${(Object.keys(ROLES) as Role[]).map((r) => `<option value="${r}" ${r === u.role ? 'selected' : ''}>${ROLES[r].n}</option>`).join('')}</select>`
     : `<span>${ROLES[u.role as Role]?.n ?? u.role}</span>`}</div>
   ${owner && u.user_id !== me ? `<button class="glink" data-mdel="${esc(u.user_id)}">Retirer</button>` : ''}</li>`).join('')
    + (wait ?? []).map((p: any) => `<li><div><b>${esc(p.email)}</b><span>${ROLES[p.role as Role]?.n} · en attente de son compte</span></div><button class="glink" data-pdel="${esc(p.email)}" aria-label="Annuler l'invitation de ${esc(p.email)}">Annuler</button></li>`).join('');
  ul.querySelectorAll<HTMLButtonElement>('[data-pdel]').forEach((b) => (b.onclick = async () => {
    b.disabled = true;
    const { error } = await sb!.from('pending_members').delete().eq('house_id', house).eq('email', b.dataset.pdel!);
    if (error) { b.disabled = false; return say("L'invitation est toujours en attente. Réessayez dans un instant."); }
    say(`Invitation de ${b.dataset.pdel} annulée.`, true);
    members(house, myRole);
  }));
  ul.querySelectorAll<HTMLSelectElement>('[data-mrole]').forEach((s) => (s.onfocus = () => { s.dataset.was = s.value }, s.onchange = async () => {
    // Retirer des droits se confirme (audit passe 2, N11)
    const rank: Record<string, number> = { proprietaire: 3, coproprietaire: 2, maitre_oeuvre: 1.5, artisan: 1, lecteur: 0 }, was = s.dataset.was || s.value;
    if (rank[s.value] < rank[was] && !confirm(fr(`Changer son rôle : « ${ROLES[was as Role]?.n} » devient « ${ROLES[s.value as Role]?.n} » ? Cette personne perdra des droits tout de suite.`))) { s.value = was; return; }
    s.dataset.was = s.value;
    const { error } = await sb!.from('members').update({ role: s.value }).eq('house_id', house).eq('user_id', s.dataset.mrole!);
    say(error ? (error.code === '23514' ? MIGRATION : "Le rôle n'a pas changé. Réessayez dans un instant.") : 'Rôle mis à jour.', !error);
    if (error) members(house, myRole); // la liste remontre le rôle gardé par la base
  }));
  // Retirer quelqu'un : confirmation dans la ligne, avec son adresse
  ul.querySelectorAll<HTMLElement>('[data-mdel]').forEach((b) => (b.onclick = () => {
    const li = b.closest('li')!, who = (data ?? []).find((u: any) => u.user_id === b.dataset.mdel)?.email || 'ce membre';
    const keep = li.innerHTML;
    li.classList.add('mc');
    li.innerHTML = `<div class="mconf"><b>Retirer ${esc(who)} de la maison ?</b><span>Cette personne n'y aura plus accès. Vous pourrez l'inviter à nouveau.</span></div>
     <div class="mconfb"><button class="b s danger" data-mok>Retirer</button><button class="glink" data-mno>Annuler</button></div>`;
    li.querySelector<HTMLElement>('[data-mno]')!.onclick = () => { li.classList.remove('mc'); li.innerHTML = keep; members(house, myRole); };
    const ok = li.querySelector<HTMLButtonElement>('[data-mok]')!;
    ok.focus();
    ok.onclick = async () => {
      ok.disabled = true;
      const { error } = await sb!.from('members').delete().eq('house_id', house).eq('user_id', b.dataset.mdel!);
      if (error) { ok.disabled = false; return say("Cette personne a toujours accès à la maison. Réessayez dans un instant."); }
      say(`${who} n'a plus accès à la maison.`, true);
      members(house, myRole);
    };
  }));
}

/** Renomme une maison en ligne (propriétaire ou co-propriétaire). */
export async function renameHouse(id: string, name: string) {
  if (!sb) return false;
  const { error } = await sb.rpc('rename_house', { h: id, new_name: name });
  return !error;
}
