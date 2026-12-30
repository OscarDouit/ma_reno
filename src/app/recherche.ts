/* Chercher dans toute la maison (audit passe 5, NO15 et NT19 ; refonte de l'interface, étape 5) : une fenêtre ouverte par la
   loupe de l'en-tête, ou Ctrl+K ; au téléphone, une fiche qui monte du bas. Une seule liste, chaque ligne dit où elle mène.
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
import { chercher, cleDe, deArtisan, fiches, ranger, type Fiche, type Trouve } from './recherche-moteur';

const App = S as any;
/** Lignes montrées avant « Voir les autres », et derniers ouverts parmi elles quand rien n'est écrit. */
const LIGNES = () => (App.phone ? 6 : 7), RECENTS = 3;
const IC: Record<string, string> = {
  coche: 'M4 12.5 9.5 18 20 7', personne: 'M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4.5 20.5a7.5 7.5 0 0 1 15 0', calendrier: 'M4 6h16v14H4ZM4 10h16M8 3.5V7M16 3.5V7', pdf: 'M6 3h8l4 4v14H6ZM14 3v4h4M9 12h6M9 16h6',
  outils: 'M14.5 6a4 4 0 0 1 5-1l-2.7 2.7 1.5 1.5L21 6.5a4 4 0 0 1-5.5 5L8 19a2 2 0 0 1-3-3l7.5-7.5A4 4 0 0 1 14.5 6Z', image: 'M3 5h18v14H3ZM3 16l5-5 4 4 3-3 6 5M14.6 9a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0',
  euro: 'M17 6.5a6 6 0 1 0 0 11M4 10.5h9M4 13.5h9', metre: 'M3 8h18v8H3ZM7 8v3M11 8v4M15 8v3M19 8v3', note: 'M5 4h14v12l-4 4H5ZM8 9h8M8 13h5', piece: 'M4 4h16v16H4ZM4 13h9M13 4v16', cube: 'M12 3 4 7.5v9l8 4.5 8-4.5v-9ZM4 7.5l8 4.5 8-4.5M12 12v9',
  niveaux: 'm12 3 9 4.5-9 4.5-9-4.5ZM3 12l9 4.5 9-4.5M3 16.5 12 21l9-4.5', oeil: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM9.2 12a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0-5.6 0', eclair: 'M13 2.5 5 13.5h6l-1 8 8-11h-6Z',
  goutte: 'M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3Z', maison: 'M4 11 12 4l8 7M6 9.5V20h12V9.5M10 20v-6h4v6', porte: 'M5 21V3h11v18M2.5 21h19M12.5 12v1.5', fenetre: 'M4 4h16v16H4ZM12 4v16M4 12h16', epaisseur: 'M8 3v18M16 3v18M8 12h8M10 10l-2 2 2 2M14 10l2 2-2 2',
  crayon: 'M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19Z', partage: 'M3.4 12a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0M15.4 6a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0M15.4 18a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0M8.3 10.8l7.4-3.6M8.3 13.2l7.4 3.6',
  aide: 'M12 2.8a9.2 9.2 0 1 0 0 18.4a9.2 9.2 0 1 0 0-18.4M9.4 9.4a2.7 2.7 0 1 1 3.9 2.4c-.9.5-1.3 1-1.3 2M12 17v.01', marteau: 'M4 20 13 11M10 5l3-2 7 7-2 3ZM13 8l3 3', telephone: 'M7 2.5h10v19H7ZM11 18.5h2',
};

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
    App.fond = null; // une fiche s'ouvre sur l'écran où elle se range, pas sur celui que l'on quitte
    poser(p);
    const { renderAll } = await import('./panels'), dessiner = () => { renderAll(avant !== App.mode); auContenu(); };
    if (avant !== App.mode && App.mode === '3d') busy('Construction de la maison en 3D…', dessiner); else dessiner();
  } else { (await import('./retour-bureau')).ouvrir(p); if (!p.visite) auContenu(); }
  absent(p, h);
}
/** Même effet que le bouton de l'écran qui porte ces attributs. */
function bouton(...A: [string, string?][]): void {
  const b = document.createElement('button'); b.hidden = true; for (const [n, v] of A) b.setAttribute(n, v ?? '');
  $('#app').append(b); b.click(); b.remove();
}
const outil = async (t: string) => { await aller('#plan'); (await import('./tools')).prendreOutil(t); };
/** Amène ce passage du panneau sous les yeux. */
const montrer = (q: string) => { const e = document.querySelector(q); e?.scrollIntoView({ block: 'start' }); return !!e; };
const sombre = () => (theme() ? theme() === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches);
async function faire(k: string): Promise<void> {
  if (k === 'photo') { bouton(['data-pact', 'photo']); return; } // tout de suite : l'appareil photo ne s'ouvre que pendant l'appui
  if (App.phone && ['tache', 'devis', 'artisan'].includes(k)) { App.fond = null; bouton(['data-pgo', 'pform'], ['data-id', k]); return; }
  if (k === 'devis' || k === 'artisan') { await aller('#artisans'); bouton(['data-t4new', k]); return; }
  if (k === 'mesure') { bouton(['data-pgo', 'pmes']); return; }
  if (k === 'tache') { bouton(['data-new']); return; }
  if (k === 'partage') { $('#hmenu').click(); return; }
  if (k === 'maisons') { $('#homeb').click(); return; }
  if (k === 'porte') return outil('door');
  if (k === 'fenetre') return outil('win');
  if (k === 'tracer') return outil('draw');
  if (k === 'cote') return outil('cote');
  if (k === 'murs' || k === 'hauteurs') { await aller('#plan'); bouton(['data-nivset']); return; }
  if (k === 'importer') { await aller('#plan'); (await import('./calque')).openCalque(); return; }
  if (k === 'facades') { for (const h of ['#plan/fiche', '#plan']) { await aller(h); if (montrer('#sc .facb')) return; } return; }
  if (k === 'projet' || k === 'existant') { if (App.v.k !== 'home') await aller('#plan'); if (App.phone) { (await import('./phase')).setPhase(k); (await import('./panels')).renderAll(); } else bouton(['data-phase', k]); return; }
  if (k === 'toit') { App.view3 = 'all'; App.roof = true; App.explode = false; App.n3 = { e: false, p: false }; await aller('#maison'); return; }
  if (k === 'cotes' || k === 'couleurs') { (await import('./display')).setShow(k, true); await aller('#plan'); return; }
  if (k === 'copie') { downloadCopy(); return; }
  if (k === 'theme') { setTheme(sombre() ? 'light' : 'dark'); return; }
  if (k === 'renommer') { renameInline(); return; }
  if (k === 'raccourcis') { ouvrirRaccourcis(); return; }
  if (k === 'telephone') { (await import('./vers-telephone')).ouvrir(); return; }
  if (k === 'compte') { (await import('../account/gate')).accountMenu(); return; }
  if (k === 'depense') { await aller('#budget'); if (!document.querySelector('[data-depform]')) bouton(['data-depnew']); return; }
  if (k === 'piece') { await aller('#plan'); (await import('./kbroom')).openDim(); }
}

// ------------------------------------------------------------------ fenêtre
let d: HTMLDialogElement | null = null;
let F: Fiche[] = [], L: { f?: Fiche; plus?: string }[] = [], i = 0, tout = '', artisan = '';
const champ = () => d!.querySelector('input') as HTMLInputElement;

function dessiner(): void {
  const q = champ().value, vide = !q.trim(), sans = (f: Fiche): Trouve => ({ f, note: 0, s: '' });
  let R: Trouve[];
  if (artisan) R = ranger(deArtisan(artisan, F)).flatMap((x) => x.L);
  else if (vide) {
    const la = ici(), V = recents().filter((c) => c !== la && !c.startsWith('depense:')).map((c) => F.find((f) => f.c === c)).filter(Boolean).slice(0, RECENTS) as Fiche[];
    R = [...V, ...F.filter((f) => (f.g === 'action' || f.g === 'ecran') && f.c !== la && !V.includes(f))].map(sans);
  } else R = chercher(q, F, recents());
  const max = LIGNES(), V = tout || R.length <= max + 1 ? R : R.slice(0, max), r = R.length - V.length;
  L = V.map(({ f }) => ({ f })); if (r) L.push({ plus: 'tout' });
  const option = (j: number, h: string, cls = '') => `<div role="option" class="ropt${cls}" id="rech-${j}" data-ri="${j}" aria-selected="false">${h}</div>`;
  const l = d!.querySelector('#rech-l') as HTMLElement;
  l.innerHTML = V.map(({ f, x }, j) => { const s = x || (f.g === 'depense' ? f.s : ''); return option(j, `${App.phone ? '' : `<svg width="26" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[f.i] || IC.piece}"/></svg>`}<span><b>${esc(f.n)}</b>${s ? `<small>${esc(s)}</small>` : ''}</span><em>${esc(f.p)}</em>`); }).join('') + (r ? option(V.length, `Voir les ${r} autres`, ' rplus') : '');
  l.hidden = !R.length; l.scrollTop = 0;
  (d!.querySelector('.rnul') as HTMLElement).hidden = !!R.length;
  (d!.querySelector('[role=status]') as HTMLElement).textContent = vide && !artisan ? '' : R.length ? pl(R.length, 'résultat') : 'Aucun résultat';
  choisir(0);
}
function choisir(j: number, voir = false): void {
  i = Math.max(0, Math.min(L.length - 1, j));
  d!.querySelectorAll('[role=option]').forEach((o, k) => o.setAttribute('aria-selected', String(k === i)));
  const o = document.getElementById('rech-' + i);
  if (o) champ().setAttribute('aria-activedescendant', o.id); else champ().removeAttribute('aria-activedescendant');
  if (voir) o?.scrollIntoView({ block: 'nearest' });
}
function valider(j: number): void {
  const x = L[j]; if (!x) return;
  if (x.plus) { tout = x.plus; const y = (d!.querySelector('#rech-l') as HTMLElement).scrollTop; dessiner(); (d!.querySelector('#rech-l') as HTMLElement).scrollTop = y; choisir(j, true); champ().focus(); return; }
  const f = x.f!;
  if (f.a) { artisan = f.a; tout = ''; champ().value = f.a; dessiner(); champ().focus(); return; }
  fermer();
  if (f.fais) faire(f.fais).catch(() => toast('Cette action n\'a pas abouti. Vérifiez votre connexion, puis réessayez.', false)); else if (f.h !== adresse(0)) void aller(f.h!);
}
/** Ferme et retire la fenêtre tout de suite : l'événement « close » peut tarder sur un appareil chargé, et la recherche ne se rouvrait pas. */
const fermer = () => { const x = d; if (!x) return; d = null; x.close(); x.remove(); };
/** Au téléphone, la fiche se pose sur le clavier. Sa hauteur ne dépend pas des résultats : le champ ne bouge pas sous le doigt. */
function hauteur(): void {
  const v = visualViewport; if (!d || !v || !App.phone) return;
  const clavier = innerHeight - v.height > 120;
  d.style.height = Math.round(clavier || v.height < 500 ? v.height - 8 : v.height * .78) + 'px'; d.style.bottom = Math.max(0, innerHeight - v.height - v.offsetTop) + 'px';
}

/** Ouvre la recherche, ou la ferme si elle est déjà là. Rien si une autre fenêtre attend une réponse. */
export function ouvrir(): void {
  if (d) { const la = d.open; fermer(); if (la) return; }
  if (!App.ready || V.drag || document.querySelector('dialog[open]') || ($('#app') as HTMLElement).inert) return;
  document.getElementById('hmpop')?.remove(); $('#hmenu').setAttribute('aria-expanded', 'false');
  retenir();
  tout = ''; artisan = '';
  const x = d = document.createElement('dialog');
  x.className = 'rech'; x.setAttribute('aria-label', 'Chercher dans la maison');
  const saisie = (n: string, p: string) => `<input type="text" role="combobox" aria-expanded="true" aria-controls="rech-l" aria-autocomplete="list" aria-label="${n}" placeholder="${p}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" autofocus>`;
  x.innerHTML = `${App.phone ? `<div class="rhaut"><h2>Chercher</h2><button type="button" data-refin aria-label="Fermer"><svg width="15" height="15" viewBox="0 0 14 14" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12"/></svg></button></div>${saisie('Chercher', 'Une pièce, un artisan, une tâche…')}`
    : `<label>Une pièce, une action, un réglage${saisie('Une pièce, une action, un réglage', 'Façade, fenêtre, paiement…')}</label>`}
   <p class="vh" role="status"></p><p class="rnul" hidden>Rien à ce nom. Essayez un mot plus court.</p>
   <div id="rech-l" role="listbox" aria-label="Résultats"></div>`;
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
  F = fiches({ mode: mode?.kind, partage: ['proprietaire', 'coproprietaire'].includes((mode as any)?.role), renommer: canRename(), theme: sombre() ? 'dark' : 'light', maisons: !$('#homeb').hidden });
  hauteur(); dessiner(); champ().focus();
}
visualViewport?.addEventListener('resize', hauteur);
addEventListener('popstate', () => { if (!App.phone) fermer(); }); // au téléphone : retour.ts
