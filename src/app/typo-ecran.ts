// Espaces insécables à l'écran (audit passe 4, Q72) : un « : », un « ? » ou un guillemet ne passe jamais seul à la ligne.
// Tout texte ajouté à la page passe par fr(), avant d'être peint. Le code, lui, continue d'écrire des espaces ordinaires.
import { fr } from './typo';

const NOMS = ['title', 'aria-label', 'placeholder', 'alt'];
/** Ni le dessin (repris tel quel dans les PDF), ni ce que la personne saisit, ni une option dont le texte sert de valeur. */
const HORS = 'svg,script,style,textarea,[contenteditable],option:not([value])';

function texte(n: Text): void {
  const t = n.data, u = fr(t);
  if (u !== t && !n.parentElement?.closest(HORS)) n.data = u;
}
function noms(e: Element): void {
  for (const a of NOMS) { const t = e.getAttribute(a); if (t) { const u = fr(t); if (u !== t) e.setAttribute(a, u); } }
}
function bloc(e: Element): void {
  if (e.parentElement?.closest('svg')) return;
  noms(e); if (e.nodeName === 'svg') return; // le nom annoncé du plan, pas son dessin
  const w = document.createTreeWalker(e, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (n) => {
    if (n.nodeName !== 'svg') return NodeFilter.FILTER_ACCEPT;
    noms(n as Element); return NodeFilter.FILTER_REJECT;
  });
  while (w.nextNode()) { const n = w.currentNode; n.nodeType === Node.TEXT_NODE ? texte(n as Text) : noms(n as Element); }
}

bloc(document.body);
new MutationObserver((L) => {
  for (const m of L) {
    if (m.target instanceof SVGElement && m.target.nodeName !== 'svg') continue;
    if (m.type === 'attributes') noms(m.target as Element);
    else if (m.type === 'characterData') texte(m.target as Text);
    else if (m.target.nodeName !== 'svg') for (const n of m.addedNodes) { if (n.nodeType === Node.TEXT_NODE) texte(n as Text); else if (n.nodeType === Node.ELEMENT_NODE) bloc(n as Element); }
  }
}).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: NOMS });
