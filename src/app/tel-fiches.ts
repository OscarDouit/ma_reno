// @ts-nocheck
/* Téléphone, suite de tel.ts : artisans, autorisations, pièce et ses mesures, formulaires du bouton +. */
import { C, S, esc, eur, fromU, lvlName, pd, tasks, toU, uid, unit, ymd } from './state';
import { LOTS, TYPES } from './ref';
import { commit, put, toast } from './save';
import { area } from './derive';
import { netDims } from './thick';
import { roT, voit } from './droits';
import { mode } from '../account/session';
import { formulaireFini } from './retour';
import { devinerLot } from './devine';
import { recharger } from './recharge';
import { aConfier, ajouterArtisan, ajouterDevis, artisan, artisansDe, devisDe, devisPour, idArtisan, montant, sansDevis } from './artisans';
import { mFmt, pieces, pointPiece, upload } from './phone';
import { pl } from './typo';
import { byStart, carte, dessous, etat, feuille, fichier, jour, lignePaie, ligneTache, mesurables, pastilles, photos, ranger, redessiner, tete, tout, trait } from './tel';
import { corrBack } from './depense-tel';
import { tiroir } from './brouillon-tache';
export { corriger, saisir, supprimer, vPay } from './depense-tel';

const metiers = (a) => a.lots.filter((l) => l !== 'autre').map((l) => LOTS[l].n).join(', ');

// ------------------------------------------------------------------ artisans
export function vArtisans() {
  const A = artisansDe(), N = aConfier(), nA = A.reduce((s, a) => s + a.accepter, 0);
  const recu = (a) => { const L = [...a.T, ...a.V].map((t) => devisPour(t, a.n)).filter((d) => d.e === 'recu'); return L.length > 1 ? `${L.length} devis à accepter` : L[0]?.n || ''; };
  const l = (attr, bar, n, s, mal, x, m, mr, du) => `<div role="listitem"><button class="pli2" ${attr}><i class="pbar ${bar}"></i><span><b>${esc(n)}</b>${s ? `<small>${esc(s)}</small>` : ''}${mal ? `<small class="mal"><b>${mal}</b></small>` : ''}${x ? `<small class="enc"><b>${x}</b></small>` : ''}</span>${m || mr ? `<span class="pdroite">${m ? `<strong class="${du ? 'mal' : ''}">${m}</strong>` : ''}${du ? '<small class="mal">En retard</small>' : ''}${mr ? `<small>${mr}</small>` : ''}</span>` : ''}</button></div>`;
  return tete(A.length ? pl(A.length, 'artisan') : 'Aucun artisan pour l\'instant', `
  ${A.length ? `<div class="pav">${carte(A.map((a) => l(`data-pgo="artisan" data-id="${a.id}"`, a.retards ? 'mal' : a.fini ? 'ok' : '', a.n, metiers(a), a.retards ? pl(a.retards, 'tâche') + ' en retard' : '', recu(a), a.du ? eur(a.du) + ' à payer' : !a.reste && a.P.length ? 'Tout payé' : '', a.reste ? 'Reste ' + eur(a.reste) : '', a.du)))}</div>` : ''}
  ${N.length ? `<h3>À confier à un artisan</h3>${carte(N.map((t) => l(`data-pgo="ptask" data-id="${esc(t.id)}"`, '', t.t || 'Tâche', t.d ? (pd(t.d) < Date.now() ? 'Prévue le ' : 'Le ') + jour(t.d) : 'Pas de date', '', devisDe(t).n)))}` : ''}
  ${S.ro ? '' : '<button class="b w pbig2" data-pgo="pform" data-id="artisan">Ajouter un artisan</button>'}`,
  [nA && `${nA} devis à accepter`, N.length && pl(N.length, 'tâche') + ' à confier'].filter(Boolean).join(', ').replace(/$/, '.').replace(/^\.$/, A.length ? 'Tout est à jour.' : 'Un artisan apparaît ici dès qu\'il a une tâche ou un devis.'));
}
export function vArtisan(id) {
  const a = !S.art && artisan(id);
  if (!a) return null;
  const P = a.P.filter(({ x }) => !x.p || gardes.has(x.id)), L = [...a.T, ...a.V];
  return feuille(a.n, [metiers(a), a.tel && esc(a.tel)].filter(Boolean).join(', '), `
  <h3>${L.length ? 'Tâches et devis' : 'Aucune tâche pour l\'instant'}</h3>
  ${L.length ? `<div class="pnu" role="list">${L.map((t) => ligneTache(t, devisPour(t, a.n).n)).join('')}</div>` : ''}
  <h3>${a.du ? `À payer maintenant : ${eur(a.du)}` : a.reste ? `Reste à payer : ${eur(a.reste)}` : a.P.length ? 'Tout est payé' : ''}</h3>
  ${a.du && a.reste > a.du ? `<p class="note">Reste en tout : ${eur(a.reste)}</p>` : ''}
  ${P.length ? `<div role="list">${P.map((p) => lignePaie(p, true, true)).join('')}</div>` : ''}
  ${S.ro ? '' : `<button class="b w pbig2" data-pgo="pform" data-id="devis" data-m="${a.id}">Ajouter un devis</button>`}
  ${a.tel ? `<a class="b p w pbigbtn" href="tel:${esc(a.tel.replace(/[^+\d]/g, ''))}">Appeler</a>` : S.ro ? '' : `<button class="b w pbig2" data-pgo="pform" data-id="artisan" data-m="${a.id}">Ajouter son téléphone</button>`}`);
}
/** Paiements cochés dans cette fiche : ils gardent leur place tant qu'elle est ouverte. */
const gardes = new Set();
export const garder = (id) => gardes.add(id);

// ------------------------------------------------------------------ autorisations : le verdict, et les photos à prendre dehors
let D = null, rate = false;
function dossier() {
  if (!D && !rate) recharger('dossier-lib', () => import('./dossier-lib')).then((m) => { D = m; m.preparePhotos().then((n) => { if (n) void redessiner(); }); void redessiner(); }, () => { rate = true; void redessiner(); addEventListener('online', () => { rate = false; void redessiner(); }, { once: true }); });
  return D;
}
export function vAutorisations() {
  const t = (h) => tete('Autorisations', h, 'Ce qu\'il faut déposer, et où vous en êtes.');
  if (!dossier()) return t(rate ? '<p class="lead">Cette page n\'a pas pu se charger. Vérifiez votre connexion.</p>' : '<p class="lead" role="status">Un instant…</p>');
  const v = D.dpVerdict(), N = D.dpNeed();
  const [nom, rep] = { rien: ['Aucune autorisation', 'Rien de ce qui est dessiné n\'est à déclarer à la mairie.'], dp: ['Déclaration préalable de travaux', `Réponse de la mairie en ${v.prot ? '2' : '1'} mois après le dépôt.`], pc: ['Permis de construire', `Réponse de la mairie en ${v.prot ? '3' : '2'} mois après le dépôt.`] }[v.k];
  return t(`<div class="pverdict"><p>Il vous faut</p><b>${nom}</b><p>${rep}</p>${v.archi ? '<p>Un architecte est obligatoire.</p>' : ''}</div>
  ${v.k !== 'rien' && (N.dpc7 || N.dpc8) ? `<button class="b ${S.ro ? '' : 'p '}w pbigbtn" data-pgo="pdpc">${S.ro ? 'Voir' : 'Prendre'} les photos demandées</button>` : ''}
  <p class="psous pap">${v.k === 'rien' ? 'Pour vérifier vos réponses, ouvrez cette page sur ordinateur.' : 'Les plans et le formulaire se préparent sur ordinateur.'}</p>`);
}
export function vPhotosDossier() {
  if (!dossier()) return rate ? null : feuille('Photos demandées', '', '<p class="lead" role="status">Un instant…</p>');
  const N = D.dpNeed(), P = D.photosDossier();
  return feuille('Photos demandées', 'La mairie veut voir la maison dans son quartier.', ['dpc7', 'dpc8'].filter((k) => N[k]).map((k) => {
    const p = P[k], ok = !!p?.f, src = ok && D.photoData(p);
    return `<section class="pphd"><h3>${k === 'dpc7' ? 'De près' : 'De loin'}</h3><p class="note">${D.PV[k].tip}</p>${src ? `<img src="${src}" alt="Photo prise ${k === 'dpc7' ? 'de près' : 'de loin'}">` : ok ? '<p>Photo prise.</p>' : S.ro ? '<p>Pas encore prise.</p>' : ''}
    ${S.ro ? '' : `<label class="b ${ok ? '' : 'p '}w pbig2"><input type="file" accept="image/*" capture="environment" data-pvfile="${k}" class="vh">${ok ? 'Reprendre la photo' : 'Prendre la photo'}</label>`}</section>`;
  }).join(''));
}

// ------------------------------------------------------------------ une pièce : ses mesures prises sur place
let M = { id: '' }; // saisie en cours, gardée si la fiche se redessine
const COTES = [['w', 'Largeur'], ['d', 'Profondeur']];
export function vPiece(id) {
  const r = C.rooms[id];
  if (!r) return null;
  if (M.id !== id) M = { id };
  const ici = tasks().filter((t) => t.st !== 'done' && (t.rooms || []).includes(id)).sort(byStart), cl = 'ici ' + id, V = tout.has(cl) ? ici : ici.slice(0, 5);
  const libre = Array.isArray(r.poly) && r.poly.length > 2, N = libre ? null : netDims(r), ms = (r.meas || []).slice(-3).reverse();
  return `<div class="pcard"><div class="pfh"><div><h2>${esc(r.n)}</h2><p>${(+area(r)).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} m²${N && S.ro ? `, ${mFmt(N.w)} sur ${mFmt(N.d)}` : ''}</p></div>${S.ro ? '' : `<button class="b pfpho" data-pact="photo" data-piece="${esc(r.id)}">${trait('image', 20)}Photo</button>`}<button class="pfx" data-pferme aria-label="Fermer"><svg width="15" height="15" viewBox="0 0 14 14" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12"/></svg></button></div>
  ${libre ? '<p class="note">Cette pièce a une forme libre : ses mesures se reprennent sur ordinateur.</p>' : S.ro ? '' : `<form class="pform pmesu" data-pmform>
   <div class="pmes2">${COTES.map(([k, n]) => `<label>${n} sur place<span class="uin"><input class="f" name="${k}" inputmode="decimal" autocomplete="off" placeholder="${toU(N[k])}" value="${esc(M[k] || '')}"><i>${unit()}</i></span></label>`).join('')}</div>
   <div class="psuite"${M.w || M.d ? '' : ' hidden'}><p class="note">En gris, la mesure du plan. Le plan ne change pas.</p>${fichier('Photo du mètre', 'accept="image/*" capture="environment"')}<div class="pdiff" role="alert"></div><button class="b p w pbigbtn" type="submit">Enregistrer la mesure</button></div></form>`}
  <h3>À faire ici</h3>${ici.length ? `<div class="pnu" role="list">${V.map((t) => ligneTache(t)).join('')}</div>${ici.length > V.length ? `<button class="pvoir" data-ptout="${esc(cl)}">Voir les ${ici.length - V.length} autres</button>` : ''}` : '<p class="note">Rien pour le moment.</p>'}
  ${ms.length ? `<h3>Déjà mesuré</h3>${ms.map((m) => `<p class="note">${m.k === 'w' ? 'Largeur' : 'Profondeur'} : ${mFmt(m.plan)} sur le plan, <b>${mFmt(m.v)}</b> sur place${m.st === 'ok' ? ', plan corrigé' : m.st === 'ign' ? ', plan gardé' : '. À vérifier sur ordinateur'}</p>`).join('')}` : ''}
  ${photos(r, 'piece', true)}</div>`;
}
/** Bouton + : la pièce d'abord, celles du niveau affiché en premier. */
export function vMesurer() {
  const L = mesurables().filter((r) => r.n).sort((a, b) => (b.lvl === S.lvl) - (a.lvl === S.lvl) || a.n.localeCompare(b.n, 'fr'));
  return S.ro || !L.length ? null : feuille('Quelle pièce mesurez-vous ?', '', `<div class="pchoix">${pastilles(L, (r) => `<button type="button" class="rqp" data-ppiece="${esc(r.id)}" ${pointPiece(r)}</button>`, Math.max(6, L.filter((r) => r.lvl === S.lvl).length))}</div>`);
}
async function noterMesures(f) {
  const r = C.rooms[M.id], N = r && netDims(r), o = f.querySelector('.pdiff'); if (!r || S.ro) return;
  const L = COTES.filter(([k]) => f[k].value.trim()).map(([k, n]) => ({ k, n: n.toLowerCase(), txt: f[k].value.trim(), v: fromU(f[k].value), plan: N[k] }));
  if (!L.length || L.some((x) => !isFinite(x.v) || x.v <= 0)) { o.textContent = 'Écrivez un nombre.'; return; }
  // vraisemblance (audit passe 3, P1) : plus de 30 % d'écart avec le plan, on demande, en proposant l'unité probable
  const x = L.find((y) => Math.abs(y.v - y.plan) / y.plan > .3 && M.sur?.[y.k] !== y.txt);
  if (x) {
    const raw = parseFloat(x.txt.replace(/\s/g, '').replace(',', '.')), off = (y) => Math.abs(y - x.plan) / x.plan, alt = [raw, raw / 100, raw / 1000].filter((y) => Math.abs(y - x.v) > 1e-6 && off(y) <= .3).sort((a, b) => off(a) - off(b))[0];
    o.innerHTML = `<p class="pwarn"><b>${x.n[0].toUpperCase() + x.n.slice(1)} : ${esc(x.txt)} ${unit()}, vraiment ?</b> Soit ${mFmt(x.v)}, très loin des ${mFmt(x.plan)} du plan.${alt ? ` Vous vouliez sans doute ${mFmt(alt)}.` : ''}</p><div class="row2">${alt ? `<button type="button" class="b p" data-pmfix="${x.k}|${toU(alt)}">Corriger en ${mFmt(alt)}</button>` : ''}<button type="button" class="b" data-pmok="${x.k}">Garder ${mFmt(x.v)}</button></div>`;
    o.scrollIntoView({ block: 'nearest' }); return;
  }
  f.querySelector('[type=submit]').disabled = true;
  let ph = null;
  try { ph = f.f.files?.[0] ? await upload(f.f.files[0]) : null; } catch (_) { toast('La mesure est notée, mais sans la photo.', false); }
  const cur = C.rooms[r.id], by = mode?.kind === 'house' ? mode.email : '', at = new Date().toISOString();
  M = { id: r.id }; document.activeElement?.blur?.();
  commit('Mesure notée. Elle sera proposée sur ordinateur', () => put('rooms', { ...cur, meas: [...(cur.meas || []), ...L.map((y) => ({ id: uid('m'), k: y.k, plan: y.plan, v: Math.round(y.v * 1000) / 1000, at, by, st: 'new', ...(ph ? { f: ph } : {}) }))] }));
  void redessiner();
}

// ------------------------------------------------------------------ formulaires du bouton + : tâche, devis, artisan
let B = { k: '' }; // brouillon du formulaire ouvert
const T = tiroir('tel'); // la tâche commencée est gardée même fiche fermée, comme la dépense (tel.ts)
const suivre = () => { if (S.v.id !== 'tache') return; if ((B.t || '').trim() || (B.a || '').trim() || B.r.length) T.garder({ ...B, cle: 'tache' }); else T.oter('tache'); };
const champ = (nom, k, plus = '') => `<label>${nom}<input class="f" name="${k}" autocomplete="off" maxlength="80" value="${esc(B[k] || '')}" ${plus}></label>`;
const noms = () => `<datalist id="pnoms">${artisansDe().map((a) => `<option value="${esc(a.n)}">`).join('')}</datalist>`;
const bas = (nom) => `<p class="gmsg" role="alert" hidden></p><button class="b p w pbigbtn" type="submit">${nom}</button>`;
export function vForm(v) {
  const k = v.id + '|' + (v.m || ''), t = C.tasks[v.m], a = !S.art && !t && v.m ? artisan(v.m) : null;
  if (v.id === 'tache' ? roT() : S.ro) return null;
  if (B.k !== k) B = { r: [], ...(v.id === 'tache' ? { d: ymd(Date.now()), ...(T.lire('tache') && { ...T.lire('tache'), repris: true }) } : a ? { a: a.n, tel: a.tel, lot: a.lots[0] } : {}), k };
  const f = (h) => `<form class="pform" data-pnform="${v.id}">${h}</form>`, puce = (id, on, n) => `<button type="button" class="rqp" data-pnp="${esc(id)}" aria-pressed="${on}">${n}</button>`;
  if (v.id === 'tache') {
    const R = pieces().sort((x, y) => (y.lvl === S.lvl) - (x.lvl === S.lvl));
    return feuille('Nouvelle tâche', '', (B.repris ? '<p class="note pdraft">Votre brouillon est repris. <button type="button" class="lnk" data-pnvide>Effacer</button></p>' : '') + f(`${champ('Que faut-il faire ?', 't', 'placeholder="Refaire la peinture" enterkeyhint="done"')}
    <label>Début<input class="f" name="d" type="date" value="${esc(B.d)}"></label>${S.ro ? '' : champ('Artisan', 'a', 'placeholder="À confier plus tard" list="pnoms"') + noms()}
    ${R.length ? `<div class="pchoix"><p class="plbl">Dans quelle pièce ?</p>${pastilles(R, (r) => puce(r.id, B.r.includes(r.id), esc(r.n) + (R.some((x) => x !== r && x.n === r.n) ? ` <small>${esc(lvlName(r.lvl))}</small>` : '')), Math.min(8, Math.max(4, R.filter((r) => r.lvl === S.lvl).length)), B.r[0])}</div>` : ''}${bas('Ajouter la tâche')}`));
  }
  if (v.id === 'devis') {
    const L = sansDevis(), dv = t && t.st !== 'done';
    if (!dv && !L.length) return feuille('Nouveau devis', '', '<p class="lead">Un devis se rattache à une tâche. Ajoutez d\'abord la tâche avec le bouton +.</p>');
    return feuille('Nouveau devis', dv ? esc(t.t) : '', f(`${champ('Artisan', 'a', 'placeholder="Nom de l\'entreprise" list="pnoms"')}${noms()}${champ('Montant en euros', 'm', 'inputmode="decimal" placeholder="0"')}
    ${dv ? '' : `<div class="pchoix"><p class="plbl">Pour quelle tâche ?</p>${pastilles(L, (x) => puce(x.id, B.t0 === x.id, esc(x.t || 'Tâche')), 6, B.t0)}</div>`}${bas('Ajouter le devis')}`));
  }
  return v.id !== 'artisan' ? null : feuille(a ? a.n : 'Nouvel artisan', '', f(`${a ? '' : champ('Nom', 'a', 'placeholder="Nom de l\'entreprise"')}${champ('Téléphone', 'tel', 'type="tel"')}
  ${a ? '' : `<div class="pchoix"><p class="plbl">Quel métier ?</p><div class="rqps">${Object.entries(LOTS).map(([l, x]) => puce(l, (B.lot || 'autre') === l, x.n)).join('')}</div></div>`}${bas(a ? 'Enregistrer' : 'Ajouter l\'artisan')}`));
}
function enregistrer(f) {
  const quoi = f.dataset.pnform, non = (txt, i) => { const p = f.querySelector('.gmsg'); p.textContent = txt; p.hidden = false; i ? i.focus() : p.scrollIntoView({ block: 'nearest' }); };
  const nom = (B.a || '').trim(), t = C.tasks[S.v.m];
  if (quoi === 'tache') {
    const n = (B.t || '').trim(); if (!n) return non('Écrivez d\'abord ce qu\'il faut faire.', f.t);
    const x = { id: uid('t'), t: n, lot: devinerLot(n), rooms: B.r.filter((r) => C.rooms[r]), d: B.d || ymd(Date.now()), w: 1, b: 0, s: 0, st: 'todo', a: nom, notes: '' };
    T.oter('tache'); S.mode = 'plan'; S.fond = { k: 'chantier', mode: 'plan' };
    ranger({ k: 'ptask', id: x.id }, 'Tâche ajoutée', () => put('tasks', x));
  } else if (quoi === 'devis') {
    const m = montant(B.m), id = t?.id || B.t0;
    if (!nom) return non('Écrivez d\'abord le nom de l\'artisan.', f.a);
    if (!(m > 0)) return non('Écrivez d\'abord le montant.', f.m);
    if (!C.tasks[id]) return non('Choisissez la tâche de ce devis.');
    if (!t) { S.mode = 'plan'; if (S.fond?.k === 'home') S.fond = { k: 'chantier', mode: 'plan' }; }
    formulaireFini(); document.activeElement?.blur?.();
    S.v = { k: 'ptask', id }; ajouterDevis(id, { a: nom, m });
  } else {
    const deja = artisan(S.v.m); if (!deja && !nom) return non('Écrivez d\'abord son nom.', f.a);
    formulaireFini(); document.activeElement?.blur?.();
    const n = deja?.n || nom;
    if (!deja) { S.mode = 'plan'; S.fond = { k: 'artisans', mode: 'plan' }; }
    S.v = { k: 'artisan', id: idArtisan(n) }; ajouterArtisan({ n, lot: B.lot || 'autre', tel: B.tel || '' });
  }
  B = { k: '' };
  void redessiner();
}

export function apres() {
  corrBack();
  if (S.v.k !== 'pform') B = { k: '' };
  if (S.v.k !== 'proom') M = { id: '' };
  if (S.v.k !== 'artisan') gardes.clear();
}
export function init() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-pnp],[data-pnvide],[data-pmfix],[data-pmok]'); if (!b) return;
    const d = b.dataset, f = b.closest('form');
    if (d.pnvide !== undefined) { T.oter('tache'); B = { k: '' }; void redessiner(); return; }
    if (d.pmfix) { const [k, v] = d.pmfix.split('|'); f[k].value = M[k] = v.replace('.', ','); f.requestSubmit(); return; }
    if (d.pmok) { M.sur = { ...M.sur, [d.pmok]: f[d.pmok].value.trim() }; f.requestSubmit(); return; }
    if (S.v.id === 'tache') B.r = B.r.includes(d.pnp) ? B.r.filter((x) => x !== d.pnp) : [...B.r, d.pnp];
    else if (S.v.id === 'devis') B.t0 = d.pnp; else B.lot = d.pnp;
    suivre();
    const on = (id) => (S.v.id === 'tache' ? B.r.includes(id) : (S.v.id === 'devis' ? B.t0 : B.lot) === id);
    f.querySelectorAll('[data-pnp]').forEach((x) => x.setAttribute('aria-pressed', String(on(x.dataset.pnp))));
    f.querySelector('.gmsg').hidden = true;
  });
  document.addEventListener('input', (e) => {
    const f = e.target.form; if (!f || e.target.type === 'file') return;
    if (f.matches('[data-pnform]')) { B[e.target.name] = e.target.value; suivre(); f.querySelector('.gmsg').hidden = true; }
    if (f.matches('[data-pmform]')) { M[e.target.name] = e.target.value; f.querySelector('.psuite').hidden = !(f.w.value.trim() || f.d.value.trim()); f.querySelector('.pdiff').textContent = ''; }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.matches('[data-pnform]')) { e.preventDefault(); enregistrer(f); }
    if (f.matches('[data-pmform]')) { e.preventDefault(); void noterMesures(f); }
  });
}
