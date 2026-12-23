// Listes annoncées comme telles (« 1 sur 8 ») aux lecteurs d'écran, sans changer l'affichage (audit passe 4, Q70).

/** Range chaque bloc HTML dans un élément de liste ; rien si la liste est vide. */
export const liste = (blocs: string[], cls = ''): string =>
  blocs.length ? `<div role="list"${cls ? ` class="${cls}"` : ''}>${blocs.map((b) => `<div role="listitem">${b}</div>`).join('')}</div>` : '';

/** Défilement doux, sauf si la personne a demandé moins d'animations. */
export const doux = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth');
