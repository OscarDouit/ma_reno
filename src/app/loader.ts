/** Animation de chargement « chantier » : le mur monte brique par brique, le toit se pose rang par rang
    (puis faîtage et cheminée), pendant que la grue à tour amène les palettes. Tout suit un même cycle.
    Image fixe (maison finie) si l'appareil demande moins d'animations. */
import { ongletDeVue } from './onglets';

const CYCLE = 5.2; // secondes

export function loaderHtml(msg: string): string {
  const css: string[] = [], parts: string[] = [];
  let k = 0;
  /** élément qui tombe en place à p % du cycle, puis disparaît avec tout le reste en fin de cycle */
  const drop = (svg: string, p: number, dy = 14) => {
    const n = k++;
    css.push(`@keyframes ld${n}{0%,${p}%{opacity:0;transform:translateY(-${dy}px)}${(p + 4).toFixed(1)}%,88%{opacity:1;transform:none}96%,100%{opacity:0;transform:none}}`);
    parts.push(`<g class="ldp" style="animation-name:ld${n}">${svg}</g>`);
  };

  // mur : 5 rangs de briques à joints décalés, du bas vers le haut
  const X0 = 16, X1 = 68, BW = 12, BH = 6, shades = ['#e07a4f', '#d4693f', '#e8916a', '#db7146'];
  let b = 0;
  for (let row = 0; row < 5; row++) {
    const y = 81 - row * 7, off = row % 2 ? -6.5 : 0;
    for (let c = 0; c < 6; c++) {
      const x = X0 + off + c * (BW + 1);
      if (x + BW <= X0 || x >= X1) continue;
      const x0 = Math.max(x, X0), w = Math.min(x + BW, X1) - x0;
      drop(`<rect x="${x0}" y="${y}" width="${w}" height="${BH}" rx=".8" fill="${shades[b % 4]}" stroke="#b5512a" stroke-width=".7"/>`, 3 + b * 1.6);
      b++;
    }
  }
  const pw = 3 + b * 1.6 + 3; // fin du mur
  // porte et fenêtre, posées sur le mur fini
  drop(`<rect x="22" y="67" width="10" height="20" rx="1" fill="#5b4636"/><circle cx="30" cy="77.5" r=".9" fill="#e9c46a"/>`, pw, 0);
  drop(`<rect x="44" y="64" width="14" height="10" rx="1" fill="#cfe3ef" stroke="#16171b" stroke-width="1.2"/><path d="M51 64v10M44 69h14" stroke="#16171b" stroke-width=".8"/>`, pw + 2, 0);

  // toit : 3 rangs de tuiles (trapèzes) avec débord, du bas vers le faîtage
  const ex0 = 9, ex1 = 75, ey = 53, ax = 42, ay = 30; // égout et faîtage
  const at = (t: number) => [ex0 + (ax - ex0) * t, ex1 - (ex1 - ax) * t, ey - (ey - ay) * t];
  const R = 3, tile = ['#9a4a33', '#a8553b', '#b4603f'];
  for (let r = 0; r < R; r++) {
    const [l0, r0, y0] = at(r / R), [l1, r1, y1] = at((r + 1) / R);
    let lines = '';
    for (let j = 1; j < 8; j++) { const fx = j / 8, xa = l0 + (r0 - l0) * fx, xb = l1 + (r1 - l1) * fx; lines += `M${xa.toFixed(1)} ${y0.toFixed(1)}L${xb.toFixed(1)} ${y1.toFixed(1)}`; }
    drop(`<path d="M${l0.toFixed(1)} ${y0.toFixed(1)}L${r0.toFixed(1)} ${y0.toFixed(1)}L${r1.toFixed(1)} ${y1.toFixed(1)}L${l1.toFixed(1)} ${y1.toFixed(1)}Z" fill="${tile[r]}" stroke="#6e3322" stroke-width=".9" stroke-linejoin="round"/><path d="${lines}" stroke="#6e3322" stroke-opacity=".45" stroke-width=".6"/>`, pw + 6 + r * 5, 10);
  }
  // faîtage puis cheminée
  drop(`<path d="M${ax - 2} ${ay + 1}L${ax} ${ay - 0.6}L${ax + 2} ${ay + 1}" fill="none" stroke="#5a2a1c" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`, pw + 21, 8);
  drop(`<rect x="55" y="30" width="7" height="12" fill="#c46a45" stroke="#7a3a24" stroke-width=".8"/><rect x="54" y="28.5" width="9" height="2.5" rx=".5" fill="#5a2a1c"/>`, pw + 25, 10);

  // grue à tour : mât et flèche en treillis, cabine, contre-flèche et contrepoids
  const MX = 108, TOP = 18, GY = 88;
  let mast = `M${MX - 4} ${GY - 4}V${TOP}M${MX + 4} ${GY - 4}V${TOP}`;
  for (let y = GY - 4, s = 0; y > TOP + 4; y -= 6, s++) mast += s % 2 ? `M${MX + 4} ${y}L${MX - 4} ${y - 6}` : `M${MX - 4} ${y}L${MX + 4} ${y - 6}`;
  for (let y = GY - 4; y > TOP; y -= 12) mast += `M${MX - 4} ${y}H${MX + 4}`;
  const J0 = 50, J1 = 134, JT = 12, JB = 17; // flèche de J0 à MX, contre-flèche jusqu'à J1
  let jib = `M${J0} ${JB}H${J1}M${J0 + 4} ${JT}H${MX}M${J0} ${JB}L${J0 + 4} ${JT}`;
  for (let x = J0 + 4, s = 0; x < MX - 1; x += 6, s++) jib += `M${x} ${JT}L${x + 3} ${JB}L${x + 6} ${JT}`;
  const crane = `<g class="lcr" fill="none" stroke="#16171b" stroke-linejoin="round">
    <rect x="${MX - 10}" y="${GY - 4}" width="20" height="4" rx="1" fill="#8d9097" stroke="none"/>
    <path d="${mast}" stroke-width="1.3"/>
    <path d="${jib}" stroke-width="1.2"/>
    <path d="M${MX} ${JT}L${MX} 3M${MX} 3L${J0 + 10} ${JT}M${MX} 3L${J1 - 2} ${JB}" stroke-width=".9"/>
    <rect x="${J1 - 12}" y="${JB}" width="11" height="8" rx="1" fill="#6b6f78" stroke="none"/>
    <path d="M${MX + 4} ${JB}h7v6h-7z" fill="#f2c200" stroke-width="1"/><path d="M${MX + 6} ${JB + 1.6}h3.6v2.6h-3.6z" fill="#cfe3ef" stroke="none"/>
   </g>`;
  const trolley = `<g class="ltr"><rect x="-3" y="${JB - 0.5}" width="6" height="3" rx=".6" fill="#16171b"/>
    <clipPath id="ldc"><rect x="-10" y="${JB + 2.5}" width="20" height="70"/></clipPath>
    <g clip-path="url(#ldc)">
     <g class="lld"><path d="M0 ${JB - 14}V${JB + 14}" stroke="#16171b" stroke-width=".9"/><path d="M-1.6 ${JB + 14}h3.2l-1.6 2.4z" fill="#16171b"/><path d="M-5 ${JB + 16.4}L0 ${JB + 14}L5 ${JB + 16.4}" fill="none" stroke="#16171b" stroke-width=".7"/>
      <rect x="-6" y="${JB + 16.4}" width="12" height="5" rx=".6" fill="#e07a4f" stroke="#b5512a" stroke-width=".7"/><rect x="-7" y="${JB + 21.4}" width="14" height="1.8" fill="#a77a4f"/></g></g></g>`;

  return `<div class="loader" role="status" aria-live="polite">
  <style>.loader .ldp{animation-duration:${CYCLE}s}${css.join('')}</style>
  <svg viewBox="0 0 140 96" width="210" height="144" aria-hidden="true">
   ${crane}
   ${parts.join('')}
   ${trolley}
   <path d="M2 88h136" stroke="#16171b" stroke-width="2.2" stroke-linecap="round"/>
  </svg>
  <span class="lbar" aria-hidden="true"></span>
  <p>${msg}</p>
 </div>`;
}

/** Travail lourd (construction 3D) : affiche d'abord le chargement sur la scène, le laisse se peindre,
    puis lance fn et retire le chargement (à la fin de la promesse, si fn en renvoie une). L'animation (CSS, sur le compositeur) continue pendant le calcul. */
let busyN = 0;
export function busy(msg: string, fn: () => unknown): void {
  const st = document.getElementById('stage'); if (!st) { fn(); return }
  let el = document.getElementById('busy');
  if (!el) { el = document.createElement('div'); el.id = 'busy'; el.className = 'empty busy'; el.setAttribute('role', 'status'); st.appendChild(el) }
  el.innerHTML = loaderHtml(msg); el.hidden = false; const n = ++busyN;
  const fini = () => { if (n === busyN) requestAnimationFrame(() => { if (n === busyN) el!.hidden = true }) };
  requestAnimationFrame(() => setTimeout(() => {
    let r: unknown; try { r = fn() } finally { if (r instanceof Promise) r.finally(fini); else fini() }
  }, 0));
}
/** Onglet du haut mis à jour tout de suite, avant le chargement. */
export function navCur(name: string): void { document.querySelectorAll('nav button').forEach(b => { const d = (b as HTMLElement).dataset; b.setAttribute('aria-current', String(d.onglet ? d.onglet === ongletDeVue(name) : d.go === name)); });
  montrerOnglet();
}
let montre = ''; // onglet et largeur de la barre au dernier passage : on ne ramène pas une barre que la personne fait défiler
/** Barre d'onglets trop étroite (version complète sur un téléphone) : l'onglet allumé y reste visible en entier. */
function montrerOnglet(): void {
  const n = document.querySelector<HTMLElement>('header nav'), b = n?.querySelector<HTMLElement>('[aria-current=true]');
  if (!n || !b || n.scrollWidth <= n.clientWidth + 1) return;
  const k = `${b.dataset.onglet}|${n.scrollWidth}|${n.clientWidth}`; if (k === montre) return;
  montre = k;
  const N = n.getBoundingClientRect(), B = b.getBoundingClientRect();
  if (B.left < N.left || B.right > N.right) n.scrollLeft += B.left + B.width / 2 - (N.left + N.width / 2);
}
