/* Fenêtre basse (moins de 500 px de haut) : c'est ce que donne un zoom de 200 à 400 % sur un ordinateur (audit passe 4, Q25).
   Le plan et le panneau s'empilent dans une seule colonne qui défile (main), et les barres du plan se replient dans « Outils ».
   Les pages entières (Planning, Budget, Dossier) défilent comme d'habitude, dans #sheet. Styles : lot-5a.css, sous body.bas. */
import { choixVue } from './onglets';
import { $, S } from './state';

const App = S as any;
const basse = matchMedia('(max-height:499.98px)'), etroite = matchMedia('(max-width:619.98px)');
const noeud = (s: string) => $(s) as HTMLElement;
/** Fenêtre basse, hors mode téléphone (qui a déjà sa propre mise en page). */
export const bas = () => basse.matches && !document.body.classList.contains('phone');
/** Élément qui fait défiler le panneau : la colonne entière en fenêtre basse, sinon le panneau. */
export const defileur = () => (bas() && !noeud('#app').classList.contains('dos') ? noeud('main') : noeud('#sheet'));
/** Autre onglet : la colonne repart du haut. */
export const enHaut = () => { noeud('main').scrollTop = 0; };
/** Défilement qui amène le haut du panneau en haut de la colonne. */
export const hautPanneau = () => noeud('main').scrollTop + noeud('#sheet').getBoundingClientRect().top - noeud('main').getBoundingClientRect().top;
const auPlan = () => noeud('main').scrollTop < Math.floor(hautPanneau()) / 2;

/** Poignée du panneau : en fenêtre basse, elle mène au panneau puis ramène au plan. */
export function poignee(): void {
  if (!bas()) { noeud('#app').classList.toggle('tall'); return; }
  noeud('main').scrollTop = auPlan() ? hautPanneau() : 0;
}
function libelle(): void {
  const g = noeud('#grip'), t = !bas() ? '' : auPlan() ? 'Aller au panneau' : App.mode === '3d' ? 'Revenir à la 3D' : 'Revenir au plan';
  if (g.textContent !== t) g.textContent = t;
  g.classList.toggle('haut', bas() && !auPlan());
  g.setAttribute('aria-label', t || 'Agrandir ou réduire le panneau');
}

// ------------------------------------------------------------------ outils repliés
let ouvert = false;
/** Après chaque dessin des barres : ajoute le bouton qui les déplie, et l'aide de l'outil en clair. */
export function replier(t: HTMLElement, aide = ''): void {
  const plie = bas() && !App.walk && !!t.firstElementChild;
  if (!plie) ouvert = false;
  t.classList.toggle('replie', plie); t.classList.toggle('ouv', plie && ouvert);
  if (!plie) return;
  const outil = App.mode === 'plan' ? t.querySelector('.tz-dock [data-tool][aria-pressed=true]:not([data-tool=select])') : null;
  const nom = outil?.querySelector('.lbl,b')?.firstChild?.textContent || '';
  t.insertAdjacentHTML('afterbegin', `<div class="tz-bas grp"><button data-outils aria-expanded="${ouvert}">${ouvert ? 'Fermer les outils' : App.mode === 'plan' ? 'Outils' : 'Affichage'}<span class="car" aria-hidden="true">${ouvert ? '×' : '▾'}</span></button>${nom && !ouvert ? '<span class="tz-cur"></span>' : ''}${ouvert ? '' : choixVue('maison')}</div>`);
  const c = t.querySelector('.tz-cur'); if (c) c.textContent = nom;
  if (aide) t.insertAdjacentHTML('beforeend', `<p class="note tz-aide">${aide}</p>`);
}
const redessiner = () => import('./tools').then((m) => m.toolsUI());
const bouton = () => document.querySelector<HTMLElement>('#tools [data-outils]');
function basculer(o: boolean, focus = false): void {
  if (ouvert === o) return;
  ouvert = o; App.tmenu = null; App.dispOpen = false;
  void redessiner().then(() => { if (focus) bouton()?.focus({ preventScroll: true }); });
}
// un choix qui se poursuit sur le plan ou la 3D referme les outils ; les réglages les laissent ouverts
const SUITE = '[data-tool],[data-lvl],[data-v3],[data-calque],[data-walk],[data-okpick],[data-skind],[data-wkind],[data-radd],[data-mpick]';

// ------------------------------------------------------------------ onglets repliés (fenêtre basse et étroite)
const onglets = () => noeud('header nav');
const plies = () => bas() && etroite.matches;
function menuOnglets(o: boolean): void {
  onglets().classList.toggle('open', o && plies());
  for (const b of onglets().querySelectorAll('button')) {
    if (plies() && b.getAttribute('aria-current') === 'true') b.setAttribute('aria-expanded', String(o)); else b.removeAttribute('aria-expanded');
  }
}

let vue = '';
/** Le panneau vient d'être dessiné : une nouvelle fiche se lit depuis son début. */
function suivre(): void {
  const k = JSON.stringify([App.v?.k, App.v?.id, App.mode]), autre = k !== vue; vue = k;
  if (bas() && autre && noeud('main').scrollTop > hautPanneau()) noeud('main').scrollTop = hautPanneau();
  libelle(); menuOnglets(onglets().classList.contains('open'));
}
function changer(): void {
  document.body.classList.toggle('bas', bas());
  if (bas()) noeud('#app').classList.remove('tall'); else enHaut();
  menuOnglets(false); libelle();
  if (App.ready) void redessiner();
}

/** Branche la page. Appelé par retour-bureau.ts avant son propre observateur : la hauteur qu'il rend l'emporte.
    Rien ne se branche à l'import : les tests unitaires chargent ce module sans page. */
export function ecouter(): void {
  document.body.classList.toggle('bas', bas());
  basse.addEventListener('change', changer); etroite.addEventListener('change', () => menuOnglets(false));
  new MutationObserver(suivre).observe(noeud('#sc'), { childList: true });
  noeud('main').addEventListener('scroll', libelle, { passive: true });
  onglets().addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button'); if (!b || !plies()) return;
    if (onglets().classList.contains('open') || b.getAttribute('aria-current') !== 'true') { menuOnglets(false); return; }
    e.preventDefault(); e.stopPropagation(); menuOnglets(true);
  }, true);
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (!t.closest?.('header nav')) menuOnglets(false);
    if (t.closest?.('[data-outils]')) basculer(!ouvert, true);
    else if (ouvert && t.closest?.('#tools') && t.closest(SUITE)) basculer(false, App.mode === '3d');
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (onglets().classList.contains('open')) { menuOnglets(false); onglets().querySelector<HTMLElement>('[aria-current=true]')?.focus(); e.stopPropagation(); }
    else if (ouvert && !App.tmenu && !App.lvlEdit) { basculer(false, true); e.stopPropagation(); }
  }, true);
  // au clavier, sortir des outils ou des onglets dépliés les referme : le focus n'est jamais caché dessous
  document.addEventListener('focusin', (e) => {
    const t = e.target as HTMLElement;
    if (ouvert && !t.closest('#tools') && t.closest('#app')) basculer(false);
    if (!t.closest('header nav')) menuOnglets(false);
  });
}
