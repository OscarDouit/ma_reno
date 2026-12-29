// @ts-nocheck
/* « Noter une dépense » sur ordinateur et tablette (audit passe 4, Q62) : même parcours que le téléphone.
   Un paiement prévu du même montant est proposé à solder, sinon la dépense s'ajoute aux paiements de la tâche.
   L'artisan peut aussi s'en servir : la base accepte de lui une dépense déjà payée (migration 0008). */
import { C, CAP, S, esc, eur, fd, pd, tasks, uid, ymd } from './state';
import { V } from './vars';
import { canPay, prepare, savePay, withPast } from './pay';
import { toast } from './save';
import { voit } from './droits';

/** Saisie en cours, gardée ici : le panneau peut se redessiner. at : 'budget' ou la fiche d'une tâche. */
const D = { at: '', m: '', t: '', n: '', f: null, due: '', msg: '', busy: false };
const here = () => (S.v.k === 'task' ? S.v.id : 'budget');
const reset = () => Object.assign(D, { at: '', m: '', t: '', n: '', f: null, due: '', msg: '', busy: false });
const redraw = () => import('./panels').then((p) => p.sheet());
const amount = (s) => { const x = parseFloat(String(s).replace(/[\s€]/g, '').replace(',', '.')); return isFinite(x) ? Math.round(x * 100) / 100 : NaN; };
const byStart = (a, b) => pd(a.d) - pd(b.d);
const RANG = { doing: 0, todo: 1, done: 2 };
const list = () => tasks().filter(voit).sort((a, b) => (RANG[a.st] ?? 1) - (RANG[b.st] ?? 1) || byStart(a, b));

export const depButton = (cls = 'b p s') => (canPay() ? `<button class="${cls}" data-depnew aria-expanded="${D.at === here()}">Noter une dépense</button>` : '');

/** Question « C'est ce paiement ? », ou message d'erreur. */
function msgHtml() {
  const x = D.due && (C.tasks[D.t]?.pay || []).find((y) => y.id === D.due && !y.p);
  if (!x) return D.msg ? `<p class="bad">${esc(D.msg)}</p>` : '';
  return `<p><b>C'est « ${esc(x.n || 'Paiement')} » ?</b> ${eur(+x.m || 0)} prévus${x.d ? ' le ' + fd(pd(x.d)) : ''} pour cette tâche.</p><div class="row2"><button type="button" class="b p" data-depsolde="${esc(x.id)}">Oui, le solder</button><button type="button" class="b" data-depsolde="">Non, autre dépense</button></div>`;
}
export function depForm() {
  if (!canPay() || D.at !== here()) return '';
  const T = list(), fixed = S.v.k === 'task';
  if (!T.length) return `<section class="wcard depc" aria-label="Noter une dépense"><p class="note">Une dépense se rattache à une tâche. ${S.ro ? 'Le propriétaire ne vous en a pas encore confié.' : 'Créez d\'abord la tâche concernée.'}</p>${S.ro ? '' : '<button class="b p s" data-new>Nouvelle tâche</button>'}</section>`;
  if (fixed) D.t = S.v.id; else if (!C.tasks[D.t]) D.t = T[0].id;
  const grp = (st, n) => { const L = T.filter((t) => (t.st || 'todo') === st); return L.length ? `<optgroup label="${n}">${L.map((t) => `<option value="${esc(t.id)}"${t.id === D.t ? ' selected' : ''}>${esc(t.t || 'Tâche')}</option>`).join('')}</optgroup>` : ''; };
  // dans la fiche à droite, le titre et la croix sont ceux de la fiche
  const seul = S.art && !fixed;
  return `<section class="${seul ? 'wcard depc' : 'depc in'}" aria-label="Nouvelle dépense">${seul ? '<h3>Nouvelle dépense</h3>' : ''}<form data-depform novalidate>
   <div class="depg${seul ? '' : ' one'}"><label>Montant payé (€)<input class="f" id="dep-m" inputmode="decimal" autocomplete="off" placeholder="Ex. : 48,90" value="${esc(D.m)}"></label>
   ${fixed ? '' : `<label>Tâche<select class="f" id="dep-t" aria-label="Tâche">${grp('doing', 'En cours')}${grp('todo', 'À faire')}${grp('done', 'Terminées')}</select></label>`}
   <label>Note (facultatif)<input class="f" id="dep-n" maxlength="80" autocomplete="off" placeholder="Ex. : raccords, magasin de bricolage" value="${esc(D.n)}"></label>
   ${S.ro || !CAP.assets ? '' : `<label>Ticket ou facture (facultatif)<input class="f" id="dep-f" type="file" accept="image/*,application/pdf"><small id="dep-fn">${D.f ? '✓ ' + esc(D.f.name) : ''}</small></label>`}</div>
   <div class="depm" role="alert">${msgHtml()}</div>
   <div class="depa"><button type="submit" class="b p s"${D.busy ? ' disabled' : ''}>Enregistrer la dépense</button>${seul ? '<button type="button" class="b s" data-depx>Fermer</button>' : ''}</div>
   <p class="note">Notée payée aujourd'hui, dans les paiements de la tâche et le budget.${S.art ? ' Ensuite, seul le propriétaire peut la corriger.' : ''}</p></form></section>`;
}
/** Ferme la saisie sans redessiner. Vrai si elle était ouverte. */
export const fermerDepense = () => { const o = D.at === here(); if (o) { reset(); V.typing = null; } return o; };
const say = () => { const e = document.querySelector('.depm'); if (e) e.innerHTML = msgHtml(); };
/** Ferme le formulaire et rend le focus au bouton qui l'ouvre. */
function close() {
  reset(); document.activeElement?.blur?.(); V.typing = null;
  setTimeout(async () => { await redraw(); document.querySelector('[data-depnew]')?.focus({ preventScroll: true }); }, 0);
}
/** solde : identifiant du paiement prévu à solder, '' pour une autre dépense, undefined tant qu'on n'a pas répondu. */
async function send(solde) {
  if (D.busy) return;
  const m = amount(D.m), t = C.tasks[D.t]; D.due = '';
  const err = (x, id) => { D.msg = x; say(); document.getElementById(id)?.focus(); };
  if (!(m > 0)) return err('Indiquez le montant, par exemple 48,90.', 'dep-m');
  if (!t) return err('Choisissez la tâche concernée.', 'dep-t-sx');
  D.msg = '';
  const due = solde === undefined && (t.pay || []).filter((x) => !x.p && Math.abs((+x.m || 0) - m) <= Math.max(1, (+x.m || 0) * .02)).sort((a, b) => (a.d || '').localeCompare(b.d || ''))[0];
  if (due) { D.due = due.id; say(); document.querySelector('[data-depsolde]')?.focus(); return; }
  D.busy = true; say(); document.querySelector('[data-depform] [type=submit]')?.setAttribute('disabled', '');
  const tid = D.t, n = D.n.trim(), file = D.f; let pj = null, lost = false;
  if (file) try {
    const blob = await prepare(file), a = await CAP.assets.upload(blob);
    pj = { id: a.id, n: (blob === file ? file.name : file.name.replace(/\.[^.]+$/, '') + '.jpg').slice(0, 80), t: blob.type || file.type, z: blob.size };
  } catch (_) { lost = true; }
  // relue après l'envoi du fichier : l'autre personne a pu changer la tâche ou solder ce paiement
  const cur = C.tasks[tid], today = ymd(Date.now()), f = pj ? [pj] : [];
  if (!cur) { D.busy = false; D.t = ''; D.msg = 'Cette tâche vient d\'être supprimée : choisissez-en une autre.'; redraw(); return; }
  const prev = solde && (cur.pay || []).find((x) => x.id === solde && !x.p);
  if (solde && !prev) { D.busy = false; D.msg = 'Ce paiement vient d\'être réglé ou retiré. Vérifiez avant d\'enregistrer.'; redraw(); return; }
  const pay = prev ? cur.pay.map((x) => (x.id === solde ? { ...x, m, p: 1, pd: today, ...(pj ? { f: [...(x.f || []), pj] } : {}) } : x))
    : [...withPast(cur), { id: uid('p'), n: n || 'Dépense', m, d: today, p: 1, pd: today, ...(pj ? { f } : {}) }];
  close();
  savePay({ ...cur, pay }, `${prev ? 'Paiement soldé' : 'Dépense notée'} · ${eur(m)}`);
  if (lost) toast('La dépense est notée, mais le ticket n\'est pas parti : joignez-le depuis la fiche de la tâche.', false);
}

export function init() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-depnew],[data-depx],[data-depsolde]'); if (!b || !canPay()) return;
    if (b.dataset.depx !== undefined) close();
    else if (b.dataset.depsolde !== undefined) send(b.dataset.depsolde);
    else if (D.at === here()) document.getElementById('dep-m')?.focus();
    else { reset(); D.at = here(); redraw().then(() => { const i = document.getElementById('dep-m'); i?.scrollIntoView({ block: 'nearest' }); i?.focus(); }); }
  });
  const read = (e) => {
    const k = { 'dep-m': 'm', 'dep-n': 'n', 'dep-t': 't' }[e.target.id]; if (!k) return;
    if (D[k] === e.target.value) return;
    D[k] = e.target.value; if (k !== 'n') { D.due = D.msg = ''; say(); }
  };
  document.addEventListener('input', read);
  document.addEventListener('change', (e) => {
    read(e);
    if (e.target.id === 'dep-f') { D.f = e.target.files?.[0] || null; const o = document.getElementById('dep-fn'); if (o) o.textContent = D.f ? '✓ ' + D.f.name : ''; }
  });
  document.addEventListener('submit', (e) => { if (e.target.matches?.('[data-depform]')) { e.preventDefault(); send(); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && e.target.closest?.('[data-depform]')) { e.stopPropagation(); close(); } });
}
