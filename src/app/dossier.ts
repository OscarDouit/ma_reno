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
import { extChanges, menuManque, vMenuis } from './menuis';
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
  if (k === 'rien') why.push(cree > 0 ? `Moins de 5 m² créés et rien ne change en façade : pas d'autorisation d'urbanisme.` : 'Rien ne change à l\'extérieur pour l\'instant : pas d\'autorisation d\'urbanisme. Choisissez « Après travaux » sur le plan pour dessiner les travaux.');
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
    { c: 'DPC1', n: 'Plan de situation', req: true, why: 'Obligatoire dans tous les cas.', st: S0 ? 'ok' : 'todo', todo: 'Situez la maison sur le cadastre.', act: S0 ? '' : 'gosite' },
    { c: 'DPC2', n: 'Plan de masse coté (avant / après)', req: vol, why: vol ? 'Le volume de la maison change.' : 'Seulement si le volume change (extension, démolition).', st: S0 ? 'ok' : 'todo', todo: 'Situez la maison sur le cadastre.', act: S0 ? '' : 'gosite' },
    { c: 'DPC3', n: 'Plan en coupe du terrain', req: A.terrain === 'oui', why: A.terrain === 'oui' ? 'Le profil du terrain change.' : 'Seulement si le profil du terrain change (terrassement, piscine…).', st: F.has ? 'part' : 'todo', todo: 'Coupe du bâtiment générée ; le terrain y est approché.' },
    { c: 'DPC4', n: 'Façades et toitures (avant / après)', req: V.facade || V.toit || vol, why: V.facade || V.toit || vol ? 'Les façades ou la toiture changent.' : 'Seulement si les façades ou la toiture changent.', st: !F.has ? 'todo' : mz || rt ? 'part' : 'ok', todo: !F.has ? 'Tracez les pièces et les ouvertures.' : [mz ? `Précisez le matériau et la couleur de ${pl(mz, 'menuiserie')} (section Menuiseries).` : '', rt ? 'Dessinez ce qui change en toiture.' : ''].filter(Boolean).join(' ') },
    { c: 'DPC5', n: 'Représentation de l\'aspect extérieur', req: asp().on, why: asp().on ? 'Perspective 3D avant / après jointe.' : 'Facultative : si les façades ne suffisent pas à comprendre le projet.', st: asp().on ? aspectOk() : 'soon', todo: 'Images 3D avant / après : à activer dans la section Aspect extérieur.' },
    { c: 'DPC6', n: 'Insertion du projet dans son environnement', req: vue && (V.facade || vol), why: 'Si le projet se voit depuis la rue ou en secteur protégé.', st: insOk(), todo: insOk() === 'todo' ? 'Ajoutez la photo de loin ou de près : la maison 3D y sera incrustée.' : 'Calez la maison 3D sur la photo (section Insertion).' },
    { c: 'DPC7', n: 'Photographie de près', req: vue, why: 'Situe le terrain dans son environnement proche.', st: photoOk('dpc7'), todo: photoOk('dpc7') === 'part' ? 'Placez le point de prise de vue.' : 'Ajoutez la photo (section Photographies).' },
    { c: 'DPC8', n: 'Photographie de loin', req: vue, why: 'Situe le terrain dans le paysage.', st: photoOk('dpc8'), todo: photoOk('dpc8') === 'part' ? 'Placez le point de prise de vue.' : 'Ajoutez la photo (section Photographies).' },
    { c: 'DPC8-1', n: 'Note de dérogation au PLU (isolation, protection solaire)', req: A.derog === 'oui', why: A.derog === 'oui' ? 'Vous demandez à dépasser une règle du PLU pour isoler la maison.' : 'Seulement pour dépasser une règle du PLU (recul, hauteur) afin d\'isoler par l\'extérieur.', st: derogOk(), todo: derogOk() === 'todo' ? 'Cochez les travaux concernés (section Note de dérogation).' : 'Indiquez l\'épaisseur, les façades et les règles dépassées.' },
    { c: 'DPC11', n: 'Notice des matériaux et modalités d\'exécution', req: V.prot, why: 'Aux abords d\'un monument historique, site patrimonial remarquable ou site classé.', st: noticeOk(F), todo: noticeOk(F) === 'todo' ? 'Décrivez les matériaux et teintes (section Notice).' : 'Précisez matériau et teinte de chaque menuiserie (section Notice).' },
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
const KIND = { rien: ['Pas d\'autorisation', '#15803d', 'Aucune démarche d\'urbanisme pour ce qui est dessiné.'], dp: ['Déclaration préalable', '#ffd23f', 'Cerfa 16702 · réponse en 1 mois (2 en secteur protégé).'], pc: ['Permis de construire', '#ff5b1f', 'Cerfa 13406 (maison individuelle) · réponse en 2 mois (3 en secteur protégé).'] };
const ST = { ok: ['Prête', 'ok'], part: ['À compléter', 'part'], todo: ['À préparer', 'todo'], soon: ['À joindre vous-même', 'soon'] };

let V_MAPS = false;
/** Ligne « Géoportail » sous les questions zone U et secteur protégé. */
function geo(k, A) {
  const g = A.guess && A.guess[k] ? '<small class="dpu dpg">Supposé, à confirmer : choisissez la bonne réponse.</small>' : '';
  if (k === 'toit') return g + (dpFacts().has ? `<small class="dpu dprf"><i>Toiture</i> ${roofDrawn() ? esc(roofSummary()) : 'pas encore dessinée'}${S.ro ? '' : ' <button class="lnk" data-roofgo>Dessiner la toiture →</button>'}</small>` : '');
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
export function vDossier() {
  ensureUrba().then(ch => { if (ch && S.v.k === 'dossier') import('./panels').then(m => m.sheet()) });
  if (site() && !V_MAPS) { V_MAPS = true; prepareMaps({ ...popt(), situ: true }).then(n => { if (n && S.v.k === 'dossier') import('./panels').then(m => m.sheet()) }) }
  preparePhotos().then(n => prepareInsert().then(m => prepareAspect().then(a => { if ((n || m || a) && S.v.k === 'dossier') import('./panels').then(x => x.sheet()) })));
  setTimeout(() => { mountInsert(); mountToc() }, 0);
  const F = dpFacts(), A = dpAns(), V = dpVerdict(F, A), P = dpPieces(F, A, V), K = KIND[V.k], ro = S.ro;
  const nOuv = F.ouv.neuf.length + F.ouv.demol.length + F.ouv.remplace.length, need = dpNeed(P);
  let svgs = []; try { svgs = V.k === 'dp' ? dossierSheets(popt(), need) : [] } catch (e) { console.error(e) }
  const req = P.filter(p => p.req), opt = P.filter(p => !p.req), ready = req.filter(p => p.st === 'ok').length;
  const sitOk = Q.every(([k]) => A[k] && A[k] !== 'nsp') && (!F.ouv.remplace.length || (A.aspect && A.aspect !== 'nsp'));
  DONE = { Situation: sitOk, Toiture: !!meta().roof, 'Démarche': sitOk, 'Pièces': req.length > 0 && ready === req.length, Planches: svgs.length > 0 && !req.some(p => p.c === 'DPC4' && p.st !== 'ok'), Cerfa: !!site() && !cerfaMissing().length };
  const row = p => `<li class="dpp" data-pst="${p.st}"><span class="dpc" title="Numéro de la pièce sur le formulaire cerfa">${p.c}</span><div><b>${esc(p.n)}</b><small>${esc(p.why)}</small>${p.st !== 'ok' ? `<small class="dpt">${esc(p.todo)}</small>` : ''}${p.act === 'gosite' && !ro ? '<button class="lnk" data-gosite>Situer la maison →</button>' : ''}</div><em class="dps" data-pst="${p.st}">${ST[p.st][0]}</em></li>`;
  return `<div class="dosw"><aside class="dtoc" aria-label="Sommaire du dossier"></aside><div class="dosc"><p class="kick">Dossier de mairie</p><h2>Votre demande d'autorisation</h2>
  <p class="lead">D'après votre plan, « Aujourd'hui » et « Après travaux » : ce qu'il faut demander à la mairie, et les pièces à joindre.</p>
  <div class="facts f3"><div>Surface de plancher${tip('plancher')}<b>${m2(F.sdpE)}</b><small>existante</small></div><div>Créée<b>${m2(F.sdpCree)}</b><small>${F.sdpSupp ? 'supprimée ' + m2(F.sdpSupp) : 'extension'}</small></div><div>Emprise au sol${tip('emprise')}<b>${m2(F.empP)}</b><small>${F.empCree ? '+' + m2(F.empCree) : F.empSupp ? '−' + m2(F.empSupp) : 'inchangée'}</small></div></div>
  <p class="note">${nOuv ? `Façades : ${[F.ouv.neuf.length && pl(F.ouv.neuf.length, 'ouverture') + ' à créer', F.ouv.demol.length && pl(F.ouv.demol.length, 'ouverture') + ' à supprimer', F.ouv.remplace.length && pl(F.ouv.remplace.length, 'menuiserie') + ' à remplacer'].filter(Boolean).join(', ')}.` : 'Aucune ouverture de façade ne change pour l\'instant.'} Les extensions se dessinent dans « Après travaux » (pièce « à créer »).</p>
  ${(() => { const ok = Object.values(C.rooms).flatMap(r => (r.meas || []).filter(m => m.st === 'ok').map(m => `${esc(r.n)} (${m.k === 'w' ? 'largeur' : 'profondeur'} ${(+m.v).toFixed(2).replace('.', ',')} m)`)); return ok.length ? `<p class="note dpver">✓ Cotes vérifiées sur le chantier : ${ok.join(', ')}. Les plans du dossier les utilisent.</p>` : '' })()}
  <h3>Votre situation</h3>
  <div class="dpq">${Q.map(([k, q, h, o]) => `<div class="dpqr"><div><b>${q}</b><small>${h}</small>${geo(k, A)}</div>${pill('dpq', (o || YN).map(([v, n]) => [k + ':' + v, n]), k + ':' + (A[k] === 'oui' && o ? 'mh' : A[k]))}</div>`).join('')}
  ${F.ouv.remplace.length ? `<div class="dpqr"><div><b>Les menuiseries remplacées changent-elles d'aspect ?</b><small>Matériau, couleur ou découpage différents. À l'identique, pas de démarche.</small></div>${pill('dpq', YN.map(([v, n]) => ['aspect:' + v, n]), 'aspect:' + A.aspect)}</div>` : ''}</div>
  <div class="dpv" style="--c:${K[1]}"><span>Il vous faut</span><b>${K[0]}</b><small>${K[2]}</small>${V.archi ? '<em>Architecte obligatoire</em>' : ''}</div>
  ${V.why.length ? `<details class="dpwhy"><summary>Pourquoi ?</summary><ul class="dpw">${V.why.map(w => `<li>${esc(w)}</li>`).join('')}</ul></details>` : ''}
  ${V.k === 'pc' ? '<p class="note">Le permis de construire demande des pièces proches (PCMI1 à PCMI8) : sa préparation guidée arrive ensuite. Les plans en PDF restent disponibles depuis le Plan.</p>' : ''}
  ${V.k === 'dp' ? `<h3>Pièces à joindre <span class="dpn">${ready}/${req.length} prêtes</span></h3>
  <p class="note">Les codes (DPC1, DPC2…) sont les numéros des pièces sur le formulaire cerfa : la mairie les attend dans cet ordre. Chaque ligne dit ce que contient la pièce et ce qu'il reste à faire.</p>
  <ul class="dpl">${req.map(row).join('')}</ul>
  ${vMenuis(need)}
  ${vPhotos(need, situMap())}
  ${vAspect()}
  ${vInsert(need)}
  ${vNotice(F, need)}
  ${vDerog(need, V.prot)}
  ${svgs.length ? `<h3>Planches</h3><div class="dpth">${svgs.map((s, i) => `<button type="button" class="pvw dpm" data-dpz="${i}" aria-expanded="false" title="Agrandir" aria-label="Agrandir la planche ${i + 1} : ${esc(s.name)}">${s.svg}</button>`).join('')}</div>
  <button class="b p w" data-dpdf style="margin-top:12px">Télécharger les plans du dossier (${pl(svgs.length, 'planche')})</button>` : '<p class="note">Situez la maison et tracez ses pièces pour générer les planches.</p>'}
  ${vCerfa(F, A, V, P)}
  <p class="note">Dépôt en ligne sur le guichet de votre commune (un exemplaire de chaque pièce), ou en mairie : deux dossiers complets sur papier, plus un en secteur protégé.</p>
  ${opt.length ? `<details class="dpo"><summary>Pièces non demandées pour ce projet (${opt.length})</summary><ul class="dpl">${opt.map(row).join('')}</ul></details>` : ''}` : ''}
  <p class="note" style="margin-top:18px">Indicatif : règles simplifiées du code de l'urbanisme. Le service urbanisme de votre mairie confirme la démarche ; le PLU peut imposer d'autres règles (aspect, hauteur, reculs).</p></div></div>`;
}

// ------------------------------------------------------------------ sommaire (pleine page)
const TOCL = h => h.matches('.rfd') ? 'Toiture' : h.matches('.dpv') ? 'Démarche' : (h.firstChild && h.firstChild.textContent || h.textContent).trim().replace(/^Formulaire cerfa.*/, 'Cerfa').replace(/^Votre situation$/, 'Situation').replace(/^Pièces à joindre$/, 'Pièces').replace(/ (dans l'environnement|en 3D|des matériaux)$/, '');
let DONE = {};
/** Étape complète : d'après le calcul du dossier, sinon d'après les pastilles d'état de la section (aucune « À faire »). */
function isDone(sec, lab) {
  if (lab in DONE) return DONE[lab];
  const st = [...sec.querySelectorAll('.dps[data-pst]')].filter(e => !e.closest('.dpo'));
  return st.length > 0 && st.every(e => !['todo', 'part'].includes(e.dataset.pst));
}
const CHK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.4l3 3 6-6.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const HEAD = 'h3, .rfd, .dpv';
/** Range chaque étape (de son titre au suivant) dans sa propre carte. */
function group() {
  const c = document.querySelector('.dosc'); if (!c || c.dataset.g) return; c.dataset.g = '1';
  const kids = [...c.children], last = kids[kids.length - 1]; let sec = null;
  for (const n of kids) {
    if (n.matches(HEAD)) { sec = document.createElement('section'); sec.className = 'dsec'; n.before(sec) }
    if (sec && !(n === last && n.matches('p.note'))) sec.append(n);
  }
}
function secs() { return [...document.querySelectorAll('.dosc > .dsec')] }
function mountToc() {
  const t = document.querySelector('.dtoc'); if (!t) return;
  // ranger une étape dans sa carte la déplace dans la page : le champ actif perdrait le clavier
  const act = document.activeElement; group(); if (act && act !== document.activeElement && act.closest('.dosc')) act.focus({ preventScroll: true });
  const H = secs();
  const L = H.map(sec => { const lab = TOCL(sec.querySelector(':scope > :is(' + HEAD + ')')); return { lab, ok: isDone(sec, lab) } }), nd = L.filter(x => x.ok).length;
  H.forEach((sec, i) => {
    sec.id = 'dsec' + i; sec.classList.toggle('ok', L[i].ok);
    sec.querySelector(':scope > .dsh')?.remove();
    sec.insertAdjacentHTML('afterbegin', `<div class="dsh"><span class="dsn">${L[i].ok ? CHK : i + 1}</span><span>Étape ${i + 1} sur ${L.length}</span>${L[i].ok ? `<em class="dsok" title="Cochée automatiquement d'après votre plan et vos réponses">${CHK}Étape complète</em>` : ''}</div>`);
  });
  t.innerHTML = `<div class="dtt"><span>Votre dossier</span><small>${nd} / ${L.length} étapes complètes</small><small class="dtn">Elles se cochent seules, d'après votre plan et vos réponses.</small><i style="--p:${Math.round(nd / L.length * 100)}%"></i></div>
  <ol class="dst">${L.map((x, i) => `<li${x.ok ? ' class="ok"' : ''}${x.ok && L[i + 1] && L[i + 1].ok ? ' data-lk' : ''}><a href="#dsec${i}" data-dtoc="${i}" aria-label="Étape ${i + 1} : ${esc(x.lab)}${x.ok ? ', terminée' : ''}"><span class="dsn">${x.ok ? CHK : i + 1}</span><span class="dsl">${esc(x.lab)}</span></a></li>`).join('')}</ol>
  <button class="b dtb" data-go="plan">← ${S.phone ? 'Retour' : '<span>Modifier le </span>plan'}</button>`;
  spy();
}
function spy() {
  const sh = document.getElementById('sheet'), H = secs(), L = document.querySelectorAll('.dtoc [data-dtoc]'); if (!sh || !H.length) return;
  const top = sh.getBoundingClientRect().top + 90; let cur = 0;
  H.forEach((h, i) => { if (h.getBoundingClientRect().top <= top) cur = i });
  if (sh.scrollTop + sh.clientHeight >= sh.scrollHeight - 4) cur = H.length - 1;
  const bar = document.querySelector('.dst');
  L.forEach((a, i) => { a.classList.toggle('on', i === cur); i === cur ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'); if (i === cur && bar && bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: a.parentElement.offsetLeft - bar.offsetLeft - 8, behavior: doux() }) });
}

export function init() {
  document.addEventListener('change', e => { if (e.target.closest('.dosc')) setTimeout(() => { if ('Cerfa' in DONE) DONE.Cerfa = !!site() && !cerfaMissing().length; mountToc() }, 50) });
  document.getElementById('sheet')?.addEventListener('scroll', () => { if (S.v.k === 'dossier') requestAnimationFrame(spy) }, { passive: true });
  document.addEventListener('click', e => { const a = e.target.closest('[data-dtoc]'); if (!a) return; e.preventDefault(); const h = document.getElementById('dsec' + a.dataset.dtoc); if (h) { const r = h.querySelector(':scope > .rfd'); if (r) r.open = true; h.scrollIntoView({ behavior: doux(), block: 'start' }) } });
  document.addEventListener('click', e => {
    const q = e.target.closest('[data-dpq]'); if (q && !q.matches('.pill') && !S.ro) { const [k, v] = q.dataset.dpq.split(':'), M = meta(); commit('', () => put('meta', { ...M, id: 'house', dp: { ...(M.dp || {}), [k]: v } })); import('./panels').then(m => m.sheet()); return }
    const au = e.target.closest('[data-dpauto]'); if (au && !S.ro) { const M = meta(), dp = { ...(M.dp || {}) }; delete dp[au.dataset.dpauto]; commit('', () => put('meta', { ...M, id: 'house', dp })); import('./panels').then(m => m.sheet()); return }
    if (e.target.closest('[data-dpurba]')) { fetchUrba(true).then(() => import('./panels').then(m => m.sheet())); return }
    if (e.target.closest('[data-dpcerfa]')) { const F = dpFacts(), A = dpAns(), V = dpVerdict(F, A); downloadCerfa(F, A, V, dpPieces(F, A, V)).catch(err => { console.error(err); import('./save').then(m => m.toast(navigator.onLine ? 'Le cerfa n\'a pas pu être créé. Vos réponses sont gardées : réessayez.' : 'Le formulaire officiel demande une connexion la première fois. Vos réponses sont gardées : réessayez une fois connecté.', false)) }); return }
    if (e.target.closest('[data-dpdf]')) { (() => { const F = dpFacts(), V = dpVerdict(F), N = dpNeed(); const nt = N.dpc11 && noticeOk(F) !== 'todo', dg = N.dpc81 && derogOk() !== 'todo'; return downloadDossier(N, nt || dg ? doc => { if (dg) writeDerog(doc); if (nt) writeNotice(doc, F, V) } : null) })().catch(err => { console.error(err); import('./save').then(m => m.toast(echecPdf(), false)) }); return }
    const z = e.target.closest('[data-dpz]'); if (z) { const big = z.classList.toggle('big'); z.setAttribute('aria-expanded', big); z.title = big ? 'Réduire' : 'Agrandir' }
  });
}
