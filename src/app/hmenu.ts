// @ts-nocheck
/* En-tête d'une maison (audit, constat 24) :
   - toucher le nom de la maison : le renommer sur place ;
   - menu « ⋯ » : compte et partage, plans en PDF, copie, raccourcis, glossaire, thème, version complète. */
import { $, C, S, esc, meta } from './state';
import { commit, put, toast, downloadCopy } from './save';
import { mode } from '../account/session';
import { ouvrirRaccourcis } from './raccourcis';

const THEME = 'mareno.theme';
export function applyTheme(t = localStorage.getItem(THEME) || '') { if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
applyTheme();
export const theme = () => localStorage.getItem(THEME) || '';
export function setTheme(v) { v ? localStorage.setItem(THEME, v) : localStorage.removeItem(THEME); applyTheme(v); }

export const canRename = () => !S.ro && mode?.kind !== 'sample' && (mode?.kind !== 'house' || ['proprietaire', 'coproprietaire'].includes(mode.role));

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
  f.onsubmit = async (e) => {
    e.preventDefault(); const n = i.value.trim(); close();
    if (!n || n === old) return;
    if (mode?.kind === 'house') {
      const g = await import('../account/gate'); const ok = await g.renameHouse(mode.house, n);
      if (!ok) return toast("Le nom n'a pas changé. Vérifiez votre connexion, puis réessayez.", false);
      mode.name = n;
    }
    commit(`Maison renommée « ${n} »`, () => put('meta', { ...meta(), id: 'house', name: n }));
    $('#bname').textContent = n; 
  };
  i.onblur = () => setTimeout(() => { if (document.getElementById('bren') && !f.contains(document.activeElement)) f.requestSubmit(); }, 150);
}

function menu() {
  document.getElementById('hmpop')?.remove();
  const t = localStorage.getItem(THEME) || '', loc = mode?.kind !== 'house' && mode?.kind !== 'sample';
  const it = (a, n, s = '') => `<button role="menuitem" ${a}><b>${n}</b>${s ? `<small>${s}</small>` : ''}</button>`;
  const p = document.createElement('div'); p.id = 'hmpop'; p.className = 'hmpop'; p.setAttribute('role', 'menu');
  p.innerHTML = [
    document.body.dataset.complet ? it('data-ptel', 'Revenir au mode téléphone', 'Les onglets Chantier, Plan, Tâches et Dépenses') : '',
    canRename() ? it('data-hm="ren"', 'Renommer la maison') : '',
    it('data-hm="acc"', mode?.kind === 'house' ? 'Partage et membres' : mode?.kind === 'sample' ? 'À propos de l\'exemple' : 'Compte et sauvegarde'),
    mode?.kind === 'house' && !document.body.dataset.complet ? it('data-hm="tel"', 'Ouvrir sur mon téléphone', 'Un code à viser : le même écran s\'y ouvre') : '',
    it('data-hm="pdf"', 'Plans en PDF', 'Cotés, à l\'échelle, à imprimer'),
    loc ? it('data-hm="copy"', 'Télécharger une copie', 'Fichier à garder ou à rouvrir ailleurs') : '',
    Object.keys(C.rooms).length ? it('data-hm="keys"', 'Raccourcis clavier et souris') : '',
    it('data-hm="gloss"', 'Les mots du bâtiment'),
    `<div class="hmth" role="group" aria-label="Thème"><span>Thème</span>${[['', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']].map(([k, n]) => `<button role="menuitemradio" data-hmt="${k}" aria-checked="${t === k}" aria-label="Thème ${n.toLowerCase()}">${n}</button>`).join('')}</div>`,
  ].join('');
  document.body.append(p);
  const r = $('#hmenu').getBoundingClientRect();
  p.style.top = r.bottom + 6 + 'px'; p.style.left = Math.max(8, Math.min(innerWidth - p.offsetWidth - 8, r.right - p.offsetWidth)) + 'px';
  $('#hmenu').setAttribute('aria-expanded', 'true');
  p.querySelector('button')?.focus();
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

export function initHeader() {
  setTimeout(() => charger().catch(() => {}), 1500);
  $('#hcher').onclick = chercher;
  document.addEventListener('keydown', (e) => { if (S.ready && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); chercher(); } });
  const h = $('#hmenu'); if (h) h.onclick = (e) => { e.stopPropagation(); document.getElementById('hmpop') ? closeMenu() : menu(); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.getElementById('hmpop')) { e.preventDefault(); e.stopPropagation(); closeMenu(); $('#hmenu').focus(); } }, true);
  document.addEventListener('click', async (e) => {
    const pop = document.getElementById('hmpop'); if (!pop) return;
    const b = e.target.closest('[data-hm],[data-hmt]');
    if (!b) { if (!pop.contains(e.target)) closeMenu(); return; }
    if (b.dataset.hmt !== undefined) { setTheme(b.dataset.hmt); pop.querySelectorAll('[data-hmt]').forEach((x) => { x.setAttribute('aria-checked', String(x === b)); }); return; }
    closeMenu();
    const k = b.dataset.hm, nav = await import('./nav');
    if (k === 'ren') renameInline();
    else if (k === 'tel') import('./vers-telephone').then((m) => m.ouvrir(), () => toast('Le code ne s\'affiche pas. Vérifiez votre connexion, puis réessayez.', false));
    else if (k === 'acc') (await import('../account/gate')).accountMenu();
    else if (k === 'copy') downloadCopy();
    else if (k === 'gloss') nav.go('gloss');
    else if (k === 'pdf') nav.ouvrirPdf();
    else if (k === 'keys') ouvrirRaccourcis();
  });
}
