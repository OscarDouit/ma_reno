// @ts-nocheck
/* Éditeur de toiture (onglet Dossier) et dessin du plan de toiture.
   - forme, sens du faîtage, pente, débord, couverture existante / projetée ;
   - fenêtres de toit posées sur une vue de dessus : « Ajouter » puis toucher un pan, glisser pour déplacer,
     toucher pour choisir la taille et l'état (existante, à créer, à supprimer). */
import { S, esc, meta, uid } from './state';
import { commit, put } from './save';
import { PH_COL, pill, pillL } from './phase';
import { RMATS, RTYPES, RWIN, annCfg, panAt, roofCfg, roofChanges, roofGeom, toPan, winCorners } from './roof';

const saveR = (v, msg = '') => { const M = meta(); commit(msg, () => put('meta', { ...M, id: 'house', roof: { ...(M.roof || {}), ...v } })) };
const WPH = { garde: 'Existante', neuf: 'À créer', demol: 'À supprimer' };
let ADD = false, SEL = null;
/** L'éditeur montre la toiture après travaux (extensions comprises). */
const GP = () => { const o = S.phase; S.phase = 'projet'; try { return roofGeom() } finally { S.phase = o } };
const saveA = (key, v) => { const M = meta(), R = M.roof || {}; commit('Toit d\'extension', () => put('meta', { ...M, id: 'house', roof: { ...R, ann: { ...(R.ann || {}), [key]: { ...((R.ann || {})[key] || {}), ...v } } } })) };
const ATYPES = { '1p': '1 pan adossé', '2p': '2 pans', '4p': '4 pans', plat: 'Toit plat' };
const nid = () => uid('rw');
const sheet = () => import('./panels').then(m => m.sheet());

/** Résumé d'une ligne. */
export function roofSummary(c = roofCfg()) {
  const n = c.win.length, ch = roofChanges(), m = RMATS[c.mat]?.[0] || '';
  return [RTYPES[c.type], c.type !== 'plat' ? c.pente + '°' : '', m.toLowerCase() + (c.matP && c.matP !== c.mat ? ' → ' + (RMATS[c.matP]?.[0] || '').toLowerCase() : ''), n ? `${n} fenêtre${n > 1 ? 's' : ''} de toit${ch.neuf.length ? ` (${ch.neuf.length} à créer)` : ''}` : ''].filter(Boolean).join(' · ');
}

/** Vue de dessus de la toiture, en mètres du plan. mode 'edit' : toutes les fenêtres avec leur état. */
export function roofTop(G, wins, q, mode = 'print') {
  let o = '';
  const path = P => 'M' + P.map(p => p[0] + ' ' + p[1]).join('L') + 'Z';
  for (const pn of G.pans) o += `<path d="${path(pn.P)}" fill="${mode === 'edit' ? '#eceae4' : '#f1f1f1'}" stroke="#000" stroke-width="${.5 * q}" data-pan="${pn.i}"/>`;
  // flèches de pente
  for (const pn of G.pans) { if (!pn.deg) continue;
    const c = pn.P.reduce((a, p) => [a[0] + p[0] / pn.P.length, a[1] + p[1] / pn.P.length], [0, 0]), L = 1.1, dx = -pn.D[0], dy = -pn.D[1], b = [c[0] + dx * L, c[1] + dy * L], a0 = [c[0] - dx * L * .3, c[1] - dy * L * .3];
    o += `<line x1="${a0[0]}" y1="${a0[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#000" stroke-width="${.3 * q}"/><path d="M${b[0] + dx * .25} ${b[1] + dy * .25}L${b[0] - dy * .14} ${b[1] + dx * .14}L${b[0] + dy * .14} ${b[1] - dx * .14}Z" fill="#000"/>`;
    o += `<text x="${a0[0] - dy * .35}" y="${a0[1] + dx * .35 + .12}" font-family="Helvetica, Arial, sans-serif" font-size="${2.8 * q}" text-anchor="middle">${pn.deg}°</text>`;
  }
  for (const w of wins) {
    const cs = winCorners(G, w); if (!cs) continue;
    const col = mode === 'edit' ? (PH_COL[w.ph || 'garde'] || '#888') : '#9aa4ae', sel = mode === 'edit' && SEL === w.id;
    o += `<path d="${path(cs)}" fill="${col}" fill-opacity=".9" stroke="${sel ? '#ff5b1f' : '#000'}" stroke-width="${(sel ? 1.2 : .4) * q}"${w.ph === 'demol' ? ` stroke-dasharray="${1.2 * q} ${.8 * q}"` : ''}${mode === 'edit' ? ` data-rwin="${w.id}" style="cursor:grab"` : ''}/>`;
    if (mode !== 'edit') { const c = cs.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]); o += `<text x="${c[0]}" y="${c[1] - .7}" font-family="Helvetica, Arial, sans-serif" font-size="${2.6 * q}" text-anchor="middle">${(w.sz || '78x98').replace('x', '×')}${w.ph === 'neuf' ? ' créée' : w.ph === 'demol' ? ' à supprimer' : ''}</text>` }
  }
  return o;
}

/** Réglages du toit d'une extension. */
function annRow(p, ro, mats) {
  const a = p.a, c = annCfg(a.key), k = a.key;
  return `<div class="rfa"><div class="ntgh"><b>${esc(a.name)}</b><em class="ntst ${a.neuf ? '' : 'remplace'}">${a.neuf ? 'extension à créer' : 'existante'}</em></div>
  <div class="pills">${pillL('Forme', 'rfa', Object.entries(ATYPES).map(([t, n]) => [k + '|type|' + t, n]), k + '|type|' + c.type)}
  ${a.neuf ? pillL('Couverture', 'rfa', mats.map(([m, n, h]) => [k + '|mat|' + m, n, h]), k + '|mat|' + c.mat) : pillL('Couverture existante', 'rfa', mats.map(([m, n, h]) => [k + '|mat|' + m, n, h]), k + '|mat|' + c.mat) + pillL('Après travaux', 'rfa', [[k + '|matP|', 'Inchangée'], ...mats.map(([m, n, h]) => [k + '|matP|' + m, n, h])], k + '|matP|' + (c.matP || ''))}</div>
  ${c.type !== 'plat' ? `<label class="rfr"><span>Pente <b data-rfl="a-${esc(k)}">${c.pente}°</b></span><input type="range" min="3" max="60" step="1" value="${c.pente}" data-rfas="${esc(k)}"${ro ? ' disabled' : ''}></label>` : ''}
  ${c.type === '1p' && !a.adj ? `<button class="b" data-rfaflip="${esc(k)}"${ro ? ' disabled' : ''}>Inverser la pente</button>` : ''}</div>`;
}
export function vRoof() {
  const G = GP(); if (!G) return '';
  const c = roofCfg(), ro = S.ro, wins = c.win, sel = wins.find(w => w.id === SEL), b = G.box, m = 1.2, vb = [b.x0 - m, b.y0 - m, b.x1 - b.x0 + 2 * m, b.y1 - b.y0 + 2 * m], q = Math.max(vb[2], vb[3]) / 90;
  const mats = Object.entries(RMATS).map(([k, [n, h]]) => [k, n, h]);
  return `<details class="rfd"${ADD || SEL ? ' open' : ''}><summary><b>Toiture</b><span>${esc(roofSummary(c))}</span></summary>
  <div class="pills rfp">${pillL('Forme', 'rfc', Object.entries(RTYPES).map(([k, n]) => ['type:' + k, n]), 'type:' + c.type)}
  ${c.type !== '4p' ? pillL(c.type === '1p' ? 'Pente vers' : 'Faîtage', 'rfc', c.type === '1p' ? [['dir:auto', 'Automatique'], ['dir:x', 'Haut / bas du plan'], ['dir:y', 'Gauche / droite']] : [['dir:auto', 'Dans la longueur'], ['dir:x', 'Gauche – droite'], ['dir:y', 'Haut – bas']], 'dir:' + c.dir) : ''}
  ${c.type === '1p' ? `<button class="b" data-rflip${ro ? ' disabled' : ''}>Inverser la pente</button>` : ''}</div>
  ${c.type !== 'plat' ? `<label class="rfr"><span>Pente <b data-rfl="pente">${c.pente}°</b></span><input type="range" min="5" max="60" step="1" value="${c.pente}" data-rfs="pente"${ro ? ' disabled' : ''}></label>
  <label class="rfr"><span>Débord de toit <b data-rfl="deb">${String(c.deb).replace('.', ',')} m</b></span><input type="range" min="0" max="1" step=".05" value="${c.deb}" data-rfs="deb"${ro ? ' disabled' : ''}></label>` : ''}
  <div class="pills rfp">${pillL('Couverture existante', 'rfc', mats.map(([k, n, h]) => ['mat:' + k, n, h]), 'mat:' + c.mat)}${pillL('Après travaux', 'rfc', [['matP:', 'Inchangée'], ...mats.map(([k, n, h]) => ['matP:' + k, n, h])], 'matP:' + (c.matP || ''))}</div>
  ${G.parts.length > 1 ? `<p class="ntl" style="margin-top:12px">Toits des extensions</p><div class="ntgs">${G.parts.slice(1).map(p => annRow(p, ro, mats)).join('')}</div>` : ''}
  <p class="ntl" style="margin-top:12px">Fenêtres de toit</p>
  <svg class="rfmap${ADD ? ' add' : ''}" data-rfmap viewBox="${vb.join(' ')}">${roofTop(G, wins, q, 'edit')}</svg>
  ${ro ? '' : `<div class="insb"><button class="b${ADD ? ' p' : ''}" data-rfadd>${ADD ? 'Touchez un pan pour la poser…' : '+ Fenêtre de toit'}</button>${ADD ? '<button class="lnk" data-rfadd>Annuler</button>' : ''}</div>`}
  ${sel && !ro ? `<div class="rfw"><div class="pills">${pillL('Taille', 'rfw', Object.keys(RWIN).map(k => ['sz:' + k, k.replace('x', ' × ') + ' cm']), 'sz:' + (sel.sz || '78x98'))}${pillL('État', 'rfw', Object.entries(WPH).map(([k, n]) => ['ph:' + k, n, PH_COL[k]]), 'ph:' + (sel.ph || 'garde'))}</div><button class="lnk" data-rfwdel>Supprimer cette fenêtre de toit</button></div>` : ''}
  <p class="note">${wins.length ? 'Glissez une fenêtre pour la déplacer, touchez-la pour choisir sa taille et son état.' : 'Les fenêtres de toit (Velux…) se voient sur les façades, la coupe, la 3D et le plan de toiture du dossier.'}</p></details>`;
}

export function init() {
  document.addEventListener('click', e => {
    if (S.ro) return;
    const p = e.target.closest('[data-rfc]'); if (p && !p.matches('.pill')) { const [k, v] = p.dataset.rfc.split(':'), pe = roofCfg().pente; saveR({ [k]: v, ...(k === 'type' && v === '1p' && pe > 25 ? { pente: 15 } : k === 'type' && ['2p', '4p'].includes(v) && pe < 25 ? { pente: 40 } : {}) }); if (k === 'type') SEL = null; sheet(); return }
    const an = e.target.closest('[data-rfa]'); if (an && !an.matches('.pill')) { const [k, f, v] = an.dataset.rfa.split('|'); saveA(k, { [f]: v, ...(f === 'type' && v === '1p' ? { pente: 15 } : f === 'type' && v !== 'plat' && annCfg(k).pente < 20 ? { pente: 35 } : {}) }); sheet(); return }
    const af = e.target.closest('[data-rfaflip]'); if (af) { saveA(af.dataset.rfaflip, { flip: !annCfg(af.dataset.rfaflip).flip }); sheet(); return }
    if (e.target.closest('[data-rflip]')) { saveR({ flip: !roofCfg().flip }); sheet(); return }
    if (e.target.closest('[data-rfadd]')) { ADD = !ADD; SEL = null; sheet(); return }
    const w = e.target.closest('[data-rfw]'); if (w && !w.matches('.pill')) { const [k, v] = w.dataset.rfw.split(':'); saveR({ win: roofCfg().win.map(x => x.id === SEL ? { ...x, [k]: v } : x) }, 'Fenêtre de toit'); sheet(); return }
    if (e.target.closest('[data-rfwdel]')) { saveR({ win: roofCfg().win.filter(x => x.id !== SEL) }, 'Fenêtre de toit supprimée'); SEL = null; sheet(); return }
  });
  document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.rfs; if (!k) return; const l = document.querySelector(`[data-rfl="${k}"]`); if (l) l.textContent = k === 'pente' ? e.target.value + '°' : String(e.target.value).replace('.', ',') + ' m' });
  document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.rfas; if (!k) return; const l = document.querySelector(`[data-rfl="a-${k}"]`); if (l) l.textContent = e.target.value + '°' });
  document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.rfas; if (!k || S.ro) return; saveA(k, { pente: +e.target.value }); sheet() });
  document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.rfs; if (!k || S.ro) return; saveR({ [k]: +e.target.value }); sheet() });
  // vue de dessus : poser, sélectionner, glisser
  let dr = null;
  const at = (svg, e) => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const r = pt.matrixTransform(svg.getScreenCTM().inverse()); return [r.x, r.y] };
  document.addEventListener('pointerdown', e => {
    const svg = e.target.closest && e.target.closest('[data-rfmap]'); if (!svg || S.ro) return;
    const G = GP(); if (!G) return; const [x, y] = at(svg, e);
    if (ADD) { const pn = panAt(G, x, y); if (!pn) return; e.preventDefault(); const [u, v] = toPan(pn, x, y), id = nid(); saveR({ win: [...roofCfg().win, { id, r: pn.r, pan: pn.li, u: Math.round(u * 100) / 100, v: Math.round(v * 100) / 100, sz: '78x98', ph: 'neuf' }] }, 'Fenêtre de toit ajoutée'); ADD = false; SEL = id; sheet(); return }
    const wEl = e.target.closest('[data-rwin]');
    if (!wEl) { if (SEL) { SEL = null; sheet() } return }
    e.preventDefault(); dr = { id: wEl.dataset.rwin, svg, moved: false, x0: x, y0: y, el: wEl }; try { svg.setPointerCapture(e.pointerId) } catch (_) {}
  });
  document.addEventListener('pointermove', e => {
    if (!dr) return; const [x, y] = at(dr.svg, e); if (Math.hypot(x - dr.x0, y - dr.y0) < .15 && !dr.moved) return; dr.moved = true;
    const G = GP(), pn = panAt(G, x, y); if (!pn) return; const [u, v] = toPan(pn, x, y);
    dr.w = { r: pn.r, pan: pn.li, u: Math.round(u * 100) / 100, v: Math.round(v * 100) / 100 };
    const w = roofCfg().win.find(z => z.id === dr.id), cs = winCorners(G, { ...w, ...dr.w }); if (cs) dr.el.setAttribute('d', 'M' + cs.map(p => p[0] + ' ' + p[1]).join('L') + 'Z');
  });
  document.addEventListener('pointerup', () => {
    if (!dr) return; const d = dr; dr = null;
    if (d.moved && d.w) saveR({ win: roofCfg().win.map(x => x.id === d.id ? { ...x, ...d.w } : x) }, 'Fenêtre de toit déplacée');
    SEL = d.id; sheet();
  });
}
