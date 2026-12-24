// @ts-nocheck
/* « Ajouter une tâche », en bas de la frise (audit passe 4, Q39) : intitulé, durée, budget, Entrée, et on passe à la suivante.
   Le lot est deviné d'après l'intitulé et le début suit la tâche précédente ; les deux restent modifiables. */
import { C, S, esc, fd, pd, tasks, uid, ymd } from './state';
import { LOTS, TODAY } from './ref';
import { V } from './vars';
import { commit, put } from './save';
import { fin } from './liens';
import { devinerLot } from './devine';
import { roT } from './droits';

/* Le maître d'œuvre ajoute des tâches, mais ne fixe pas de budget (S.ro sans roT()). */
/** Saisie en cours, gardée ici : la frise peut se redessiner. lot et d restent vides tant que la personne ne les a pas choisis. */
const VIDE = { t: '', w: '2', b: '', d: '', lot: '', err: '', champ: '' };
const Q = { ...VIDE };
let derniere = null; // dernière tâche ajoutée ici

/** Tâche que la nouvelle suivra : la dernière ajoutée ici, sinon celle qui finit le plus tard. */
function precedente() {
  if (derniere && C.tasks[derniere]?.d) return C.tasks[derniere];
  return tasks().filter((t) => t.d && !t.rep).sort((a, b) => fin(a).localeCompare(fin(b))).at(-1) || null;
}
function debut() {
  const p = precedente(), auj = ymd(TODAY), f = p ? fin(p) : '';
  return f > auj ? { d: f, note: `Début proposé à la fin de « ${p.t} ».` } : { d: auj, note: 'Début proposé aujourd\'hui.' };
}
const lotDe = () => Q.lot || devinerLot(Q.t);

export function ligneAjout() {
  if (roT()) return '';
  const p = debut(), lot = lotDe(), bad = (k) => (Q.champ === k ? ' aria-invalid="true" aria-describedby="qa-err"' : '');
  return `<form class="qa" data-qa novalidate aria-labelledby="qa-h"><h3 id="qa-h">Ajouter une tâche</h3><div class="qag${S.ro ? ' qsb' : ''}">
   <label class="qat">Intitulé<input class="f" id="qa-t" maxlength="120" autocomplete="off" placeholder="Ex. : Peinture du séjour" value="${esc(Q.t)}"${bad('t')}></label>
   <label>Durée (semaines)<input class="f" id="qa-w" type="number" min="1" max="104" inputmode="numeric" value="${esc(Q.w)}"${bad('w')}></label>
   ${S.ro ? '' : `<label>Budget (€)<input class="f" id="qa-b" type="number" min="0" step="any" inputmode="decimal" placeholder="Facultatif" value="${esc(Q.b)}"${bad('b')}></label>`}
   <label>Début<input class="f" id="qa-d" type="date" value="${esc(Q.d || p.d)}"${bad('d')}></label>
   <label>Corps de métier<select class="f" id="qa-l" aria-label="Corps de métier">${Object.entries(LOTS).map(([k, l]) => `<option value="${k}"${k === lot ? ' selected' : ''}>${esc(l.n)}</option>`).join('')}</select></label>
   <button class="b p" type="submit">Ajouter</button></div>
   <p class="bad" id="qa-err" role="alert">${esc(Q.err)}</p>
   <p class="note">Entrée ajoute la tâche et passe à la suivante. ${Q.d ? '' : esc(p.note) + ' '}Le corps de métier est deviné d'après l'intitulé.</p></form>`;
}
const el = (id) => document.getElementById(id);
function refuser(champ, err) {
  Q.champ = champ; Q.err = err; el('qa-err').textContent = err;
  const i = el('qa-' + champ); i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', 'qa-err'); i.focus(); i.select?.();
}
function oublier() {
  if (!Q.champ) return; const i = el('qa-' + Q.champ); i?.removeAttribute('aria-invalid'); i?.removeAttribute('aria-describedby');
  Q.champ = Q.err = ''; if (el('qa-err')) el('qa-err').textContent = '';
}
document.addEventListener('input', (e) => {
  const i = e.target; if (!i.closest?.('[data-qa]')) return; oublier();
  const k = i.id.slice(3);
  if (k === 'l') { Q.lot = i.value; return; }
  Q[k] = i.value; if (k !== 't') return;
  const s = el('qa-l'), lot = lotDe();
  // l'écran suit la frappe ; « change » met à jour le bouton de la liste (sx.ts)
  if (s.value !== lot) { s.value = lot; s.dispatchEvent(new Event('change')); const b = s.nextElementSibling?.querySelector('span'); if (b) b.textContent = LOTS[lot].n; }
});
document.addEventListener('submit', (e) => {
  if (!e.target.matches?.('[data-qa]')) return; e.preventDefault(); if (roT()) return;
  const t = el('qa-t').value.trim(), w = +el('qa-w').value, b = +(el('qa-b')?.value ?? 0), d = el('qa-d').value, an = +d.slice(0, 4);
  oublier();
  if (!t) return refuser('t', 'Indiquez d\'abord le travail à faire.');
  if (!Number.isInteger(w) || w < 1 || w > 104) return refuser('w', 'Durée : un nombre entier de semaines, entre 1 et 104.');
  if (el('qa-b')?.validity.badInput || !(b >= 0)) return refuser('b', 'Budget : un montant en euros, ou rien.');
  if (!d || an < 1900 || an > 2100) return refuser('d', 'Date de début incomplète ou impossible.');
  const x = { id: uid('t'), t, lot: lotDe(), rooms: [], d, w, b, s: 0, st: 'todo', a: '' };
  Object.assign(Q, VIDE); derniere = x.id;
  V.typing = null; document.activeElement?.blur?.(); // rien n'est plus en cours de frappe : la frise peut se redessiner
  commit(`« ${t} » ajoutée · ${LOTS[x.lot].n} · ${fd(pd(d))} → ${fd(pd(fin(x)))}`, () => put('tasks', x));
  // après les dessins en attente (panels.ts), sinon le champ garderait l'ancien texte
  setTimeout(() => import('./panels').then((m) => {
    if (S.v.k !== 'planning') return; if (el('qa-t')?.value) m.sheet();
    el('qa-t')?.focus({ preventScroll: true }); document.querySelector('[data-qa]')?.scrollIntoView({ block: 'nearest' });
  }), 0);
});
