// @ts-nocheck
/* Panneau « Toiture » : réglages d'un toit et d'une fenêtre de toit, chargé à l'ouverture du plan de toiture (roofui.ts).
   Chaque curseur a son champ : on y tape la valeur exacte, les deux se suivent en direct. Une valeur impossible est
   refusée avec la raison, jamais corrigée en silence (demande d'Oscar, 2026-12-25). */
import { S, esc, levels, toU, unit, ust } from './state';
import { PH_COL, phase, pillL } from './phase';
import { RMATS, RTEI, RSHUT, RTYPES, RWIN, ROOFLIVE, atticH, baseZ, fromPan, matCol, panAt, porteur, roofCfg, roofDrawn, roofGeom, roofSecs, roofTeis, rwColIn, secMatP, toPan, winDims, winLabel, winMove, winPos } from './roof';
import { basPan, contourMaison, milieuCourant } from './toit-contour';
import { polyArea } from './geom';
import { OCOL, OGLZ, OMAT } from './openings';
import { champTip, tip } from './gloss';
import { crumb } from './panels';
import { askLen, lenCheck, refuse } from './saisie';
import { baseZ0, both, dirOf, editable, etat, hidden, plan, saveR, saveSecs, secById, secLine, sheet } from './roofui';

const WPH = { garde: 'Existante', neuf: 'À créer', demol: 'À supprimer' };
/** « Au milieu » ou « 1,20 m vers le haut du plan ». */
const ridTxt = (f, W, d) => { const e = (f - .5) * W; return Math.abs(e) < .03 ? 'au milieu' : `${Math.abs(e).toFixed(2).replace('.', ',')} m vers ${d === 'x' ? (e < 0 ? 'le haut du plan' : 'le bas du plan') : (e < 0 ? 'la gauche' : 'la droite')}` };
const fz = v => (+v).toFixed(2).replace('.', ',') + ' m';
const SPH = { garde: 'Existant', neuf: 'À créer', demol: 'À supprimer' };
// ------------------------------------------------------------------ panneau
const TY = () => Object.entries(RTYPES);
/** Champ de longueur dans l'unité choisie. */
const lin = (attrs, v, mn = 0) => `<span class="uin"><input class="f" type="number" inputmode="decimal" step="${ust()}" min="${toU(mn)}" ${attrs} value="${toU(v)}"><i>${unit()}</i></span>`;
/** Réglages d'une fenêtre de toit : taille du commerce ou sur mesure, position cotée sur le pan. */
function winEd(w) {
  const G = roofGeom(), P = G && winPos(G, w), [cw, ch] = winDims(w);
  const sizes = [...Object.keys(RWIN).map(k => ['sz:' + k, k.replace('x', ' × ') + ' cm']), ['sz:sur', 'Sur mesure']];
  return `<div class="rse"><div class="rseh"><b>Fenêtre de toit ${winLabel(w)} cm</b><button class="lnk" data-rwsel>Fermer</button></div>
  <div class="pills">${pillL('Taille', 'rfw', sizes, 'sz:' + (w.sz || '78x98'))}</div>
  ${w.sz === 'sur' ? `<div class="fg"><label>Largeur${lin('data-rfwn="cw"', cw, .3)}</label><label>Hauteur (le long de la pente)${lin('data-rfwn="ch"', ch, .3)}</label></div>` : '<p class="note" style="margin:0 0 8px">Tailles courantes des fenêtres de toit (largeur × hauteur, en cm). Pour une autre taille, choisissez « Sur mesure ».</p>'}
  <p class="ntl" style="margin-top:10px">Menuiserie</p>
  <div class="pills">${pillL('Matériau', 'rfw', Object.entries(OMAT).map(([k, n]) => ['mat:' + k, n]), 'mat:' + (w.mat || ''))}${pillL('Vitrage', 'rfw', Object.entries(OGLZ).map(([k, n]) => ['glz:' + k, n]), 'glz:' + (w.glz || ''))}</div>
  <div class="pills">${pillL('Teinte intérieure', 'rfw', [['col:', 'Selon le matériau (' + ((OCOL.find(c => c[0] === rwColIn({ ...w, col: '' })) || [])[1] || '') + ')'], ...OCOL.map(c => ['col:' + c[0], c[1], c[2]])], 'col:' + (w.col || ''))}${pillL('Habillage extérieur', 'rfw', [['colE:', 'Gris terre d\'ombre (standard)'], ...OCOL.map(c => ['colE:' + c[0], c[1], c[2]])], 'colE:' + (w.colE || ''))}</div>
  <div class="pills">${pillL('Occultation', 'rfw', Object.entries(RSHUT).map(([k, n]) => ['shut:' + k, n]), 'shut:' + (w.shut || ''))}${w.shut && w.shut !== 'aucun' ? pillL('Teinte', 'rfw', [['colV:', 'Comme l\'habillage'], ...OCOL.map(c => ['colV:' + c[0], c[1], c[2]])], 'colV:' + (w.colV || '')) : ''}</div>
  ${P ? `<p class="ntl" style="margin-top:10px">Position sur le pan <small>(vraie grandeur, le long du toit)</small></p>
  <div class="fg">${champTip('egout', `<label>Depuis l'égout${lin('data-rfwp="eave"', P.eave)}</label>`)}${champTip('faitage', `<label>Jusqu'au faîtage${lin('data-rfwp="ridge"', P.ridge)}</label>`)}
  ${champTip('rive', `<label>Depuis la rive gauche${lin('data-rfwp="left"', P.left)}</label>`)}<label>Depuis la rive droite${lin('data-rfwp="right"', P.right)}</label></div>
  <p class="note" style="margin:4px 0 8px">Gauche et droite vues de face, depuis le bas de la pente. L'égout est le bord bas du toit, débord compris. Les cotes s'affichent sur le plan.</p>` : ''}
  <div class="pills">${pillL('État', 'rfw', Object.entries(WPH).map(([k, n]) => ['ph:' + k, n, PH_COL[k]]), 'ph:' + (w.ph || 'garde'))}</div><button class="lnk dz" data-rfwdel>Supprimer cette fenêtre de toit</button></div>`;
}
// ------------------------------------------------------------------ valeurs réglables d'un toit
const virg = v => String(v).replace('.', ',');
const place = f => Math.max(.15, Math.min(.85, f));
/** Axe en travers du faîtage : « x » ou « y ». */
const trav = s => dirOf(s) === 'x' ? 'y' : 'x';
const large = s => { const k = trav(s); return s[k + 1] - s[k + 0] };
const ridDe = s => s.rid != null && s.rid !== '' ? +s.rid : .5;
const base = s => { const za = Math.round(baseZ(s) * 1000) / 1000; return { za, z: s.zb != null && s.zb !== '' ? +s.zb : za } };
const suitVrai = s => s.type === '2p' && !!s.suit;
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
/** Les valeurs d'un toit : nom, valeur, limites, et ce qu'elle change. */
function valeur(k, s) {
  if (k === 'pente') return { n: 'Pente', v: +s.pente, lo: 3, hi: 75, deg: 1, set: v => ({ pente: v }) };
  if (k === 'deb') return { n: 'Débord', v: +s.deb || 0, lo: 0, hi: 2, set: v => ({ deb: v }) };
  if (k === 'rid') { const W = large(s); return { n: 'Faîtage', v: W * ridDe(s), lo: W * .15, hi: W * .85, set: v => ({ rid: Math.round(place(v / W) * 1e6) / 1e6 }) } }
  const { za, z } = base(s), lo = Math.max(.5, za - 3), hi = za + 4;
  if (k === 'zb') return { n: 'Base du toit', v: z, lo, hi, set: v => ({ zb: v }) };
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
/** Un curseur et son champ. min, max, pas, v : ceux du curseur. */
const regle = (k, s, titre, min, max, pas, v) => { const V = valeur(k, s); return `<div class="rfr"><span>${titre}</span><div class="rfv"><input type="range" aria-label="${V.n}" min="${min}" max="${max}" step="${pas}" value="${v}" data-rss="${k}"${S.ro ? ' disabled' : ''}>${champ(k, V)}</div></div>` };
function reglages(s) {
  if (s.type === 'plat') return ''; const suit = suitVrai(s), { za, z } = base(s), fixe = s.zb != null && s.zb !== '', ro = S.ro, z5 = Math.round(za * 20) / 20; let o = '';
  if (s.type === '2p') { const f = ridDe(s); o += regle('rid', s, `Faîtage, depuis ${trav(s) === 'y' ? 'le haut du plan' : 'la gauche'} <b data-rfl="rid">${ridTxt(f, large(s), dirOf(s))}</b>`, .15, .85, .01, f) }
  o += regle('pente', s, s.type === '2p' && !suit && Math.abs(ridDe(s) - .5) > .005 ? 'Pente du côté court' : 'Pente', 3, 75, 1, s.pente);
  o += regle('deb', s, 'Débord', 0, Math.max(1, +s.deb || 0), .05, s.deb);
  o += regle('zb', s, `Base du toit ${fixe ? ro ? '' : '<button class="lnk" data-rszauto>Automatique</button>' : '<small>automatique</small>'}`, Math.max(.5, z5 - 3).toFixed(2), (z5 + 4).toFixed(2), .05, z);
  o += `<p class="note" style="margin:-4px 0 0">${suit ? 'Hauteur du mur le plus éloigné du faîtage, depuis le sol du rez-de-chaussée. Les autres murs montent jusqu\'au toit.' : 'Hauteur des murs sous ce toit, depuis le sol du rez-de-chaussée. Montez-la pour un volume plus haut que le reste (longère, grange) : le mur qui dépasse se dessine sur les façades.'}</p>`;
  if (suit && z < za - .02) o += `<p class="insw">Ce toit descend sous le haut des murs (${fz(za)}) : à vérifier sur place.</p>`;
  const G = suit && geom(s), L = G ? basDe(G) : [];
  if (L.length) o += `<p class="ntl" style="margin-top:12px">Hauteur du bas du toit</p><p class="note" style="margin:0 0 4px">Tapez celle que vous avez mesurée : tout le toit monte ou descend avec elle, la pente ne change pas.</p>` + L.map((b, i) => { const n = `${COTES[G.along ? 1 : 0][b.c]}, à ${fz(b.d)} du faîtage`, V = valeur('bas' + i, s); return `<div class="rfr rfb"><span>${n[0].toUpperCase() + n.slice(1)}</span>${champ('bas' + i, V, 'Bas du toit ' + n)}</div>` }).join('');
  return o;
}
/** Un curseur ou un champ a bougé : les autres suivent, sauf celui qu'on tient. */
function suivent(el) {
  const s = secById(etat().SELS); if (!s) return;
  document.querySelectorAll('#sc [data-rsv]').forEach(e => { const V = e !== el && valeur(e.dataset.rsv, s); if (V) e.value = ecrit(V) });
  document.querySelectorAll('#sc [data-rss]').forEach(e => { if (e === el) return; const k = e.dataset.rss, v = k === 'rid' ? ridDe(s) : k === 'zb' ? base(s).z : +s[k]; if (+e.max < v && k === 'deb') e.max = v; e.value = v });
  const l = document.querySelector('[data-rfl="rid"]'); if (l) l.textContent = ridTxt(ridDe(s), large(s), dirOf(s));
}

// ------------------------------------------------------------------ toit qui suit la maison
const contour = s => { const l = porteur(s); return l ? contourMaison(l.id, s) : [] };
/** Surface de vide couverte par un toit rectangulaire (m²). */
const vide = s => { const M = contour(s); return M.length ? (s.x1 - s.x0) * (s.y1 - s.y0) - M.reduce((a, P) => a + polyArea(P), 0) : 0 };
/** Faîtage au milieu de la profondeur la plus courante de la maison. */
export function auMilieu(s) {
  if (!suitVrai(s)) return {}; const M = contour(s), k = trav(s), c = M.length ? milieuCourant(M, k === 'y' ? 1 : 0) : null;
  return c == null ? {} : { rid: Math.round(place((c - s[k + 0]) / large(s)) * 1e6) / 1e6 };
}
/** Le toit suit la forme de la maison, ou redevient un rectangle. Ses fenêtres restent où elles sont sur le plan. */
export function suivre(id, oui) {
  const s0 = secById(id); if (!s0) return; const G0 = roofGeom(), s = { ...s0, dir: dirOf(s0), suit: oui ? '1' : '', rid: '' }; Object.assign(s, auMilieu(s));
  const secs = editable().map(x => x.id === id ? s : x); let G; ROOFLIVE.secs = secs; try { G = roofGeom() } finally { ROOFLIVE.secs = null }
  const win = roofCfg().win.map(w => {
    const pn = (w.r || 'main') === id && G0?.pans.find(p => p.r === id && p.li === w.pan); if (!pn) return w;
    const c = fromPan(pn, w.u, w.v), n = panAt({ pans: G.pans.filter(p => p.r === id) }, c[0], c[1]); if (!n) return w;
    const [u, v] = toPan(n, c[0], c[1]); return { ...w, r: id, pan: n.li, u: Math.round(u * 1000) / 1000, v: Math.round(v * 1000) / 1000 };
  });
  saveR({ secs, win }, oui ? 'Le toit suit la maison' : 'Toit rectangulaire'); both();
}
/** Hauteurs écrites sur le plan : chaque bas de toit et le faîtage. */
export function hauteurs(G, u) {
  let o = ''; const f = 12 * u, txt = (x, y, t, v) => `<text transform="translate(${x} ${y})${v ? ' rotate(-90)' : ''}" y="${f * .35}" font-size="${f}" font-weight="700" text-anchor="middle" fill="#1d4fb8" paint-order="stroke" stroke="#fff" stroke-opacity=".92" stroke-width="${4 * u}">${t}</text>`;
  for (const { G: P } of G.parts) {
    if (!P.suit) continue; const k = P.along ? 1 : 0;
    for (const b of basDe(P)) { const t = 'bas du toit ' + fz(b.z); if (b.l < t.length * f * .5) continue; const m = [(b.s[0][0] + b.s[1][0]) / 2 + b.pn.D[0] * 12 * u, (b.s[0][1] + b.s[1][1]) / 2 + b.pn.D[1] * 12 * u]; o += txt(...m, t, !k) }
    const R = P.pans.flatMap(pn => pn.P.filter(p => Math.abs(p[k] - P.bm) < 1e-3).map(p => p[1 - k])); if (!R.length) continue;
    const t = 'faîtage ' + fz(P.ridge), a = Math.min(...R) + t.length * f * .3 + 10 * u, c = P.bm - 11 * u; o += k ? txt(a, c, t) : txt(c, a, t, 1);
  }
  return `<g pointer-events="none" data-hauteurs="1">${o}</g>`;
}

export const LOW = { auto: ['Automatique (adossé)', 'auto', false], n: ['En haut du plan', 'x', false], s: ['En bas du plan', 'x', true], w: ['À gauche', 'y', false], e: ['À droite', 'y', true] };
const lowOf = x => (x.dir || 'auto') === 'auto' ? 'auto' : x.dir === 'x' ? (x.flip ? 's' : 'n') : (x.flip ? 'e' : 'w');
export function vue() {
  const { ADD, SEL, SELS, FROM } = etat(), ro = S.ro, SC = roofSecs(), s = SELS && SC.find(x => x.id === SELS), w = SEL && roofCfg().win.find(x => x.id === SEL), mats = Object.entries(RMATS).filter(([k, v]) => !v[2] || (s && (s.mat === k || s.matP === k))).map(([k, [n, h]]) => [k, n, h]), teis = (k, key, none) => roofTeis(k).length ? pillL(key === 'tei' ? 'Teinte' : 'Teinte après travaux', 'rsf', [[key + ':', none], ...roofTeis(k).map(t => [key + ':' + t, RTEI[t][0], RTEI[t][1]])], key + ':' + ((s && s[key]) || '')) : '', pj = phase() === 'projet';
  const row = x => `<button class="rsr${x.id === SELS ? ' on' : ''}" data-rsel="${esc(x.id)}"><i style="background:${matCol(x.mat, x.tei)}"></i><span><b>${esc(x.n || 'Toit')}</b><small>${esc(secLine(x))}</small></span>${x.ph !== 'garde' ? `<em style="--c:${PH_COL[x.ph]}">${SPH[x.ph]}</em>` : ''}</button>`;
  let ed = '';
  if (s) {
    const f = (k, v) => `${k}:${v}`;
    ed = `<div class="rse"><div class="rseh"><input class="f" data-rsn value="${esc(s.n || '')}" placeholder="Nom du toit (ex. : aile nord)" aria-label="Nom du toit"${ro ? ' disabled' : ''}><button class="lnk" data-rsel="">Fermer</button></div>
    <div class="pills">${pillL('Forme', 'rsf', TY().map(([k, n]) => [f('type', k), n]), f('type', s.type))}
    ${s.type === '2p' ? pillL('Faîtage' + tip('faitage'), 'rsf', [['dir:auto', 'Dans la longueur'], ['dir:x', 'Gauche – droite'], ['dir:y', 'Haut – bas']], f('dir', s.dir || 'auto')) + pillL('Contour', 'rsf', [['suit:1', 'Suit la maison'], ['suit:', 'Rectangle']], f('suit', s.suit || '')) : ''}
    ${s.type === '1p' ? pillL('Bas de la pente', 'rsf', Object.entries(LOW).map(([k, [n]]) => [f('low', k), n]), f('low', lowOf(s))) : ''}
    ${pillL('État', 'rsf', Object.entries(SPH).map(([k, n]) => [f('ph', k), n, PH_COL[k]]), f('ph', s.ph || 'garde'))}</div>
    ${reglages(s)}
    <div class="pills">${s.ph === 'neuf' ? pillL('Couverture', 'rsf', mats.map(([k, n, h]) => [f('mat', k), n, h]), f('mat', s.mat)) + teis(s.mat, 'tei', 'Non précisée') : pillL('Couverture existante', 'rsf', mats.map(([k, n, h]) => [f('mat', k), n, h]), f('mat', s.mat)) + teis(s.mat, 'tei', 'Non précisée') + pillL('Après travaux', 'rsf', [['matP:', 'Inchangée'], ...mats.map(([k, n, h]) => [f('matP', k), n, h])], f('matP', s.matP || '')) + teis(secMatP(s), 'teiP', s.matP && s.matP !== s.mat ? 'Non précisée' : 'Inchangée')}</div>
    ${RMATS[s.mat]?.[2] ? '<p class="note" style="margin:4px 0 0">Précisez la forme de la tuile (plate, canal, romane, mécanique…) : c\'est ce que la mairie demande.</p>' : ''}
    ${ro ? '' : `<button class="lnk dz" data-rsdel>${pj && s.ph === 'garde' ? 'Démolir ce toit' : 'Supprimer ce toit'}</button>`}</div>`;
  }
  const wed = w && !ro ? winEd(w) : '';
  // un toit rectangulaire posé sur une maison qui ne l'est pas : proposé une fois, jamais appliqué d'office
  const tr = ro ? null : (s ? [s] : SC.filter(x => x.ph !== hidden())).find(x => x.type === '2p' && x.suit === undefined && vide(x) > 1);
  const trop = tr ? `<div class="rse" data-trop><div class="rseh"><b>Ce toit dépasse de la maison</b></div><p class="note" style="margin:0 0 8px">Il couvre ${Math.round(vide(tr))} m² où il n\'y a pas de maison dessous. Il peut suivre sa forme : un seul faîtage, une seule pente, et chaque pan descend jusqu\'au mur.</p><button class="b p" data-rsuit="${esc(tr.id)}">Suivre la forme de la maison</button></div>` : '';
  const G = roofGeom(), noAttic = !ro && G && G.top - G.th - baseZ0() > 1.2 && !levels().some(l => atticH(l) != null);
  return `${crumb(FROM ? 'Dossier' : 'Plan', 'Toiture')}<p class="kick">Plan · ${pj ? 'après travaux' : 'aujourd\'hui'}</p><h2>Toiture</h2>
  <p class="lead">Dessinez un toit pour chaque partie de la maison (corps principal, aile, extension), avec sa forme et sa pente. Les façades, la coupe, la 3D et le dossier de mairie suivent.</p>
  ${trop}
  ${noAttic ? `<div class="rse"><div class="rseh"><b>Combles</b></div><p class="note" style="margin:0 0 8px">Sous ce toit, il y a ${fz(G.top - G.th - baseZ0())} au faîtage. Créez le niveau des combles : hauteurs et surfaces de plus de 1,80 m seront calculées d'après la toiture.</p><button class="b p" data-rattic>Créer les combles</button></div>` : ''}
  ${wed}${ed}
  <p class="ntl" style="margin-top:16px">Toits de la maison</p><div class="rsl">${SC.filter(x => x.ph !== hidden()).map(row).join('')}</div>
  ${ro ? '' : `<div class="insb"><button class="b${ADD === 'sec' ? ' p' : ''}" data-radd="sec">+ Toit</button><button class="b${ADD === 'win' ? ' p' : ''}" data-radd="win">+ Fenêtre de toit</button></div>`}
  <p class="note">${roofDrawn() ? 'Pour une maison en L ou une avancée, dessinez un toit par aile : ils se croisent comme dans la réalité.' : 'Toits déduits de la maison (corps principal et extensions). Modifiez-les librement.'}${pj ? '' : ' Choisissez « Après travaux » pour dessiner les toits à créer.'}</p>
  ${roofDrawn() && !ro ? '<button class="lnk" data-rreset>Revenir aux toits déduits de la maison</button>' : ''}`;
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
  if (rss) essaie({ [rss]: +e.target.value });
  else { const V = posee(rsv, id), r = V && lire(V, e.target.value); if (!r || r.txt) return; essaie(V.set(r.v)) }
  suivent(e.target);
});
document.addEventListener('change', e => {
  const el = e.target, d = el.dataset || {}, { SEL, SELS } = etat(); if (S.ro) return;
  if (d.rss && SELS) { garde({ [d.rss]: +el.value }); return }
  if (d.rsv && SELS) {
    const V = posee(d.rsv, SELS); if (!V) return; const r = lire(V, el.value); if (!r.txt) { garde(V.set(r.v)); return }
    ROOFLIVE.secs = null; plan(); suivent(el); refuse(el, r.txt, r.fix); return;
  }
  if ((d.rfwn || d.rfwp) && SEL) {
    const W = roofCfg().win, w = W.find(x => x.id === SEL), G = roofGeom(), P = w && winPos(G, w); if (!w) return; let patch;
    if (d.rfwn) { const v = askLen(el, d.rfwn === 'cw' ? 'Largeur' : 'Hauteur', .3, 2.5); if (v == null) return; patch = { [d.rfwn]: v } }
    else { if (!P) { sheet(); return } const v = askLen(el, { eave: 'Distance à l\'égout', ridge: 'Distance au faîtage', left: 'Distance à la rive gauche', right: 'Distance à la rive droite' }[d.rfwp], 0, Math.max(0, /eave|ridge/.test(d.rfwp) ? P.eave + P.ridge : P.left + P.right)); if (v == null) return; patch = winMove(G, w, d.rfwp, v) }
    saveR({ win: W.map(x => x.id === SEL ? { ...x, ...patch } : x) }, d.rfwn ? 'Fenêtre de toit sur mesure' : 'Fenêtre de toit placée'); both();
  }
});
// champ quitté sans rien valider (valeur retapée à l'identique) : l'aperçu s'efface
document.addEventListener('focusout', e => { if ((e.target.dataset?.rsv || e.target.dataset?.rss) && ROOFLIVE.secs) { ROOFLIVE.secs = null; plan(); suivent(null) } });
document.addEventListener('click', e => { const b = e.target.closest('[data-rsuit]'); if (b && !S.ro) suivre(b.dataset.rsuit, true) });
