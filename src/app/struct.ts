// @ts-nocheck
/* Éléments de structure posés au plan : poutres (IPN, IPE, HEB, bois, béton) et poteaux.
   Ils vivent dans la collection « items », à côté des escaliers.
   Poutre : { id, lvl, kind:'poutre', a:[x,y], b:[x,y], p: profil, sz: hauteur en mm, bw: largeur en mm (bois, béton), notes, cond }
   Poteau : { id, lvl, kind:'poteau', x, y, p: matériau, c: côté de la section en m, notes, cond }
   Une poutre est dessinée sous le plafond du niveau où elle est posée (au plan : en pointillés, car au-dessus du plan de coupe). */
import { wfBlock, wfHist } from './wf';
import { PH_S, inState, newPh, sPh } from './phase';
import { back } from './panels';
import { commit, put, toast } from './save';
import { beamRule, issueBox } from './rules';
import { C, S, esc, fromU, lvlName, mm, r3, toU, uid, unit, ust } from './state';
import { V } from './vars';
import { wSnap, wallUnder, wallsOf } from './walls';
import { OK, opens } from './openings';
import { segDist } from './geom';
import { roomsOf, rsides } from './state';

/** Profils de poutre. b : largeur d'aile en mm selon la hauteur (tables usuelles). */
const IPN_B = { 80: 42, 100: 50, 120: 58, 140: 66, 160: 74, 180: 82, 200: 90, 220: 98, 240: 106, 260: 113, 280: 119, 300: 125 };
export const PROF = {
  IPN: { n: 'IPN', metal: 1, sizes: [80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300], b: h => IPN_B[h] || Math.round(h * .42) },
  IPE: { n: 'IPE', metal: 1, sizes: [80, 100, 120, 140, 160, 180, 200, 220, 240, 270, 300], b: h => Math.round(h * .5) },
  HEB: { n: 'HEB', metal: 1, sizes: [100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300], b: h => Math.min(300, h) },
  bois: { n: 'Poutre bois', sizes: [150, 175, 200, 225, 250, 300], b: null, bw: 100 },
  beton: { n: 'Linteau béton', sizes: [150, 200, 250, 300], b: null, bw: 200 },
};
export const PMAT = { acier: { n: 'Acier', c: '#4a5563' }, beton: { n: 'Béton', c: '#9a958b' }, bois: { n: 'Bois', c: '#9a6a3c' }, brique: { n: 'Brique', c: '#b5654a' } };
/** Choix de l'outil Structure. */
export const SK = {
  ipn: { n: 'IPN / poutre acier', k: 'poutre', p: 'IPN' },
  bois: { n: 'Poutre bois', k: 'poutre', p: 'bois' },
  beton: { n: 'Linteau béton', k: 'poutre', p: 'beton' },
  poteau: { n: 'Poteau', k: 'poteau', p: 'acier' },
};
export const isStruct = s => s && (s.kind === 'poutre' || s.kind === 'poteau');
const pcol = s => s.kind === 'poteau' ? (PMAT[s.p] || PMAT.acier).c : PROF[s.p]?.metal ? '#4a5563' : s.p === 'bois' ? '#9a6a3c' : '#8a857b';
/** Largeur de la poutre en m. */
export const beamW = s => { const P = PROF[s.p] || PROF.IPN, h = +s.sz || 200; return (P.b ? P.b(h) : +s.bw || P.bw) / 1000 };
export const beamLen = s => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
export const structName = s => s.kind === 'poteau' ? 'Poteau ' + (PMAT[s.p] || PMAT.acier).n.toLowerCase()
  : PROF[s.p]?.metal ? `${PROF[s.p].n} ${+s.sz || 200}` : `${(PROF[s.p] || PROF.bois).n} ${Math.round(beamW(s) * 1000)}×${+s.sz || 200}`;

/** Dessin au plan. mode : '' | 'sel' | 'ghost'. */
export function structSvg(s, u, mode = '') {
  const col = mode === 'ghost' ? 'var(--acc)' : pcol(s), sel = mode === 'sel';
  let o = `<g${mode === 'ghost' ? ' opacity=".7" pointer-events="none"' : ` data-item="${esc(s.id)}" style="cursor:${S.tool === 'select' ? 'move' : 'inherit'}"`}>`;
  if (s.kind === 'poteau') {
    const c = Math.max(+s.c || .2, 6 * u), x0 = s.x - c / 2, y0 = s.y - c / 2;
    if (sel) o += `<rect x="${x0 - 3 * u}" y="${y0 - 3 * u}" width="${c + 6 * u}" height="${c + 6 * u}" fill="none" stroke="var(--acc)" stroke-width="${3 * u}"/>`;
    o += `<rect x="${x0}" y="${y0}" width="${c}" height="${c}" fill="${col}" stroke="#16171b" stroke-width="${1.2 * u}"/><path d="M${x0} ${y0}L${x0 + c} ${y0 + c}M${x0 + c} ${y0}L${x0} ${y0 + c}" stroke="#fff" stroke-opacity=".75" stroke-width="${u}"/>`;
    if (sel) o += `<text x="${s.x}" y="${y0 - 8 * u}" text-anchor="middle" font-size="${12 * u}" font-weight="800" fill="var(--acc)" stroke="var(--paper)" stroke-width="${4 * u}" paint-order="stroke" pointer-events="none">${mm(c)} × ${mm(c)}</text>`;
    return o + '</g>';
  }
  const L = beamLen(s); if (L < 1e-6) return '';
  const ux = (s.b[0] - s.a[0]) / L, uy = (s.b[1] - s.a[1]) / L, nx = -uy, ny = ux, h = Math.max(beamW(s), 6 * u) / 2;
  const P = (t, n) => `${s.a[0] + ux * t + nx * n} ${s.a[1] + uy * t + ny * n}`;
  o += `<path d="M${P(0, 0)}L${P(L, 0)}" stroke="transparent" stroke-width="${Math.max(2 * h, 16 * u)}"/>`;
  if (sel) o += `<path d="M${P(0, -h)}L${P(L, -h)}L${P(L, h)}L${P(0, h)}Z" fill="none" stroke="var(--acc)" stroke-width="${5 * u}"/>`;
  o += `<path d="M${P(0, -h)}L${P(L, -h)}L${P(L, h)}L${P(0, h)}Z" fill="${col}" fill-opacity=".14" stroke="${col}" stroke-width="${1.6 * u}" stroke-dasharray="${7 * u} ${4 * u}"/>`
    + `<path d="M${P(0, 0)}L${P(L, 0)}" stroke="${col}" stroke-width="${u}" stroke-dasharray="${10 * u} ${3 * u} ${2 * u} ${3 * u}"/>`;
  // nom le long de la poutre, toujours lisible (jamais la tête en bas)
  if (mode !== 'ghost' && L > 30 * u) {
    let ang = Math.atan2(uy, ux) * 180 / Math.PI; if (ang > 90 || ang < -90) ang += 180;
    const m = P(L / 2, 0).split(' ');
    o += `<text transform="translate(${m[0]} ${m[1]}) rotate(${ang})" dy="${-h - 5 * u}" text-anchor="middle" font-size="${11 * u}" font-weight="800" fill="${sel ? 'var(--acc)' : col}" stroke="var(--paper)" stroke-width="${3.5 * u}" paint-order="stroke" pointer-events="none">${esc(structName(s))}${sel ? ' · ' + mm(L) : ''}</text>`;
  }
  if (sel && !S.ro) for (const e of ['a', 'b']) o += `<g data-ih="${e}" style="cursor:grab"><circle cx="${s[e][0]}" cy="${s[e][1]}" r="${14 * u}" fill="transparent"/><circle cx="${s[e][0]}" cy="${s[e][1]}" r="${7 * u}" fill="#fff" stroke="var(--acc)" stroke-width="${2.5 * u}"/></g>`;
  return o + '</g>';
}

const kindNow = () => SK[S.structKind] || SK.ipn;
function newBeam(a, b, p) { const P = PROF[p] || PROF.IPN; return { kind: 'poutre', lvl: S.lvl, a, b, p, sz: P.metal ? 200 : P.sizes[2] || 200, bw: P.bw || 0, cond: 'renover', notes: '' } }

/** Aperçu de l'outil Structure (poteau sous le curseur, ou poutre depuis le premier point). */
export function structGhost(u) {
  if (S.tool !== 'struct' || !V.shov) return '';
  const K = kindNow(), h = V.shov;
  if (K.k === 'poteau') return structSvg({ id: '_g', kind: 'poteau', x: h.x, y: h.y, c: .2, p: K.p }, u, 'ghost');
  if (!V.sc) return `<circle cx="${h.x}" cy="${h.y}" r="${5 * u}" fill="var(--acc)" pointer-events="none"/>`;
  const s = { id: '_g', ...newBeam(V.sc, [h.x, h.y], K.p) };
  return structSvg(s, u, 'ghost') + `<text x="${(V.sc[0] + h.x) / 2}" y="${(V.sc[1] + h.y) / 2}" dy="${-12 * u}" text-anchor="middle" font-size="${12 * u}" font-weight="800" fill="var(--acc)" stroke="var(--paper)" stroke-width="${4 * u}" paint-order="stroke" pointer-events="none">${mm(beamLen(s))}</text>`;
}
export function structHover(p, u) { V.shov = wSnap(p, u, V.sc, false, null, true) }
/** Clic de l'outil : un poteau se pose d'un clic ; une poutre se trace en deux points. Renvoie l'id posé. */
export function structClick(p, u) {
  const K = kindNow(), q = wSnap(p, u, V.sc, false, null, K.k !== 'poteau'), id = uid('i');
  if (K.k === 'poteau') { select(id); commit('Poteau posé', () => put('items', { id, kind: 'poteau', lvl: S.lvl, x: q.x, y: q.y, c: .2, p: K.p, cond: 'renover', ph: newPh(), notes: '' })); return id }
  if (!V.sc) { V.sc = [q.x, q.y]; return null }
  const a = V.sc, b = [q.x, q.y]; V.sc = null;
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) < .1) return null;
  { const no = beamRule({ lvl: S.lvl, a, b }); if (no) { toast(no, false); return null } }
  select(id); commit(`${(PROF[K.p] || PROF.IPN).n} posé${K.p === 'beton' ? '' : 'e'}`.replace('IPN posée', 'IPN posé'), () => put('items', { id, ...newBeam(a, b, K.p), ph: newPh() }));
  return id;
}
// l'outil reste actif pour enchaîner les poses (Échap revient à la sélection)
function select(id) { V.shov = null; S.sel = null; S.selO = null; S.selW = null; S.v = { k: 'item', id } }

/** Linteau ou IPN au-dessus d'une ouverture : même axe que le mur, 20 cm d'appui de chaque côté. */
export function beamOver(o, p = 'IPN') {
  // galandage : la poutre couvre aussi la poche où la porte se range (côté de o.hinge)
  const w = +o.w || .8, pk = o.kind === 'galandage' ? (o.hinge ? 1 : -1) * w * 1.45 : 0, t0 = Math.min(-w / 2, pk) - .2, t1 = Math.max(w / 2, pk) + .2, h = o.dir === 'h';
  const a = h ? [r3(o.x + t0), o.y] : [o.x, r3(o.y + t0)], b = h ? [r3(o.x + t1), o.y] : [o.x, r3(o.y + t1)], id = uid('i');
  S.selO = null; S.v = { k: 'item', id };
  const B = newBeam(a, b, PROF[p] ? p : 'IPN'); if (p === 'beton') B.sz = 200;
  commit((p === 'beton' ? 'Linteau posé' : p === 'bois' ? 'Poutre bois posée' : 'IPN posé') + ' au-dessus de l\'ouverture', () => put('items', { id, ...B, lvl: o.lvl, ph: 'neuf', notes: '' }));
}
export const onBearing = o => { const w = wallUnder(o); return !!w && w.k === 'porteur' };

/** Mur qui porte une poutre : son étendue le long de la poutre (t0..t1, 0 = premier appui) et les ouvertures percées dedans. */
export function beamWall(s){const L=beamLen(s);if(L<.05)return null;const ux=(s.b[0]-s.a[0])/L,uy=(s.b[1]-s.a[1])/L,mid=[(s.a[0]+s.b[0])/2,(s.a[1]+s.b[1])/2];
 const along=(a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);return l>.05&&Math.abs(dx/l*uy-dz/l*ux)<.05&&segDist(mid,a,b)<.12};
 const T=p=>(p[0]-s.a[0])*ux+(p[1]-s.a[1])*uy;
 const dw=wallsOf(s.lvl).find(w=>along(w.a,w.b)),sd=!dw&&roomsOf(s.lvl).filter(r=>r.type!=='exterieur').flatMap(r=>rsides(r)).filter(q=>along(q.a,q.b)).sort((p,q)=>q.L-p.L)[0];
 const seg=dw?[dw.a,dw.b]:sd?[sd.a,sd.b]:null,wt=dw?(+dw.t||.07):sd?.12:0;
 const tw0=seg?Math.min(0,T(seg[0]),T(seg[1])):0,tw1=seg?Math.max(L,T(seg[0]),T(seg[1])):L;
 const ops=opens(s.lvl).filter(o=>{const t=T([o.x,o.y]),n=Math.abs((o.x-s.a[0])*uy-(o.y-s.a[1])*ux),par=o.dir==='h'?Math.abs(uy)<.05:Math.abs(ux)<.05;return par&&n<.15&&t>tw0&&t<tw1})
  .map(o=>{const t=T([o.x,o.y]),w=+o.w||.8;return{o,t,t0:t-w/2,t1:t+w/2,top:(+o.sill||0)+(+o.h||2),sill:+o.sill||0}});
 return{L,ux,uy,wt,tw0,tw1,ops,under:ops.filter(u=>u.t>0&&u.t<L)}}
/** Ouvre le mur sous la poutre : un passage entre ses appuis (20 cm de chaque côté), assez bas pour passer sous elle. */
export function openUnder(s){const B=beamWall(s);if(!B||!B.wt)return;const h=Math.abs(B.uy)<.05,v=Math.abs(B.ux)<.05;if(!h&&!v)return;
 const w=r3(Math.max(.5,B.L-.4)),H=+(C.levels[s.lvl]||{}).h||2.5,hh=r3(Math.min(2.04,H-(+s.sz||200)/1000-.05)),id=uid('o');
 const c=[r3((s.a[0]+s.b[0])/2),r3((s.a[1]+s.b[1])/2)];
 commit('Mur ouvert sous la poutre',()=>put('openings',{id,lvl:s.lvl,kind:'passage',dir:h?'h':'v',x:c[0],y:c[1],w,h:hh,sill:0,hinge:0,side:1,cond:'renover',notes:''}))}

// --- déplacement : la poutre entière, ou une de ses extrémités
export function sMove(s, dx, dy) { return s.kind === 'poteau' ? { ...s, x: r3(s.x + dx), y: r3(s.y + dy) } : { ...s, a: [r3(s.a[0] + dx), r3(s.a[1] + dy)], b: [r3(s.b[0] + dx), r3(s.b[1] + dy)] } }
export function sDrag(d, p, u) {
  const o = d.o;
  if (d.end) { const q = wSnap(p, u, o[d.end === 'a' ? 'b' : 'a'], false, null, true); d.r = { ...o, [d.end]: [q.x, q.y] }; return }
  // le point saisi s'accroche (bout de mur, angle) ; le reste suit
  const g = o.kind === 'poteau' ? [o.x, o.y] : o.a, q = wSnap({ x: g[0] + p.x - d.p.x, y: g[1] + p.y - d.p.y }, u, null, false, null, o.kind !== 'poteau');
  d.r = sMove(o, q.x - g[0], q.y - g[1]);
}

const stPh = s => `<p class="note" style="margin:14px 0 6px;font-weight:600;color:var(--ink)">Statut</p><div class="rt phs">${Object.entries(PH_S).map(([k, n]) => `<button data-stph="${k}" class="ph-${k}" aria-pressed="${k === sPh(s)}"${S.ro ? ' disabled' : ''}>${n}</button>`).join('')}</div>`;
export function vStruct(s) {
  const ro = S.ro ? ' disabled' : '';
  const sel = (k, opts, v) => `<select class="f" data-sf="${k}"${ro}>${opts.map(([a, b]) => `<option value="${a}"${String(a) === String(v) ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select>`;
  if (s.kind === 'poteau') return `${back('Plan')}<p class="kick">${esc(lvlName(s.lvl))} · structure</p><h2>${esc(structName(s))}</h2>${issueBox('item',s.id)}${stPh(s)}${wfBlock(s)}
  <div class="fg"><label>Matériau${sel('p', Object.entries(PMAT).map(([k, x]) => [k, x.n]), s.p)}</label>
   <label>Section (${unit()})<input class="f" type="number" step="${ust()}" min="${toU(.05)}" max="${toU(1)}" inputmode="decimal" data-sf="c" value="${toU(+s.c || .2)}"${ro}></label>
   <label class="full">Notes<textarea class="f" data-sf="notes" placeholder="Reprend la poutre du séjour, plot béton en pied…"${ro}>${esc(s.notes || '')}</textarea></label></div>
  <p class="note">Glissez le poteau pour le déplacer ; il s'accroche aux angles et aux murs.</p>
  ${S.ro ? '' : `<button class="del" data-idel="${esc(s.id)}">Supprimer ce poteau</button>`}${wfHist(s)}`;
  const P = PROF[s.p] || PROF.IPN, L = beamLen(s);
  return `${back('Plan')}<p class="kick">${esc(lvlName(s.lvl))} · structure</p><h2>${esc(structName(s))}</h2>${issueBox('item',s.id)}${stPh(s)}${wfBlock(s)}
  <p class="lead">Longueur ${mm(L)} · largeur ${Math.round(beamW(s) * 1000)} mm</p>
  <div class="rt" style="margin-top:14px">${Object.entries(PROF).map(([k, x]) => `<button data-sprof="${k}" aria-pressed="${k === s.p}"${ro}>${esc(x.n)}</button>`).join('')}</div>
  <div class="fg"><label>Hauteur du profil${sel('sz', P.sizes.map(h => [h, h + ' mm']), +s.sz || 200)}</label>
   ${P.metal ? '<span></span>' : `<label>Largeur (mm)<input class="f" type="number" step="10" min="40" max="600" inputmode="numeric" data-sf="bw" value="${+s.bw || P.bw}"${ro}></label>`}
   <label>Longueur (${unit()})<input class="f" type="number" step="${ust()}" min="${toU(.2)}" max="${toU(20)}" inputmode="decimal" data-sf="len" value="${toU(L)}"${ro}></label>
   <label class="full">Notes<textarea class="f" data-sf="notes" placeholder="Ouverture séjour-cuisine, appuis sur sommiers béton, étais pendant la pose…"${ro}>${esc(s.notes || '')}</textarea></label></div>
  ${(()=>{const B=beamWall(s);return B&&B.wt&&!B.under.length&&!S.ro&&(Math.abs(B.ux)<.05||Math.abs(B.uy)<.05)?`<div class="row2" style="margin-top:12px"><button class="b s" data-sopen>Ouvrir le mur sous la poutre</button></div><p class="note">Crée un passage de ${mm(Math.max(.5,B.L-.4))} entre les appuis ; réglez-le ensuite (porte, baie…) dans sa fiche.</p>`:B&&B.under.length?`<p class="kick" style="margin-top:18px">Sous la poutre</p><div class="row2">${B.under.map(u=>`<button class="b s" data-osel="${esc(u.o.id)}">${esc(OK[u.o.kind]?.n||'Ouverture')} · ${mm(+u.o.w||.8)}</button>`).join('')}</div><p class="note">La poutre reprend le mur au-dessus. Touchez l'ouverture pour la régler (ou cliquez une 2<sup>e</sup> fois sur la poutre dans le plan).</p>`:''})()}
  <p class="note" style="color:var(--ink)"><b>À faire valider :</b> le profil d'une poutre se calcule selon la portée et ce qu'elle porte. Faites-le dimensionner par un bureau d'études structure avant d'ouvrir un mur porteur, et prévoyez au moins 20 cm d'appui de chaque côté.</p>
  <p class="note">Glissez la poutre pour la déplacer, ou un rond orange pour régler une extrémité. Elle est dessinée en pointillés car elle passe au-dessus du plan de coupe.</p>
  ${S.ro ? '' : `<button class="del" data-idel="${esc(s.id)}">Supprimer cette poutre</button>`}${wfHist(s)}`;
}

export function init() {
  document.addEventListener('click', e => {
    const iv = e.target.closest('[data-iview]');
    if (iv && C.items[iv.dataset.iview]) { S.selO = null; S.sel = null; S.selW = null; S.v = { k: 'item', id: iv.dataset.iview }; import('./panels').then(m => m.sheet()); import('./plan').then(m => m.drawPlan()); return }
    const os = e.target.closest('[data-osel]');
    if (os && C.openings[os.dataset.osel]) { S.sel = null; S.selW = null; S.selO = os.dataset.osel; S.oview = null; S.v = { k: 'open', id: os.dataset.osel }; import('./panels').then(m => m.sheet()); import('./plan').then(m => m.drawPlan()); return }
    const b = e.target.closest('[data-sprof],[data-skind],[data-ipnover],[data-sopen],[data-stph]'); if (!b || S.ro) return; const d = b.dataset;
    if (d.stph) { const s = S.v.k === 'item' && C.items[S.v.id]; if (!s || sPh(s) === d.stph && s.ph) return; commit(structName(s) + ' : ' + PH_S[d.stph].toLowerCase(), () => put('items', { ...s, ph: d.stph })); if (!inState(d.stph)) { S.v = { k: 'home' }; toast(d.stph === 'neuf' ? 'À poser : visible en rouge en mode Projet' : 'À déposer : visible en jaune en mode Projet', true) } import('./panels').then(m => m.sheet()); import('./plan').then(m => m.drawPlan()); return }
    if (d.skind) { S.structKind = d.skind; V.sc = null; import('./tools').then(m => m.toolsUI()); import('./plan').then(m => m.drawPlan()); return }
    if (d.sopen !== undefined) { const s = C.items[S.v.id]; if (s) openUnder(s); return }
    if (d.ipnover) { const o = C.openings[d.ipnover]; if (o) beamOver(o, d.bp || 'IPN'); return }
    const s = S.v.k === 'item' && C.items[S.v.id]; if (!s || s.kind !== 'poutre') return;
    if (d.sprof && d.sprof !== s.p) { const P = PROF[d.sprof], sz = P.sizes.includes(+s.sz) ? +s.sz : P.sizes.reduce((a, x) => Math.abs(x - (+s.sz || 200)) < Math.abs(a - (+s.sz || 200)) ? x : a); commit('Profil modifié', () => put('items', { ...s, p: d.sprof, sz, bw: P.bw || s.bw || 0 })) }
  });
  document.addEventListener('change', e => {
    const el = e.target, k = el.dataset && el.dataset.sf; if (!k || S.ro || S.v.k !== 'item') return; const s = C.items[S.v.id]; if (!s) return;
    let n = { ...s };
    if (k === 'len') { const v = fromU(el.value), L = beamLen(s); if (!(v > .2) || !L) return; n.b = [r3(s.a[0] + (s.b[0] - s.a[0]) / L * v), r3(s.a[1] + (s.b[1] - s.a[1]) / L * v)]; const no = beamRule(n); if (no) { toast(no, false); import('./panels').then(m => m.sheet()); return } }
    else if (k === 'c') { const v = fromU(el.value); if (!(v > .04)) return; n.c = r3(Math.min(1, v)) }
    else if (k === 'sz' || k === 'bw') n[k] = Math.max(40, Math.round(+el.value || 0));
    else n[k] = el.value;
    commit(k === 'notes' ? '' : 'Élément modifié', () => put('items', n));
  });
}
