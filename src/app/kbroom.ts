// @ts-nocheck
/* Ajouter une pièce par ses dimensions (audit passe 3, P5) : tout au clavier, sans glisser sur la grille.
   Utile aussi quand on a déjà les cotes (plan de notaire, métré). La pièce se colle au côté choisi d'une
   pièce existante, comme au tracé, puis on lui donne son type (« Quelle pièce est-ce ? »). */
import { C, S, esc, fromU, roomsOf, toU, uid, unit } from './state';
import { commit, put } from './save';
import { newPh } from './phase';
import { overlaps, snapOut } from './overlap';
import { askRoom } from './roomask';
import { newCond } from './suppose';
import { focusPlan, held, onPlan, reveal } from './plan';

const r3 = (n) => Math.round(n * 1000) / 1000;
const SIDES = [['droite', 'à droite de'], ['dessous', 'en dessous de'], ['gauche', 'à gauche de'], ['dessus', 'au-dessus de']];

/** Rectangle de la nouvelle pièce, collé au côté choisi d'une pièce voisine (ou à droite de l'ensemble). */
export function placeRect(w, d, near, side, lvl = S.lvl) {
  const rs = roomsOf(lvl);
  const q = near && C.rooms[near];
  if (q) {
    if (side === 'droite') return { x: r3(q.x + q.w), y: q.y, w, d };
    if (side === 'gauche') return { x: r3(q.x - w), y: q.y, w, d };
    if (side === 'dessous') return { x: q.x, y: r3(q.y + q.d), w, d };
    return { x: q.x, y: r3(q.y - d), w, d };
  }
  if (!rs.length) return { x: 0, y: 0, w, d };
  const x1 = Math.max(...rs.map((r) => r.x + r.w)), y0 = Math.min(...rs.map((r) => r.y));
  return { x: r3(x1), y: r3(y0), w, d };
}

export function closeDim() { document.getElementById('dimpop')?.remove(); }

export function openDim() {
  if (S.ro || !C.levels[S.lvl]) return;
  closeDim();
  const back = document.activeElement;
  const rs = roomsOf(S.lvl).filter((r) => r.type !== 'exterieur');
  const last = rs[rs.length - 1];
  const p = document.createElement('div');
  p.id = 'dimpop'; p.className = 'rqpop dimpop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-labelledby', 'dim-t');
  p.innerHTML = `<h3 id="dim-t">Ajouter une pièce par ses dimensions</h3>
   <form class="fg">
    <label>Largeur (${unit()})<input class="f" name="w" inputmode="decimal" required autocomplete="off" placeholder="${toU(4)}"></label>
    <label>Profondeur (${unit()})<input class="f" name="d" inputmode="decimal" required autocomplete="off" placeholder="${toU(3.5)}"></label>
    ${rs.length ? `<label>Où ?<select class="f" name="s">${SIDES.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
    <label>Pièce voisine<select class="f" name="n">${rs.map((r) => `<option value="${esc(r.id)}"${r === last ? ' selected' : ''}>${esc(r.n)}</option>`).join('')}</select></label>` : '<p class="note full">Les pièces suivantes se colleront à celle-ci, du côté que vous choisirez.</p>'}
    <p class="gmsg full" role="alert" hidden></p>
    <div class="rqb full"><button class="b p" type="submit">Ajouter la pièce</button><button type="button" class="b" data-dimno>Annuler</button></div>
   </form>`;
  document.body.append(p);
  const f = p.querySelector('form'), msg = p.querySelector('.gmsg');
  const close = () => { closeDim(); if (back?.isConnected && back !== document.body) back.focus(); else focusPlan(); };
  p.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } });
  p.querySelector('[data-dimno]').onclick = close;
  f.onsubmit = (e) => {
    e.preventDefault();
    const w = fromU(f.w.value), d = fromU(f.d.value);
    if (!(w >= .5 && w <= 50) || !(d >= .5 && d <= 50)) { msg.textContent = `Indiquez une largeur et une profondeur entre ${toU(.5)} et ${toU(50)} ${unit()}.`; msg.hidden = false; return; }
    let r = { ...placeRect(r3(w), r3(d), f.n?.value, f.s?.value), id: '_new' };
    if (overlaps(r).length) { const s = snapOut(r); if (s && !overlaps({ ...s, id: '_new' }).length) r = { ...s, id: '_new' }; else { msg.textContent = 'À cet endroit, la pièce chevaucherait une autre pièce : choisissez un autre côté ou une autre voisine.'; msg.hidden = false; return; } }
    const id = uid('r'), n = roomsOf(S.lvl).length + 1;
    const R = { x: r.x, y: r.y, w: r.w, d: r.d, id, lvl: S.lvl, n: 'Pièce ' + n, type: 'autre', ...newCond(), notes: '', floor: '', ph: newPh() };
    closeDim();
    S.sel = id; S.v = { k: 'room', id };
    held(() => commit('', () => put('rooms', R)));
    reveal([R]);
    askRoom(id);
  };
  setTimeout(() => { if (!p.contains(document.activeElement)) f.w.focus(); }, 30); // sauf si la personne écrit déjà
}

document.addEventListener('click', (e) => { if (e.target.closest?.('[data-dimroom]')) { e.preventDefault(); openDim(); } });
// Touche A, quand le plan a le focus (ou le libellé d'un champ qu'on vient de valider) : ajouter une pièce par ses dimensions
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.key.toLowerCase() !== 'a' || e.ctrlKey || e.metaKey || e.altKey || S.mode !== 'plan' || S.phone) return;
  if (e.target.matches?.('input,select,textarea,[contenteditable]') || document.getElementById('dimpop') || document.getElementById('rqpop')) return;
  if (!C.levels[S.lvl] || !(onPlan() || document.activeElement?.matches('label[tabindex="-1"]'))) return;
  e.preventDefault(); openDim();
}, true);
