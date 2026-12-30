// @ts-nocheck
/* Suivi d'avancement, comme un ticket : chaque élément qui a des travaux (statut autre que « conservé ») avance dans un
   workflow d'étapes (par défaut À faire → En cours → À vérifier → Terminé), configurable par type dans les réglages,
   avec un drapeau « bloqué » et un historique (qui, quand). Tableau en colonnes dans l'onglet Planning. */
import { C, S, esc, levels, lvlName, meta } from './state';
import { commit, put } from './save';
import { mode } from '../account/session';
import { PH_O, PH_S, PH_W, isStr, phOf, pill, setPhase, inState } from './phase';
import { OK } from './openings';
import { structName } from './struct';
import { V } from './vars';

export const WF_T = { open: 'Portes et fenêtres', wall: 'Murs', struct: 'Poutres et poteaux' };
const COL = { open: 'openings', wall: 'walls', struct: 'items' };
export const DEF_STEPS = [
  { id: 'todo', n: 'À faire', c: '#8d8f96' }, { id: 'doing', n: 'En cours', c: '#2f6fd6' },
  { id: 'check', n: 'À vérifier', c: '#b45309' }, { id: 'done', n: 'Terminé', c: '#15803d' },
];
export const typeOf = x => x.dir ? 'open' : isStr(x) ? 'struct' : 'wall';
export const steps = t => { const w = (meta().wf || {})[t]; return Array.isArray(w) && w.length >= 2 ? w : DEF_STEPS };
/** Un élément est suivi dès qu'il a des travaux. */
export const isTicket = x => !!x && !!C.levels[x.lvl] && phOf(x) !== 'garde';
export const stepOf = x => { const L = steps(typeOf(x)); return L.find(s => s.id === x.wf) || L[0] };
export const isDone = x => { const L = steps(typeOf(x)); return stepOf(x).id === L[L.length - 1].id };
export function tickets(t) {
  const out = [];
  for (const k of t ? [t] : Object.keys(COL)) for (const x of Object.values(C[COL[k]] || {})) if (typeOf(x) === k && isTicket(x)) out.push(x);
  return out;
}
const actName = x => { const ph = phOf(x), t = typeOf(x); return (t === 'open' ? PH_O : t === 'struct' ? PH_S : PH_W)[ph] || '' };
export const ticketName = x => typeOf(x) === 'open' ? (OK[x.kind] || OK.porte).n : typeOf(x) === 'struct' ? structName(x) : x.k === 'porteur' ? 'Mur porteur' : 'Cloison';
const who = () => (mode && mode.kind === 'house' && mode.email ? mode.email.split('@')[0] : 'Moi');

/** `act` : la ligne d'historique. Elle ne va que dans `wfh` : le champ `h` d'une ouverture est sa hauteur. */
function save(x, patch, act, msg) { const k = COL[typeOf(x)]; commit(msg, () => put(k, { ...x, ...patch, wfh: [...(x.wfh || []).slice(-29), { ...act, t: Date.now(), by: who() }] })); }
export function setStep(x, sid) { const L = steps(typeOf(x)), s = L.find(q => q.id === sid); if (!s || stepOf(x).id === sid) return; save(x, { wf: sid }, { s: sid }, `${ticketName(x)} : ${s.n.toLowerCase()}`) }
export function setBlocked(x, v) { save(x, { blk: !!v }, { b: !!v }, v ? `${ticketName(x)} : bloqué` : `${ticketName(x)} : débloqué`) }

const fdt = t => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' ' + new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
/** « Avancement » compact, à côté du statut : menu des étapes, étape suivante, drapeau bloqué. */
export function wfBlock(x) {
  if (!isTicket(x)) return '';
  const L = steps(typeOf(x)), cur = stepOf(x), i = L.indexOf(cur), ro = S.ro ? ' disabled' : '', nx = L[i + 1];
  return `<div class="pl wfl"><span>Où en est-on ?</span><span class="pw">${pill('wfs', L.map((s, j) => [s.id, esc(s.n), j === L.length - 1 ? '#15803d' : '']), cur.id, ' data-wf="1"')}</span></div><div class="pw wfa">${nx ? `<button class="b s" data-wfs="${nx.id}"${ro}>Passer à « ${esc(nx.n)} »</button>` : ''}<button class="b s${x.blk ? ' on' : ''}" data-wfb="${x.blk ? 0 : 1}" title="En attente d'un artisan, d'un matériau…" aria-pressed="${!!x.blk}"${ro}>${x.blk ? 'Débloquer' : 'Signaler un blocage'}</button></div>${x.blk ? '<p class="note wfbn">Bloqué : en attente.</p>' : ''}`;
}
/** Historique complet des actions, tout en bas de la fiche, replié. */
export function wfHist(x) {
  const Hs = x.wfh || []; if (!Hs.length) return '';
  const L = steps(typeOf(x)), lab = h => h.b === true ? 'Bloqué' : h.b === false ? 'Débloqué' : (L.find(s => s.id === h.s) || { n: h.s }).n;
  return `<details class="add wfhd"${S.wfHistOpen ? ' open' : ''}><summary>Historique des actions <small>${Hs.length}</small></summary><ul class="wfh">${Hs.slice().reverse().map(h => `<li><b>${esc(lab(h))}</b> · ${esc(h.by || '')} · ${fdt(h.t)}</li>`).join('')}</ul></details>`;
}

/** Pastilles d'avancement sur le plan (couleur de l'étape ; cerclée de rouge si bloqué). Rien tant que rien n'a commencé. Survolées, elles se disent en mots (survol.ts). */
export function wfSvg(lid, u) {
  let o = '';
  for (const x of tickets()) {
    if (x.lvl !== lid || !inState(phOf(x))) continue;
    const p = x.dir ? [x.x, x.y] : x.a ? [(x.a[0] + x.b[0]) / 2, (x.a[1] + x.b[1]) / 2] : [x.x, x.y], s = stepOf(x), r = 5 * u, c = [p[0] + 9 * u, p[1] - 9 * u];
    if (s === steps(typeOf(x))[0] && !x.blk) continue;
    V.bulles?.push({ x: c[0], y: c[1], w: 8 * u, h: 8 * u, t: `${ticketName(x)} : ${s.n.toLowerCase()}`, s: x.blk ? 'Bloqué, en attente.' : '' });
    o += `<g pointer-events="none"><circle cx="${c[0]}" cy="${c[1]}" r="${r + 1.5 * u}" fill="${x.blk ? '#d8322a' : '#fff'}"/><circle cx="${c[0]}" cy="${c[1]}" r="${r}" fill="${s.c}"/>${isDone(x) ? `<path d="M${c[0] - 2.5 * u} ${c[1]}l${1.8 * u} ${1.8 * u} ${3.2 * u}-${3.6 * u}" fill="none" stroke="#fff" stroke-width="${1.4 * u}"/>` : ''}</g>`;
  }
  return o;
}

/* ── Tableau (onglet Planning) ── */
const cur = () => S.wfT || 'open';
export function vBoard() {
  const t = cur(), L = steps(t), lv = S.wfL || '', all = tickets(t).filter(x => !lv || x.lvl === lv), n = all.length, nd = all.filter(isDone).length, nb = all.filter(x => x.blk).length;
  let h = `<h2>Suivi des poses</h2>
  <div class="rt wftabs">${Object.entries(WF_T).map(([k, v]) => { const c = tickets(k).length; return `<button data-wft="${k}" aria-pressed="${k === t}">${v}${c ? ` <small>${c}</small>` : ''}</button>` }).join('')}</div>
  <div class="wfbar">${n ? L.map(s => { const c = all.filter(x => stepOf(x).id === s.id).length; return c ? `<i style="background:${s.c};flex:${c}" title="${esc(s.n)} : ${c}"></i>` : '' }).join('') : '<i style="flex:1;background:var(--rule)"></i>'}</div>
  <p class="note" style="margin-top:6px">${n ? `${nd} sur ${n} terminé${nd > 1 ? 's' : ''}${nb ? ` · <b style="color:#d8322a">${nb} bloqué${nb > 1 ? 's' : ''}</b>` : ''}` : 'Rien à suivre pour l\'instant : dites ce que vous prévoyez (à remplacer, à créer, à démolir…) aux éléments du plan.'}</p>
  <div class="wffl"><select class="f" data-wfl><option value="">Tous les niveaux</option>${levels().map(l => `<option value="${l.id}"${l.id === lv ? ' selected' : ''}>${esc(l.n)}</option>`).join('')}</select><button class="b s" data-wfcfg>Configurer les étapes</button></div>`;
  L.forEach((s, i) => {
    const X = all.filter(x => stepOf(x).id === s.id).sort((a, b) => (b.blk ? 1 : 0) - (a.blk ? 1 : 0));
    h += `<section class="wfcol" style="--c:${s.c}"><h3><i></i>${esc(s.n)}<small>${X.length}</small></h3>${X.map(x => card(x, L, i)).join('') || '<p class="wfempty">—</p>'}</section>`;
  });
  return h;
}
function card(x, L, i) {
  const ro = S.ro ? ' disabled' : '', id = typeOf(x) + '|' + x.id;
  return `<div class="wfc${x.blk ? ' blk' : ''}"><button class="wfgo" data-wfgo="${esc(id)}"><b>${esc(ticketName(x))}</b><small><span class="wfa ph-${phOf(x)}">${esc(actName(x))}</span> ${esc(lvlName(x.lvl))}${x.blk ? ' · <em>bloqué</em>' : ''}</small></button>
  <span class="wfmv">${i > 0 ? `<button data-wfmv="${esc(id)}|-1" title="Revenir à « ${esc(L[i - 1].n)} »"${ro}>‹</button>` : ''}${i < L.length - 1 ? `<button data-wfmv="${esc(id)}|1" title="Passer à « ${esc(L[i + 1].n)} »"${ro}>›</button>` : ''}</span></div>`;
}

/* ── Réglages : étapes par type ── */
export function vWfCfg() {
  const ro = S.ro ? ' disabled' : '';
  let h = `<p class="kick">Réglages</p><h2>Étapes du suivi</h2><p class="lead">Choisissez les étapes à suivre pour chaque type d'élément. La dernière veut dire « terminé ». Si vous supprimez une étape, ses éléments reviennent à la précédente.</p>`;
  for (const [t, nm] of Object.entries(WF_T)) {
    const L = steps(t);
    h += `<h3>${nm}</h3><div class="wfcfg">${L.map((s, i) => `<div class="wfr"><input type="color" value="${s.c}" data-wfc="${t}|${i}" aria-label="Couleur"${ro}><input class="f" value="${esc(s.n)}" data-wfn="${t}|${i}" maxlength="24" aria-label="Nom de l'étape"${ro}>
      <button data-wfup="${t}|${i}" title="Monter"${i ? '' : ' disabled'}${ro}>↑</button><button data-wfdel="${t}|${i}" title="Supprimer"${L.length > 2 ? '' : ' disabled'}${ro}>✕</button></div>`).join('')}</div>
      <div class="row2"><button class="b s" data-wfadd="${t}"${ro}>Ajouter une étape</button><button class="b s" data-wfrst="${t}"${ro}>Par défaut</button></div>`;
  }
  return h;
}
const uidS = () => 's' + Math.random().toString(36).slice(2, 8);
function setSteps(t, L, msg, moveFrom) {
  const M = meta(), wf = { ...(M.wf || {}), [t]: L };
  commit(msg, () => {
    put('meta', { ...M, id: 'house', wf });
    if (moveFrom) for (const x of tickets(t)) if (x.wf === moveFrom.id) put(COL[t], { ...x, wf: moveFrom.to });
  });
}

/** Ouvrir l'élément dans le plan. */
async function openEl(t, id) {
  const x = C[COL[t]][id]; if (!x) return;
  const n = await import('./nav'); n.go('plan');
  if (!inState(phOf(x))) setPhase('projet');
  S.lvl = x.lvl;
  if (t === 'open') { S.selO = id; S.v = { k: 'open', id } } else if (t === 'wall') { S.selW = id; S.v = { k: 'wall', id } } else S.v = { k: 'item', id };
  const p = await import('./panels'); p.renderAll();
}

export function init() {
  document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('wfhd')) S.wfHistOpen = e.target.open }, true);
  const re = () => import('./panels').then(m => m.sheet());
  const el = () => { const v = S.v, k = v.k === 'open' ? 'openings' : v.k === 'wall' ? 'walls' : v.k === 'item' ? 'items' : null; return k && C[k][v.id] };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-wfs],[data-wfb],[data-wft],[data-wfmv],[data-wfgo],[data-wfcfg],[data-wfup],[data-wfdel],[data-wfadd],[data-wfrst],[data-goboard]'); if (!b) return; const d = b.dataset;
    if (d.goboard !== undefined) { S.v = { k: 'board' }; re(); return }
    if (d.wft) { S.wfT = d.wft; re(); return }
    if (d.wfgo) { const [t, id] = d.wfgo.split('|'); openEl(t, id); return }
    if (d.wfcfg !== undefined) { S.v = { k: 'wfcfg', from: S.v }; re(); return }
    if (S.ro) return;
    if (d.wfs) { const x = el(); if (x) { setStep(x, d.wfs); re(); import('./plan').then(m => m.drawPlan()) } return }
    if (d.wfb) { const x = el(); if (x) { setBlocked(x, d.wfb === '1'); re(); import('./plan').then(m => m.drawPlan()) } return }
    if (d.wfmv) { const [t, id, dir] = d.wfmv.split('|'), x = C[COL[t]][id]; if (!x) return; const L = steps(t), i = L.indexOf(stepOf(x)), s = L[i + +dir]; if (s) setStep(x, s.id); re(); return }
    const [t, i] = (d.wfup || d.wfdel || '').split('|'), L = t ? [...steps(t)] : null;
    if (d.wfup) { const j = +i; [L[j - 1], L[j]] = [L[j], L[j - 1]]; setSteps(t, L, 'Étapes réordonnées'); re(); return }
    if (d.wfdel) { const j = +i, gone = L[j]; L.splice(j, 1); setSteps(t, L, `Étape « ${gone.n} » supprimée`, { id: gone.id, to: (L[j - 1] || L[0]).id }); re(); return }
    if (d.wfadd) { const T2 = [...steps(d.wfadd)]; T2.splice(T2.length - 1, 0, { id: uidS(), n: 'Nouvelle étape', c: '#7c8ce0' }); setSteps(d.wfadd, T2, 'Étape ajoutée'); re(); return }
    if (d.wfrst) { const M = meta(), wf = { ...(M.wf || {}) }; delete wf[d.wfrst]; commit('Étapes par défaut', () => put('meta', { ...M, id: 'house', wf })); re(); return }
  });
  document.addEventListener('change', e => {
    const d = e.target.dataset || {};
    if (d.wfl !== undefined) { S.wfL = e.target.value; re(); return }
    if (S.ro || !(d.wfn || d.wfc)) return;
    const [t, i] = (d.wfn || d.wfc).split('|'), L = steps(t).map(s => ({ ...s })), s = L[+i]; if (!s) return;
    if (d.wfn) { const v = e.target.value.trim(); if (!v) return; s.n = v } else s.c = e.target.value;
    setSteps(t, L, 'Étape modifiée'); re();
  });
}
