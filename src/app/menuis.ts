// @ts-nocheck
/* Menuiseries de façade qui changent (pièce DPC4 du dossier) : un numéro de repère par ouverture, le même sur les
   façades « avant » et « après », et un tableau matériau / couleur avant et après.
   - après travaux : matériau (o.mat) et teinte (o.col) de l'ouverture, comme dans la notice et la 3D ;
   - existant : o.mat0 et o.col0, demandés ici seulement (rien ne les dit ailleurs dans la maquette).
   Une donnée absente reste « À préciser » : jamais de valeur supposée dans un document pour la mairie. */
import { C, S, elevs, esc, lvlName, meta } from './state';
import { commit, put } from './save';
import { OCOL, OK, OMAT } from './openings';
import { opPh, pill } from './phase';
import { V } from './vars';
import { opAt } from './rules';
import { SIDES, opSides, sideName } from './elev';
import { facAfter, facBefore, facChanges } from './facade';
import { tip } from './gloss';

const inPhase = (ph, fn) => { const o = S.phase; S.phase = ph; try { return fn() } finally { S.phase = o } };
const CHANGE = ['neuf', 'demol', 'remplace'];
/** Ouvertures de façade qui changent, regardées dans l'état où elles existent. */
export const extChanges = () => Object.values(C.openings || {}).filter(o => CHANGE.includes(opPh(o)) && inPhase(opPh(o) === 'neuf' ? 'projet' : 'existant', () => !!opAt(o).ext));

/** « À l'identique » répondu à la question sur l'aspect des menuiseries remplacées. */
const same = () => (meta().dp || {}).aspect === 'non';
/** Teinte après travaux : celle de l'ouverture, sinon l'ancienne saisie de la notice. */
const colAfter = o => o.col || (((meta().dp || {}).notice || {}).g || {})[o.kind + '|' + opPh(o)]?.col || '';

/** Menuiseries changées, numérotées : façade par façade, de bas en haut, de gauche à droite. */
export function menuiseries() {
  const L = extChanges(); if (!L.length) return [];
  const E = elevs(), av = inPhase('existant', opSides), ap = inPhase('projet', opSides), north = +(meta().print || {}).north || 0, ORD = Object.keys({ s: 1, n: 1, e: 1, w: 1 });
  return L.map(o => { const st = opPh(o), sd = (st === 'neuf' ? ap : av)[o.id] || ''; return { o, st, sd, side: sd ? sideName(sd, north) : '', h: sd ? SIDES[sd].h(o.x, o.y) : 0, z: E[o.lvl] || 0 } })
    .sort((a, b) => (ORD.indexOf(a.sd) + 9) % 9 - (ORD.indexOf(b.sd) + 9) % 9 || a.z - b.z || a.h - b.h || (a.o.id < b.o.id ? -1 : 1))
    .map((m, i) => ({ ...m, n: i + 1, same: m.st === 'remplace' && same(), mat0: m.o.mat0 || '', col0: m.o.col0 || '', mat: m.o.mat || '', col: colAfter(m.o) }));
}
/** Données à préciser pour une menuiserie. */
export const manque = m => m.same || (OK[m.o.kind] || {}).bare ? [] : (m.st === 'remplace' ? ['mat0', 'col0', 'mat', 'col'] : m.st === 'neuf' ? ['mat', 'col'] : []).filter(k => !m[k]);
export const menuManque = (L = menuiseries()) => L.filter(m => manque(m).length).length;

const colTxt = c => { const t = OCOL.find(x => x[0] === c); return !c ? '' : t ? t[1] + (/^\d/.test(c) ? ` (RAL ${c})` : '') : c };
const hex = c => (OCOL.find(x => x[0] === c) || [])[2] || '';
const PREC = 'À préciser';
/** Texte d'une colonne du tableau : [matériau, couleur]. */
function cell(m, after) {
  if (!after && m.st === 'neuf') return ['Mur plein', ''];
  if (after && m.st === 'demol') return ['Supprimée,', 'mur rebouché'];
  if (after && m.same) return ['À l\'identique', ''];
  if ((OK[m.o.kind] || {}).bare) return ['Sans menuiserie', ''];
  const a = after ? [m.mat, m.col] : [m.mat0, m.col0], opt = m.same || m.st === 'demol' ? '' : PREC;
  return [a[0] ? OMAT[a[0]] || a[0] : opt, colTxt(a[1]) || opt];
}

// ------------------------------------------------------------------ planches
/** Repères à dessiner sur une façade dans l'état ph : { id: { n, hex, after } }. */
export const repMap = (L, ph) => Object.fromEntries(L.map(m => [m.o.id, { n: m.n, hex: m.same || (OK[m.o.kind] || {}).bare ? '' : hex(ph === 'existant' ? m.col0 : m.col), after: ph !== 'existant' }]));

const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-family="Helvetica, Arial, sans-serif" font-size="${o.fs}"${o.b ? ' font-weight="bold"' : ''}${o.it ? ' font-style="italic"' : ''}${o.a ? ` text-anchor="${o.a}"` : ''} fill="${o.c || '#000'}">${esc(s)}</text>`;
const Ln = (x1, y, x2, w) => `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#000" stroke-width="${w}"/>`;
const cm = v => Math.round(v * 100);
/** Coupe un texte trop long pour sa colonne (largeur moyenne d'un caractère : une demi-hauteur). */
const cut = (s, w, fs) => { const n = Math.max(4, Math.floor(w / (fs * .5))); return s.length > n ? s.slice(0, n - 1) + '…' : s };
const facLine = () => facChanges() ? `Façades : avant, ${facBefore().toLowerCase()} ; après, ${facAfter().toLowerCase()}.` : '';
/** Hauteur du tableau (mm) pour n menuiseries à l'échelle de texte f. */
const tabH = (n, f) => (n ? 9 + n * 6.4 : 0) * f + (facChanges() ? 5 * f : 0);
/** Tableau des menuiseries, posé à partir de y dans la largeur x0..x1 (mm) ; f grossit le texte. */
function tabSvg(L, x0, x1, y, f = 1) {
  const W = x1 - x0, X = [x0, x0 + 6 * f, x0 + W * .4, x0 + W * .7], w = [0, X[2] - X[1], X[3] - X[2], x1 - X[3]], fs = 1.8 * f; let o = '';
  if (L.length) {
    y += 5 * f; o += T(x0, y, 'MENUISERIES CHANGÉES', { fs: 2.2 * f, b: 1 }) + T(X[2], y, 'avant', { fs }) + T(X[3], y, 'après', { fs });
    y += 1.5 * f; o += Ln(x0, y, x1, .25);
    for (const m of L) {
      const K = OK[m.o.kind] || OK.porte, l2 = `${cm(+m.o.w || K.w)} × ${cm(+m.o.h || K.h)} cm, ${m.side ? 'façade ' + m.side : lvlName(m.o.lvl)}`;
      o += `<g data-lig="${m.n}">` + T(x0, y + 3.4 * f, m.n, { fs: 2.2 * f, b: 1 }) + T(X[1], y + 2.7 * f, cut(K.n, w[1], fs), { fs }) + T(X[1], y + 5.1 * f, cut(l2, w[1], fs * .88), { fs: fs * .88, c: '#333' });
      [cell(m, false), cell(m, true)].forEach((c, j) => c.forEach((t, i) => { if (t) o += T(X[2 + j], y + (i ? 5.1 : 2.7) * f, cut(t, w[2 + j], fs), { fs, it: t === PREC }) }));
      y += 6.4 * f; o += Ln(x0, y, x1, .1) + '</g>';
    }
  }
  const fl = facLine(); if (fl) o += T(x0, y + 4 * f, cut(fl, W, fs), { fs });
  return o;
}
/** Le tableau tient-il dans la colonne de droite (hauteur libre en mm) ? */
export const tabFits = (L, free) => tabH(L.length, 1) <= free;
export const sideTab = L => (y, px, X1) => tabSvg(L, px, X1 - 5, y);
/** Planches du tableau seul, quand la colonne est trop courte. */
export function tabSheets(L, { X0, Y0, X1, Y1 }) {
  const f = 1.45, per = Math.max(1, Math.floor((Y1 - Y0 - 14 * f) / (6.4 * f))), out = [];
  for (let i = 0; i < L.length; i += per) out.push({ sc: 0, lbl: 'Avant et après travaux', p: { title: 'Tableau des menuiseries', view: '', body: tabSvg(L.slice(i, i + per), X0, X1, Y0, f), mid: () => '', legend: [], note: 'Numéros repérés sur les façades.' } });
  return out;
}

// ------------------------------------------------------------------ vue (section de l'onglet Dossier)
const LAB = { mat0: 'avant, matériau', col0: 'avant, couleur', mat: 'après, matériau', col: 'après, couleur' };
let FREE = ''; // case où l'on tape une autre teinte
const applies = (m, k) => !m.same && !(OK[m.o.kind] || {}).bare && (m.st === 'remplace' || (m.st === 'neuf' && !k.endsWith('0')));
export function vMenuis(need) {
  const L = need.dpc4 ? menuiseries() : []; if (!L.length) return '';
  const ro = S.ro, miss = menuManque(L);
  const choix = (id, k, cur, nom) => {
    const key = id + '|' + k;
    if (FREE === key && !ro) return `<input class="f" data-mzt="${esc(key)}" placeholder="ex. RAL 7039" aria-label="${esc(nom)}, ${LAB[k]}, autre teinte" maxlength="40">`;
    const v = x => esc(key + '|' + x), list = /^mat/.test(k) ? Object.entries(OMAT).filter(([x]) => x).map(([x, n]) => [v(x), n]) : [...OCOL.map(([c, n, h]) => [v(c), n + (/^\d/.test(c) ? ' · RAL ' + c : ''), h]), ...(cur && cur !== '*' && !hex(cur) ? [[v(cur), esc(cur)]] : []), [v('autre'), 'Autre teinte…']];
    const opts = [...(cur === '*' ? [[v('*'), 'Différents']] : []), [v(''), /^mat/.test(k) ? 'Matériau ?' : 'Couleur ?'], ...list];
    const txt = (opts.find(x => x[0] === v(cur)) || opts[0])[1];
    return pill('mz', opts, v(cur), ` data-mzc="${esc(key)}"${cur ? '' : ' data-vide'} aria-label="${esc(nom)}, ${LAB[k]} : ${txt}"`);
  };
  const paire = (m, a, b) => applies(m, a) ? `<div class="mzp">${choix(m.o.id, a, m[a], 'Repère ' + m.n)}${choix(m.o.id, b, m[b], 'Repère ' + m.n)}</div>` : esc(cell(m, a === 'mat').join(' ').trim());
  const commun = k => { const s = new Set(L.filter(m => applies(m, k)).map(m => m[k])); return s.size > 1 ? '*' : [...s][0] || '' };
  const tous = (a, b) => L.some(m => applies(m, a)) ? `<div class="mzp">${choix('*', a, commun(a), 'Toutes')}${choix('*', b, commun(b), 'Toutes')}</div>` : '';
  const row = m => { const K = OK[m.o.kind] || OK.porte; return `<tr><th scope="row"><div><span class="mzn">${m.n}</span><span><b>${esc(K.n)}</b><small>${m.side ? 'Façade ' + esc(m.side) + ' · ' : ''}${esc(lvlName(m.o.lvl))} · ${{ neuf: 'à créer', demol: 'à supprimer', remplace: 'à remplacer' }[m.st]}</small></span></div></th><td data-c="Avant">${paire(m, 'mat0', 'col0')}</td><td data-c="Après">${paire(m, 'mat', 'col')}</td></tr>` };
  return `<h3>Menuiseries${tip('menuiserie')}</h3><div class="pvc mz"><div class="pvh"><span class="dpc">DPC4</span><b>Matériau et couleur, avant et après</b><em class="dps" data-pst="${miss ? 'part' : 'ok'}">${miss ? 'À compléter' : 'Prête'}</em></div>
  <p class="note" style="margin:6px 0 10px">La mairie compare l'avant et l'après. Les numéros sont ceux des façades, et ce tableau est joint aux planches.${miss ? ` Il reste ${miss} menuiserie${miss > 1 ? 's' : ''} à préciser.` : ''}</p>
  <table class="mzt"><thead><tr><th scope="col">Menuiserie</th><th scope="col">Avant</th><th scope="col">Après</th></tr></thead><tbody>
  ${L.filter(m => applies(m, 'mat')).length > 1 && !ro ? `<tr class="mza"><th scope="row"><span><b>Toutes à la fois</b><small>Puis corrigez celles qui diffèrent.</small></span></th><td data-c="Avant">${tous('mat0', 'col0')}</td><td data-c="Après">${tous('mat', 'col')}</td></tr>` : ''}
  ${L.map(row).join('')}</tbody></table></div>`;
}
function setVal(key, v) {
  const [id, k] = key.split('|'), L = menuiseries().filter(m => applies(m, k) && (id === '*' || m.o.id === id) && m[k] !== v);
  if (L.length) commit(L.length > 1 ? `${L.length} menuiseries précisées` : 'Menuiserie précisée', () => { for (const m of L) put('openings', { ...m.o, [k]: v }) });
}
/** Redessine puis rend le clavier à la case modifiée. */
const redraw = key => import('./panels').then(m => { V.sheetDirty = false; m.sheet(); (document.querySelector(`[data-mzt="${CSS.escape(key)}"]`) || document.querySelector(`[data-mzc="${CSS.escape(key)}"]`))?.focus({ preventScroll: true }) });

export function init() {
  document.addEventListener('click', e => {
    const b = e.target.closest('.pmo[data-mz]'); if (!b || S.ro) return;
    const [id, k, ...r] = b.dataset.mz.split('|'), v = r.join('|'), key = id + '|' + k;
    if (v === '*') return;
    if (v === 'autre') FREE = key; else { FREE = ''; setVal(key, v) }
    redraw(key);
  });
  document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.mzt; if (!k || S.ro) return; const v = e.target.value.trim(); FREE = ''; if (v) setVal(k, v); redraw(k) });
  document.addEventListener('keydown', e => { const k = e.target.dataset && e.target.dataset.mzt; if (!k) return; if (e.key === 'Enter') { e.preventDefault(); e.target.blur() } else if (e.key === 'Escape') { e.stopPropagation(); FREE = ''; redraw(k) } });
}
