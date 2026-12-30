// @ts-nocheck
/* Le plan et les travaux se répondent (audit passe 5, NO7).
   - Fiche d'une pièce du plan : ses tâches, sur place.
   - Fiche d'une tâche : ses pièces allumées sur un petit plan ; un clic ouvre la pièce sur le plan, et le lien du haut
     de la pièce ramène à la tâche. */
import { C, S, end, esc, fd, levels, lvlName, pd, roomsOf, rpts, tasks } from './state';
import { LOTS, STL, TODAY } from './ref';
import { roT } from './droits';
import { liste } from './liste';
import { pl } from './typo';
import { lateTxt } from './etat';
import { restNote } from './pay';
import { V } from './vars';
import { reveal } from './plan';
import { defileur } from './zoom';

// ------------------------------------------------------------------ de la pièce à ses tâches
const VUES = 3; // au-delà, le reste se déplie : ce que l'on prévoit dans la pièce doit rester proche
export const tachesDe = (rid) => tasks().filter((t) => (t.rooms || []).includes(rid));
/** Une tâche sur deux lignes : son nom, puis sa date, en rouge si elle est en retard. Le métier et les pièces sont dans sa fiche. */
const ligne = (t) => {
  const tard = lateTxt(t), quand = t.st === 'done' ? 'Terminée' : t.st === 'doing' ? `Jusqu'au ${jour(end(t))}` : `Le ${jour(pd(t.d))}`;
  return `<div class="tk"><button class="tkb" data-task="${esc(t.id)}"><span class="tx"><b>${esc(t.t)}</b><small>${t.rep ? '<em class="grep">À reprendre</em> · ' : ''}${tard ? `<span class="late">${maj(tard)}</span>` : quand}</small></span></button><button class="st ${esc(t.st)}" data-cyc="${esc(t.id)}" aria-label="${esc(t.t)} : ${(STL[t.st] || '').toLowerCase()}. Changer l'état">${STL[t.st] || ''}</button></div>${V.justDone === t.id ? restNote(t) : ''}`;
};
const jour = (d) => fd(d, { day: 'numeric', month: 'short', ...(new Date(d).getFullYear() === new Date(TODAY).getFullYear() ? {} : { year: 'numeric' }) }), maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** Tâches d'une pièce, en haut de la partie « Travaux » de sa fiche : ce qui reste à faire d'abord. */
export function travauxPiece(r) {
  const T = tachesDe(r.id).sort((a, b) => (a.st === 'done') - (b.st === 'done') || pd(a.d) - pd(b.d)), n = T.length;
  if (!n && roT()) return '';
  const reste = n > VUES + 1 ? T.splice(VUES) : [], f = reste.filter((t) => t.st === 'done').length;
  return `<section class="ptrav" aria-label="Tâches de cette pièce">
   ${n ? liste(T.map(ligne)) : '<p class="note">Aucune tâche pour cette pièce.</p>'}
   ${reste.length ? `<details class="add"><summary>Voir les ${reste.length} autres${f ? `, dont ${pl(f, 'terminée')}` : ''}</summary>${liste(reste.map(ligne))}</details>` : ''}
   ${roT() ? '' : `<button class="fm-li" data-new="${esc(r.id)}" aria-label="Ajouter une tâche dans cette pièce"><i class="fm-lo" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></i><span>Ajouter une tâche</span></button>`}</section>`;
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
