// @ts-nocheck
/* La fiche à droite des écrans Travaux et Budget (refonte, étape 4) : une tâche, un artisan, ou une saisie (nouvelle tâche, nouveau
   devis, nouvel artisan, dépense, aides, imprévus). Rien n'y est enregistré avant le bouton orange d'une saisie. */
import { C, CAP, S, end, esc, eur, levels, meta, pd, roomsOf, tasks, ymd } from './state';
import { LOTS, STL } from './ref';
import { aChoisir, artisan, artisansDe, devisDe, devisPour, nous, sansDevis } from './artisans';
import { lateDays } from './etat';
import { chiffree, moe, roT, voit } from './droits';
import { files, paidSum, planned, restNote, retained } from './pay';
import { depButton, depForm } from './depense';
import { secret } from './montants-artisan';
import { blocConfier } from './confier';
import { blocLiens, blocSuite } from './decalage';
import { lienTache } from './lien-tache';
import { devinerLot } from './devine';
import { ecran } from './noms-ecrans';
import { tip } from './gloss';
import { pl } from './typo';
import { E, PLUS, action, carte, caseP, choix, ic, jour, prevu, retardTxt, rub } from './travaux-outils';
import { metiers } from './first';

const auj = () => ymd(Date.now());
const lot = (k) => (LOTS[k] || LOTS.autre).n;
const noms = () => { const L = artisansDe().map((a) => a.n); return `<datalist id="t4-noms">${['Nous-mêmes', ...L].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>`; };
const echeance = (x) => (x.p ? `<small class="fait">Payé${x.pd ? ` le ${jour(x.pd)}` : ''}</small>` : x.d ? (x.d < auj() ? `<small class="tard">En retard, prévu le ${jour(x.d)}</small>` : `<small>Prévu le ${jour(x.d)}</small>`) : '<small>Sans date prévue</small>');
const nomPaie = (x) => `${x.n || 'Paiement'}${x.d ? `, prévu le ${jour(x.d)}` : ''}`;
/** Ligne qui se déplie sur ses détails, avec un bouton à côté. */
const detail = (id, haut, corps) => `<details data-rub="${esc(id)}"${E.rub.has(id) ? ' open' : ''}><summary>${haut}</summary><div class="t4rc">${corps}</div></details>`;

// ------------------------------------------------------------------ une tâche
function devis(t) {
  const L = t.dv || [], pris = retained(t); if (nous(t.a) && !L.length) return '';
  const bas = Math.min(...L.map((v) => +v.m || 0));
  const lig = (v) => {
    const perime = v.v && v.v < auj() && !v.ok, e = v.ok ? 'Accepté' : pris ? 'Écarté' : 'Accepter';
    const haut = `<b>${esc(v.a || 'Artisan')}</b><small>${eur(v.m)}${L.length > 1 && +v.m === bas && !pris ? ', le moins cher' : ''}${perime ? '. <em class="tard">Il n\'est plus valable</em>' : ''}</small>`;
    const corps = `${files(t, 'dv', v, 'Joindre le devis')}<div class="t4ch"><label>Reçu le<input class="f" type="date" data-t4dv="${esc(v.id)}|d" value="${esc(v.d || '')}"${S.ro ? ' disabled' : ''}></label><label>Valable jusqu'au<input class="f" type="date" data-t4dv="${esc(v.id)}|v" value="${esc(v.v || '')}"${S.ro ? ' disabled' : ''}></label></div>
     ${S.ro ? '' : `${v.ok ? `<button class="lnk" data-tdvok="${esc(v.id)}">Revenir sur cet accord</button>` : pris ? `<button class="lnk" data-t4acc="${esc(v.id)}" aria-label="Accepter à la place le devis de ${esc(v.a || 'Artisan')}, ${eur(v.m)}">Accepter celui-ci à la place</button>` : ''}<button class="lnk tard" data-tdvdel="${esc(v.id)}" aria-label="Supprimer le devis : ${esc(v.a || 'Artisan')}, ${eur(v.m)}">Supprimer ce devis</button>`}`;
    return `<div class="t4x2">${detail('dv' + v.id, haut, corps)}${v.ok || pris || S.ro ? `<span class="t4s2${v.ok ? '' : ' non'}">${S.ro && !v.ok && !pris ? 'Reçu' : e}</span>` : `<button class="t4s2 acc" data-t4acc="${esc(v.id)}" aria-label="Accepter le devis de ${esc(v.a || 'Artisan')}, ${eur(v.m)}">Accepter</button>`}</div>`;
  };
  return `<section class="t4z" aria-label="Devis"><h3>Devis</h3>${L.map(lig).join('')}${L.length ? '' : '<p class="note">Aucun devis reçu.</p>'}${S.ro ? '' : `<button class="b t4w" data-t4new="devis">${PLUS}Ajouter un devis</button>`}</section>`;
}
const gererPaie = (t) => {
  const tot = prevu(t), P = t.pay || [], fait = P.length ? paidSum(t) : +t.s || 0, ech = planned(t), r = retained(t);
  return `${P.length || S.ro ? '' : `<div class="t4ch"><label>Déjà payé<span class="uin"><input class="f" type="number" data-f="s" min="0" step="any" value="${esc(t.s || 0)}"><i>€</i></span></label></div>`}
   ${tot || fait ? `<p class="note">Prévu : ${eur(tot)}. Payé : ${eur(fait)}. Reste : ${eur(Math.max(0, tot - fait))}.</p>` : ''}
   ${P.length && tot && Math.abs(ech - tot) > 1 ? `<p class="note tard">Les paiements font ${eur(ech)} pour ${r ? 'un devis' : 'un budget'} de ${eur(tot)} : ${ech > tot ? `il y a ${eur(ech - tot)} de trop` : `il manque ${eur(tot - ech)}`}.</p>` : ''}
   ${S.ro ? '' : `<div class="t4bs"><button class="b s" data-tpaynew>Ajouter un paiement</button>${tot ? `<button class="b s" data-tsched>${P.length ? 'Refaire les trois paiements' : 'Prévoir trois paiements'}</button>` : ''}${depButton('b s')}</div>
   ${tot ? `<p class="note">Les trois paiements : 30 % à la signature, 40 % à mi-chantier, 30 % à la fin. Pour garder 5 % jusqu'à la levée des réserves${tip('reserves')}, ajoutez un paiement « Retenue de garantie ».</p>` : ''}`}${S.art ? depButton('b s') : ''}`;
};
function paiements(t) {
  const L = t.pay || []; if (!L.length) return '';
  const ro = S.ro ? ' disabled' : '';
  const lig = (x, i) => `<div class="t4x2 pay2">${caseP(t, x, nomPaie(x))}${detail('p' + x.id, `<b>${esc(x.n || 'Paiement')}</b>${echeance(x)}<strong>${eur(+x.m || 0)}</strong>`,
    `<div class="t4ch"><label class="full">Nom du paiement<input class="f" data-tpf="${esc(x.id)}|n" value="${esc(x.n || '')}" aria-label="Nom du paiement ${i + 1}"${ro}></label><label>Date prévue<input class="f" type="date" data-tpf="${esc(x.id)}|d" value="${esc(x.d || '')}" aria-label="Date prévue : ${esc(x.n || 'Paiement')}"${ro}></label><label>Montant<span class="uin"><input class="f" type="number" min="0" step="any" inputmode="decimal" data-tpf="${esc(x.id)}|m" value="${+x.m || 0}" aria-label="Montant en euros : ${esc(x.n || 'Paiement')}"${ro}><i>€</i></span></label></div>
     ${files(t, 'pay', x, 'Joindre la facture')}${x.p || !x.d ? '' : `<button class="lnk" data-agendap="${esc(x.id)}" aria-label="Ajouter à mon agenda : ${esc(nomPaie(x))}">Ajouter à mon agenda</button>`}${S.ro ? '' : `<button class="lnk tard" data-tpaydel="${esc(x.id)}" aria-label="Supprimer : ${esc(nomPaie(x))}">Supprimer ce paiement</button>`}`)}</div>`;
  return `<section class="t4z pays" aria-label="Paiements"><h3>Paiements</h3>${L.slice().sort((a, b) => (a.d || '').localeCompare(b.d || '')).map(lig).join('')}${rub('gp', 'euro', 'Gérer les paiements', '', gererPaie(t))}</section>`;
}
function pieces(t) {
  const R = (t.rooms || []).map((id) => C.rooms[id]).filter(Boolean), par = levels().map((l) => ({ l, rs: roomsOf(l.id) })).filter((x) => x.rs.length);
  const val = !R.length ? 'Toute la maison' : R.length > 2 ? pl(R.length, 'pièce') : R.map((r) => esc(r.n)).join(', ');
  return rub('tp', 'piece', 'Pièces', val, `${roT() ? '' : par.length ? `<p class="note">Où se passe cette tâche ? Sans choix, elle concerne toute la maison.</p>${par.map(({ l, rs }) => `<p class="t4lv">${esc(l.n)}</p><div class="rt">${rs.map((r) => `<button data-rt="${esc(r.id)}" aria-pressed="${(t.rooms || []).includes(r.id)}" aria-label="${esc(r.n)}, ${esc(l.n)}">${esc(r.n)}</button>`).join('')}</div>`).join('')}` : '<p class="note">Tracez des pièces sur le plan pour les rattacher.</p>'}
   ${R.length ? `<div class="t4l t4vp">${R.map((r) => `<button type="button" data-surplan="${esc(r.id)}">Voir ${esc(r.n)} sur le plan</button>`).join('')}</div>` : ''}`);
}
export function ficheTache(t) {
  const lim = roT(), r = lateDays(t), f = S.v.from, duPlan = f && ['room', 'home', 'open', 'wall', 'item', 'board'].includes(f.k) && (f.k !== 'room' || C.rooms[f.id]) && f.k !== 'home';
  const qui = String(t.a || '').trim(), lui = aChoisir(qui) || nous(qui) || S.art ? null : artisansDe().find((a) => a.T.some((x) => x.id === t.id));
  const attend = Array.isArray(t.after) && t.after.length ? pl(t.after.length, 'tâche') : '', pics = t.pics || [];
  const titre = `<textarea class="tt" id="e-t" data-f="t" rows="1" aria-label="Intitulé de la tâche"${lim ? ' disabled' : ''}>${esc(t.t)}</textarea>`;
  const sous = (t.rep ? '<p class="grep">À reprendre</p>' : '') + (r ? `<p class="tard">${retardTxt(r)}</p>` : '');
  const plus = [
    rub('lot', 'outils', 'Métier', lot(t.lot), lim ? `<p class="note">${lot(t.lot)}</p>` : choix(Object.keys(LOTS).map((k) => [`data-t4lot="${k}"`, LOTS[k].n, k === t.lot]))),
    voit(t) && !(t.pay || []).length ? rub('gp', 'euro', 'Paiements', +t.s ? `${eur(t.s)} déjà payés` : 'Aucun prévu', gererPaie(t)) : '',
    t.st !== 'done' && t.d ? rub('att', 'lien', 'Attendre une autre tâche', attend, blocLiens(t) || '<p class="note">Aucune autre tâche à attendre.</p>') : '',
    rub('gar', 'bouclier', 'Garanties', t.gar ? 'Notées' : '', `<label class="t4nt">Durée, numéro de contrat, date de fin<textarea class="f" rows="3" data-f="gar"${lim ? ' disabled' : ''}>${esc(t.gar || '')}</textarea></label>`),
    rub('nn', 'note', 'Notes et photos', [t.notes && 'Une note', pics.length && pl(pics.length, 'photo')].filter(Boolean).join(', '), `<label class="t4nt">Note<textarea class="f" rows="4" data-f="notes"${lim ? ' disabled' : ''}>${esc(t.notes || '')}</textarea></label>${pics.length ? `<div class="ppics">${pics.map((p) => `<button class="ppic" data-mphoto="${esc(p.id)}" aria-label="Ouvrir la photo"><img alt="" data-blob="${esc(p.id)}"></button>`).join('')}</div>` : ''}<p class="note">Les photos se prennent depuis le téléphone.</p>`),
    (() => { const h = blocConfier(t); return h ? rub('mb', 'personne', 'Ce que l\'artisan voit', t.mb ? 'Confiée à un membre' : 'Personne ne voit les montants', h) : ''; })(),
    rub('ag', 'calendrier', 'Agenda et lien', '', `<div class="t4bs">${t.d ? '<button class="b s" data-agenda="tache">Ajouter à mon agenda</button>' : ''}${lienTache(t)}</div>${t.d ? `<p class="note">Fin prévue le ${jour(end(t))}.</p>` : ''}`),
  ].join('');
  return carte(`Fiche de la tâche : ${esc(t.t || 'sans nom')}`, 'outils', titre, sous, `
   ${duPlan ? `<button class="t4p t4ret" data-back>Revenir à : ${esc(ecran(f))}</button>` : ''}
   <div class="seg3 t4st" role="group" aria-label="Avancement">${['todo', 'doing', 'done'].map((k) => `<button class="${k}" data-st="${k}" aria-pressed="${(t.st || 'todo') === k}"${lim && !S.art ? ' disabled' : ''}>${STL[k]}</button>`).join('')}</div>
   ${restNote(t)}
   ${S.art ? `<p class="note">Vous pouvez changer l'état de la tâche${voit(t) ? ' et noter un paiement fait' : ''}. Le reste est fixé par le propriétaire.</p>` : moe() ? '<p class="note">Vous modifiez la tâche, ses dates et ses liens. Budget, devis et paiements restent au propriétaire.</p>' : ''}
   <div class="t4ch"><label>Début<input class="f" type="date" data-f="d" value="${esc(t.d)}"${lim ? ' disabled' : ''}></label><label>Durée<span class="uin"><input class="f" type="number" data-f="w" min="1" max="104" value="${esc(t.w)}" aria-label="Durée en semaines"${lim ? ' disabled' : ''}><i>sem.</i></span></label>
   ${voit(t) ? `<label>Budget<span class="uin"><input class="f" type="number" data-f="b" min="0" step="any" value="${esc(t.b)}" aria-label="Budget en euros"${retained(t) ? ' disabled title="Fixé par le devis accepté"' : S.ro ? ' disabled' : ''}><i>€</i></span></label>` : ''}<label>Artisan<input class="f" data-f="a" list="t4-noms" autocomplete="off" value="${esc(t.a)}"${lim ? ' disabled' : ''}></label></div>${noms()}
   ${blocSuite(t.id)}${voit(t) ? devis(t) + paiements(t) : secret()}
   <div class="t4z">${pieces(t)}${E.plus ? plus : ''}<button type="button" class="t4a t4pl" data-t4plus aria-expanded="${E.plus}"><i>${ic('points', 18, 3)}</i><span><b>${E.plus ? 'Moins de réglages' : 'Plus de réglages'}</b>${E.plus ? '' : '<small>Métier, garanties, notes, tâche à attendre</small>'}</span></button></div>
   <div class="t4z">${lui ? action(`data-artisan="${esc(lui.id)}"`, 'personne', `Voir ${esc(lui.n)}`) : ''}${lim ? '' : `<button type="button" class="t4a tard" data-del="${esc(t.id)}"${moe() && chiffree(t) ? ' disabled title="Seul le propriétaire peut supprimer une tâche chiffrée ou confiée"' : ''}><i>${ic('supprimer')}</i>Supprimer cette tâche</button>`}</div>`);
}

// ------------------------------------------------------------------ un artisan
export function ficheArtisan(id) {
  const a = artisan(id); if (!a) return '';
  const st = (t) => `<span class="t4s2 ${t.st === 'done' ? 'ok' : ''}">${STL[t.st] || STL.todo}</span>`;
  const lig = (t) => { const r = lateDays(t), d = devisPour(t, a.n), autre = !a.T.includes(t); return `<button type="button" class="t4x3" data-task="${esc(t.id)}"><span><b>${esc(t.t)}</b><small${r && !autre ? ' class="tard"' : ''}>${autre ? 'Il a remis un devis' : r ? retardTxt(r) : !t.d ? 'Sans date' : t.st === 'done' ? `Finie le ${jour(end(t))}` : t.st === 'doing' ? `Jusqu'au ${jour(end(t))}` : `Le ${jour(t.d)}`}</small>${d.n ? `<small${d.e === 'recu' ? ' class="fort"' : ''}>${d.n}</small>` : ''}</span>${st(t)}</button>`; };
  const T = [...a.T, ...a.V], P = a.P.filter(({ x }) => !x.p || E.figeP.has(x.id));
  const sous = [a.lots.map(lot).join(', '), a.tel].filter(Boolean).map(esc).join('. '), tel = a.tel.replace(/[^\d+]/g, '');
  const paie = a.P.length || a.reste || a.paye ? `<section class="t4z" aria-label="Paiements"><h3>${a.reste ? `Reste à payer : ${eur(a.reste)}` : 'Tout est payé'}</h3><p class="note">${[a.du && `À payer maintenant : ${eur(a.du)}`, a.paye && `Déjà payé : ${eur(a.paye)}`].filter(Boolean).join('. ')}${a.du || a.paye ? '.' : ''}</p>
   ${P.map(({ t, x }) => `<div class="t4x2 pay2">${caseP(t, x, `${nomPaie(x)}, ${t.t}`)}<button type="button" class="t4x4" data-task="${esc(t.id)}"><b>${esc(x.n || 'Paiement')}</b>${echeance(x)}${a.T.length > 1 ? `<small>${esc(t.t)}</small>` : ''}<strong>${eur(+x.m || 0)}</strong></button></div>`).join('')}</section>` : '';
  const seul = a.fiche && !T.length;
  return carte(`Fiche de l'artisan : ${esc(a.n)}`, 'personne', `<h2>${esc(a.n)}</h2>`, sous ? `<p>${sous}</p>` : '', `
   <section class="t4z t4z0" aria-label="Tâches et devis"><h3>${T.length ? 'Tâches et devis' : 'Aucune tâche pour l\'instant'}</h3>${T.map(lig).join('')}${S.ro ? '' : `<button class="b t4w" data-t4new="tache" data-t4a="${esc(a.n)}">${PLUS}Lui confier une tâche</button>`}</section>${paie}
   <div class="t4z">${S.ro ? '' : action(`data-t4new="devis" data-t4a="${esc(a.n)}"`, 'euro', 'Ajouter un devis')}
   ${rub('tel', 'note', 'Appeler ou écrire', a.tel ? esc(a.tel) : 'Numéro à noter', `<div class="t4ch"><label class="full">Téléphone<input class="f" type="tel" id="t4-tel" value="${esc(a.tel)}"${S.ro ? ' disabled' : ''}></label></div>${tel ? `<div class="t4bs"><a class="b s" href="tel:${tel}">Appeler</a><a class="b s" href="sms:${tel}">Envoyer un message</a></div>` : ''}`)}
   ${action('data-t4part', 'personne', 'Partager ses tâches')}${seul && !S.ro ? action('data-t4ote', 'supprimer', 'Retirer de la liste', 'tard') : ''}</div>`);
}

// ------------------------------------------------------------------ les saisies
const champ = (k, nom, o = {}) => `<label${o.moitie ? '' : ' class="full"'}>${nom}${o.u ? '<span class="uin">' : ''}<input class="f" id="t4-${k}" data-t4b="${k}" type="${o.type || 'text'}"${o.a || ''} placeholder="${esc(o.ph || '')}" value="${esc(E.B[k] ?? '')}"${E.B.err === k ? ' aria-invalid="true" aria-describedby="t4-err"' : ''}>${o.u ? `<i>${o.u}</i></span>` : ''}</label>`;
const valider = (nom, aide, autre = '') => `<p class="tard" id="t4-err" role="alert">${esc(E.B.dit || '')}</p><button type="submit" class="b p t4ok">${nom}</button>${autre}<p class="note">${aide}</p>`;
const metier = () => rub('blot', 'outils', 'Métier', lot(E.B.lot || E.B.devine || 'autre'), choix(metiers().map((k) => [`data-t4blot="${k}"`, LOTS[k].n, k === (E.B.lot || E.B.devine || 'autre')])));
const saisieTache = () => {
  E.B.devine = devinerLot(E.B.t || '');
  return carte('Nouvelle tâche', 'outils', '<h2>Nouvelle tâche</h2>', '', `${E.B.repris ? '<p class="note">Votre brouillon est repris. <button type="button" class="lnk" data-t4vide>Effacer</button></p>' : ''}<form data-t4form novalidate><div class="t4ch">${champ('t', 'Que faut-il faire ?', { ph: 'Refaire la peinture du séjour', a: ' maxlength="120" autocomplete="off"' })}${champ('d', 'Début', { type: 'date', moitie: 1 })}${champ('w', 'Durée', { moitie: 1, u: 'sem.', a: ' inputmode="numeric" aria-label="Durée en semaines"' })}${S.ro ? '' : champ('b', 'Budget', { moitie: 1, u: '€', ph: '0', a: ' inputmode="decimal" aria-label="Budget en euros"' })}${champ('a', 'Artisan', { moitie: !S.ro, ph: 'À choisir', a: ' list="t4-noms" autocomplete="off"' })}</div>${noms()}
   <div class="t4z">${metier()}</div>${valider('Ajouter la tâche', E.B.suite ? 'Entrée ajoute la tâche et passe à la suivante. Fermez la fiche quand vous avez fini.' : 'Rien n\'est enregistré tant que vous n\'avez pas touché un bouton.', '<button type="submit" class="b t4ok t4suite" data-t4suite>Ajouter, puis une autre</button>')}</form>`);
};
const saisieDevis = () => {
  const B = E.B, t = C.tasks[B.tid], L = sansDevis(), A = artisansDe().filter((a) => a.n !== B.a);
  return carte('Nouveau devis', 'euro', '<h2>Nouveau devis</h2>', '', `<form data-t4form novalidate><div class="t4ch">${champ('a', 'Artisan', { ph: 'Nom de l\'entreprise', a: ' autocomplete="off"' })}${champ('m', 'Montant', { u: '€', ph: '0', a: ' inputmode="decimal" autocomplete="off" aria-label="Montant en euros"' })}</div>
   <div class="t4z">${rub('dvt', 'outils', 'Pour quelle tâche ?', t ? esc(t.t) : 'À choisir', L.length ? choix(L.map((q) => [`data-t4tid="${esc(q.id)}"`, q.t, q.id === B.tid])) : '<p class="note">Aucune tâche n\'attend de devis. Ajoutez d\'abord la tâche.</p>')}
   ${A.length ? rub('dva', 'personne', 'Prendre un artisan déjà noté', '', choix(A.map((a) => [`data-t4nom="${esc(a.n)}"`, a.n, false]))) : ''}
   ${CAP.assets ? rub('dvf', 'pdf', 'Joindre le devis', B.f ? esc(B.f.name) : '', '<label class="t4nt">Un PDF ou une photo<input class="f" id="t4-f" type="file" accept="application/pdf,image/*"></label>') : ''}
   ${rub('dvd', 'calendrier', 'Dates du devis', '', `<div class="t4ch">${champ('d', 'Reçu le', { type: 'date', moitie: 1 })}${champ('v', 'Valable jusqu\'au', { type: 'date', moitie: 1 })}</div>`)}</div>${valider('Ajouter le devis', 'Il attendra votre accord dans la fiche de la tâche.')}</form>`);
};
const saisieArtisan = () => carte('Nouvel artisan', 'personne', '<h2>Nouvel artisan</h2>', '', `<form data-t4form novalidate><div class="t4ch">${champ('n', 'Nom', { ph: 'Nom de l\'entreprise', a: ' maxlength="80" autocomplete="off"' })}${champ('tel', 'Téléphone', { type: 'tel', a: ' autocomplete="off"' })}</div><div class="t4z">${metier()}</div>${valider('Ajouter l\'artisan', 'Vous pourrez ensuite lui confier une tâche ou noter son devis.')}</form>`);
const aides = () => {
  const L = meta().aides || [], tot = L.reduce((s, a) => s + (+a.m || 0), 0);
  return carte('Aides et subventions', 'euro', '<h2>Aides et subventions</h2>', tot ? `<p>${eur(tot)} attendus</p>` : '', `<div class="t4z t4z0">${L.map((a, i) => `<div class="t4x2"><span class="t4x4"><b>${esc(a.n)}</b><small>${esc(a.s)}</small><strong>${eur(a.m)}</strong></span>${S.ro ? '' : `<button type="button" class="t4x" data-t4aide="${i}" aria-label="Retirer : ${esc(a.n)}" title="Retirer">×</button>`}</div>`).join('') || '<p class="note">Aucune aide notée.</p>'}</div>
   ${S.ro ? '' : `<div class="t4z"><h3>Ajouter une aide</h3><div class="t4ch"><label class="full">Nom<input class="f" id="ai-n" data-t4b="ain" value="${esc(E.B.ain || '')}" placeholder="MaPrimeRénov'"></label><label>Montant<span class="uin"><input class="f" id="ai-m" data-t4b="aim" value="${esc(E.B.aim || '')}" type="number" min="0" step="any" aria-label="Montant en euros"><i>€</i></span></label><label>Où en est-elle ?<input class="f" id="ai-s" data-t4b="ais" value="${esc(E.B.ais || '')}" placeholder="À demander"></label></div><button class="b p t4ok" data-aiadd>Ajouter l'aide</button></div>`}
   <p class="note">Ces aides ne sont pas comptées dans votre budget. Vos droits dépendent de vos revenus et des travaux : vérifiez-les sur france-renov.gouv.fr.</p>`);
};
const imprevus = () => { const M = meta(), tb = tasks().reduce((s, t) => s + (+t.b || 0), 0); return carte('Imprévus', 'bouclier', '<h2>Part gardée pour les imprévus</h2>', '', `<div class="t4ch"><label class="full">Part des travaux<span class="uin"><input class="f" id="t4-marge" type="number" min="0" max="50" data-mf="marge" value="${esc(M.marge ?? 0)}" aria-label="Imprévus, en pourcentage des travaux"${S.ro ? ' disabled' : ''}><i>%</i></span></label></div><p class="note">Soit ${eur(Math.round(tb * (+M.marge || 0) / 100))}, d'après vos tâches. Dans une maison ancienne, 10 % est une bonne base.</p>`); };
const depense = () => carte('Noter une dépense', 'euro', '<h2>Noter une dépense</h2>', '', depForm());
const SAISIES = { tache: saisieTache, devis: saisieDevis, artisan: saisieArtisan, aides, imprevus };

/** La fiche à montrer à droite, ou rien. */
export function fiche(v) {
  if (E.B) return SAISIES[E.B.k]();
  if (!(S.art && v.k !== 'task') && depForm()) return depense();
  return v.k === 'task' ? ficheTache(C.tasks[v.id]) : v.k === 'artisan' ? ficheArtisan(v.id) : '';
}
