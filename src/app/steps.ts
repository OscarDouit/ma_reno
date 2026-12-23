// @ts-nocheck
// « Vos premiers pas » : cinq étapes cochées automatiquement (constat 6 de l'audit UX).
import { C, S } from './state';
import { mode } from '../account/session';
import { anyOverlap } from './overlap';
import { ligneEstimation } from './fourchette';

const key = () => 'mareno.steps.' + (mode?.kind === 'house' ? mode.house : mode?.kind === 'local' ? mode.id || 'local' : 'x');
const flags = () => { try { return JSON.parse(localStorage.getItem(key()) || '{}'); } catch { return {}; } };
/** Retient un geste fait une fois (ex. : avoir vu la 3D). */
export function seen(k) { const o = flags(); if (!o[k]) { o[k] = 1; localStorage.setItem(key(), JSON.stringify(o)); } }

export function steps() {
  const rs = Object.values(C.rooms).filter((r) => r.type !== 'exterieur'), f = flags(), ov = anyOverlap();
  return [
    { t: 'Tracer une première pièce', d: 'Le séjour, par exemple', ok: rs.length >= 1, a: 'data-picktool="draw"' },
    { t: 'Ajouter les pièces voisines', d: ov ? 'Deux pièces se chevauchent : touchez-en une pour la corriger' : 'Elles se collent au mur commun', ok: rs.length >= 2 && !ov, a: 'data-picktool="draw"' },
    { t: 'Poser portes et fenêtres', d: 'Puis touchez un mur', ok: Object.keys(C.openings).length > 0, a: 'data-picktool="door"' },
    { t: 'Voir la maison en 3D', d: 'Et la visiter à hauteur d\'yeux', ok: !!f.d3, a: 'data-go="maison"' },
    { t: 'Noter une première tâche', d: 'Planning et budget se remplissent', ok: Object.keys(C.tasks).length > 0, a: 'data-first' },
  ];
}
/** Liste affichée tant qu'elle n'est pas finie ni masquée (jamais dans l'exemple ni en lecture seule). */
export function stepsBlock(force = false) {
  if (S.ro || mode?.kind === 'sample') return '';
  const L = steps(), n = L.filter((x) => x.ok).length, f = flags();
  if (!force && (f.hide || (n === L.length && f.bravo))) return '';
  if (n === L.length) seen('bravo');
  const next = L.findIndex((x) => !x.ok);
  return `<section class="fsteps" aria-label="Vos premiers pas">
   <div class="fsh"><h3>${n === L.length ? 'Bravo, vous savez tout faire !' : 'Vos premiers pas'}</h3><button class="lnk" data-stepshide>Masquer</button></div>
   <div class="fsbar" role="progressbar" aria-label="Étapes terminées" aria-valuetext="${n} sur ${L.length}" aria-valuemin="0" aria-valuemax="${L.length}" aria-valuenow="${n}"><span style="width:${(n / L.length) * 100}%"></span></div>
   <p class="note">${n} sur ${L.length}${n < L.length ? ' · environ 10 minutes en tout' : ''}</p>
   <ol>${L.map((x, i) => `<li><button class="fstep${x.ok ? ' ok' : ''}${i === next ? ' cur' : ''}" ${x.ok || S.ro ? 'disabled' : x.a}><i aria-hidden="true">${x.ok ? '✓' : i + 1}</i><span><b>${x.t}</b><small>${x.ok ? 'Terminée' : x.d}</small></span></button></li>`).join('')}</ol>${ligneEstimation()}
  </section>`;
}
export function hideSteps() { const o = flags(); o.hide = 1; localStorage.setItem(key(), JSON.stringify(o)); }
