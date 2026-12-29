// @ts-nocheck
/* Dossier d'urbanisme : à partir de la maquette (existant / projet) et de quelques questions,
   - dit quelle autorisation demander (rien, déclaration préalable, permis de construire, architecte) ;
   - liste les pièces du bordereau de la déclaration préalable (cerfa 16702) avec leur état ;
   - génère les pièces graphiques numérotées (DPC1, DPC2, DPC4 avant / après…).
   Règles reprises du code de l'urbanisme (R.421-9, R.421-14, R.421-17, R.431-2), en version simplifiée :
   le service urbanisme de la mairie reste seul juge. */
import { cerfaMissing, downloadCerfa, vCerfa } from './cerfa';
import { C, S, esc, levels, meta, roomsOf } from './state';
import { commit, put } from './save';
import { houseSurf, roomSurf } from './surfaces';
import { echecPdf } from './outils-pdf';
import { footprintPlan, site, unionArea } from './site';
import { opPh } from './phase';
import { extChanges, menuManque, menuiseries, vMenuis } from './menuis';
import { OK } from './openings';
import { wallsOf } from './walls';
import { dossierSheets, downloadDossier, popt, prepareMaps, situMap, withPhase } from './print';
import { photoOk, preparePhotos, vPhotos } from './photos';
import { noticeOk, vNotice, writeNotice } from './notice';
import { derogOk, vDerog, writeDerog } from './derog';
import { facAfter, facChanges } from './facade';
import { roofChanges, roofDrawn } from './roof';
import { roofSummary } from './roofui';
import { aspectOk, asp, prepareAspect, vAspect } from './aspect';
import { insOk, mountInsert, prepareInsert, vInsert } from './insert';
import { pill } from './phase';
import { tip } from './gloss';
import { ensureUrba, fetchUrba, urba, urbaAns, urbaNote, urbaProts } from './urba';
import { doux } from './liste';
import { pl } from './typo';
import { ETAPE } from './retour-dossier';
import { tete } from './travaux-outils';
import '../styles/etape-4.css';

const m2 = v => (Math.round(v * 10) / 10).toLocaleString('fr-FR') + ' m²';
/** Réponses aux questions : celles données à la main, sinon la détection du Géoportail de l'urbanisme, sinon « je ne sais pas ». */
export function dpAns() {
  const dp = meta().dp || {}, au = urbaAns(), A = { zoneU: 'nsp', prot: 'nsp', vue: 'oui', aspect: 'oui', toit: 'non', terrain: 'non', derog: 'non', ...dp }, auto = {}, guess = {};
  // réponse non donnée par l'utilisateur : supposée, à confirmer (audit passe 3, P11)
  for (const k of ['vue', 'toit', 'terrain', 'derog']) if (dp[k] == null) guess[k] = true;
  if (roofChanges().any) au.toit = 'oui';
  for (const k in au) if (dp[k] == null || dp[k] === 'nsp') { A[k] = au[k]; auto[k] = true }
  for (const k in auto) delete guess[k];
  A.auto = auto; A.guess = guess; A.prots = auto.prot ? urbaProts() : [A.prot === 'oui' ? 'mh' : A.prot];
  return A;
}

/** Ce que la maquette dit du projet. */
export function dpFacts() {
  const R = Object.values(C.rooms || {}), sd = r => r.type === 'exterieur' ? 0 : roomSurf(r).sdp;
  const sdpCree = R.filter(r => r.ph === 'neuf').reduce((a, r) => a + sd(r), 0), sdpSupp = R.filter(r => r.ph === 'demol').reduce((a, r) => a + sd(r), 0);
  const sdpE = withPhase('existant', () => houseSurf().sdp), sdpP = withPhase('projet', () => houseSurf().sdp);
  const emp = ph => withPhase(ph, () => unionArea(footprintPlan().P));
  const empE = emp('existant'), empP = emp('projet');
  const O = extChanges();
  const ouv = { neuf: O.filter(o => opPh(o) === 'neuf'), demol: O.filter(o => opPh(o) === 'demol'), remplace: O.filter(o => opPh(o) === 'remplace') };
  const extWalls = Object.values(C.walls || {}).filter(w => ['neuf', 'demol'].includes(w.ph) && w.k === 'porteur').length;
  return { sdpE, sdpP, sdpCree, sdpSupp, empE, empP, empCree: Math.max(0, empP - empE), empSupp: Math.max(0, empE - empP), ouv, extWalls, has: levels().some(l => roomsOf(l.id).length) };
}

/** Quelle autorisation, et pourquoi. */
export function dpVerdict(F = dpFacts(), A = dpAns()) {
  const why = [], cree = Math.max(F.sdpCree, F.empCree), U = A.zoneU === 'oui', prot = ['oui', 'mh', 'spr', 'classe'].includes(A.prot);
  const fch = facChanges(), facade = F.ouv.neuf.length + F.ouv.demol.length > 0 || (F.ouv.remplace.length > 0 && A.aspect !== 'non') || fch, toit = A.toit === 'oui';
  let k = 'rien';
  if (cree > 40) { k = 'pc'; why.push(`Vous créez ${m2(cree)} : au-delà de 40 m², il faut un permis de construire.`) }
  else if (cree > 20 && !U) { k = 'pc'; why.push(`Vous créez ${m2(cree)} : au-delà de 20 m² hors zone urbaine d'un PLU, il faut un permis de construire${A.zoneU === 'nsp' ? ' (40 m² si le terrain est en zone U : à vérifier)' : ''}.`) }
  else if (cree > 20 && F.sdpE + cree > 150) { k = 'pc'; why.push(`Entre 20 et 40 m² en zone U, la déclaration suffit sauf si la maison dépasse alors 150 m² : ce serait ${m2(F.sdpE + cree)}.`) }
  else if (cree > 5) { k = 'dp'; why.push(`Vous créez ${m2(cree)} (entre 5 et ${U ? 40 : 20} m²) : déclaration préalable.`) }
  if (k === 'rien' && fch) { k = 'dp'; why.push(`Vous changez l'aspect des façades (${facAfter().toLowerCase()}) : déclaration préalable.`) }
  else if (k === 'dp' && fch && !why.some(w => /façades/.test(w))) why.push(`Les façades changent d'aspect (${facAfter().toLowerCase()}) : décrites dans le même dossier.`);
  if (k === 'rien' && facade) { k = 'dp'; why.push('Vous modifiez l\'aspect extérieur (ouvertures créées, supprimées ou menuiseries d\'aspect différent) : déclaration préalable.') }
  else if (k === 'dp' && facade && !why.some(w => /façades/.test(w))) why.push('Les façades changent aussi : elles sont décrites dans le même dossier.');
  if (k === 'dp' && toit && !why.some(w => /toiture/.test(w))) why.push('La toiture change aussi (fenêtres de toit, couverture) : elle est décrite dans le même dossier.');
  if (k === 'rien' && toit) { k = 'dp'; why.push('Vous modifiez la toiture (fenêtre de toit, matériau, couleur) : déclaration préalable.') }
  if (A.derog === 'oui') { if (k === 'rien') { k = 'dp'; why.push('L\'isolation par l\'extérieur change l\'aspect de la maison : déclaration préalable, avec la note de dérogation au PLU (DPC8-1).') } else if (k === 'dp') why.push('Vous dépassez une règle du PLU pour isoler : la note de dérogation (DPC8-1) est jointe au dossier.') }
  if (k === 'rien' && prot) { k = 'dp'; why.push('En secteur protégé, même des travaux légers (ravalement, menuiseries) demandent une déclaration.') }
  if (k === 'rien') why.push(cree > 0 ? `Moins de 5 m² créés et rien ne change en façade : pas d'autorisation d'urbanisme.` : 'Rien ne change à l\'extérieur pour l\'instant : pas d\'autorisation d\'urbanisme. Dessinez vos travaux sur le plan, dans « Après travaux ».');
  const archi = k === 'pc' && F.sdpE + cree > 150;
  if (archi) why.push(`Après travaux la maison ferait ${m2(F.sdpE + cree)} de surface de plancher : au-delà de 150 m², un architecte doit signer le projet.`);
  if (prot) why.push('Abords d\'un monument historique ou site protégé : l\'architecte des Bâtiments de France donne son avis, le délai passe à 2 mois.');
  return { k, why, archi, facade, toit, prot, cree };
}

/** Pièces du bordereau de la déclaration préalable. */
export function dpPieces(F = dpFacts(), A = dpAns(), V = dpVerdict(F, A)) {
  const S0 = !!site(), vue = A.vue !== 'non' || V.prot, vol = F.sdpCree + F.sdpSupp + F.empCree + F.empSupp > .5;
  // DPC4 : les façades ne disent rien d'une menuiserie sans matériau ni couleur, ni d'une toiture modifiée mais pas dessinée
  const mz = menuManque(), rt = A.toit === 'oui' && !roofChanges().any;
  const P = [
    { c: 'DPC1', n: 'Plan de situation', req: true, why: 'Obligatoire dans tous les cas.', st: S0 ? 'ok' : 'todo', todo: 'Situez la maison sur le cadastre.' },
    { c: 'DPC2', n: 'Plan de masse coté (avant / après)', req: vol, why: vol ? 'Le volume de la maison change.' : 'Seulement si le volume change (extension, démolition).', st: S0 ? 'ok' : 'todo', todo: 'Situez la maison sur le cadastre.' },
    { c: 'DPC3', n: 'Plan en coupe du terrain', req: A.terrain === 'oui', why: A.terrain === 'oui' ? 'Le profil du terrain change.' : 'Seulement si le profil du terrain change (terrassement, piscine…).', st: F.has ? 'part' : 'todo', todo: 'Coupe du bâtiment générée ; le terrain y est approché.' },
    { c: 'DPC4', n: 'Façades et toitures (avant / après)', req: V.facade || V.toit || vol, why: V.facade || V.toit || vol ? 'Les façades ou la toiture changent.' : 'Seulement si les façades ou la toiture changent.', st: !F.has ? 'todo' : mz || rt ? 'part' : 'ok', todo: !F.has ? 'Tracez les pièces et les ouvertures.' : [mz ? `Précisez le matériau et la couleur de ${pl(mz, 'menuiserie')} (étape Matière et couleur).` : '', rt ? 'Dessinez ce qui change en toiture.' : ''].filter(Boolean).join(' ') },
    { c: 'DPC5', n: 'Représentation de l\'aspect extérieur', req: asp().on, why: asp().on ? 'Perspective 3D avant / après jointe.' : 'Facultative : si les façades ne suffisent pas à comprendre le projet.', st: asp().on ? aspectOk() : 'soon', todo: 'Images 3D avant / après : à activer sous « Images en 3D ».' },
    { c: 'DPC6', n: 'Insertion du projet dans son environnement', req: vue && (V.facade || vol), why: 'Si le projet se voit depuis la rue ou en secteur protégé.', st: insOk(), todo: insOk() === 'todo' ? 'Ajoutez la photo de loin ou de près : la maison 3D y sera incrustée.' : 'Calez la maison 3D sur la photo.' },
    { c: 'DPC7', n: 'Photographie de près', req: vue, why: 'Situe le terrain dans son environnement proche.', st: photoOk('dpc7'), todo: photoOk('dpc7') === 'part' ? 'Placez le point de prise de vue.' : 'Ajoutez la photo.' },
    { c: 'DPC8', n: 'Photographie de loin', req: vue, why: 'Situe le terrain dans le paysage.', st: photoOk('dpc8'), todo: photoOk('dpc8') === 'part' ? 'Placez le point de prise de vue.' : 'Ajoutez la photo.' },
    { c: 'DPC8-1', n: 'Note de dérogation au PLU (isolation, protection solaire)', req: A.derog === 'oui', why: A.derog === 'oui' ? 'Vous demandez à dépasser une règle du PLU pour isoler la maison.' : 'Seulement pour dépasser une règle du PLU (recul, hauteur) afin d\'isoler par l\'extérieur.', st: derogOk(), todo: derogOk() === 'todo' ? 'Cochez les travaux concernés.' : 'Indiquez l\'épaisseur, les façades et les règles dépassées.' },
    { c: 'DPC11', n: 'Notice des matériaux et modalités d\'exécution', req: V.prot, why: 'Aux abords d\'un monument historique, site patrimonial remarquable ou site classé.', st: noticeOk(F), todo: noticeOk(F) === 'todo' ? 'Décrivez les matériaux et teintes.' : 'Précisez matériau et teinte de chaque menuiserie.' },
  ];
  return V.k === 'rien' ? P.map(p => ({ ...p, req: false })) : P;
}
export const dpNeed = (P = dpPieces()) => { const r = c => P.find(p => p.c === c).req; return { dpc2: r('DPC2'), dpc3: r('DPC3'), dpc4: r('DPC4'), dpc5: r('DPC5'), dpc6: r('DPC6'), dpc11: r('DPC11'), dpc81: r('DPC8-1'), dpc7: r('DPC7'), dpc8: r('DPC8'), toit: dpAns().toit === 'oui' } };

// ------------------------------------------------------------------ vue
const Q = [
  ['zoneU', 'Le terrain est-il en zone urbaine (U) du PLU ?', 'En zone U, la déclaration suffit jusqu\'à 40 m² créés (20 m² ailleurs).'],
  ['prot', 'Est-il en secteur protégé ?', 'Abords d\'un monument historique (500 m environ), site patrimonial remarquable ou site classé.', [['non', 'Non'], ['mh', 'Abords d\'un monument historique'], ['spr', 'Site patrimonial remarquable'], ['classe', 'Site classé ou inscrit'], ['nsp', 'Je ne sais pas']]],
  ['vue', 'Les travaux se voient-ils depuis la rue ?', 'Ajoute les photos et l\'insertion paysagère au dossier.'],
  ['toit', 'Touchez-vous à la toiture ?', 'Fenêtre de toit, changement de tuiles, de couleur, panneaux solaires…'],
  ['terrain', 'Modifiez-vous le niveau du terrain ?', 'Terrassement, rampe, piscine enterrée…'],
  ['derog', 'Isolez-vous en dépassant une règle du PLU ?', 'Isolation par l\'extérieur qui empiète sur un recul, toiture rehaussée pour l\'isoler, brise-soleil en saillie : dérogation possible jusqu\'à 30 cm.'],
];
const YN = [['oui', 'Oui'], ['non', 'Non'], ['nsp', 'Je ne sais pas']];
const KIND = { rien: 'Aucune demande à faire', dp: 'Déclaration préalable de travaux', pc: 'Permis de construire' };
const ST = { ok: ['Prête', 'ok'], part: ['À compléter', 'part'], todo: ['À préparer', 'todo'], soon: ['À joindre vous-même', 'soon'] };

let V_MAPS = false;
/** Ligne « Géoportail » sous les questions zone U et secteur protégé. */
function geo(k, A) {
  const g = A.guess && A.guess[k] ? '<small class="dpu dpg">Supposé, à confirmer : choisissez la bonne réponse.</small>' : '';
  if (k === 'toit') return g + (dpFacts().has && (A.toit === 'oui' || roofDrawn()) ? `<small class="dpu dprf"><i>Toiture</i> ${roofDrawn() ? esc(roofSummary()) : 'pas encore dessinée'}${S.ro ? '' : ' <button class="lnk" data-roofgo>Dessiner la toiture</button>'}</small>` : '');
  if (g) return g;
  if (k === 'zoneU' && !site() && A.zoneU === 'nsp') return '<small class="dpu dpg">Situez la maison (adresse) pour le détecter.</small>';
  if (!['zoneU', 'prot'].includes(k) || !site()) return '';
  const u = urba(), t = urbaNote(k, u), au = urbaAns(u), ro = S.ro;
  if (!t) return '';
  const diff = !A.auto[k] && au[k] && au[k] !== A[k] && A[k] !== 'nsp';
  const link = k === 'zoneU' && u && u.zone && u.zone.url ? ` <a href="${esc(u.zone.url)}" target="_blank" rel="noopener">Règlement</a>` : '';
  const btn = u && u.err && !ro ? ' <button class="lnk" data-dpurba>Réessayer</button>' : diff && !ro ? ` <button class="lnk" data-dpauto="${k}">Reprendre la détection</button>` : '';
  return `<small class="dpu${u && u.err ? ' err' : ''}${A.auto[k] ? ' on' : ''}"><i>Géoportail</i> ${esc(t)}${link}${btn}${diff ? '<br>Vous avez répondu autrement : votre réponse est gardée.' : ''}</small>`;
}
// ------------------------------------------------------------------ étapes (refonte, étape 4) : la réponse d'abord, puis une étape à la fois
const COCHE = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>';
/** Outils montrés et rubriques dépliées, puis étapes passées sans être finies. Le temps de la visite, jamais enregistré. */
const VUS = new Set(), TARD = new Set();
/** Une étape n'est faite que si tout y est : la passer la laisse « À compléter ». a : ce qu'on y fait · fd : ce qui est fait. */
function etapes(F, A, V, P, need) {
  const dp = meta().dp || {}, L = [{ k: 'rep', n: 'Vos réponses', a: `${F.ouv.remplace.length ? 3 : 2} questions`, ok: !!dp.q1, fd: 'Répondu' }];
  if (V.k !== 'dp') return L;
  const mz = need.dpc4 ? menuiseries() : [], st = (c) => P.find((p) => p.c === c);
  if (mz.length) { const m = menuManque(mz); L.push({ k: 'fen', n: mz.every((x) => F.ouv.remplace.includes(x.o) || opPh(x.o) === 'neuf') ? 'Vos nouvelles fenêtres' : 'Vos portes et fenêtres', a: 'Matière et couleur', ok: !m, fd: 'Matière et couleur choisies', reste: m, nb: mz.length }); }
  const ph = ['DPC7', 'DPC8', 'DPC6'].map(st).filter((p) => p.req);
  if (ph.length) L.push({ k: 'photo', n: 'Photos de la maison', a: 'De près, puis de loin', ok: ph.every((p) => p.st === 'ok'), fd: pl(ph.filter((p) => p.c !== 'DPC6').length, 'photo') });
  // la coupe du terrain reste approchée : elle n'empêche pas de finir
  L.push({ k: 'plan', n: 'Plans et façades', a: 'Dessinés par Ma Réno', ok: !!dp.q4 && P.every((p) => !p.req || ph.includes(p) || p.c === 'DPC3' || p.st === 'ok' || p.c === 'DPC4' && !!menuManque() && !dpAnsToit()), fd: 'Planches vérifiées' });
  L.push({ k: 'form', n: 'Formulaire', a: 'Prérempli, à signer', ok: !!site() && !cerfaMissing().length, fd: 'Formulaire rempli' });
  return L;
}
/** Toiture annoncée, mais pas dessinée. */
const dpAnsToit = () => dpAns().toit === 'oui' && !roofChanges().any;
const phrase = (V, L) => {
  const M = V.k === 'dp' ? [1, 2] : [2, 3], mois = `Réponse de la mairie en ${M[V.prot ? 1 : 0]} mois après le dépôt.`, n = L.filter((e) => e.ok).length;
  return V.k === 'rien' ? 'Vos travaux ne changent pas l\'extérieur de la maison.'
    : V.k === 'pc' ? `${mois}${V.archi ? ' Un architecte doit signer le projet.' : ''} Ma Réno ne prépare pas encore ce dossier : vos plans en PDF restent disponibles depuis le plan.`
      : `${mois} ${n === L.length ? 'Votre dossier est prêt à déposer.' : `Dossier : ${pl(n, 'étape')} sur ${L.length}.`}`;
};
const dit = (e, i) => (e.ok ? e.fd : TARD.has(e.k) || ETAPE.n > i + 1 ? 'À compléter' : e.a);
const plier = (k, nom, sous, corps) => `<details class="dpo" data-dpo="${k}"${VUS.has(k) ? ' open' : ''}><summary>${nom}${sous ? `<span>${sous}</span>` : ''}</summary>${corps}</details>`;

function questions(F, A) {
  const ro = S.ro ? ' disabled' : '';
  const ligne = (k, t, a, plus = '') => { const v = A[k] === 'non' || A[k] === 'nsp' ? A[k] : 'oui'; return `<div class="dpqr"><div><b>${t}</b><small>${a}</small>${geo(k, A)}${plus}</div><div class="dpyn" role="group" aria-label="${t}">${[['oui', 'Oui'], ['non', 'Non']].map(([x, n]) => `<button type="button" data-dpq="${k}:${k === 'prot' && x === 'oui' ? 'mh' : x}" aria-pressed="${v === x}"${ro}>${n}</button>`).join('')}</div></div>`; };
  const lequel = Q.find((q) => q[0] === 'prot')[3].filter(([v]) => !['non', 'nsp'].includes(v)), sup = ['vue', 'terrain', 'derog'].filter((k) => A.guess[k]).length + (A.zoneU === 'nsp' ? 1 : 0);
  return `<div class="dpq">${ligne('toit', 'Changez-vous l\'aspect du toit ?', 'Fenêtre de toit, autre matériau, panneaux solaires.')}
   ${F.ouv.remplace.length ? ligne('aspect', 'Vos nouvelles fenêtres seront-elles différentes ?', 'Autre matière, autre couleur ou autre découpage.') : ''}
   ${ligne('prot', 'Êtes-vous près d\'un monument historique ?', 'À moins de 500 mètres, l\'architecte des Bâtiments de France donne son avis.', ['non', 'nsp'].includes(A.prot) ? '' : pill('dpq', lequel.map(([v, n]) => ['prot:' + v, n]), 'prot:' + (A.prot === 'oui' ? 'mh' : A.prot), ' aria-label="Quel secteur protégé"'))}
   ${plier('q', 'Autres questions', sup ? `${pl(sup, 'réponse')} à confirmer` : 'Répondu', Q.filter(([k]) => !['toit', 'prot'].includes(k)).map(([k, q, h, o]) => `<div class="dpqr"><div><b>${q}</b><small>${h}</small>${geo(k, A)}</div>${pill('dpq', (o || YN).map(([v, n]) => [k + ':' + v, n]), k + ':' + A[k])}</div>`).join(''))}</div>`;
}
/** Phrase, bouton et outil d'une étape. */
function contenu(e, F, A, V, P, need) {
  const ro = S.ro, req = P.filter((p) => p.req), opt = P.filter((p) => !p.req), ready = req.filter((p) => p.st === 'ok').length;
  if (e.k === 'fen') return { txt: `Choisissez une matière et une couleur pour ${e.nb > 1 ? `les ${e.nb} menuiseries` : 'la menuiserie'}. ${e.nb > 1 ? 'Un seul choix pour toutes, puis corrigez celles qui diffèrent.' : ''}`, b: 'Choisir matière et couleur', outil: () => vMenuis(need) };
  if (e.k === 'photo') return { txt: 'Une photo de téléphone suffit. Prenez la maison de près, puis depuis la rue.', b: 'Ajouter une photo', outil: () => vPhotos(need, situMap()) + vInsert(need) };
  if (e.k === 'form') return { txt: site() ? 'Il reste votre nom et votre adresse à écrire. Le reste est déjà rempli.' : 'Il reste votre nom, votre adresse et celle de la maison à écrire. Le reste est déjà rempli.', b: 'Remplir le formulaire', outil: () => `${vCerfa(F, A, V, P)}
    <p class="note">Déposez le dossier en ligne sur le site de votre commune, ou en mairie : deux dossiers complets sur papier, plus un en secteur protégé.</p>` };
  const row = (p) => `<li class="dpp" data-pst="${p.st}"><span class="dpc" title="Numéro de la pièce sur le formulaire">${p.c}</span><div><b>${esc(p.n)}</b><small>${esc(p.why)}</small>${p.st !== 'ok' ? `<small class="dpt">${esc(p.todo)}</small>` : ''}</div><em class="dps" data-pst="${p.st}">${ST[p.st][0]}</em></li>`;
  return { txt: 'Les planches se font toutes seules, d\'après votre plan. Vérifiez-les, puis continuez.', b: 'Voir les planches', outil: () => {
    let svgs = []; try { svgs = dossierSheets(popt(), need); } catch (x) { console.error(x); }
    return `${site() ? '' : `<p class="note fort">L'adresse de la maison manque : elle donne le plan de situation et le plan de masse.</p>${ro ? '' : '<button class="b p" data-gosite>Situer la maison</button>'}`}
     ${A.toit === 'oui' ? `<p class="note">Toiture : ${roofDrawn() ? esc(roofSummary()) : 'pas encore dessinée'}.${ro ? '' : ' <button class="lnk" data-roofgo>Dessiner la toiture</button>'}</p>` : ''}
     ${svgs.length ? `<div class="dpth">${svgs.map((x, i) => `<button type="button" class="pvw dpm" data-dpz="${i}" aria-expanded="false" title="Agrandir" aria-label="Agrandir la planche ${i + 1} : ${esc(x.name)}">${x.svg}</button>`).join('')}</div>
     <button class="b" data-dpdf>Télécharger ${svgs.length > 1 ? `les ${svgs.length} planches` : 'la planche'} en PDF</button>` : '<p class="note">Tracez les pièces de la maison pour obtenir les planches.</p>'}
     ${plier('pieces', 'Pièces à joindre', `${pl(ready, 'prête')} sur ${req.length}`, `<p class="note">Les codes (DPC1, DPC2…) sont les numéros des pièces sur le formulaire : la mairie les attend dans cet ordre.</p><ul class="dpl">${req.map(row).join('')}</ul>${opt.length ? `<p class="note">Non demandées pour ce projet : ${opt.map((p) => `${p.n.charAt(0).toLowerCase()}${p.n.slice(1)}`).join(', ')}.</p>` : ''}`)}
     ${vNotice(F, need)}${vDerog(need, V.prot)}${plier('aspect', 'Images en 3D', 'Facultatif', vAspect())}`;
  } };
}
export function vDossier() {
  const redessiner = () => { if (S.v.k === 'dossier') import('./panels').then((m) => m.sheet()); };
  ensureUrba().then((ch) => { if (ch) redessiner(); });
  if (site() && !V_MAPS) { V_MAPS = true; prepareMaps({ ...popt(), situ: true }).then((n) => { if (n) redessiner(); }); }
  preparePhotos().then((n) => prepareInsert().then((m) => prepareAspect().then((a) => { if (n || m || a) redessiner(); })));
  setTimeout(mountInsert, 0);
  const F = dpFacts(), A = dpAns(), V = dpVerdict(F, A), P = dpPieces(F, A, V), need = dpNeed(P), L = etapes(F, A, V, P, need), ro = S.ro;
  // on arrive sur la première étape à faire
  if (!ETAPE.n) { const i = L.findIndex((e) => !e.ok); ETAPE.n = i < 0 ? -1 : i + 1; }
  if (ETAPE.n > L.length) ETAPE.n = L.length;
  const ok = Object.values(C.rooms).flatMap((r) => (r.meas || []).filter((m) => m.st === 'ok').map((m) => `${esc(r.n)} (${m.k === 'w' ? 'largeur' : 'profondeur'} ${(+m.v).toFixed(2).replace('.', ',')} m)`));
  const nOuv = [F.ouv.neuf.length && pl(F.ouv.neuf.length, 'ouverture') + ' à créer', F.ouv.demol.length && pl(F.ouv.demol.length, 'ouverture') + ' à supprimer', F.ouv.remplace.length && pl(F.ouv.remplace.length, 'menuiserie') + ' à remplacer'].filter(Boolean).join(', ');
  const suite = (i) => (i < L.length - 1 ? `<button type="button" class="b p" data-dpnext="${i + 1}">Continuer</button>` : '');
  const corps = (e, i) => {
    if (e.k === 'rep') return questions(F, A) + (ro ? '' : `<div class="dpa">${L.length > 1 ? suite(i) : e.ok ? '' : '<button type="button" class="b" data-dpnext="0">Ces réponses sont justes</button>'}</div>`);
    const c = contenu(e, F, A, V, P, need), vu = ro || VUS.has(e.k);
    return `<p class="dptx">${c.txt}</p>${vu ? `<div class="dpou">${c.outil()}</div>` : ''}<div class="dpa">${e.ok ? `<b class="dpfd">${e.fd}</b>` : ''}${vu ? '' : `<button type="button" class="b${e.ok ? '' : ' p'}" data-dpvoir="${e.k}">${e.ok ? 'Revoir' : c.b}</button>`}${ro ? '' : e.ok || e.k === 'plan' && vu ? suite(i) : i < L.length - 1 ? `<button type="button" class="lnk" data-dptard="${i + 1}">Plus tard</button>` : ''}</div>`;
  };
  return `<div class="dosc t4">${tete('Autorisations de travaux', 'Ce qu\'il faut déposer, et où vous en êtes.', '', S.phone ? '' : 'travaux', 'dossier')}
  <section class="dpv" aria-label="Ce qu'il vous faut"><span>Pour vos travaux, il vous faut</span><b>${KIND[V.k]}</b><small id="dp-ph">${phrase(V, L)}</small>
   ${plier('why', 'Pourquoi ?', '', `<ul class="dpw">${V.why.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
    <p>Surface de plancher${tip('plancher')} : ${m2(F.sdpE)}, ${F.sdpCree ? `${m2(F.sdpCree)} créés` : 'rien de créé'}${F.sdpSupp ? `, ${m2(F.sdpSupp)} supprimés` : ''}. Emprise au sol${tip('emprise')} : ${m2(F.empP)}${F.empCree ? `, dont ${m2(F.empCree)} créés` : F.empSupp ? `, ${m2(F.empSupp)} de moins` : ', inchangée'}.${nOuv ? ` Façades : ${nOuv}.` : ''}</p>
    ${ok.length ? `<p class="dpver">Cotes vérifiées sur le chantier : ${ok.join(', ')}.</p>` : ''}<p>Règles simplifiées du code de l'urbanisme : le service urbanisme de votre mairie confirme la démarche, et le PLU peut en imposer d'autres.</p>`)}</section>
  <div class="dpe">${L.map((e, i) => { const o = ETAPE.n === i + 1; return `<section class="dsec${e.ok ? ' ok' : ''}${o ? ' ouv' : ''}" id="dsec${i}" data-k="${e.k}"><h3><button type="button" data-dpet="${i + 1}" aria-expanded="${o}" aria-controls="dpc${i}"><span class="dsn" aria-hidden="true">${e.ok ? COCHE : i + 1}</span><span><b><em class="vh">Étape ${i + 1} : </em>${e.n}</b><small>${o ? '' : dit(e, i)}</small></span></button></h3><div class="dstc" id="dpc${i}"${o ? '' : ' hidden'}>${o ? corps(e, i) : ''}</div></section>`; }).join('')}</div></div>`;
}
/** Un champ du formulaire vient de changer : l'état des étapes suit, sans redessiner la page (le champ garderait mal le clavier). */
function majEtats() {
  if (S.v.k !== 'dossier' || !document.querySelector('.dosc')) return;
  const F = dpFacts(), A = dpAns(), V = dpVerdict(F, A), P = dpPieces(F, A, V), L = etapes(F, A, V, P, dpNeed(P));
  L.forEach((e, i) => { const s = document.getElementById('dsec' + i); if (!s || s.dataset.k !== e.k) return; s.classList.toggle('ok', e.ok); s.querySelector('.dsn').innerHTML = e.ok ? COCHE : i + 1; if (ETAPE.n !== i + 1) s.querySelector('h3 small').textContent = dit(e, i); });
  const p = document.getElementById('dp-ph'); if (p) p.textContent = phrase(V, L);
}
/** Ouvre une étape, ou la referme si elle l'est déjà. */
function ouvrir(n, focus = true) {
  ETAPE.n = n; import('./panels').then((m) => { m.sheet(); const b = document.querySelector(`[data-dpet="${n}"]`); if (!b) return; if (focus) b.focus({ preventScroll: true }); b.closest('.dsec').scrollIntoView({ block: 'nearest', behavior: doux() }); });
}

export function init() {
  document.addEventListener('change', e => { if (e.target.closest('.dosc')) setTimeout(majEtats, 50) });
  document.addEventListener('toggle', e => { const k = e.target.dataset?.dpo; if (k && e.target.isConnected) { if (e.target.open) VUS.add(k); else VUS.delete(k) } }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-dpet],[data-dpnext],[data-dptard],[data-dpvoir]'); if (!b) return; const d = b.dataset, M = meta();
    if (d.dpet) { const n = +d.dpet; ouvrir(ETAPE.n === n ? -1 : n); return }
    if (d.dpvoir) { VUS.add(d.dpvoir); import('./panels').then(m => { m.sheet(); const o = document.querySelector('.dpou'); if (o) { o.tabIndex = -1; o.focus({ preventScroll: true }) } }); return }
    const n = +(d.dpnext || d.dptard), k = b.closest('.dsec')?.dataset.k;
    if (d.dptard) TARD.add(k);
    // « Continuer » confirme les réponses et la vérification des planches ; le reste se constate
    const q = k === 'rep' ? 'q1' : k === 'plan' ? 'q4' : '';
    if (d.dpnext && q && !S.ro && !(M.dp || {})[q]) { const dp = { ...(M.dp || {}), [q]: 1 }; if (k === 'rep') { const A = dpAns(); if (A.guess.toit) dp.toit = A.toit } commit('', () => put('meta', { ...M, id: 'house', dp })) }
    ouvrir(n ? n + 1 : -1);
  });
  document.addEventListener('click', e => {
    const q = e.target.closest('[data-dpq]'); if (q && !q.matches('.pill') && !S.ro) { const [k, v] = q.dataset.dpq.split(':'), M = meta(); commit('', () => put('meta', { ...M, id: 'house', dp: { ...(M.dp || {}), [k]: v } })); import('./panels').then(m => m.sheet()); return }
    const au = e.target.closest('[data-dpauto]'); if (au && !S.ro) { const M = meta(), dp = { ...(M.dp || {}) }; delete dp[au.dataset.dpauto]; commit('', () => put('meta', { ...M, id: 'house', dp })); import('./panels').then(m => m.sheet()); return }
    if (e.target.closest('[data-dpurba]')) { fetchUrba(true).then(() => import('./panels').then(m => m.sheet())); return }
    if (e.target.closest('[data-dpcerfa]')) { const F = dpFacts(), A = dpAns(), V = dpVerdict(F, A); downloadCerfa(F, A, V, dpPieces(F, A, V)).catch(err => { console.error(err); import('./save').then(m => m.toast(navigator.onLine ? 'Le cerfa n\'a pas pu être créé. Vos réponses sont gardées : réessayez.' : 'Le formulaire officiel demande une connexion la première fois. Vos réponses sont gardées : réessayez une fois connecté.', false)) }); return }
    if (e.target.closest('[data-dpdf]')) { (() => { const F = dpFacts(), V = dpVerdict(F), N = dpNeed(); const nt = N.dpc11 && noticeOk(F) !== 'todo', dg = N.dpc81 && derogOk() !== 'todo'; return downloadDossier(N, nt || dg ? doc => { if (dg) writeDerog(doc); if (nt) writeNotice(doc, F, V) } : null) })().catch(err => { console.error(err); import('./save').then(m => m.toast(echecPdf(), false)) }); return }
    const z = e.target.closest('[data-dpz]'); if (z) { const big = z.classList.toggle('big'); z.setAttribute('aria-expanded', big); z.title = big ? 'Réduire' : 'Agrandir' }
  });
}
