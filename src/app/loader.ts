/** Animation de chargement « chantier » : des briques s'empilent, la grue balance sa charge,
    le toit se pose et la barrière de chantier défile. Sans animation si l'appareil les limite. */
export function loaderHtml(msg: string): string {
  const bricks: string[] = [];
  let i = 0;
  for (let row = 0; row < 4; row++) {
    const y = 73 - row * 7, off = row % 2 ? -6.5 : 0;
    for (let c = 0; c < 6; c++) {
      const x = 14 + off + c * 13;
      if (x + 12 < 14 || x > 70) continue;
      bricks.push(`<rect class="lb" x="${x}" y="${y}" width="12" height="6" rx="1" style="animation-delay:${(i++ * 0.075).toFixed(3)}s"/>`);
    }
  }
  return `<div class="loader" role="status" aria-live="polite">
  <svg viewBox="0 0 124 92" width="172" height="128" aria-hidden="true">
   <defs><clipPath id="ldw"><rect x="14" y="46" width="56" height="34"/></clipPath></defs>
   <g class="lcr"><path d="M108 82V14M76 14h40M108 14l-8-8h16zM80 14l28 12" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round"/>
    <g class="lsw"><path d="M90 14v20" stroke="var(--ink)" stroke-width="1.4"/><path d="M87 34h6l-3 4z" fill="var(--ink)"/><rect x="84" y="38" width="12" height="6" rx="1" class="lbh"/></g></g>
   <g clip-path="url(#ldw)">${bricks.join('')}</g>
   <path class="lrf" d="M8 46 42 22l34 24" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" pathLength="100"/>
   <path d="M4 81h116" stroke="var(--ink)" stroke-width="2.2" stroke-linecap="round"/>
  </svg>
  <span class="lbar" aria-hidden="true"></span>
  <p>${msg}</p>
 </div>`;
}
