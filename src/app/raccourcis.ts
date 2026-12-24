/* Raccourcis clavier et souris (audit passe 5, NO2) : une fenêtre par-dessus l'écran en cours, ouverte par le menu ⋯
   ou la touche « ? ». La même liste est dépliable en bas du panneau du Plan. */
import { $ } from './state';

export const listeRaccourcis = () => `<dl>
  <dt>?</dt><dd>Afficher ces raccourcis, depuis n'importe quel écran</dd><dt>Ctrl+K</dt><dd>Chercher dans la maison</dd>
  <dt>A</dt><dd>Ajouter une pièce par ses dimensions</dd><dt>Molette</dt><dd>Zoomer sous le curseur</dd><dt>Clic molette, Espace + glisser, H</dt><dd>Se déplacer (main)</dd>
  <dt>Maj + molette</dt><dd>Défiler horizontalement</dd><dt>Pavé tactile</dt><dd>Deux doigts pour se déplacer, pincer pour zoomer</dd>
  <dt>+ / − &nbsp;·&nbsp; Ctrl + / Ctrl −</dt><dd>Zoomer / dézoomer</dd><dt>Origine, Maj+1, Ctrl+0</dt><dd>Voir tout le niveau</dd>
  <dt>Flèches</dt><dd>Déplacer la vue, ou la pièce, l'ouverture ou l'équipement choisi de 1 cm (Maj : 10 cm)</dd>
  <dt>V &nbsp;·&nbsp; R &nbsp;·&nbsp; H</dt><dd>Sélection · Tracer une pièce · Main</dd><dt>M</dt><dd>Tracer un mur : tapez une longueur en cm puis Entrée pour un trait exact ; touchez à nouveau le dernier point ou Échap pour finir</dd><dt>D &nbsp;·&nbsp; F</dt><dd>Poser une porte · une fenêtre</dd><dt>G &nbsp;·&nbsp; I</dt><dd>Poser un escalier · une poutre ou un poteau</dd><dt>T &nbsp;·&nbsp; K</dt><dd>Mètre (mesurer) · Poser une cote</dd><dt>R</dt><dd>Avec un élément choisi : le faire pivoter</dd><dt>E &nbsp;·&nbsp; O</dt><dd>Calque électricité · plomberie</dd>
  <dt>Ctrl+D &nbsp;·&nbsp; Suppr</dt><dd>Dupliquer · Supprimer la pièce</dd><dt>Ctrl+Z &nbsp;·&nbsp; Échap</dt><dd>Annuler · Quitter l'outil</dd></dl>`;

/** Ouvre la fenêtre, sauf si une autre est déjà là (saisie, compte, menu). */
export function ouvrirRaccourcis(): void {
  if (document.querySelector('dialog[open]') || document.getElementById('hmpop') || ($('#app') as HTMLElement).inert) return;
  const d = document.createElement('dialog');
  d.className = 'raccourcis keys'; d.setAttribute('aria-labelledby', 'racc-t');
  d.innerHTML = `<div class="racch"><h2 id="racc-t">Raccourcis clavier et souris</h2><button class="b s" data-raccfin autofocus>Fermer</button></div>${listeRaccourcis()}`;
  // les touches tapées ici (Échap comprise) ne vont pas jusqu'au plan
  d.addEventListener('keydown', (e) => e.stopPropagation());
  d.addEventListener('click', (e) => { e.stopPropagation(); if (e.target === d || (e.target as Element).closest('[data-raccfin]')) d.close(); });
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal(); // rend le reste inerte, et le focus à la fermeture
}
