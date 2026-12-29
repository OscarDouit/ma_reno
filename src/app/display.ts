// @ts-nocheck
/* Affichage du plan : chaque type de détail ajouté peut être masqué pour alléger le plan (réglage gardé sur l'appareil).
   Un détail masqué n'accroche plus et ne se sélectionne plus ; l'outil qui le crée le réaffiche le temps de s'en servir. */
import { S } from './state';

export const SHOW = {
  noms: 'Noms et surfaces des pièces',
  couleurs: 'Couleurs des pièces',
  epais: 'Épaisseurs des murs',
  cotes: 'Cotes (outil Cote)',
  reperes: 'Repères du mètre',
  structure: 'Poutres et poteaux',
  travaux: 'Couleurs des travaux',
  anomalies: 'Alertes (à compléter, mal placé)',
  avancement: 'Avancement des travaux (pastilles)',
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

const EYE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
/** Bouton et menu « Affichage » de la barre du plan. */
export function dispUI() {
  const n = hiddenCount(), op = !!S.dispOpen;
  return `<div class="grp dispg"><button data-disp aria-expanded="${op}" aria-label="Affichage${n ? ` (${n} masqué${n > 1 ? 's' : ''})` : ''}" title="Choisir les détails affichés sur le plan">${EYE}<span class="lbl">Affichage</span>${n ? `<small class="dispn">${n} masqué${n > 1 ? 's' : ''}</small>` : ''}</button>
  ${op ? `<div class="dispm" role="menu"><b>Afficher sur le plan</b>${Object.entries(SHOW).map(([k, t]) => `<label><input type="checkbox" data-show="${k}"${mis(k) ? ' checked' : ''}> ${t}</label>`).join('')}
  <div class="dispa"><button data-showall="1">Tout afficher</button><button data-showall="0">Plan épuré</button></div></div>` : ''}</div>`;
}

export function init() {
  const redraw = () => { import('./tools').then(m => m.toolsUI()); import('./plan').then(m => m.drawPlan()) };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-disp],[data-showall]');
    if (!b) return;
    if (b.dataset.disp !== undefined) { S.dispOpen = !S.dispOpen; import('./tools').then(m => m.toolsUI()); return }
    showAll(b.dataset.showall === '1');
    // un plan épuré garde l'essentiel : les noms des pièces
    if (b.dataset.showall === '0') setShow('noms', true);
    redraw();
  });
  // le menu se ferme dès qu'on touche ailleurs (le plan compris)
  document.addEventListener('pointerdown', e => { if (S.dispOpen && !e.target.closest('.dispm,[data-disp]')) { S.dispOpen = false; import('./tools').then(m => m.toolsUI()) } }, true);
  document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.show; if (!k) return; setShow(k, e.target.checked); redraw() });
}
