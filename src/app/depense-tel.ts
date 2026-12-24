// @ts-nocheck
/* Téléphone : fiche d'une dépense ou d'un paiement prévu, et sa correction (audit passe 5, NT6). Chargée à part par phone.ts. */
import { $, C, S, esc, fd, pd, ymd } from './state';
import { TODAY } from './ref';
import { put, toast } from './save';
import { dropFiles, savePay, sync } from './pay';
import { dOu } from './retour';
import { fr } from './typo';
import { V } from './vars';
import { exact, fil, lotDot, montant, paiement, ranger, ticketName, upload } from './phone';

const jourLong = (s) => fd(pd(s), { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ');
// Correction en cours : seulement les champs touchés, pour ne pas effacer ce qu'un autre change en même temps.
let corr = null;
document.addEventListener('toggle', (e) => { if (e.target.matches?.('.pcorr')) corr = e.target.open ? corr || {} : null; }, true);
export function corrBack() {
  if (S.v.k !== 'ppay') { corr = null; return; }
  const i = corr?.f && document.querySelector('[data-ppform] input[type=file]');
  if (i && !i.files.length) { i.files = corr.f; ticketName(i); }
}
export function vPay(t, x) {
  const auj = ymd(TODAY), retard = !x.p && x.d && x.d < auj, F = x.f || [], jour = x.p ? x.pd : x.d, nom = x.p ? 'cette dépense' : 'ce paiement';
  const img = F.filter((f) => /^image\//.test(f.t)), doc = F.filter((f) => !img.includes(f));
  return `${fil(x.p ? 'Dépense' : 'Paiement', 'pdep')}
  <p class="kick">${x.p ? (x.pd ? 'Payé le ' + jourLong(x.pd) : 'Payé, sans date') : x.d ? `Prévu le ${jourLong(x.d)}${retard ? ' · <b class="pretard">en retard</b>' : ''}` : 'À payer, sans date'}</p><h2>${esc(x.n || (x.p ? 'Dépense' : 'Paiement'))}</h2>
  <p class="pmont">${exact(+x.m || 0)}</p>
  ${x.p || S.ro && !S.art ? '' : `<button class="b p w pbigbtn" data-ppaid="${esc(t.id)}|${esc(x.id)}">Marquer payé</button>`}
  <button class="pli" data-pgo="ptask" data-id="${esc(t.id)}"><b>${lotDot(t)}${esc(t.t || 'Tâche')}</b><small>Voir la tâche${t.a ? ' · ' + esc(t.a) : ''}</small></button>
  <h3>Ticket ou facture</h3>${F.length ? `<div class="ptick">${img.length ? `<div class="ppics">${img.map((f, i) => `<button class="ppic" data-pjopen="${esc(f.id)}" aria-label="Ouvrir le ticket${img.length > 1 ? ' ' + (i + 1) : ''}"><img alt="" data-blob="${esc(f.id)}"></button>`).join('')}</div>` : ''}${doc.map((f) => `<button class="pli" data-pjopen="${esc(f.id)}"><b>${esc(f.n || 'Document')}</b><small>Ouvrir le document</small></button>`).join('')}</div>` : '<p class="note">Aucun ticket joint.</p>'}
  ${S.art && x.p ? '<p class="note">Seul le propriétaire peut corriger une dépense déjà notée.</p>' : ''}
  ${S.ro ? '' : `<details class="add pcorr"${corr ? ' open' : ''}><summary>Corriger ${nom}</summary>
   <form class="pform" data-ppform>
    <label>Montant<input class="f pamount" name="m" inputmode="decimal" autocomplete="off" required value="${esc(corr?.m ?? String(Math.round(x.m * 100) % 100 ? (+x.m).toFixed(2) : +x.m || 0).replace('.', ','))}"></label>
    <label>Note<input class="f" name="n" maxlength="80" value="${esc(corr?.n ?? (x.n || ''))}"></label>
    <label>${x.p ? 'Payé le' : 'Prévu le'}<input class="f" name="d" type="date" value="${esc(corr?.d ?? (jour || ''))}"></label>
    <label class="pfile"><span aria-hidden="true">📷</span><span><b>${F.length ? 'Ajouter un autre ticket' : 'Photo du ticket'}</b><small>Facultatif</small></span><input type="file" name="f" accept="image/*,application/pdf" hidden></label>
    <p class="gmsg" role="alert" hidden></p>
    <button class="b p w pbigbtn" type="submit">Enregistrer</button>
    <button class="glink" type="button" data-ppdel>Supprimer ${nom}</button>
   </form></details>`}`;
}
export async function corriger(f) {
  const { id, m: pid } = S.v, d = { ...corr }, msg = f.querySelector('.gmsg');
  if (S.ro) return;
  const m = d.m === undefined ? null : montant(d.m);
  if (m !== null && !(m > 0)) { msg.textContent = 'Indiquez le montant.'; msg.hidden = false; f.m.focus(); return; }
  f.querySelector('[type=submit]').disabled = true;
  let pj = null;
  try { pj = d.f?.length ? await upload(d.f[0]) : null; } catch (_) { toast('Le ticket n\'a pas pu être gardé. Gardez-le, puis réessayez.', false); f.querySelector('[type=submit]').disabled = false; return; }
  const t = C.tasks[id], x = (t?.pay || []).find((y) => y.id === pid);
  if (!x) { toast('Cette dépense n\'existe plus.', false); return; }
  const n = { ...x };
  if (m !== null) n.m = Math.round(m * 100) / 100;
  if (d.n !== undefined) n.n = d.n.trim() || (x.p ? 'Dépense' : 'Paiement');
  if (d.d !== undefined) n[x.p ? 'pd' : 'd'] = d.d;
  if (pj) n.f = [...(x.f || []), pj];
  corr = null;
  document.activeElement?.blur?.();
  V.added = f.querySelector('[type=submit]'); // le panneau redessiné referme « Corriger » et oublie la saisie (panels.ts)
  if (Object.keys(d).length) savePay({ ...t, pay: t.pay.map((y) => (y.id === pid ? n : y)) }, `${x.p ? 'Dépense corrigée' : 'Paiement corrigé'} · ${exact(+n.m || 0)}`);
  import('./panels').then((p) => { p.sheet(); $('#sheet').scrollTop = 0; });
}
export function supprimer() {
  const { id, m: pid } = S.v, t = C.tasks[id], x = paiement(S.v);
  if (S.ro || !x || ((x.f || []).length && !confirm(fr(`Supprimer ${x.p ? 'cette dépense' : 'ce paiement'} et son ticket ?`)))) return;
  ranger(dOu()?.k === 'ptask' ? { k: 'ptask', id } : { k: 'pdep' }, x.p ? 'Dépense supprimée' : 'Paiement supprimé', () => put('tasks', sync({ ...t, pay: t.pay.filter((y) => y.id !== pid) })));
  dropFiles(x.f);
}
/** Champ touché dans « Corriger ». */
export const saisir = (k, v) => { corr = { ...corr, [k]: v }; };
