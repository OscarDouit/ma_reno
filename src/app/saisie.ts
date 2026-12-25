// @ts-nocheck
/* Valeurs saisies : une valeur impossible n'est ni acceptée ni corrigée en silence (audit passe 4, Q54).
   L'ancienne valeur revient dans le champ et la raison s'affiche dessous. */
import { UNITS, fromU, toU, unit } from './state';

const nf = (x) => x.toLocaleString('fr-FR');
/** Longueur saisie, en mètres : { v } si elle est possible, sinon { txt, fix } avec la valeur probable si l'unité a été confondue (« 4,00 » pour 4 m). */
export function lenCheck(raw, what, lo, hi) {
  raw = String(raw ?? '').trim();
  const v = fromU(raw), n = (x) => `${nf(toU(x))} ${unit()}`;
  if (v >= lo - .0005 && v <= hi + .0005) return { v: Math.round(Math.min(hi, Math.max(lo, v)) * 1000) / 1000 };
  const x = parseFloat(raw.replace(/\s/g, '').replace(',', '.')), other = Object.keys(UNITS).filter((k) => k !== unit()).map((k) => x / UNITS[k].k).find((m) => m >= lo && m <= hi);
  return { txt: `${what} : ${raw ? '' : 'indiquez une valeur '}entre ${n(lo)} et ${n(hi)}.`, fix: other !== undefined ? toU(other) : null };
}

export const clearErr = () => document.querySelectorAll('.ferr').forEach((p) => { p._el?.removeAttribute('aria-describedby'); p.remove(); });
/** Remet l'ancienne valeur du champ et dit pourquoi, juste dessous. Renvoie null, pour quitter le gestionnaire. */
export function refuse(el, txt, fix = null) {
  clearErr();
  el.value = el.defaultValue;
  const p = document.createElement('p'); p.className = 'gmsg ferr'; p.id = 'ferr'; p.setAttribute('role', 'alert'); p._el = el;
  (el.closest('.fm-cq,.fg,.rfr,.dimr,.lv') || el.closest('label') || el).after(p);
  p.textContent = txt + (el.defaultValue ? ' L\'ancienne valeur est gardée.' : '');
  if (fix != null) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'lnk'; b.dataset.valfix = ''; b.textContent = `Vouliez-vous dire ${nf(fix)} ${unit()} ?`;
    b.onclick = () => { clearErr(); el.value = fix; el.focus(); el.dispatchEvent(new Event('change', { bubbles: true })); }; p.append(' ', b);
  }
  el.setAttribute('aria-describedby', 'ferr');
  // validé par Entrée : le champ garde la main
  setTimeout(() => { if (el.isConnected && document.activeElement === document.body) { el.focus(); el.select?.(); } }, 0);
  return null;
}
/** Longueur d'un champ de fiche, en mètres, ou null si elle est refusée (le message est alors affiché). */
export function askLen(el, what, lo, hi) {
  const r = lenCheck(el.value, what, lo, hi);
  return r.txt ? refuse(el, r.txt, r.fix) : r.v;
}
document.addEventListener('input', (e) => { if (document.getElementById('ferr') && e.target.matches?.('input,select,textarea')) clearErr(); });

/** Cotes d'une pièce : nom affiché, minimum et maximum, en mètres. */
export const ROOM_LEN = {
  w: ['Largeur', .5, 50], d: ['Profondeur', .5, 50], x: ['Position depuis la gauche', -200, 200], y: ['Position depuis le haut', -200, 200],
  hsp: ['Hauteur sous plafond', 1, 8], lo: ['Hauteur du muret', 0, 8], plafH: ['Hauteur du plafond', 1, 8],
};
