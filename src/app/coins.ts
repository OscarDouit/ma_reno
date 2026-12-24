// @ts-nocheck
/* Coins coupés d'une pièce et longueur d'un mur en biais (audit passe 6, étape 5). Chargé avec le menu flottant du plan. */
import { C, S, esc, toU } from './state';
import { base, cutCorner } from './forme';
import { cm } from './walls';
import { commit, put, toast } from './save';
import { askLen } from './saisie';

export const COINS = { nw: ['haut gauche', 'haut', 'gauche'], ne: ['haut droit', 'haut', 'droite'], se: ['bas droit', 'bas', 'droite'], sw: ['bas gauche', 'bas', 'gauche'] };
const PAN = { nw: 'M9 4H20V20H4V9Z', ne: 'M4 4H15L20 9V20H4Z', se: 'M4 4H20V15L15 20H4Z', sw: 'M4 4H20V20H9L4 15Z' };
const dessin = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="${PAN[k]}"/></svg>`;
/** Coin coupé dont le pan est ce côté de pièce : { r, k, L }, ou null. */
export function panOf(v) {
  if (Math.abs(v.a[0] - v.b[0]) < .01 || Math.abs(v.a[1] - v.b[1]) < .01) return null;
  for (const id of v.rids) {
    const r = C.rooms[id], B = r && base(r); if (!B) continue;
    for (const [k, [a, b]] of Object.entries(B.coins)) {
      const h = [k[1] === 'w' ? B.x + a : B.x + B.w - a, k[0] === 'n' ? B.y : B.y + B.d];
      if ([v.a, v.b].some((p) => Math.hypot(p[0] - h[0], p[1] - h[1]) < .01) && Math.abs(Math.hypot(a, b) - Math.hypot(v.a[0] - v.b[0], v.a[1] - v.b[1])) < .01) return { r, k, L: Math.hypot(a, b) };
    }
  }
  return null;
}
/** Bloc du menu : un coin par ligne ; coupé, ses trois mesures. `m` : les briques du menu. */
export function coinsBloc(r, { li, plier, champ, champs, note }) {
  const B = !S.ro && r.type !== 'exterieur' && base(r); if (!B) return '';
  return plier('coins', dessin('ne'), 'Couper un coin', Object.entries(COINS).map(([k, [n, h, v]]) => {
    const c = B.coins[k]; return li(`data-coin="${k}"`, dessin(k), `Coin ${n}`, !!c)
      + (c ? champs(champ(`Mur du ${h}`, `data-coinf="${k}:0" min="0"`, toU(c[0])), champ(`Mur de ${v}`, `data-coinf="${k}:1" min="0"`, toU(c[1])), champ('Longueur du biais', `data-coinf="${k}:l" min="0"`, toU(Math.round(Math.hypot(...c) * 1000) / 1000))) : '');
  }).join('') + note('Mesurez ce que le biais retire sur chaque mur, ou tapez sa longueur.'));
}
function save(r, k, a, b, txt) {
  const q = cutCorner(r, k, a, b);
  if (!q) { toast('Pas assez de place pour ce coin : réduisez ses mesures.', false); return false; }
  commit(txt, () => put('rooms', q)); return true;
}
/** Longueur du pan k : son angle ne change pas. */
export function setPan(r, k, L) { const c = base(r).coins[k], f = L / Math.hypot(...c); return save(r, k, c[0] * f, c[1] * f, 'Mur en biais à ' + cm(L)); }

document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-coin]'), r = b && C.rooms[S.sel]; if (!r || S.ro) return;
  const k = b.dataset.coin, B = base(r); if (!B) return;
  if (B.coins[k]) save(r, k, 0, 0, `Coin ${COINS[k][0]} remis droit`);
  else { const l = Math.min(1, Math.round(B.w * 30) / 100, Math.round(B.d * 30) / 100); save(r, k, l, l, `Coin ${COINS[k][0]} coupé`); }
});
document.addEventListener('change', (e) => {
  const el = e.target, d = el.dataset; if (S.ro) return;
  if (d?.coinf) {
    const r = C.rooms[S.sel], [k, i] = d.coinf.split(':'), c = r && base(r)?.coins[k]; if (!c) return;
    const v = askLen(el, i === 'l' ? 'Longueur du biais' : 'Mesure du coin', .05, 50); if (v === null) return;
    const ok = i === 'l' ? setPan(r, k, v) : save(r, k, i === '0' ? v : c[0], i === '1' ? v : c[1], `Coin ${COINS[k][0]} modifié`); if (!ok) el.value = el.defaultValue;
  } else if (d?.panl !== undefined && S.v.k === 'side') {
    const p = panOf(S.v); if (!p) return; const v = askLen(el, 'Longueur', .05, 50); if (v === null) return;
    if (setPan(p.r, p.k, v)) { S.v = { k: 'room', id: p.r.id }; S.sel = p.r.id; import('./panels').then((m) => m.renderAll()); } else el.value = el.defaultValue;
  }
});
