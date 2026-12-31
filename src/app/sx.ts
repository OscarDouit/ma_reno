// @ts-nocheck
// Listes déroulantes maison pour tous les <select> : le <select> reste dans la page (caché, il garde la valeur
// et ses gestionnaires « change ») ; un bouton au même style ouvre la liste, comme les menus compacts.
const twin = new WeakMap();
/** Logos des listes qui en ont : <select data-dessin="nom">, et ici `dessins.nom(valeur)`. La liste porte alors la classe `pm-nom`. */
export const dessins = {};
let menu = null, owner = null, at = null; // at : place du bouton à l'ouverture

const label = s => { const o = s.options[s.selectedIndex]; return o ? o.textContent : '' };
/** Nom de la liste, sans sa valeur : celui du <select>, sinon son libellé. */
const nom = (s, b) => {
  const al = s.getAttribute('aria-label'); if (al) return al.trim();
  const l = s.labels?.[0] || b.labels?.[0]; if (!l) return '';
  const c = l.cloneNode(true); c.querySelectorAll('select,button,input,textarea').forEach(x => x.remove());
  return c.textContent.replace(/\s+/g, ' ').trim();
};
/** Le bouton dit le nom et la valeur (« État : Peinture, En cours ») : le nom seul la cacherait aux lecteurs d'écran. */
function nommer(s, b) { const n = nom(s, b), v = label(s).trim(); if (n) b.setAttribute('aria-label', v ? `${n}, ${v}` : n) }
function sync(s) { const b = twin.get(s); if (!b) return; b.querySelector(':scope>span').textContent = label(s) || '\u00a0'; const d = dessins[s.dataset.dessin]; if (d) b.querySelector(':scope>i').innerHTML = d(s.value); b.disabled = s.disabled; b.title = s.title || ''; nommer(s, b) }

function enhance(s) {
  if (twin.has(s) || s.multiple || s.hasAttribute('data-native')) return;
  const b = document.createElement('button'); b.type = 'button';
  b.className = s.className + ' sx'; b.setAttribute('aria-haspopup', 'listbox'); b.setAttribute('aria-expanded', 'false');
  if (s.getAttribute('style')) b.setAttribute('style', s.getAttribute('style'));
  b.innerHTML = (dessins[s.dataset.dessin] ? '<i aria-hidden="true"></i>' : '') + '<span></span>'; twin.set(s, b); b._sel = s;
  if (s.id) { b.id = s.id + '-sx'; document.querySelectorAll(`label[for="${s.id}"]`).forEach(l => l.htmlFor = b.id) }
  s.classList.add('sxh'); s.tabIndex = -1; s.after(b); sync(s);
}
const scan = root => { if (root.matches && root.matches('select')) enhance(root); root.querySelectorAll && root.querySelectorAll('select').forEach(enhance) };

export function closeSx() { if (!menu) return; menu.remove(); menu = null; if (owner) owner.setAttribute('aria-expanded', 'false'), owner.classList.remove('open'); owner = null }

function open(b) {
  const s = b._sel; closeSx(); if (!s || s.disabled) return;
  menu = document.createElement('div'); menu.className = 'pmenu'; menu.setAttribute('role', 'listbox'); owner = b;
  menu.setAttribute('aria-label', nom(s, b) || 'Choix');
  let h = '';
  const opt = (o, i) => `<button type="button" role="option" class="pmo" data-sxi="${i}" aria-selected="${i === s.selectedIndex}"${o.disabled ? ' disabled' : ''}><span></span></button>`;
  const all = [...s.options];
  for (const c of s.children) {
    if (c.tagName === 'OPTGROUP') { h += `<b class="pmg"></b>`; for (const o of c.children) h += opt(o, all.indexOf(o)) }
    else if (c.tagName === 'OPTION') h += opt(c, all.indexOf(c));
  }
  menu.innerHTML = h;
  // textes posés en textContent (pas d'interprétation HTML)
  const gs = [...s.children].filter(c => c.tagName === 'OPTGROUP'); menu.querySelectorAll('.pmg').forEach((g, i) => g.textContent = gs[i].label);
  const d = dessins[s.dataset.dessin]; if (d) menu.classList.add('pm-' + s.dataset.dessin);
  menu.querySelectorAll('.pmo').forEach(x => { const o = all[+x.dataset.sxi]; x.querySelector('span').textContent = o.textContent; if (d) x.insertAdjacentHTML('afterbegin', d(o.value)) });
  document.body.append(menu); b.setAttribute('aria-expanded', 'true'); b.classList.add('open');
  const r = at = b.getBoundingClientRect(), vh = innerHeight, vw = innerWidth; menu.style.minWidth = Math.min(r.width, vw - 16) + 'px';
  const mh = menu.offsetHeight, w = menu.offsetWidth, below = vh - r.bottom - 8, up = mh > below && r.top > below;
  // liste à logos : son bord droit suit celui du bouton, contre le bord de la fiche
  menu.style.left = Math.max(8, Math.min(d ? r.right - w : r.left, vw - w - 8)) + 'px';
  if (up) { menu.style.bottom = (vh - r.top + 6) + 'px'; menu.style.maxHeight = (r.top - 14) + 'px' } else { menu.style.top = (r.bottom + 6) + 'px'; menu.style.maxHeight = below + 'px' }
  (menu.querySelector('[aria-selected="true"]') || menu.querySelector('.pmo'))?.focus({ preventScroll: true });
  menu.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
}

function choose(i) {
  const b = owner, s = b && b._sel; closeSx(); if (!s) return; b.focus({ preventScroll: true });
  if (s.selectedIndex === i) return; s.selectedIndex = i; sync(s);
  s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true }));
}

/** La page bouge : la liste se ferme et le focus revient à son bouton. */
function away() { const o = owner, f = menu?.contains(document.activeElement); closeSx(); if (f && o?.isConnected) o.focus({ preventScroll: true }) }

export function init() {
  scan(document.body);
  new MutationObserver(L => { for (const m of L) { for (const n of m.addedNodes) if (n.nodeType === 1) scan(n); if (m.type === 'characterData' || m.target.tagName === 'SELECT' || m.target.tagName === 'OPTION') { const s = m.target.closest?.('select'); if (s) sync(s) } } })
    .observe(document.body, { childList: true, subtree: true });
  document.addEventListener('change', e => { if (e.target.tagName === 'SELECT') sync(e.target) }, true);
  document.addEventListener('click', e => {
    const o = e.target.closest('.pmo[data-sxi]'); if (o) { choose(+o.dataset.sxi); return }
    const b = e.target.closest('button.sx'); if (b) { b === owner ? closeSx() : open(b) }
  });
  document.addEventListener('pointerdown', e => { if (menu && !menu.contains(e.target) && e.target.closest('button.sx') !== owner) closeSx() }, true);
  document.addEventListener('scroll', e => { if (!menu || menu.contains(e.target)) return;
    // événement d'un défilement fini avant l'ouverture (appareil lent) : le bouton n'a pas bougé
    const r = owner.getBoundingClientRect(); if (Math.abs(r.top - at.top) < 1 && Math.abs(r.left - at.left) < 1) return;
    away() }, true);
  addEventListener('resize', away);
  document.addEventListener('keydown', e => {
    const b = e.target.closest && e.target.closest('button.sx');
    if (b && !menu && ['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); open(b); return }
    if (!menu || !(menu.contains(e.target) || e.target === owner)) return;
    if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); const o = owner; closeSx(); o?.focus(); return }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return; e.preventDefault();
    const L = [...menu.querySelectorAll('.pmo:not(:disabled)')], i = L.indexOf(document.activeElement);
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? L.length - 1 : Math.max(0, Math.min(L.length - 1, i + (e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0)));
    L[j]?.focus();
  });
}
