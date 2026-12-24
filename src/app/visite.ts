// @ts-nocheck
/* Entrée de la visite (walk.ts), seule partie chargée au démarrage : la visite elle-même vient avec la 3D (trois.ts),
   pour garder l'ouverture de l'application légère (audit passe 4, Q48). */
import { WK, load3 } from './trois';
import { C, S, levels, roomsOf } from './state';
import { build3 } from './scene3d';
import { busy, navCur } from './loader';

/** Gestes de la visite, écoutés dès le démarrage pour passer avant ceux du reste de l'application. */
const H = {};
let vus = null;
const visite = () => { if (WK && vus !== WK) { vus = WK; WK.init((t, f) => { H[t] = f }) } return WK };
/** Pièce de départ par défaut : la plus grande du rez-de-chaussée. */
export function bigRoom() {
  const L = levels(), g = L.find(l => l.ground) || L[0]; if (!g) return null;
  const rs = roomsOf(g.id).filter(r => r.type !== 'exterieur').sort((a, b) => (b.w * b.d || 0) - (a.w * a.d || 0)); return rs[0] && rs[0].id;
}
export function init() {
  for (const t of ['pointerdown', 'pointermove', 'pointercancel', 'pointerup', 'dblclick']) document.addEventListener(t, e => { visite(); H[t]?.(e) }, true);
  document.addEventListener('wheel', e => { visite(); H.wheel?.(e) }, { capture: true, passive: false });
  for (const t of ['keydown', 'keyup']) document.addEventListener(t, e => { visite(); H[t]?.(e) });
  document.addEventListener('click', e => {
    const w = e.target.closest('[data-walk]'); if (w) { const rid = w.dataset.walk || (S.sel && C.rooms[S.sel] ? S.sel : bigRoom()); if (!rid) return; if (S.mode !== '3d') { navCur('maison'); import('./panels').then(m => busy('Préparation de la visite…', async () => { await load3().catch(() => {}); S.mode = '3d'; m.renderAll('skip'); visite()?.enterWalk(rid) })) } else busy('Préparation de la visite…', () => visite()?.enterWalk(rid)); return }
    if (!S.walk) return;
    const g = e.target.closest('[data-wgo]'); if (g) WK.walkTo(g.dataset.wgo);
    const o = e.target.closest('[data-walkr]'); if (o) { WK.walkTo(o.dataset.walkr); return }
    if (e.target.closest('[data-walkx]')) { busy('Retour à la vue d\'ensemble…', () => { WK.exitWalk(false); import('./tools').then(m => m.toolsUI()); build3() }); return }
    const z = e.target.closest('[data-wfov]'); if (z) { WK.zoomer(-12 * +z.dataset.wfov); return }
    // quitter la 3D par la navigation : la visite s'arrête
    if (e.target.closest('[data-go]')) WK.exitWalk(false);
  });
}
