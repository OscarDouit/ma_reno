// @ts-nocheck
/* Pièces qui se chevauchent (audit passe 2, N4).
   Une maison ne peut pas avoir deux pièces au même endroit : pendant le tracé, la zone commune
   est hachurée en rouge ; au relâchement, on propose de coller la pièce contre sa voisine,
   de la garder quand même (mezzanine, alcôve) ou d'annuler.
   Deux pièces ne se gênent que si elles existent en même temps : une pièce « à démolir »
   et une pièce « à créer » peuvent occuper la même place. */
import { C, esc, isPoly, roomsOf } from './state';
import { keepDims } from './thick';

const ph = (r) => r.ph || 'garde';
export const coexist = (a, b) => (ph(a) !== 'neuf' && ph(b) !== 'neuf') || (ph(a) !== 'demol' && ph(b) !== 'demol');
const EPS = .05;

/** Zones communes entre la pièce r et les autres pièces rectangulaires de son niveau. */
export function overlaps(r, skip = r.id) {
  if (!r || isPoly(r) || r.w < EPS || r.d < EPS) return [];
  return roomsOf(r.lvl).filter((o) => o.id !== skip && o.id !== '_new' && !isPoly(o) && !o.okOver && coexist(r, o)).map((o) => {
    const x = Math.max(r.x, o.x), y = Math.max(r.y, o.y), w = Math.min(r.x + r.w, o.x + o.w) - x, d = Math.min(r.y + r.d, o.y + o.d) - y;
    return w > EPS && d > EPS ? { o, x, y, w, d } : null;
  }).filter(Boolean);
}
/** La plus grande version de r qui ne chevauche plus rien (coupée le long des pièces voisines), ou null. */
export function snapOut(r) {
  let q = { ...r };
  for (let i = 0; i < 8; i++) {
    const ov = overlaps(q);
    if (!ov.length) return q;
    const o = ov[0].o;
    const c = [{ ...q, w: o.x - q.x }, { ...q, x: o.x + o.w, w: q.x + q.w - (o.x + o.w) }, { ...q, d: o.y - q.y }, { ...q, y: o.y + o.d, d: q.y + q.d - (o.y + o.d) }]
      .filter((z) => z.w >= .5 && z.d >= .5).map((z) => ({ ...z, x: +z.x.toFixed(3), y: +z.y.toFixed(3), w: +z.w.toFixed(3), d: +z.d.toFixed(3) }));
    if (!c.length) return null;
    q = c.sort((a, b) => b.w * b.d - a.w * a.d)[0];
  }
  return overlaps(q).length ? null : q;
}
/** La pièce r glissée au plus court hors de ses voisines, sans changer ses dimensions (déplacement), ou null. */
export function slideOut(r) {
  if (!overlaps(r).length) return { ...r };
  const O = roomsOf(r.lvl).filter((o) => o.id !== r.id && !isPoly(o) && !o.okOver && coexist(r, o)), r3 = (v) => +v.toFixed(3), T = .001;
  const free = (x, y) => O.every((o) => x + r.w <= o.x + T || x >= o.x + o.w - T || y + r.d <= o.y + T || y >= o.y + o.d - T);
  const X = [r.x, ...O.flatMap((o) => [o.x - r.w, o.x + o.w])], Y = [r.y, ...O.flatMap((o) => [o.y - r.d, o.y + o.d])];
  let best = null, bd = Infinity;
  for (const x of X) for (const y of Y) { const d = Math.hypot(x - r.x, y - r.y); if (d < bd && free(x, y)) { bd = d; best = { ...r, x: r3(x), y: r3(y) } } }
  return best;
}
/** Y a-t-il au moins un chevauchement non accepté dans la maison ? */
export const anyOverlap = () => Object.values(C.rooms).some((r) => !r.okOver && overlaps(r).length);

/** Hachures rouges et libellé pendant le tracé d'une nouvelle pièce. */
export function overlapSvg(r, u) {
  const ov = overlaps(r);
  if (!ov.length) return '';
  const fs = 13 * u, names = [...new Set(ov.map((z) => z.o.n))].join(', '), big = ov.sort((a, b) => b.w * b.d - a.w * a.d)[0];
  return `<defs><pattern id="ovh" width="${8 * u}" height="${8 * u}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${3 * u}" height="${8 * u}" fill="#dc2626" opacity=".55"/></pattern></defs>`
    + ov.map((z) => `<rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.d}" fill="url(#ovh)" stroke="#dc2626" stroke-width="${2 * u}" pointer-events="none"/>`).join('')
    + `<g pointer-events="none"><rect x="${big.x + big.w / 2 - (names.length + 12) * fs * .29}" y="${big.y + big.d / 2 - fs * .95}" width="${(names.length + 12) * fs * .58}" height="${fs * 1.7}" rx="${fs * .4}" fill="#b91c1c"/>`
    + `<text x="${big.x + big.w / 2}" y="${big.y + big.d / 2 + fs * .35}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="#fff">Chevauche ${esc(names)}</text></g>`;
}

let closeAsk = null;
/** Au relâchement : choix proposé quand la pièce tracée, déplacée ou agrandie chevauche une voisine.
    `fix` : la pièce une fois collée. `later` : la question se ferme dès qu'on fait autre chose (le déplacement est déjà enregistré). */
export function askOverlap(r, create, cancel, { fix = snapOut(r), later = false } = {}) {
  closeAsk?.();
  const ov = overlaps(r), names = [...new Set(ov.map((z) => z.o.n))].join(', ');
  const p = document.createElement('div');
  p.id = 'ovpop'; p.className = 'ovpop'; p.setAttribute('role', 'alertdialog'); p.setAttribute('aria-labelledby', 'ovt');
  p.innerHTML = `<p id="ovt"><b>Cette pièce chevauche ${esc(names)}.</b> Deux pièces ne peuvent pas occuper la même place : la surface et le dossier seraient faux.</p>
   <div class="ovb">${fix ? `<button class="b p" data-ov="fix">Coller contre ${esc(ov[0].o.n)}</button>` : ''}<button class="b" data-ov="keep" title="Mezzanine, alcôve, placard dans une pièce…">Garder quand même</button><button class="b" data-ov="no">Annuler</button></div>`;
  const st = document.getElementById('stage').getBoundingClientRect();
  p.style.left = st.left + st.width / 2 + 'px'; p.style.top = st.top + 70 + 'px';
  document.body.append(p);
  const close = () => { if (p.contains(document.activeElement)) document.getElementById('plan').focus({ preventScroll: true }); p.remove(); removeEventListener('keydown', esc_, true); removeEventListener('pointerdown', out, true); if (closeAsk === close) closeAsk = null; };
  const esc_ = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); cancel(); }
    else if (later && !['Tab', 'Enter', ' ', 'Shift', 'Control', 'Meta', 'Alt'].includes(e.key)) close();
  };
  const out = (e) => { if (later && !p.contains(e.target)) close(); };
  addEventListener('keydown', esc_, true); addEventListener('pointerdown', out, true);
  closeAsk = close;
  p.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ov]'); if (!b) return;
    close();
    if (b.dataset.ov === 'fix') create(fix);
    else if (b.dataset.ov === 'keep') create({ ...r, okOver: true });
    else cancel();
  });
  p.querySelector('button')?.focus();
}

// Boutons de la fiche de la pièce
document.addEventListener('click', (e) => {
  const f = e.target.closest?.('[data-ovfix],[data-ovkeep]'); if (!f) return;
  const r = C.rooms[f.dataset.ovfix || f.dataset.ovkeep]; if (!r) return;
  Promise.all([import('./save'), import('./follow')]).then(([{ commit, put }, { putFollow }]) => {
    if (f.dataset.ovkeep) { commit('Chevauchement accepté', () => put('rooms', { ...r, okOver: true })); return; }
    const q = slideOut(r) || snapOut(r); if (q) commit(`${r.n} collée contre sa voisine`, () => { const n1 = { ...r, x: q.x, y: q.y, w: q.w, d: q.d }, n = q.w === r.w && q.d === r.d ? keepDims(r, n1) : n1; put('rooms', n); putFollow(r, n); });
  });
});
