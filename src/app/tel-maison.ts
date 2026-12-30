// @ts-nocheck
/* Téléphone, écran « Maison » : Plan ou 3D, le niveau et ce que l'on regarde, posés sur le dessin.
   Le bas (#pmbas) reçoit la légende d'un réseau, et les deux images avant et après travaux. */
import { $, C, S, esc, levels, lvlName, roomsOf } from './state';
import { V } from './vars';
import { show, setShow } from './display';
import { setLayer } from './calque';
import { ccol, circs, live } from './elec';
import { DK, NET, PL, dIcon, dList } from './plomb';
import { build3, v3set } from './scene3d';
import { toolsUI } from './tools';
import { trait } from './tel';

let ouvert = ''; // liste ouverte : niveau ou vue
const CHEVRON = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 4l4 4 4-4"/></svg>';
/** Couleurs des tuyaux, comme sur le plan (pipesSvg). */
const TUYAUX = [['#2e86de', 'Eau froide'], ['#e4572e', 'Eau chaude'], ['#8a6d3b', 'Évacuations']];

/** Choix de chaque liste : [clé, nom, choisi]. */
function niveaux() {
  const L = levels().slice().reverse();
  if (S.mode === 'plan') return L.map((l) => [l.id, l.n, l.id === S.lvl]);
  const s = v3set();
  return [['', 'Toute la maison', !s.length], ...L.map((l) => [l.id, l.n, s.includes(l.id)])];
}
function vues() {
  if (S.mode === 'plan') return [['archi', 'Pièces', !NET()], ['elec', 'Électricité', S.layer === 'elec'], ['plomb', 'Plomberie', PL()], ['coul', 'Couleurs des pièces', show('couleurs'), true]];
  const net = S.n3.e || S.n3.p;
  return [['archi', 'Pièces', !net], ['elec', 'Électricité', S.n3.e && !S.n3.p], ['plomb', 'Plomberie', S.n3.p && !S.n3.e], ...(v3set().length === 1 ? [] : [['ecart', 'Étages écartés', S.explode, true]]), ...(net || v3set().length || S.explode ? [] : [['toit', 'Toit', S.roof, true]]), ...(net ? [] : [['trav', 'Où sont les travaux', S.color !== 'type', true]]), ['visite', 'Visiter à hauteur d\'yeux']];
}
const icone = () => { const v = vues().find((x) => x[2])?.[0]; return { elec: 'eclair', plomb: 'goutte' }[v] || 'oeil'; };
function legende() {
  if (S.mode !== 'plan' || !NET()) return '';
  const D = dList(S.lvl), K = DK(), nb = new Map();
  if (!D.length) return `<p class="pmvide">Aucun équipement ${PL() ? 'de plomberie' : 'électrique'} à ce niveau.</p>`;
  for (const d of D) if (K[d.kind]) nb.set(d.kind, (nb.get(d.kind) || 0) + 1);
  const T = PL() ? TUYAUX : circs().filter((c) => D.some((d) => d.circ === c.id && live(d))).map((c) => [ccol(c), c.n || 'Circuit']);
  return `<details class="pmleg"${ouvert === 'leg' ? ' open' : ''}><summary>Légende ${CHEVRON}</summary><div><ul>${[...nb].sort((a, b) => b[1] - a[1]).map(([k, n]) => `<li>${dIcon(k)}<span>${esc(K[k].n)}</span><b>${n}</b></li>`).join('')}</ul>${T.length ? `<p class="plbl">${PL() ? 'Tuyaux' : 'Une couleur par circuit'}</p><ul>${T.map(([c, n]) => `<li><i style="--c:${c}"></i><span>${esc(n)}</span></li>`).join('')}</ul>` : ''}</div></details>`;
}
/** Dessine les commandes de l'écran Maison, ou les retire. */
export function maison() {
  const haut = $('#pmais'), bas = $('#pmbas'), k = document.body.dataset.ptab, tac = Object.keys(C.rooms).length > 0;
  const la = (k === 'plan' || k === '3d') && !S.walk && S.ready && levels().length > 0;
  haut.hidden = !la; bas.hidden = !la || !tac;
  if (la) S.maison = S.mode;
  $('#stage').classList.toggle('leg3', S.mode === '3d' && (S.n3.e || S.n3.p || S.color !== 'type'));
  const avant = JSON.stringify(V.pmh);
  if (!la) { ouvert = ''; haut.innerHTML = bas.innerHTML = ''; V.pmh = [28, 20]; } else {
    const L = niveaux(), nom = S.mode === 'plan' ? lvlName(S.lvl) : L.find((x) => x[2])?.[1] || 'Toute la maison', W = vues(), vu = W.find((x) => x[2] && !x[3])?.[1] || 'Pièces';
    const liste = (q, X) => (ouvert === q ? `<div class="pmli ${q}" role="group" aria-label="${q === 'niv' ? 'Niveau' : 'Ce que l\'on voit'}">${X.map(([id, n, on, coche]) => `<button data-pm${q}="${esc(id)}"${on === undefined ? '' : ` aria-pressed="${!!on}"`}>${esc(n)}${coche && on ? '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m3 8.5 3.500 3.500L13 4.500"/></svg>' : ''}</button>`).join('')}</div>` : '');
    const sur = haut.contains(document.activeElement) && document.activeElement.dataset.pmvue;
    haut.innerHTML = `<div class="pmseg" role="group" aria-label="Vue de la maison">${[['plan', 'Plan', 'piece'], ['3d', '3D', 'cube']].map(([m, n, i]) => `<button data-pmvue="${m}" aria-pressed="${S.mode === m}"><span>${trait(i, 20)}</span>${n}</button>`).join('')}</div>
    ${tac ? `<div class="pmdeux"><button data-pmo="niv" aria-expanded="${ouvert === 'niv'}" aria-label="Niveau : ${esc(nom)}"><span>${trait('niveaux', 17)}</span><b>${esc(nom)}</b>${CHEVRON}</button><button data-pmo="vue" aria-expanded="${ouvert === 'vue'}" aria-label="Voir : ${vu}"><span>${trait(icone(), 17)}</span><b>${vu}</b>${CHEVRON}</button></div>${liste('niv', L)}${liste('vue', W)}` : ''}`;
    if (sur) haut.querySelector(`.pmseg [data-pmvue="${sur}"]`)?.focus({ preventScroll: true });
    // un seul dessin par changement : les images restent en place, le bouton touché aussi
    const h = legende() + (S.mode === 'plan' || S.mode === '3d' ? V.deuxTel?.() || '' : ''), q = bas.contains(document.activeElement) && document.activeElement.dataset.phase;
    if (bas.vu !== h || !bas.firstChild) { bas.innerHTML = h; bas.vu = h; if (q) bas.querySelector(`[data-phase=${q}]`)?.focus({ preventScroll: true }); }
    // place prise par ces commandes : le plan se cadre entre elles (plan.ts)
    V.pmh = [(tac ? haut.querySelector('.pmdeux').offsetTop + 48 : 52) + haut.offsetTop + 8, bas.offsetWidth < innerWidth / 2 ? 20 : bas.offsetHeight + 24];
  }
  if (avant !== JSON.stringify(V.pmh) && S.mode === 'plan') requestAnimationFrame(() => import('./plan').then((p) => p.drawPlan()));
}
/** Ouvre la maison, à plat ou en 3D. */
export function versMaison(m) {
  S.sel = S.selO = S.selW = S.selD = null; ouvert = '';
  import('./nav').then((n) => n.go(m === '3d' ? 'maison' : 'plan'));
}
function choisir(q, k) {
  if (q === 'niv') {
    ouvert = '';
    if (S.mode === '3d') { S.view3 = k ? [k] : 'all'; toolsUI(); build3(true); maison(); return; }
    S.lvl = k; S.sel = null; S.selD = null;
    import('./plan').then((p) => { p.Z.free = false; import('./panels').then((x) => x.renderAll()); });
    return;
  }
  if (k === 'coul') { setShow('couleurs', !show('couleurs')); ouvert = ''; import('./plan').then((p) => p.drawPlan()); maison(); return; }
  ouvert = '';
  if (S.mode === 'plan') { setLayer(k); return; }
  if (k === 'visite') { maison(); const b = document.createElement('button'); b.dataset.walk = ''; b.hidden = true; $('#stage').append(b); b.click(); b.remove(); return; }
  if (k === 'ecart') S.explode = !S.explode; else if (k === 'toit') S.roof = !S.roof; else if (k === 'trav') S.color = S.color === 'type' ? 'state' : 'type'; else {
    // un réseau se lit mieux étages écartés ; l'éclatement d'avant revient ensuite (comme sur ordinateur, tools.ts)
    const net = k !== 'archi', avant = S.n3.e || S.n3.p;
    if (net && !avant) { S.exPrev = S.explode; S.explode = true; } else if (!net && avant) S.explode = !!S.exPrev;
    S.n3 = { e: k === 'elec', p: k === 'plomb' }; S.layer = k;
  }
  toolsUI(); build3(k !== 'trav' && k !== 'toit'); maison();
}
V.maison = maison;
export function initMaison() {
  S.color = 'type'; // la maison d'abord ; « Où sont les travaux » s'allume dans la liste
  const h = document.createElement('div'), b = document.createElement('div');
  h.id = 'pmais'; b.id = 'pmbas'; $('#stage').append(h, b);
  document.addEventListener('click', (e) => {
    const x = e.target.closest?.('[data-pmvue],[data-pmo],[data-pmniv]'), d = x?.dataset;
    if (!x) { if (ouvert && ouvert !== 'leg') { ouvert = ''; maison(); } return; }
    if (d.pmo) { ouvert = ouvert === d.pmo ? '' : d.pmo; maison(); h.querySelector(ouvert ? '.pmli button' : `[data-pmo="${d.pmo}"]`)?.focus({ preventScroll: true }); return; }
    if (x.closest('.pmli')) { const q = x.closest('.pmli').matches('.niv') ? 'niv' : 'vue'; choisir(q, q === 'niv' ? d.pmniv : d.pmvue); h.querySelector(`[data-pmo="${q}"]`)?.focus({ preventScroll: true }); return; }
    if (d.pmvue && d.pmvue !== S.mode) versMaison(d.pmvue);
  });
  document.addEventListener('toggle', (e) => { if (e.target.matches?.('.pmleg')) ouvert = e.target.open ? 'leg' : ouvert === 'leg' ? '' : ouvert; }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && fermerListe()) e.preventDefault(); });
}
/** Referme la liste ouverte. Faux s'il n'y en a pas. */
export function fermerListe() {
  if (!ouvert || ouvert === 'leg') return false;
  const q = ouvert; ouvert = ''; maison(); $('#pmais').querySelector(`[data-pmo="${q}"]`)?.focus({ preventScroll: true }); return true;
}
