// @ts-nocheck
/* Dessiner par dimensions : touches, boutons et aide des outils. Les fenêtres de saisie (kbroom.ts) se chargent au premier usage. */
import { C, S, axSides, esc, inRoom, roomsOf, toU, unit } from './state';
import { toast } from './save';
import { onPlan } from './plan';
import { WT, wallsOf } from './walls';
import { NET } from './plomb';
import { netSide } from './thick';
import { V } from './vars';

const POSE = ['draw', 'door', 'win', 'wall', 'stair'];
let K = null;
/** Appelé par kbroom.ts dès qu'il est chargé, d'où que vienne la demande. */
export const chargee = (m) => { K = m; };
/** Charge les fenêtres de saisie ; une fois chargées, elles s'ouvrent dans le même geste. */
export const prete = () => import('./kbroom');
const pose = (t) => K ? K[t]?.() : prete().then((m) => m.POSE[t]?.()).catch(() => toast('Cette fenêtre n\'a pas pu se charger : vérifiez la connexion, puis réessayez', false));
export const inRooms = () => roomsOf(S.lvl).filter((r) => r.type !== 'exterieur');
const SIDE_N = { h1: 'du haut', 'h-1': 'du bas', v1: 'de gauche', 'v-1': 'de droite' };
/** Murs d'une pièce où poser une ouverture : ses côtés droits, puis les murs tracés dedans. */
export function wallChoices(r) {
  const S0 = axSides(r).map((s) => ({ ...s, ...netSide(r, s) })).filter((s) => s.a1 - s.a0 >= .3), len = (s) => ` · ${toU(s.a1 - s.a0).toLocaleString('fr-FR')} ${unit()}`;
  const out = S0.map((s) => {
    const nb = roomsOf(r.lvl).filter((q) => q.id !== r.id && q.type !== 'exterieur' && axSides(q).some((z) => z.dir === s.dir && z.n === -s.n && Math.abs(z.line - s.line) < .2 && Math.min(z.a1, s.a1) - Math.max(z.a0, s.a0) > .05)).map((q) => q.n);
    return { dir: s.dir, line: s.line, a0: s.a0, a1: s.a1, side: s.n, nb, n: `Mur ${SIDE_N[s.dir + s.n]} (${nb.length ? 'vers ' + nb.join(', ') : 'façade'})${len(s)}` };
  });
  for (const w of wallsOf(r.lvl)) {
    const h = Math.abs(w.a[1] - w.b[1]) < .002, v = Math.abs(w.a[0] - w.b[0]) < .002; if (!h && !v) continue;
    const i = h ? 0 : 1, s = { dir: h ? 'h' : 'v', line: h ? w.a[1] : w.a[0], a0: Math.min(w.a[i], w.b[i]), a1: Math.max(w.a[i], w.b[i]) };
    if (s.a1 - s.a0 < .3 || !inRoom(r, (w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2, -.05)) continue;
    out.push({ ...s, side: 1, nb: [], n: `${WT[w.k]?.n || 'Mur'} dans la pièce${len(s)}` });
  }
  return out;
}
const can = () => S.mode === 'plan' && !S.phone && !S.ro && !NET() && !S.roofEd && !!C.levels[S.lvl] && !V.wc;
/** Suite de l'aide d'un outil : le même geste, au clavier. */
export const kbHint = () => can() && POSE.includes(S.tool) ? ' <button type="button" class="lnk" data-kbpose>Par dimensions (Entrée)</button>' : '';

document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-kbpose]'); if (!b || !can()) return;
  pose(b.dataset.kbpose || S.tool);
});
// Entrée, quand le plan a le focus et qu'un outil est choisi : poser par dimensions
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.key !== 'Enter' || e.ctrlKey || e.metaKey || e.altKey || !onPlan() || !can() || !POSE.includes(S.tool) || document.getElementById('rqpop')) return;
  e.preventDefault(); pose(S.tool);
}, true);

document.addEventListener('click', (e) => { if (e.target.closest?.('[data-dimroom]')) { e.preventDefault(); pose('draw'); } });
// Touche A, quand le plan a le focus (ou le libellé d'un champ qu'on vient de valider) : ajouter une pièce par ses dimensions
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.key.toLowerCase() !== 'a' || e.ctrlKey || e.metaKey || e.altKey || S.mode !== 'plan' || S.phone || (S.tool === 'wall' && V.wc)) return; // pendant un tracé de mur, A ouvre l'angle
  if (e.target.matches?.('input,select,textarea,[contenteditable]') || document.getElementById('dimpop') || document.getElementById('rqpop')) return;
  if (!C.levels[S.lvl] || !(onPlan() || document.activeElement?.matches('label[tabindex="-1"]'))) return;
  e.preventDefault(); pose('draw');
}, true);
