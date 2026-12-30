// @ts-nocheck
/* Affichage du plan : chaque type de détail ajouté peut être masqué pour alléger le plan (réglage gardé sur l'appareil).
   Un détail masqué n'accroche plus et ne se sélectionne plus ; l'outil qui le crée le réaffiche le temps de s'en servir. */
import { $, S } from './state';

export const SHOW = {
  noms: 'Noms et surfaces des pièces',
  couleurs: 'Couleurs des pièces',
  epais: 'Épaisseurs des murs (petits chiffres)',
  cotes: 'Cotes (outil Cote)',
  reperes: 'Repères du mètre',
  structure: 'Poutres et poteaux',
  travaux: 'Couleurs des travaux',
  anomalies: 'Alertes (à compléter, mal placé)',
  avancement: 'Travaux commencés ou bloqués (pastilles)',
};
/** Outil qui crée ce détail : tant qu'il est actif, le détail reste visible. */
const TOOL = { cotes: 'cote', reperes: 'metre', structure: 'struct' };
const LS = 'mareno.show';
let cur = null;
const load = () => cur || (cur = (() => { try { return JSON.parse(localStorage.getItem(LS) || '{}') || {} } catch (_) { return {} } })());
/** Masqué au départ : les couleurs des pièces, pour ne garder à l'écran que celles qui ont un sens (refonte). */
const mis = k => load()[k] ?? k !== 'couleurs';
/** Détail affiché ? */
export const show = k => mis(k) || (TOOL[k] && S.tool === TOOL[k]);
export const hiddenCount = () => Object.keys(SHOW).filter(k => k !== 'couleurs' && !mis(k)).length;
export function setShow(k, v) { const o = { ...load(), [k]: !!v }; cur = o; try { localStorage.setItem(LS, JSON.stringify(o)) } catch (_) {} }
export function showAll(v) { const o = {}; for (const k of Object.keys(SHOW)) o[k] = !!v; cur = o; try { localStorage.setItem(LS, JSON.stringify(o)) } catch (_) {} }

const ic = d => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const QUOI = { archi: ['Pièces', ic('M4 4h16v16H4ZM4 13h9M13 4v16')], elec: ['Électricité', ic('M13 2 5 13.500h6L10 22l8-11.500h-6Z')], plomb: ['Plomberie', ic('M12 3s6 6.600 6 11a6 6 0 0 1-12 0c0-4.400 6-11 6-11Z')] };
/** Menu « Pièces » de la barre du plan : ce qu'on dessine (pièces, électricité, plomberie), puis les détails montrés. */
export function dispUI(reseau = false) {
  const n = reseau ? 0 : hiddenCount(), op = !!S.dispOpen, q = QUOI[S.layer] ? S.layer : 'archi';
  return `<div class="grp dispg"><button data-disp aria-expanded="${op}" aria-label="${QUOI[q][0]} : choisir ce que montre le plan${n ? ` (${n} détail${n > 1 ? 's' : ''} masqué${n > 1 ? 's' : ''})` : ''}" title="Choisir ce que montre le plan">${QUOI[q][1]}<span class="lbl">${QUOI[q][0]}</span>${n ? `<small class="dispn">${n} masqué${n > 1 ? 's' : ''}</small>` : ''}<svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
  ${op ? `<div class="dispm" role="group" aria-label="Ce que montre le plan"><b>Ce que je dessine</b><div class="dispq">${Object.entries(QUOI).map(([k, [t, i]]) => `<button data-layer="${k}" aria-pressed="${k === q}">${i}<span>${t}</span></button>`).join('')}</div>
  ${reseau ? '' : `<b>Détails</b><div class="dispa"><button data-showall="0">Plan simple</button><button data-showall="1">Tout afficher</button></div>${Object.entries(SHOW).map(([k, t]) => `<label><input type="checkbox" data-show="${k}"${mis(k) ? ' checked' : ''}> ${t}</label>`).join('')}`}</div>` : ''}</div>`;
}

export function init() {
  // demandés une fois pour toutes : le menu s'ouvre dans le même geste, sans repasser par le chargement
  const outils = import('./tools'), plan = import('./plan');
  const redraw = () => { outils.then(m => m.toolsUI()); plan.then(m => m.drawPlan()) };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-disp],[data-showall]');
    if (!b) return;
    if (b.dataset.disp !== undefined) { S.dispOpen = !S.dispOpen; S.lvlOpen = false; outils.then(m => m.toolsUI()); return }
    showAll(b.dataset.showall === '1');
    // un plan épuré garde l'essentiel : les noms des pièces
    if (b.dataset.showall === '0') setShow('noms', true);
    redraw();
  });
  // le menu se ferme dès qu'on touche ailleurs (le plan compris)
  document.addEventListener('pointerdown', e => { if (S.dispOpen && !e.target.closest('.dispm,[data-disp]')) { S.dispOpen = false; if (e.target.closest('#tools')) { $('#tools').querySelector('.dispm')?.remove(); $('#tools').querySelector('[data-disp]')?.setAttribute('aria-expanded', 'false'); return } outils.then(m => m.toolsUI()) } }, true);
  document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.show; if (!k) return; setShow(k, e.target.checked); redraw() });
}
