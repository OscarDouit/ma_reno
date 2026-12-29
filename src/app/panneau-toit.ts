// @ts-nocheck
/* Panneau « Toiture », chargé à l'ouverture du plan de toiture (roofui.ts). Une seule liste : les parties de la maison, chaque toit,
   chaque fenêtre de toit, les combles ; une ligne s'ouvre sur place, avec ses réglages par section de couleur (maquette validée par
   Oscar le 2026-12-28). Chaque curseur a son champ : on y tape la valeur exacte, les deux se suivent en direct. Une valeur
   impossible est refusée avec la raison, jamais corrigée en silence (demande d'Oscar, 2026-12-25). */
import '../styles/toit.css';
import { S, esc, levels, meta, toU, unit } from './state';
import { PH_COL, phase } from './phase';
import { RMATS, RSHUT, RTEI, RWIN, ROOFLIVE, atticH, matCol, matTxt, roofCfg, roofDrawn, roofGeom, roofTeis, roofWins, rwColIn, secMatP, winDims, winLabel, winMove, winPos } from './roof';
import { basPan } from './toit-contour';
import { OCOL, OGLZ, OMAT } from './openings';
import { tip } from './gloss';
import { back, crumb } from './panels';
import { askLen, lenCheck, refuse } from './saisie';
import { baseZ0, both, choisir, dirOf, editable, etat, hidden, plan, saveR, saveSecs, secById, secLine, sheet } from './roofui';
import * as TP from './toit-parties';
import * as TV from './toit-vue';
import * as V3 from './toit-3d';
import { echantillon } from './toit-3d';

const { base, coul, fz, large, liste, nomToit, num, place, ridDe, suitVrai, trav, virg } = TP;
export const auMilieu = TP.auMilieu, quitter = V3.quitter;
export { coul };
/** « Au milieu » ou « 1,20 m vers le haut du plan ». */
const ridTxt = (f, W, d) => { const e = (f - .5) * W; return Math.abs(e) < .03 ? 'au milieu' : `${virg(Math.abs(e).toFixed(2))} m vers ${d === 'x' ? (e < 0 ? 'le haut du plan' : 'le bas du plan') : (e < 0 ? 'la gauche' : 'la droite')}` };
const SPH = { garde: 'Existant', neuf: 'À créer', demol: 'À supprimer' }, WPH = { garde: 'Existante', neuf: 'À créer', demol: 'À supprimer' };
const FORMES = { '2p': '2 pans', '4p': '4 pans', '1p': '1 pan', plat: 'Toit plat' };

// ------------------------------------------------------------------ valeurs réglables d'un toit
const geom = s => { const p = roofGeom()?.parts.find(p => p.r === s.id); return p && p.G.suit ? p.G : null };
/** Bas du toit d'une maison suivie : un par côté et par profondeur, du plus haut au plus bas. */
function basDe(G) {
  const k = G.along ? 1 : 0, L = [];
  for (const pn of G.pans) for (const [p, q] of basPan(pn)) {
    const c = pn.D[k] > 0 ? 0 : 1, d = Math.abs(p[k] - G.bm), l = Math.abs(q[1 - k] - p[1 - k]), o = L.find(o => o.c === c && Math.abs(o.d - d) < .03);
    if (!o) L.push({ c, d, z: p[2], l, s: [p, q], pn }); else if (l > o.l) Object.assign(o, { l, s: [p, q], pn });
  }
  return L.sort((a, b) => a.c - b.c || b.z - a.z);
}
const COTES = [['à gauche', 'à droite'], ['en haut du plan', 'en bas du plan']];
/** Distance en plan entre le bas et le haut de la pente. */
const course = s => { const g = roofGeom()?.parts.find(p => p.r === s.id)?.G; if (!g || g.type === 'plat') return null; return g.type === '1p' ? g.B[1] - g.B[0] : (g.ridge - g.zb - g.th) / g.t };
const hautDe = (s, L = course(s)) => base(s).z + .22 + L * Math.tan(s.pente * Math.PI / 180);
/** Les valeurs d'un toit : nom, valeur, limites, et ce qu'elle change. */
function valeur(k, s) {
  if (k === 'pente') return { n: 'Pente', v: +s.pente, lo: 3, hi: 75, deg: 1, set: v => ({ pente: v }) };
  if (k === 'deb') return { n: 'Débord', v: +s.deb || 0, lo: 0, hi: 2, set: v => ({ deb: v }) };
  if (k === 'rid') { const W = large(s); return { n: 'Faîtage', v: W * ridDe(s), lo: W * .15, hi: W * .85, set: v => ({ rid: Math.round(place(v / W) * 1e6) / 1e6 }) } }
  const { za, z } = base(s), lo = Math.max(.5, za - 3), hi = za + 4;
  if (k === 'zb') return { n: 'Bas du toit', v: z, lo, hi, set: v => ({ zb: v }) };
  if (k === 'haut') { const L = course(s); if (!L) return null; const h = p => z + .22 + L * Math.tan(p * Math.PI / 180); return { n: 'Haut du toit', v: h(s.pente), lo: h(3), hi: h(75), set: v => ({ pente: Math.max(3, Math.min(75, Math.round(Math.atan((v - z - .22) / L) * 18000 / Math.PI) / 100)) }) } }
  const G = geom(s), b = G && basDe(G)[+k.slice(3)]; if (!b) return null;
  return { n: 'Bas du toit', v: b.z, lo: b.z + lo - z, hi: b.z + hi - z, set: v => ({ zb: Math.round((z + v - b.z) * 1000) / 1000 }) };
}
const ecrit = V => virg(V.deg ? Math.round(V.v * 100) / 100 : toU(V.v));
/** Valeur tapée : { v } ou { txt, fix }. */
function lire(V, raw) {
  if (!V.deg) return lenCheck(raw, V.n, V.lo, V.hi);
  const v = Math.round(parseFloat(String(raw).trim().replace(',', '.')) * 100) / 100;
  return v >= V.lo && v <= V.hi ? { v } : { txt: `${V.n} : ${String(raw).trim() ? '' : 'indiquez une valeur '}entre ${V.lo}° et ${V.hi}°.` };
}
const champ = (k, V, aria = V.n) => `<span class="uin"><input class="f" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" data-rsv="${k}" aria-label="${aria}, valeur exacte" value="${ecrit(V)}"${S.ro ? ' disabled' : ''}><i>${V.deg ? '°' : unit()}</i></span>`;
/** Curseur d'une valeur : [min, max, pas, position]. */
function course3(k, s) {
  if (k === 'rid') return [.15, .85, .01, ridDe(s)];
  if (k === 'pente') return [3, 75, 1, s.pente];
  if (k === 'deb') return [0, Math.max(1, +s.deb || 0), .05, +s.deb || 0];
  const { za, z } = base(s);
  if (k === 'zb') { const z5 = Math.round(za * 20) / 20; return [+Math.max(.5, z5 - 3).toFixed(2), +(z5 + 4).toFixed(2), .05, z] }
  const L = course(s), h = p => z + .22 + L * Math.tan(p * Math.PI / 180); return [+h(3).toFixed(2), +h(Math.max(60, s.pente)).toFixed(2), .01, hautDe(s, L)];
}

// ------------------------------------------------------------------ dessins des lignes
const trait = p => `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC = Object.fromEntries(Object.entries({
  parts: '<path d="M2 9 8 3l6 6M4 8v9h8V8M12 11h6v6h-6"/>', comb: '<path d="M2 15 10 5l8 10zM7 15v-4h6v4"/>', fen: '<path d="M5 4h10v12H5zM5 10h10"/>', forme: '<path d="M2 11 10 4l8 7M4.5 9.5V16h11V9.5"/>',
  sens: '<path d="M3 10h14M6 7l-3 3 3 3M14 7l3 3-3 3"/>', sensy: '<path d="M10 3v14M7 6l3-3 3 3M7 14l3 3 3-3"/>', eau: '<path d="M10 3v13M6 12l4 4 4-4"/>', mes: '<path d="M2 7h16v6H2zM6 7v3M10 7v3M14 7v3"/>',
  couv: '<path d="M3 4h14v4a2.3 2.3 0 0 1-4.67 0 2.3 2.3 0 0 1-4.66 0A2.3 2.3 0 0 1 3 8zM5 13a2.3 2.3 0 0 0 5 0 2.3 2.3 0 0 0 5 0"/>', tei: '<path d="M10 3c3 4 5 6 5 8.500a5 5 0 0 1-10 0C5 9 7 7 10 3z"/>', rel: '<path d="M3 16V8l5-4 5 4v8zM13 11h4v5h-4"/>',
  etat: '<circle cx="10" cy="10" r="7"/><path d="M10 6v4l3 2"/>', nom: '<path d="m4 16 1-4 8-8 3 3-8 8z"/>', sup: '<path d="M4 6h12M8 6V4h4v2M6 6l1 11h6l1-11"/>', pan: '<path d="M3 15 7 5h10l-4 10z"/>', taille: '<path d="M4 9V4h5M16 11v5h-5M4 4l12 12"/>', non: '<circle cx="10" cy="10" r="7"/><path d="m5 15 10-10"/>', plus: '<path d="M10 4v12M4 10h12"/>',
  n: '<path d="M10 16V4M6 8l4-4 4 4"/>', s: '<path d="M10 4v12M6 12l4 4 4-4"/>', w: '<path d="M16 10H4M8 6l-4 4 4 4"/>', e: '<path d="M4 10h12M12 6l4 4-4 4"/>', auto: '<path d="M4 10a6 6 0 0 1 10.500-4L16 8M16 4v4h-4M16 10a6 6 0 0 1-10.500 4L4 12M4 16v-4h4"/>',
  zb: '<path d="M3 17h14M10 14V5M7 8l3-3 3 3"/>', pente: '<path d="M3 16h14L3 16 15 6M9 16a6 6 0 0 0-1.500-4"/>', haut: '<path d="M3 4h14M10 17V7M7 10l3-3 3 3"/>', deb: '<path d="M12 17V9M3 11l12-6M4 15h6M6 13l-2 2 2 2"/>', rid: '<path d="M3 15 8 6l9 9M8 6v9M12 5h5M15 3l2 2-2 2"/>',
  left: '<path d="M3 4v12M6 10h11M9 7l-3 3 3 3"/>', right: '<path d="M17 4v12M14 10H3M11 7l3 3-3 3"/>', rect: '<path d="M3 5h14v10H3z"/>', suit: '<path d="M3 4h7v4h7v8H3z"/>', vitre: '<path d="M5 3h10v14H5zM8 9l3-3M8 13l5-5"/>', volet: '<path d="M4 4h12v12H4zM4 8h12M4 12h12"/>', cadre: '<path d="M4 3h12v14H4zM7 6h6v8H7z"/>',
}).map(([k, p]) => [k, trait(p)]));
const F2 = { '2p': '<path d="M2 14 9 4H29L22 14Z" fill="C"/><path d="M29 4 34 14H22" fill="C" opacity=".45"/><path d="M4 14V21H22V14M22 21H32V14" fill="none" stroke="currentColor" stroke-width="1.3"/>', '4p': '<path d="M2 14 11 5H23L28 14Z" fill="C"/><path d="M23 5 34 14H28" fill="C" opacity=".45"/><path d="M4 14V21H28V14M28 21H32V14" fill="none" stroke="currentColor" stroke-width="1.3"/>', '1p': '<path d="M2 14 9 4H34L28 14Z" fill="C"/><path d="M4 14V21H28V14M28 21H32V8" fill="none" stroke="currentColor" stroke-width="1.3"/>', plat: '<path d="M2 11 9 7H34L28 11Z" fill="C"/><path d="M4 11V21H28V11M28 21H32V9" fill="none" stroke="currentColor" stroke-width="1.3"/>' };
const forme = (f, c = 'currentColor') => `<svg viewBox="0 0 36 24" aria-hidden="true">${F2[f].replaceAll('"C"', `"${c}"`)}</svg>`;
const ps = (h, ton) => `<i class="tp"${ton ? ` data-ton="${ton}"` : ''} aria-hidden="true">${h}</i>`, rond = n => `<em class="tn">${n}</em>`, teinte = c => `<i class="tp tsw" style="background:${c}" aria-hidden="true"></i>`;
/** Échantillon d'une couverture : sa couleur, puis sa vraie texture dès qu'elle est calculée. */
const tuile = (k, c = matCol(k)) => { const u = echantillon(k, c); return `<i class="tp tsw" style="background:${c}${u ? ` url(${u}) center/cover` : ''}"${u ? '' : ` data-tuile="${k}|${c}"`} aria-hidden="true"></i>` };
/** Une ligne de choix. on : choisie ; undefined : simple bouton. */
const li = (attrs, logo, nom, on, ton = '') => `<button type="button" class="tl"${ton ? ` data-ton="${ton}"` : ''} ${attrs}${on === undefined ? '' : ` aria-pressed="${!!on}"`}${S.ro ? ' disabled' : ''}>${logo}<span>${nom}</span></button>`;
let OUV = null, D = {}, DE = '', VERS = '', FOC = '';
/** Une rubrique : pastille de couleur, nom, valeur actuelle ; ses choix s'alignent dessous. */
const sec = (cle, ton, logo, nom, val, corps) => `<section class="ts" data-ton="${ton}"><button type="button" class="tsh" data-tr="${cle}" aria-expanded="${!!D[cle]}">${logo}<span>${nom}<small${cle === 'mes' ? ' data-tval' : ''}>${val}</small></span></button>${D[cle] ? `<div class="tb">${corps()}</div>` : ''}</section>`;
const choix = (key, L, cur, logo) => L.map(([v, n, c]) => li(`data-${key}="${v}"`, logo ? logo(v, c) : c ? teinte(c) : ps(IC.non), n, v === cur)).join('');

// ------------------------------------------------------------------ mesures
const NOMS = { zb: 'Bas du toit', pente: 'Pente', haut: 'Haut du toit', deb: 'Débord', rid: 'Faîtage' };
/** Un curseur et son champ, avec son dessin. */
const regle = (k, s) => { const V = valeur(k, s); if (!V) return ''; const [a, b, p, v] = course3(k, s); return `<div class="tm" data-tm="${k}">${ps(IC[k])}<span>${NOMS[k]}${k === 'rid' ? tip('faitage') : ''}</span><input type="range" aria-label="${V.n}" min="${a}" max="${b}" step="${p}" value="${v}" data-rss="${k}"${S.ro ? ' disabled' : ''}>${champ(k, V)}</div>` };
const resume = s => [s.type === 'plat' ? '' : virg(s.pente) + '°', 'bas ' + fz(base(s).z), s.type === 'plat' || !course(s) ? '' : 'haut ' + fz(hautDe(s))].filter(Boolean).join(', ');
const dessin = s => TV.profil(s, roofGeom(), FOC, { haut: s.type === 'plat' || !course(s) ? 0 : hautDe(s) });
function mesures(s) {
  const { za, z } = base(s), fixe = s.zb != null && s.zb !== '', plat = s.type === 'plat', suit = suitVrai(s); let o = `<div class="tq" data-tq>${dessin(s)}</div>` + regle('zb', s);
  if (fixe && !S.ro) o += `<button class="lnk" data-rszauto>Remettre le bas du toit sur les murs (${fz(za)})</button>`;
  if (!plat) o += regle('pente', s) + regle('haut', s) + regle('deb', s);
  if (s.type === '2p') o += regle('rid', s) + `<p class="note">Faîtage mesuré depuis ${trav(s) === 'y' ? 'le haut du plan' : 'la gauche'} : <b data-rfl="rid">${ridTxt(ridDe(s), large(s), dirOf(s))}</b>.${!suit && Math.abs(ridDe(s) - .5) > .005 ? ' La pente est celle du côté court.' : ''}</p>`;
  o += plat ? '' : '<p class="note">Donnez la pente ou le haut du toit : l\'autre se calcule. Les hauteurs partent du sol du rez-de-chaussée.</p>';
  if (suit && z < za - .02) o += `<p class="tban w">Ce toit descend sous le haut des murs (${fz(za)}) : à vérifier sur place.</p>`;
  const G = suit && geom(s), L = G ? basDe(G) : [];
  if (L.length) o += `<span class="tg">Hauteur mesurée du bas du toit</span><p class="note">Tapez celle que vous avez mesurée : tout le toit monte ou descend avec elle, la pente ne change pas.</p>` + L.map((b, i) => { const n = `${COTES[G.along ? 1 : 0][b.c]}, à ${fz(b.d)} du faîtage`, V = valeur('bas' + i, s); return `<div class="tm rfb">${ps(IC.zb)}<span>${n[0].toUpperCase() + n.slice(1)}</span>${champ('bas' + i, V, 'Bas du toit ' + n)}</div>` }).join('');
  return o;
}
/** Un curseur ou un champ a bougé : les autres suivent, sauf celui qu'on tient. */
function suivent(el) {
  const s = secById(etat().SELS); if (!s) return;
  document.querySelectorAll('#sc [data-rsv]').forEach(e => { const V = e !== el && valeur(e.dataset.rsv, s); if (V) e.value = ecrit(V) });
  document.querySelectorAll('#sc [data-rss]').forEach(e => { if (e === el) return; const [a, b, , v] = course3(e.dataset.rss, s); if (e.dataset.rss === 'haut') e.min = a; if (+e.max < v || e.dataset.rss === 'haut') e.max = b; e.value = v });
  const m = (q, t) => { const e = document.querySelector('#sc ' + q); if (e) e.innerHTML = t };
  m('[data-rfl="rid"]', ridTxt(ridDe(s), large(s), dirOf(s))); m('[data-tq]', dessin(s)); m('[data-tval]', resume(s)); m('[data-tjoint]', TP.joint(s)[1]); m('.tr[data-on] .tr-s', esc(secLine(s)));
}

// ------------------------------------------------------------------ couvertures
const FAM = { Ardoise: ['ardoise', 'ardfc'], 'Tuile mécanique': ['tmec', 'tcote', 'tlos', 'tmars', 'tpetit', 'tgrand', 'tromane', 'tflam', 'tuileb', 'tuile', 'tmeca'], 'Tuile canal': ['tige', 'tcanp', 'tcanal'], 'Tuile plate': ['tuilep', 'tuilepg', 'tecaille', 'tvern'], 'Pierre et bois': ['lauze', 'bardeau', 'chaume'], 'Métal': ['zinc', 'cuivre', 'bac'], Autres: ['onde', 'shingle', 'solaire', 'vegetal', 'membrane'] };
/** « Tuile plate » et « petit moule ». */
const matN = k => { const m = RMATS[k][0].match(/^([^(,]+?)(?:,\s*([^(]+?))?(?:\s*\((.+)\))?$/); return m ? [m[1], [m[2], m[3]].filter(Boolean).join(', ')] : [RMATS[k][0], ''] };
/** Les plus posées d'abord ; le reste par famille, sous « Toutes les couvertures ». */
const COURANTES = ['tmec', 'tcanp', 'tige', 'tuilep', 'ardoise', 'zinc', 'bac'];
let tout = false;
const couvLi = (key, s) => k => { const [a, b] = matN(k); return li(`data-rsf="${key}:${k}"`, tuile(k), a + (b ? `<small>${b}</small>` : ''), s[key] === k) };
const couvertures = (key, s) => { const f = couvLi(key, s), L = COURANTES.includes(s[key]) || !s[key] ? COURANTES : [s[key], ...COURANTES];
  return L.map(f).join('') + `<details class="tplus"${tout ? ' open' : ''}><summary>Toutes les couvertures</summary>` + Object.entries(FAM).map(([n, L2]) => [n, L2.filter(k => !L.includes(k) && !RMATS[k][2])]).filter(([, L2]) => L2.length).map(([n, L2]) => `<span class="tg">${n}</span>` + L2.map(f).join('')).join('') + '</details>' };
document.addEventListener('toggle', e => { if (e.target.matches?.('.tplus')) tout = e.target.open }, true);
const teintes = (key, k, cur, none) => li(`data-rsf="${key}:"`, teinte(RMATS[k][1]), none, !roofTeis(k).includes(cur)) + roofTeis(k).map(t => li(`data-rsf="${key}:${t}"`, teinte(RTEI[t][1]), RTEI[t][0], cur === t)).join('');
const matV = k => { const [a, b] = matN(k); return a + (b ? ', ' + b : '') };
/** Une couverture de toit plat ne va pas sur une pente, et l'inverse. */
const memeForme = (a, b) => (a.type === 'plat') === (b.type === 'plat');
function couverture(s) {
  const neuf = s.ph === 'neuf', nt = (k, t, none) => roofTeis(k).includes(t) ? RTEI[t][0] : none; let o = '';
  o += sec('mat', 'matiere', ps(IC.couv), neuf ? 'Couverture' : 'Couverture existante', matV(s.mat), () => couvertures('mat', s) + (RMATS[s.mat][2] ? '<p class="note">Précisez la forme de la tuile (plate, canal, romane, mécanique…) : c\'est ce que la mairie demande.</p>' : ''));
  if (roofTeis(s.mat).length) o += sec('tei', 'matiere', ps(IC.tei), 'Teinte', nt(s.mat, s.tei, 'Non précisée'), () => teintes('tei', s.mat, s.tei, 'Non précisée'));
  if (!neuf) {
    const mp = secMatP(s), none = s.matP && s.matP !== s.mat ? 'Non précisée' : 'Inchangée';
    o += sec('matP', 'matiere', ps(IC.couv), 'Couverture après travaux', s.matP ? matV(s.matP) : 'Inchangée', () => li('data-rsf="matP:"', ps(IC.non), 'Inchangée', !s.matP) + couvertures('matP', s));
    if (roofTeis(mp).length) o += sec('teiP', 'matiere', ps(IC.tei), 'Teinte après travaux', nt(mp, s.teiP, none), () => teintes('teiP', mp, s.teiP, none));
  }
  const p = ['mat', 'tei', 'matP', 'teiP'];
  if (!S.ro && TP.toits().some(x => x.id !== s.id && memeForme(x, s) && p.some(k => (x[k] || '') !== (s[k] || '')))) o += '<button class="lnk tdec" data-tpartout>Mettre cette couverture sur les autres toits</button>';
  return o;
}

// ------------------------------------------------------------------ réglages d'un toit
export const LOW = { auto: ['Automatique (adossé)', 'auto', false], n: ['En haut du plan', 'x', false], s: ['En bas du plan', 'x', true], w: ['À gauche', 'y', false], e: ['À droite', 'y', true] };
const lowOf = x => (x.dir || 'auto') === 'auto' ? 'auto' : x.dir === 'x' ? (x.flip ? 's' : 'n') : (x.flip ? 'e' : 'w');
const SENS = { auto: 'Dans la longueur', x: 'Gauche – droite', y: 'Haut – bas' };
function ligneToit(s) {
  const T1 = TP.toit1(), J = TP.joint(s, T1), c = coul(s.id), pj = phase() === 'projet';
  return sec('forme', 'type', ps(IC.forme), 'Forme', FORMES[s.type], () => choix('rsf', Object.entries(FORMES).map(([k, n]) => ['type:' + k, k === '4p' ? n + '<small>avec des croupes</small>' : k === '1p' ? n + '<small>appentis</small>' : n]), 'type:' + s.type, v => ps(forme(v.slice(5)))))
    + (s.type === '2p' ? sec('contour', 'type', ps(IC[s.suit ? 'suit' : 'rect']), 'Contour', s.suit ? 'Suit la maison' : 'Rectangle', () => choix('rsf', [['suit:1', 'Suit la maison<small>chaque pan s\'arrête au mur</small>'], ['suit:', 'Rectangle<small>à étirer sur le plan</small>']], 'suit:' + (s.suit || ''), v => ps(IC[v === 'suit:1' ? 'suit' : 'rect']))) + sec('dir', 'sens', ps(IC[dirOf(s) === 'x' ? 'sens' : 'sensy']), 'Sens du faîtage', SENS[s.dir || 'auto'], () => choix('rsf', Object.entries(SENS).map(([k, n]) => ['dir:' + k, n]), 'dir:' + (s.dir || 'auto'), v => ps({ 'dir:auto': IC.auto, 'dir:x': IC.sens, 'dir:y': IC.sensy }[v]))) : '')
    + (s.type === '1p' ? sec('low', 'sens', ps(IC.eau), 'L\'eau descend vers', LOW[lowOf(s)][0], () => choix('rsf', Object.entries(LOW).map(([k, [n]]) => ['low:' + k, n]), 'low:' + lowOf(s), v => ps(IC[v.slice(4)]))) : '')
    + sec('mes', 'position', ps(IC.mes), 'Mesures', resume(s), () => mesures(s))
    + couverture(s)
    + sec('rel', 'sens', ps(IC.rel), 'Avec les autres toits', J[0], () => `<p class="tban" data-tjoint>${J[1]}</p>`)
    + sec('ph', 'gris', ps(IC.etat), 'État', SPH[s.ph || 'garde'], () => choix('rsf', Object.entries(SPH).map(([k, n]) => ['ph:' + k, n, PH_COL[k]]), 'ph:' + (s.ph || 'garde')))
    + `<label class="tf" data-ton="gris">${ps(IC.nom)}<span>Nom</span><input class="f" data-rsn value="${esc(s.n || '')}" placeholder="Ex. : aile nord" aria-label="Nom du toit"${S.ro ? ' disabled' : ''}></label>`
    + (S.ro ? '' : `<div class="ts" data-ton="rouge">${li('data-rsdel', ps(IC.sup), pj && s.ph === 'garde' ? 'Démolir ce toit' : 'Supprimer ce toit', undefined, 'rouge')}</div>`);
}

// ------------------------------------------------------------------ réglages d'une fenêtre de toit
const POS = { eave: ['Depuis l\'égout', 'zb', 'egout', 'Distance à l\'égout'], ridge: ['Jusqu\'au faîtage', 'haut', 'faitage', 'Distance au faîtage'], left: ['Depuis la rive gauche', 'left', '', 'Distance à la rive gauche'], right: ['Depuis la rive droite', 'right', '', 'Distance à la rive droite'] };
const posMax = (P, k) => Math.max(0, /eave|ridge/.test(k) ? P.eave + P.ridge : P.left + P.right);
const lin = (attrs, v, aria = '') => `<span class="uin"><input class="f" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" ${attrs}${aria ? ` aria-label="${aria}, valeur exacte"` : ''} value="${virg(toU(v))}"${S.ro ? ' disabled' : ''}><i>${unit()}</i></span>`;
const posTxt = P => P ? `${fz(P.eave)} de l'égout, ${fz(P.left)} de la rive gauche` : 'Hors du toit';
const DIRP = pn => Math.abs(pn.D[0]) > Math.abs(pn.D[1]) ? (pn.D[0] > 0 ? 'Côté gauche du plan' : 'Côté droit du plan') : pn.D[1] > 0 ? 'Côté haut du plan' : 'Côté bas du plan';
const nomPan = (pn, L) => { const n = DIRP(pn), M = L.filter(p => DIRP(p) === n); return n + (M.length > 1 ? ` (${M.indexOf(pn) + 1})` : '') };
function ligneFenetre(w) {
  const G = roofGeom(), P = G && winPos(G, w), [cw, ch] = winDims(w), r = w.r || 'main', T = TP.toits().filter(t => t.type !== 'plat'), t = T.find(x => x.id === r), L = (G?.pans || []).filter(p => p.r === r), pn = L.find(p => p.li === w.pan), er = TP.fenErr(w, G);
  const oc = (k, none, c0) => [[k + ':', none, c0], ...OCOL.map(c => [k + ':' + c[0], c[1], c[2]])], nomC = (v, none) => (OCOL.find(c => c[0] === v) || [])[1] || none, simple = (cle, ton, logo, n, obj, cur) => sec(cle, ton, ps(IC[logo]), n, obj[cur], () => choix('rfw', Object.entries(obj).map(([k, x]) => [cle + ':' + k, x]), cle + ':' + cur, () => ps(IC[logo])));
  const ci = OCOL.find(c => c[0] === rwColIn({ ...w, col: '' }));
  return (er ? `<p class="tban w">${er}</p>` : '')
    + sec('wr', 'gris', t ? rond(num(r)) : ps(IC.non), 'Toit', t ? esc(nomToit(t)) : 'Aucun', () => T.map(x => li(`data-tw="${esc(x.id)}"`, rond(num(x.id)), esc(nomToit(x)), x.id === r)).join(''))
    + (L.length > 1 ? sec('wp', 'sens', ps(IC.pan), 'Pan', pn ? nomPan(pn, L) : 'À choisir', () => L.map(p => li(`data-tw="${esc(r)}" data-pan="${p.li}"`, ps(IC.pan), nomPan(p, L), p === pn)).join('')) : '')
    + sec('sz', 'type', ps(IC.taille), 'Taille', w.sz === 'sur' ? 'Sur mesure, ' + winLabel(w) + ' cm' : winLabel(w) + ' cm', () => choix('rfw', [...Object.keys(RWIN).map(k => ['sz:' + k, k.replace('x', ' × ') + ' cm']), ['sz:sur', 'Sur mesure']], 'sz:' + (w.sz || '78x98'), v => ps(v === 'sz:sur' ? IC.taille : IC.fen)) + '<p class="note">Largeur × hauteur le long de la pente.</p>')
    + (w.sz === 'sur' ? `<div class="tm rfb" data-ton="type">${ps(IC.sens)}<span>Largeur</span>${lin('data-rfwn="cw"', cw, 'Largeur')}</div><div class="tm rfb" data-ton="type">${ps(IC.sensy)}<span>Hauteur, le long de la pente</span>${lin('data-rfwn="ch"', ch, 'Hauteur')}</div>` : '')
    + (P ? sec('mes', 'position', ps(IC.mes), 'Position', posTxt(P), () => Object.entries(POS).map(([k, [n, i, tp]]) => `<div class="tm">${ps(IC[i])}<span>${n}${tp ? tip(tp) : ''}</span><input type="range" aria-label="${n}" min="0" max="${posMax(P, k).toFixed(2)}" step=".01" value="${P[k]}" data-rfws="${k}"${S.ro ? ' disabled' : ''}>${lin(`data-rfwp="${k}"`, P[k], n)}</div>`).join('') + '<p class="note">En vraie grandeur, le long du toit. Gauche et droite vues de face, depuis le bas de la pente. L\'égout est le bord bas du toit, débord compris.</p>') : '')
    + simple('mat', 'matiere', 'cadre', 'Matériau', OMAT, w.mat || '') + simple('glz', 'matiere', 'vitre', 'Vitrage', OGLZ, w.glz || '')
    + sec('col', 'matiere', ps(IC.tei), 'Teinte intérieure', nomC(w.col, 'Selon le matériau (' + ((ci || [])[1] || '') + ')'), () => choix('rfw', oc('col', 'Selon le matériau (' + ((ci || [])[1] || '') + ')', ci?.[2]), 'col:' + (w.col || '')))
    + sec('colE', 'matiere', ps(IC.cadre), 'Habillage extérieur', nomC(w.colE, 'Gris terre d\'ombre (standard)'), () => choix('rfw', oc('colE', 'Gris terre d\'ombre (standard)', '#8b8c7a'), 'colE:' + (w.colE || '')))
    + simple('shut', 'type', 'volet', 'Occultation', RSHUT, w.shut || '')
    + (w.shut && w.shut !== 'aucun' ? sec('colV', 'matiere', ps(IC.tei), 'Teinte de l\'occultation', nomC(w.colV, 'Comme l\'habillage'), () => choix('rfw', oc('colV', 'Comme l\'habillage'), 'colV:' + (w.colV || ''))) : '')
    + sec('ph', 'gris', ps(IC.etat), 'État', WPH[w.ph || 'garde'], () => choix('rfw', Object.entries(WPH).map(([k, n]) => ['ph:' + k, n, PH_COL[k]]), 'ph:' + (w.ph || 'garde')))
    + (S.ro ? '' : `<div class="ts" data-ton="rouge">${li('data-rfwdel', ps(IC.sup), 'Supprimer cette fenêtre de toit', undefined, 'rouge')}</div>`);
}
/** Met une fenêtre sur un pan, à une place libre près du milieu. */
function deplacer(w, r, li = null) {
  const G = roofGeom(), L = (G?.pans || []).filter(p => p.r === r && p.deg), T = li == null ? [...L.filter(p => DIRP(p) === 'Côté bas du plan'), ...L] : L.filter(p => p.li === li); let best = null;
  for (const pn of T) {
    const X = [0, 1].map(k => pn.P.map(p => p[k])), B = X.map(v => [Math.min(...v), Math.max(...v)]), c = Math.cos(Math.atan(pn.t));
    for (const a of [.5, .4, .6, .3, .7, .2, .8]) for (const b of [.5, .4, .6, .3, .7]) { const x = B[0][0] + (B[0][1] - B[0][0]) * a - pn.e0[0], y = B[1][0] + (B[1][1] - B[1][0]) * b - pn.e0[1], n = { ...w, r, pan: pn.li, u: Math.round((x * pn.U[0] + y * pn.U[1]) * 1000) / 1000, v: Math.round((x * pn.D[0] + y * pn.D[1]) / c * 1000) / 1000 }; best ||= n; if (!TP.fenErr(n, G)) return n }
  }
  return best;
}

// ------------------------------------------------------------------ parties, combles, liste
const ligneParties = (P, T1) => `<p class="note td">L'app a trouvé ces parties sur votre plan. Chacune est sous le toit ${T1 ? num(T1.id) : 1}, ou a son propre toit.</p>` + P.map(p => {
  const t = TP.toitDe(p, T1), n1 = T1 ? num(T1.id) : 1, v = !t ? 'none' : t.id === T1?.id ? 'main' : 'own', logo = t ? rond(num(t.id)) : ps(IC.non, 'rouge'), b = (k, l, n, on, off) => { const h = li(`data-tp="${esc(p.k)}|${k}"`, l, n, on); return off ? h.replace('<button', '<button disabled') : h };
  if (p.k === 'corps') return `<div class="tf">${logo}<span>${p.n}<small>${t ? 'Toit ' + n1 : 'Pas de toit'}</small></span></div>`;
  const nul = !T1 || (p.bas && T1.type !== '2p');
  return sec('p-' + esc(p.k), 'position', logo, esc(p.n), (v === 'main' ? 'Sous le toit ' + n1 : v === 'own' ? 'Son propre toit' : 'Pas de toit') + (p.sous ? ', ' + p.sous : ''), () => b('main', rond(n1), `Sous le toit ${n1}<small>${nul ? 'demande un toit ' + n1 + ' à 2 pans' : p.bas ? 'sa pente continue au-dessus' : 'même faîtage, même pente'}</small>`, v === 'main', nul && v !== 'main')
    + b('own', rond(v === 'own' ? num(t.id) : TP.toits().length + 1), `Son propre toit<small>${p.bas ? 'plus bas, contre le mur' : 'il croise le toit ' + n1}</small>`, v === 'own') + (p.bas ? b('none', ps(IC.non), 'Pas de toit', v === 'none') : ''));
}).join('') + TP.montent().map(([n, z, i]) => `<p class="tban">Les murs de « ${esc(n)} » montent jusqu'au toit ${i}, à ${fz(z)} au plus bas.</p>`).join('');
/** Hauteur libre sous chaque faîtage. */
function ligneCombles(G, fait) {
  return G.parts.filter(p => p.G.type !== 'plat').sort((a, b) => num(a.r) - num(b.r)).map(p => { const h = p.G.ridge - p.G.th - p.G.zb; return `<div class="tf">${rond(num(p.r))}<span>${esc(nomToit(p.s))}<small>${h >= 1.8 ? 'On y tient debout au milieu' : 'Trop bas pour y tenir debout'}</small></span><b>${fz(h)}</b></div>` }).join('')
    + (fait ? '<p class="note td">Le niveau des combles existe déjà : ses hauteurs suivent le toit.</p>' : S.ro ? '' : `<p class="note td">Créez le niveau des combles : hauteurs et surfaces de plus de 1,80 m seront calculées d'après la toiture.</p>${G.top - G.th - baseZ0() > 1.2 ? '<button class="b tw" data-rattic>Créer les combles</button>' : ''}`);
}
const okDe = () => (meta().roof || {}).ok || {};
export function vue() {
  const { ADD, SEL, SELS, FROM } = etat(), ro = S.ro, G = roofGeom(), T = TP.toits(), P = TP.parties(), T1 = TP.toit1(P, T), W = roofWins(), pj = phase() === 'projet', ok = okDe(), so = ro ? [] : TP.soucis(); let neuf = 0;
  const s = SELS && T.find(x => x.id === SELS), w = SEL && roofCfg().win.find(x => x.id === SEL); if (OUV === null) { OUV = P.length > 1 && !ok.parts && !ro ? 'parts' : ''; if (OUV) plan(); neuf = 1 } if (s || w) OUV = '';
  const cur = s ? 't:' + s.id : w ? 'f:' + w.id : OUV; if (cur !== DE) { D = s ? { forme: 1, mes: 1 } : w ? { mes: 1 } : {}; FOC = ''; if (cur && !neuf) VERS ||= 'ligne'; DE = cur } ALERTES = so;
  const L = [...(P.length > 1 ? ['parts'] : []), ...T.map(x => 't:' + x.id)], fait = L.filter(k => ok[k]).length, suite = k => { const i = L.indexOf(k); return [...L.slice(i + 1), ...L.slice(0, i)].find(x => !ok[x]) };
  const ligne = (k, attrs, logo, nom, sous, corps, n = '', fin = '') => { const on = cur === k; return `<section class="tr"${on ? ' data-on' : ''}><button type="button" class="trh" ${attrs} aria-expanded="${on}">${logo}<span><b>${nom}</b><small class="tr-s">${sous}</small></span><span class="trd">${ok[k] ? '<i class="tok" role="img" aria-label="Réglé" title="Réglé"></i>' : ''}${fin}${n ? rond(n) : ''}</span></button>${on ? `<div class="trb">${corps()}${bouton(k)}</div>` : ''}</section>` };
  const bouton = k => { if (ro || !L.includes(k)) return ''; const n = suite(k), x = n && T.find(t => 't:' + t.id === n); return `<button class="b p tw" data-tok="${esc(k)}">${n ? n === 'parts' ? 'Continuer : les parties de la maison' : `Continuer : toit ${num(x.id)}, ${esc(nomToit(x).toLowerCase())}` : ok[k] ? 'Fermer' : 'Terminer'}</button>` };
  // un toit rectangulaire posé sur une maison qui ne l'est pas : proposé une fois, jamais appliqué d'office
  const tr = ro ? null : (s ? [s] : T).find(x => x.type === '2p' && x.suit === undefined && TP.vide(x) > 1), attic = levels().some(l => atticH(l) != null), libre = G && G.parts.find(p => p.G.type !== 'plat');
  const lead = ro ? 'Les façades, la coupe, la 3D et les autorisations suivent la toiture.' : fait === L.length ? so.length ? 'Tout est réglé, sauf ce qui est signalé ici.' : 'Tous les toits sont réglés et la maison est couverte.' : fait ? `${fait} sur ${L.length} réglés. Le bouton orange passe au suivant.` : 'Réglez les lignes dans l\'ordre, le bouton orange passe à la suivante. Chaque toit garde son numéro dans la liste, sur le plan et en 3D.';
  // à droite du plan : une fiche, avec la maison en 3D dedans ; sous le plan (petite fenêtre), l'image reste sur le plan
  const f = V3.enFiche();
  const h = `${f && !FROM ? back('Plan') : crumb(FROM ? 'Autorisations' : 'Plan', 'Toiture')}${f ? '' : `<p class="kick">Plan · ${pj ? 'après travaux' : 'aujourd\'hui'}</p>`}<h2>Toiture</h2>${f ? '<div id="toit3s"></div>' : ''}<p class="lead">${lead}</p>
  <div class="toit"><div class="tet">${tr ? `<div class="tban w" data-trop>Le toit ${num(tr.id)} dépasse de la maison : il couvre ${Math.round(TP.vide(tr))} m² où il n'y a pas de maison dessous. Il peut suivre sa forme, avec un seul faîtage et une seule pente.<button class="lnk" data-rsuit="${esc(tr.id)}">Suivre la forme de la maison</button></div>` : ''}${so.map((x, i) => `<div class="tban w">${esc(x.t)}<button class="lnk" data-tfix="${i}">${x.b}</button></div>`).join('')}</div>
  ${P.length > 1 ? ligne('parts', 'data-tl="parts"', ps(IC.parts, 'position'), 'Parties de la maison', T.length > 1 ? T.length + ' toits' : T.length ? 'Un seul toit' : 'Aucun toit', () => ligneParties(P, T1)) : ''}
  ${T.map(x => ligne('t:' + x.id, `data-rsel="${x.id === s?.id ? '' : esc(x.id)}"`, `<i class="tp" style="background:color-mix(in srgb,${coul(x.id)} 24%,var(--paper))" aria-hidden="true">${forme(x.type, coul(x.id))}</i>`, esc(nomToit(x)), esc(secLine(x)), () => ligneToit(x), num(x.id), x.ph !== 'garde' ? `<em class="tph" style="--c:${PH_COL[x.ph]}">${SPH[x.ph]}</em>` : '')).join('')}
  ${W.map((x, i) => { const t = T.find(y => y.id === (x.r || 'main')); return ligne('f:' + x.id, `data-rwsel="${x.id === w?.id ? '' : esc(x.id)}"`, ps(IC.fen, 'type'), 'Fenêtre de toit ' + (i + 1), `${winLabel(x)} cm, ${t ? 'toit ' + num(t.id) : 'sans toit'}`, () => ligneFenetre(x), 0, x.ph && x.ph !== 'garde' ? `<em class="tph" style="--c:${PH_COL[x.ph]}">${WPH[x.ph]}</em>` : '') }).join('')}
  ${libre ? ligne('comb', 'data-tl="comb"', ps(IC.comb, 'matiere'), 'Combles', `${fz(Math.max(...G.parts.map(p => p.G.ridge - p.G.th - p.G.zb)))} de haut au faîtage`, () => ligneCombles(G, attic)) : ''}
  ${ro ? '' : `<div class="tadd">${[['sec', 'Ajouter un toit', IC.forme], ['win', 'Ajouter une fenêtre de toit', IC.fen], ...(f ? [['mes', 'Mesurer sur le toit', IC.mes]] : [])].map(([k, n, i]) => `<button class="tl" data-ton="gris" data-radd="${k}" aria-pressed="${ADD === k}">${ps(i)}<span>${n}</span></button>`).join('')}</div>${ADD === 'sec' ? '<p class="tban">Tracez sur le plan le rectangle que ce toit couvre : il s\'aimante aux murs.</p>' : ADD === 'win' ? '<p class="tban">Touchez un pan du toit sur le plan pour y poser la fenêtre.</p>' : ''}`}
  <p class="note">${roofDrawn() ? 'Pour une aile ou une avancée, un toit par partie : ils se croisent comme dans la réalité.' : 'Toits déduits de la maison. Modifiez-les librement.'}${pj ? '' : ' Choisissez « Après travaux » pour dessiner les toits à créer.'}</p>
  ${roofDrawn() && !ro ? '<button class="lnk" data-rreset>Revenir aux toits déduits de la maison</button>' : ''}</div>`;
  queueMicrotask(poser); requestAnimationFrame(apres); return h;
}
let ALERTES = [];
/** L'image 3D reprend sa place dans la fiche avant que l'écran ne se dessine : elle ne clignote pas. */
const poser = () => V3.montrer(surParties());
/** Après chaque affichage : textures, vignette 3D, et la ligne ouverte amenée sous les yeux. */
function apres() {
  V3.montrer(surParties());
  document.querySelectorAll('#sc [data-tuile]').forEach(e => { const [k, c] = e.dataset.tuile.split('|'); echantillon(k, c, u => { e.style.background = `url(${u}) center/cover`; delete e.dataset.tuile }) });
  const v = VERS; VERS = ''; if (!v) return;
  const e = document.querySelector(v === 'ligne' ? '#sc .tr[data-on]>.trh' : `#sc ${v}`); if (!e) return; if (v === 'ligne' || v === 'garde') { const b = document.getElementById('sheet').getBoundingClientRect(), r = e.getBoundingClientRect(); if (r.top < b.top + 60 || r.top > b.top + b.height * .45) e.scrollIntoView({ block: 'start' }) }
  const a = document.activeElement; if (v !== 'ligne' || !a || a === document.body || document.getElementById('sc').contains(a)) e.focus({ preventScroll: true });
}
/** Échap replie la rubrique où l'on est. */
export function echap(e) { const t = e.target.closest?.('#sc .ts'), b = t?.querySelector('.tsh[aria-expanded="true"]'); if (!b) return false; delete D[b.dataset.tr]; VERS = `[data-tr="${b.dataset.tr}"]`; sheet(); return true }
/** La liste montre les parties de la maison : le plan et la 3D aussi. */
const surParties = () => { const { SEL, SELS } = etat(); return OUV === 'parts' && !SEL && !SELS };
export const dessus = (G, u) => TV.dessus(G, u, surParties());
export const numeros = u => { V3.suivre(); return TV.numeros(u, surParties()) };

/** Le toit suit la forme de la maison, ou redevient un rectangle. Ses fenêtres restent où elles sont sur le plan. */
export function suivre(id, oui) {
  const s0 = secById(id); if (!s0) return; const s = { ...s0, dir: dirOf(s0), suit: oui ? '1' : '', rid: '' }; Object.assign(s, auMilieu(s));
  TP.poser(editable().map(x => x.id === id ? s : x), [id], oui ? 'Le toit suit la maison' : 'Toit rectangulaire'); both();
}
/** Hauteurs écrites sur le plan : chaque bas de toit et le faîtage. */
export function hauteurs(G, u) {
  let o = ''; const f = 12 * u; let c; const txt = (x, y, t, v) => `<text transform="translate(${x} ${y})${v ? ' rotate(-90)' : ''}" y="${f * .35}" font-size="${f}" font-weight="700" text-anchor="middle" fill="${c}" paint-order="stroke" stroke="#fff" stroke-opacity=".92" stroke-width="${4 * u}">${t}</text>`;
  for (const { r, G: P } of G.parts) {
    if (!P.suit) continue; c = coul(r); const k = P.along ? 1 : 0;
    for (const b of basDe(P)) { const t = 'bas du toit ' + fz(b.z); if (b.l < t.length * f * .5) continue; const m = [(b.s[0][0] + b.s[1][0]) / 2 + b.pn.D[0] * 12 * u, (b.s[0][1] + b.s[1][1]) / 2 + b.pn.D[1] * 12 * u]; o += txt(...m, t, !k) }
    const R = P.pans.flatMap(pn => pn.P.filter(p => Math.abs(p[k] - P.bm) < 1e-3).map(p => p[1 - k])); if (!R.length) continue;
    const t = 'faîtage ' + fz(P.ridge), a = Math.min(...R) + t.length * f * .3 + 10 * u, h = P.bm - 11 * u; o += k ? txt(a, h, t) : txt(h, a, t, 1);
  }
  return `<g pointer-events="none" data-hauteurs="1">${o}</g>`;
}


// ------------------------------------------------------------------ saisie
/** Aperçu d'une valeur, sans l'enregistrer. */
const essaie = patch => { const id = etat().SELS; ROOFLIVE.secs = editable().map(x => x.id === id ? { ...x, ...patch } : x); plan() };
const garde = patch => { const id = etat().SELS; ROOFLIVE.secs = null; saveSecs(editable().map(x => x.id === id ? { ...x, ...patch } : x), 'Toit modifié'); both() };
/** Toit tel qu'il est enregistré : les limites d'une valeur ne bougent pas pendant qu'on la tape. */
const pose = id => { const L = ROOFLIVE.secs; ROOFLIVE.secs = null; try { return secById(id) } finally { ROOFLIVE.secs = L } };
const posee = (k, id) => { const s = pose(id), L = ROOFLIVE.secs; ROOFLIVE.secs = null; try { return s && valeur(k, s) } finally { ROOFLIVE.secs = L } };
document.addEventListener('input', e => {
  const { rss, rsv } = e.target.dataset || {}, id = etat().SELS; if ((!rss && !rsv) || !id || S.ro) return;
  if (rss) essaie(rss === 'haut' ? posee('haut', id).set(+e.target.value) : { [rss]: +e.target.value });
  else { const V = posee(rsv, id), r = V && lire(V, e.target.value); if (!r || r.txt) return; essaie(V.set(r.v)) }
  suivent(e.target);
});
document.addEventListener('change', e => {
  const el = e.target, d = el.dataset || {}, { SEL, SELS } = etat(); if (S.ro) return;
  if (d.rss && SELS) { garde(d.rss === 'haut' ? posee('haut', SELS).set(+el.value) : { [d.rss]: +el.value }); return }
  if (d.rfws && SEL) { const W = ROOFLIVE.win; ROOFLIVE.win = null; if (W) saveR({ win: W }, 'Fenêtre de toit placée'); both(); return }
  if (d.rsv && SELS) {
    const V = posee(d.rsv, SELS); if (!V) return; const r = lire(V, el.value); if (!r.txt) { garde(V.set(r.v)); return }
    ROOFLIVE.secs = null; plan(); suivent(el); refuse(el, r.txt, r.fix); return;
  }
  if ((d.rfwn || d.rfwp) && SEL) {
    const W = roofCfg().win, w = W.find(x => x.id === SEL), G = roofGeom(), P = w && winPos(G, w); if (!w) return; let patch;
    if (d.rfwn) { const v = askLen(el, d.rfwn === 'cw' ? 'Largeur' : 'Hauteur', .3, 2.5); if (v == null) return; patch = { [d.rfwn]: v } }
    else { if (!P) { sheet(); return } const v = askLen(el, POS[d.rfwp][3], 0, posMax(P, d.rfwp)); if (v == null) return; patch = winMove(G, w, d.rfwp, v) }
    saveR({ win: W.map(x => x.id === SEL ? { ...x, ...patch } : x) }, d.rfwn ? 'Fenêtre de toit sur mesure' : 'Fenêtre de toit placée'); both();
  }
});
// champ quitté sans rien valider (valeur retapée à l'identique) : l'aperçu s'efface
document.addEventListener('focusout', e => { if ((e.target.dataset?.rsv || e.target.dataset?.rss) && ROOFLIVE.secs) { ROOFLIVE.secs = null; plan(); suivent(null) } });
// curseur d'une fenêtre de toit : le plan et les autres distances suivent
document.addEventListener('input', e => {
  const k = e.target.dataset?.rfws, id = etat().SEL; if (!k || !id || S.ro) return; const L = roofCfg().win, w = L.find(x => x.id === id), G = roofGeom(), n = w && winMove(G, w, k, +e.target.value); if (!n) return;
  ROOFLIVE.win = L.map(x => x.id === id ? { ...x, ...n } : x); plan(); const P = winPos(G, { ...w, ...n }); if (!P) return;
  for (const c of Object.keys(POS)) { const f = document.querySelector(`#sc [data-rfwp="${c}"]`), r = document.querySelector(`#sc [data-rfws="${c}"]`); if (f) f.value = virg(toU(P[c])); if (r && r !== e.target) r.value = P[c] }
  const t = document.querySelector('#sc [data-tval]'); if (t) t.textContent = posTxt(P);
});
// la mesure qu'on règle ressort sur la coupe
document.addEventListener('focusin', e => { const k = e.target.closest?.('#sc [data-tm]')?.dataset.tm || ''; if (k === FOC || !etat().SELS) return; FOC = k; const q = document.querySelector('#sc [data-tq]'), s = secById(etat().SELS); if (q && s) q.innerHTML = dessin(s) });
/** Rubriques qui se replient une fois le choix fait. */
const REPLI = ['contour', 'dir', 'low', 'mat', 'tei', 'matP', 'teiP', 'ph', 'sz', 'glz', 'col', 'colE', 'shut', 'colV'];
document.addEventListener('click', e => {
  const q = a => e.target.closest?.(`#sc .toit [data-${a}]`), c = q('rsf') || q('rfw'); if (!c) return;
  const r = c.closest('.ts')?.querySelector('.tsh')?.dataset.tr; if (r && REPLI.includes(r)) { delete D[r]; VERS = `[data-tr="${r}"]` }
}, true);
document.addEventListener('click', e => {
  const q = a => e.target.closest?.(`#sc .toit [data-${a}]`); let b;
  if ((b = q('tr'))) { const k = b.dataset.tr, on = D[k]; if (k.startsWith('p-')) D = {}; if (on) delete D[k]; else D[k] = 1; sheet(); return }
  if ((b = q('tl'))) { OUV = OUV === b.dataset.tl ? '' : b.dataset.tl; choisir(); return }
  if (S.ro) return;
  if ((b = q('rsuit'))) { suivre(b.dataset.rsuit, true); return }
  if ((b = q('tp'))) { const [k, v] = b.dataset.tp.split('|'); D = {}; VERS = `[data-tr="p-${k}"]`; TP.choisirToit(k, v); both(); return }
  if ((b = q('tfix'))) { const a = ALERTES[+b.dataset.tfix]; if (!a) return; if (a.w) { const w = roofCfg().win.find(x => x.id === a.w), n = w && deplacer(w, w.r && TP.toits().some(t => t.id === w.r) ? w.r : TP.toits().find(t => t.type !== 'plat')?.id); if (n) saveR({ win: roofCfg().win.map(x => x.id === n.id ? n : x) }, 'Fenêtre de toit placée'); choisir('', a.w); return } const id = a.f(); choisir(id); return }
  if ((b = q('tok'))) {
    const k = b.dataset.tok, ok = okDe(), L = [...(TP.parties().length > 1 ? ['parts'] : []), ...TP.toits().map(x => 't:' + x.id)], i = L.indexOf(k), n = [...L.slice(i + 1), ...L.slice(0, i)].find(x => !ok[x]);
    if (!ok[k]) saveR({ ok: { ...ok, [k]: 1 } }); OUV = n === 'parts' ? n : ''; choisir(n?.startsWith('t:') ? n.slice(2) : ''); return;
  }
  if (q('tpartout')) { const s = secById(etat().SELS); if (s) saveSecs(editable().map(x => x.ph === hidden() || !memeForme(x, s) ? x : { ...x, mat: s.mat, tei: s.tei || '', ...(x.ph === 'neuf' ? {} : { matP: s.matP || '', teiP: s.teiP || '' }) }), 'Même couverture sur tous les toits'); both(); return }
  if ((b = q('tw'))) { const w = roofCfg().win.find(x => x.id === etat().SEL), n = w && deplacer(w, b.dataset.tw, b.dataset.pan === undefined ? null : +b.dataset.pan); D = { mes: 1 }; VERS = `[data-tr="${b.dataset.pan === undefined ? 'wr' : 'wp'}"]`; if (n) saveR({ win: roofCfg().win.map(x => x.id === n.id ? n : x) }, 'Fenêtre de toit placée'); both() }
});
