// @ts-nocheck
/* Téléphone = « mode chantier » (constats 3 et 4 de l'audit UX, décision du propriétaire du produit).
   - Onglets en bas : Chantier · Plan · Tâches · Dépenses · Plus.
   - Gestes de chantier : cocher une tâche, photographier, noter une dépense, noter une mesure réelle.
   - « Photo » ouvre l'appareil photo tout de suite, puis demande « C'est où ? » (tâche, pièce, à reprendre ou plus tard).
     En attendant d'être rangée, la photo est dans meta.ranger ; celles d'une pièce sont dans son champ pics.
   - Le plan est en lecture seule ; toucher une pièce permet de « Noter la mesure réelle » (le plan ne change pas :
     la mesure est proposée sur tablette ou ordinateur, à appliquer ou ignorer).
   - Toute fonction de conception affiche « Ceci se prépare sur un grand écran ».
   Téléphone : plus petit côté de l'écran < 600 px et pointeur tactile ; sortie « Afficher la version complète ». */
import { $, C, S, end, esc, eur, fd, fromU, levels, lvlName, meta, pd, roomIn, tasks, toU, uid, unit, ymd } from './state';
import { DAY, LOTS, STL, TODAY, TYPES } from './ref';
import { commit, hideToast, put, toast, downloadCopy } from './save';
import { dropFiles, prepare, savePay, sync, withPast } from './pay';
import { moe, roT, voit } from './droits';
import { secret } from './montants-artisan';
import { area } from './derive';
import { mode } from '../account/session';
import { assetLoad } from '../platform/platform';
import { measEffect } from './measfx';
import { dOu, formulaireFini, reculer, retour, surFiche } from './retour';
import { garderPhoto, photosBloquees, reprendrePhotos } from './attente-photos';
import { setLayer } from './calque';
import { ccol, circs, live } from './elec';
import { DK, NET, PL, dIcon, dList } from './plomb';
import { liste } from './liste';
import { setTheme, theme } from './hmenu';
import { lienTache } from './lien-tache';
import { fr } from './typo';
import { V } from './vars';
/** Le code QR se dessine quand on l'ouvre (qr.ts, chargé à ce moment). */
document.addEventListener('toggle', (e) => { const b = e.target.matches?.('.pqr[open]') && e.target.querySelector('.pqrc'); if (b && !b.innerHTML) import('./qr').then((m) => { b.innerHTML = m.qrSvg(houseLink()); }, () => { b.textContent = 'Le code ne s\'affiche pas. Vérifiez votre connexion, puis réessayez.'; }); }, true);

const FULL = 'mareno.full';
/** Téléphone : décidé une seule fois, par le court script en tête de index.html, avant le premier affichage
    (audit passe 4, Q23). La page prend ainsi tout de suite la mise en page du téléphone, onglets compris. */
export function isPhone() { return document.body.classList.contains('phone'); }

/** Onglet allumé, d'après la vue. */
function tabOf() {
  const k = S.v.k;
  if (['chantier', 'pou', 'prep', 'pphoto'].includes(k)) return 'chantier';
  if (k === 'ptasks' || k === 'ptask') return 'taches';
  if (k === 'pdep' || k === 'pexp' || k === 'ppay') return 'depenses';
  if (S.mode === '3d' || ['pplus', 'pbud', 'gloss', 'dossier', 'pbig'].includes(k)) return 'plus';
  return 'plan';
}
/** Mise en page : la zone du plan n'est visible que pour le plan et la 3D. */
export function phoneLayout() {
  if (!S.phone) return;
  const t = tabOf(), b = document.body, was = b.dataset.ptab;
  b.dataset.ptab = S.mode === '3d' && !['pplus', 'pbud', 'gloss', 'dossier', 'pbig', 'chantier', 'ptasks', 'ptask', 'pdep', 'pexp', 'ppay', 'pou', 'prep', 'pphoto'].includes(S.v.k) ? '3d' : t === 'plan' ? (['proom', 'pmeas'].includes(S.v.k) ? 'plansheet' : 'plan') : 'page';
  if (was !== b.dataset.ptab && S.mode === 'plan') requestAnimationFrame(() => import('./plan').then((p) => p.drawPlan()));
  document.querySelectorAll('#ptabs [data-ptab]').forEach((x) => x.setAttribute('aria-current', String(x.dataset.ptab === t)));
}

const go = (v, m) => { if (m && S.mode !== m) { S.mode = m; } S.v = v; import('./panels').then((p) => { p.renderAll(); $('#sheet').scrollTop = 0; }); };
const open = (t) => t.st !== 'done';
const byStart = (a, b) => pd(a.d) - pd(b.d);
const late = () => tasks().flatMap((t) => (t.pay || []).filter((x) => !x.p && x.d && pd(x.d) < TODAY).map((x) => ({ t, x })));
const mFmt = (n) => (+n).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' m';
const lotDot = (t) => `<i class="pdot" style="--c:${(LOTS[t.lot] || LOTS.autre).c}"></i>`;
/** Avancement d'une tâche : inactif pour le lecteur seulement, l'artisan le met à jour (audit passe 4, Q5). */
const stRo = () => (roT() && !S.art ? ' disabled' : '');

// Cocher par erreur se rattrape (audit passe 4, Q18). Tout reste en mémoire : la base refuse à l'artisan
// un champ de plus dans la tâche (migration 0008).
/** État d'avant « Terminé », rendu si l'on décoche. */
const before = new Map();
/** Lignes gardées un instant dans la section où on les a touchées. */
const held = new Map();
const HOLD_MS = 2000;
let holdT = 0;
const secOf = (t) => held.get(t.id) ?? t.st;
/** Artisan : ses tâches d'abord (audit passe 5, NT4). */
const aMoi = (t) => !!S.art && voit(t);
let toutes = false; // « Toutes », choisi dans l'onglet Tâches
let reste = false; // « Le reste du chantier » déplié
document.addEventListener('toggle', (e) => { if (e.target.matches?.('.preste')) reste = e.target.open; }, true);
/** À appeler avant d'écrire le nouvel état. */
function remember(t, st) {
  if (st === 'done') before.set(t.id, t.st); else before.delete(t.id);
}
/** Le délai repart à chaque case : la liste ne bouge pas sous le doigt de qui en coche plusieurs. */
function hold(t) {
  if (!held.has(t.id)) held.set(t.id, t.st);
  clearTimeout(holdT);
  holdT = setTimeout(() => {
    held.clear();
    if (['chantier', 'ptasks', 'planning', 'proom'].includes(S.v.k)) import('./panels').then((p) => p.safeSheet());
  }, HOLD_MS);
}
/** Tâche rouverte entre-temps, ici ou par quelqu'un d'autre : son ancien état ne compte plus. */
function forgetReopened() { for (const id of before.keys()) if (C.tasks[id]?.st !== 'done') before.delete(id); }

/** Flèche de l'en-tête : sur une fiche, elle recule comme le geste retour ; sur un onglet, une maison mène à « Mes maisons » (audit passe 5, NT2). */
function fleche() {
  const a = $('#homeb'), f = surFiche(), n = f ? 'Retour' : 'Mes maisons';
  a.classList.toggle('ret', f); a.setAttribute('aria-label', n); a.title = n;
}
let recule = 0; // dernier retour par la flèche : un double appui ne doit pas sortir de la maison
function reculerOuParent() {
  if (Date.now() - recule < 500) return;
  recule = Date.now();
  if (reculer()) return;
  // page ouverte directement ici : la vue du dessus
  formulaireFini();
  const k = S.v.k;
  S.sel = null;
  go({ k: k === 'ptask' ? 'ptasks' : k === 'pexp' || k === 'ppay' ? 'pdep' : k === 'pmeas' || k === 'proom' ? 'home' : ['pou', 'prep', 'pphoto'].includes(k) ? 'chantier' : 'pplus' }, 'plan');
}

// ------------------------------------------------------------------ vues
/** Fil d'Ariane qui nomme l'écran d'où l'on vient ; `def` si la page s'est ouverte ici. */
const ECRANS = { chantier: 'Chantier', ptasks: 'Tâches', planning: 'Tâches', pdep: 'Dépenses' };
function fil(page, def) {
  const p = dOu();
  let b = `<button data-pgo="${def}">${ECRANS[def]}</button>`;
  if (p?.mode === '3d') b = `<button data-pret>${esc(C.rooms[p.id]?.n || 'Maison 3D')}</button>`;
  else if (p?.k === 'proom' && C.rooms[p.id]) b = `<button data-pret>${esc(C.rooms[p.id].n || 'Pièce')}</button>`;
  else if (p && ECRANS[p.k]) b = `<button data-pgo="${p.k}">${ECRANS[p.k]}</button>`;
  else if (p?.k === 'ptask' && C.tasks[p.id]) b = `<button data-pgo="ptask" data-id="${esc(p.id)}">${esc(C.tasks[p.id].t || 'Tâche')}</button>`;
  return `<nav class="crumb" aria-label="Fil d'Ariane">${b}<span aria-hidden="true">›</span><span aria-current="page">${page}</span></nav>`;
}
/** Quand, en toutes lettres : ce qui devait commencer le dit (audit passe 5, NT13). */
function quand(t) {
  if (!t.d || t.st === 'done') return '';
  if (t.st === 'doing') return 'fin prévue ' + fd(end(t));
  return pd(t.d) < TODAY ? 'devait commencer le ' + fd(pd(t.d)) : pd(t.d) === TODAY ? "commence aujourd'hui" : 'à partir du ' + fd(pd(t.d));
}
/** « C'est commencé » : à partir du jour prévu, pour qui peut changer l'avancement. */
const commencer = (t) => (t.st === 'todo' && t.d && pd(t.d) <= TODAY && !stRo() ? `<button class="b s pcomm" data-pcomm="${esc(t.id)}" aria-label="C'est commencé : ${esc(t.t || 'Tâche')}">C'est commencé</button>` : '');
function row(t, opts = {}) {
  const ph = (t.pics || []).length, done = t.st === 'done', lj = done ? 0 : Math.round((TODAY - end(t)) / 864e5);
  return `<div class="ptr${done ? ' done' : ''}"><button class="pchk" data-pchk="${esc(t.id)}" aria-pressed="${done}" aria-label="${done ? 'Rouvrir' : 'Marquer terminée'} : ${esc(t.t)}"${stRo()}>${done ? '✓' : ''}</button>
   <button class="ptb" data-pgo="ptask" data-id="${esc(t.id)}"><b>${esc(t.t || 'Tâche')}</b><small>${opts.moi && aMoi(t) ? '<strong>Pour vous</strong> · ' : ''}${lotDot(t)}${t.rep ? 'À reprendre' : esc((LOTS[t.lot] || LOTS.autre).n)}${t.a ? ' · ' + esc(t.a) : ''}${ph ? ` · ${ph} photo${ph > 1 ? 's' : ''}` : ''}${opts.when && quand(t) ? ' · ' + quand(t) : ''}</small></button>
   ${lj > 0 ? `<span class="pst late">En retard de ${lj} jour${lj > 1 ? 's' : ''}</span>` : t.st === 'doing' ? '<span class="pst doing">En cours</span>' : ''}${opts.when ? commencer(t) : ''}</div>`;
}
/** Défauts notés sur place, tant qu'ils ne sont pas repris. */
const aReprendre = (T) => T.filter((t) => t.rep && secOf(t) !== 'done').sort(byStart);
/** Photos prises sans dire où, à ranger dans une tâche ou une pièce. */
const aRanger = () => meta().ranger || [];
/** Photos gardées sur le téléphone, faute de réseau. */
function attenteTxt() {
  const n = photosBloquees().size;
  return n ? `<p class="note pattn">${n > 1 ? `${n} photos sont gardées` : 'Une photo est gardée'} sur ce téléphone. ${n > 1 ? 'Elles partiront' : 'Elle partira'} au retour du réseau.</p>` : '';
}
const vignette = (p) => { const b = photosBloquees().has(p.id); return `<button class="ppic${b ? ' att' : ''}" data-ppic="${esc(p.id)}" aria-label="Ouvrir la photo du ${fd(pd(p.d || ymd(TODAY)))}${b ? ', pas encore envoyée' : ''}"><img alt="" data-blob="${esc(p.id)}"></button>`; };
/** Pièces dont une mesure peut se noter : pas celles de forme libre. */
const mesurables = () => Object.values(C.rooms).filter((r) => roomIn(r) && !(Array.isArray(r.poly) && r.poly.length > 2));
/** Grands boutons du premier écran : seulement ce que le rôle permet et qui peut aboutir (audit passe 5, NT5 et NT15). */
function gestes(T) {
  const G = [];
  if (!S.ro) G.push('<button data-pact="photo"><span aria-hidden="true">📷</span>Photo</button>');
  // le maître d'œuvre ne modifie pas la fiche de la maison, où attend une photo à ranger : il choisit la tâche d'abord
  else if (moe() && T.some(open)) G.push('<button data-pgo="pphoto"><span aria-hidden="true">📷</span>Photo</button>');
  if (!S.ro || S.art) G.push('<button data-pgo="pexp"><span aria-hidden="true">€</span>Dépense</button>');
  if (!S.ro && mesurables().length) G.push('<button data-pact="mesure"><span aria-hidden="true">📏</span>Mesure</button>');
  return G.length ? `<div class="pgest" data-n="${G.length}">${G.join('')}</div>` : '';
}
/** Suivi d'un ensemble de tâches : à reprendre, en cours, celles qui devaient commencer, puis les trois suivantes. */
function suivi(T) {
  const rep = aReprendre(T), todo = T.filter((t) => !t.rep && secOf(t) === 'todo').sort(byStart), doing = T.filter((t) => !t.rep && secOf(t) === 'doing').sort(byStart);
  const du = todo.filter((t) => t.d && pd(t.d) < TODAY), next = todo.filter((t) => !du.includes(t)).slice(0, 3);
  const sec = (n, L) => (L.length ? `<h3>${n}</h3>${liste(L.map((t) => row(t, { when: true })))}` : '');
  return `${rep.length ? `<h3>À reprendre (${rep.length})</h3>${liste(rep.map((t) => row(t)))}` : ''}
  ${doing.length || du.length ? sec(`En cours (${doing.length})`, doing) : '<h3>En cours (0)</h3><p class="note">Aucune tâche en cours.</p>'}
  ${sec(`Devait commencer (${du.length})`, du)}
  ${sec('À venir', next)}`;
}
/** Artisan : « Vos tâches », puis le reste, replié. Si rien ne lui est confié, il le lit ici et voit tout. */
function suiviArtisan(T) {
  const M = T.filter(aMoi), L = M.filter((t) => secOf(t) !== 'done').sort((a, b) => (secOf(b) === 'doing') - (secOf(a) === 'doing') || byStart(a, b)), R = T.filter((t) => !aMoi(t)), n = R.filter(open).length;
  if (!M.length) return `${T.length ? '<p class="note pwarn">Aucune tâche ne vous est confiée pour l\'instant. Demandez au propriétaire de vous confier les vôtres : elles s\'afficheront ici en premier.</p>' : ''}${suivi(T)}`;
  return `<section class="pvos"><h3>Vos tâches (${L.length})</h3>${L.length ? liste(L.map((t) => row(t, { when: true }))) : `<p class="note">${M.length > 1 ? 'Toutes vos tâches sont terminées.' : 'Votre tâche est terminée.'}</p>`}</section>
  ${R.length ? `<details class="preste"${reste ? ' open' : ''}><summary>Le reste du chantier (${n})</summary>${suivi(R)}<button class="glink" data-pfil="1">Toutes les tâches</button></details>` : ''}`;
}
function vChantier() {
  const T = tasks(), tri = S.ro ? [] : aRanger();
  const L = late(), lateSum = L.reduce((a, { x }) => a + (+x.m || 0), 0);
  return `<p class="kick">${fd(TODAY, { weekday: 'long', day: 'numeric', month: 'long' })}</p><h2>Sur le chantier aujourd'hui</h2>
  ${gestes(T)}
  ${roT() ? '' : '<button class="b w prepb" data-pgo="prep"><span aria-hidden="true">⚠︎</span>Noter un point à reprendre</button>'}
  ${attenteTxt()}
  ${tri.length ? `<button class="plate ptri" data-pgo="pou" data-id="${esc(tri[0].id)}"><span class="ptrn"><b>${tri.length} photo${tri.length > 1 ? 's' : ''} à ranger</b> · c'est où ?</span><span aria-hidden="true">›</span></button>` : ''}
  ${L.length ? `<button class="plate" data-pgo="pdep"><b>! ${L.length} paiement${L.length > 1 ? 's' : ''} en retard</b> · ${eur(lateSum)}<span aria-hidden="true">›</span></button>` : ''}
  ${S.art ? suiviArtisan(T) : suivi(T)}
  ${!T.length ? `<p class="lead">Pas encore de tâches. Elles se planifient sur tablette ou ordinateur ; ici, vous les cochez, les photographiez et notez les dépenses.</p>${bigLinks()}` : ''}`;
}
function vTasks() {
  const A = tasks().sort(byStart), M = A.filter(aMoi), choix = M.length && M.length < A.length, T = choix && !toutes ? M : A, rep = aReprendre(T), g = (st) => T.filter((t) => !rep.includes(t) && secOf(t) === st);
  const sec = (st, n) => (g(st).length ? `<h3>${n} (${g(st).length})</h3>${liste(g(st).map((t) => row(t, { moi: choix && toutes })))}` : '');
  return `<p class="kick">Planning</p><h2>Tâches</h2>${choix ? `<div class="pseg pfil" role="group" aria-label="Tâches affichées">${[['', `Les miennes (${M.length})`], ['1', `Toutes (${A.length})`]].map(([k, n]) => `<button data-pfil="${k}" aria-pressed="${toutes === !!k}">${n}</button>`).join('')}</div>` : ''}${T.length ? (rep.length ? `<h3>À reprendre (${rep.length})</h3>${liste(rep.map((t) => row(t, { moi: choix && toutes })))}` : '') + sec('doing', 'En cours') + sec('todo', 'À faire') + sec('done', 'Terminées') : '<p class="lead">Aucune tâche pour l\'instant.</p>'}
  ${roT() ? '' : '<button class="b w prepb" data-pgo="prep"><span aria-hidden="true">⚠︎</span>Noter un point à reprendre</button>'}
  <p class="note">Planifier une tâche, changer ses dates ou son budget : sur tablette ou ordinateur.</p>`;
}
/** Calque du plan utile à un corps de métier (audit passe 5, NT10). */
const CALQUE = { elec: ['elec', 'avec l\'électricité'], plomb: ['plomb', 'avec la plomberie'] };
function vTask(id) {
  const t = C.tasks[id];
  if (!t) return vTasks();
  const rs = (t.rooms || []).map((r) => C.rooms[r]).filter((r) => r?.n && roomIn(r)), pays = (t.pay || []).filter((x) => x.p).map((x) => ({ t, x })).sort(parDate);
  return `${fil(esc(t.t), 'ptasks')}
  <p class="kick">${lotDot(t)}${t.rep ? 'À reprendre' : esc((LOTS[t.lot] || LOTS.autre).n)}</p><h2>${esc(t.t || 'Tâche')}</h2>
  <p class="note" style="margin-top:0">${t.d ? `Du ${fd(pd(t.d))} au ${fd(end(t))}` : 'Pas de date'}${t.a ? ' · ' + esc(t.a) : ''}</p>
  ${rs.length ? `<div class="ppieces"><p class="plbl">Voir sur le plan${CALQUE[t.lot] ? `, ${CALQUE[t.lot][1]}` : ''}</p><div class="rqps">${rs.map((r) => `<button type="button" class="rqp" data-ppiece="${esc(r.id)}" data-lot="${esc(t.lot || '')}" ${pointPiece(r)}</button>`).join('')}</div></div>` : ''}
  <div class="pseg" role="group" aria-label="État">${['todo', 'doing', 'done'].map((s) => `<button data-pst="${s}" aria-pressed="${t.st === s}"${stRo()}>${STL[s]}</button>`).join('')}</div>
  ${lienTache(t)}
  <h3>Photos du chantier</h3>
  <div class="ppics">${(t.pics || []).map(vignette).join('')}
   ${roT() ? '' : `<button class="ppadd" data-pact="photo" data-id="${esc(t.id)}"><span aria-hidden="true">📷</span>Prendre une photo</button>`}</div>
  ${(t.pics || []).some((p) => photosBloquees().has(p.id)) ? attenteTxt() : ''}
  ${voit(t) ? '<h3>Dépenses</h3>' : secret()}
  ${!voit(t) ? '' : pays.length ? depenses(pays, t.id, 8) : '<p class="note">Aucune dépense notée.</p>'}
  ${S.ro && !S.art || !voit(t) ? '' : `<button class="b w" data-pgo="pexp" data-id="${esc(t.id)}">Noter une dépense</button>`}
  ${t.notes ? `<h3>Notes</h3><p class="pnotes">${esc(t.notes)}</p>` : ''}
  <p class="note">Dates, budget, devis et échéancier se modifient sur tablette ou ordinateur.</p>`;
}
// ------------------------------------------------------------------ dépenses : liste entière et fiche (audit passe 5, NT6)
const tout = new Set(); // listes dépliées : « dep », ou l'identifiant d'une tâche
const jourLong = (s) => fd(pd(s), { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ');
/** Au centime près : eur() arrondit les grands montants. */
const exact = (n) => (Math.round(n * 100) % 100 ? n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }) : eur(n));
const parDate = (a, b) => (b.x.pd || '').localeCompare(a.x.pd || '');
/** Dépenses touchables, les n premières puis « Voir les N plus anciennes ». `mois` : rangées par mois, avec le nom de la tâche. */
function depenses(L, cle, n, mois = false) {
  const V = tout.has(cle) ? L : L.slice(0, n), G = [];
  for (const y of V) { const m = !mois ? '' : y.x.pd ? fd(pd(y.x.pd), { month: 'long', year: 'numeric' }) : 'Sans date'; if (G.at(-1)?.m !== m) G.push({ m, L: [] }); G.at(-1).L.push(y); }
  const ligne = ({ t, x }) => `<div role="listitem"><button class="pdb" data-pgo="ppay" data-id="${esc(t.id)}" data-m="${esc(x.id)}"><span>${esc(x.n || 'Dépense')}<small>${[mois ? esc(t.t) : '', x.pd ? fd(pd(x.pd)) : '', (x.f || []).length ? 'ticket' : ''].filter(Boolean).join(' · ')}</small></span><b>${eur(+x.m || 0)}</b></button></div>`;
  const r = L.length - V.length;
  return `<div class="pdl">${G.map((g) => `${g.m ? `<h4>${g.m}</h4>` : ''}<div class="pdeps" role="list">${g.L.map(ligne).join('')}</div>`).join('')}</div>${r ? `<button class="b w" data-ptout="${esc(cle)}" data-n="${n}">${r > 1 ? `Voir les ${r} plus anciennes` : 'Voir la plus ancienne'}</button>` : ''}`;
}
/** Paiement affiché par une fiche, s'il existe et si le rôle le voit. */
const paiement = (v) => { const t = C.tasks[v.id]; return t && voit(t) ? (t.pay || []).find((x) => x.id === v.m) : null; };
// Correction en cours : seulement les champs touchés, pour ne pas effacer ce qu'un autre change en même temps.
let corr = null;
document.addEventListener('toggle', (e) => { if (e.target.matches?.('.pcorr')) corr = e.target.open ? corr || {} : null; }, true);
function corrBack() {
  if (S.v.k !== 'ppay') { corr = null; return; }
  const i = corr?.f && document.querySelector('[data-ppform] input[type=file]');
  if (i && !i.files.length) { i.files = corr.f; ticketName(i); }
}
function vPay(t, x) {
  const auj = ymd(TODAY), retard = !x.p && x.d && x.d < auj, F = x.f || [], jour = x.p ? x.pd : x.d, nom = x.p ? 'cette dépense' : 'ce paiement';
  const img = F.filter((f) => /^image\//.test(f.t)), doc = F.filter((f) => !img.includes(f));
  return `${fil(x.p ? 'Dépense' : 'Paiement', 'pdep')}
  <p class="kick">${x.p ? (x.pd ? 'Payé le ' + jourLong(x.pd) : 'Payé, sans date') : x.d ? `Prévu le ${jourLong(x.d)}${retard ? ' · <b class="pretard">en retard</b>' : ''}` : 'À payer, sans date'}</p><h2>${esc(x.n || (x.p ? 'Dépense' : 'Paiement'))}</h2>
  <p class="pmont">${exact(+x.m || 0)}</p>
  ${x.p || S.ro && !S.art ? '' : `<button class="b p w pbigbtn" data-ppaid="${esc(t.id)}|${esc(x.id)}">Marquer payé</button>`}
  <button class="pli" data-pgo="ptask" data-id="${esc(t.id)}"><b>${lotDot(t)}${esc(t.t || 'Tâche')}</b><small>Voir la tâche${t.a ? ' · ' + esc(t.a) : ''}</small></button>
  <h3>Ticket ou facture</h3>${F.length ? `<div class="ptick">${img.length ? `<div class="ppics">${img.map((f, i) => `<button class="ppic" data-pjopen="${esc(f.id)}" aria-label="Ouvrir le ticket${img.length > 1 ? ' ' + (i + 1) : ''}"><img alt="" data-blob="${esc(f.id)}"></button>`).join('')}</div>` : ''}${doc.map((f) => `<button class="pli" data-pjopen="${esc(f.id)}"><b>${esc(f.n || 'Document')}</b><small>Ouvrir le document</small></button>`).join('')}</div>` : '<p class="note">Aucun ticket joint.</p>'}
  ${S.art && x.p ? '<p class="note">Seul le propriétaire peut corriger une dépense déjà notée.</p>' : ''}
  ${S.ro ? '' : `<details class="add pcorr"${corr ? ' open' : ''}><summary>Corriger ${nom}</summary>
   <form class="pform" data-ppform>
    <label>Montant<input class="f pamount" name="m" inputmode="decimal" autocomplete="off" required value="${esc(corr?.m ?? String(Math.round(x.m * 100) % 100 ? (+x.m).toFixed(2) : +x.m || 0).replace('.', ','))}"></label>
    <label>Note<input class="f" name="n" maxlength="80" value="${esc(corr?.n ?? (x.n || ''))}"></label>
    <label>${x.p ? 'Payé le' : 'Prévu le'}<input class="f" name="d" type="date" value="${esc(corr?.d ?? (jour || ''))}"></label>
    <label class="pfile"><span aria-hidden="true">📷</span><span><b>${F.length ? 'Ajouter un autre ticket' : 'Photo du ticket'}</b><small>Facultatif</small></span><input type="file" name="f" accept="image/*,application/pdf" hidden></label>
    <p class="gmsg" role="alert" hidden></p>
    <button class="b p w pbigbtn" type="submit">Enregistrer</button>
    <button class="glink" type="button" data-ppdel>Supprimer ${nom}</button>
   </form></details>`}`;
}
const montant = (s) => parseFloat(String(s).replace(/[\s€]/g, '').replace(',', '.'));
async function corriger(f) {
  const { id, m: pid } = S.v, d = { ...corr }, msg = f.querySelector('.gmsg');
  if (S.ro) return;
  const m = d.m === undefined ? null : montant(d.m);
  if (m !== null && !(m > 0)) { msg.textContent = 'Indiquez le montant.'; msg.hidden = false; f.m.focus(); return; }
  f.querySelector('[type=submit]').disabled = true;
  let pj = null;
  try { pj = d.f?.length ? await upload(d.f[0]) : null; } catch (_) { toast('Le ticket n\'a pas pu être gardé. Gardez-le, puis réessayez.', false); f.querySelector('[type=submit]').disabled = false; return; }
  const t = C.tasks[id], x = (t?.pay || []).find((y) => y.id === pid);
  if (!x) { toast('Cette dépense n\'existe plus.', false); return; }
  const n = { ...x };
  if (m !== null) n.m = Math.round(m * 100) / 100;
  if (d.n !== undefined) n.n = d.n.trim() || (x.p ? 'Dépense' : 'Paiement');
  if (d.d !== undefined) n[x.p ? 'pd' : 'd'] = d.d;
  if (pj) n.f = [...(x.f || []), pj];
  corr = null;
  document.activeElement?.blur?.();
  V.added = f.querySelector('[type=submit]'); // le panneau redessiné referme « Corriger » et oublie la saisie (panels.ts)
  if (Object.keys(d).length) savePay({ ...t, pay: t.pay.map((y) => (y.id === pid ? n : y)) }, `${x.p ? 'Dépense corrigée' : 'Paiement corrigé'} · ${exact(+n.m || 0)}`);
  import('./panels').then((p) => { p.sheet(); $('#sheet').scrollTop = 0; });
}
function supprimer() {
  const { id, m: pid } = S.v, t = C.tasks[id], x = paiement(S.v);
  if (S.ro || !x || ((x.f || []).length && !confirm(fr(`Supprimer ${x.p ? 'cette dépense' : 'ce paiement'} et son ticket ?`)))) return;
  ranger(dOu()?.k === 'ptask' ? { k: 'ptask', id } : { k: 'pdep' }, x.p ? 'Dépense supprimée' : 'Paiement supprimé', () => put('tasks', sync({ ...t, pay: t.pay.filter((y) => y.id !== pid) })));
  dropFiles(x.f);
}
function vDep() {
  const T = tasks(), paid = T.flatMap((t) => (t.pay || []).filter((x) => x.p).map((x) => ({ t, x }))).sort(parDate);
  const L = late(), tb = T.reduce((a, t) => a + (+t.b || 0), 0), ts = T.reduce((a, t) => a + (+t.s || 0), 0);
  return `<p class="kick">Budget</p><h2>${S.art ? 'Vos montants' : 'Dépenses'}</h2>${S.art ? `<p class="note">${T.some(voit) ? 'Seulement ceux des tâches qui vous sont confiées.' : 'Aucune tâche ne vous est confiée pour l\'instant. Demandez au propriétaire de vous confier les vôtres, depuis leur fiche.'}</p>` : ''}
  <div class="facts f3"><div>Payé<b>${eur(ts)}</b></div><div>Prévu<b>${eur(tb)}</b></div><div>Reste<b>${eur(Math.max(0, tb - ts))}</b></div></div>
  ${S.ro && !S.art ? '' : '<button class="b p w pbigbtn" data-pgo="pexp">Noter une dépense</button>'}
  ${L.length ? `<h3>En retard</h3><div class="pdeps late">${L.map(({ t, x }) => `<div><button class="pdb" data-pgo="ppay" data-id="${esc(t.id)}" data-m="${esc(x.id)}"><span>${esc(x.n || 'Paiement')}<small>${esc(t.t)} · prévu le ${fd(pd(x.d))}</small></span></button><b>${eur(+x.m || 0)}</b>${S.ro && !S.art ? '' : `<button class="b s ppaid" data-ppaid="${esc(t.id)}|${esc(x.id)}">Marquer payé</button>`}</div>`).join('')}</div>` : ''}
  <h3>Dépenses notées${paid.length ? ` (${paid.length})` : ''}</h3>${paid.length ? depenses(paid, 'dep', 30, true) : '<p class="note">Aucune dépense pour l\'instant.</p>'}`;
}
// Brouillon de la dépense (audit passe 4, Q17) : gardé quand on change d'onglet, et si le téléphone recharge la page
// (l'appareil photo peut l'y pousser). La photo, elle, n'est gardée qu'en mémoire.
const DKEY = 'mareno.depense.' + (new URLSearchParams(location.search).get('m') || '');
let ticket = null;
function draft() { try { return JSON.parse(sessionStorage.getItem(DKEY)) || {}; } catch (_) { return {}; } }
function saveDraft(f) {
  const d = { m: f.m.value, n: f.n.value, t: f.dataset.t };
  try { if (d.m || d.n || ticket) sessionStorage.setItem(DKEY, JSON.stringify(d)); else sessionStorage.removeItem(DKEY); } catch (_) { /* stockage refusé */ }
}
function dropDraft() { ticket = null; try { sessionStorage.removeItem(DKEY); } catch (_) { /* stockage refusé */ } }
/** Remet la photo du ticket dans le formulaire redessiné. */
function ticketBack() {
  const i = ticket && document.querySelector('[data-pexpform] input[type=file]');
  if (i && !i.files.length) { i.files = ticket; ticketName(i); }
}
const ticketName = (i) => { i.closest('.pfile').querySelector('small').textContent = i.files?.[0] ? '✓ ' + i.files[0].name : 'Facultatif'; };
function vExp(tid) {
  const T = tasks().filter((t) => t.st !== 'done' && voit(t)).sort((a, b) => (a.st === 'doing' ? -1 : 0) - (b.st === 'doing' ? -1 : 0) || byStart(a, b));
  const first = T.slice(0, 4), rest = tasks().filter((t) => !first.includes(t) && voit(t)), D = draft(), sel = tid || (C.tasks[D.t] && voit(C.tasks[D.t]) && D.t) || (T[0] && T[0].id) || '';
  // annoncé en arrivant, pas quand la page se redessine pendant la saisie
  const repris = (D.m || D.n || ticket) && (!document.querySelector('[data-pexpform]') || document.querySelector('.pdraft'));
  const pill = (t) => `<button type="button" class="rqp" data-pexpt="${esc(t.id)}" aria-pressed="${t.id === sel}" style="--c:${(LOTS[t.lot] || LOTS.autre).c}"><i aria-hidden="true"></i>${esc(t.t)}</button>`;
  if (S.art && !tasks().some(voit)) return `<h2>Noter une dépense</h2><p class="lead">Une dépense se note sur une tâche qui vous est confiée. Demandez au propriétaire de vous confier les vôtres, depuis leur fiche.</p>`;
  if (!tasks().length) return `<h2>Noter une dépense</h2><p class="lead">Une dépense se rattache à une tâche du planning. Créez d'abord vos tâches sur tablette ou ordinateur.</p>`;
  return `${fil('Nouvelle dépense', 'pdep')}<h2>Noter une dépense</h2>${repris ? '<p class="note pdraft">Votre brouillon est repris. <button type="button" class="lnk" data-pdraft>Effacer</button></p>' : ''}
  <form class="pform" data-pexpform data-t="${esc(sel)}">
   <label>Montant<input class="f pamount" name="m" inputmode="decimal" placeholder="0,00 €" autocomplete="off" required value="${esc(D.m || '')}"></label>
   <p class="plbl">Pour quelle tâche ?</p><div class="rqps">${first.map(pill).join('')}${rest.length ? `<button type="button" class="rqp" data-pmore>Autre…</button>` : ''}</div>
   <div class="rqps rqmore"${rest.some((t) => t.id === sel) ? '' : ' hidden'}>${rest.map(pill).join('')}</div>
   <label>Note<input class="f" name="n" maxlength="80" placeholder="Ex. : raccords PER, Brico Dépôt" value="${esc(D.n || '')}"></label>
   ${S.art ? '<p class="note">Les photos de tickets sont réservées au propriétaire de la maison : gardez le ticket, il pourra le joindre.</p>' : '<label class="pfile"><span aria-hidden="true">📷</span><span><b>Photo du ticket</b><small>Facultatif</small></span><input type="file" name="f" accept="image/*,application/pdf" capture="environment" hidden></label>'}
   <p class="gmsg" role="alert" hidden></p>
   <button class="b p w pbigbtn" type="submit">Enregistrer la dépense</button>
   <p class="note" style="text-align:center">Ajoutée aux paiements de la tâche et au budget.</p>
  </form>`;
}
// ------------------------------------------------------------------ photo prise : « C'est où ? », puis « À reprendre »
const pieces = () => { const L = levels().map((l) => l.id); return Object.values(C.rooms).filter((r) => roomIn(r) && r.n).sort((a, b) => L.indexOf(a.lvl) - L.indexOf(b.lvl) || a.n.localeCompare(b.n, 'fr')); };
/** Pastilles de choix : les premières, le reste derrière « Autre… ». Un choix déjà fait reste visible. */
function pastilles(L, pill, n, sel) {
  const a = L.slice(0, n), b = L.slice(n);
  return `<div class="rqps">${a.map(pill).join('')}${b.length ? '<button type="button" class="rqp" data-pautre aria-expanded="false">Autre…</button>' : ''}</div>${b.length ? `<div class="rqps rqmore"${b.some((x) => x.id === sel) ? '' : ' hidden'}>${b.map(pill).join('')}</div>` : ''}`;
}
const nomPiece = (r) => esc(r.n) + (pieces().some((x) => x !== r && x.n === r.n) ? ` <small>${esc(lvlName(r.lvl))}</small>` : '');
const pointPiece = (r) => `style="--c:${(TYPES[r.type] || TYPES.autre).c}"><i aria-hidden="true"></i>${nomPiece(r)}`;
function vOu(p) {
  const T = tasks().filter((t) => t.st !== 'done').sort((a, b) => (b.st === 'doing') - (a.st === 'doing') || byStart(a, b)), doing = T.filter((t) => t.st === 'doing').length;
  // les pièces en travaux d'abord
  const act = new Set(T.filter((t) => t.st === 'doing').flatMap((t) => t.rooms || [])), R = pieces().sort((a, b) => act.has(b.id) - act.has(a.id));
  const n = aRanger().length;
  return `<nav class="crumb" aria-label="Fil d'Ariane"><button data-pgo="chantier">Chantier</button><span aria-hidden="true">›</span><span aria-current="page">Photo${n > 1 ? ` · ${n} à ranger` : ''}</span></nav>
  <div class="pouh"><button class="ppic" data-ppic="${esc(p.id)}" aria-label="Agrandir la photo"><img alt="" data-blob="${esc(p.id)}"></button><div><h2>C'est où ?</h2><p class="note">La photo est gardée. Dites où la ranger.</p></div></div>
  ${T.length ? `<section class="pchoix"><p class="plbl">Une tâche</p>${pastilles(T, (t) => `<button type="button" class="rqp" data-pout="${esc(t.id)}" style="--c:${(LOTS[t.lot] || LOTS.autre).c}"><i aria-hidden="true"></i>${esc(t.t || 'Tâche')}</button>`, Math.min(4, Math.max(3, doing)))}</section>` : ''}
  ${R.length ? `<section class="pchoix"><p class="plbl">${T.length ? 'Ou une pièce' : 'Une pièce'}</p>${pastilles(R, (r) => `<button type="button" class="rqp" data-poup="${esc(r.id)}" ${pointPiece(r)}</button>`, 6)}</section>` : ''}
  <button class="b w prepb" data-pgo="prep" data-id="${esc(p.id)}"><span aria-hidden="true">⚠︎</span>C'est un point à reprendre</button>
  <div class="row2"><button class="glink" data-pgo="chantier">Plus tard</button><button class="glink" data-poux>Supprimer la photo</button></div>`;
}
/** Maître d'œuvre : la tâche d'abord, puis l'appareil photo. */
function vPhotoTache() {
  const T = tasks().filter(open).sort((a, b) => (b.st === 'doing') - (a.st === 'doing') || byStart(a, b));
  return `${fil('Photo', 'chantier')}<h2>Photo de quelle tâche ?</h2><p class="note">Choisissez la tâche : l'appareil photo s'ouvre, et la photo s'y range.</p>
  <section class="pchoix">${pastilles(T, (t) => `<button type="button" class="rqp" data-pphoto="${esc(t.id)}" style="--c:${(LOTS[t.lot] || LOTS.autre).c}"><i aria-hidden="true"></i>${esc(t.t || 'Tâche')}</button>`, 6)}</section>`;
}
// Brouillon de « À reprendre » : l'appareil photo peut pousser le téléphone à recharger la page. La photo, elle, est déjà gardée.
const RKEY = 'mareno.reprise.' + (new URLSearchParams(location.search).get('m') || '');
function reprise() { try { return JSON.parse(sessionStorage.getItem(RKEY)) || {}; } catch (_) { return {}; } }
function saveReprise(d) { try { if (d && (d.x || d.r)) sessionStorage.setItem(RKEY, JSON.stringify(d)); else sessionStorage.removeItem(RKEY); } catch (_) { /* stockage refusé */ } }
const lireReprise = (f) => ({ x: f.x.value, r: f.dataset.r, p: f.dataset.p });
function vRep(id) {
  let D = reprise();
  if (id && D.p && D.p !== id) D = {};
  const p = aRanger().find((x) => x.id === (id || D.p)), sel = C.rooms[D.r] ? D.r : '', R = pieces();
  return `${fil('À reprendre', 'chantier')}
  <h2>Un point à reprendre</h2>
  <form class="pform" data-prform data-r="${esc(sel)}" data-p="${esc(p?.id || '')}">
   ${p ? `<div class="pouh"><button type="button" class="ppic" data-ppic="${esc(p.id)}" aria-label="Agrandir la photo"><img alt="" data-blob="${esc(p.id)}"></button><p class="note">La photo est gardée.</p></div>` : S.ro ? '' : '<button type="button" class="b w prepb" data-pact="photo"><span aria-hidden="true">📷</span>Prendre la photo</button>'}
   <label>Qu'est-ce qui ne va pas ?<input class="f" name="x" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="Ex. : prise oubliée derrière la porte" value="${esc(D.x || '')}"></label>
   ${R.length ? `<div class="pchoix"><p class="plbl">Dans quelle pièce ?</p>${pastilles(R, (r) => `<button type="button" class="rqp" data-prr="${esc(r.id)}" aria-pressed="${r.id === sel}" ${pointPiece(r)}</button>`, 6, sel)}</div>` : ''}
   <p class="gmsg" role="alert" hidden></p>
   <button class="b p w pbigbtn" type="submit">Ajouter aux tâches</button>
  </form>`;
}

function vRoom(id) {
  const r = C.rooms[id];
  if (!r) return '';
  const ici = tasks().filter((t) => (t.rooms || []).includes(id)).sort((a, b) => (secOf(a) === 'done') - (secOf(b) === 'done') || byStart(a, b));
  const poly = Array.isArray(r.poly) && r.poly.length > 2, ms = (r.meas || []).slice(-3).reverse();
  return `<div class="pcard"><p class="kick">${esc(lvlName(r.lvl))} · ${(TYPES[r.type] || TYPES.autre).n}</p><h2>${esc(r.n)}</h2>
  <p class="note" style="margin-top:0">${(+area(r)).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} m²${poly ? ' · forme libre' : ` · ${mFmt(r.w)} × ${mFmt(r.d)}`}</p>
  ${poly ? '<p class="note">Pièce de forme libre : ses mesures se reprennent sur grand écran.</p>' : S.ro ? '' : `<p class="plbl">Noter la mesure réelle</p><div class="row2"><button class="b" data-pmeas="w">Largeur · ${mFmt(r.w)}</button><button class="b" data-pmeas="d">Profondeur · ${mFmt(r.d)}</button></div>`}
  ${ms.length ? `<p class="plbl">Mesures relevées</p>${ms.map((m) => `<p class="note" style="margin:2px 0">${m.k === 'w' ? 'Largeur' : 'Profondeur'} : ${mFmt(m.plan)} → <b>${mFmt(m.v)}</b> · ${m.st === 'ok' ? 'appliquée' : m.st === 'ign' ? 'ignorée' : 'à revoir sur grand écran'}</p>`).join('')}` : ''}
  ${ici.length ? `<p class="plbl ptici">${ici.length} tâche${ici.length > 1 ? 's' : ''} ici</p>${liste(ici.map((t) => row(t, { when: true, moi: true })))}` : ''}
  ${S.ro && !(r.pics || []).length ? '' : `<p class="plbl">Photos</p><div class="ppics">${(r.pics || []).map(vignette).join('')}
   ${S.ro ? '' : `<button class="ppadd" data-pact="photo" data-piece="${esc(id)}"><span aria-hidden="true">📷</span>Prendre une photo</button>`}</div>`}
  <button class="glink" data-pgo="plan">Fermer</button></div>`;
}
function vMeas(id, k) {
  const r = C.rooms[id];
  if (!r) return '';
  const plan = k === 'w' ? r.w : r.d;
  return `<div class="pcard"><p class="kick">${esc(r.n)} · ${k === 'w' ? 'largeur' : 'profondeur'}</p><h2>Noter la mesure réelle</h2>
  <form class="pform" data-pmform data-id="${esc(id)}" data-k="${k}" data-plan="${plan}">
   <div class="pmes"><div><small>Sur le plan (${unit()})</small><b>${toU(plan).toLocaleString('fr-FR')}</b></div><span aria-hidden="true">→</span><label><small>Mesuré (${unit()})</small><input class="f" name="v" inputmode="decimal" placeholder="${toU(plan)}" autocomplete="off" required autofocus></label></div>
   <p class="pdiff" aria-live="polite"></p>
   <label class="pfile"><span aria-hidden="true">📷</span><span><b>Photo du mètre</b><small>Facultatif · utile pour vérifier plus tard</small></span><input type="file" name="f" accept="image/*" capture="environment" hidden></label>
   <button class="b p w pbigbtn" type="submit">Enregistrer la mesure</button>
   <p class="note" style="text-align:center">Le plan ne change pas. La mesure sera proposée sur tablette ou ordinateur, pour l'appliquer ou l'ignorer.</p>
  </form><button class="glink" data-pgo="proom" data-id="${esc(id)}">Annuler</button></div>`;
}
function vPlus() {
  const loc = mode?.kind === 'local', part = ['proprietaire', 'coproprietaire'].includes(mode?.role), th = theme();
  const it = (a, t, d) => `<button class="pli" ${a}><b>${t}</b><small>${d}</small></button>`;
  return `<h2>Plus</h2><div class="plist">
   ${it('data-go="maison"', 'Maison 3D', 'La voir et la visiter à hauteur d\'yeux')}
   ${it('data-pgo="pbud"', 'Budget', 'Résumé par corps de métier')}
   ${it('data-go="dossier"', 'Dossier de mairie', 'État du dossier, en consultation')}
   ${mode?.kind === 'house' ? it('data-pacc', part ? 'Partager et compte' : 'Membres et compte', part ? 'Inviter quelqu\'un, voir les membres' : 'Votre rôle et les personnes qui ont accès à la maison') : ''}
   ${loc ? it('data-pdl', 'Télécharger une copie', 'Pour rouvrir la maison sur un ordinateur') : ''}
   ${it('data-go="gloss"', 'Les mots du bâtiment', 'Les termes techniques expliqués')}
   ${it('data-pfull', 'Afficher la version complète', 'Toutes les fonctions de conception, malgré le petit écran')}
   ${mode?.kind === 'house' ? it('data-psortie', 'Se déconnecter', esc(mode.email)) : ''}
  </div>
  <h3>Thème</h3><div class="pseg" role="group" aria-label="Thème">${[['', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']].map(([k, n]) => `<button data-pth="${k}" aria-pressed="${th === k}">${n}</button>`).join('')}</div>`;
}
function vBud() {
  const T = tasks(), by = {};
  for (const t of T) { const k = t.lot || 'autre'; by[k] ??= { b: 0, s: 0 }; by[k].b += +t.b || 0; by[k].s += +t.s || 0; }
  const M = meta(), env = +M.env || 0, tb = T.reduce((a, t) => a + (+t.b || 0), 0), ts = T.reduce((a, t) => a + (+t.s || 0), 0);
  return `<nav class="crumb"><button data-pgo="pplus">Plus</button><span aria-hidden="true">›</span><span aria-current="page">Budget</span></nav><h2>Budget</h2>
  <div class="facts f3"><div>Enveloppe<b>${env ? eur(env) : '—'}</b></div><div>Prévu<b>${eur(tb)}</b></div><div>Payé<b>${eur(ts)}</b></div></div>
  <div class="pbuds">${Object.entries(by).sort((a, b) => b[1].b - a[1].b).map(([k, v]) => `<div><span>${esc((LOTS[k] || LOTS.autre).n)}<small>${eur(v.s)} payés sur ${eur(v.b)}</small></span><i style="--c:${(LOTS[k] || LOTS.autre).c};--p:${v.b ? Math.min(100, (v.s / v.b) * 100) : 0}%"></i></div>`).join('')}</div>
  <p class="note">Enveloppe, devis et export : sur tablette ou ordinateur.</p>`;
}
const houseLink = () => location.origin + location.pathname + (mode?.kind === 'house' ? '?m=' + encodeURIComponent(mode.house) : '') + '#plan';
function bigLinks() {
  const loc = mode?.kind !== 'house';
  return `<div class="pbiga">
   <a class="b p w" href="mailto:?subject=${encodeURIComponent('Ma Réno · ' + (meta().name || 'Ma maison'))}&body=${encodeURIComponent('À ouvrir sur tablette ou ordinateur : ' + houseLink())}">M'envoyer le lien par e-mail</a>
   ${navigator.share ? '<button class="b w" data-pshare>Partager le lien…</button>' : ''}
   ${loc && mode?.kind !== 'sample' ? '' : `<details class="pqr"><summary>Afficher un code QR à scanner</summary><div class="pqrc"></div><p class="note">Visez ce code avec l'appareil photo de la tablette ou de l'ordinateur portable.</p></details>`}
   ${loc ? '<p class="note">Sans compte, la maison reste sur ce téléphone. Pour la reprendre ailleurs : Plus › Télécharger une copie, puis sur l\'ordinateur « Nouvelle maison › Rouvrir une copie ».</p>' : ''}
  </div>`;
}
function vBig() {
  return `<div class="pbig"><div class="pbigi" aria-hidden="true">💻</div><h2>Ceci se prépare sur un grand écran</h2>
  <p class="lead">Dessiner le plan, la toiture, les réseaux ou remplir le Cerfa demande de la précision. Sur ce téléphone, vous pouvez consulter la maison et suivre le chantier.</p>
  ${bigLinks()}
  <button class="glink" data-go="maison">Voir la maison en 3D</button>
  <p class="pbign"><b>Fonctionne sur :</b> tablette (iPad, Android) et ordinateur. ${mode?.kind === 'house' ? 'Votre maison est la même partout.' : ''}</p>
  <button class="glink" data-pfull>Afficher quand même la version complète</button></div>`;
}
// ------------------------------------------------------------------ plan : Pièces, Électricité, Plomberie, en lecture seule (audit passe 4, Q46)
const CALQUES = [['archi', 'Pièces'], ['elec', 'Électricité'], ['plomb', 'Plomberie']];
/** Couleurs des tuyaux, comme sur le plan (pipesSvg). */
const TUYAUX = [['#2e86de', 'Eau froide'], ['#e4572e', 'Eau chaude'], ['#8a6d3b', 'Évacuations']];
let legende = false; // légende dépliée, gardée d'un niveau ou d'un calque à l'autre
document.addEventListener('toggle', (e) => { if (e.target.matches?.('.pleg3')) legende = e.target.open; }, true);
function vPlan() {
  const sel = `<div class="pseg pcalq" role="group" aria-label="Calque affiché">${levels().length ? CALQUES.map(([k, n]) => `<button data-pcalq="${k}" aria-pressed="${k === 'archi' ? !NET() : S.layer === k}">${n}</button>`).join('') : ''}</div>`;
  if (!NET() && !pieces().length) return `${sel}<div class="pro"><span aria-hidden="true">👁</span><p>${S.ro ? 'Aucune pièce n\'est encore dessinée.' : 'Les pièces se dessinent sur tablette ou ordinateur. Vous pourrez ensuite noter ici leurs mesures réelles. <button class="lnk" data-pbig>M\'envoyer le lien</button>'}</p></div>`;
  if (!NET()) return `${sel}<div class="pro"><span aria-hidden="true">👁</span><p><b>Lecture seule.</b> Touchez une pièce pour ${S.ro ? 'voir ses dimensions' : 'noter une mesure réelle'}. Pour modifier le plan, ouvrez la maison sur tablette ou ordinateur · <button class="lnk" data-pbig>M'envoyer le lien</button></p></div>`;
  const D = dList(S.lvl), K = DK(), nb = new Map();
  if (!D.length) return `${sel}<div class="pro"><span aria-hidden="true">👁</span><p>Aucun équipement ${PL() ? 'de plomberie' : 'électrique'} à ce niveau. Ils se placent sur tablette ou ordinateur.</p></div>`;
  for (const d of D) if (K[d.kind]) nb.set(d.kind, (nb.get(d.kind) || 0) + 1);
  const couleurs = PL() ? TUYAUX : circs().filter((c) => D.some((d) => d.circ === c.id && live(d))).map((c) => [ccol(c), c.n || 'Circuit']);
  return `${sel}<details class="pleg3"${legende ? ' open' : ''}><summary><b>${D.length} équipement${D.length > 1 ? 's' : ''}</b> à ce niveau · lecture seule<span>Légende</span></summary>
   <ul>${[...nb].sort((a, b) => b[1] - a[1]).map(([k, n]) => `<li>${dIcon(k)}<span>${esc(K[k].n)}</span><b>${n}</b></li>`).join('')}</ul>
   ${couleurs.length ? `<p class="plbl">${PL() ? 'Tuyaux' : 'Une couleur par circuit'}</p><ul>${couleurs.map(([c, n]) => `<li><i style="--c:${c}"></i><span>${esc(n)}</span></li>`).join('')}</ul>` : ''}</details>`;
}
/** Contenu du panneau sur téléphone ; null = rendu habituel (3D, glossaire, dossier en consultation). */
export function phoneSheet(v) {
  if (!S.phone) return null;
  forgetReopened();
  const k = v.k;
  if (k === 'task') { S.v = { k: 'ptask', id: v.id }; return vTask(v.id); }
  if (k === 'chantier') return vChantier();
  if (k === 'ptasks' && v.m) { toutes = true; S.v = { k }; }
  if (k === 'ptasks' || k === 'planning') return vTasks();
  if (k === 'ptask') return vTask(v.id);
  if (k === 'pou') { const p = !S.ro && aRanger().find((x) => x.id === v.id); if (p) return vOu(p); S.v = { k: 'chantier' }; return vChantier(); }
  if (k === 'prep') { if (!roT()) return vRep(v.id); S.v = { k: 'chantier' }; return vChantier(); }
  if (k === 'pphoto') { if (moe()) return vPhotoTache(); S.v = { k: 'chantier' }; return vChantier(); }
  if (k === 'pdep') return vDep();
  if (k === 'pexp') return vExp(v.id);
  if (k === 'ppay') { const x = paiement(v); if (x) return vPay(C.tasks[v.id], x); S.v = { k: 'pdep' }; return vDep(); }
  if (k === 'pplus') return vPlus();
  if (k === 'pbud' || k === 'budget') return S.art ? vDep() : vBud();
  if (k === 'proom') return vRoom(v.id);
  if (k === 'pmeas') return vMeas(v.id, v.m);
  if (k === 'gloss' || k === 'dossier') return null;
  if (k === 'home' && S.mode === '3d') return null;
  if (k === 'home' && S.mode === 'plan') return vPlan();
  if (k === 'room' && S.mode === '3d') return null;
  return vBig();
}

// ------------------------------------------------------------------ actions
/** Allège la photo ou le ticket et le garde ; il part en ligne tout seul, plus tard s'il n'y a pas de réseau. */
async function upload(file) {
  if (!file) return null;
  const blob = await prepare(file);
  if (blob.size > 20e6) throw new Error('trop lourd');
  return { id: await garderPhoto(blob), n: (file.name || 'photo').replace(/\.[^.]+$/, '') + (blob === file ? '' : '.jpg'), t: blob.type || file.type, z: blob.size };
}
/** Change de vue et enregistre d'un bloc ; le geste retour ne ramène pas à la question à laquelle on vient de répondre. */
function ranger(v, msg, fn) {
  formulaireFini();
  document.activeElement?.blur?.(); // un champ encore actif retiendrait le dessin du panneau
  S.v = v; S.sel = null;
  commit(msg, fn);
  $('#sheet').scrollTop = 0;
}
const sansRanger = (id) => put('meta', { ...meta(), id: 'house', ranger: aRanger().filter((x) => x.id !== id) });
const ajouter = (coll, o, p) => put(coll, { ...o, pics: [...(o.pics || []), p] });
/** Ouvre l'appareil photo tout de suite. La photo va dans la tâche ou la pièce d'où l'on vient ; sinon on demande « C'est où ? ». */
function prendrePhoto({ task, room, fiche }) {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = 'image/*'; i.setAttribute('capture', 'environment');
  i.onchange = async () => {
    const f = i.files?.[0];
    if (!f) return;
    toast('Un instant, la photo se prépare…', false);
    let p;
    try { p = { ...(await upload(f)), d: ymd(Date.now()) }; } catch (_) { toast('La photo n\'a pas pu être gardée : il manque peut-être de la place sur ce téléphone. Libérez-en, puis reprenez la photo.', false); return; }
    const t = C.tasks[task], r = C.rooms[room];
    if (t && fiche) ranger({ k: 'ptask', id: t.id }, 'Photo ajoutée à « ' + t.t + ' »', () => ajouter('tasks', t, p));
    else if (t) commit('Photo ajoutée à « ' + t.t + ' »', () => ajouter('tasks', t, p));
    else if (r) commit('Photo ajoutée à « ' + r.n + ' »', () => ajouter('rooms', r, p));
    else {
      if (S.v.k === 'prep') { S.v = { k: 'prep', id: p.id }; saveReprise({ ...reprise(), p: p.id }); } else S.v = { k: 'pou', id: p.id };
      S.mode = 'plan';
      document.activeElement?.blur?.();
      commit('', () => put('meta', { ...meta(), id: 'house', ranger: [...aRanger(), p] }), { label: 'Photo prise' });
      hideToast();
      $('#sheet').scrollTop = 0;
    }
  };
  i.click();
}
function loadThumbs() {
  document.querySelectorAll('#sheet img[data-blob]:not([src])').forEach((im) => {
    assetLoad('/_blob/' + im.dataset.blob).then((u) => (im.src = u)).catch(() => {});
  });
}
export function afterPhoneSheet() { loadThumbs(); syncMeasBar(); if (S.phone) { ticketBack(); corrBack(); phoneLayout(); fleche(); retour(); } }

/** Téléphone en version complète : de quoi revenir, en haut du panneau, jusqu'à ce qu'on le ferme (audit passe 5, NT1). */
const VU = 'mareno.complet.vu';
export function sortieComplete() {
  let vu = false; try { vu = !!sessionStorage.getItem(VU); } catch (_) { /* stockage refusé */ }
  return !document.body.dataset.complet || vu ? '' : '<div class="banner vcomp"><span><b>Version complète</b></span><button class="b s p" data-ptel>Revenir au mode téléphone</button><button class="b s" data-pvu aria-label="Fermer ce message">×</button></div>';
}
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-ptel],[data-pvu]');
  if (!b) return;
  if (b.dataset.pvu !== undefined) { try { sessionStorage.setItem(VU, '1'); } catch (_) { /* stockage refusé */ } b.closest('.vcomp').remove(); return; }
  const u = new URL(location.href);
  u.searchParams.delete('appareil'); u.hash = '';
  try { localStorage.removeItem(FULL); sessionStorage.removeItem(VU); } catch (_) { /* stockage refusé */ }
  location.replace(u.pathname + u.search);
});

export function initPhone() {
  S.phone = isPhone();
  reprendrePhotos(
    () => { if (S.phone && ['chantier', 'ptask', 'proom'].includes(S.v.k)) import('./panels').then((p) => p.safeSheet()); },
    () => toast("Votre rôle ne permet plus d'ajouter des photos à cette maison. Demandez au propriétaire.", false),
  );
  const nav = $('#ptabs');
  if (!S.phone) { if (nav) nav.hidden = true; return; }
  nav.hidden = false; nav.inert = false;
  if (document.body.dataset.ptab === 'page') { S.mode = 'plan'; S.v = { k: 'chantier' }; }
  S.tool = 'select';
  phoneLayout();
  $('#homeb').addEventListener('click', (e) => {
    if (surFiche()) { e.preventDefault(); reculerOuParent(); } else if (Date.now() - recule < 500) e.preventDefault();
  });
  // un autre appui entre-temps : le suivant sur la flèche est voulu
  document.addEventListener('click', (e) => { if (!e.target.closest?.('#homeb')) recule = 0; }, true);
  nav.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ptab]');
    if (!b) return;
    const t = b.dataset.ptab;
    S.sel = null; S.selO = null; S.selW = null;
    go(t === 'chantier' ? { k: 'chantier' } : t === 'plan' ? { k: 'home' } : t === 'taches' ? { k: 'ptasks' } : t === 'depenses' ? { k: 'pdep' } : { k: 'pplus' }, 'plan');
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-pgo],[data-pchk],[data-pst],[data-pact],[data-pmeas],[data-pfull],[data-pshare],[data-pacc],[data-pdl],[data-pexpt],[data-pmore],[data-ppic],[data-pdraft],[data-pcalq],[data-pautre],[data-pout],[data-poup],[data-poux],[data-prr],[data-pret],[data-pphoto],[data-psortie],[data-pth],[data-pcomm],[data-pfil],[data-ptout],[data-ppdel],[data-ppiece]');
    if (!b || !$('#app').contains(b)) return;
    const d = b.dataset;
    if (d.pgo) {
      if (d.pgo === 'plan') { S.sel = null; go({ k: 'home' }, 'plan'); return; }
      if (d.pgo === 'prep' && S.v.k === 'pou') formulaireFini(); // le geste retour ramène au chantier, pas à la question
      go({ k: d.pgo, id: d.id, ...(d.m ? { m: d.m } : {}) }, 'plan'); return;
    }
    if (d.pret !== undefined) { reculerOuParent(); return; }
    if (d.pphoto) { prendrePhoto({ task: d.pphoto, fiche: true }); return; }
    if (d.psortie !== undefined) { b.disabled = true; import('../account/gate').then((g) => g.signOut()); return; }
    if (d.pth !== undefined) { setTheme(d.pth); import('./panels').then((p) => p.sheet()); return; }
    if (d.pchk) {
      const t = C.tasks[d.pchk]; if (!t || roT() && !S.art) return;
      const st = t.st === 'done' ? before.get(t.id) || 'doing' : 'done';
      hold(t); remember(t, st);
      commit(st === 'done' ? '« ' + t.t + ' » terminée' : '« ' + t.t + ' » rouverte', () => put('tasks', { ...t, st }));
      return;
    }
    if (d.pfil !== undefined) { toutes = !!d.pfil; if (['ptasks', 'planning'].includes(S.v.k)) import('./panels').then((p) => p.sheet()); else go({ k: 'ptasks' }, 'plan'); return; }
    if (d.ppiece) {
      const r = C.rooms[d.ppiece]; if (!r) return;
      S.lvl = r.lvl; S.layer = CALQUE[d.lot]?.[0] || 'archi'; S.sel = r.id; S.selO = S.selW = S.selD = null; S.tool = 'select';
      import('./plan').then((p) => { p.Z.free = false; go({ k: 'proom', id: r.id }, 'plan'); });
      return;
    }
    if (d.ptout) { // la première ligne ajoutée prend le focus, à la place du bouton
      tout.add(d.ptout);
      import('./panels').then((p) => { p.sheet(); document.querySelectorAll('.pdl .pdb')[+d.n]?.focus({ preventScroll: true }); });
      return;
    }
    if (d.ppdel !== undefined) { supprimer(); return; }
    if (d.pcomm) {
      const t = C.tasks[d.pcomm]; if (!t || stRo() || t.st !== 'todo') return;
      hold(t);
      commit('« ' + t.t + ' » commencée', () => put('tasks', { ...t, st: 'doing' }));
      return;
    }
    if (d.pst) {
      const t = C.tasks[S.v.id]; if (!t || roT() && !S.art || t.st === d.pst) return;
      remember(t, d.pst);
      commit('Tâche ' + STL[d.pst].toLowerCase(), () => put('tasks', { ...t, st: d.pst }));
      return;
    }
    if (d.pact === 'photo') { prendrePhoto({ task: d.id, room: d.piece }); return; }
    if (d.pcalq) { setLayer(d.pcalq); return; }
    if (d.pautre !== undefined) { const m = b.closest('.pchoix').querySelector('.rqmore'); m.hidden = !m.hidden; b.setAttribute('aria-expanded', String(!m.hidden)); return; }
    if (d.pout || d.poup) {
      const p = aRanger().find((x) => x.id === S.v.id), t = C.tasks[d.pout], r = C.rooms[d.poup];
      if (!p || !(t || r) || S.ro) return;
      if (t) ranger({ k: 'ptask', id: t.id }, 'Photo ajoutée à « ' + t.t + ' »', () => { ajouter('tasks', t, p); sansRanger(p.id); });
      else ranger({ k: 'chantier' }, 'Photo ajoutée à « ' + r.n + ' »', () => { ajouter('rooms', r, p); sansRanger(p.id); });
      return;
    }
    if (d.poux !== undefined) { const id = S.v.id; if (!S.ro) ranger({ k: 'chantier' }, 'Photo supprimée', () => sansRanger(id)); return; }
    if (d.prr) {
      const f = b.closest('form'), on = f.dataset.r !== d.prr;
      f.dataset.r = on ? d.prr : '';
      f.querySelectorAll('[data-prr]').forEach((x) => x.setAttribute('aria-pressed', String(on && x === b)));
      saveReprise(lireReprise(f)); return;
    }
    if (d.pact === 'mesure') { S.sel = null; S.layer = 'archi';
      // le niveau affiché n'a peut-être pas de pièce à mesurer
      const M = mesurables(); if (M.length && !M.some((r) => r.lvl === S.lvl)) S.lvl = M[0].lvl;
      go({ k: 'home' }, 'plan'); toast('Touchez la pièce dont vous avez la mesure', false); return; }
    if (d.pmeas) { go({ k: 'pmeas', id: S.v.id, m: d.pmeas }, 'plan'); return; }
    if (d.pfull !== undefined) { localStorage.setItem(FULL, '1'); location.replace(location.pathname + location.search.replace(/([?&])appareil=telephone&?/, '$1').replace(/[?&]$/, '')); return; }
    if (d.pshare !== undefined) { navigator.share?.({ title: 'Ma Réno · ' + (meta().name || 'Ma maison'), url: houseLink() }).catch(() => {}); return; }
    if (d.pacc !== undefined) { import('../account/gate').then((g) => g.accountMenu()); return; }
    if (d.pdl !== undefined) { downloadCopy(); return; }
    if (d.pexpt) { const f = b.closest('form'); f.dataset.t = d.pexpt; delete f.dataset.solde; f.querySelector('.gmsg').hidden = true; f.querySelectorAll('[data-pexpt]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); saveDraft(f); return; }
    if (d.pdraft !== undefined) { dropDraft(); import('./panels').then((p) => p.sheet()); return; }
    if (d.pmore !== undefined) { const m = b.closest('form').querySelector('.rqmore'); m.hidden = !m.hidden; return; }
    if (d.ppic) { assetLoad('/_blob/' + d.ppic).then((u) => window.open(u, '_blank')).catch(() => toast('La photo ne s\'ouvre pas. Vérifiez votre connexion, puis réessayez.', false)); }
  });
  document.addEventListener('change', (e) => {
    const f = e.target.closest?.('.pfile input');
    if (!f) return;
    ticketName(f);
    if (f.form?.matches('[data-ppform]')) corr = { ...corr, f: f.files?.length ? f.files : undefined };
    if (f.form?.matches('[data-pexpform]')) { ticket = f.files?.length ? f.files : null; saveDraft(f.form); }
  });
  document.addEventListener('click', (e) => {
    const s = e.target.closest?.('[data-psolde]');
    if (s) { const f = s.closest('form'); f.dataset.solde = s.dataset.psolde; f.requestSubmit(); return; }
    const pp = e.target.closest?.('[data-ppaid]');
    if (pp) {
      const [tid, pid] = pp.dataset.ppaid.split('|'), t = C.tasks[tid], x = t && (t.pay || []).find((y) => y.id === pid); if (!x) return;
      const today = ymd(Date.now());
      savePay({ ...t, pay: t.pay.map((y) => y.id === pid ? { ...y, p: true, pd: today } : y) }, `« ${x.n || 'Paiement'} » payé · ${eur(+x.m || 0)}`);
      return;
    }
    const b = e.target.closest?.('[data-pmfix],[data-pmok]'); if (!b) return;
    const f = b.closest('form');
    if (b.dataset.pmfix !== undefined) f.v.value = String(b.dataset.pmfix).replace('.', ',');
    f.dataset.ok = '1'; f.requestSubmit();
  });
  document.addEventListener('input', (e) => {
    const xf = e.target.closest?.('[data-pexpform]'); if (xf) { delete xf.dataset.solde; xf.querySelector('.gmsg').hidden = true; saveDraft(xf); }
    const rf = e.target.closest?.('[data-prform]'); if (rf) { rf.querySelector('.gmsg').hidden = true; saveReprise(lireReprise(rf)); }
    const cf = e.target.closest?.('[data-ppform]'); if (cf && e.target.type !== 'file') { cf.querySelector('.gmsg').hidden = true; corr = { ...corr, [e.target.name]: e.target.value }; }
    const i = e.target.closest?.('[data-pmform] input[name=v]');
    if (!i) return;
    const f = i.form, v = fromU(i.value), plan = +f.dataset.plan, o = f.querySelector('.pdiff');
    delete f.dataset.ok;
    o.textContent = isFinite(v) && v > 0 ? `soit ${mFmt(v)} · écart : ${v - plan >= 0 ? '+' : '−'}${Math.round(Math.abs(v - plan) * 100)} cm` : '';
  });
  document.addEventListener('submit', async (e) => {
    const f = e.target;
    if (f.matches('[data-ppform]')) { e.preventDefault(); void corriger(f); return; }
    if (f.matches('[data-pexpform]')) {
      e.preventDefault();
      const m = montant(f.m.value), t = C.tasks[f.dataset.t], msg = f.querySelector('.gmsg');
      const say = (x) => { msg.textContent = x; msg.hidden = !x; };
      if (!isFinite(m) || m <= 0) return say('Indiquez le montant.');
      if (!t) return say('Choisissez la tâche.');
      // Un paiement prévu de ce montant attend d'être réglé : on propose de le solder (audit passe 3, P2)
      const due = (t.pay || []).filter((x) => !x.p && Math.abs((+x.m || 0) - m) <= Math.max(1, (+x.m || 0) * .02)).sort((a, b) => (a.d || '').localeCompare(b.d || ''))[0];
      if (due && f.dataset.solde === undefined) {
        msg.innerHTML = `<span class="pwarn"><b>C'est « ${esc(due.n || 'Paiement')} » ?</b> ${eur(+due.m || 0)} prévus${due.d ? ' le ' + fd(pd(due.d)) : ''} pour cette tâche.</span><span class="row2"><button type="button" class="b p" data-psolde="${esc(due.id)}">Oui, le solder</button><button type="button" class="b" data-psolde="">Non, autre dépense</button></span>`;
        msg.hidden = false; return;
      }
      const btn = f.querySelector('[type=submit]'); btn.disabled = true;
      let pj = null;
      try { pj = f.f?.files?.[0] ? await upload(f.f.files[0]) : null; } catch (_) { toast('La dépense est notée, mais sans la photo du ticket : gardez le ticket.', false); }
      const cur = C.tasks[t.id], today = ymd(Date.now());
      const sid = f.dataset.solde;
      dropDraft(); formulaireFini();
      if (sid) savePay({ ...cur, pay: (cur.pay || []).map((x) => x.id === sid ? { ...x, m: Math.round(m * 100) / 100, p: true, pd: today, ...(pj ? { f: [...(x.f || []), pj] } : {}) } : x) }, 'Paiement soldé · ' + eur(m));
      else savePay({ ...cur, pay: [...withPast(cur), { id: uid('p'), n: f.n.value.trim() || 'Dépense', m: Math.round(m * 100) / 100, d: today, p: true, pd: today, ...(pj ? { f: [pj] } : {}) }] }, 'Dépense notée · ' + eur(m));
      go({ k: 'pdep' }, 'plan');
    }
    if (f.matches('[data-prform]')) {
      e.preventDefault();
      const x = f.x.value.trim(), p = aRanger().find((y) => y.id === f.dataset.p), msg = f.querySelector('.gmsg');
      if (roT()) return;
      if (!x) { msg.textContent = 'Dites en quelques mots ce qui est à reprendre.'; msg.hidden = false; f.x.focus(); return; }
      const t = { id: uid('t'), t: x, lot: 'autre', rooms: C.rooms[f.dataset.r] ? [f.dataset.r] : [], d: ymd(Date.now()), w: 1, b: 0, s: 0, st: 'todo', a: '', rep: true,
        notes: 'À reprendre, noté sur le chantier le ' + fd(Date.now(), { day: 'numeric', month: 'long', year: 'numeric' }) + '.', ...(p ? { pics: [p] } : {}) };
      saveReprise(null);
      ranger({ k: 'chantier' }, 'À reprendre : « ' + x + ' »', () => { put('tasks', t); if (p) sansRanger(p.id); });
      return;
    }
    if (f.matches('[data-pmform]')) {
      e.preventDefault();
      const r = C.rooms[f.dataset.id], v = fromU(f.v.value);
      if (!r || !isFinite(v) || v <= 0) { f.v.focus(); return; }
      // Vraisemblance (audit passe 3, P1) : plus de 30 % d'écart avec le plan, on demande confirmation,
      // en proposant l'unité probable (3,40 tapé dans un champ en cm → 3,40 m).
      const plan = +f.dataset.plan, off = (x) => Math.abs(x - plan) / plan;
      if (off(v) > .3 && !f.dataset.ok) {
        const raw = parseFloat(String(f.v.value).replace(/\s/g, '').replace(',', '.'));
        const alt = [raw, raw / 100, raw / 1000].filter((x) => Math.abs(x - v) > 1e-6 && off(x) <= .3).sort((a, b) => off(a) - off(b))[0];
        const o = f.querySelector('.pdiff');
        o.innerHTML = `<span class="pwarn"><b>${esc(f.v.value)} ${unit()}, vraiment ?</b> Soit ${mFmt(v)}, très loin des ${mFmt(plan)} du plan.${alt ? ` Vous vouliez sans doute ${mFmt(alt)}.` : ''}</span>
          <span class="row2">${alt ? `<button type="button" class="b p" data-pmfix="${toU(alt)}">Corriger en ${mFmt(alt)}</button>` : ''}<button type="button" class="b" data-pmok>Garder ${mFmt(v)}</button></span>`;
        return;
      }
      const btn = f.querySelector('[type=submit]'); btn.disabled = true;
      let ph = null;
      try { ph = f.f.files?.[0] ? await upload(f.f.files[0]) : null; } catch (_) {}
      const cur = C.rooms[r.id], who = mode?.kind === 'house' ? mode.email : '';
      formulaireFini();
      commit('Mesure notée : elle sera proposée sur grand écran', () => put('rooms', { ...cur, meas: [...(cur.meas || []), { id: uid('m'), k: f.dataset.k, plan: +f.dataset.plan, v: Math.round(v * 1000) / 1000, at: new Date().toISOString(), by: who, st: 'new', ...(ph ? { f: ph } : {}) }] }));
      go({ k: 'proom', id: r.id }, 'plan');
    }
  });
}

// ------------------------------------------------------------------ revue des mesures (tablette, ordinateur)
const pending = () => Object.values(C.rooms).flatMap((r) => (r.meas || []).filter((m) => m.st === 'new').map((m) => ({ r, m })));
/** Bandeau « N mesures relevées sur le chantier » : écart, effet sur le plan (pointillés), Appliquer au plan / Ignorer. */
export function measReview() {
  if (S.phone) return '';
  const P = pending();
  if (!P.length) { S.mprev = null; return photosPrises(); }
  if (!S.mprev || !P.some(({ r, m }) => r.id === S.mprev.rid && m.id === S.mprev.mid)) { S.mprev = { rid: P[0].r.id, mid: P[0].m.id }; requestAnimationFrame(() => import('./plan').then((x) => x.drawPlan())); }
  return `<section class="mrev" aria-label="Mesures relevées sur le chantier"><h3>📏 ${P.length} mesure${P.length > 1 ? 's' : ''} relevée${P.length > 1 ? 's' : ''} sur le chantier</h3>
   ${P.map(({ r, m }) => { const d = m.v - r[m.k], on = S.mprev.rid === r.id && S.mprev.mid === m.id, e = measEffect(r, m);
    return `<div class="mrw${on ? ' on' : ''}"><p><b>${esc(r.n)} · ${m.k === 'w' ? 'largeur' : 'profondeur'}</b> : ${mFmt(r[m.k])} → <b>${mFmt(m.v)}</b> <span class="mrd">(écart ${d >= 0 ? '+' : '−'}${Math.round(Math.abs(d) * 100)} cm)</span><small>${m.by ? 'par ' + esc(m.by) + ' · ' : ''}${fd(new Date(m.at), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${m.f ? ' · <button class="lnk" data-mphoto="' + esc(m.f.id) + '">photo du mètre</button>' : ''}</small></p>
    ${on && e ? `<div class="mfx"><b>Effet sur le plan</b>${e.bad ? `<p>Impossible d'appliquer automatiquement : ${esc(e.bad)}. Corrigez le plan à la main.</p>` : `<ul>${e.txt.map((t) => `<li>${t}</li>`).join('')}</ul><p class="note">Pointillés orange sur le plan : position des murs si la mesure est appliquée.</p>`}</div>` : `<button class="lnk" data-mprev="${esc(r.id)}|${esc(m.id)}">Voir l'effet sur le plan</button>`}
    ${S.ro ? '' : `<div class="row2"><button class="b s p" data-mapply="${esc(r.id)}|${esc(m.id)}"${e && e.bad ? ' disabled' : ''}>Appliquer au plan</button><button class="b s" data-mign="${esc(r.id)}|${esc(m.id)}">Ignorer</button></div>`}</div>`; }).join('')}
   <p class="note">« Appliquer » s'annule comme toute modification. « Ignorer » garde la mesure dans l'historique de la pièce.</p></section>${photosPrises()}`;
}
/** Photos prises au téléphone hors d'une tâche : à ranger, puis pièce par pièce. */
function photosPrises() {
  const G = [['À ranger', aRanger()], ...pieces().map((r) => [r.n, r.pics || []])].filter(([, L]) => L.length), n = G.reduce((a, [, L]) => a + L.length, 0);
  if (!n) return '';
  return `<details class="pprises"><summary>📷 ${n} photo${n > 1 ? 's' : ''} du chantier</summary>${G.map(([nom, L]) => `<p class="plbl">${esc(nom)}</p><div class="ppics">${L.map((p) => `<button class="ppic" data-mphoto="${esc(p.id)}" aria-label="Ouvrir la photo, ${esc(nom)}, ${fd(pd(p.d))}"><img alt="" data-blob="${esc(p.id)}"></button>`).join('')}</div>`).join('')}<p class="note">Prises au téléphone. Celles « à ranger » se rangent au téléphone, onglet Chantier.</p></details>`;
}
/** Bandeau sur le plan (tablette, ordinateur) quand des mesures attendent. */
export function syncMeasBar() {
  const st = document.getElementById('stage'); if (!st) return;
  let el = document.getElementById('mrbar');
  const P = S.phone || S.mode !== 'plan' ? [] : pending();
  const onHome = S.v.k === 'home' || S.v.k === 'level';
  if (!P.length || onHome) { el?.remove(); return; }
  if (!el) { el = document.createElement('button'); el.id = 'mrbar'; el.className = 'mrbar'; el.dataset.mrgo = '1'; st.append(el); }
  const { m } = P[0];
  el.innerHTML = `📏 <b>${P.length} mesure${P.length > 1 ? 's' : ''} relevée${P.length > 1 ? 's' : ''} sur le chantier</b><span>${m.by ? ' · par ' + esc(m.by) : ''} · ${fd(new Date(m.at), { day: 'numeric', month: 'short' })}</span><u>Voir</u>`;
}
document.addEventListener('click', (e) => {
  const g = e.target.closest?.('[data-mrgo],[data-mprev]');
  if (!g) return;
  const P = pending(), [rid, mid] = g.dataset.mprev ? g.dataset.mprev.split('|') : [P[0]?.r.id, P[0]?.m.id];
  if (!rid) return;
  S.mprev = { rid, mid }; S.lvl = C.rooms[rid].lvl; S.v = { k: 'home' };
  import('./panels').then((x) => x.renderAll());
});
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-mapply],[data-mign],[data-mphoto]');
  if (!b) return;
  if (b.dataset.mphoto) { assetLoad('/_blob/' + b.dataset.mphoto).then((u) => window.open(u, '_blank')).catch(() => toast('La photo ne s\'ouvre pas. Vérifiez votre connexion, puis réessayez.', false)); return; }
  const [rid, mid] = (b.dataset.mapply || b.dataset.mign).split('|'), r = C.rooms[rid], m = r && (r.meas || []).find((x) => x.id === mid);
  if (!m || S.ro) return;
  const meas = r.meas.map((x) => (x.id === mid ? { ...x, st: b.dataset.mapply ? 'ok' : 'ign', done: Date.now() } : x));
  S.mprev = null;
  if (b.dataset.mapply) {
    const fx = measEffect(r, m); if (!fx || fx.bad) return;
    commit(`${r.n} : ${m.k === 'w' ? 'largeur' : 'profondeur'} ${mFmt(m.v)}`, () => { fx.rooms.forEach((q, i) => put('rooms', i ? q : { ...q, meas })); fx.ops.forEach((o) => put('openings', o)); });
  } else commit('Mesure ignorée', () => put('rooms', { ...r, meas }));
});
document.addEventListener('click', (e) => { if (e.target.closest?.('[data-pbig]')) { S.v = { k: 'pbig' }; import('./panels').then((x) => x.sheet()); } });
