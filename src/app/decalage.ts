// @ts-nocheck
/* Planning vivant (audit passe 4, Q37 et Q38).
   - Changer une date ou une durée enregistre cette tâche seule, puis propose de décaler ce qui la suit. Rien d'autre ne
     bouge sans « Décaler la suite », et une seule annulation remet tout. Le calcul est dans liens.ts.
   - Frise : glisser une barre la déplace, son bord droit change la durée ; flèches, + et − au clavier ; Échap renonce. */
import { C, S, end, esc, fd, pd, tasks, ymd } from './state';
import { DAY } from './ref';
import { commit, hist, put } from './save';
import { roT } from './droits';
import { sheet } from './panels';
import { V } from './vars';
import { same } from './fusion';
import { avantElle, fin, possibles, suite, tropTot } from './liens';

const jm = (s) => fd(pd(s));
const nb = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
const nom = (id) => `« ${C.tasks[id]?.t || 'Tâche'} »`;
const champs = (t) => ({ d: t.d, w: t.w, after: t.after || null });

// ------------------------------------------------------------------ proposition de décalage
V.suite = null; // { id, av : dates et liens d'avant, ap : ceux d'après, h : entrée d'historique du changement }
const calcul = (id, av, ap) => suite(tasks().map((x) => (x.id === id ? { ...x, ...av } : x)), id, { d: ap.d, w: ap.w, ...(same(av.after, ap.after) ? {} : { after: ap.after }) });
/** Tâches à décaler, tant que la question attend une réponse. Recalculé à chaque dessin : un changement annulé, ou venu de l'autre personne, compte. */
export function reports() {
  const s = V.suite, t = s && C.tasks[s.id]; if (!t || roT() || !same(champs(t), s.ap)) return [];
  return calcul(s.id, s.av, s.ap);
}
/** Change les dates, la durée ou les liens d'une tâche, puis propose de décaler la suite. */
export function changer(id, c, msg) {
  const t = C.tasks[id]; if (!t || roT()) return;
  const s = V.suite, av = s && s.id === id && reports().length ? s.av : champs(t), neuf = { ...t, ...c }, ap = champs(neuf), n = calcul(id, av, ap).length;
  V.suite = n ? { id, av, ap, h: null } : null;
  commit(msg + (n ? ` · ${n > 1 ? n + ' tâches' : 'une tâche'} à décaler ?` : ''), () => put('tasks', neuf));
  if (V.suite) { V.suite.h = hist.at(-1); setTimeout(() => document.querySelector('.wpage>.suite') && ligne(id)?.scrollIntoView({ block: 'nearest' }), 60); }
}
function repondre(oui) {
  const s = V.suite, L = reports(); V.suite = null; if (!s) return;
  if (!oui || !L.length) sheet();
  else {
    // même entrée d'historique que le changement d'origine : « Annuler » remet tout d'un coup
    const h = s.h && hist.at(-1) === s.h ? s.h : null; if (h) { h.g = h.g || 'suite'; h.at = Date.now(); }
    const fait = L.length > 1 ? `${L.length} tâches décalées` : `${nom(L[0].id)} décalée`;
    commit(`${fait} · fin du chantier le ${jm(bout(L))}`, () => { for (const x of L) put('tasks', { ...C.tasks[x.id], d: x.d }); }, h ? { g: h.g } : {});
  }
  ligne(s.id)?.focus({ preventScroll: true });
}
/** Dernier jour du chantier, avec ou sans les décalages. */
const bout = (L) => tasks().filter((t) => t.d).map((t) => fin({ ...t, d: L.find((x) => x.id === t.id)?.d || t.d })).sort().at(-1);

/** Question « Décaler la suite ? » : dans la fiche de la tâche (id), ou sous la frise. */
export function blocSuite(id = null) {
  const L = reports(), s = V.suite; if (!L.length || id && s.id !== id) return '';
  const t = C.tasks[s.id], n = L.length, retard = Math.round((pd(fin(t)) - pd(fin({ ...t, ...s.av }))) / DAY), a = bout([]), b = bout(L);
  const pourquoi = L[0].id === s.id ? `${nom(s.id)} commence avant la fin de ce qu'elle attend.` : `${nom(s.id)} finit maintenant le ${jm(fin(t))}, ${nb(retard, 'jour')} plus tard.`;
  const paie = L.some((x) => (C.tasks[x.id].pay || []).some((p) => !p.p && p.d));
  return `<section class="suite" id="suite" aria-labelledby="suite-t" aria-describedby="suite-d"><h3 id="suite-t" tabindex="-1">Décaler la suite ?</h3>
   <p id="suite-d">${esc(pourquoi)} ${n > 1 ? `${n} tâches seraient décalées` : 'Une tâche serait décalée'} :</p>
   <ul${n > 4 ? ' tabindex="0" aria-label="Tâches à décaler"' : ''}>${L.map((x) => `<li><span>${esc(C.tasks[x.id].t)}</span><span>${jm(C.tasks[x.id].d)} → <b>${jm(x.d)}</b></span></li>`).join('')}</ul>
   <p class="note">${a === b ? `La fin du chantier reste le ${jm(a)}.` : `Fin du chantier : ${jm(a)} → ${jm(b)}.`}${paie ? ' Les dates de paiement ne changent pas.' : ''}</p>
   <div class="suiteb"><button class="b p" data-suiteok>Décaler la suite</button><button class="b" data-suiteno>Garder les dates</button></div></section>`;
}
/** Le nom d'une tâche attendue l'ouvre (audit passe 5, NO7). */
const ouvrirLien = (p) => `<button class="lienn" data-task="${esc(p)}">${esc(C.tasks[p].t)}</button>`;
/** « Commence après » dans la fiche : liens choisis, ou proposés d'après les lots. */
export function blocLiens(t) {
  if (t.st === 'done' || !t.d) return '';
  const T = tasks(), P = avantElle(T, t.id), pris = Array.isArray(t.after);
  if (roT()) return P.length ? `<h3 class="lienh">Commence après</h3><div class="liensl">${P.map(ouvrirLien).join('')}</div>` : '';
  const reste = possibles(T, t.id).filter((p) => !P.includes(p)).sort((x, y) => pd(C.tasks[x].d) - pd(C.tasks[y].d));
  return `<h3 class="lienh">Commence après</h3>
  ${P.length ? `<div class="liens">${P.map((p) => `<span class="lien">${ouvrirLien(p)}<button data-liendel="${esc(p)}" aria-label="Ne plus attendre ${esc(nom(p))}" title="Ne plus attendre cette tâche">×</button></span>`).join('')}</div>` : ''}
  <p class="note">${pris ? (P.length ? 'Si l\'une d\'elles prend du retard, nous vous proposerons de décaler celle-ci.' : 'Cette tâche n\'attend aucune autre.') + ' <button class="lnk" data-lienauto>Reprendre l\'ordre habituel</button>' : P.length ? 'Proposé d\'après l\'ordre habituel du chantier et les dates. Si l\'une d\'elles prend du retard, nous vous proposerons de décaler celle-ci.' : 'Aucune tâche d\'un corps de métier précédent ne finit avant celle-ci.'}</p>
  ${reste.length ? `<label class="lienadd"><span>Attendre une autre tâche</span><select class="f" data-lien><option value="">Choisir une tâche</option>${reste.map((p) => `<option value="${esc(p)}">${esc(C.tasks[p].t)}</option>`).join('')}</select></label>` : ''}`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-suiteok],[data-suiteno],[data-liendel],[data-lienauto]'); if (!b) return; const d = b.dataset, id = S.v.id;
  if (d.suiteok !== undefined) repondre(true);
  else if (d.suiteno !== undefined) repondre(false);
  else if (d.liendel) changer(id, { after: avantElle(tasks(), id).filter((p) => p !== d.liendel) }, 'Lien retiré');
  else changer(id, { after: null }, 'Ordre habituel repris');
});
document.addEventListener('change', (e) => {
  const el = e.target, id = S.v.id; if (el.dataset?.lien === undefined || !el.value || S.v.k !== 'task' || !C.tasks[id]) return;
  if (possibles(tasks(), id).includes(el.value)) changer(id, { after: [...avantElle(tasks(), id), el.value] }, `Après ${nom(el.value)}`);
});

// ------------------------------------------------------------------ gestes sur la frise
let G = null; // geste en cours : { id, k : au clavier, bord, x0, d0, w0, d, w, on }
let avale = false; // le clic qui suit un geste n'ouvre pas la fiche
const ligne = (id) => document.querySelector(`.gtr[data-task="${CSS.escape(id)}"]`);
const plus = (d, n) => { const x = new Date(pd(d)); x.setDate(x.getDate() + n); return ymd(x); };
const sem = (w) => Math.min(104, Math.max(1, w));
/** La tâche telle que le geste la montre (la frise peut se redessiner pendant un geste au clavier). */
export const montree = (t) => (G && G.id === t.id ? { ...t, d: G.d, w: G.w } : t);
/** Place future d'une tâche que l'on propose de décaler. */
export const fantome = (t, d, pc) => { const x = pc(pd(d)); return `<i class="gfut" style="left:${x}%;width:${Math.max(.8, pc(end({ ...t, d })) - x)}%"></i>`; };

const bulle = document.createElement('div'); bulle.id = 'gbulle'; bulle.setAttribute('role', 'status'); document.body.append(bulle);
function montrer() {
  const r = ligne(G.id), g = r?.closest('.gantt'), i = r?.querySelector('.gb'); if (!i) return;
  const a = +g.dataset.a, b = +g.dataset.b, pc = (t) => (t - a) / (b - a) * 100, t = montree(C.tasks[G.id]), x = pc(pd(t.d));
  r.classList.add('drag'); i.style.left = x + '%'; i.style.width = Math.max(.8, pc(end(t)) - x) + '%';
  g.querySelectorAll('.gfut').forEach((f) => f.remove());
  for (const m of suite(tasks(), G.id, { d: G.d, w: G.w })) ligne(m.id)?.querySelector('.gtk').insertAdjacentHTML('beforeend', fantome(C.tasks[m.id], m.d, pc));
  bulle.setAttribute('aria-live', G.k ? 'polite' : 'off');
  bulle.textContent = `${jm(G.d)} → ${jm(fin(t))} · ${nb(G.w, 'semaine')}${G.k ? ' · Entrée pour valider, Échap pour renoncer' : ''}`;
  const q = i.getBoundingClientRect(), k = r.querySelector('.gtk').getBoundingClientRect(), w = bulle.offsetWidth;
  bulle.style.left = Math.max(8, Math.min(innerWidth - w - 8, Math.max(k.left, q.left))) + 'px'; bulle.style.top = Math.max(8, q.top - bulle.offsetHeight - 6) + 'px';
}
/** Fin du geste. oui : enregistrer ; sinon la barre reprend sa place. */
function finir(oui) {
  const g = G; if (!g) return; const t = C.tasks[g.id], bouge = g.d !== g.d0, dure = g.w !== g.w0;
  if (!oui || !t || roT() || !bouge && !dure) { if (t) { G.d = t.d; G.w = t.w; montrer(); } G = null; ranger(); if (V.suite) sheet(); return; }
  G = null; ranger();
  const tot = bouge ? tropTot(tasks(), g.id, g.d) : [];
  changer(g.id, { ...(bouge ? { d: g.d } : {}), ...(dure ? { w: g.w } : {}) }, (bouge && dure ? 'Dates et durée modifiées' : bouge ? `Tâche déplacée au ${jm(g.d)}` : `Durée : ${nb(g.w, 'semaine')}`) + (tot.length ? ` · commence avant la fin de ${nom(tot[0])}` : ''));
}
function ranger() { bulle.textContent = ''; document.body.classList.remove('gdrag'); document.querySelectorAll('.gtr.drag').forEach((r) => r.classList.remove('drag')); document.querySelectorAll('.gantt .gfut').forEach((f) => f.remove()); }
const saisir = (r, x) => { const t = C.tasks[r.dataset.task]; return t && t.d ? { id: t.id, d0: t.d, w0: +t.w || 1, d: t.d, w: +t.w || 1, ...x } : null; };

document.addEventListener('pointerdown', (e) => {
  const i = e.target.closest?.('.gtr .gb'); if (!e.isPrimary) { if (G && !G.k) { avale = true; finir(false); } return; }
  avale = false; if (!i || roT() || e.button) return;
  if (G) finir(true);
  G = saisir(i.closest('.gtr'), { bord: !!e.target.closest('.gbe'), x0: e.clientX });
});
document.addEventListener('pointermove', (e) => {
  if (!G || G.k || !e.isPrimary) return; const r = ligne(G.id), dx = e.clientX - G.x0; if (!r) return;
  if (!G.on) { if (Math.abs(dx) < (e.pointerType === 'mouse' ? 4 : 8)) return; G.on = true; document.body.classList.add('gdrag'); try { r.setPointerCapture(e.pointerId); } catch (_) { /* pointeur déjà relâché */ } }
  const g = r.closest('.gantt'), jours = dx / r.querySelector('.gtk').clientWidth * (g.dataset.b - g.dataset.a) / DAY;
  if (G.bord) G.w = sem(G.w0 + Math.round(jours / 7)); else G.d = plus(G.d0, Math.round(jours));
  montrer();
});
document.addEventListener('pointerup', (e) => {
  if (!e.isPrimary) return;
  if (G && !G.k) { if (G.on) { avale = true; finir(true); } else G = null; }
  if (avale) setTimeout(() => { avale = false; }, 50);
});
document.addEventListener('pointercancel', () => { if (G && !G.k) finir(false); });
document.addEventListener('click', (e) => {
  const r = e.target.closest?.('.gtr');
  if (r && avale) { e.preventDefault(); e.stopPropagation(); avale = false; return; }
  // Entrée ou Espace pendant un geste au clavier : valider, au lieu d'ouvrir la fiche
  if (r && G?.k && G.id === r.dataset.task) { e.preventDefault(); e.stopPropagation(); finir(true); (document.getElementById('suite-t') || ligne(r.dataset.task))?.focus(); }
}, true);
document.addEventListener('keydown', (e) => {
  const stop = () => { e.preventDefault(); e.stopPropagation(); }, mod = e.ctrlKey || e.metaKey;
  if (G && (e.key === 'Escape' || mod && e.key.toLowerCase() === 'z')) { stop(); if (!G.k) avale = true; finir(false); return; }
  if (e.key === 'Escape' && e.target.closest?.('#suite')) { stop(); repondre(false); return; }
  if (!e.target.matches?.('.gtr') || roT() || mod || e.altKey) return;
  const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key], w = { '+': 1, '=': 1, '-': -1 }[e.key]; if (!n && !w) return;
  stop(); if (G && !G.k) return;
  if (G && G.id !== e.target.dataset.task) finir(true);
  G = G || saisir(e.target, { k: true }); if (!G) return;
  if (n) G.d = plus(G.d, n * (e.shiftKey ? 7 : 1)); else G.w = sem(G.w + w);
  montrer();
}, true);
// quitter la barre valide le geste au clavier : rien ne se perd (un simple redessin garde le focus sur la même barre)
document.addEventListener('focusout', () => { if (G?.k) setTimeout(() => { if (G?.k && document.activeElement !== ligne(G.id)) finir(true); }, 0); });
