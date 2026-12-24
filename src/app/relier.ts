// @ts-nocheck
/* Le plan et les travaux se répondent (audit passe 5, NO7).
   - Fiche d'une pièce du plan : ses tâches, sur place.
   - Fiche d'une tâche : ses pièces allumées sur un petit plan ; un clic ouvre la pièce sur le plan, et le lien du haut
     de la pièce ramène à la tâche. */
import { C, S, esc, levels, lvlName, pd, roomsOf, rpts, tasks } from './state';
import { LOTS } from './ref';
import { roT } from './droits';
import { liste } from './liste';
import { pl } from './typo';
import { row } from './panels';
import { reveal } from './plan';
import { defileur } from './zoom';

// ------------------------------------------------------------------ de la pièce à ses tâches
const VUES = 3; // au-delà, le reste se déplie : la question « Que prévoyez-vous ? » doit rester proche
export const tachesDe = (rid) => tasks().filter((t) => (t.rooms || []).includes(rid));
/** Bloc « Travaux » de la fiche d'une pièce, sur le plan : ce qui reste à faire d'abord. */
export function travauxPiece(r) {
  const T = tachesDe(r.id).sort((a, b) => (a.st === 'done') - (b.st === 'done') || pd(a.d) - pd(b.d)), n = T.length, f = T.filter((t) => t.st === 'done').length;
  if (!n && roT()) return '';
  const L = T.map((t) => row(t)), reste = n > VUES + 1 ? L.splice(VUES) : [];
  return `<section class="ptrav" aria-labelledby="ptrav-t"><h3 id="ptrav-t">Travaux${n ? ` <small>· ${f} sur ${pl(n, 'tâche')} ${f > 1 ? 'terminées' : 'terminée'}</small>` : ''}</h3>
   ${n ? `<div class="prog" aria-hidden="true"><i style="width:${f / n * 100}%"></i></div>${liste(L)}` : '<p class="note">Aucune tâche pour cette pièce.</p>'}
   ${reste.length ? `<details class="add"><summary>Voir les ${reste.length} autres tâches</summary>${liste(reste)}</details>` : ''}
   ${roT() ? '' : `<button class="b s" data-new="${esc(r.id)}" aria-label="Ajouter une tâche dans cette pièce">Ajouter une tâche</button>`}</section>`;
}

// ------------------------------------------------------------------ de la tâche à ses pièces
/** Petit plan d'un niveau : les pièces de la tâche sont allumées et mènent au plan. */
function miniPlan(l, dedans) {
  const P = roomsOf(l.id).map((r) => ({ r, p: rpts(r) })), Q = P.flatMap((o) => o.p), xs = Q.map((q) => q[0]), ys = Q.map((q) => q[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1, h = Math.max(...ys) - y0 || 1, m = Math.max(w, h) * .05;
  return `<figure><svg viewBox="${x0 - m} ${y0 - m} ${w + 2 * m} ${h + 2 * m}" aria-hidden="true">${P.map(({ r, p }) => { const on = dedans.has(r.id); return `<polygon points="${p.map((q) => q.join(',')).join(' ')}" stroke-width="${Math.max(w, h) / 80}" class="${on ? 'on' : r.type === 'exterieur' ? 'ext' : ''}"${on ? ` data-surplan="${esc(r.id)}"` : ''}><title>${esc(r.n)}</title></polygon>`; }).join('')}</svg><figcaption>${esc(l.n)}</figcaption></figure>`;
}
/** Pièces d'une tâche, en haut de sa fiche. Rien si la tâche n'en a pas. */
export function piecesTache(t) {
  const dedans = new Set((t.rooms || []).filter((id) => C.rooms[id])); if (!dedans.size) return '';
  const L = levels().filter((l) => roomsOf(l.id).some((r) => dedans.has(r.id))).reverse(), R = L.flatMap((l) => roomsOf(l.id).filter((r) => dedans.has(r.id)));
  // deux pièces du même nom : le niveau les distingue
  const nom = (r) => esc(r.n) + (R.some((x) => x !== r && x.n === r.n) ? ` <small>${esc(lvlName(r.lvl))}</small>` : '');
  return `<section class="tpie" style="--c:${(LOTS[t.lot] || LOTS.autre).c}" aria-label="Pièces de cette tâche"><div class="tpv">${L.map((l) => miniPlan(l, dedans)).join('')}</div>
   <div class="tpn">${R.map((r) => `<button data-surplan="${esc(r.id)}" aria-label="Voir sur le plan : ${esc(r.n)}, ${esc(lvlName(r.lvl))}">${nom(r)}<span aria-hidden="true">›</span></button>`).join('')}</div></section>`;
}
/** Ouvre une pièce sur le plan. Depuis une tâche, la pièce sait y revenir. */
export async function ouvrirPiece(id) {
  // chargé ici : ce module lit la page dès l'import, ce que les tests unitaires n'ont pas
  const { ouvrir } = await import('./retour-bureau');
  const r = C.rooms[id], v = S.v; if (!r) return;
  ouvrir({ mode: 'plan', sec: 'plan', layer: 'archi', lvl: r.lvl, v: { k: 'room', id, ...(v.k === 'task' ? { from: { k: 'task', id: v.id } } : {}) } });
  defileur().scrollTop = 0; reveal([r]);
}
/** Tâche d'où l'on a ouvert cette pièce, si elle existe encore. */
export const tacheDOu = (v = S.v) => (v.k === 'room' && v.from?.k === 'task' && C.tasks[v.from.id]) || null;

document.addEventListener('click', (e) => { const b = e.target.closest?.('#sc [data-surplan]'); if (b) ouvrirPiece(b.dataset.surplan); });
