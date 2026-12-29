// @ts-nocheck
/* Le Budget sur ordinateur (refonte, étape 4) : combien il reste, puis ce qu'il faut payer, du plus en retard au plus lointain. */
import { C, S, esc, eur, meta, tasks, ymd } from './state';
import { canPay, devisARattacher } from './pay';
import { aChoisir } from './artisans';
import { encartEstimation } from './fourchette';
import { liste } from './liste';
import { E, FLECHE, PLUS, caseP, ic, jourC, tete } from './travaux-outils';

const SUITE = 3;
const ligne = ({ t, x, tard }) => {
  const nom = x.n || 'Paiement', on = S.v.k === 'task' && S.v.id === t.id;
  return `<div class="t4y${on ? ' on' : ''}">${caseP(t, x, `${nom}, ${t.t}`)}<button class="t4o" data-task="${esc(t.id)}"${on ? ' aria-current="true"' : ''}><span class="t4n"><b>${esc(t.t)}</b><small>${esc(nom)}${aChoisir(t.a) ? '' : `, ${esc(t.a)}`}</small></span><span class="t4yd ${x.p ? 'fait' : tard ? 'tard' : ''}">${x.p ? 'Payé' : x.d ? `Le ${jourC(x.d)}` : 'Sans date'}</span><strong>${eur(+x.m || 0)}</strong></button></div>`;
};
export function vBudget() {
  const M = meta(), T = tasks(), td = ymd(Date.now()), prevu = T.reduce((s, t) => s + (+t.b || 0), 0), paye = T.reduce((s, t) => s + (+t.s || 0), 0);
  const reste = Math.max(0, prevu - paye), imp = Math.round(prevu * (+M.marge || 0) / 100), env = +M.env || 0, libre = env - prevu - imp, tot = Math.max(env, prevu + imp) || 1;
  const P = T.flatMap((t) => (t.pay || []).filter((x) => !x.p || E.figeP.has(x.id)).map((x) => ({ t, x, tard: !!x.d && x.d < td }))).sort((a, b) => (a.x.d || '9').localeCompare(b.x.d || '9'));
  const R = P.filter((p) => p.tard), V2 = P.filter((p) => !p.tard), som = (L) => L.filter(({ x }) => !x.p).reduce((s, { x }) => s + (+x.m || 0), 0), hors = reste - som(P);
  const vus = E.tousP ? V2 : V2.slice(0, SUITE), rest = V2.length - vus.length;
  const barre = [['Payé', paye, 'fait'], ['Reste à payer', reste, 'reste'], ['Gardé pour les imprévus', imp, 'imp']];
  const groupe = (n, L, s, c = '') => (L.length ? `<section class="t4g"><h3><span>${n}</span><span class="${c}">${eur(s)}</span></h3>${liste(L.map(ligne))}</section>` : '');
  const menu = E.menu === 'budget' ? `<div class="t4mn" role="menu" aria-label="Aides et imprévus"><button role="menuitem" data-t4new="aides"><i>${ic('euro')}</i><span><b>Aides et subventions</b></span></button><button role="menuitem" data-t4new="imprevus"><i>${ic('bouclier')}</i><span><b>Part gardée pour les imprévus</b><small>${+M.marge || 0} % des travaux</small></span></button>${Object.keys(C.rooms).length ? `<button role="menuitem" data-goqty><i>${ic('metre')}</i><span><b>Estimer les travaux</b><small>D'après les quantités du plan</small></span></button>` : ''}</div>` : '';
  return `${tete(!env ? 'Votre budget' : libre >= 0 ? `${eur(libre)} encore libres` : `${eur(-libre)} de trop`, env ? 'Une fois tout payé, imprévus compris.' : S.ro ? 'Le budget total n\'est pas encore fixé.' : 'Écrivez la somme que vous pouvez dépenser. Le reste se calcule d\'après vos tâches.', canPay() ? `<button class="b p" data-depnew>${PLUS}Noter une dépense</button>` : '')}
  <section class="t4bu" aria-label="Où va votre budget"><div><label>Mon budget<span class="uin"><input class="f" id="t4-env" type="text" inputmode="numeric" data-mf="env" autocomplete="off" placeholder="40 000" value="${env ? env.toLocaleString('fr-FR').replace(/\u202f/g, ' ') : ''}" aria-label="Mon budget en euros"${S.ro ? ' disabled' : ''}><i>€</i></span></label>
   ${prevu ? barre.map(([n, v, c]) => `<div class="t4bv"><span><i class="${c}"></i>${n}</span><b>${eur(v)}</b></div>`).join('') : ''}</div>${prevu ? `<div class="t4ba" aria-hidden="true">${barre.map(([, v, c]) => `<i class="${c}" style="width:${100 * v / tot}%"></i>`).join('')}</div>` : ''}</section>
  ${encartEstimation()}
  <div class="t4ti"><h3>À payer</h3><div class="t4mw"><button class="t4me" data-t4menu="budget" aria-haspopup="menu" aria-expanded="${E.menu === 'budget'}">Aides et imprévus${FLECHE}</button>${menu}</div></div>
  ${groupe('En retard', R, som(R), 'tard')}${groupe('À venir', vus, som(V2))}
  ${rest ? `<button class="t4p" data-t4tous>${rest > 1 ? `Voir les ${rest} suivants` : 'Voir le suivant'}</button>` : ''}
  ${P.length ? '' : '<p class="t4rien">Rien à payer pour l\'instant.</p>'}
  ${hors > 1 ? `<p class="note">${eur(hors)} restent à payer sans date prévue. Les dates se notent dans la fiche de chaque tâche.</p>` : ''}
  ${P.some(({ x }) => !x.p && x.d) ? '<p class="t4u"><button class="t4p" data-agenda="paiements">Ajouter ces dates à mon agenda</button></p>' : ''}
  ${devisARattacher()}`;
}
