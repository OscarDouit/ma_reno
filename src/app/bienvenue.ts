/* « Comment ça marche » : à l'arrivée dans une maison, ce que l'application fait et dans quel ordre (demande d'Oscar,
   28 décembre 2026). « Ne plus afficher » la retient sur l'appareil ; le « ? » de l'en-tête la rouvre, avec les mots du
   bâtiment, les raccourcis et le thème à la place de la case. Chargé au premier besoin (hmenu.ts). */
import '../styles/bienvenue.css';
import { setTheme, theme } from './hmenu';
import { ouvrirRaccourcis } from './raccourcis';
import { S } from './state';

const FAIT = 'mareno.bienvenue';
const MURS = '<rect x="20" y="14" width="98" height="92" fill="#24262c"/><rect x="27" y="21" width="44" height="40" fill="#fff"/><rect x="74" y="21" width="37" height="32" fill="#fff"/><rect x="74" y="56" width="37" height="43" fill="#fff"/>';
const FENETRES = '<path d="M38 14h20v7H38ZM84 14h16v7H84Z" fill="#fff"/>';
const plan = (apres: boolean): string => `<g transform="translate(${apres ? 28 : 51} 0)">${apres ? '<rect x="112" y="68" width="52" height="38" fill="#1f4fbf"/><rect x="112" y="75" width="45" height="24" fill="#fff"/>' : ''}${MURS}${apres
  ? '<rect x="27" y="58" width="44" height="41" fill="#fff"/><rect x="27" y="58" width="44" height="7" fill="#ffd84d" stroke="#16171b" stroke-dasharray="3 2"/>' : '<rect x="27" y="64" width="44" height="35" fill="#fff"/>'}${FENETRES}</g>`;
const artisans = (): string => [['Électricien', 'En retard', '#fbdcd6', '#8f1414'], ['Plombier', 'En cours', '#e4e1d9', '#16171b'], ['Couvreur', 'Payé', '#dff1e4', '#14622f']].map(([n, e, f, t], i) => {
  const y = 12 + i * 34;
  return `<rect x="20" y="${y}" width="200" height="28" rx="7" fill="#fff" stroke="#e0ddd5"/><circle cx="36" cy="${y + 14}" r="8" fill="#c9c6be"/><text x="51" y="${y + 18.5}" font-size="12.5" font-weight="650" fill="#16171b">${n}</text><rect x="143" y="${y + 5}" width="70" height="18" rx="6" fill="${f}"/><text x="178" y="${y + 18}" text-anchor="middle" font-size="11.5" font-weight="650" fill="${t}">${e}</text>`;
}).join('');
const ARGENT = '<text x="120" y="42" text-anchor="middle" font-size="25" font-weight="800" fill="#16171b">11\u202f970\u00a0€</text><text x="120" y="60" text-anchor="middle" font-size="12.5" fill="#55585f">encore libres</text><rect x="30" y="76" width="62" height="16" rx="4" fill="#15803d"/><rect x="94" y="76" width="82" height="16" rx="4" fill="#8d8f96"/><rect x="178" y="76" width="32" height="16" rx="4" fill="#dcd9d1"/>';

/** Les quatre étapes : onglet, titre, une phrase, dessin, détail à la demande. */
const ETAPES: [string, string, string, string, string[]][] = [
  ['Maison', 'Dessinez la maison', 'Telle qu\'elle est aujourd\'hui, pièce par pièce.', plan(false), ['Murs, portes et fenêtres, cote par cote', 'Électricité et plomberie', 'La même maison en 3D']],
  ['Maison', 'Dessinez votre projet', 'En bleu ce qui est à créer, en jaune ce qui est à démolir.', plan(true), ['La maison avant travaux, puis après travaux', 'Ce que vous prévoyez dans chaque pièce', 'Les autorisations à demander, dans Travaux']],
  ['Travaux', 'Pilotez vos artisans', 'Leurs devis, leurs tâches et leurs paiements au même endroit.', artisans(), ['Comparez les devis, acceptez le bon', 'Confiez les tâches, repérez les retards', 'Le calendrier se remplit tout seul']],
  ['Budget', 'Suivez l\'argent', 'Ce qui est payé, ce qui reste, ce qui est en retard.', ARGENT, ['Votre budget, imprévus compris', 'Les paiements prévus pour chaque artisan', 'Les aides et l\'export vers un tableur']],
];
const trait = (d: string): string => `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const AUSSI = [['Voir la maison en 3D', 'M12 3 4 7.5v9L12 21l8-4.5v-9ZM4 7.5l8 4.5 8-4.5M12 12v9'], ['Préparer les autorisations', 'M6 3h8l4 4v14H6ZM14 3v4h4M9 12h6M9 16h6'], ['Suivre le calendrier', 'M4 6h16v14H4ZM4 10h16M8 3v5M16 3v5']];
const nomTheme = (): string => ({ '': 'Thème : auto', light: 'Thème : clair', dark: 'Thème : sombre' } as Record<string, string>)[theme()] || 'Thème : auto';

/** revue : rouverte par le « ? ». */
export function ouvrir(revue: boolean): void {
  if (document.querySelector('dialog[open]')) return;
  const d = document.createElement('dialog');
  d.className = 'bienv'; d.setAttribute('aria-labelledby', 'bienv-t');
  d.innerHTML = `<h2 id="bienv-t">Votre rénovation, du plan au dernier paiement</h2>
  <p class="bvi">Vous dessinez vos travaux sur le plan, vos artisans les chiffrent et les font, et chaque paiement se compte dans votre budget.</p>
  <ol>${ETAPES.map(([o, t, x, s, L], i) => `<li><svg viewBox="0 0 240 120" aria-hidden="true"${i === 1 ? ' class="ap"' : ''}>${s}</svg><div><small>${o}</small><h3><i aria-hidden="true">${i + 1}</i>${t}</h3><p>${x}</p></div><ul hidden>${L.map((l) => `<li>${l}</li>`).join('')}</ul></li>`).join('')}</ol>
  <ul class="bva"><li><b>Et aussi</b></li>${AUSSI.map(([n, p]) => `<li>${trait(p)}${n}</li>`).join('')}</ul>
  <div class="bvb">${revue
    ? `<div class="bvl"><button type="button" data-bv="mots">Mots du bâtiment</button>${(S as any).phone ? '<button type="button" data-bv="complet">Version complète</button>' : '<button type="button" data-bv="touches">Raccourcis</button>'}<button type="button" data-bv="theme">${nomTheme()}</button></div>`
    : '<div class="bvc"><label><input type="checkbox">Ne plus afficher</label><span>Pour revoir cette page, touchez « ? » en haut à droite.</span></div>'}
   <button type="button" class="b" data-bv="detail" aria-expanded="false">Voir le détail des étapes</button><button type="button" class="b p" data-bv="ok" autofocus>OK</button></div>`;
  const retenir = () => {
    if (revue) return;
    try { (d.querySelector('input')!.checked ? localStorage : sessionStorage).setItem(FAIT, '1'); } catch { /* navigation privée : la page reviendra */ }
  };
  // les touches tapées ici (Échap comprise) ne vont pas jusqu'au plan
  d.addEventListener('keydown', (e) => e.stopPropagation());
  d.addEventListener('click', (e) => {
    e.stopPropagation();
    const b = (e.target as Element).closest<HTMLElement>('[data-bv]'), k = b?.dataset.bv; if (!b) return;
    if (k === 'detail') {
      const o = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', String(o)); b.textContent = o ? 'Masquer le détail' : 'Voir le détail des étapes';
      d.classList.toggle('det', o); d.querySelectorAll<HTMLElement>('ol ul').forEach((u) => { u.hidden = !o; });
    } else if (k === 'theme') { setTheme(({ '': 'light', light: 'dark', dark: '' } as Record<string, string>)[theme()] ?? ''); b.textContent = nomTheme(); }
    else {
      d.close();
      if (k === 'complet') void import('./tel').then((t) => t.versionComplete()); else if (k === 'mots') void import('./nav').then((n) => n.go('gloss')); else if (k === 'touches') ouvrirRaccourcis();
    }
  });
  d.addEventListener('close', () => { retenir(); d.remove(); });
  document.body.append(d);
  d.showModal();
}
