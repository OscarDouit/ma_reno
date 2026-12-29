// @ts-nocheck
/* Devis et paiements, rattachés aux tâches.
   t.dv  : devis reçus [{ id, a (artisan), m (montant TTC), d (reçu le), v (valable jusqu'au), ok (retenu) }]
   t.pay : échéancier [{ id, n (libellé), m, d (échéance), p (payé), pd (payé le) }]
   Le devis retenu fixe le budget prévu (t.b) et l'artisan (t.a) ; la somme des paiements faits donne t.s.
   b et s restent écrits sur la tâche : l'accueil (côté base) et le reste de l'app les lisent. */
import { C, CAP, S, esc, eur, fd, meta, pd, tasks, uid, ymd, end } from './state';
import { assetLoad } from '../platform/platform';
import { LOTS } from './ref';
import { commit, hist, histUi, put, toast } from './save';
import { init as initDep, depButton, depForm } from './depense';
import { agendaPaiements, agendaTache } from './planning-export';
import { fr } from './typo';
import { liste } from './liste';
import { tip } from './gloss';

const today = () => ymd(Date.now());
const num = v => { const x = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return isFinite(x) ? Math.round(x * 100) / 100 : NaN };
export const retained = t => (t.dv || []).find(x => x.ok) || null;
export const paidSum = t => (t.pay || []).filter(x => x.p).reduce((a, x) => a + (+x.m || 0), 0);
export const planned = t => (t.pay || []).reduce((a, x) => a + (+x.m || 0), 0);
/** Ce qui reste à régler sur une tâche (devis retenu ou budget prévu, moins le payé). */
export const restDue = t => { const r = retained(t); return Math.max(0, Math.round(((r ? +r.m || 0 : +t.b || 0) - ((t.pay || []).length ? paidSum(t) : +t.s || 0)) * 100) / 100) };
/** Tâche terminée mais pas réglée : on le dit et on propose de noter le paiement, sans jamais le faire seul (audit passe 4, Q7). */
export function restNote(t) {
  const r = t.st === 'done' && !S.ro ? restDue(t) : 0; if (!r) return '';
  return `<p class="banner restn"><span>Travail terminé. Reste <b>${eur(r)}</b> à régler.</span><button class="b s" data-tpayrest="${esc(t.id)}">Noter le paiement</button></p>`;
}
/** « Noter le paiement » : s'il reste plusieurs paiements prévus, on y mène ; sinon le reste est noté payé aujourd'hui. */
function payRest(t) {
  const r = restDue(t), due = (t.pay || []).filter(x => !x.p); if (!r) return;
  if (due.length > 1 || due.length && Math.abs(due[0].m - r) > .01) {
    if (S.v.k !== 'task' || S.v.id !== t.id) { S.v = { k: 'task', id: t.id, from: { ...S.v } }; import('./panels').then(m => { m.sheet(); first() }) } else first();
    return;
  }
  const pay = due.length ? t.pay.map(x => x.p ? x : { ...x, p: 1, pd: today() }) : [...withPast(t), { id: uid('p'), n: 'Paiement', m: r, d: today(), p: 1, pd: today() }];
  save({ ...t, pay }, `Payé : ${eur(r)}`);
  function first() { const b = document.querySelector('.pays .pck[aria-pressed=false]'); if (!b) return; b.closest('.pay').scrollIntoView({ block: 'center' }); b.focus({ preventScroll: true }); toast('Cochez les paiements réglés', false) }
}
/** Recalcule budget prévu, payé et artisan d'après devis et paiements. */
export function sync(t) {
  const n = { ...t }, r = retained(n);
  if (r) { n.b = +r.m || 0; if (r.a) n.a = r.a }
  if ((n.pay || []).length) n.s = paidSum(n);
  return n;
}
const save = (t, msg) => commit(msg, () => put('tasks', sync(t)));
/** Peut noter un paiement : tous sauf le lecteur. La base l'accepte aussi de l'artisan (audit passe 4, Q62). */
export const canPay = () => !S.ro || !!S.art;
/** Enregistre un paiement fait. De l'artisan, la base n'accepte ni autre champ, ni retour en arrière : pas d'« Annuler ». */
export function savePay(t, msg) {
  if (!S.art) { save(t, msg); return }
  commit(msg, () => put('tasks', { ...t, s: paidSum(t) }));
  hist.pop(); histUi(); document.getElementById('undo').hidden = true;
}
/** Paiements de la tâche ; un « déjà payé » noté sans détail devient une ligne, sinon le total repartirait de zéro. */
export const withPast = t => (t.pay || []).length || !(+t.s > 0) ? [...(t.pay || [])] : [{ id: uid('p'), n: 'Déjà payé', m: +t.s, d: '', p: 1, pd: '' }];
/** De quel paiement parle un bouton : « Solde, 3 500 €, prévu le 1 févr. 2027 » (audit passe 4, Q27). */
const payName = x => `${x.n || 'Paiement'}, ${eur(+x.m || 0)}${x.d ? ', prévu le ' + fdl(x.d) : ''}`;
const fdl = s => s ? fd(pd(s), { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

// ------------------------------------------------------------------ pièces jointes (devis, factures)
const CLIP = '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M10.5 4.5 5.6 9.4a1.4 1.4 0 0 0 2 2l5-5a2.8 2.8 0 0 0-4-4l-5.2 5.2a4.2 4.2 0 0 0 6 6L13 10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
const kb = z => z > 1e6 ? (z / 1e6).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(z / 1e3)) + ' Ko';
/** Liste des fichiers d'un devis (k = 'dv') ou d'un paiement (k = 'pay'), avec bouton pour en joindre. */
function files(t, k, x, lbl) {
  const ro = S.ro || !CAP.assets, fs = x.f || [];
  return `<div class="pjs">${fs.map(f => `<span class="pj"><button class="pjo" data-pjopen="${esc(f.id)}" title="Ouvrir ${esc(f.n)}">${CLIP}<span>${esc(f.n)}</span><small>${kb(f.z || 0)}</small></button>${ro ? '' : `<button class="px" data-pjdel="${esc(k + '|' + x.id + '|' + f.id)}" title="Retirer ce fichier" aria-label="Retirer ${esc(f.n)}">×</button>`}</span>`).join('')}${ro ? '' : `<label class="pja">${CLIP}<span>${fs.length ? 'Ajouter' : lbl}</span><input type="file" accept="application/pdf,image/*" data-pjadd="${esc(k + '|' + x.id)}" hidden></label>`}</div>`;
}
/** Image allégée (photo de téléphone) ; PDF et petites images inchangés. */
export async function prepare(file) {
  if (!/^image\//.test(file.type) || file.size < 1.2e6 || file.type === 'image/gif') return file;
  try {
    const u = URL.createObjectURL(file), im = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = u });
    const k = Math.min(1, 2200 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .82)); return b && b.size < file.size ? b : file;
  } catch (_) { return file }
}
async function attach(tid, k, id, file) {
  if (!file) return; if (!CAP.assets) { toast('Les pièces jointes ne sont pas disponibles ici. Le reste de la tâche fonctionne normalement.', false); return }
  if (!/^image\/|application\/pdf/.test(file.type) && !/\.pdf$/i.test(file.name)) { toast('Joignez un PDF ou une photo', false); return }
  const blob = await prepare(file); if (blob.size > 20e6) { toast('Ce fichier est trop lourd (20 Mo maximum). Joignez plutôt une photo du document.', false); return }
  toast('Envoi du fichier…', false);
  let a; try { a = await CAP.assets.upload(blob) } catch (e) { toast(e && e.code === 'too_large' ? 'Ce fichier est trop lourd (20 Mo maximum). Joignez plutôt une photo du document.' : 'Le fichier n\'est pas parti. Vérifiez votre connexion, puis joignez-le à nouveau.', false); return }
  const t = C.tasks[tid]; if (!t) return;
  const n = blob === file ? file.name : file.name.replace(/\.[^.]+$/, '') + '.jpg', f = { id: a.id, n: n.slice(0, 80), t: blob.type || file.type, z: blob.size };
  save({ ...t, [k]: (t[k] || []).map(x => x.id === id ? { ...x, f: [...(x.f || []), f] } : x) }, 'Fichier joint');
}
export const dropFiles = fs => { for (const f of fs || []) CAP.assets && CAP.assets.delete(f.id).catch(() => {}) };
async function openFile(id) {
  const w = window.open('', '_blank');
  try { const u = await assetLoad('/_blob/' + id); if (w) w.location.href = u; else location.assign(u) }
  catch (_) { if (w) w.close(); toast('Ce fichier ne s\'ouvre pas. Vérifiez votre connexion, puis réessayez.', false) }
}

// ------------------------------------------------------------------ fiche tâche
export function taskBlocks(t) {
  const ro = S.ro ? ' disabled' : '', dv = t.dv || [], pay = (t.pay || []).slice().sort((a, b) => (a.d || '').localeCompare(b.d || '')), r = retained(t);
  const lo = dv.length ? Math.min(...dv.map(x => +x.m || 0)) : 0, td = today();
  const T0 = r ? +r.m || 0 : +t.b || 0, P0 = (t.pay || []).length ? paidSum(t) : +t.s || 0;
  let h = agendaTache(t) + (T0 || P0 ? `<div class="facts f3 tsum"><div><b>${eur(T0)}</b><span>Prévu</span></div><div><b>${eur(P0)}</b><span>Payé</span></div><div><b>${eur(Math.max(0, T0 - P0))}</b><span>Reste</span></div></div>` : '');
  h += `<h3 style="font-size:16px">Devis</h3>`;
  if (dv.length) h += `<div class="dvg">${dv.map(x => {
    const exp = x.v && x.v < td && !x.ok;
    return `<div class="pdv${x.ok ? ' on' : ''}"><button class="dvr${x.ok ? ' on' : ''}" data-tdvok="${esc(x.id)}" aria-pressed="${!!x.ok}"${ro}><span class="ck"></span><span class="n">${esc(x.a || 'Artisan')}<small>${dv.length > 1 ? (+x.m === lo ? 'Le moins cher' : '+' + eur(x.m - lo)) + ' · ' : ''}reçu ${fdl(x.d)}${x.v ? ` · ${exp ? 'expiré' : 'valable'} jusqu'au ${fdl(x.v)}` : ''}</small></span><span class="m">${eur(x.m)}</span></button><button class="px" data-tdvdel="${esc(x.id)}" title="Supprimer ce devis" aria-label="Supprimer le devis : ${esc(x.a || 'Artisan')}, ${eur(x.m)}"${ro}>×</button></div>${files(t, 'dv', x, 'Joindre le devis')}` }).join('')}</div>
  <p class="note">${r ? `Devis retenu : ${esc(r.a)}. Le budget prévu de la tâche suit son montant.` : 'Touchez un devis pour le retenir : il fixera le budget prévu et l\'artisan.'}</p>`;
  else h += `<p class="note">Aucun devis. Ajoutez ceux que vous recevez pour les comparer.</p>`;
  if (!S.ro) h += `<details class="add"><summary>Ajouter un devis</summary><div class="fg"><label class="full">Artisan<input class="f" id="tdv-a" placeholder="Nom de l'entreprise" value="${dv.length ? '' : esc(t.a || '')}"></label><label>Montant TTC (€)<input class="f" id="tdv-m" type="number" min="0" step="any" inputmode="decimal"></label><label>Reçu le<input class="f" id="tdv-d" type="date" value="${td}"></label><label>Valable jusqu'au<input class="f" id="tdv-v" type="date"></label>${CAP.assets ? '<label class="full">Devis en PDF ou photo (facultatif)<input class="f" id="tdv-f" type="file" accept="application/pdf,image/*"></label>' : ''}</div><button class="b s" data-tdvadd style="margin-top:10px">Ajouter le devis</button></details>`;
  // paiements
  const tot = r ? +r.m || 0 : +t.b || 0, ps = paidSum(t), pl = planned(t);
  h += `<h3 style="font-size:16px">Paiements</h3>`;
  if (pay.length) {
    h += `${liste(pay.map((x, i) => { const late = !x.p && x.d && x.d < td; return `<div class="pay pe${x.p ? ' ok' : ''}${late ? ' late' : ''}"><button class="pck" data-tpaytog="${esc(t.id + '|' + x.id)}" aria-pressed="${!!x.p}" title="${x.p ? 'Payé' : 'Marquer comme payé'}" aria-label="${x.p ? 'Payé' : 'Marquer comme payé'} : ${esc(payName(x))}"${S.art && !x.p ? '' : ro}></button><input class="f pn" data-tpf="${esc(x.id)}|n" value="${esc(x.n || '')}" aria-label="Libellé du paiement ${i + 1}"${ro}><button class="px" data-tpaydel="${esc(x.id)}" title="Supprimer ce paiement" aria-label="Supprimer : ${esc(payName(x))}"${ro}>×</button><small class="ps">${x.p ? 'Payé le ' + fdl(x.pd || x.d) + ' · échéance' : late ? 'En retard · échéance' : 'Échéance'}</small><input class="f pd" type="date" data-tpf="${esc(x.id)}|d" value="${esc(x.d || '')}" aria-label="Échéance : ${esc(x.n || 'Paiement')}"${ro}><span class="pm"><input class="f" type="number" min="0" step="any" inputmode="decimal" data-tpf="${esc(x.id)}|m" value="${+x.m || 0}" aria-label="Montant en euros : ${esc(x.n || 'Paiement')}"${ro}><em>€</em></span><div class="pf">${files(t, 'pay', x, 'Joindre la facture')}${x.p || !x.d ? '' : `<button class="lnk" data-agendap="${esc(x.id)}" aria-label="Ajouter à mon agenda : ${esc(payName(x))}">Ajouter à mon agenda</button>`}</div></div>` }), 'pays')}`;
    h += `<div class="facts f3"><div><b>${eur(ps)}</b><span>Payé</span></div><div><b>${eur(Math.max(0, (tot || pl) - ps))}</b><span>Reste à payer</span></div><div><b>${eur(pl)}</b><span>Échéancier</span></div></div>`;
    if (tot && Math.abs(pl - tot) > 1) h += `<p class="note warn">L'échéancier fait ${eur(pl)} pour ${r ? 'un devis retenu' : 'un budget'} de ${eur(tot)} : ${pl > tot ? 'supplément ou avenant à vérifier' : 'il manque ' + eur(tot - pl)}.</p>`;
  } else h += `<p class="note">Aucun paiement prévu.${tot ? '' : ' Retenez un devis ou fixez un budget pour créer un échéancier type.'}</p>`;
  if (S.art) h += depForm() || `<div class="row2">${depButton('b')}</div>`;
  if (!S.ro) {
    h += `<div class="row2">${tot ? `<button class="b" data-tsched>${pay.length ? 'Refaire l\'échéancier' : 'Échéancier type'}</button>` : ''}<button class="b" data-tpaynew>+ Paiement</button></div>`;
    if (tot) h += `<p class="note">Échéancier type : acompte de 30 % à la signature, 40 % à mi-chantier, solde de 30 % à la fin. Modifiez libellés, dates et montants à votre guise ; pour garder 5 % jusqu'à la levée des réserves${tip('reserves')}, ajoutez une ligne « Retenue de garantie ».</p>`;
  }
  return h;
}

// ------------------------------------------------------------------ budget
export function budgetBlocks() {
  const T = tasks(), td = today(), up = [];
  for (const t of T) for (const x of t.pay || []) if (!x.p) up.push({ t, x });
  up.sort((a, b) => (a.x.d || '9').localeCompare(b.x.d || '9'));
  const M = meta(), ro = canPay() ? '' : ' disabled';
  let h = `<h3>Prochains paiements</h3>`;
  if (up.length) {
    const sum = up.reduce((a, y) => a + (+y.x.m || 0), 0), late = up.filter(y => y.x.d && y.x.d < td);
    h += `<p class="note">${up.length} paiement${up.length > 1 ? 's' : ''} à venir pour ${eur(sum)}${late.length ? `, dont <b>${late.length} en retard</b>` : ''}.</p>`;
    h += liste(up.slice(0, 8).map(({ t, x }) => { const lt = x.d && x.d < td; return `<div class="pay${lt ? ' late' : ''}"><button class="pck" data-tpaytog="${esc(t.id + '|' + x.id)}" aria-pressed="false" title="Marquer comme payé" aria-label="Marquer comme payé : ${esc([t.t, t.a, payName(x)].filter(Boolean).join(', '))}"${ro}></button><button class="pgo" data-task="${esc(t.id)}"><b>${esc(x.n || 'Paiement')} — ${esc(t.a || 'artisan')}</b><small>${esc(t.t)} · ${lt ? 'en retard, prévu le ' : ''}${fdl(x.d)}</small></button><span class="v">${eur(x.m)}</span></div>` }));
    if (up.length > 8) h += `<p class="note">… et ${up.length - 8} autre${up.length > 9 ? 's' : ''} plus tard.</p>`;
    h += agendaPaiements();
  } else h += `<p class="note">Aucun paiement prévu. Créez l'échéancier depuis la fiche de chaque tâche (après avoir retenu un devis).</p>`;
  // par artisan
  const A = {};
  for (const t of T) { const a = (t.a || '').trim(); if (!a || !(+t.b)) continue; (A[a] = A[a] || { b: 0, s: 0, n: 0 }); A[a].b += +t.b || 0; A[a].s += +t.s || 0; A[a].n++ }
  const AL = Object.entries(A).sort((a, b) => b[1].b - a[1].b);
  if (AL.length) h += `<h3>Par artisan</h3>${liste(AL.map(([a, x]) => `<div class="lr"><span>${esc(a)}<br><small>${x.n} tâche${x.n > 1 ? 's' : ''} · ${eur(x.s)} payés</small></span><span class="v">${x.b - x.s > 0 ? eur(x.b - x.s) + ' <small>restent</small>' : '<small>soldé</small>'}</span></div>`))}`;
  // devis en attente de décision
  const wait = T.filter(t => (t.dv || []).length && !retained(t));
  if (wait.length) h += `<h3>Devis à départager</h3>${liste(wait.map(t => { const ds = t.dv, lo = Math.min(...ds.map(x => +x.m || 0)), hi = Math.max(...ds.map(x => +x.m || 0)); return `<button class="lr pgo" data-task="${esc(t.id)}"><span>${esc(t.t)}<br><small>${ds.length} devis · de ${eur(lo)} à ${eur(hi)}</small></span><span class="v">Comparer ›</span></button>` }))}`;
  // anciens devis (avant le rattachement aux tâches)
  const old = M.devis || [];
  if (old.length && !S.ro) {
    const G = {}; old.forEach(d => (G[d.g] = G[d.g] || []).push(d));
    const opts = T.slice().sort((a, b) => pd(a.d) - pd(b.d)).map(t => `<option value="${esc(t.id)}">${esc(t.t)}</option>`).join('');
    h += `<h3>Devis à rattacher à une tâche</h3><p class="note">Les devis se gèrent maintenant dans la fiche de chaque tâche. Choisissez la tâche de chaque groupe :</p>${Object.entries(G).map(([g, ds]) => `<div class="dvmv"><span>${esc(g)}<small>${ds.length} devis · ${ds.map(d => esc(d.a)).join(', ')}</small></span><select class="f" data-dvmvsel="${esc(g)}" aria-label="Tâche pour les devis « ${esc(g)} »"><option value="">Choisir…</option><option value="+">Nouvelle tâche « ${esc(g)} »</option>${opts}</select></div>`).join('')}`;
  }
  h += `<p class="note">Ajoutez devis et paiements depuis la fiche de chaque tâche (dans « Travaux » ou la fiche d'une pièce).</p>`;
  return h;
}

// ------------------------------------------------------------------ actions
const val = id => document.getElementById(id)?.value ?? '';
/** past : déjà payé sans détail, gardé à part ; l'échéancier ne répartit que le reste. */
export function schedule(t, past = 0) {
  const tot = Math.round(((retained(t) ? +retained(t).m : +t.b) - past) * 100) / 100, du = past ? ' du reste' : ''; if (!(tot > 0)) return null;
  const st = pd(t.d), sig = ymd(Math.max(Date.now(), st - 14 * 864e5)), mid = ymd(st + (+t.w || 1) * 7 * 864e5 / 2), fin = ymd(end(t));
  const a = Math.round(tot * .3), b2 = Math.round(tot * .4);
  return [{ id: uid('p'), n: `Acompte à la signature (30 %${du})`, m: a, d: sig, p: 0 }, { id: uid('p'), n: `Paiement à mi-chantier (40 %${du})`, m: b2, d: mid, p: 0 }, { id: uid('p'), n: `Solde à la réception (30 %${du})`, m: Math.round((tot - a - b2) * 100) / 100, d: fin, p: 0 }];
}
function cur() { return S.v.k === 'task' ? C.tasks[S.v.id] : null }

export function init() {
  initDep();
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-tdvadd],[data-tdvok],[data-tdvdel],[data-tpayrest],[data-tpaytog],[data-tpaydel],[data-tpaynew],[data-tsched],[data-pjopen],[data-pjdel]'); if (!b) return; const d = b.dataset;
    if (d.pjopen) { openFile(d.pjopen); return }
    if (S.art && d.tpaytog) {
      const [tid, pid] = d.tpaytog.split('|'), t = C.tasks[tid], x = (t?.pay || []).find(y => y.id === pid); if (!x || x.p) return;
      if (!confirm(fr(`Marquer « ${x.n || 'Paiement'} » (${eur(+x.m || 0)}) comme payé ? Seul le propriétaire pourra revenir en arrière.`))) return;
      savePay({ ...t, pay: t.pay.map(y => y.id === pid ? { ...y, p: 1, pd: today() } : y) }, `Payé : ${eur(+x.m || 0)}`); return;
    }
    if (S.ro) return;
    if (d.tpayrest) { const t = C.tasks[d.tpayrest]; if (t) payRest(t); return }
    if (d.tpaytog) { const [tid, pid] = d.tpaytog.split('|'), t = C.tasks[tid]; if (!t) return; const pay = (t.pay || []).map(x => x.id === pid ? { ...x, p: x.p ? 0 : 1, pd: x.p ? '' : today() } : x); const was = (t.pay || []).find(x => x.id === pid); save({ ...t, pay }, was && !was.p ? `Payé : ${eur(was.m)}` : 'Paiement remis à payer'); return }
    const t = cur(); if (!t) return;
    if (d.tdvadd !== undefined) {
      const a = val('tdv-a').trim(), m = num(val('tdv-m')); if (!a || !(m > 0)) { toast('Indiquez l\'artisan et le montant du devis', false); return }
      const nid = uid('d'), fl = document.getElementById('tdv-f')?.files?.[0], dv = [...(t.dv || []), { id: nid, a, m, d: val('tdv-d') || today(), v: val('tdv-v') || '', ok: 0 }];
      save({ ...t, dv }, 'Devis ajouté');
      if (fl) attach(t.id, 'dv', nid, fl);
    } else if (d.tdvok) {
      const on = !(t.dv || []).find(x => x.id === d.tdvok)?.ok, dv = (t.dv || []).map(x => ({ ...x, ok: x.id === d.tdvok && on ? 1 : 0 }));
      save({ ...t, dv }, on ? 'Devis retenu : le budget prévu suit son montant' : 'Devis non retenu');
    } else if (d.tdvdel) { if (!confirm(fr('Supprimer ce devis ?'))) return; const x = (t.dv || []).find(y => y.id === d.tdvdel); save({ ...t, dv: (t.dv || []).filter(y => y.id !== d.tdvdel) }, 'Devis supprimé'); if (x) dropFiles(x.f) }
    else if (d.tpaydel) { const x = (t.pay || []).find(y => y.id === d.tpaydel); if (x && (x.f || []).length && !confirm(fr('Supprimer ce paiement et sa facture jointe ?'))) return; save({ ...t, pay: (t.pay || []).filter(y => y.id !== d.tpaydel) }, 'Paiement supprimé'); if (x) dropFiles(x.f) }
    else if (d.pjdel) { const [k, id, fid] = d.pjdel.split('|'); if (!confirm(fr('Retirer ce fichier ?'))) return; save({ ...t, [k]: (t[k] || []).map(x => x.id === id ? { ...x, f: (x.f || []).filter(f => f.id !== fid) } : x) }, 'Fichier retiré'); CAP.assets && CAP.assets.delete(fid).catch(() => {}) }
    else if (d.tpaynew !== undefined) { const P = withPast(t), rest = Math.max(0, (retained(t) ? +retained(t).m : +t.b || 0) - planned({ pay: P })); save({ ...t, pay: [...P, { id: uid('p'), n: P.length ? 'Paiement' : 'Acompte', m: rest, d: today(), p: 0 }] }, 'Paiement ajouté') }
    else if (d.tsched !== undefined) {
      if ((t.pay || []).some(x => x.p) && !confirm(fr('Des paiements sont déjà marqués payés. Remplacer tout l\'échéancier ?'))) return;
      const past = (t.pay || []).length ? [] : withPast(t), pay = schedule(t, paidSum({ pay: past })); if (pay) save({ ...t, pay: [...past, ...pay] }, 'Échéancier créé'); else if (past.length) toast('Tout est déjà payé : rien à répartir', false);
    }
  });
  document.addEventListener('change', e => {
    const el = e.target, d = el.dataset || {}; if (S.ro) return;
    if (d.pjadd) { const t = cur(), [k, id] = d.pjadd.split('|'), fl = el.files && el.files[0]; el.value = ''; if (t && fl) attach(t.id, k, id, fl); return }
    if (d.tpf) {
      const t = cur(); if (!t) return; const [pid, k] = d.tpf.split('|'); let v = el.value;
      if (k === 'm') { v = num(v); if (!(v >= 0)) { import('./panels').then(m => m.sheet()); return } }
      save({ ...t, pay: (t.pay || []).map(x => x.id === pid ? { ...x, [k]: v } : x) }, '');
    } else if (d.dvmvsel !== undefined && el.value) {
      const M = meta(), g = d.dvmvsel, ds = (M.devis || []).filter(x => x.g === g); if (!ds.length) return;
      const conv = ds.map(x => ({ id: uid('d'), a: x.a, m: +x.m || 0, d: '', v: '', ok: x.ok ? 1 : 0 }));
      commit('Devis rattachés à la tâche', () => {
        if (el.value === '+') put('tasks', sync({ id: uid('t'), t: g, lot: 'autre', rooms: [], d: today(), w: 2, b: 0, s: 0, st: 'todo', a: '', dv: conv }));
        else { const t = C.tasks[el.value]; if (t) put('tasks', sync({ ...t, dv: [...(t.dv || []), ...conv] })) }
        put('meta', { ...M, id: 'house', devis: (M.devis || []).filter(x => x.g !== g) });
      });
    }
  });
}
