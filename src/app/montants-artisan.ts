// @ts-nocheck
/* Budget de l'artisan (audit passe 4, Q42) : seulement les montants des tâches qui lui sont confiées.
   Ni enveloppe, ni imprévus, ni aides, ni totaux du chantier : la base ne les lui envoie pas. */
import { liste } from './liste';
import { C, esc, eur, fd, pd, tasks, ymd } from './state';
import { paidSum, restDue } from './pay';
import { depButton, depForm } from './depense';
import { stateTxt } from './etat';
import { voit } from './droits';

/** Dans la fiche d'une tâche qui ne lui est pas confiée. */
export const secret = () => `<p class="note mbno" data-mbno>Les montants de cette tâche ne sont pas affichés : elle ne vous est pas confiée. Si vous faites ce travail, demandez au propriétaire de vous la confier depuis cette fiche.</p>`;

export function vMontants(wide = false) {
  const T = tasks().filter(voit).sort((a, b) => pd(a.d) - pd(b.d)), td = ymd(Date.now());
  const s = T.reduce((a, t) => a + ((t.pay || []).length ? paidSum(t) : +t.s || 0), 0), r = T.reduce((a, t) => a + restDue(t), 0), b = T.reduce((a, t) => a + (+t.b || 0), 0);
  const P = T.flatMap((t) => (t.pay || []).filter((x) => !x.p).map((x) => ({ t, x }))).sort((a, y) => (a.x.d || '9').localeCompare(y.x.d || '9'));
  const kpi = (n, v) => `<div class="kpi"><span>${n}</span><b>${eur(v)}</b></div>`;
  const h = !T.length ? `<p class="lead">Aucune tâche ne vous est confiée pour l'instant.</p><p class="note">Vos montants apparaîtront ici dès que le propriétaire vous confiera une tâche, depuis la fiche de cette tâche.</p>`
    : `${depForm()}<div class="${wide ? 'kpis' : 'facts f3 mbf'}">${wide ? kpi('Prévu', b) + kpi('Payé', s) + kpi('Reste à payer', r) : `<div>Prévu<b>${eur(b)}</b></div><div>Payé<b>${eur(s)}</b></div><div>Reste<b>${eur(r)}</b></div>`}</div>
   ${wide ? '<div class="wcols"><section class="wcard">' : ''}<h3>Vos tâches</h3><div class="mbt">${liste(T.map((t) => `<button class="lr pgo" data-task="${esc(t.id)}"><span>${esc(t.t)}<br><small>${stateTxt(t)} · ${eur((t.pay || []).length ? paidSum(t) : +t.s || 0)} payés</small></span><span class="v">${eur(+t.b || 0)}</span></button>`))}</div>
   ${wide ? '</section><section class="wcard">' : ''}<h3>Prochains paiements</h3>${liste(P.map(({ t, x }) => { const l = x.d && x.d < td; return `<div class="pay${l ? ' late' : ''}"><button class="pck" data-tpaytog="${esc(t.id + '|' + x.id)}" aria-pressed="false" title="Marquer comme payé" aria-label="Marquer comme payé : ${esc(x.n || 'Paiement')}, ${esc(t.t)}, ${eur(+x.m || 0)}"></button><button class="pgo" data-task="${esc(t.id)}"><b>${esc(x.n || 'Paiement')}</b><small>${esc(t.t)}${x.d ? ` · ${l ? 'en retard, prévu le ' : ''}${fd(pd(x.d), { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}</small></button><span class="v">${eur(+x.m || 0)}</span></div>`; })) || '<p class="note">Aucun paiement prévu.</p>'}
   ${wide ? '</section></div>' : ''}<p class="note">Seules les tâches que le propriétaire vous a confiées apparaissent ici. Les autres montants du chantier ne vous sont pas envoyés.</p>`;
  const act = T.length ? depButton(wide ? 'b p s' : 'b p w') : '';
  return wide ? `<div class="wpage"><div class="wph"><div><p class="kick">Budget</p><h2>Vos montants</h2></div><div class="wpa">${act}<button class="b s" data-go="maison">Voir la maison en 3D</button></div></div>${h}</div>`
    : `<p class="kick">Budget</p><h2>Vos montants</h2>${h}${act}`;
}
