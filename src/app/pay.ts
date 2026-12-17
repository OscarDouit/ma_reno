// @ts-nocheck
/* Devis et paiements, rattachés aux tâches.
   t.dv  : devis reçus [{ id, a (artisan), m (montant TTC), d (reçu le), v (valable jusqu'au), ok (retenu) }]
   t.pay : échéancier [{ id, n (libellé), m, d (échéance), p (payé), pd (payé le) }]
   Le devis retenu fixe le budget prévu (t.b) et l'artisan (t.a) ; la somme des paiements faits donne t.s.
   b et s restent écrits sur la tâche : l'accueil (côté base) et le reste de l'app les lisent. */
import { C, S, esc, eur, fd, meta, pd, tasks, uid, ymd, end } from './state';
import { LOTS } from './ref';
import { commit, put, toast } from './save';

const today = () => ymd(Date.now());
const num = v => { const x = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return isFinite(x) ? Math.round(x * 100) / 100 : NaN };
export const retained = t => (t.dv || []).find(x => x.ok) || null;
export const paidSum = t => (t.pay || []).filter(x => x.p).reduce((a, x) => a + (+x.m || 0), 0);
export const planned = t => (t.pay || []).reduce((a, x) => a + (+x.m || 0), 0);
/** Recalcule budget prévu, payé et artisan d'après devis et paiements. */
export function sync(t) {
  const n = { ...t }, r = retained(n);
  if (r) { n.b = +r.m || 0; if (r.a) n.a = r.a }
  if ((n.pay || []).length) n.s = paidSum(n);
  return n;
}
const save = (t, msg) => commit(msg, () => put('tasks', sync(t)));
const fdl = s => s ? fd(pd(s), { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

// ------------------------------------------------------------------ fiche tâche
export function taskBlocks(t) {
  const ro = S.ro ? ' disabled' : '', dv = t.dv || [], pay = (t.pay || []).slice().sort((a, b) => (a.d || '').localeCompare(b.d || '')), r = retained(t);
  const lo = dv.length ? Math.min(...dv.map(x => +x.m || 0)) : 0, td = today();
  let h = `<h3 style="font-size:16px">Devis</h3>`;
  if (dv.length) h += `<div class="dvg">${dv.map(x => {
    const exp = x.v && x.v < td && !x.ok;
    return `<div class="pdv${x.ok ? ' on' : ''}"><button class="dvr${x.ok ? ' on' : ''}" data-tdvok="${esc(x.id)}" aria-pressed="${!!x.ok}"${ro}><span class="ck"></span><span class="n">${esc(x.a || 'Artisan')}<small>${dv.length > 1 ? (+x.m === lo ? 'Le moins cher' : '+' + eur(x.m - lo)) + ' · ' : ''}reçu ${fdl(x.d)}${x.v ? ` · ${exp ? 'expiré' : 'valable'} jusqu'au ${fdl(x.v)}` : ''}</small></span><span class="m">${eur(x.m)}</span></button><button class="px" data-tdvdel="${esc(x.id)}" title="Supprimer ce devis" aria-label="Supprimer ce devis"${ro}>×</button></div>` }).join('')}</div>
  <p class="note">${r ? `Devis retenu : ${esc(r.a)}. Le budget prévu de la tâche suit son montant.` : 'Cliquez sur un devis pour le retenir : il fixera le budget prévu et l\'artisan.'}</p>`;
  else h += `<p class="note">Aucun devis. Ajoutez ceux que vous recevez pour les comparer.</p>`;
  if (!S.ro) h += `<details class="add"><summary>Ajouter un devis</summary><div class="fg"><label class="full">Artisan<input class="f" id="tdv-a" placeholder="Nom de l'entreprise" value="${dv.length ? '' : esc(t.a || '')}"></label><label>Montant TTC (€)<input class="f" id="tdv-m" type="number" min="0" step="10" inputmode="decimal"></label><label>Reçu le<input class="f" id="tdv-d" type="date" value="${td}"></label><label>Valable jusqu'au<input class="f" id="tdv-v" type="date"></label></div><button class="b s" data-tdvadd style="margin-top:10px">Ajouter le devis</button></details>`;
  // paiements
  const tot = r ? +r.m || 0 : +t.b || 0, ps = paidSum(t), pl = planned(t);
  h += `<h3 style="font-size:16px">Paiements</h3>`;
  if (pay.length) {
    h += `<div class="pays">${pay.map(x => { const late = !x.p && x.d && x.d < td; return `<div class="pay pe${x.p ? ' ok' : ''}${late ? ' late' : ''}"><button class="pck" data-tpaytog="${esc(t.id + '|' + x.id)}" aria-pressed="${!!x.p}" title="${x.p ? 'Payé' : 'Marquer comme payé'}"${ro}></button><input class="f pn" data-tpf="${esc(x.id)}|n" value="${esc(x.n || '')}" aria-label="Libellé"${ro}><button class="px" data-tpaydel="${esc(x.id)}" title="Supprimer ce paiement" aria-label="Supprimer ce paiement"${ro}>×</button><small class="ps">${x.p ? 'Payé le ' + fdl(x.pd || x.d) + ' · échéance' : late ? 'En retard · échéance' : 'Échéance'}</small><input class="f pd" type="date" data-tpf="${esc(x.id)}|d" value="${esc(x.d || '')}" aria-label="Échéance"${ro}><span class="pm"><input class="f" type="number" min="0" step="10" inputmode="decimal" data-tpf="${esc(x.id)}|m" value="${+x.m || 0}" aria-label="Montant"${ro}><em>€</em></span></div>` }).join('')}</div>`;
    h += `<div class="facts f3"><div><b>${eur(ps)}</b><span>Payé</span></div><div><b>${eur(Math.max(0, (tot || pl) - ps))}</b><span>Reste à payer</span></div><div><b>${eur(pl)}</b><span>Échéancier</span></div></div>`;
    if (tot && Math.abs(pl - tot) > 1) h += `<p class="note warn">L'échéancier fait ${eur(pl)} pour ${r ? 'un devis retenu' : 'un budget'} de ${eur(tot)} : ${pl > tot ? 'supplément ou avenant à vérifier' : 'il manque ' + eur(tot - pl)}.</p>`;
  } else h += `<p class="note">Aucun paiement prévu.${tot ? '' : ' Retenez un devis ou fixez un budget pour créer un échéancier type.'}</p>`;
  if (!S.ro) {
    h += `<div class="row2">${tot ? `<button class="b" data-tsched>${pay.length ? 'Refaire' : 'Créer'} l'échéancier type</button>` : ''}<button class="b" data-tpaynew>Ajouter un paiement</button></div>`;
    if (tot) h += `<p class="note">Échéancier type : acompte de 30 % à la signature, 40 % à mi-chantier, solde de 30 % à la fin. Modifiez libellés, dates et montants à votre guise ; pour garder 5 % jusqu'à la levée des réserves, ajoutez une ligne « Retenue de garantie ».</p>`;
  }
  return h;
}

// ------------------------------------------------------------------ budget
export function budgetBlocks() {
  const T = tasks(), td = today(), up = [];
  for (const t of T) for (const x of t.pay || []) if (!x.p) up.push({ t, x });
  up.sort((a, b) => (a.x.d || '9').localeCompare(b.x.d || '9'));
  const M = meta(), ro = S.ro ? ' disabled' : '';
  let h = `<h3>Prochains paiements</h3>`;
  if (up.length) {
    const sum = up.reduce((a, y) => a + (+y.x.m || 0), 0), late = up.filter(y => y.x.d && y.x.d < td);
    h += `<p class="note">${up.length} paiement${up.length > 1 ? 's' : ''} à venir pour ${eur(sum)}${late.length ? `, dont <b>${late.length} en retard</b>` : ''}.</p>`;
    h += up.slice(0, 8).map(({ t, x }) => { const lt = x.d && x.d < td; return `<div class="pay${lt ? ' late' : ''}"><button class="pck" data-tpaytog="${esc(t.id + '|' + x.id)}" aria-pressed="false" title="Marquer comme payé"${ro}></button><button class="pgo" data-task="${esc(t.id)}"><b>${esc(x.n || 'Paiement')} — ${esc(t.a || 'artisan')}</b><small>${esc(t.t)} · ${lt ? 'en retard, prévu le ' : ''}${fdl(x.d)}</small></button><span class="v">${eur(x.m)}</span></div>` }).join('');
    if (up.length > 8) h += `<p class="note">… et ${up.length - 8} autre${up.length > 9 ? 's' : ''} plus tard.</p>`;
  } else h += `<p class="note">Aucun paiement prévu. Créez l'échéancier depuis la fiche de chaque tâche (après avoir retenu un devis).</p>`;
  // par artisan
  const A = {};
  for (const t of T) { const a = (t.a || '').trim(); if (!a || !(+t.b)) continue; (A[a] = A[a] || { b: 0, s: 0, n: 0 }); A[a].b += +t.b || 0; A[a].s += +t.s || 0; A[a].n++ }
  const AL = Object.entries(A).sort((a, b) => b[1].b - a[1].b);
  if (AL.length) h += `<h3>Par artisan</h3>${AL.map(([a, x]) => `<div class="lr"><span>${esc(a)}<br><small>${x.n} tâche${x.n > 1 ? 's' : ''} · ${eur(x.s)} payés</small></span><span class="v">${x.b - x.s > 0 ? eur(x.b - x.s) + ' <small>restent</small>' : '<small>soldé</small>'}</span></div>`).join('')}`;
  // devis en attente de décision
  const wait = T.filter(t => (t.dv || []).length && !retained(t));
  if (wait.length) h += `<h3>Devis à départager</h3>${wait.map(t => { const ds = t.dv, lo = Math.min(...ds.map(x => +x.m || 0)), hi = Math.max(...ds.map(x => +x.m || 0)); return `<button class="lr pgo" data-task="${esc(t.id)}"><span>${esc(t.t)}<br><small>${ds.length} devis · de ${eur(lo)} à ${eur(hi)}</small></span><span class="v">Comparer ›</span></button>` }).join('')}`;
  // anciens devis (avant le rattachement aux tâches)
  const old = M.devis || [];
  if (old.length && !S.ro) {
    const G = {}; old.forEach(d => (G[d.g] = G[d.g] || []).push(d));
    const opts = T.slice().sort((a, b) => pd(a.d) - pd(b.d)).map(t => `<option value="${esc(t.id)}">${esc(t.t)}</option>`).join('');
    h += `<h3>Devis à rattacher à une tâche</h3><p class="note">Les devis se gèrent maintenant dans la fiche de chaque tâche. Choisissez la tâche de chaque groupe :</p>${Object.entries(G).map(([g, ds]) => `<div class="dvmv"><span>${esc(g)}<small>${ds.length} devis · ${ds.map(d => esc(d.a)).join(', ')}</small></span><select class="f" data-dvmvsel="${esc(g)}"><option value="">Choisir…</option><option value="+">Nouvelle tâche « ${esc(g)} »</option>${opts}</select></div>`).join('')}`;
  }
  h += `<p class="note">Ajoutez devis et paiements depuis la fiche de chaque tâche (onglet Planning ou fiche d'une pièce).</p>`;
  return h;
}

// ------------------------------------------------------------------ actions
const val = id => document.getElementById(id)?.value ?? '';
function schedule(t) {
  const tot = retained(t) ? +retained(t).m : +t.b; if (!tot) return null;
  const st = pd(t.d), sig = ymd(Math.max(Date.now(), st - 14 * 864e5)), mid = ymd(st + (+t.w || 1) * 7 * 864e5 / 2), fin = ymd(end(t));
  const a = Math.round(tot * .3), b2 = Math.round(tot * .4);
  return [{ id: uid('p'), n: 'Acompte à la signature (30 %)', m: a, d: sig, p: 0 }, { id: uid('p'), n: 'Situation de travaux (40 %)', m: b2, d: mid, p: 0 }, { id: uid('p'), n: 'Solde à la réception (30 %)', m: Math.round((tot - a - b2) * 100) / 100, d: fin, p: 0 }];
}
function cur() { return S.v.k === 'task' ? C.tasks[S.v.id] : null }

export function init() {
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-tdvadd],[data-tdvok],[data-tdvdel],[data-tpaytog],[data-tpaydel],[data-tpaynew],[data-tsched]'); if (!b || S.ro) return; const d = b.dataset;
    if (d.tpaytog) { const [tid, pid] = d.tpaytog.split('|'), t = C.tasks[tid]; if (!t) return; const pay = (t.pay || []).map(x => x.id === pid ? { ...x, p: x.p ? 0 : 1, pd: x.p ? '' : today() } : x); const was = (t.pay || []).find(x => x.id === pid); save({ ...t, pay }, was && !was.p ? `Payé : ${eur(was.m)}` : 'Paiement remis à payer'); return }
    const t = cur(); if (!t) return;
    if (d.tdvadd !== undefined) {
      const a = val('tdv-a').trim(), m = num(val('tdv-m')); if (!a || !(m > 0)) { toast('Indiquez l\'artisan et le montant du devis', false); return }
      const dv = [...(t.dv || []), { id: uid('d'), a, m, d: val('tdv-d') || today(), v: val('tdv-v') || '', ok: 0 }];
      save({ ...t, dv }, 'Devis ajouté');
    } else if (d.tdvok) {
      const on = !(t.dv || []).find(x => x.id === d.tdvok)?.ok, dv = (t.dv || []).map(x => ({ ...x, ok: x.id === d.tdvok && on ? 1 : 0 }));
      save({ ...t, dv }, on ? 'Devis retenu : le budget prévu suit son montant' : 'Devis non retenu');
    } else if (d.tdvdel) { if (!confirm('Supprimer ce devis ?')) return; save({ ...t, dv: (t.dv || []).filter(x => x.id !== d.tdvdel) }, 'Devis supprimé') }
    else if (d.tpaydel) { save({ ...t, pay: (t.pay || []).filter(x => x.id !== d.tpaydel) }, 'Paiement supprimé') }
    else if (d.tpaynew !== undefined) { const rest = Math.max(0, (retained(t) ? +retained(t).m : +t.b || 0) - planned(t)); save({ ...t, pay: [...(t.pay || []), { id: uid('p'), n: (t.pay || []).length ? 'Paiement' : 'Acompte', m: rest, d: today(), p: 0 }] }, 'Paiement ajouté') }
    else if (d.tsched !== undefined) {
      if ((t.pay || []).some(x => x.p) && !confirm('Des paiements sont déjà marqués payés. Remplacer tout l\'échéancier ?')) return;
      const pay = schedule(t); if (pay) save({ ...t, pay }, 'Échéancier créé');
    }
  });
  document.addEventListener('change', e => {
    const el = e.target, d = el.dataset || {}; if (S.ro) return;
    if (d.tpf) {
      const t = cur(); if (!t) return; const [pid, k] = d.tpf.split('|'); let v = el.value;
      if (k === 'm') { v = num(v); if (!(v >= 0)) { import('./panels').then(m => m.sheet()); return } }
      save({ ...t, pay: (t.pay || []).map(x => x.id === pid ? { ...x, [k]: v } : x) }, '');
      import('./panels').then(m => m.sheet());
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
