// @ts-nocheck
/* Ordinateur : l'onglet « Chantier » (audit passe 5, NO8). Où en est-on, et qu'est-ce qui presse ? Chaque ligne mène à son
   objet. Il apparaît avec la première tâche ; au téléphone, l'onglet du même nom est dans phone.ts.
   La maison s'ouvre ici quand le chantier est lancé et que l'adresse ne demande rien d'autre. */
import { C, S, end, esc, eur, fd, lvlName, pd, tasks, ymd } from './state';
import { DAY, TODAY } from './ref';
import { roT, voit } from './droits';
import { lateDays } from './etat';
import { liste } from './liste';
import { pl } from './typo';
import { row, totals } from './panels';
import { planTitle } from './wide';
import { voirAvancer } from './avancer';
import { aReprendre } from './reprise';
import { lire, morceaux } from './adresse';
import { V } from './vars';
import { duTelephone } from './phone';

const PAIES = 5, SUITE = 3;
const debut = (a, b) => pd(a.d) - pd(b.d);
const jour = (s) => fd(pd(s), { day: 'numeric', month: 'short', year: 'numeric' });
/** Le chantier a-t-il commencé ? Avant cela, la maison s'ouvre sur son plan. */
export const lance = () => tasks().some((t) => t.st !== 'todo' || (t.d && pd(t.d) <= TODAY));

/** Paiements prévus, du plus ancien au plus lointain, parmi les montants que cette personne peut voir. */
function paiements() {
  const td = ymd(TODAY);
  return tasks().filter(voit).flatMap((t) => (t.pay || []).filter((x) => !x.p).map((x) => ({ t, x, tard: !!x.d && x.d < td }))).sort((a, b) => (a.x.d || '9').localeCompare(b.x.d || '9'));
}
const somme = (P) => P.reduce((a, { x }) => a + (+x.m || 0), 0);

export function vChantierBureau() {
  const T = tasks().sort(debut), nouvelle = roT() ? '' : '<button class="b p s" data-new>Nouvelle tâche</button>';
  const tete = (h2, lead = '') => `<div class="wph"><div><p class="kick">${fd(TODAY, { weekday: 'long', day: 'numeric', month: 'long' })}</p><h2>${h2}</h2>${lead}</div><div class="wpa">${nouvelle}${voirAvancer()}</div></div>`;
  if (!T.length) return `<div class="wpage">${tete('Aucune tâche pour l\'instant', '<p class="lead">Notez les travaux prévus : vous verrez ici ce qui avance, ce qui presse et ce qui reste à payer.</p>')}${duTelephone(true)}</div>`;
  const ouvertes = T.filter((t) => t.st !== 'done'), rep = ouvertes.filter((t) => t.rep), autres = ouvertes.filter((t) => !t.rep);
  const tard = autres.filter((t) => lateDays(t) > 0), temps = autres.filter((t) => !tard.includes(t)), limite = TODAY + 7 * DAY;
  // même règle qu'au téléphone (phone.ts, NT13)
  const du = temps.filter((t) => t.st === 'todo' && t.d && pd(t.d) < TODAY), semaine = temps.filter((t) => !du.includes(t) && (t.st === 'doing' || pd(t.d) < limite)), suite = temps.filter((t) => !du.includes(t) && !semaine.includes(t));
  const finies = T.length - ouvertes.length, cours = ouvertes.filter((t) => t.st === 'doing').length, retards = ouvertes.filter((t) => lateDays(t) > 0).length;
  const P = paiements(), dus = P.filter((p) => p.tard), { tb, ts } = totals(), argent = !S.art || T.some(voit), R = aReprendre();
  const kpi = (n, v, s, cls = '') => `<div class="kpi"><span>${n}</span><b${cls}>${v}</b><small>${s}</small></div>`, mal = (n) => (n ? ' class="mal"' : '');
  const bloc = (n, L) => (L.length ? `<h3>${n}</h3>${liste(L.map((t) => row(t)))}` : '');
  return `<div class="wpage chant">${tete(cours ? pl(cours, 'tâche') + ' en cours' : planTitle(T), cours && end(T.at(-1)) ? `<p class="lead">${planTitle(T)}.</p>` : '')}
  <div class="kpis">${kpi('Avancement', `${finies} sur ${T.length}`, finies > 1 ? 'tâches terminées' : 'tâche terminée')}${kpi('En retard', retards, retards > 1 ? 'tâches à rattraper' : retards ? 'tâche à rattraper' : 'tout est dans les temps', mal(retards))}${argent ? kpi(S.art ? 'Vos montants : payé' : 'Payé à ce jour', eur(ts), `sur ${eur(tb)} prévus`) + kpi('Paiements dus', eur(somme(dus)), dus.length ? `${pl(dus.length, 'paiement')} en retard` : 'aucun retard', mal(dus.length)) : ''}</div>
  ${V.nouveau?.() || ''}${duTelephone(true)}
  <div class="wcols"><section class="wcard" aria-label="Tâches">
   ${bloc('À reprendre', rep)}${bloc('En retard', tard)}${bloc('Devait commencer', du)}${bloc('À faire cette semaine', semaine)}${bloc('Ensuite', suite.slice(0, SUITE))}
   ${ouvertes.length ? '' : '<h3>Tâches</h3><p class="note">Toutes les tâches sont terminées.</p>'}
   <button class="lnk chplus" data-go="planning">${suite.length > SUITE ? `Voir les ${suite.length - SUITE} autres dans le calendrier` : 'Voir le calendrier'}</button>
  </section><section class="wcard" aria-label="Paiements et reprise">
   ${R ? `<button class="lnkrow chrep" data-reprendre="${esc(R.h)}"><span><b>Reprendre : ${esc(R.n)}</b>${R.s ? `<small>${esc(R.s)}</small>` : ''}</span><i aria-hidden="true">›</i></button>` : ''}
   <h3>${S.art ? 'Vos prochains paiements' : 'Prochains paiements'}</h3>
   ${!argent ? '<p class="note">Aucune tâche ne vous est confiée pour l\'instant. Demandez au propriétaire de vous confier les vôtres, depuis leur fiche.</p>' : liste(P.slice(0, PAIES).map(({ t, x, tard: l }) => `<button class="lr pgo chpay${l ? ' late' : ''}" data-task="${esc(t.id)}"><span>${esc(x.n || 'Paiement')}${t.a ? ' · ' + esc(t.a) : ''}<br><small>${esc(t.t)}${x.d ? ` · ${l ? '<b class="mal">en retard</b>, prévu le ' : 'le '}${jour(x.d)}` : ''}</small></span><span class="v">${eur(+x.m || 0)}</span></button>`)) || '<p class="note">Aucun paiement prévu.</p>'}
   ${argent ? `<button class="lnk chplus" data-go="budget">${P.length > PAIES ? `Voir les ${P.length - PAIES} autres dans le budget` : 'Voir le budget'}</button>` : ''}
  </section></div></div>`;
}
/** Maison 3D : une ligne vers l'onglet, à la place de l'ancien tableau de bord. */
export function versChantier() {
  const T = tasks(), n = T.filter((t) => lateDays(t) > 0).length, c = T.filter((t) => t.st === 'doing').length;
  return `<button class="lnkrow" data-go="chantier"><span><b>Où en est le chantier</b><small>${c ? pl(c, 'tâche') + ' en cours' : 'aucune tâche en cours'}${n ? ` · <em class="bad">${n} en retard</em>` : ''}</small></span><i aria-hidden="true">›</i></button>`;
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest?.('[data-reprendre]'), s = b && morceaux(b.dataset.reprendre); if (s) (await import('./retour-bureau')).ouvrir(lire(s));
});
