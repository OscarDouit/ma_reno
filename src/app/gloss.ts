// @ts-nocheck
// Vocabulaire du bâtiment expliqué : bulles « ? » à côté des termes techniques et petit glossaire (constat 9 de l'audit UX).
import { esc } from './state';

export const GLOSS = {
  phase: ['Avant et après travaux', 'Deux versions du même plan. « Avant travaux » (l\'existant) : la maison telle qu\'elle est. « Après travaux » (le projet) : ce que vous allez créer (en bleu) ou démolir (en jaune). Un changement fait avant se retrouve après, jamais l\'inverse. La demande d\'autorisation compare les deux.'],
  existant: ['Avant travaux (l\'existant)', 'La maison telle qu\'elle est aujourd\'hui. C\'est la base des demandes d\'autorisation.'],
  projet: ['Après travaux (le projet)', 'La maison une fois les travaux faits : pièces créées (en bleu) et démolies (en jaune). La demande d\'autorisation compare les deux versions.'],
  porteur: ['Mur porteur', 'Il soutient les planchers ou la toiture. Ne l\'ouvrez jamais sans l\'avis d\'un professionnel (bureau d\'études, maçon).'],
  cloison: ['Cloison', 'Mur fin qui sépare deux pièces sans rien porter : on peut le déplacer ou le supprimer.'],
  lot: ['Corps de métier (lot)', 'Électricité, plomberie, peinture… Sur un devis ou un plan d\'architecte, on dit aussi « lot ». Chaque tâche en a un, ce qui regroupe le calendrier et le budget par métier.'],
  cote: ['Cote', 'Une longueur écrite sur le plan, avec ses flèches. Elle apparaît à l\'impression et dans le dossier.'],
  ipn: ['IPN (poutre)', 'Poutre métallique en forme de I, posée quand on ouvre un mur porteur pour reprendre la charge.'],
  habitable: ['Surface habitable', 'Surface des pièces de vie, sans les murs, les escaliers, ni les parties de moins de 1,80 m de hauteur. Les caves et garages n\'en font pas partie.'],
  plancher: ['Surface de plancher', 'Surface retenue par la mairie pour les permis : depuis l\'intérieur des façades, cloisons comprises, sans trémies, garages ni combles non aménageables.'],
  murs: ['Surface murs déduits', 'La surface est mesurée entre les murs. Quand vous tracez une pièce voisine, le mur commun est partagé : sa moitié est retirée de chaque pièce, d\'où quelques dixièmes de m² en moins.'],
  nette: ['Surface nette au sol', 'Tout ce qui est au sol entre les murs, quelle que soit la hauteur. Sert aux quantités (revêtements de sol).'],
  emprise: ['Emprise au sol', 'L\'ombre de la maison vue du ciel, murs compris. Elle compte pour savoir si une extension demande un permis.'],
  plu: ['PLU', 'Plan local d\'urbanisme : les règles de construction de votre commune (hauteur, aspect, distances). Consultable en mairie ou sur le Géoportail de l\'urbanisme.'],
  dp: ['Déclaration préalable', 'Autorisation d\'urbanisme simple, pour les petits travaux qui changent l\'aspect de la maison ou créent jusqu\'à 20 m² (40 m² en zone urbaine).'],
  allege: ['Allège', 'Le bout de mur entre le sol et le bas d\'une fenêtre.'],
  vantail: ['Vantail', 'La partie d\'une porte ou d\'une fenêtre qui s\'ouvre. Une fenêtre classique en a deux.'],
  petitsbois: ['Petits bois', 'Les fines barres qui divisent une vitre en carreaux.'],
  galandage: ['Porte à galandage', 'Une porte coulissante qui disparaît dans le mur.'],
  rampant: ['Rampant', 'Un plafond en pente, sous le toit.'],
  faitage: ['Faîtage', 'La ligne la plus haute du toit.'],
  egout: ['Égout', 'Le bord bas du toit, là où se trouve la gouttière.'],
  rive: ['Rive', 'Le bord du toit sur le côté.'],
  giron: ['Giron', 'La profondeur d\'une marche, là où l\'on pose le pied.'],
  menuiserie: ['Menuiserie', 'Le cadre et les parties mobiles des portes et des fenêtres.'],
  situation: ['Situation de travaux', 'Une facture intermédiaire, selon l\'avancement.'],
  reserves: ['Réserves', 'Les défauts notés à la fin des travaux, que l\'artisan doit corriger.'],
  rge: ['RGE', 'La qualification demandée à l\'artisan pour ouvrir droit à certaines aides (« Reconnu garant de l\'environnement »).'],
};
/** Petit bouton « ? » qui explique un terme. */
export const tip = (k) => GLOSS[k] ? `<button type="button" class="tip" data-tip="${k}" aria-label="Qu'est-ce que « ${esc(GLOSS[k][0])} » ?">?</button>` : '';

/** « ? » dont le texte dépend de l'écran (hors glossaire). */
const AIDE = {};
export const aide = (k, t, d) => { AIDE[k] = [t, d]; return `<button type="button" class="tip" data-tip="${k}" aria-label="Explication : ${esc(t)}">?</button>`; };

/** Champ avec sa bulle. Le bouton reste hors du <label> : dedans, c'est lui que le libellé désignerait, pas le champ. */
export const champTip = (k, label) => `<div class="ftip">${label}${tip(k)}</div>`;

export function vGloss() {
  return `<p class="kick">Aide</p><h2>Les mots du bâtiment</h2><p class="lead">Les termes techniques que vous croiserez dans Ma Réno, en langage courant.</p>
  <dl class="gloss">${Object.values(GLOSS).sort((a, b) => a[0].localeCompare(b[0], 'fr')).map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>`;
}

function close() { document.getElementById('tippop')?.remove(); }
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-tip]');
  if (!b) { if (!e.target.closest?.('#tippop')) close(); return; }
  e.preventDefault(); e.stopPropagation();
  const was = document.getElementById('tippop')?.dataset.k;
  close();
  if (was === b.dataset.tip) return;
  const [t, d] = GLOSS[b.dataset.tip] || AIDE[b.dataset.tip], p = document.createElement('div');
  p.id = 'tippop'; p.className = 'tippop'; p.dataset.k = b.dataset.tip; p.setAttribute('role', 'tooltip');
  p.innerHTML = `<b>${esc(t)}</b><p>${esc(d)}</p><button type="button" class="lnk" data-go="gloss">Tous les mots du bâtiment</button>`;
  document.body.append(p);
  const r = b.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
  p.style.left = Math.max(8, Math.min(r.left - 12, innerWidth - w - 8)) + 'px';
  p.style.top = (r.bottom + 8 + h > innerHeight ? r.top - h - 8 : r.bottom + 8) + 'px';
}, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.getElementById('tippop')) { e.preventDefault(); close(); } }, true);
addEventListener('resize', close);
document.addEventListener('scroll', close, true);
