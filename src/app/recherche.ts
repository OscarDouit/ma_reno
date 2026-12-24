/* Chercher dans toute la maison (audit passe 5, NO15 et NT19) : une fenêtre ouverte par la loupe de l'en-tête, ou Ctrl+K.
   Chaque résultat est une adresse (adresse.ts) ; le classement est dans recherche-moteur.ts.
   Chargé à part, quand l'application est au repos (hmenu.ts) : ne pas l'importer ailleurs, le démarrage grossirait. */
import { $, S, esc } from './state';
import { V } from './vars';
import { mode } from '../account/session';
import { adresse, lire, morceaux, poser } from './adresse';
import { absent } from './arrivee';
import { etapeLue } from './retour-dossier';
import { busy } from './loader';
import { downloadCopy, toast } from './save';
import { canRename, renameInline, setTheme, theme } from './hmenu';
import { ouvrirRaccourcis } from './raccourcis';
import { defileur } from './zoom';
import { pl } from './typo';
import { GROUPES, chercher, cleDe, deArtisan, fiches, ranger, trouves, type Fiche, type Trouve } from './recherche-moteur';

const App = S as any;
/** Résultats montrés par sorte avant « Voir les autres ». */
const PAR_SORTE = 5, RECENTS = 5;

// ------------------------------------------------------------------ derniers ouverts : des identifiants, gardés sur l'appareil
const place = () => (!mode || mode.kind === 'sample' ? '' : 'mareno.recents.' + (mode.kind === 'house' ? mode.house : (mode as any).id || 'local'));
let vus: string[] | null = null;
function recents(): string[] {
  if (vus) return vus;
  try { const L = JSON.parse(localStorage.getItem(place()) || '[]'); vus = Array.isArray(L) ? L : []; } catch { vus = []; }
  return vus!;
}
const ici = () => cleDe(App.v, adresse(0));
function retenir(): void {
  if (!App.ready || !mode || !App.v) return;
  const c = ici(), L = recents(); if (L[0] === c) return;
  vus = [c, ...L.filter((x) => x !== c)].slice(0, 12);
  if (place()) try { localStorage.setItem(place(), JSON.stringify(vus)); } catch { /* stockage plein : gardés en mémoire */ }
}
new MutationObserver(retenir).observe($('#sc') as HTMLElement, { childList: true });
retenir();

// ------------------------------------------------------------------ aller
/** Le clavier et le lecteur d'écran repartent du nouvel écran. */
function auContenu(): void {
  const p = $('#sheet') as HTMLElement;
  p.tabIndex = -1; p.focus({ preventScroll: true }); p.addEventListener('blur', () => p.removeAttribute('tabindex'), { once: true });
  defileur().scrollTop = 0;
}
async function aller(h: string): Promise<void> {
  const p = lire(morceaux(h)!), avant = App.mode;
  if (['room', 'proom'].includes(p.v.k)) (await import('./plan')).Z.free = false; // la pièce choisie doit se voir
  if (App.phone) {
    if (App.walk) (await import('./trois')).WK.exitWalk(false);
    poser(p);
    const { renderAll } = await import('./panels'), dessiner = () => { renderAll(avant !== App.mode); auContenu(); };
    if (avant !== App.mode && App.mode === '3d') busy('Construction de la maison en 3D…', dessiner); else dessiner();
  } else { (await import('./retour-bureau')).ouvrir(p); if (!p.visite) auContenu(); }
  absent(p, h);
}
/** Même effet que le bouton de l'écran qui porte cet attribut. */
function bouton(nom: string, valeur = ''): void {
  const b = document.createElement('button'); b.hidden = true; b.setAttribute(nom, valeur);
  $('#app').append(b); b.click(); b.remove();
}
const sombre = () => (theme() ? theme() === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches);
async function faire(k: string): Promise<void> {
  if (k === 'photo') { bouton('data-pact', 'photo'); return; } // tout de suite : l'appareil photo ne s'ouvre que pendant l'appui
  if (k === 'tache') { bouton('data-new'); return; }
  if (k === 'copie') { downloadCopy(); return; }
  if (k === 'theme') { setTheme(sombre() ? 'light' : 'dark'); return; }
  if (k === 'renommer') { renameInline(); return; }
  if (k === 'raccourcis') { ouvrirRaccourcis(); return; }
  if (k === 'telephone') { (await import('./vers-telephone')).ouvrir(); return; }
  if (k === 'compte') { (await import('../account/gate')).accountMenu(); return; }
  if (k === 'depense') { await aller('#budget'); if (!document.querySelector('[data-depform]')) bouton('data-depnew'); return; }
  if (k === 'piece') { await aller('#plan'); (await import('./kbroom')).openDim(); }
}

// ------------------------------------------------------------------ fenêtre
let d: HTMLDialogElement | null = null;
let F: Fiche[] = [], L: { f?: Fiche; plus?: string }[] = [], i = 0, tout = '', artisan = '';
const champ = () => d!.querySelector('input') as HTMLInputElement;

function marquer(t: string, q: string): string {
  let o = '', p = 0;
  for (const [a, b] of q ? trouves(t, q) : []) { o += esc(t.slice(p, a)) + `<mark>${esc(t.slice(a, b))}</mark>`; p = b; }
  return o + esc(t.slice(p));
}
function dessiner(): void {
  const q = champ().value, vide = !q.trim(), blocs: { t: string; k: string; L: Trouve[] }[] = [];
  const sans = (f: Fiche): Trouve => ({ f, note: 0, s: f.s || '' });
  let n = 0;
  if (artisan) {
    const R = deArtisan(artisan, F); n = R.length;
    for (const x of ranger(R)) blocs.push({ t: `${GROUPES[x.g]} · ${artisan}`, k: x.g, L: x.L });
  } else if (vide) {
    const la = ici(), R = recents().filter((c) => c !== la).map((c) => F.find((f) => f.c === c)).filter(Boolean).slice(0, RECENTS) as Fiche[];
    if (R.length) blocs.push({ t: 'Derniers ouverts', k: 'recents', L: R.map(sans) });
    for (const g of ['action', 'ecran'] as const) blocs.push({ t: GROUPES[g], k: 'tout-' + g, L: F.filter((f) => f.g === g && !R.includes(f)).map(sans) });
  } else { const R = chercher(q, F, recents()); n = R.length; for (const x of ranger(R)) blocs.push({ t: GROUPES[x.g], k: x.g, L: x.L }); }
  L = [];
  const option = (o: { f?: Fiche; plus?: string }, h: string, cls = '') => { const j = L.push(o) - 1; return `<div role="option" class="ropt${cls}" id="rech-${j}" data-ri="${j}" aria-selected="false">${h}</div>`; };
  const h = blocs.filter((b) => b.L.length).map((b, j) => {
    const V = vide || tout === b.k || b.L.length === PAR_SORTE + 1 ? b.L : b.L.slice(0, PAR_SORTE), r = b.L.length - V.length;
    return `<div role="group" aria-labelledby="rech-g${j}"><h3 role="presentation" id="rech-g${j}">${esc(b.t)}</h3>${V.map(({ f, s }) => option({ f }, `<b>${marquer(f.n, artisan ? '' : q)}</b>${s ? `<small>${marquer(s, artisan ? '' : q)}</small>` : ''}`)).join('')}${r ? option({ plus: b.k }, `Voir les ${r} autres`, ' rplus') : ''}</div>`;
  }).join('');
  const l = d!.querySelector('#rech-l') as HTMLElement;
  l.innerHTML = h; l.hidden = !h; l.scrollTop = 0;
  const rien = d!.querySelector('.rnul') as HTMLElement; rien.hidden = !!h;
  if (!h) rien.textContent = `Rien ne correspond à « ${q.trim()} ». Essayez un seul mot : le nom d'une pièce, d'une tâche ou d'un artisan.`;
  (d!.querySelector('[role=status]') as HTMLElement).textContent = vide && !artisan ? '' : n ? pl(n, 'résultat') : 'Aucun résultat';
  choisir(0);
}
function choisir(j: number, voir = false): void {
  i = Math.max(0, Math.min(L.length - 1, j));
  d!.querySelectorAll('[role=option]').forEach((o, k) => o.setAttribute('aria-selected', String(k === i)));
  const o = document.getElementById('rech-' + i);
  if (o) champ().setAttribute('aria-activedescendant', o.id); else champ().removeAttribute('aria-activedescendant');
  if (voir) (i ? o : o?.parentElement)?.scrollIntoView({ block: 'nearest' });
}
function valider(j: number): void {
  const x = L[j]; if (!x) return;
  if (x.plus) { tout = x.plus; const y = (d!.querySelector('#rech-l') as HTMLElement).scrollTop; dessiner(); (d!.querySelector('#rech-l') as HTMLElement).scrollTop = y; choisir(j, true); champ().focus(); return; }
  const f = x.f!;
  if (f.a) { artisan = f.a; tout = ''; champ().value = f.a; dessiner(); champ().focus(); return; }
  fermer();
  if (f.fais) faire(f.fais).catch(() => toast('Cette action n\'a pas abouti. Vérifiez votre connexion, puis réessayez.', false)); else if (f.h !== adresse(0)) void aller(f.h!);
}
const fermer = () => d?.close();
/** Au téléphone, la fenêtre s'arrête au-dessus du clavier. */
function hauteur(): void { const v = visualViewport; if (d && v && App.phone) { d.style.height = v.height + 'px'; d.style.top = v.offsetTop + 'px'; } }

/** Ouvre la recherche, ou la ferme si elle est déjà là. Rien si une autre fenêtre attend une réponse. */
export function ouvrir(): void {
  if (d) { fermer(); return; }
  if (!App.ready || V.drag || document.querySelector('dialog[open]') || ($('#app') as HTMLElement).inert) return;
  document.getElementById('hmpop')?.remove(); $('#hmenu').setAttribute('aria-expanded', 'false');
  retenir();
  tout = ''; artisan = '';
  const x = d = document.createElement('dialog');
  x.className = 'rech'; x.setAttribute('aria-label', 'Chercher dans la maison');
  x.innerHTML = `<div class="rhaut"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M13 13l4.5 4.5M14.5 8.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
   <input type="text" role="combobox" aria-expanded="true" aria-controls="rech-l" aria-autocomplete="list" aria-label="Chercher dans la maison" placeholder="${App.phone ? 'Pièce, tâche, dépense…' : 'Une pièce, une tâche, un artisan, un montant…'}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" autofocus>
   <button type="button" class="b s" data-refin>Fermer</button></div>
   <p class="vh" role="status"></p><p class="rnul" hidden></p>
   <div id="rech-l" role="listbox" aria-label="Résultats"></div>
   ${App.phone ? '' : '<p class="raide" aria-hidden="true"><kbd>↑</kbd> <kbd>↓</kbd> pour choisir · <kbd>Entrée</kbd> pour ouvrir · <kbd>Échap</kbd> pour fermer</p>'}`;
  // ce qui se passe ici ne va pas jusqu'au plan ni aux raccourcis de l'application
  x.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); fermer(); return; }
    if (e.isComposing || !(e.target as Element).matches('input')) return;
    const j = e.key === 'ArrowDown' ? (i + 1) % L.length : e.key === 'ArrowUp' ? (i - 1 + L.length) % L.length : e.key === 'PageDown' ? i + 8 : e.key === 'PageUp' ? i - 8 : null;
    if (j !== null) { e.preventDefault(); if (L.length) choisir(j, true); } else if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) document.getElementById('rech-' + i)?.click(); }
  });
  x.addEventListener('input', () => { tout = ''; artisan = ''; dessiner(); });
  x.addEventListener('pointermove', (e) => { const o = (e.target as Element).closest<HTMLElement>('[data-ri]'); if (o && +o.dataset.ri! !== i) choisir(+o.dataset.ri!); });
  x.addEventListener('click', (e) => {
    e.stopPropagation(); const t = e.target as Element, o = t.closest<HTMLElement>('[data-ri]');
    if (o) valider(+o.dataset.ri!); else if (t === x || t.closest('[data-refin]')) fermer();
  });
  x.addEventListener('close', () => { x.remove(); if (d === x) d = null; });
  document.body.append(x);
  x.showModal(); // rend le reste inerte, et le focus à la fermeture ; un champ en cours de saisie s'enregistre ici
  F = fiches({ mode: mode?.kind, partage: ['proprietaire', 'coproprietaire'].includes((mode as any)?.role), renommer: canRename(), theme: sombre() ? 'dark' : 'light' });
  hauteur(); dessiner(); champ().focus();
}
visualViewport?.addEventListener('resize', hauteur);
addEventListener('popstate', () => { if (!App.phone) fermer(); }); // au téléphone : retour.ts
