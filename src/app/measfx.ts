// @ts-nocheck
/* Effet d'une mesure relevée sur le chantier (maquette 23 de l'audit).
   Une mesure de largeur déplace le mur droit de la pièce, une mesure de profondeur le mur du bas.
   Les pièces rectangulaires collées à ce mur suivent (leur mur opposé ne bouge pas),
   et les portes et fenêtres posées sur ce mur se déplacent avec lui. */
import { C, S, esc, isPoly, roomsOf } from './state';
import { opens } from './openings';
import { area as net } from './derive';
import { netDims } from './thick';

const EPS = .06;
const area = (q) => (+q.w) * (+q.d);
// Surfaces annoncées = celles du plan (murs déduits) ; la mesure ne change que l'écart de surface tracée (audit passe 2, N5).
const sur = (q, nq) => `${f1(net(q))} → ${f1(net(q) + area(nq) - area(q))}`;
const f1 = (n) => (+n).toLocaleString('fr-FR', { maximumFractionDigits: 1 });

/** Calcule les changements sans rien écrire. */
export function measEffect(r, m) {
  if (!r || isPoly(r)) return null;
  const k = m.k, d = (+m.v) - netDims(r)[k]; // la mesure est prise entre les murs
  const edge = k === 'w' ? r.x + r.w : r.y + r.d;
  // La pièce mesurée elle-même ne peut pas devenir minuscule (audit passe 3, P1)
  if (!(+m.v > .3)) return { r, m, d, bad: `${r.n} deviendrait trop petite : vérifiez l'unité de la mesure` };
  const rooms = [{ ...r, [k]: r[k] + d }], ops = [];
  const near = [];
  for (const q of roomsOf(r.lvl)) {
    if (q.id === r.id || isPoly(q)) continue;
    const touch = k === 'w'
      ? Math.abs(q.x - edge) < EPS && q.y < r.y + r.d - EPS && q.y + q.d > r.y + EPS
      : Math.abs(q.y - edge) < EPS && q.x < r.x + r.w - EPS && q.x + q.w > r.x + EPS;
    if (!touch) continue;
    const nq = k === 'w' ? { ...q, x: q.x + d, w: q.w - d } : { ...q, y: q.y + d, d: q.d - d };
    if (nq.w <= .3 || nq.d <= .3) return { r, m, d, bad: `${q.n} deviendrait trop petite` };
    rooms.push(nq); near.push({ q, nq });
  }
  // portes et fenêtres sur le mur déplacé, à l'intérieur de son étendue
  for (const o of opens(r.lvl)) {
    if (k === 'w' && o.dir === 'v' && Math.abs(o.x - edge) < .2 && o.y > r.y - .01 && o.y < r.y + r.d + .01) ops.push({ ...o, x: o.x + d });
    if (k === 'd' && o.dir === 'h' && Math.abs(o.y - edge) < .2 && o.x > r.x - .01 && o.x < r.x + r.w + .01) ops.push({ ...o, y: o.y + d });
  }
  const side = k === 'w' ? (d > 0 ? 'vers la droite' : 'vers la gauche') : (d > 0 ? 'vers le bas du plan' : 'vers le haut du plan');
  const cm = Math.round(Math.abs(d) * 100);
  const txt = [];
  txt.push(`${esc(r.n)} : ${sur(r, rooms[0])} m².`);
  if (cm) txt.push(`Le mur ${near.length ? 'entre ' + esc(r.n) + ' et ' + near.map((x) => esc(x.q.n)).join(', ') : 'de ' + esc(r.n)} se décale de ${cm} cm ${side}.`);
  for (const { q, nq } of near) txt.push(`${esc(q.n)} : ${sur(q, nq)} m².`);
  txt.push(ops.length ? `${ops.length} ouverture${ops.length > 1 ? 's suivent' : ' suit'} le mur.` : 'Aucune porte ni fenêtre déplacée.');
  return { r, m, d, rooms, ops, txt };
}

/** Pointillés sur le plan : position des murs si la mesure est appliquée. */
export function measPrevSvg(u) {
  const p = S.mprev; if (!p) return '';
  const r = C.rooms[p.rid], m = r && (r.meas || []).find((x) => x.id === p.mid);
  if (!r || !m || r.lvl !== S.lvl || m.st !== 'new') return '';
  const e = measEffect(r, m); if (!e || e.bad) return '';
  const sw = 2.5 * u, da = `${7 * u} ${5 * u}`;
  let o = e.rooms.map((q) => `<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.d}" fill="color-mix(in srgb,var(--acc) 10%,transparent)" stroke="var(--acc)" stroke-width="${sw}" stroke-dasharray="${da}" pointer-events="none"/>`).join('');
  const k = m.k, ft = 13 * u, nr = e.rooms[0];
  o += k === 'w'
    ? `<text x="${nr.x + nr.w / 2}" y="${nr.y - 10 * u}" text-anchor="middle" font-size="${ft}" font-weight="800" fill="var(--acc-t)" pointer-events="none">${netDims(r).w.toFixed(2).replace('.', ',')} → ${(+m.v).toFixed(2).replace('.', ',')} m</text>`
    : `<text transform="translate(${nr.x - 10 * u} ${nr.y + nr.d / 2}) rotate(-90)" text-anchor="middle" font-size="${ft}" font-weight="800" fill="var(--acc-t)" pointer-events="none">${netDims(r).d.toFixed(2).replace('.', ',')} → ${(+m.v).toFixed(2).replace('.', ',')} m</text>`;
  return `<g class="mprev">${o}</g>`;
}
