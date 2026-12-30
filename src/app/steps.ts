// @ts-nocheck
// « Vos premiers pas » : cinq étapes cochées automatiquement (constat 6 de l'audit UX).
import { C, S, levels } from './state';
import { phase } from './phase';
import { mode } from '../account/session';
import { anyOverlap } from './overlap';
import { ligneEstimation } from './fourchette';

const key = () => 'mareno.steps.' + (mode?.kind === 'house' ? mode.house : mode?.kind === 'local' ? mode.id || 'local' : 'x');
const flags = () => { try { return JSON.parse(localStorage.getItem(key()) || '{}'); } catch { return {}; } };
/** Retient un geste fait une fois (ex. : avoir vu la 3D). */
export function seen(k) { const o = flags(); if (!o[k]) { o[k] = 1; localStorage.setItem(key(), JSON.stringify(o)); } }

/** Quelque chose est-il dessiné pour après les travaux ? Regarder « Après travaux » ne suffit pas. */
const change = () => ['rooms', 'openings', 'walls', 'items'].some((c) => Object.values(C[c]).some((x) => x.ph && x.ph !== 'garde' || x.ap || x.ne || x.nul));

export function steps() {
  const rs = Object.values(C.rooms).filter((r) => r.type !== 'exterieur'), ov = anyOverlap();
  return [
    { t: 'Tracer une première pièce', d: 'Le séjour, par exemple', ok: rs.length >= 1, a: 'data-picktool="draw"' },
    { t: 'Ajouter les pièces voisines', d: ov ? 'Deux pièces se chevauchent : touchez-en une pour la corriger' : 'Elles se collent au mur commun', ok: rs.length >= 2 && !ov, a: 'data-picktool="draw"' },
    { t: 'Poser portes et fenêtres', d: 'Puis touchez un mur', ok: Object.keys(C.openings).length > 0, a: 'data-picktool="door"' },
    { t: 'Dessiner ce qui va changer', d: 'Dans « Après travaux » : votre maison d\'aujourd\'hui ne bouge pas', ok: change(), a: 'data-gpas="ap"' },
    { t: 'Noter une première tâche', d: 'Calendrier et budget se remplissent', ok: Object.keys(C.tasks).length > 0, a: 'data-first' },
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

// ------------------------------------------------------------------ la prochaine étape, en bandeau en haut du plan (maquette de la refonte)
const BANDE = [
  ['Tracez une première pièce', 'Glissez en diagonale sur la grille.'],
  ['Tracez la pièce voisine', 'Elle se colle toute seule au mur.'],
  ['Posez une porte', 'Prenez « Porte », puis touchez un mur.'],
  ['Dessinez ce qui va changer', "Votre maison d'aujourd'hui ne bouge pas.", 'Passer à « Après travaux »'],
  ['Notez vos travaux', 'Le calendrier et le budget se remplissent tout seuls.', 'Ajouter une tâche'],
];
/** La première étape à faire, jusqu'à la première tâche notée ; jamais dans l'exemple, en lecture seule ou une fois fermée. */
function etape() {
  if (S.ro || S.phone || mode?.kind === 'sample' || !levels().length || Object.keys(C.tasks).length || S.v.k === 'first' || flags().hide) return '';
  const L = steps(), i = L.findIndex((y) => !y.ok); if (i < 0) return '';
  const ici = i === 3 && phase() === 'projet'; // déjà dans « Après travaux » : reste à dessiner
  const [t, d, bouton] = ici ? [BANDE[3][0], 'Une pièce à créer, un mur à démolir…'] : i === 1 && Object.values(C.rooms).length > 1 && anyOverlap() ? ['Séparez les deux pièces', "Elles se chevauchent : touchez-en une pour la corriger."] : BANDE[i], a = ici ? 'data-gpas="draw"' : L[i].a.replace('data-picktool', 'data-gpas'), mots = `<b>${t}</b><small>${d}</small>`;
  return { i, h: `<div class="gpas" role="group" aria-label="Vos premiers pas"><i class="gpi">${i + 1}</i>${bouton ? `<span class="gpn">${mots}</span><button type="button" class="gpb" ${a}>${bouton}</button>` : `<button type="button" class="gpn" ${a}>${mots}</button>`}<span class="gps">sur ${L.length}</span><button type="button" class="gpx" data-stepshide aria-label="Fermer le guide" title="Fermer le guide"><svg width="13" height="13" viewBox="0 0 14 14" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12"/></svg></button></div>` };
}
const auPlan = () => { const a = document.getElementById('app').classList; return ['plan', '3d'].includes(S.mode) && !a.contains('dos') && !a.contains('wide') };
const enBande = () => innerWidth > 860 && !document.body.classList.contains('bas');
/** Le bandeau, à côté des boutons du haut, ou juste en dessous quand la place manque. */
export function bandeau() {
  const st = document.getElementById('stage'); if (!st) return;
  let g = st.querySelector(':scope>.gpas');
  const e = auPlan() && enBande() && !S.roofEd && !S.walk && !S.film && document.getElementById('empty').hidden && etape();
  if (!e) { g?.remove(); st.classList.remove('gdeux'); return }
  if (g?.clef !== e.h) { const foc = g?.contains(document.activeElement); const n = document.createElement('div'); n.innerHTML = e.h; const f = n.firstChild; f.clef = e.h; g ? g.replaceWith(f) : document.getElementById('hint').before(f); g = f; if (foc) g.querySelector('button')?.focus({ preventScroll: true }) }
  const R = (x) => x.getBoundingClientRect(), z = R(st), sh = document.getElementById('sheet'), haut = [...st.querySelectorAll('.tz-top>*')].filter((x) => R(x).width);
  const d = (getComputedStyle(sh).visibility !== 'hidden' && R(sh).width ? R(sh).left : innerWidth) - z.left - 12, x0 = Math.max(0, ...haut.map((x) => R(x).right - z.left)) + 12;
  g.style.cssText = 'left:0;top:0;width:max-content'; const w = R(g).width, bas = x0 + w > d, x = bas ? (innerWidth < 1180 ? 164 : 200) : x0;
  g.style.cssText = `top:${bas ? 76 : 12}px;left:${Math.round(x + Math.max(0, d - x - w) / 2)}px;max-width:${Math.round(d - x)}px`;
  st.classList.toggle('gdeux', bas);
}
addEventListener('resize', () => bandeau());
/** Dans « Travaux », la dernière étape reste rappelée en haut de la page ; dans une fenêtre basse ou étroite, le guide passe dans le panneau. */
export function guider(sc) {
  bandeau(); if (auPlan() ? enBande() : S.v.k === 'home' || S.v.k === 'budget') return;
  const e = etape(); if (!e || sc.querySelector('.fsteps') || !auPlan() && e.i !== 4) return;
  const b = sc.querySelector(':scope>.banner'); b ? b.insertAdjacentHTML('afterend', e.h) : sc.insertAdjacentHTML('afterbegin', e.h);
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest?.('[data-gpas]'); if (!b) return;
  // l'outil n'existe que sur le plan, hors toiture et hors réseaux
  const [nav, { setLayer }, { exitRoof }] = await Promise.all([import('./nav'), import('./calque'), import('./roofui')]);
  exitRoof(); setLayer('archi'); nav.go('plan');
  if (b.dataset.gpas === 'ap') { document.querySelector('[data-phase=projet]')?.click(); return; }
  document.querySelector(`#tools [data-tool="${b.dataset.gpas}"]`)?.click();
});
