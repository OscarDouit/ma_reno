// @ts-nocheck
/* En-tête d'une maison (audit, constat 24) :
   - « Partager ou imprimer » : tout ce qui sort de l'application (invitation, PDF, tableur, agenda, copie) ;
   - « ? » : la page « Comment ça marche », avec les mots du bâtiment, les raccourcis et le thème. */
import { $, C, S, esc, meta } from './state';
import { commit, put, toast, downloadCopy } from './save';
import { mode } from '../account/session';

const THEME = 'mareno.theme';
export function applyTheme(t = localStorage.getItem(THEME) || '') { if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
applyTheme();
export const theme = () => localStorage.getItem(THEME) || '';
export function setTheme(v) { v ? localStorage.setItem(THEME, v) : localStorage.removeItem(THEME); applyTheme(v); }

export const canRename = () => !S.ro && mode?.kind !== 'sample' && (mode?.kind !== 'house' || ['proprietaire', 'coproprietaire'].includes(mode.role));

/** Change le nom de la maison, en ligne aussi. Faux si rien n'a changé. */
export async function renommer(nom) {
  const n = nom.trim(); if (!n || n === (meta().name || 'Ma maison')) return false;
  if (mode?.kind === 'house') {
    if (!canRename()) return false;
    const g = await import('../account/gate'); const ok = await g.renameHouse(mode.house, n);
    if (!ok) { toast("Le nom n'a pas changé. Vérifiez votre connexion, puis réessayez.", false); return false; }
    mode.name = n;
  }
  commit(`Maison renommée « ${n} »`, () => put('meta', { ...meta(), id: 'house', name: n }));
  $('#bname').textContent = n;
  return true;
}
/** Renommer la maison dans l'en-tête. */
export function renameInline() {
  const b = $('#bname'); if (!b || document.getElementById('bren')) return;
  const old = meta().name || 'Ma maison';
  const f = document.createElement('form'); f.id = 'bren'; f.className = 'bren';
  f.innerHTML = `<input class="f" maxlength="80" value="${esc(old)}" aria-label="Nom de la maison"><button class="b s p" type="submit">OK</button>`;
  const brand = $('#brand'); brand.hidden = true; brand.after(f);
  const i = f.querySelector('input'); i.focus(); i.select();
  const close = () => { f.remove(); brand.hidden = false; };
  i.onkeydown = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
  f.onsubmit = (e) => { e.preventDefault(); const n = i.value; close(); void renommer(n); };
  i.onblur = () => setTimeout(() => { if (document.getElementById('bren') && !f.contains(document.activeElement)) f.requestSubmit(); }, 150);
}

function menu() {
  document.getElementById('hmpop')?.remove();
  const ex = mode?.kind === 'sample', ligne = mode?.kind === 'house', part = ligne && ['proprietaire', 'coproprietaire'].includes(mode.role), argent = !S.art && !!Object.keys(C.tasks).length, dates = Object.values(C.tasks).some((t) => t.d), plan = !!(Object.keys(C.rooms).length || Object.keys(C.walls).length);
  const it = (a, n, s = '') => `<button role="menuitem" ${a}><b>${n}</b>${s ? `<small>${s}</small>` : ''}</button>`;
  const grp = (n, L) => (L = L.filter(Boolean)).length ? `<div class="hmg" role="group" aria-label="${n}"><p aria-hidden="true">${n}</p>${L.join('')}</div>` : '';
  const p = document.createElement('div'); p.id = 'hmpop'; p.className = 'hmpop'; p.setAttribute('role', 'menu'); p.setAttribute('aria-label', 'Partager ou imprimer');
  p.innerHTML = [
    S.phone ? '<button role="menuitem" class="hmx" aria-label="Fermer"><svg width="15" height="15" viewBox="0 0 14 14" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12"/></svg></button>' : '',
    document.body.dataset.complet ? it('data-ptel', 'Revenir au mode téléphone', 'Les onglets Maison, Travaux et Budget') : '',
    grp('Partager', [
      part ? it('data-hm="acc"', 'Inviter un artisan ou un proche', 'Il voit ses tâches. Demande un compte') : it('data-hm="acc"', ligne ? 'Compte et partage' : ex ? 'À propos de l\'exemple' : 'Compte et sauvegarde', ligne || ex ? '' : 'Un compte est nécessaire pour partager'),
      ligne && !S.phone && !document.body.dataset.complet ? it('data-hm="tel"', 'Ouvrir sur mon téléphone', 'Un code à viser : le même écran s\'y ouvre') : '',
    ]),
    grp('Imprimer en PDF', [
      it('data-hm="pdf"', 'Les plans', 'Cotés, à l\'échelle'),
      dates ? it('data-planpdf', 'Le calendrier') : '',
      plan ? it('data-hm="menuis"', 'Les portes et fenêtres à poser', 'Celles des façades, avec leurs mesures') : '',
    ]),
    grp('Envoyer ailleurs', [
      argent ? it('data-csv', 'Le budget dans un tableur') : '',
      dates ? it('data-agenda="planning"', 'Les dates dans mon agenda') : '',
      ex ? '' : it('data-hm="copy"', 'Une copie complète de la maison', 'Fichier à garder ou à rouvrir ailleurs'),
    ]),
  ].join('');
  document.body.append(p);
  const r = $('#hmenu').getBoundingClientRect();
  p.style.top = r.bottom + 6 + 'px'; p.style.left = Math.max(8, Math.min(innerWidth - p.offsetWidth - 8, r.right - p.offsetWidth)) + 'px';
  $('#hmenu').setAttribute('aria-expanded', 'true');
  p.querySelector('button:not(.hmx)')?.focus();
  const x = p.querySelector('.hmx'); if (x) x.onclick = () => { closeMenu(); $('#hmenu').focus(); };
  // Clavier d'un vrai menu (audit passe 2, N19) : flèches, Début / Fin, lettre initiale ; Tab referme
  p.onkeydown = (e) => {
    const B = [...p.querySelectorAll('button')], i = B.indexOf(document.activeElement);
    let j = -1;
    if (e.key === 'ArrowDown') j = (i + 1) % B.length; else if (e.key === 'ArrowUp') j = (i - 1 + B.length) % B.length;
    else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = B.length - 1;
    else if (e.key === 'Tab') { closeMenu(); return; }
    else if (e.key.length === 1 && /\S/.test(e.key)) { const k = e.key.toLowerCase(), o = [...B.slice(i + 1), ...B.slice(0, i + 1)].find((b) => b.textContent.trim().toLowerCase().startsWith(k)); if (o) j = B.indexOf(o); }
    if (j >= 0) { e.preventDefault(); B[j].focus(); }
  };
}
const closeMenu = () => { document.getElementById('hmpop')?.remove(); $('#hmenu')?.setAttribute('aria-expanded', 'false'); };

/** Recherche dans la maison (recherche.ts) : chargée à part, dès que l'application est au repos (audit passe 5, NO15 et NT19). */
let rech;
const charger = () => import('./recherche').then((m) => (rech = m));
const chercher = () => { rech ? rech.ouvrir() : charger().then((m) => m.ouvrir(), () => toast("La recherche ne s'ouvre pas. Vérifiez votre connexion, puis réessayez.", false)); };

/** Page « Comment ça marche » (bienvenue.ts), chargée au premier besoin. */
const aide = (revue) => import('./bienvenue').then((m) => m.ouvrir(revue), () => { if (revue) toast("Cette page ne s'ouvre pas. Vérifiez votre connexion, puis réessayez.", false); });
let vue = false;
try { vue = !!(localStorage.getItem('mareno.bienvenue') || sessionStorage.getItem('mareno.bienvenue')); } catch (_) { vue = true; }
/** À l'arrivée dans une maison, tant que « Ne plus afficher » n'est pas coché. Pas pour un artisan ni un lecteur. */
export const accueillir = () => { if (!vue && !S.ro) { vue = true; void aide(false); } };

export function initHeader() {
  setTimeout(() => charger().catch(() => {}), 1500);
  $('#hcher').onclick = chercher;
  document.addEventListener('keydown', (e) => { if (S.ready && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); chercher(); } });
  $('#haide').onclick = () => aide(true);
  const h = $('#hmenu'); if (h) h.onclick = (e) => { e.stopPropagation(); document.getElementById('hmpop') ? closeMenu() : menu(); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.getElementById('hmpop')) { e.preventDefault(); e.stopPropagation(); closeMenu(); $('#hmenu').focus(); } }, true);
  document.addEventListener('click', async (e) => {
    const pop = document.getElementById('hmpop'); if (!pop) return;
    const b = e.target.closest('#hmpop button');
    if (!b) { if (!pop.contains(e.target)) closeMenu(); return; }
    closeMenu();
    const k = b.dataset.hm, nav = await import('./nav');
    if (k === 'tel') import('./vers-telephone').then((m) => m.ouvrir(), () => toast('Le code ne s\'affiche pas. Vérifiez votre connexion, puis réessayez.', false));
    else if (k === 'acc') (await import('../account/gate')).accountMenu();
    else if (k === 'copy') downloadCopy();
    else if (k === 'pdf') nav.ouvrirPdf();
    else if (k === 'menuis') (await import('./dossier-vue')).pdfMenuiseries().catch((x) => { console.warn(x); toast('Le PDF n\'a pas pu se préparer. Vérifiez votre connexion, puis réessayez.', false); });
  });
}
