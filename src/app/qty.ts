// @ts-nocheck
/* Quantités (métré) et estimation : surfaces de sol, murs, plafonds, plinthes, menuiseries et appareils,
   pièce par pièce, tirées de la maquette ; postes de travaux chiffrés avec des prix unitaires réglables,
   reportés dans le budget (une tâche par lot). */
import { C, S, esc, eur, levels, roomsOf, rpts, meta, uid, ymd } from './state';
import { LOTS, TYPES } from './ref';
import { netPts, netArea, wallModel } from './thick';
import { hsp, lowH } from './surfaces';
import { ceilAt, roofModel } from './elev';
import { OK, opens } from './openings';
import { EK } from './elec';
import { PK } from './plomb';
import { commit, put, toast } from './save';
import { inPoly } from './site';

const HAB = ['sejour', 'cuisine', 'chambre', 'sdb', 'wc', 'entree', 'escalier', 'bureau', 'buanderie', 'combles', 'autre'];
const WET = ['sdb', 'wc', 'cuisine', 'buanderie', 'entree'];
/** Postes chiffrés. m : mesure de la pièce ; on(r) : coché par défaut, selon le type et l'état de la pièce. */
export const POSTES = [
  { id: 'pmur', n: 'Peinture des murs', lot: 'peint', u: 'm²', p: 28, m: 'murs', on: r => r.cond !== 'bon' && HAB.includes(r.type) },
  { id: 'pplaf', n: 'Peinture des plafonds', lot: 'peint', u: 'm²', p: 32, m: 'plaf', on: r => r.cond !== 'bon' && HAB.includes(r.type) },
  { id: 'carr', n: 'Carrelage au sol', lot: 'sol', u: 'm²', p: 85, m: 'sol', on: r => r.cond === 'renover' && WET.includes(r.type) },
  { id: 'parq', n: 'Parquet', lot: 'sol', u: 'm²', p: 75, m: 'sol', on: r => r.cond === 'renover' && ['sejour', 'chambre', 'bureau'].includes(r.type) },
  { id: 'plint', n: 'Plinthes', lot: 'sol', u: 'ml', p: 18, m: 'plint', on: r => r.cond === 'renover' && HAB.includes(r.type) && r.type !== 'sdb' && r.type !== 'wc' },
  { id: 'faien', n: 'Faïence murale (hauteur 2 m)', lot: 'sol', u: 'm²', p: 70, m: 'faience', on: r => r.cond === 'renover' && r.type === 'sdb' },
  { id: 'doubl', n: 'Doublage isolant des murs extérieurs', lot: 'iso', u: 'm²', p: 65, m: 'mext', on: () => false },
  { id: 'isor', n: 'Isolation des rampants / plafond sous combles', lot: 'iso', u: 'm²', p: 70, m: 'plafToit', on: r => r.cond === 'renover' },
  { id: 'elec', n: 'Électricité (prises, points lumineux, commandes)', lot: 'elec', u: 'u', p: 95, m: 'pts', on: r => r.cond === 'renover' },
  { id: 'plomb', n: 'Plomberie (appareils posés et raccordés)', lot: 'plomb', u: 'u', p: 450, m: 'san', on: r => r.cond === 'renover' },
  { id: 'fen', n: 'Remplacement des fenêtres', lot: 'menu', u: 'm²', p: 750, m: 'vitre', on: () => false },
  { id: 'pint', n: 'Portes intérieures', lot: 'menu', u: 'u', p: 380, m: 'portes', on: () => false },
];
/** Postes de la maison entière. */
export const POSTES_M = [
  { id: 'rav', n: 'Ravalement des façades', lot: 'autre', u: 'm²', p: 55, m: 'fac' },
  { id: 'couv', n: 'Réfection de la couverture', lot: 'toit', u: 'm²', p: 140, m: 'toit' },
];
const ALL = [...POSTES, ...POSTES_M];

// ------------------------------------------------------------------ mesures
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const perim = P => P.reduce((s, p, i) => s + len(p, P[(i + 1) % P.length]), 0);
/** Ouvertures posées sur le contour d'une pièce (au plan, sur ses côtés). */
function roomOpens(r) {
  const P = rpts(r), out = [];
  for (const o of opens(r.lvl)) {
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
const facLen = r => wallModel(r.lvl).fac.filter(s => s.rid === r.id).reduce((a, s) => a + len(s.q[0], s.q[1]), 0);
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
  if (r.plaf) { const lo = lowH(r), ax = /x|w|e/.test(r.plaf) ? 0 : 1, vs = P.map(p => p[ax]), D = (Math.max(...vs) - Math.min(...vs)) / (r.plaf[0] === '2' ? 2 : 1); if (D > 0) plaf = sol * Math.hypot(1, (H - lo) / D) }
  const ops = roomOpens(r); let ded = 0, portes = 0, fen = 0, vitre = 0, dw = 0, dedExt = 0;
  for (const o of ops) { const d = opDims(o); ded += d.w * d.h; if (d.s < .05) dw += d.w; if (d.K.glass && d.K.ext) { fen++; vitre += d.w * d.h; dedExt += d.w * d.h } else if (d.K.door && o.kind !== 'entree' && o.kind !== 'garage') portes++; else if (o.kind === 'entree' || o.kind === 'garage') dedExt += d.w * d.h }
  murs = Math.max(0, murs - ded);
  const fl = facLen(r), mext = Math.max(0, fl * H - dedExt);
  const inR = d => d.lvl === r.lvl && inPoly([d.x, d.y], rpts(r));
  const pts = Object.values(C.elec).filter(d => inR(d) && EK[d.kind] && ['prise', 'light', 'cmd', 'com'].includes(EK[d.kind].f)).length;
  const san = Object.values(C.plomb).filter(d => inR(d) && PK[d.kind] && (PK[d.kind].f === 'san' || PK[d.kind].f === 'cui')).length;
  const faience = r.type === 'sdb' ? Math.max(0, per * 2 - ops.reduce((a, o) => { const d = opDims(o); return a + d.w * Math.max(0, Math.min(2, d.s + d.h) - Math.min(2, d.s)) }, 0)) : 0;
  const plafToit = (r.plaf || r.type === 'combles' || (topLvl() && r.lvl === topLvl().id)) ? plaf : 0;
  return { sol, plaf, murs, per, plint: Math.max(0, per - dw), H, portes, fen, vitre, pts, san, faience, mext, plafToit };
}
/** Mesures de la maison entière (enveloppe). */
export function measureHouse() {
  let fac = 0; const L = levels(), g = L.find(l => l.ground) || L[0];
  for (const l of L) { if (g && l.o < g.o) continue; const H = (+l.h || 2.5) + .2; for (const s of wallModel(l.id).fac) fac += len(s.q[2], s.q[3]) * H; for (const o of opens(l.id)) { const d = opDims(o); if (d.K.ext || o.kind === 'entree' || o.kind === 'garage') fac -= d.w * d.h } }
  const RM = roofModel(), toit = RM ? (RM.A[1] - RM.A[0] + 2 * RM.o) * 2 * Math.hypot((RM.B[1] - RM.B[0]) / 2 + RM.o, RM.hr) : 0;
  return { fac: Math.max(0, fac), toit };
}

// ------------------------------------------------------------------ estimation
export const qcfg = () => ({ p: {}, on: {}, ...(meta().qty || {}) });
export const price = (id, c = qcfg()) => { const v = c.p[id]; return v != null && v !== '' && isFinite(+v) ? +v : ALL.find(x => x.id === id).p };
export const isOn = (r, P, c = qcfg()) => { const k = (r ? r.id : 'maison') + '|' + P.id, v = c.on[k]; return v != null ? !!v : r ? !!P.on(r) : false };
export const rooms = () => levels().flatMap(l => roomsOf(l.id).filter(r => r.type !== 'exterieur').sort((a, b) => (a.n || '').localeCompare(b.n || '')));
/** Lignes chiffrées : { r (ou null), P, q, pu, tot, on }. */
export function lines(c = qcfg()) {
  const out = [];
  for (const r of rooms()) { const m = measure(r); for (const P of POSTES) { const q = m[P.m] || 0; if (q <= 0) continue; const pu = price(P.id, c); out.push({ r, P, q, pu, tot: q * pu, on: isOn(r, P, c), m }) } }
  const M = measureHouse(); for (const P of POSTES_M) { const q = M[P.m] || 0; if (q <= 0) continue; const pu = price(P.id, c); out.push({ r: null, P, q, pu, tot: q * pu, on: isOn(null, P, c) }) }
  return out;
}
export function byLot(L = lines()) { const o = {}; for (const x of L) if (x.on) { const k = x.P.lot; (o[k] = o[k] || { tot: 0, rooms: new Set(), n: 0 }); o[k].tot += x.tot; o[k].n++; if (x.r) o[k].rooms.add(x.r.id) } return o }

// ------------------------------------------------------------------ vue
const openQ = new Set();
const f2 = v => v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fq = (v, u) => u === 'u' ? String(Math.round(v)) : f2(v);
const lineRow = (x, ro) => { const k = (x.r ? x.r.id : 'maison') + '|' + x.P.id, id = 'q-' + k.replace(/[^\w-]/g, '_'); return `<div class="qln${x.on ? '' : ' off'}"><input type="checkbox" id="${esc(id)}" data-qon="${esc(k)}"${x.on ? ' checked' : ''}${ro}><label for="${esc(id)}">${esc(x.P.n)}<small>${fq(x.q, x.P.u)} ${x.P.u} ×</small></label><span class="qpu"><input class="f" type="number" min="0" step="1" inputmode="decimal" data-qpx="${x.P.id}" value="${x.pu}" aria-label="Prix unitaire : ${esc(x.P.n)}" title="Prix unitaire, appliqué à toutes les pièces"${ro}><em>€/${x.P.u}</em></span><b>${x.on ? eur(x.tot) : '—'}</b></div>` };

export function vQty() {
  const c = qcfg(), L = lines(c), ro = S.ro ? ' disabled' : '', lots = byLot(L), total = Object.values(lots).reduce((a, x) => a + x.tot, 0);
  let h = `<p class="kick">Budget</p><h2>Quantités et estimation</h2>
  <p class="lead">Les surfaces et quantités sont mesurées sur la maquette, pièce par pièce. Cochez les travaux prévus : l'estimation se calcule avec des prix moyens, à remplacer par ceux de vos devis.</p>
  <div class="qtot"><span>Estimation des travaux cochés</span><b>${eur(total)}</b></div>
  <div class="qlots">${Object.entries(lots).sort((a, b) => b[1].tot - a[1].tot).map(([k, x]) => `<div><i style="background:${(LOTS[k] || LOTS.autre).c};width:${total ? Math.max(2, x.tot / total * 100) : 0}%"></i><span>${esc((LOTS[k] || LOTS.autre).n)}</span><b>${eur(x.tot)}</b></div>`).join('')}</div>
  <button class="b p w" data-qbud${ro}${total ? '' : ' disabled'}>Reporter dans le budget (une tâche par lot)</button>
  <div class="row2"><button class="b" data-qpxgo>Modifier les prix unitaires</button><button class="b" data-qcsv>Télécharger le métré</button></div>
  <p class="note">Chaque prix se modifie aussi directement sur sa ligne : il s'applique alors à toutes les pièces.</p>`;
  for (const l of levels()) {
    const rs = rooms().filter(r => r.lvl === l.id); if (!rs.length) continue;
    h += `<h3>${esc(l.n)}</h3>`;
    for (const r of rs) {
      const m = measure(r), my = L.filter(x => x.r === r), t = my.filter(x => x.on).reduce((a, x) => a + x.tot, 0);
      h += `<details class="qroom" data-qr="${esc(r.id)}"${openQ.has(r.id) ? ' open' : ''}><summary><span>${esc(r.n || (TYPES[r.type] || {}).n || 'Pièce')}<small>${f2(m.sol)} m² · ${{ renover: 'à rénover', rafraichir: 'à rafraîchir', bon: 'bon état' }[r.cond] || ''}</small></span><b>${t ? eur(t) : '—'}</b></summary>
      <div class="qm"><span>Sol <b>${f2(m.sol)} m²</b></span><span>Murs <b>${f2(m.murs)} m²</b></span><span>Plafond <b>${f2(m.plaf)} m²</b></span><span>Plinthes <b>${f2(m.plint)} ml</b></span><span>Périmètre <b>${f2(m.per)} ml</b></span><span>Ouvertures <b>${m.portes + m.fen}</b></span></div>
      ${my.map(x => lineRow(x, ro)).join('')}</details>`;
    }
  }
  const mh = L.filter(x => !x.r);
  if (mh.length) h += `<h3>Maison entière</h3>${mh.map(x => lineRow(x, ro)).join('')}`;
  h += `<details class="add" id="qpx"${openQ.has('#px') ? ' open' : ''}><summary>Prix unitaires</summary><div class="qpx">${ALL.map(P => `<label><span>${esc(P.n)}<small>${esc((LOTS[P.lot] || LOTS.autre).n)} · prix moyen ${eur(P.p)} / ${P.u}</small></span><span class="sdi"><input class="f" type="number" min="0" step="1" inputmode="decimal" data-qpx="${P.id}" value="${price(P.id, c)}"${ro}><em>€/${P.u}</em></span></label>`).join('')}</div></details>
  <p class="note">Mesures aux faces intérieures des murs ; murs ouvertures déduites, plafonds sous rampants en surface réelle, faïence sur 2 m de haut. Prix moyens indicatifs fourniture et pose, hors taxes, très variables selon la région et les matériaux : seuls les devis font foi. Les cases suivent l'état de chaque pièce (à rénover, à rafraîchir, bon état) tant que vous ne les changez pas.</p>`;
  return h;
}
/** Bloc compact dans la fiche d'une pièce. */
export function qtyBlock(r) {
  if (r.type === 'exterieur') return '';
  const m = measure(r), t = lines().filter(x => x.r && x.r.id === r.id && x.on).reduce((a, x) => a + x.tot, 0);
  return `<h3>Quantités</h3><div class="qm"><span>Sol <b>${f2(m.sol)} m²</b></span><span>Murs <b>${f2(m.murs)} m²</b></span><span>Plafond <b>${f2(m.plaf)} m²</b></span><span>Plinthes <b>${f2(m.plint)} ml</b></span></div>
  <button class="b w" data-goqty>Estimation dans le budget${t ? ' : ' + eur(t) : ''}</button>`;
}

// ------------------------------------------------------------------ budget et export
const MARK = 'qty';
function toBudget() {
  const lots = byLot(), today = ymd(Date.now());
  let n = 0;
  commit('Budget mis à jour d\'après le métré', () => {
    for (const t of Object.values(C.tasks)) if (t.src === MARK && !lots[t.lot] && t.st === 'todo' && !+t.s) put('tasks', { ...t, b: 0 });
    for (const [k, x] of Object.entries(lots)) {
      const b = Math.round(x.tot / 10) * 10, ex = Object.values(C.tasks).find(t => t.src === MARK && t.lot === k);
      if (ex) put('tasks', { ...ex, ...((ex.dv || []).some(d => d.ok) ? {} : { b }), rooms: [...x.rooms] });
      else put('tasks', { id: uid('t'), t: `${(LOTS[k] || LOTS.autre).n} — d'après le métré`, lot: k, rooms: [...x.rooms], d: today, w: 2, b, s: 0, st: 'todo', a: '', src: MARK });
      n++;
    }
  });
  if (n) toast(`${n} tâche${n > 1 ? 's' : ''} du budget mise${n > 1 ? 's' : ''} à jour`, true);
}
function csv() {
  const L = lines(), q = v => '"' + String(v).replace(/"/g, '""') + '"', n = v => String(Math.round(v * 100) / 100).replace('.', ',');
  const rows = [['Niveau', 'Pièce', 'Sol (m²)', 'Murs (m²)', 'Plafond (m²)', 'Plinthes (ml)', 'Périmètre (ml)', 'HSP (m)', 'Portes', 'Fenêtres'].map(q).join(';')];
  for (const r of rooms()) { const m = measure(r); rows.push([C.levels[r.lvl]?.n || '', r.n || '', n(m.sol), n(m.murs), n(m.plaf), n(m.plint), n(m.per), n(m.H), m.portes, m.fen].map((v, i) => i < 2 ? q(v) : v).join(';')) }
  rows.push('', ['Pièce', 'Poste', 'Lot', 'Quantité', 'Unité', 'Prix unitaire (€)', 'Montant (€)'].map(q).join(';'));
  for (const x of L) if (x.on) rows.push([q(x.r ? x.r.n : 'Maison'), q(x.P.n), q((LOTS[x.P.lot] || LOTS.autre).n), n(x.q), q(x.P.u), n(x.pu), n(x.tot)].join(';'));
  const blob = new Blob(['\ufeff' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `${(meta().name || 'Ma maison').replace(/[\\/:*?"<>|]+/g, '-')} - métré.csv`; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1000);
}
const setCfg = patch => { const M = meta(); commit('', () => put('meta', { ...M, id: 'house', qty: { ...qcfg(), ...patch } })); import('./panels').then(m => m.sheet()) };

export function init() {
  document.addEventListener('toggle', e => { const d = e.target, k = d && (d.id === 'qpx' ? '#px' : d.dataset && d.dataset.qr); if (k) d.open ? openQ.add(k) : openQ.delete(k) }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-goqty],[data-qbud],[data-qcsv],[data-qpxgo]'); if (!b) return; const d = b.dataset;
    if (d.goqty !== undefined) { import('./nav').then(n => { n.go('budget'); S.v = { k: 'qty', from: { k: 'budget' } }; import('./panels').then(m => { m.renderAll(); const sh = document.querySelector('#sheet'); if (sh) sh.scrollTop = 0 }) }); return }
    if (d.qcsv !== undefined) { csv(); return }
    if (d.qpxgo !== undefined) { const x = document.getElementById('qpx'); if (x) { x.open = true; openQ.add('#px'); x.scrollIntoView({ behavior: 'smooth', block: 'start' }) } return }
    if (S.ro) return;
    if (d.qbud !== undefined) toBudget();
  });
  document.addEventListener('change', e => {
    const el = e.target, d = el.dataset || {}; if (S.ro) return;
    if (d.qon) { const c = qcfg(); setCfg({ on: { ...c.on, [d.qon]: el.checked } }) }
    else if (d.qpx) { const c = qcfg(), v = parseFloat(String(el.value).replace(',', '.')); setCfg({ p: { ...c.p, [d.qpx]: isFinite(v) && v >= 0 ? v : null } }) }
  });
}
