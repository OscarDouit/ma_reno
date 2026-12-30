// @ts-nocheck
/* Quantités (métré) et estimation : surfaces de sol, murs, plafonds, plinthes, menuiseries et appareils,
   pièce par pièce, tirées de la maquette ; postes de travaux chiffrés avec des prix unitaires réglables,
   reportés dans le budget (une tâche par corps de métier). */
import { C, S, esc, eur, levels, roomsOf, rpts, meta, uid, ymd } from './state';
import { LOTS, TYPES } from './ref';
import { netPts, netArea, wallModel } from './thick';
import { hsp, lowH, roofCeilArea } from './surfaces';
import { ceilAt, roofModel } from './plafond';
import { roofArea, underRoof } from './roof';
import { OK, opens } from './openings';
import { beamOverOf, opAt } from './rules';
import { isStr, opPh, sPh, wPh } from './phase';
import { PROF } from './struct';
import { EK } from './elec';
import { PK } from './plomb';
import { commit, put, toast } from './save';
import { inPoly } from './site';
import { enchainer } from './enchainement';
import { isSup, supBox, supRooms } from './suppose';
import { doux } from './liste';
import { tip } from './gloss';

const HAB = ['sejour', 'cuisine', 'chambre', 'sdb', 'wc', 'entree', 'escalier', 'bureau', 'buanderie', 'combles', 'autre'];
const WET = ['sdb', 'wc', 'cuisine', 'buanderie', 'entree'];
/** Postes chiffrés, prix moyens HT à l'unité : f = fourniture (matériaux, location de matériel), mo = main-d'œuvre d'un artisan.
    m : mesure ; on(r) : coché par défaut selon le type et l'état de la pièce ; pro : toujours confié à un professionnel ; warn : rappel si fait soi-même. */
export const POSTES = [
  { id: 'pmur', n: 'Peinture des murs', lot: 'peint', u: 'm²', f: 7, mo: 21, m: 'murs', on: r => r.cond !== 'bon' && HAB.includes(r.type) },
  { id: 'pplaf', n: 'Peinture des plafonds', lot: 'peint', u: 'm²', f: 7, mo: 25, m: 'plaf', on: r => r.cond !== 'bon' && HAB.includes(r.type) },
  { id: 'carr', n: 'Carrelage au sol', lot: 'sol', u: 'm²', f: 35, mo: 50, m: 'sol', on: r => r.cond === 'renover' && WET.includes(r.type) },
  { id: 'parq', n: 'Parquet', lot: 'sol', u: 'm²', f: 40, mo: 35, m: 'sol', on: r => r.cond === 'renover' && ['sejour', 'chambre', 'bureau'].includes(r.type) },
  { id: 'plint', n: 'Plinthes', lot: 'sol', u: 'ml', f: 6, mo: 12, m: 'plint', on: r => r.cond === 'renover' && HAB.includes(r.type) && r.type !== 'sdb' && r.type !== 'wc' },
  { id: 'faien', n: 'Faïence murale (hauteur 2 m)', lot: 'sol', u: 'm²', f: 30, mo: 40, m: 'faience', on: r => r.cond === 'renover' && r.type === 'sdb' },
  { id: 'doubl', n: 'Doublage isolant des murs extérieurs', lot: 'iso', u: 'm²', f: 28, mo: 37, m: 'mext', on: () => false },
  { id: 'isor', n: 'Isolation des rampants / plafond sous combles', lot: 'iso', u: 'm²', f: 25, mo: 45, m: 'plafToit', on: r => r.cond === 'renover' },
  { id: 'elec', n: 'Électricité (prises, points lumineux, commandes)', lot: 'elec', u: 'u', f: 30, mo: 65, m: 'pts', on: r => r.cond === 'renover' },
  { id: 'plomb', n: 'Plomberie (équipements posés et raccordés)', lot: 'plomb', u: 'u', f: 200, mo: 250, m: 'san', on: r => r.cond === 'renover' },
];
/** Ouvertures : percements (selon le mur et ce qui est posé au-dessus) et menuiseries, d'après l'état de chaque ouverture. */
export const POSTES_O = [
  { id: 'opcl', n: 'Ouverture créée dans une cloison', lot: 'demol', u: 'u', f: 40, mo: 260, m: 'opcl' },
  { id: 'oplin', n: 'Ouverture créée dans un mur porteur, avec linteau', lot: 'demol', u: 'u', f: 180, mo: 1300, m: 'oplin', warn: 1 },
  { id: 'opipn', n: 'Ouverture créée dans un mur porteur, avec IPN', lot: 'demol', u: 'u', f: 900, mo: 2800, m: 'opipn', warn: 1 },
  { id: 'betud', n: 'Étude de structure (bureau d\'études)', lot: 'demol', u: 'u', f: 0, mo: 900, m: 'betud', pro: 1 },
  { id: 'opfac', n: 'Ouverture créée en façade', lot: 'demol', u: 'u', f: 300, mo: 1900, m: 'opfac', warn: 1 },
  { id: 'opbou', n: 'Ouverture supprimée (rebouchée)', lot: 'demol', u: 'u', f: 90, mo: 450, m: 'opbou' },
  { id: 'oprep', n: 'Menuiseries reprises (révision, peinture)', lot: 'menu', u: 'u', f: 25, mo: 95, m: 'oprep' },
  { id: 'clneuf', n: 'Cloisons à construire', lot: 'iso', u: 'm²', f: 25, mo: 35, m: 'clneuf', tva: .1 },
  { id: 'mpneuf', n: 'Murs porteurs à construire (maçonnerie)', lot: 'autre', u: 'm²', f: 45, mo: 95, m: 'mpneuf' },
  { id: 'demcl', n: 'Cloisons à démolir (et évacuation)', lot: 'demol', u: 'm²', f: 4, mo: 30, m: 'demcl' },
  { id: 'demmp', n: 'Murs porteurs à démolir (avec étaiement)', lot: 'demol', u: 'm²', f: 40, mo: 260, m: 'demmp', warn: 1 },
  { id: 'pout', n: 'Poutres à poser (hors ouvertures chiffrées)', lot: 'demol', u: 'ml', f: 90, mo: 220, m: 'pout', warn: 1 },
  { id: 'potx', n: 'Poteaux à poser', lot: 'demol', u: 'u', f: 150, mo: 350, m: 'potx', warn: 1 },
  { id: 'strdep', n: 'Poutres et poteaux à déposer', lot: 'demol', u: 'u', f: 10, mo: 250, m: 'strdep', warn: 1 },
  { id: 'pint', n: 'Portes intérieures (bloc-porte)', lot: 'menu', u: 'u', f: 180, mo: 170, m: 'pint' },
  { id: 'fen', n: 'Fenêtres et portes-fenêtres', lot: 'menu', u: 'm²', f: 520, mo: 230, m: 'fen' },
  { id: 'pent', n: 'Porte d\'entrée', lot: 'menu', u: 'u', f: 1400, mo: 400, m: 'pent' },
];
/** Postes de la maison entière. */
export const POSTES_M = [
  { id: 'rav', n: 'Ravalement des façades', lot: 'autre', u: 'm²', f: 12, mo: 43, m: 'fac' },
  { id: 'couv', n: 'Réfection de la couverture', lot: 'toit', u: 'm²', f: 60, mo: 80, m: 'toit' },
];
const ALL = [...POSTES, ...POSTES_O, ...POSTES_M];
/** Au-delà de cette largeur, une ouverture dans un porteur sans poutre tracée est comptée avec un IPN. */
const LIN_MAX = 1.2;

// ------------------------------------------------------------------ mesures
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const perim = P => P.reduce((s, p, i) => s + len(p, P[(i + 1) % P.length]), 0);
/** Ouvertures posées sur le contour d'une pièce (au plan, sur ses côtés). */
function roomOpens(r) {
  const P = rpts(r), out = [];
  for (const o of Object.values(C.openings || {})) {
    if (o.lvl !== r.lvl || opPh(o) === 'demol') continue; // la maison après travaux
    const h = o.dir === 'h';
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      if (h ? Math.abs(a[1] - b[1]) > .01 : Math.abs(a[0] - b[0]) > .01) continue;
      const line = h ? a[1] : a[0], c = h ? o.x : o.y, lo = Math.min(h ? a[0] : a[1], h ? b[0] : b[1]), hi = Math.max(h ? a[0] : a[1], h ? b[0] : b[1]);
      if (Math.abs((h ? o.y : o.x) - line) < .35 && c > lo - .01 && c < hi + .01) { out.push(o); break }
    }
  }
  return out;
}
const opDims = o => { const K = OK[o.kind] || OK.porte; return { w: +o.w || K.w, h: +o.h || K.h, s: o.sill != null && o.sill !== '' ? +o.sill : K.s, K } };
/** Longueur de chaque côté de la pièce donnant sur une façade. */
const facLen = r => wallModel(r.lvl).fac.filter(s => s.rid === r.id && !s.net).reduce((a, s) => a + len(s.q[0], s.q[1]), 0);
const under = r => { const L = levels(), g = L.find(l => l.ground), l = C.levels[r.lvl]; return !!(g && l && l.o < g.o) };
const topLvl = () => { const L = levels(); return L[L.length - 1] };

/** Mesures d'une pièce. */
export function measure(r) {
  const P = netPts(r), sol = netArea(r), H = hsp(r), per = perim(P);
  // murs : longueur × hauteur moyenne sous plafond le long du côté (rampants compris)
  let murs = 0;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], n = 8; let hs = 0; for (let k = 0; k <= n; k++) { const t = k / n; hs += ceilAt(r, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) } murs += len(a, b) * hs / (n + 1) }
  // plafond : surface réelle (rampants inclinés)
  let plaf = sol;
  if (underRoof(r)) plaf = roofCeilArea(r);
  else if (r.plaf) { const lo = lowH(r), ax = /x|w|e/.test(r.plaf) ? 0 : 1, vs = P.map(p => p[ax]), D = (Math.max(...vs) - Math.min(...vs)) / (r.plaf[0] === '2' ? 2 : 1); if (D > 0) plaf = sol * Math.hypot(1, (H - lo) / D) }
  const ops = roomOpens(r); let ded = 0, portes = 0, fen = 0, vitre = 0, dw = 0, dedExt = 0;
  for (const o of ops) { const d = opDims(o); ded += d.w * d.h; if (d.s < .05) dw += d.w; if (d.K.glass && d.K.ext) { fen++; vitre += d.w * d.h; dedExt += d.w * d.h } else if (d.K.door && o.kind !== 'entree' && o.kind !== 'garage') portes++; else if (o.kind === 'entree' || o.kind === 'garage') dedExt += d.w * d.h }
  murs = Math.max(0, murs - ded);
  const fl = facLen(r), mext = Math.max(0, fl * H - dedExt);
  const inR = d => d.lvl === r.lvl && inPoly([d.x, d.y], rpts(r));
  const pts = Object.values(C.elec).filter(d => inR(d) && EK[d.kind] && ['prise', 'light', 'cmd', 'com'].includes(EK[d.kind].f)).length;
  const san = Object.values(C.plomb).filter(d => inR(d) && PK[d.kind] && (PK[d.kind].f === 'san' || PK[d.kind].f === 'cui')).length;
  const faience = r.type === 'sdb' ? Math.max(0, per * 2 - ops.reduce((a, o) => { const d = opDims(o); return a + d.w * Math.max(0, Math.min(2, d.s + d.h) - Math.min(2, d.s)) }, 0)) : 0;
  const plafToit = (r.plaf || underRoof(r) || r.type === 'combles' || (topLvl() && r.lvl === topLvl().id)) ? plaf : 0;
  return { sol, plaf, murs, per, plint: Math.max(0, per - dw), H, portes, fen, vitre, pts, san, faience, mext, plafToit };
}
/** Mesures de la maison entière (enveloppe). */
export function measureHouse() {
  let fac = 0; const L = levels(), g = L.find(l => l.ground) || L[0];
  for (const l of L) { if (g && l.o < g.o) continue; const H = (+l.h || 2.5) + .2; for (const s of wallModel(l.id).fac) fac += len(s.q[2], s.q[3]) * H; for (const o of opens(l.id)) { const d = opDims(o); if (d.K.ext || o.kind === 'entree' || o.kind === 'garage') fac -= d.w * d.h } }
  const toit = roofArea();
  return { fac: Math.max(0, fac), toit };
}

/** Ouvertures et murs tracés de la maison, d'après leur statut : percements, rebouchages, menuiseries, cloisons et murs à construire ou démolir. */
export function measureOps() {
  const M = { opcl: 0, oplin: 0, opipn: 0, betud: 0, opfac: 0, opbou: 0, oprep: 0, pint: 0, fen: 0, pent: 0, clneuf: 0, mpneuf: 0, demcl: 0, demmp: 0, pout: 0, potx: 0, strdep: 0 }, used = new Set();
  for (const o of Object.values(C.openings || {})) {
    if (!C.levels[o.lvl]) continue;
    const d = opDims(o), K = d.K, ph = opPh(o);
    if (ph === 'demol') { M.opbou++; continue }
    if (ph === 'reprise') { if (K.sym !== 'none') M.oprep++; continue }
    if (ph === 'neuf') {
      const W = opAt(o), b0 = beamOverOf(o); if (b0) used.add(b0.id);
      if (W.ext) M.opfac++;
      else if (W.porteur === true) {
        const bm = b0, ipn = bm ? !!PROF[bm.p]?.metal : (o.kind === 'galandage' || d.w > LIN_MAX);
        if (ipn) { M.opipn++; M.betud++ } else M.oplin++;
      } else M.opcl++;
    }
    if (ph !== 'neuf' && ph !== 'remplace') continue;
    if (o.kind === 'entree') M.pent++;
    else if (K.glass && K.ext) M.fen += d.w * d.h;
    else if (K.t === 'door' && K.sym !== 'none' && o.kind !== 'garage') M.pint++;
  }
  // structure : une poutre posée au-dessus d'une ouverture à créer est déjà comptée avec elle
  for (const it of Object.values(C.items || {})) {
    if (!C.levels[it.lvl] || !isStr(it)) continue; const ph = sPh(it);
    if (ph === 'demol') M.strdep++;
    else if (ph === 'neuf' && !used.has(it.id)) { if (it.kind === 'poteau') M.potx++; else M.pout += len(it.a, it.b) }
  }
  for (const w of Object.values(C.walls || {})) {
    const l = C.levels[w.lvl]; if (!l) continue;
    const ph = wPh(w), A = len(w.a, w.b) * (+l.h || 2.5), P = w.k === 'porteur';
    if (ph === 'neuf') M[P ? 'mpneuf' : 'clneuf'] += A;
    else if (ph === 'demol') { M[P ? 'demmp' : 'demcl'] += A; if (P) M.betud++ }
  }
  return M;
}

// ------------------------------------------------------------------ estimation
export const qcfg = () => { const q = meta().qty || {}; return { p: {}, pf: {}, pm: {}, on: {}, ...q, who: { def: 'pro', lot: {}, line: {}, ...(q.who || {}) } } };
const num = v => v != null && v !== '' && isFinite(+v) ? +v : null;
/** Prix unitaires HT { f, mo } d'un poste (un ancien prix global saisi est réparti dans les mêmes proportions). */
export function price(id, c = qcfg()) {
  const P = ALL.find(x => x.id === id); let f = num(c.pf[id]), mo = num(c.pm[id]);
  const old = num(c.p[id]); if (f == null && mo == null && old != null && P.f + P.mo > 0) { const k = old / (P.f + P.mo); return { f: P.f * k, mo: P.mo * k } }
  return { f: f ?? P.f, mo: mo ?? P.mo };
}
/** TVA : 10 % pour un artisan dans un logement de plus de 2 ans (5,5 % pour l'isolation) ; 20 % sur les matériaux achetés soi-même. */
export const tvaPro = P => P.tva ?? (P.lot === 'iso' ? .055 : .1);
export const TVA_MOI = .2;
const keyOf = (r, P) => (r ? r.id : 'maison') + '|' + P.id;
/** Qui fait : 'moi' ou 'pro' (ligne, sinon lot, sinon choix par défaut). */
export const whoOf = (k, P, c = qcfg()) => P.pro ? 'pro' : c.who.line[k] || c.who.lot[P.lot] || c.who.def || 'pro';
export const isOn = (r, P, c = qcfg()) => { const v = c.on[keyOf(r, P)]; return v != null ? !!v : r ? !!P.on(r) : !!P.m && POSTES_O.includes(P) };
export const rooms = () => levels().flatMap(l => roomsOf(l.id).filter(r => r.type !== 'exterieur').sort((a, b) => (a.n || '').localeCompare(b.n || '')));
function mk(r, P, q, c, m) {
  const k = keyOf(r, P), { f, mo } = price(P.id, c), pro = q * (f + mo) * (1 + tvaPro(P)), moi = P.pro ? pro : q * f * (1 + TVA_MOI), who = whoOf(k, P, c);
  return { r, P, k, q, f, mo, who, pro, moi, tot: who === 'moi' ? moi : pro, on: isOn(r, P, c), m };
}
/** Lignes chiffrées : { r (ou null), P, k, q, f, mo, who, pro, moi, tot (TTC selon qui fait), on }. */
export function lines(c = qcfg()) {
  const out = [];
  for (const r of rooms()) { const m = measure(r); for (const P of POSTES) { const q = m[P.m] || 0; if (q > 0) out.push(mk(r, P, q, c, m)) } }
  const O = measureOps(); for (const P of POSTES_O) { const q = O[P.m] || 0; if (q > 0) out.push(mk(null, P, q, c)) }
  const M = measureHouse(); for (const P of POSTES_M) { const q = M[P.m] || 0; if (q > 0) out.push(mk(null, P, q, c)) }
  return out;
}
export function byLot(L = lines()) { const o = {}; for (const x of L) if (x.on) { const k = x.P.lot; (o[k] = o[k] || { tot: 0, rooms: new Set(), n: 0, pose: 0 }); o[k].tot += x.tot; o[k].pose += x.q * x.mo; o[k].n++; if (x.r) o[k].rooms.add(x.r.id) } return o }

// ------------------------------------------------------------------ vue
const openQ = new Set();
const f2 = v => v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fq = (v, u) => u === 'u' ? String(Math.round(v)) : f2(v);
const e0 = v => eur(Math.round(v));
const pu = v => (Math.round(v * 100) / 100).toLocaleString('fr-FR') + ' €';
const lineRow = (x, ro) => {
  const id = 'q-' + x.k.replace(/[^\w-]/g, '_'), moi = x.who === 'moi';
  const detail = moi ? `${pu(x.f)} de matériaux` : `${pu(x.f)} + ${pu(x.mo)} pose`;
  return `<div class="qln${x.on ? '' : ' off'}"><input type="checkbox" id="${esc(id)}" data-qon="${esc(x.k)}"${x.on ? ' checked' : ''}${ro}><label for="${esc(id)}">${esc(x.P.n)}<small>${fq(x.q, x.P.u)} ${x.P.u} × ${detail}</small>${moi && x.P.warn && x.on ? '<small class="qwarn">Dimensionnement par un bureau d\'études, étaiement obligatoire.</small>' : ''}</label>`
    + (x.P.pro ? '<span class="qwho pro" title="Toujours confié à un professionnel">Pro</span>' : `<button class="qwho${moi ? ' moi' : ''}" data-qwho="${esc(x.k)}" title="Qui fait ce travail : touchez pour changer"${ro}>${moi ? 'Moi' : 'Artisan'}</button>`)
    + `<b>${x.on ? e0(x.tot) : '—'}</b></div>` };
const seg = (attr, v, ro) => `<span class="qseg"><button ${attr}="pro" aria-pressed="${v === 'pro'}"${ro}>Artisan</button><button ${attr}="moi" aria-pressed="${v === 'moi'}"${ro}>Moi</button></span>`;

export function vQty() {
  const c = qcfg(), L = lines(c), ro = S.ro ? ' disabled' : '', lots = byLot(L), on = L.filter(x => x.on);
  const total = on.reduce((a, x) => a + x.tot, 0), tPro = on.reduce((a, x) => a + x.pro, 0), tMoi = on.reduce((a, x) => a + x.moi, 0);
  const usedLots = [...new Set(L.map(x => x.P.lot))];
  let h = `<h2>Quantités et estimation</h2>
  <p class="lead">Les surfaces et quantités sont mesurées sur le plan, pièce par pièce, et les ouvertures d'après leur état. Cochez les travaux prévus et dites qui les fait : vous-même (matériaux seulement) ou un artisan (matériaux et pose).</p>
  ${supBox()}<div class="qtot"><span>${supRooms().length ? 'Estimation provisoire (TTC)' : 'Estimation selon vos choix (TTC)'}</span><b>${e0(total)}</b></div>
  <div class="qcmp"><span>Tout par des artisans <b>${e0(tPro)}</b></span><span>Tout moi-même <b>${e0(tMoi)}</b></span>${tPro > total + 1 ? `<span class="sv">Économie en faisant vous-même <b>${e0(tPro - total)}</b></span>` : ''}</div>
  <div class="qlots">${Object.entries(lots).sort((a, b) => b[1].tot - a[1].tot).map(([k, x]) => `<div><i style="background:${(LOTS[k] || LOTS.autre).c};width:${total ? Math.max(2, x.tot / total * 100) : 0}%"></i><span>${esc((LOTS[k] || LOTS.autre).n)}</span><b>${e0(x.tot)}</b></div>`).join('')}</div>
  <button class="b p w" data-qbud${ro}${total ? '' : ' disabled'}>Reporter dans le budget (une tâche par corps de métier)</button>
  <div class="row2"><button class="b" data-qpxgo>Modifier les prix unitaires</button><button class="b" data-qcsv>Télécharger les quantités (tableur)</button></div>
  <h3>Qui fait les travaux ?</h3>
  <div class="qwhol"><div><span><b>Par défaut</b></span>${seg('data-qwdef', c.who.def || 'pro', ro)}</div>
  ${usedLots.map(k => `<div><span><i style="background:${(LOTS[k] || LOTS.autre).c}"></i>${esc((LOTS[k] || LOTS.autre).n)}</span>${seg('data-qwlot="' + k + '" data-qw', c.who.lot[k] || c.who.def || 'pro', ro)}</div>`).join('')}</div>
  <p class="note">Chaque ligne peut aussi être changée à part (bouton Artisan / Moi), par exemple : vous ouvrez la cloison, le maçon pose l'IPN. Les travaux d'isolation faits soi-même n'ouvrent pas droit aux aides (MaPrimeRénov', CEE), réservées aux artisans RGE${tip('rge')}.</p>`;
  for (const l of levels()) {
    const rs = rooms().filter(r => r.lvl === l.id); if (!rs.length) continue;
    h += `<h3>${esc(l.n)}</h3>`;
    for (const r of rs) {
      const m = measure(r), my = L.filter(x => x.r === r), t = my.filter(x => x.on).reduce((a, x) => a + x.tot, 0);
      h += `<details class="qroom" data-qr="${esc(r.id)}"${openQ.has(r.id) ? ' open' : ''}><summary><span>${esc(r.n || (TYPES[r.type] || {}).n || 'Pièce')}<small>${f2(m.sol)} m² · ${{ renover: 'à rénover', rafraichir: 'à rafraîchir', bon: 'bon état' }[r.cond] || ''}${isSup(r) ? ' (supposé)' : ''}</small></span><b>${t ? e0(t) : '—'}</b></summary>
      <div class="qm"><span>Sol <b>${f2(m.sol)} m²</b></span><span>Murs <b>${f2(m.murs)} m²</b></span><span>Plafond <b>${f2(m.plaf)} m²</b></span><span>Plinthes <b>${f2(m.plint)} ml</b></span><span>Périmètre <b>${f2(m.per)} ml</b></span><span>Ouvertures <b>${m.portes + m.fen}</b></span></div>
      ${my.map(x => lineRow(x, ro)).join('')}</details>`;
    }
  }
  const ol = L.filter(x => POSTES_O.includes(x.P)), nu = Object.values(C.openings || {}).filter(o => C.levels[o.lvl] && !o.ph && o.exist == null).length;
  h += `<h3>Ouvertures et murs</h3>${ol.length ? ol.map(x => lineRow(x, ro)).join('') : '<p class="note">Aucune ouverture à créer ni menuiserie à remplacer.</p>'}
  <p class="note">D'après l'état de chaque porte, fenêtre et mur tracé : « À créer » compte le percement (cloison, mur porteur avec linteau ou IPN, façade) et la menuiserie ; « À remplacer » la menuiserie ; « À supprimer » le rebouchage ; murs « À construire » et « À démolir » sur leur hauteur d'étage.${nu ? ` ${nu} ouverture${nu > 1 ? 's ont' : ' a'} un état déduit d'une ancienne réponse : vérifiez-le dans leur fiche.` : ''}</p>`;
  const mh = L.filter(x => POSTES_M.includes(x.P));
  if (mh.length) h += `<h3>Maison entière</h3>${mh.map(x => lineRow(x, ro)).join('')}`;
  h += `<details class="add" id="qpx"${openQ.has('#px') ? ' open' : ''}><summary>Prix unitaires (HT)</summary><div class="qpx"><div class="qpxh"><span></span><span>Matériaux</span><span>Pose</span></div>${ALL.map(P => { const p = price(P.id, c); return `<label><span>${esc(P.n)}<small>${esc((LOTS[P.lot] || LOTS.autre).n)} · moyenne ${pu(P.f)} + ${pu(P.mo)} / ${P.u}</small></span><span class="sdi"><input class="f" type="number" min="0" step="1" inputmode="decimal" data-qpf="${P.id}" value="${Math.round(p.f * 100) / 100}" aria-label="Matériaux : ${esc(P.n)}"${ro}><em>€</em></span><span class="sdi"><input class="f" type="number" min="0" step="1" inputmode="decimal" data-qpm="${P.id}" value="${Math.round(p.mo * 100) / 100}" aria-label="Pose : ${esc(P.n)}"${ro}><em>€</em></span></label>` }).join('')}</div></details>
  <p class="note">Prix moyens indicatifs hors taxes, très variables selon la région et les matériaux : seuls les devis font foi. Montants TTC : TVA à 10 % pour un artisan dans un logement de plus de 2 ans (5,5 % pour l'isolation), 20 % sur les matériaux que vous achetez vous-même. Fait vous-même, seuls les matériaux (et la location de matériel) sont comptés. Les cases suivent l'état de chaque pièce et de chaque ouverture tant que vous ne les changez pas.</p>`;
  return h;
}
/** Bloc compact dans la fiche d'une pièce. */
export function qtyBlock(r) {
  if (r.type === 'exterieur') return '';
  const m = measure(r), t = lines().filter(x => x.r && x.r.id === r.id && x.on).reduce((a, x) => a + x.tot, 0);
  const lg = (a, v, u) => `<div class="lg"><span>${a}</span><b>${f2(v)} ${u}</b></div>`;
  return `<p class="fint">Quantités</p>${lg('Sol', m.sol, 'm²')}${lg('Murs', m.murs, 'm²')}${lg('Plafond', m.plaf, 'm²')}${lg('Plinthes', m.plint, 'ml')}
  <button class="lnk fp-est" data-goqty>Estimation dans le budget${t ? ' : ' + eur(t) + (isSup(r) ? ' (à confirmer)' : '') : ''}</button>`;
}

// ------------------------------------------------------------------ budget et export
const MARK = 'qty';
function toBudget() {
  const L = lines(), lots = byLot(L), all = Object.values(C.tasks).filter(t => t.src === MARK && lots[t.lot]);
  // les lots se suivent dans l'ordre du chantier ; une tâche déjà reportée garde ses dates (audit passe 4, Q20)
  const neufs = Object.keys(lots).filter(k => !all.some(t => t.lot === k)).map(k => ({ k, pose: lots[k].pose }));
  const dates = enchainer(neufs, all.filter(t => t.st !== 'done'), ymd(Date.now()), L.some(x => x.on && x.P.id === 'mpneuf'));
  let n = 0;
  commit('Budget mis à jour d\'après les quantités', () => {
    for (const t of Object.values(C.tasks)) if (t.src === MARK && !lots[t.lot] && t.st === 'todo' && !+t.s) put('tasks', { ...t, b: 0 });
    for (const [k, x] of Object.entries(lots)) {
      const b = Math.round(x.tot / 10) * 10, ex = Object.values(C.tasks).find(t => t.src === MARK && t.lot === k);
      if (ex) put('tasks', { ...ex, ...((ex.dv || []).some(d => d.ok) ? {} : { b }), rooms: [...x.rooms] });
      else put('tasks', { id: uid('t'), t: `${(LOTS[k] || LOTS.autre).n} — d'après les quantités`, lot: k, rooms: [...x.rooms], ...dates[k], b, s: 0, st: 'todo', a: '', src: MARK });
      if (ex) n++;
    }
  });
  const a = neufs.length, maj = n ? ` ${n} autre${n > 1 ? 's' : ''} mise${n > 1 ? 's' : ''} à jour.` : '';
  if (a) toast(a > 1 ? `${a} tâches ajoutées au budget et au calendrier, l'une après l'autre dans l'ordre du chantier.${maj} Vérifiez les dates.` : `1 tâche ajoutée au budget et au calendrier.${maj} Vérifiez ses dates.`, true);
  else if (n) toast(`${n} tâche${n > 1 ? 's' : ''} du budget mise${n > 1 ? 's' : ''} à jour`, true);
}
function csv() {
  const L = lines(), q = v => '"' + String(v).replace(/"/g, '""') + '"', n = v => String(Math.round(v * 100) / 100).replace('.', ',');
  const rows = [['Niveau', 'Pièce', 'Sol (m²)', 'Murs (m²)', 'Plafond (m²)', 'Plinthes (ml)', 'Périmètre (ml)', 'HSP (m)', 'Portes', 'Fenêtres'].map(q).join(';')];
  for (const r of rooms()) { const m = measure(r); rows.push([C.levels[r.lvl]?.n || '', r.n || '', n(m.sol), n(m.murs), n(m.plaf), n(m.plint), n(m.per), n(m.H), m.portes, m.fen].map((v, i) => i < 2 ? q(v) : v).join(';')) }
  rows.push('', ['Pièce', 'Poste', 'Corps de métier', 'Qui fait', 'Quantité', 'Unité', 'Matériaux HT (€/u)', 'Pose HT (€/u)', 'Montant TTC (€)'].map(q).join(';'));
  for (const x of L) if (x.on) rows.push([q(x.r ? x.r.n : POSTES_O.includes(x.P) ? 'Ouvertures' : 'Maison'), q(x.P.n), q((LOTS[x.P.lot] || LOTS.autre).n), q(x.P.pro ? 'Professionnel' : x.who === 'moi' ? 'Moi' : 'Artisan'), n(x.q), q(x.P.u), n(x.f), n(x.who === 'moi' && !x.P.pro ? 0 : x.mo), n(x.tot)].join(';'));
  const blob = new Blob(['\ufeff' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `${(meta().name || 'Ma maison').replace(/[\\/:*?"<>|]+/g, '-')} - quantités.csv`; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1000);
}
const setCfg = patch => { const M = meta(); commit('', () => put('meta', { ...M, id: 'house', qty: { ...qcfg(), ...patch } })); import('./panels').then(m => m.sheet()) };

export function init() {
  document.addEventListener('toggle', e => { const d = e.target, k = d && (d.id === 'qpx' ? '#px' : d.dataset && d.dataset.qr); if (k) d.open ? openQ.add(k) : openQ.delete(k) }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-goqty],[data-qbud],[data-qcsv],[data-qpxgo],[data-qwho],[data-qwdef],[data-qwlot]'); if (!b) return; const d = b.dataset;
    if (d.goqty !== undefined) { import('./nav').then(n => { n.go('budget'); S.v = { k: 'qty', from: { k: 'budget' } }; import('./panels').then(m => { m.renderAll(); const sh = document.querySelector('#sheet'); if (sh) sh.scrollTop = 0 }) }); return }
    if (d.qcsv !== undefined) { csv(); return }
    if (d.qpxgo !== undefined) { const x = document.getElementById('qpx'); if (x) { x.open = true; openQ.add('#px'); x.scrollIntoView({ behavior: doux(), block: 'start' }) } return }
    if (S.ro) return;
    if (d.qbud !== undefined) {
      const n = supRooms().length; if (!n) { toBudget(); return }
      const q = document.getElementById('qsup'); q?.scrollIntoView({ block: 'center' }); q?.querySelector('[data-supok]')?.focus({ preventScroll: true });
      toast(`${n > 1 ? `${n} pièces sont supposées` : '1 pièce est supposée'} à rénover ou à rafraîchir : confirmez-${n > 1 ? 'les' : 'la'}, puis reportez dans le budget`, false); return }
    const w = e.target.closest('[data-qwho],[data-qwdef],[data-qwlot]'); if (!w) return; const W = w.dataset, c = qcfg();
    if (W.qwdef) setCfg({ who: { ...c.who, def: W.qwdef } });
    else if (W.qwlot) { const lot = { ...c.who.lot, [W.qwlot]: W.qw }; if (W.qw === (c.who.def || 'pro')) delete lot[W.qwlot]; setCfg({ who: { ...c.who, lot } }) }
    else if (W.qwho) { const x = lines(c).find(l => l.k === W.qwho); if (!x) return; const nv = x.who === 'moi' ? 'pro' : 'moi', base = c.who.lot[x.P.lot] || c.who.def || 'pro', line = { ...c.who.line }; if (nv === base) delete line[W.qwho]; else line[W.qwho] = nv; setCfg({ who: { ...c.who, line } }) }
  });
  document.addEventListener('change', e => {
    const el = e.target, d = el.dataset || {}; if (S.ro) return;
    if (d.qon) { const c = qcfg(); setCfg({ on: { ...c.on, [d.qon]: el.checked } }) }
    else if (d.qpf || d.qpm) {
      const c = qcfg(), id = d.qpf || d.qpm, v = parseFloat(String(el.value).replace(',', '.')), cur = price(id, c), val = isFinite(v) && v >= 0 ? v : null;
      // le prix global d'avant est remplacé par les deux prix
      const pf = { ...c.pf, [id]: d.qpf ? val : (c.pf[id] ?? cur.f) }, pm = { ...c.pm, [id]: d.qpm ? val : (c.pm[id] ?? cur.mo) }, p = { ...c.p }; delete p[id];
      setCfg({ pf, pm, p });
    }
  });
}
