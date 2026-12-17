// @ts-nocheck
/* Existant et projet : chaque ouverture et chaque mur tracé a un statut (conservé, à reprendre, à remplacer, à supprimer, à créer).
   Le plan se regarde en « Existant » (la maison telle qu'achetée : ce qui est à créer n'y est pas) ou en « Projet »
   (la maison après travaux, avec en couleur ce qui change : jaune = à supprimer, rouge = à créer, comme sur un plan d'architecte).
   On dessine l'existant en mode Existant ; en mode Projet, ce qu'on ajoute est « à créer » et supprimer un élément existant le marque « à supprimer ». */
import { C, S } from './state';
import { del, put } from './save';

export const PH_O = { garde: 'Conservée', reprise: 'À reprendre', remplace: 'À remplacer', demol: 'À supprimer', neuf: 'À créer' };
export const PH_W = { garde: 'Conservé', demol: 'À démolir', neuf: 'À construire' };
export const PH_NOTE = {
  garde: 'Existante, gardée telle quelle.', reprise: 'Existante, gardée : révision, réglage, peinture.', remplace: 'Existante : la menuiserie est changée (même baie).',
  demol: 'Existante, supprimée : l\'ouverture est rebouchée.', neuf: 'Nouvelle ouverture : il faut percer le mur.',
};
/** Couleurs conventionnelles des plans de travaux. */
export const COL_DEMOL = '#e0b100', COL_NEUF = '#d8322a';

/** Statut d'une ouverture (les anciennes données sont reprises : « existante » / état). */
export const opPh = o => o.ph || (o.exist === false ? 'neuf' : ({ bon: 'garde', rafraichir: 'reprise', renover: 'remplace' })[o.cond] || 'garde');
export const wPh = w => w.ph || 'garde';
export const PH_S = { garde: 'En place', demol: 'À déposer', neuf: 'À poser' };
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
/** Supprimer : en projet, un élément existant n'est pas effacé mais marqué « à supprimer ». */
export const keepAsDemol = x => phase() === 'projet' && phOf(x) !== 'neuf';
/** Éléments masqués dans le mode courant, dessinés en surimpression en projet. */
export const demolOps = lid => Object.values(C.openings || {}).filter(o => o.lvl === lid && opPh(o) === 'demol');
export const demolWalls = lid => Object.values(C.walls || {}).filter(w => w.lvl === lid && wPh(w) === 'demol');

/** Supprimer une ouverture : [message, action] pour commit (en projet, une ouverture existante est marquée « à supprimer »). */
export const delOp = o => keepAsDemol(o) ? ['Ouverture à supprimer (en jaune)', () => put('openings', { ...o, ph: 'demol' })] : ['Ouverture supprimée', () => del('openings', o.id)];

/** Surimpression du mode Projet : ouvertures à créer cerclées de rouge, ouvertures à supprimer en jaune (cliquables). */
export function phaseSvg(lid, u, band) {
  if (phase() !== 'projet') return '';
  let o = '';
  for (const q of Object.values(C.openings || {})) {
    if (q.lvl !== lid) continue; const ph = opPh(q); if (ph !== 'neuf' && ph !== 'demol') continue;
    const { c, T } = band(q), h = q.dir === 'h', w = +q.w || .8, W = h ? w : T, H = h ? T : w, x = c.x - W / 2, y = c.y - H / 2;
    o += ph === 'neuf' ? `<rect x="${x - 2 * u}" y="${y - 2 * u}" width="${W + 4 * u}" height="${H + 4 * u}" fill="none" stroke="${COL_NEUF}" stroke-width="${2 * u}" pointer-events="none"/>`
      : `<g data-open="${q.id}" style="cursor:pointer"><rect x="${x}" y="${y}" width="${W}" height="${H}" fill="${COL_DEMOL}" fill-opacity=".85" stroke="${S.selO === q.id ? 'var(--acc)' : '#16171b'}" stroke-width="${(S.selO === q.id ? 3 : 1) * u}" stroke-dasharray="${S.selO === q.id ? '' : `${4 * u} ${3 * u}`}"/></g>`;
  }
  // poutres et poteaux : à poser en rouge, à déposer en jaune
  for (const it of Object.values(C.items || {})) {
    if (it.lvl !== lid || !isStr(it)) continue; const ph = sPh(it); if (ph !== 'neuf' && ph !== 'demol') continue;
    const col = ph === 'neuf' ? COL_NEUF : COL_DEMOL, sel = S.v.k === 'item' && S.v.id === it.id;
    if (it.kind === 'poteau') { const r = (+it.c || .2) / 2 + 3 * u; o += ph === 'neuf' ? `<rect x="${it.x - r}" y="${it.y - r}" width="${2 * r}" height="${2 * r}" fill="none" stroke="${col}" stroke-width="${2 * u}" pointer-events="none"/>` : `<g data-item="${it.id}" style="cursor:pointer"><rect x="${it.x - r}" y="${it.y - r}" width="${2 * r}" height="${2 * r}" fill="${col}" fill-opacity=".85" stroke="${sel ? 'var(--acc)' : '#16171b'}" stroke-width="${(sel ? 3 : 1) * u}" stroke-dasharray="${sel ? '' : `${4 * u} ${3 * u}`}"/></g>` }
    else { const L = `x1="${it.a[0]}" y1="${it.a[1]}" x2="${it.b[0]}" y2="${it.b[1]}"`; o += ph === 'neuf' ? `<line ${L} stroke="${col}" stroke-opacity=".35" stroke-width="${14 * u}" pointer-events="none"/>` : `<g data-item="${it.id}" style="cursor:pointer"><line ${L} stroke="transparent" stroke-width="${16 * u}"/><line ${L} stroke="${sel ? 'var(--acc)' : col}" stroke-opacity=".9" stroke-width="${8 * u}"/><line ${L} stroke="#16171b" stroke-width="${1.2 * u}" stroke-dasharray="${6 * u} ${4 * u}"/></g>` }
  }
  return o;
}

/** Menu compact (au lieu d'une rangée de boutons) : son choix est relayé comme un clic sur [data-<key>="valeur"]. */
export const pill = (key, opts, cur, attrs = '') => `<select class="pill" data-pick="${key}"${attrs}${S.ro ? ' disabled' : ''}>${opts.map(([v, n]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
/** Ligne « Statut » (+ « Avancement » à côté). */
export const phRow = (key, labels, cur, extra = '', title = '', pre = '') => `<div class="pills">${pre}<label class="pl"${title ? ` title="${title}"` : ''}><span>Statut</span>${pill(key, Object.entries(labels), cur, ` data-ph="${cur}"`)}</label>${extra}</div>`;
/** Menu compact avec son intitulé. */
export const pillL = (lab, key, opts, cur, attrs = '') => `<label class="pl"><span>${lab}</span>${pill(key, opts, cur, attrs)}</label>`;

export function init() {
  document.addEventListener('change', e => {
    const el = e.target, k = el.dataset && el.dataset.pick; if (!k) return;
    const b = document.createElement('button'); b.hidden = true; b.setAttribute('data-' + k, el.value); el.after(b); b.click(); b.remove();
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-phase]'); if (!b) return; const p = b.dataset.phase; if (p === phase()) return;
    setPhase(p); S.selO = null; S.selW = null; S.multi = null;
    if (['open', 'wall', 'multi', 'annot', 'side'].includes(S.v.k)) S.v = { k: 'home' };
    import('./save').then(m => m.toast(p === 'projet' ? 'Projet : ce que vous ajoutez est « à créer », ce que vous supprimez passe « à supprimer »' : 'Existant : dessinez la maison telle qu\'elle est aujourd\'hui', true));
    import('./panels').then(m => m.renderAll());
  });
}
