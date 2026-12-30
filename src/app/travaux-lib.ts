// @ts-nocheck
/* Écrans Travaux et Budget de l'ordinateur (refonte, étape 4), chargés à part par travaux.ts : assemble la page et sa fiche, et
   répond aux boutons qui leur sont propres. Les autres (data-f, data-task, data-tpaytog…) restent dans nav.ts et pay.ts. */
import '../styles/etape-4.css';
import { $, C, S, meta, uid, ymd } from './state';
import { TODAY } from './ref';
import { V } from './vars';
import { commit, put, toast } from './save';
import { sheet } from './panels';
import { reprendre } from './retour-bureau';
import { retenirVue } from './onglets';
import { roT } from './droits';
import { accepterDevis, ajouterArtisan, ajouterDevis, artisan, idArtisan, montant } from './artisans';
import { attach, sync } from './pay';
import { fermerDepense } from './depense';
import { devinerLot } from './devine';
import { fin } from './liens';
import { vMontants } from './montants-artisan';
import { pageDe } from './travaux';
import { E } from './travaux-outils';
import { groupe, vArtisans, vCalendrier, vTaches } from './travaux-pages';
import { fiche } from './travaux-fiches';
import { vBudget } from './budget-vue';
import { tiroir } from './brouillon-tache';

const PAGE = { chantier: vTaches, artisans: vArtisans, planning: vCalendrier, budget: () => (S.art ? vMontants(true) : vBudget()) };
const cleDe = (v) => `${v.k}|${v.id || ''}`;

// ------------------------------------------------------------------ tâche commencée puis laissée
const T = tiroir('bureau'), CHAMPS = ['t', 'd', 'w', 'b', 'a', 'lot'], SANS = JSON.stringify(['', '', '', '']);
const contenu = (B) => JSON.stringify(CHAMPS.map((k) => B[k] || ''));
/** Fiche « Nouvelle tâche » vide. o : pièce, intitulé, métier et artisan donnés par le bouton ; ils forment sa clé. */
const neuve = (o = {}) => { const B = { k: 'tache', t: '', d: ymd(TODAY), w: '2', b: '', a: '', ...o, cle: JSON.stringify([o.room || '', o.t || '', o.lot || '', o.a || '']) }; B.init = contenu(B); return B; };
const reprise = (b) => b && { ...b, repris: true, err: '', dit: '' };
/** Après chaque changement : gardée dès qu'elle diffère de la fiche vide. Seuls la croix, Échap, « Effacer » et l'ajout l'oublient. */
const suivre = () => { const B = E.B; if (B?.k !== 'tache') return; if (contenu(B) === B.init) T.oter(B.cle); else T.garder({ ...B, page: pageDe() }); };

// ------------------------------------------------------------------ dessiner
export function quitter() { E.page = E.carte = E.menu = ''; E.B = null; E.finies = E.tousP = false; E.figeT.clear(); E.figeP.clear(); fermerDepense(); }
export function dessiner(v) {
  // ce que montrait la fiche n'existe plus : la page reste
  if (v.k === 'task' && !C.tasks[v.id] || v.k === 'artisan' && (S.art || !artisan(v.id))) v = S.v = { k: S.art ? 'chantier' : pageDe(v) };
  if (v.k === 'artisans' && S.art) v = S.v = { k: 'chantier' };
  const page = pageDe(v), c = cleDe(v), arrive = page !== E.page;
  if (arrive) { quitter(); E.page = page; }
  if (c !== E.carte) { if (E.carte) { E.B = null; E.menu = ''; } E.rub.clear(); E.carte = c; }
  if (arrive && v.k === page && !E.B && !roT()) E.B = reprise(T.dernier(page)) || null; // de retour sur l'écran où l'on écrivait
  const f = fiche(v), F = document.querySelector('.t4f'), y = F && F.dataset.c === c + (E.B?.k || '') ? F.scrollTop : 0;
  if (y) queueMicrotask(() => { const n = document.querySelector('.t4f'); if (n) n.scrollTop = y; });
  return `<div class="wpage t4${f ? ' avec' : ''}">${PAGE[page]()}</div>${f.replace('<aside ', `<aside data-c="${c + (E.B?.k || '')}" `)}`;
}
/** Fiche ouverte au clavier (ou par un lecteur d'écran) : le focus y va, il fallait sinon traverser toute la liste. Le temps du focus
    seulement, comme le lien d'évitement : un clic dans le vide de la fiche ne doit pas le prendre. À la souris, rien ne bouge. */
document.addEventListener('click', (e) => {
  if (S.phone || e.detail || !e.isTrusted || !e.target.closest?.('#sc :is([data-task],[data-artisan])')) return;
  setTimeout(() => {
    const f = ['task', 'artisan'].includes(S.v.k) && document.querySelector('.t4f'); if (!f) return;
    f.tabIndex = -1; f.focus({ preventScroll: true }); f.addEventListener('blur', () => f.removeAttribute('tabindex'), { once: true });
  }, 0);
}, true);
const auClavier = (sel) => setTimeout(() => { const i = document.querySelector(sel); i?.focus({ preventScroll: true }); i?.select?.(); }, 0);

// ------------------------------------------------------------------ ouvrir et fermer
/** Fiche de saisie. Depuis le plan, on passe d'abord à la liste des tâches. */
export function saisir(k, o = {}) {
  if (k === 'tache' ? roT() : S.ro && !['aides', 'imprevus'].includes(k)) { toast('Lecture seule', false); return; }
  if (!E.page || !PAGE[pageDe()]) { S.v = { k: 'chantier' }; S.sec = 'chantier'; retenirVue('chantier'); sheet(); }
  fermerDepense();
  const jourMeme = ymd(Date.now());
  E.menu = ''; E.rub.clear();
  if (k === 'tache') { const B = neuve(o); E.B = reprise(T.lire(B.cle) || B.cle === SANS && T.dernier()) || B; }
  else E.B = { k, ...(k === 'devis' ? { a: '', m: '', tid: S.v.k === 'task' ? S.v.id : '', d: jourMeme, v: '' } : {}), ...o };
  sheet(); auClavier('.t4f :is(input:not([type=file]),button:not(.t4x))');
}
/** Ferme ce qui est ouvert par-dessus la page, un seul à la fois. */
export function fermer() {
  const v = S.v, sel = v.k === 'task' ? `.t4 [data-task="${CSS.escape(v.id)}"]` : v.k === 'artisan' ? `.t4 [data-artisan="${CSS.escape(v.id)}"]` : '';
  if (E.menu) { E.menu = ''; sheet(); auClavier('[data-t4menu]'); return true; }
  if (E.B) { const k = E.B.k; if (k === 'tache') T.oter(E.B.cle); E.B = null; V.typing = null; sheet(); auClavier(document.querySelector('.t4f') ? '.t4f .t4x' : k === 'tache' ? '[data-new]' : k === 'aides' || k === 'imprevus' ? '[data-t4menu]' : `[data-t4new=${k}]`); return true; }
  if (fermerDepense()) { sheet(); auClavier('[data-depnew]'); return true; }
  if (!sel) return false;
  const page = pageDe(v); S.v = { k: page }; S.sec = page; retenirVue(page); reprendre(S.v); sheet(); auClavier(sel); return true;
}

// ------------------------------------------------------------------ valider une saisie
function refuser(champ, dit, rub = '') {
  Object.assign(E.B, { err: champ, dit }); if (rub) E.rub.add(rub);
  V.typing = null; sheet(); auClavier(rub ? `[data-rub="${rub}"] summary` : `#t4-${champ}`);
}
/** `suite` : la fiche reste ouverte, vide, pour la tâche d'après, qui commence à la fin de celle-ci. */
function valider(suite = false) {
  const B = E.B; if (!B) return; B.err = B.dit = '';
  if (B.k === 'tache') {
    const w = +B.w, b = B.b === '' || B.b == null ? 0 : montant(B.b), an = +(B.d || '').slice(0, 4);
    if (!B.t.trim()) return refuser('t', 'Écrivez d\'abord ce qu\'il faut faire.');
    if (!an || an < 1900 || an > 2100) return refuser('d', 'Écrivez une date de début complète.');
    if (!Number.isInteger(w) || w < 1 || w > 104) return refuser('w', 'Écrivez une durée entre 1 et 104 semaines.');
    if (!(b >= 0)) return refuser('b', 'Écrivez le budget en euros, ou laissez la case vide.');
    const t = { id: uid('t'), t: B.t.trim(), lot: B.lot || devinerLot(B.t), rooms: C.rooms[B.room] ? [B.room] : [], d: B.d, w, b: S.ro ? 0 : b, s: 0, st: 'todo', a: B.a.trim() };
    T.oter(B.cle); E.B = null;
    if (suite) { const f = fin(t), auj = ymd(TODAY); E.rub.delete('blot'); E.B = { ...neuve({ room: B.room, a: B.a.trim() }), d: f > auj ? f : auj, suite: 1 }; E.B.init = contenu(E.B); }
    commit(suite ? `« ${t.t} » ajoutée` : 'Tâche ajoutée', () => put('tasks', t)); sheet(); auClavier(suite ? '#t4-t' : `.t4 [data-task="${t.id}"]`); return;
  }
  if (B.k === 'devis') {
    if (!B.a.trim()) return refuser('a', 'Écrivez d\'abord le nom de l\'artisan.');
    if (!(montant(B.m) > 0)) return refuser('m', 'Écrivez d\'abord le montant.');
    if (!C.tasks[B.tid]) return refuser('tid', 'Choisissez la tâche de ce devis.', 'dvt');
    const page = pageDe(); E.B = null; S.v = { k: 'task', id: B.tid, from: { k: page } }; E.carte = '';
    const id = ajouterDevis(B.tid, { a: B.a, m: montant(B.m), d: B.d || ymd(Date.now()), v: B.v || '' });
    sheet(); auClavier(`[data-t4acc="${id}"]`); if (B.f && id) attach(B.tid, 'dv', id, B.f); return;
  }
  if (!B.n?.trim()) return refuser('n', 'Écrivez d\'abord son nom.');
  E.B = null; S.v = { k: 'artisan', id: idArtisan(B.n) }; S.sec = 'artisans'; E.carte = '';
  ajouterArtisan({ n: B.n, lot: B.lot || 'autre', tel: B.tel || '' }); sheet(); auClavier('.t4f [data-t4new=tache]');
}

// ------------------------------------------------------------------ boutons et champs
const maj = (t, msg) => commit(msg, () => put('tasks', sync(t)));
/** Garde sa place à ce qu'on vient de cocher, jusqu'au changement d'écran. */
document.addEventListener('click', (e) => {
  if (!E.page) return;
  const b = e.target.closest?.('[data-tpaytog],[data-st],[data-depnew],[data-aiadd],[data-tpaynew]'); if (!b) return;
  // un paiement ajouté s'ouvre tout de suite : son nom, sa date et son montant restent à vérifier
  if (b.dataset.tpaynew !== undefined) { const id = S.v.id, avant = new Set((C.tasks[id]?.pay || []).map((x) => x.id)); setTimeout(() => { const n = (C.tasks[id]?.pay || []).filter((x) => !avant.has(x.id)).pop(); if (n && S.v.id === id) { E.rub.add('p' + n.id); sheet(); } }, 0); return; }
  if (b.dataset.depnew !== undefined) { E.B = null; E.menu = ''; return; }
  if (b.dataset.aiadd !== undefined) { if (E.B?.ain?.trim()) E.B.ain = E.B.aim = E.B.ais = ''; return; }
  if (b.dataset.tpaytog) E.figeP.add(b.dataset.tpaytog.split('|')[1]); else if (S.v.k === 'task') figer(S.v.id);
}, true);
const figer = (id) => { const t = C.tasks[id]; if (t && !E.figeT.has(id)) E.figeT.set(id, groupe(t)); };
document.addEventListener('click', (e) => {
  if (!E.page || S.phone) return;
  if (E.menu && !e.target.closest?.('.t4mw')) { E.menu = ''; sheet(); }
  const b = e.target.closest?.('[data-t4x],[data-t4vide],[data-t4new],[data-t4menu],[data-t4finies],[data-t4tous],[data-t4plus],[data-artisan],[data-t4acc],[data-t4lot],[data-t4blot],[data-t4tid],[data-t4nom],[data-t4part],[data-t4ote],[data-t4aide]'); if (!b || b.disabled) return;
  const d = b.dataset, t = S.v.k === 'task' ? C.tasks[S.v.id] : null;
  if (d.t4x !== undefined) fermer();
  else if (d.t4vide !== undefined) { const [room, t, lot, a] = JSON.parse(E.B.cle); T.oter(E.B.cle); E.B = neuve({ room, t, lot, a }); V.typing = null; sheet(); auClavier('#t4-t'); }
  else if (d.t4new) saisir(d.t4new, d.t4a ? { a: d.t4a } : {});
  else if (d.t4menu) { E.menu = E.menu ? '' : d.t4menu; sheet(); if (E.menu) auClavier('.t4mn button'); }
  else if (d.t4finies !== undefined) { E.finies = !E.finies; sheet(); }
  else if (d.t4tous !== undefined) { const n = document.querySelectorAll('.t4y').length; E.tousP = true; sheet(); document.querySelectorAll('.t4y .t4o')[n]?.focus({ preventScroll: true }); }
  else if (d.t4plus !== undefined) { E.plus = !E.plus; sheet(); }
  else if (d.artisan) { const la = pageDe(); E.B = null; S.v = { k: 'artisan', id: d.artisan }; S.sec = 'artisans'; retenirVue('artisans'); sheet(); if (la !== 'artisans') $('#sheet').scrollTop = 0; }
  else if (d.t4part !== undefined) import('../account/gate').then((g) => g.accountMenu());
  else if (S.ro && !(d.t4lot || d.t4blot) || roT()) return;
  else if (d.t4acc) { E.rub.clear(); const autre = (t?.dv || []).some((v) => v.ok); if (t) accepterDevis(t.id, d.t4acc); if (autre) toast('Devis changé. Vérifiez les paiements prévus.', false); sheet(); }
  else if (d.t4lot) { E.rub.delete('lot'); if (t) commit('Métier changé', () => put('tasks', { ...t, lot: d.t4lot })); sheet(); }
  else if (E.B && (d.t4blot || d.t4tid || d.t4nom)) {
    if (d.t4blot) { E.B.lot = d.t4blot; E.rub.delete('blot'); } else if (d.t4tid) { E.B.tid = d.t4tid; E.rub.delete('dvt'); } else { E.B.a = d.t4nom; E.rub.delete('dva'); }
    E.B.err = E.B.dit = ''; suivre(); sheet();
  } else if (d.t4ote !== undefined) {
    const a = artisan(S.v.id), M = meta(); if (!a?.fiche) return; S.v = { k: 'artisans' };
    commit('Artisan retiré', () => put('meta', { ...M, id: 'house', arts: (M.arts || []).filter((q) => q.id !== a.fiche.id) })); sheet();
  } else if (d.t4aide) { const M = meta(); commit('Aide retirée', () => put('meta', { ...M, id: 'house', aides: (M.aides || []).filter((_, i) => i !== +d.t4aide) })); }
});
document.addEventListener('submit', (e) => { if (e.target.matches?.('[data-t4form]')) { e.preventDefault(); V.typing = null; valider(e.submitter?.dataset.t4suite !== undefined); } });
// une tâche après l'autre : Entrée continue la série
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && E.B?.suite && !e.isComposing && e.target.matches?.('[data-t4form] input')) { e.preventDefault(); e.target.dispatchEvent(new Event('change', { bubbles: true })); V.typing = null; valider(true); } });
document.addEventListener('input', (e) => {
  const k = e.target.dataset?.t4b; if (!k || !E.B) return; E.B[k] = e.target.value; suivre();
  // le métier suit l'intitulé tant qu'il n'est pas choisi
  if (k === 't' && !E.B.lot) { const l = devinerLot(E.B.t); if (l !== E.B.devine) { E.B.devine = l; const s = document.querySelector('[data-rub=blot] summary small'), n = document.querySelector(`[data-t4blot="${l}"] span`); if (s && n) s.textContent = n.textContent; document.querySelectorAll('[data-t4blot]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.t4blot === l))); } }
});
document.addEventListener('change', (e) => {
  const el = e.target, d = el.dataset || {}; if (!E.page) return;
  if (d.t4b && E.B) { E.B[d.t4b] = el.value; suivre(); }
  else if (el.id === 't4-f' && E.B) { E.B.f = el.files?.[0] || null; E.rub.delete('dvf'); sheet(); }
  else if (d.t4st) { figer(d.t4st); import('./nav').then((n) => { n.setSt(d.t4st, el.value); sheet(); }); }
  else if (d.t4dv && !S.ro) { const t = C.tasks[S.v.id], [id, k] = d.t4dv.split('|'); if (t) maj({ ...t, dv: (t.dv || []).map((v) => (v.id === id ? { ...v, [k]: el.value } : v)) }, ''); }
  else if (el.id === 't4-tel' && !S.ro) { const a = artisan(S.v.id); if (a) ajouterArtisan({ n: a.n, lot: a.fiche?.lot || a.lots[0] || 'autre', tel: el.value }); }
});
document.addEventListener('toggle', (e) => {
  const k = e.target.dataset?.rub; if (!k || !e.target.isConnected) return;
  if (e.target.open) E.rub.add(k); else E.rub.delete(k);
}, true);
document.addEventListener('keydown', (e) => {
  if (!E.page) return;
  if (E.menu && e.target.closest?.('.t4mn')) {
    const L = [...document.querySelectorAll('.t4mn button')], i = L.indexOf(e.target), j = e.key === 'ArrowDown' ? (i + 1) % L.length : e.key === 'ArrowUp' ? (i - 1 + L.length) % L.length : -1;
    if (j >= 0) { e.preventDefault(); L[j].focus(); }
  }
  // dans un champ de la fiche, Échap la ferme aussi ; ce qui est écrit dans une fiche existante s'enregistre en quittant le champ
  if (e.key === 'Escape' && !e.defaultPrevented && e.target.closest?.('.t4f') && e.target.matches('input,textarea,select')) { e.preventDefault(); e.stopPropagation(); e.target.blur(); setTimeout(fermer, 0); }
});
