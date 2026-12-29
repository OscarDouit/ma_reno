// @ts-nocheck
/* Budget et Planning en pleine largeur sur ordinateur (audit, constat 13).
   - hors téléphone, ces onglets occupent toute la page comme le Dossier, à toute largeur (audit passe 4, Q25) ;
   - Budget : indicateurs, tableau par lot, paiements, export tableur ;
   - Planning : frise (diagramme de Gantt) par lot, aujourd'hui marqué ; un clic ouvre la tâche. */
import { C, S, esc, eur, fd, pd, end, tasks, meta, levels, roomsOf, rpts } from './state';
import { DAY, LOTS, STL, TODAY } from './ref';
import { span } from './derive';
import { V } from './vars';
import { budgetBlocks } from './pay';
import { depButton, depForm } from './depense';
import { lateDays, stateTxt } from './etat';
import { roT } from './droits';
import { blocSuite, fantome, montree, reports } from './decalage';
import { ligneAjout } from './saisie-rapide';
import { sortiesPlanning } from './planning-export';
import { encartEstimation } from './fourchette';
import { voirAvancer } from './avancer';

export const WIDE_V = ['planning', 'budget', 'chantier'];
// Une seule mise en page de Budget et Planning : ordinateur, iPad et fenêtre étroite ou zoomée (audit passe 2, N7 ; passe 4, Q25).
export const isWide = () => !S.phone;
/** La vue courante s'affiche-t-elle en pleine page ? (planning, budget, et une tâche ouverte depuis l'un d'eux) */
export const widePage = (v = S.v) => isWide() && (WIDE_V.includes(v.k) || (v.k === 'task' && WIDE_V.includes(v.from?.k)) || v.k === 'board' || v.k === 'qty');

const head = (kick, title, lead, act = '') => `<div class="wph"><div><p class="kick">${kick}</p><h2>${title}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}</div><div class="wpa">${act}${voirAvancer()}</div></div>`;

// ------------------------------------------------------------------ budget
export function vBudgetWide() {
  const M = meta(), T = tasks(), tb = T.reduce((a, t) => a + (+t.b || 0), 0), ts = T.reduce((a, t) => a + (+t.s || 0), 0);
  const mg = Math.round(tb * (+M.marge || 0) / 100), env = +M.env || 0, left = env - tb - mg, td = new Date(TODAY).toISOString().slice(0, 10);
  const late = T.flatMap(t => (t.pay || []).filter(x => !x.p && x.d && x.d < td)), lateSum = late.reduce((a, x) => a + (+x.m || 0), 0);
  const lots = Object.keys(LOTS).map(k => { const t = T.filter(x => (x.lot || 'autre') === k); return { k, n: t.length, b: t.reduce((a, x) => a + (+x.b || 0), 0), s: t.reduce((a, x) => a + (+x.s || 0), 0) } }).filter(l => l.b || l.n).sort((x, y) => y.b - x.b);
  const kpi = (n, v, s = '', cls = '') => `<div class="kpi ${cls}"><span>${n}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  const aides = (M.aides || []).reduce((a, x) => a + (+x.m || 0), 0);
  return `<div class="wpage">${head('Budget', !env ? 'Fixez votre enveloppe' : left >= 0 ? `${eur(left)} encore libres` : `${eur(-left)} de dépassement`, '', `${depButton()}<button class="b s" data-csv>Exporter (tableur)</button>`)}
  ${depForm()}${encartEstimation()}
  <div class="kpis">${env || S.ro ? kpi('Enveloppe', env ? eur(env) : '—', env ? '' : 'non fixée') : `<label class="kpi kenv"><span>Votre enveloppe totale</span><span class="kin"><input class="f" type="number" step="any" min="0" inputmode="numeric" data-mf="env" placeholder="Ex. : 40000" aria-label="Enveloppe totale en euros"><i>€</i></span><small>Ce que vous pouvez dépenser en tout</small></label>`}${kpi('Payé', eur(ts), tb ? Math.round(ts / tb * 100) + ' % du prévu' : '')}${kpi('Reste à payer', eur(tb - ts), late.length ? `<b class="bad">${late.length} en retard · ${eur(lateSum)}</b>` : 'aucun retard')}${kpi('Imprévus', eur(mg), (+M.marge || 0) + ' % des travaux')}${!env ? kpi('Prévu + imprévus', eur(tb + mg), aides ? `− ${eur(aides)} d'aides attendues` : 'à comparer à votre enveloppe') : kpi(left >= 0 ? 'Libre' : 'Dépassement', eur(Math.abs(left)), aides ? `+ ${eur(aides)} d'aides attendues` : '', left < 0 ? 'neg' : '')}</div>
  <div class="wcols"><section class="wcard">
   ${vignette(T)}
   <h3>Par corps de métier</h3>
   ${lots.length ? `<table class="wtab"><thead><tr><th scope="col">Corps de métier</th><th scope="col">Tâches</th><th scope="col" class="n">Prévu</th><th scope="col" class="n">Payé</th><th scope="col" class="n">Reste</th><th scope="col" class="pc">Avancement des paiements</th></tr></thead><tbody>
   ${lots.map(l => `<tr data-lot="${l.k}"><td><span class="sw" style="--c:${LOTS[l.k].c}"></span><button class="lotb" data-lotgo="${l.k}" aria-expanded="${V.lotOpen === l.k}">${LOTS[l.k].n}</button></td><td data-n="Tâches">${l.n}</td><td class="n" data-n="Prévu">${eur(l.b)}</td><td class="n" data-n="Payé">${eur(l.s)}</td><td class="n" data-n="Reste">${eur(Math.max(0, l.b - l.s))}</td><td class="pc"><div class="wbar"><i style="width:${l.b ? Math.min(100, l.s / l.b * 100) : 0}%;--c:${LOTS[l.k].c}"></i></div></td></tr>${V.lotOpen === l.k ? lotTasks(T, l.k) : ''}`).join('')}
   </tbody><tfoot><tr><td>Total</td><td data-n="Tâches">${T.length}</td><td class="n" data-n="Prévu">${eur(tb)}</td><td class="n" data-n="Payé">${eur(ts)}</td><td class="n" data-n="Reste">${eur(tb - ts)}</td><td></td></tr></tfoot></table>` : '<p class="note">Aucune tâche chiffrée pour l\'instant : ajoutez un budget ou retenez un devis dans chaque tâche.</p>'}
   <div class="fg">${+M.env ? `<label>Enveloppe totale (€)<input class="f" type="number" step="any" min="0" data-mf="env" value="${esc(M.env)}"${S.ro ? ' disabled' : ''}></label>` : ''}<label>Imprévus (%)<input class="f" type="number" min="0" max="50" data-mf="marge" value="${esc(M.marge)}"${S.ro ? ' disabled' : ''}></label></div>
   ${Object.keys(C.rooms).length ? '<button class="b s" data-goqty style="margin-top:12px">Estimer d\'après les quantités du plan</button>' : ''}
   <h3>Aides attendues</h3>${(M.aides || []).map(a => `<div class="lr"><span>${esc(a.n)}<br><small>${esc(a.s)}</small></span><span class="v">${eur(a.m)}</span></div>`).join('') || '<p class="note">Aucune aide saisie.</p>'}
   ${S.ro ? '' : `<details class="add"><summary>Ajouter une aide</summary><div class="fg"><label class="full">Nom<input class="f" id="ai-n" placeholder="MaPrimeRénov'"></label><label>Montant (€)<input class="f" id="ai-m" type="number" min="0" step="any"></label><label>Où en est-elle<input class="f" id="ai-s" placeholder="À demander"></label></div><button class="b s" data-aiadd style="margin-top:10px">Ajouter</button></details>`}
   <p class="note">Montants d'aides indicatifs : vos droits dépendent de vos revenus et des travaux, à vérifier sur france-renov.gouv.fr.</p>
  </section><section class="wcard">${budgetBlocks()}</section></div></div>`;
}

/** Tâches d'un lot, sous sa ligne du tableau (audit passe 4, Q38). */
const lotTasks = (T, k) => `<tr class="lott"><td colspan="6">${T.filter(t => (t.lot || 'autre') === k).sort((x, y) => pd(x.d) - pd(y.d)).map(t => `<button data-task="${esc(t.id)}"><b>${esc(t.t)}</b><small>${t.rep ? 'À reprendre · ' : ''}${stateTxt(t)} · ${fd(pd(t.d))} → ${fd(end(t))} · ${eur(t.b)}</small></button>`).join('')}</td></tr>`;
document.addEventListener('click', (e) => {
  const tr = e.target.closest?.('.wtab tr[data-lot]'); if (!tr) return;
  V.lotOpen = V.lotOpen === tr.dataset.lot ? null : tr.dataset.lot; import('./panels').then(m => m.sheet());
});

/** Mini-plans des niveaux : survoler un lot du tableau allume les pièces où il intervient. */
function vignette(T) {
  const L = levels().slice().reverse().map((l) => ({ l, rs: roomsOf(l.id) })).filter((x) => x.rs.length);
  if (!L.length) return '';
  const lotsOf = (rid) => [...new Set(T.filter((t) => !(t.rooms || []).length || t.rooms.includes(rid)).map((t) => t.lot || 'autre'))];
  return `<div class="wvig" role="group" aria-label="Pièces concernées par chaque corps de métier"><p class="note" style="margin:0 0 6px">Touchez ou survolez un corps de métier : ses pièces s'allument.</p><div class="wvl">${L.map(({ l, rs }) => {
    const P = rs.map((r) => ({ r, p: rpts(r) })), all = P.flatMap((o) => o.p), xs = all.map((q) => q[0]), ys = all.map((q) => q[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1, h = Math.max(...ys) - y0 || 1, m = Math.max(w, h) * .05;
    return `<figure><svg viewBox="${x0 - m} ${y0 - m} ${w + 2 * m} ${h + 2 * m}">${P.map(({ r, p }) => `<polygon data-lots=" ${lotsOf(r.id).join(' ')} " points="${p.map((q) => q.join(',')).join(' ')}" stroke-width="${Math.max(w, h) / 80}"${r.type === 'exterieur' ? ' class="ext"' : ''}><title>${esc(r.n)}</title></polygon>`).join('')}</svg><figcaption>${esc(l.n)}</figcaption></figure>`;
  }).join('')}</div></div>`;
}
const hot = (k) => document.querySelectorAll('.wvig polygon').forEach((p) => { const on = !!k && p.dataset.lots.includes(' ' + k + ' '); p.classList.toggle('on', on); p.style.setProperty('--c', on ? LOTS[k].c : ''); });
document.addEventListener('mouseover', (e) => { const tr = e.target.closest?.('.wtab tr[data-lot]'); if (tr) hot(tr.dataset.lot); else if (e.target.closest?.('.wtab') == null) hot(null); });
document.addEventListener('focusin', (e) => { const tr = e.target.closest?.('.wtab tr[data-lot]'); hot(tr ? tr.dataset.lot : null); });

// ------------------------------------------------------------------ planning (Gantt)
/** Titre du planning : « terminé » seulement si toutes les tâches le sont (audit passe 4, Q8). Passe 2, N17 : tant que rien n'a commencé, on dit quand ça commence et combien de temps ça dure. */
export function planTitle(T) {
  const first = Math.min(...T.map(t => pd(t.d))), last = Math.max(...T.map(end)), w = (x) => Math.max(1, Math.ceil(x / (7 * DAY)));
  const pw = (n) => `${n} semaine${n > 1 ? 's' : ''}`;
  if (T.every(t => t.st === 'done')) return 'Chantier terminé';
  if (T.every(t => t.st === 'todo') && first > TODAY) return `Début dans ${pw(w(first - TODAY))} · ${pw(w(last - first))} de chantier`;
  if (last > TODAY) return `Encore ${pw(w(last - TODAY))} de chantier`;
  const late = T.filter(t => t.st !== 'done' && end(t) < TODAY).length;
  return late ? `${late} tâche${late > 1 ? 's' : ''} en retard · fin prévue le ${fd(last, { day: 'numeric', month: 'short', ...(new Date(last).getFullYear() === new Date(TODAY).getFullYear() ? {} : { year: 'numeric' }) })}` : 'Fin du chantier prévue aujourd\'hui';
}
/** Mois de la frise : toujours avec une majuscule (« Avr. », pas « avr. »). */
const capM = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export function vPlanningWide(boardBtn) {
  const T = tasks().sort((x, y) => pd(x.d) - pd(y.d));
  if (!T.length) return `<div class="wpage">${head('Calendrier', 'Aucune tâche pour l\'instant', 'Ajoutez les travaux prévus : ils se placent sur la frise et dans les pièces.', roT() ? '' : '<button class="b p s" data-new>Nouvelle tâche</button>')}${roT() ? '' : `<section class="wcard qa0">${ligneAjout()}</section>`}${boardBtn()}</div>`;
  const R = reports(); // décalages proposés : montrés en pointillé avant d'être acceptés
  let [a, b] = span(); b = Math.max(b, ...R.map(x => end({ ...tasks().find(t => t.id === x.id), d: x.d }))); const d0 = new Date(a); d0.setDate(1); a = +d0; const d1 = new Date(b); d1.setMonth(d1.getMonth() + 1, 1); b = +d1;
  const pc = t => (t - a) / (b - a) * 100, last = Math.max(...T.map(end)), wk = Math.max(0, Math.ceil((last - TODAY) / (7 * DAY)));
  const months = []; for (const m = new Date(a); +m < b; m.setMonth(m.getMonth() + 1)) months.push(+m);
  const groups = Object.keys(LOTS).map(k => ({ k, t: T.filter(x => (x.lot || 'autre') === k) })).filter(g => g.t.length).sort((x, y) => pd(x.t[0].d) - pd(y.t[0].d));
  const bar = t0 => { const t = montree(t0), R1 = R.find(x => x.id === t.id), L = LOTS[t.lot] || LOTS.autre, x = pc(pd(t.d)), w = Math.max(.8, pc(end(t)) - x), late = lateDays(t) > 0;
    return `<button class="gtr" data-task="${esc(t.id)}"${roT() ? '' : ' aria-describedby="gaide"'}><span class="gtl"><b>${esc(t.t)}</b>${t.rep ? '<em class="grep">À reprendre</em>' : ''}<em class="gst${late ? ' late' : ''}">${stateTxt(t)}</em><small>${esc(t.a || '')}${t.a ? ' · ' : ''}${fd(pd(t.d), { day: 'numeric', month: 'short' })} → ${fd(end(t), { day: 'numeric', month: 'short' })}</small></span><span class="gtk" aria-hidden="true"><i class="gb ${esc(t.st)}${late ? ' late' : ''}" style="left:${x}%;width:${w}%;--c:${L.c}" title="${esc(t.t)} · ${stateTxt(t)}">${roT() ? '' : '<span class="gbe"></span>'}</i>${R1 ? fantome(t, R1.d, pc) : ''}</span></button>` };
  return `<div class="wpage">${head(`Du ${fd(Math.min(...T.map(t => pd(t.d))), { day: 'numeric', month: 'long' })} au ${fd(last, { day: 'numeric', month: 'long', year: 'numeric' })}`, planTitle(T), '', (roT() ? '' : '<button class="b p s" data-new>Nouvelle tâche</button>') + sortiesPlanning())}
  <div class="wcols w2">${boardBtn()}</div>
  <section class="wcard gantt${roT() ? '' : ' gmv'}" aria-label="Frise des travaux" data-a="${a}" data-b="${b}">
   <div class="gth"><span class="gtl">Tâche</span><span class="gtk">${months.map((m, i) => `<i style="left:${pc(m)}%;width:${pc(months[i + 1] || b) - pc(m)}%">${capM(fd(m, { month: 'short' }))}${new Date(m).getMonth() === 0 || i === 0 ? ' ' + new Date(m).getFullYear() : ''}</i>`).join('')}</span></div>
   <div class="gbody" style="--today:${pc(TODAY).toFixed(2)}">${groups.map(g => `<div class="gg"><p class="ggh" role="heading" aria-level="3"><span class="sw" style="--c:${LOTS[g.k].c}"></span>${LOTS[g.k].n}</p>${g.t.map(bar).join('')}</div>`).join('')}</div>
   ${ligneAjout()}
   <div class="gleg"><span><i class="gb todo" style="--c:#888"></i>À faire</span><span><i class="gb doing" style="--c:#888"></i>En cours</span><span><i class="gb done" style="--c:#888"></i>Terminée</span><span><i class="gb late todo" style="--c:#888"></i>En retard</span><span><i class="gtd"></i>Aujourd'hui</span>${R.length ? '<span><i class="gfut"></i>Décalage proposé</span>' : ''}</div>
   ${roT() ? '' : '<p class="note gaide" id="gaide">Glissez une barre pour changer ses dates, ou son bord droit pour sa durée. Au clavier : flèches gauche et droite pour un jour, avec Maj pour une semaine, + et − pour la durée.</p>'}
  </section>${blocSuite()}</div>`;
}

// ------------------------------------------------------------------ export tableur
const cell = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s };
const num = n => (Math.round((+n || 0) * 100) / 100).toString().replace('.', ',');
export function exportCsv() {
  const T = tasks().sort((x, y) => pd(x.d) - pd(y.d)), rows = [['Tâche', 'Corps de métier', 'Artisan', 'Début', 'Fin', 'État', 'Prévu (€)', 'Payé (€)', 'Reste (€)', 'Paiement', 'Échéance', 'Montant (€)', 'Payé ?']];
  for (const t of T) {
    const base = [t.t, (LOTS[t.lot] || LOTS.autre).n, t.a || '', t.d || '', new Date(end(t)).toISOString().slice(0, 10), STL[t.st] || '', num(t.b), num(t.s), num((+t.b || 0) - (+t.s || 0))];
    const P = t.pay || [];
    if (!P.length) rows.push([...base, '', '', '', '']);
    P.forEach((x, i) => rows.push([...(i ? base.map(() => '') : base), x.n || '', x.d || '', num(x.m), x.p ? 'oui' : 'non']));
  }
  const csv = '\ufeff' + rows.map(r => r.map(cell).join(';')).join('\r\n'), name = (meta().name || 'ma-maison').replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase();
  const u = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), l = document.createElement('a');
  l.href = u; l.download = `${name}-budget.csv`; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000);
}
document.addEventListener('click', e => { if (e.target.closest?.('[data-csv]')) exportCsv() });
