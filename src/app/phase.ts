// @ts-nocheck
/* Existant et projet : chaque ouverture et chaque mur tracé a un statut (conservé, à reprendre, à remplacer, à supprimer, à créer).
   Le plan se regarde en « Existant » (la maison telle qu'achetée : ce qui est à créer n'y est pas) ou en « Projet »
   (la maison après travaux, avec en couleur ce qui change : jaune = à supprimer, bleu = à créer).
   On dessine l'existant en mode Existant ; en mode Projet, ce qu'on ajoute est « à créer » et supprimer un élément existant le marque « à supprimer ». */
import { C, S, rpts } from './state';
import { del, put } from './save';
import { V } from './vars';

export const PH_O = { garde: 'Conservée', reprise: 'À reprendre', remplace: 'À remplacer', demol: 'À supprimer', neuf: 'À créer' };
export const PH_W = { garde: 'Conservé', demol: 'À démolir', neuf: 'À construire' };
export const PH_NOTE = {
  garde: 'Existante, gardée telle quelle.', reprise: 'Existante, gardée : révision, réglage, peinture.', remplace: 'Existante : la menuiserie est changée (même baie).',
  demol: 'Existante, supprimée : l\'ouverture est rebouchée.', neuf: 'Nouvelle ouverture : il faut percer le mur.',
};
/** Couleurs des travaux à l'écran : bleu à créer, jaune à démolir. Le PDF garde le rouge des plans d'architecte (murs-pdf.ts). */
export const COL_DEMOL = '#e0b100', COL_NEUF = '#1f4fbf';

/** Statut d'une ouverture (les anciennes données sont reprises : « existante » / état). */
export const opPh = o => o.ph || (o.exist === false ? 'neuf' : ({ bon: 'garde', rafraichir: 'reprise', renover: 'remplace' })[o.cond] || 'garde');
export const wPh = w => w.ph || 'garde';
export const PH_S = { garde: 'En place', demol: 'À déposer', neuf: 'À poser' };
/* Réponses à « Que prévoyez-vous ? » (même question que pour les pièces : audit passe 2, N12). */
export const Q_O = { garde: 'Rien, on la garde', reprise: 'La reprendre', remplace: 'La remplacer', demol: 'La supprimer', neuf: 'La créer' };
export const Q_W = { garde: 'Rien, on le garde', demol: 'Le démolir', neuf: 'Le construire' };
export const Q_S = { garde: 'Rien, il reste', demol: 'Le déposer', neuf: 'Le poser' };
export const PH_R = { garde: 'Conservée', demol: 'À démolir', neuf: 'À créer (extension)' };
/** Statut d'une poutre ou d'un poteau (ancien état : « à poser » = à créer, sinon en place). */
export const sPh = s => s.ph || (s.cond === 'renover' || !s.cond ? 'neuf' : 'garde');
export const isStr = x => x && (x.kind === 'poutre' || x.kind === 'poteau');
/** Statut de n'importe quel élément : ouverture, poutre / poteau, mur tracé. */
export const phOf = x => x.dir ? opPh(x) : isStr(x) ? sPh(x) : wPh(x);

const LS = 'mareno.phase';
/** Mode du plan : 'existant' ou 'projet'. */
export const phase = () => S.phase || (S.phase = (() => { try { return localStorage.getItem(LS) } catch (_) { return null } })() || 'existant');
export function setPhase(p) { S.phase = p; try { localStorage.setItem(LS, p) } catch (_) {} }
/** Visible dans l'état demandé : en existant, rien de ce qui est à créer ; en projet, rien de ce qui est supprimé. */
export const inState = (ph, mode = phase()) => mode === 'existant' ? ph !== 'neuf' : ph !== 'demol';
/** Statut donné à ce qu'on dessine maintenant. */
export const newPh = () => phase() === 'projet' ? 'neuf' : 'garde';
/** Supprimer : en projet, un élément existant n'est pas effacé mais marqué « à supprimer » (`ne` : né après travaux, il n'y a rien à démolir). */
export const keepAsDemol = x => phase() === 'projet' && phOf(x) !== 'neuf' && !x.ne;
/** Éléments masqués dans le mode courant, dessinés en surimpression en projet. */
export const demolOps = lid => Object.values(C.openings || {}).filter(o => o.lvl === lid && opPh(o) === 'demol');
export const demolWalls = lid => Object.values(C.walls || {}).filter(w => w.lvl === lid && wPh(w) === 'demol');

/** Supprimer une ouverture : [message, action] pour commit (en projet, une ouverture existante est marquée « à supprimer »). */
export const delOp = o => keepAsDemol(o) ? ['Ouverture à supprimer (en jaune)', () => put('openings', { ...o, ph: 'demol' })] : ['Ouverture supprimée', () => del('openings', o.id)];

/** Surimpression du mode Projet : ouvertures à créer cerclées de bleu, ouvertures à supprimer en jaune (cliquables). */
export function phaseSvg(lid, u, band) {
  if (phase() !== 'projet') return '';
  let o = '';
  // pièces : à créer (extension) cerclées de bleu, à démolir en jaune (cliquables pour revenir dessus)
  for (const r of Object.values(C.rooms || {})) {
    if (r.lvl !== lid || (r.ph !== 'neuf' && r.ph !== 'demol')) continue; const P = rpts(r); if (P.length < 3) continue;
    const d = 'M' + P.map(p => p.join(' ')).join('L') + 'Z';
    o += r.ph === 'neuf' ? r.type !== 'exterieur' ? '' : `<path d="${d}" fill="none" stroke="${COL_NEUF}" stroke-width="${3 * u}" stroke-dasharray="${8 * u} ${4 * u}" pointer-events="none"/>`
      : `<g data-room="${r.id}" style="cursor:pointer"><path d="${d}" fill="${COL_DEMOL}" fill-opacity=".35" stroke="${S.sel === r.id ? 'var(--acc)' : COL_DEMOL}" stroke-width="${2 * u}" stroke-dasharray="${6 * u} ${4 * u}"/></g>`;
  }
  for (const q of Object.values(C.openings || {})) {
    if (q.lvl !== lid) continue; const ph = opPh(q); if (ph !== 'neuf' && ph !== 'demol') continue;
    const { c, T } = band(q), h = q.dir === 'h', w = +q.w || .8, W = h ? w : T, H = h ? T : w, x = c.x - W / 2, y = c.y - H / 2;
    o += ph === 'neuf' ? `<rect x="${x - 2 * u}" y="${y - 2 * u}" width="${W + 4 * u}" height="${H + 4 * u}" fill="none" stroke="${COL_NEUF}" stroke-width="${2 * u}" pointer-events="none"/>`
      : `<g data-open="${q.id}" style="cursor:pointer"><rect x="${x}" y="${y}" width="${W}" height="${H}" fill="${COL_DEMOL}" fill-opacity=".85" stroke="${S.selO === q.id ? 'var(--acc)' : '#16171b'}" stroke-width="${(S.selO === q.id ? 3 : 1) * u}" stroke-dasharray="${S.selO === q.id ? '' : `${4 * u} ${3 * u}`}"/></g>`;
  }
  // poutres et poteaux : à poser en bleu, à déposer en jaune
  for (const it of Object.values(C.items || {})) {
    if (it.lvl !== lid) continue; const ph = isStr(it) ? sPh(it) : it.ph; if (ph !== 'neuf' && ph !== 'demol') continue;
    const col = ph === 'neuf' ? COL_NEUF : COL_DEMOL, sel = S.v.k === 'item' && S.v.id === it.id;
    if (!isStr(it)) { const v = (+it.rot || 0) % 180, L = Math.max(.5, +it.l || 3), F = Math.max(.4, +it.w || .9), w = v ? F : L, h = v ? L : F; o += `<g${ph === 'neuf' ? ' pointer-events="none"' : ` data-item="${it.id}" style="cursor:pointer"`}><rect x="${it.x - w / 2}" y="${it.y - h / 2}" width="${w}" height="${h}" fill="${ph === 'neuf' ? 'none' : col}" fill-opacity=".5" stroke="${sel ? 'var(--acc)' : col}" stroke-width="${2 * u}"/></g>` }
    else if (it.kind === 'poteau') { const r = (+it.c || .2) / 2 + 3 * u; o += ph === 'neuf' ? `<rect x="${it.x - r}" y="${it.y - r}" width="${2 * r}" height="${2 * r}" fill="none" stroke="${col}" stroke-width="${2 * u}" pointer-events="none"/>` : `<g data-item="${it.id}" style="cursor:pointer"><rect x="${it.x - r}" y="${it.y - r}" width="${2 * r}" height="${2 * r}" fill="${col}" fill-opacity=".85" stroke="${sel ? 'var(--acc)' : '#16171b'}" stroke-width="${(sel ? 3 : 1) * u}" stroke-dasharray="${sel ? '' : `${4 * u} ${3 * u}`}"/></g>` }
    else { const L = `x1="${it.a[0]}" y1="${it.a[1]}" x2="${it.b[0]}" y2="${it.b[1]}"`; o += ph === 'neuf' ? `<line ${L} stroke="${col}" stroke-opacity=".35" stroke-width="${14 * u}" pointer-events="none"/>` : `<g data-item="${it.id}" style="cursor:pointer"><line ${L} stroke="transparent" stroke-width="${16 * u}"/><line ${L} stroke="${sel ? 'var(--acc)' : col}" stroke-opacity=".9" stroke-width="${8 * u}"/><line ${L} stroke="#16171b" stroke-width="${1.2 * u}" stroke-dasharray="${6 * u} ${4 * u}"/></g>` }
  }
  return o + (V.etiquettes?.(lid, u, band) || '');
}

/** Couleur de fond de chaque statut. */
export const PH_COL = { garde: '#667380', reprise: '#8a8f98', remplace: '#4b515c', demol: COL_DEMOL, neuf: COL_NEUF };
/** Texte lisible sur une couleur de fond. */
export const inkOn = c => { const h = String(c || '').replace('#', ''); if (h.length < 6) return '#fff'; const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); return .299 * r + .587 * g + .114 * b > .62 ? '#16171b' : '#fff' };
/**
 * Menu compact (au lieu d'une rangée de boutons), avec sa propre liste déroulante.
 * opts : [valeur, libellé, couleur?] ou { g: 'Titre de groupe' }.
 * Chaque choix est un bouton [data-<key>="valeur"] : les gestionnaires de clic existants s'appliquent tels quels.
 */
export const pill = (key, opts, cur, attrs = '') => {
  const sel = opts.find(x => Array.isArray(x) && String(x[0]) === String(cur)) || opts.find(Array.isArray) || [];
  const col = sel[2], fill = col ? ` style="--c:${col};--ci:${inkOn(col)}" data-fill="1"` : '';
  return `<span class="pk"><button type="button" class="pill" data-pmk="${key}" aria-haspopup="listbox" aria-expanded="false"${fill}${attrs}${S.ro ? ' disabled' : ''}>${sel[1] ?? ''}</button><span class="pmenu" role="listbox" hidden>${opts.map(x => Array.isArray(x)
    ? `<button type="button" role="option" class="pmo" data-${key}="${x[0]}" aria-selected="${String(x[0]) === String(cur)}">${x[2] ? `<i style="background:${x[2]}"></i>` : ''}<span>${x[1]}</span></button>`
    : `<b class="pmg">${x.g}</b>`).join('')}</span></span>`;
};
/** « Que prévoyez-vous ? » : une ligne par choix, l'actuel en pêche (+ l'avancement dessous). Le jaune et le bleu gardent leur sens : à démolir, à créer. */
export const phRow = (key, labels, cur, extra = '', title = '', pre = '') => `<div class="prevu">${pre}<h3>Que prévoyez-vous ?</h3><div class="pvl" role="group" aria-label="Que prévoyez-vous ?"${title ? ` title="${title}"` : ''}>${Object.entries(labels).map(([k, n]) => `<button type="button" data-${key}="${k}" aria-pressed="${k === cur}"${S.ro ? ' disabled' : ''}><i${k === 'demol' || k === 'neuf' ? ` data-c="${k}"` : ''} aria-hidden="true"></i>${n}</button>`).join('')}</div>${extra}</div>`;
/** Menu compact avec son intitulé. */
export const pillL = (lab, key, opts, cur, attrs = '') => `<div class="pl"><span>${lab}</span>${pill(key, opts, cur, attrs)}</div>`;

/* --- ouverture / fermeture des listes --- */
const closeMenus = (except = null) => document.querySelectorAll('.pk.open').forEach(k => { if (k === except) return; k.classList.remove('open'); k.querySelector('.pmenu').hidden = true; k.querySelector('.pill').setAttribute('aria-expanded', 'false') });
function openMenu(k) {
  closeMenus(k); const b = k.querySelector('.pill'), m = k.querySelector('.pmenu'); k.classList.add('open'); m.hidden = false; b.setAttribute('aria-expanded', 'true');
  const r = b.getBoundingClientRect(), vh = innerHeight, vw = innerWidth; m.style.minWidth = r.width + 'px'; m.style.maxHeight = '';
  const h = m.offsetHeight, w = m.offsetWidth, below = vh - r.bottom - 8, up = h > below && r.top > below;
  m.style.left = Math.max(8, Math.min(r.left, vw - w - 8)) + 'px';
  if (up) { m.style.top = ''; m.style.bottom = (vh - r.top + 6) + 'px'; m.style.maxHeight = (r.top - 14) + 'px' } else { m.style.bottom = ''; m.style.top = (r.bottom + 6) + 'px'; m.style.maxHeight = below + 'px' }
  (m.querySelector('[aria-selected="true"]') || m.querySelector('.pmo'))?.focus({ preventScroll: true });
}

export function init() {
  document.addEventListener('click', e => {
    const t = e.target.closest("[data-pmk]");
    if (t) { const k = t.closest('.pk'); k.classList.contains('open') ? closeMenus() : openMenu(k); return }
    if (e.target.closest('.pk .pmo')) { const b = e.target.closest('.pk').querySelector('.pill'); closeMenus(); b.focus({ preventScroll: true }) }
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.pk.open')) closeMenus() }, true);
  document.addEventListener('scroll', e => { if (!e.target.closest || !e.target.closest('.pmenu')) closeMenus() }, true);
  addEventListener('resize', () => closeMenus());
  document.addEventListener('keydown', e => {
    const k = e.target.closest && e.target.closest('.pk'); if (!k) return;
    if (e.key === 'Escape' && k.classList.contains('open')) { e.preventDefault(); closeMenus(); k.querySelector('.pill').focus(); return }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return; e.preventDefault();
    if (!k.classList.contains('open')) { openMenu(k); return }
    const L = [...k.querySelectorAll('.pmo')], i = L.indexOf(document.activeElement);
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? L.length - 1 : Math.max(0, Math.min(L.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
    L[j]?.focus();
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-rph]'); if (!b || S.ro || S.v.k !== 'room') return; const r = C.rooms[S.v.id], v = b.dataset.rph; if (!r || (r.ph || 'garde') === v) return;
    import('./save').then(m => { m.commit((r.n || 'Pièce') + (v === 'garde' ? ' : on la garde' : ' ' + PH_R[v].toLowerCase()), () => put('rooms', { ...r, ph: v }));
      if (!inState(v)) { S.sel = null; S.v = { k: 'home' }; m.toast(v === 'neuf' ? 'Pièce à créer. Elle s\'affiche en bleu dans « Après travaux ».' : 'Pièce à démolir. Elle s\'affiche en jaune dans « Après travaux ».', true) }
      import('./panels').then(p => p.renderAll()) });
  });
  // choix d'une pastille relayé comme la saisie d'un champ : data-fset="attribut:clé:valeur"
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-fset]'); if (!b || b.matches('.pill')) return; const [at, k, ...v] = b.dataset.fset.split(':');
    const i = document.createElement('input'); i.type = 'hidden'; i.setAttribute('data-' + at, k); i.value = v.join(':');
    (b.closest('#sheet') || document.body).append(i); i.dispatchEvent(new Event('change', { bubbles: true })); i.remove();
  });
  document.addEventListener('change', e => {
    const el = e.target, k = el.dataset && el.dataset.pick; if (!k) return;
    const b = document.createElement('button'); b.hidden = true; b.setAttribute('data-' + k, el.value); el.after(b); b.click(); b.remove();
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-phase]'); if (!b) return; const p = b.dataset.phase; if (p === phase()) return;
    if (document.getElementById('rqpop')) { import('./save').then(m => m.toast('Choisissez d\'abord le nom de la pièce.', false)); return }
    setPhase(p); S.multi = null; S.tool = 'select';
    // ce qui est choisi le reste s'il se voit aussi de l'autre côté : après travaux, un élément à démolir se voit en jaune
    const c = { room: 'rooms', open: 'openings', wall: 'walls', item: 'items' }[S.v.k], x = c && C[c][S.v.id];
    if (x ? p === 'existant' && (x.ne || (c === 'items' && !isStr(x) ? x.ph : c === 'rooms' ? x.ph : phOf(x)) === 'neuf') : S.v.k !== 'home') { S.sel = S.selO = S.selW = null; S.v = { k: 'home' } }
    import('./save').then(m => p === 'projet' && !V.vuAp ? (V.vuAp = 1, m.toast('Ce que vous dessinez ici ne change pas l\'avant travaux.', false)) : m.hideToast());
    import('./panels').then(m => m.renderAll());
  });
}
