// @ts-nocheck
/* Les trois listes de l'onglet Travaux sur ordinateur (refonte, étape 4) : Tâches, Artisans, Calendrier. Une ligne ouvre sa fiche à droite. */
import { C, S, end, esc, eur, fd, pd, tasks } from './state';
import { DAY, LOTS, STL, TODAY } from './ref';
import { span } from './derive';
import { artisansDe, aChoisir, aConfier, devisDe } from './artisans';
import { lateDays, stateTxt } from './etat';
import { roT, voit } from './droits';
import { pl } from './typo';
import { liste } from './liste';
import { V } from './vars';
import { blocSuite, fantome, montree, reports } from './decalage';
import { ligneAjout } from './saisie-rapide';
import { aReprendre } from './reprise';
import { duTelephone } from './phone';
import { voirAvancer } from './avancer';
import { E, FLECHE, bouton, jour, retardTxt, tete } from './travaux-outils';

const debut = (a, b) => pd(a.d) - pd(b.d);
const ajout = () => (roT() ? '' : bouton('data-new', 'Ajouter une tâche'));
const choisie = (id) => S.v.k === 'task' && S.v.id === id;
const VIDE = 'Notez une tâche : le calendrier et le budget se remplissent tout seuls.';

// ------------------------------------------------------------------ tâches
/** Où se range une tâche. */
export const groupe = (t) => (t.st === 'done' ? 'Terminées' : lateDays(t) ? 'En retard' : t.st === 'doing' ? 'En cours' : 'Ensuite');
function titres(T, ici) {
  const n = T.filter((t) => t.st === 'doing').length, f = T.filter((t) => t.st === 'done').length, fin = Math.max(...T.map(end));
  if (!T.length) return tete('Vos travaux', VIDE, ajout(), 'travaux', ici);
  return tete(n ? `${pl(n, 'tâche')} en cours` : 'Aucune tâche en cours', f === T.length ? 'Toutes les tâches sont terminées.' : `${pl(f, 'terminée')} sur ${T.length}. Fin prévue le ${fd(fin, { day: 'numeric', month: 'long', year: 'numeric' })}.`, ajout(), 'travaux', ici);
}
const etat = (t) => (roT() && !S.art ? `<span class="t4e ${t.st}">${STL[t.st] || STL.todo}</span>`
  : `<select class="f t4e ${esc(t.st)}" data-t4st="${esc(t.id)}" aria-label="État : ${esc(t.t)}">${Object.entries(STL).map(([k, n]) => `<option value="${k}"${k === t.st ? ' selected' : ''}>${n}</option>`).join('')}</select>`);
function ligne(t) {
  const r = lateDays(t), qui = aChoisir(t.a) ? 'À confier à un artisan' : esc(t.a);
  return `<div class="t4t${choisie(t.id) ? ' on' : ''}"><button class="t4o" data-task="${esc(t.id)}"${choisie(t.id) ? ' aria-current="true"' : ''}><span class="t4d">${t.d ? `<b>${new Date(pd(t.d)).getDate()}</b>${fd(pd(t.d), { month: 'short' })}` : '<b>?</b>'}</span><i class="t4m ${t.st === 'done' ? 'fait' : r ? 'tard' : ''}"></i><span class="t4n"><b>${esc(t.t)}</b><small>${t.rep ? '<em class="grep">À reprendre</em> ' : ''}${qui}${r ? ` <em class="tard">${retardTxt(r)}</em>` : t.st === 'todo' && t.d && pd(t.d) < TODAY ? ' <em>Devait commencer</em>' : ''}</small></span></button>${etat(t)}</div>`;
}
export function vTaches() {
  const T = tasks().sort(debut), R = S.art ? null : aReprendre(), G = { 'En retard': [], 'En cours': [], Ensuite: [], Terminées: [] };
  for (const t of T) G[E.figeT.get(t.id) || groupe(t)].push(t);
  const f = G['Terminées'].length;
  return `${titres(T, 'chantier')}${V.nouveau?.() || ''}${duTelephone(true)}
  ${S.art && T.length && !T.some(voit) ? '<p class="note">Aucune tâche ne vous est confiée pour l\'instant. Demandez au propriétaire de vous confier les vôtres, depuis leur fiche.</p>' : ''}
  ${Object.entries(G).filter(([n, L]) => L.length && (n !== 'Terminées' || E.finies)).map(([n, L]) => `<section class="t4g"><h3>${n}</h3>${liste(L.map(ligne))}</section>`).join('')}
  ${f ? `<button class="t4p" data-t4finies aria-expanded="${E.finies}">${E.finies ? 'Masquer les tâches terminées' : f > 1 ? `Voir les ${f} tâches terminées` : 'Voir la tâche terminée'}</button>` : ''}
  ${R ? `<p class="t4u"><button class="t4p" data-reprendre="${esc(R.h)}">Reprendre : ${esc(R.n)}</button></p>` : ''}`;
}

// ------------------------------------------------------------------ artisans
export function vArtisans() {
  const A = artisansDe(), conf = aConfier(), ici = S.v.k === 'artisan' ? S.v.id : '', ro = S.ro;
  const nA = A.reduce((s, a) => s + a.accepter, 0), nD = A.filter((a) => a.du).length;
  const dits = [nA && `${nA} devis à accepter`, conf.length && `${pl(conf.length, 'tâche')} à confier`, nD && `${pl(nD, 'artisan')} ${nD > 1 ? 'attendent' : 'attend'} un paiement`].filter(Boolean).join(', ');
  const sous = A.length || conf.length ? `${dits || 'Tout est à jour'}.` : 'Notez un artisan ou un devis : vous suivrez ici ses tâches et ce que vous lui devez.';
  const h = tete(A.length ? pl(A.length, 'artisan') : 'Vos artisans', sous, ro ? '' : bouton('data-t4new="devis"', 'Ajouter un devis', '') + bouton('data-t4new="artisan"', 'Ajouter un artisan'), 'travaux', 'artisans');
  const lig = (a) => {
    const n = [a.cours && `${a.cours} en cours`, a.venir && `${a.venir} à venir`, !a.cours && !a.venir && a.finies && pl(a.finies, 'terminée')].filter(Boolean).join(', ') || 'Aucune tâche';
    const d = a.accepter ? `<b>${a.accepter} à accepter</b>` : a.attendre ? `${a.attendre} à recevoir` : a.acceptes ? `Accepté${a.acceptes > 1 ? 's' : ''}` : a.ecartes ? 'Écarté' : 'Aucun';
    return `<button class="t4o t4ta" data-artisan="${esc(a.id)}"${a.id === ici ? ' aria-current="true"' : ''}><i class="t4m ${a.fini && a.T.length ? 'fait' : a.retards || a.du ? 'tard' : ''}"></i>
     <span class="t4n"><b>${esc(a.n)}</b><small>${a.lots.map((l) => LOTS[l].n).join(', ') || 'Métier à préciser'}</small></span>
     <span><em class="vh">Tâches : </em>${n}${a.retards ? `<small class="tard">${pl(a.retards, 'tâche')} en retard</small>` : ''}</span><span class="t4q"><em class="vh">Devis : </em>${d}</span>
     <span class="t4e2"><em class="vh">À payer : </em>${a.du ? `<b class="tard">${eur(a.du)}</b><small class="tard">En retard</small>` : a.reste ? '<b>Rien</b>' : a.paye ? '<b>Tout payé</b>' : '<b class="vh">Rien</b>'}${a.reste ? `<small>Reste ${eur(a.reste)}</small>` : ''}</span></button>`;
  };
  return `${h}${A.length ? `<section class="t4g t4ga" aria-label="Artisans"><div class="t4ta t4th" aria-hidden="true"><span></span><span>Artisan</span><span>Tâches</span><span>Devis</span><span>À payer</span></div>${liste(A.map(lig))}</section>` : ''}
  ${conf.length ? `<section class="t4g"><h3>À confier à un artisan</h3>${liste(conf.map((t) => { const d = devisDe(t); return `<button class="t4o t4tc" data-task="${esc(t.id)}"${choisie(t.id) ? ' aria-current="true"' : ''}><i class="t4m"></i><span class="t4n"><b>${esc(t.t)}</b><small>${t.d ? `Le ${jour(t.d)}` : 'Sans date'}</small></span><span class="t4q">${d.e === 'recu' ? `<b>${d.n}</b>` : d.n}</span></button>`; }))}</section>` : ''}`;
}

// ------------------------------------------------------------------ calendrier
const majuscule = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export function vCalendrier() {
  const T = tasks().filter((t) => t.d).sort(debut), sans = tasks().filter((t) => !t.d), h = titres(tasks(), 'planning');
  const vite = roT() ? '' : `<details class="t4vite" data-rub="vite"${E.rub.has('vite') ? ' open' : ''}><summary>Ajouter plusieurs tâches à la suite${FLECHE}</summary>${ligneAjout()}</details>`;
  if (!T.length) return h + vite;
  const R = reports(); // décalages proposés : montrés en pointillé avant d'être acceptés
  let [a, b] = span(); b = Math.max(b, ...R.map((x) => end({ ...C.tasks[x.id], d: x.d })));
  const d0 = new Date(a), d1 = new Date(b); d0.setDate(1); a = +d0; d1.setMonth(d1.getMonth() + 1, 1); b = +d1;
  const pc = (t) => (t - a) / (b - a) * 100, mois = []; for (const m = new Date(a); +m < b; m.setMonth(m.getMonth() + 1)) mois.push(+m);
  // chantier long : un nom de mois sur deux ou trois, pour qu'ils ne se touchent pas
  const pas = Math.ceil(mois.length / 12);
  const barre = (t0) => {
    const t = montree(t0), P = R.find((x) => x.id === t.id), x = pc(pd(t.d)), w = Math.max(.8, pc(end(t)) - x), r = lateDays(t), dit = r ? `+ ${r} j` : t.st === 'done' ? 'Terminée' : '';
    return `<button class="gtr${choisie(t.id) ? ' on' : ''}" data-task="${esc(t.id)}"${choisie(t.id) ? ' aria-current="true"' : ''}${roT() ? '' : ' aria-describedby="gaide"'}><span class="gtl"><b title="${esc(t.t)}">${esc(t.t)}</b>${t.rep ? ' <em class="grep">À reprendre</em>' : ''}<em class="vh">, ${stateTxt(t)}, du ${jour(t.d)} au ${jour(end(t))}</em></span><span class="gtk" aria-hidden="true"><i class="gb ${esc(t.st)}${r ? ' late' : ''}" style="left:${x}%;width:${w}%">${roT() ? '' : '<span class="gbe"></span>'}</i>${dit ? `<em class="t4j${r ? ' tard' : ''}${x + w > 82 ? ' g' : ''}" style="${x + w > 82 ? `right:calc(${100 - x}% + 8px)` : `left:calc(${x + w}% + 8px)`}">${dit}</em>` : ''}${P ? fantome(t, P.d, pc) : ''}</span></button>`;
  };
  return `${h}<section class="gantt t4cal${roT() ? '' : ' gmv'}" aria-label="Frise des travaux" data-a="${a}" data-b="${b}">
   <div class="gth"><span class="gtl">Tâche</span><span class="gtk">${mois.map((m, i) => (i % pas ? '' : `<i style="left:${pc(m)}%;width:${pc(mois[i + pas] || b) - pc(m)}%">${majuscule(fd(m, { month: 'short' }))}${!i || new Date(m).getMonth() < pas ? ' ' + new Date(m).getFullYear() : ''}</i>`)).join('')}</span></div>
   <div class="gbody" style="--today:${pc(TODAY).toFixed(2)}">${T.map(barre).join('')}${TODAY > a && TODAY < b ? '<span class="t4auj" aria-hidden="true">Aujourd\'hui</span>' : ''}</div></section>
  ${sans.length ? `<p class="note">${pl(sans.length, 'tâche')} sans date : ${sans.map((t) => `<button class="lnk" data-task="${esc(t.id)}">${esc(t.t)}</button>`).join(', ')}</p>` : ''}
  ${roT() ? '' : '<p class="note gaide" id="gaide">Glissez une barre pour changer ses dates, ou son bord droit pour sa durée. Au clavier : flèches gauche et droite pour un jour, avec Maj pour une semaine, + et − pour la durée.</p>'}
  ${S.v.k === 'task' && V.suite?.id === S.v.id ? '' : blocSuite()}${vite}<p class="t4u">${voirAvancer().replace('class="b s"', 'class="t4p"')}<button class="t4p" data-goboard>Suivi des poses</button></p>`;
}
