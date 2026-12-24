/* Lien vers une tâche, à envoyer à quelqu'un qui a déjà accès à la maison (audit passe 5, NO4 et NT7).
   Seulement pour une maison en ligne. L'adresse ne porte que des identifiants : ni nom, ni montant. */
import { mode } from '../account/session';
import { S, esc } from './state';
import { versAdresse } from './adresse';

const App = S as any;
/** Au téléphone, le lien passe par le menu de partage de l'appareil, quand il existe. */
const partage = () => !!App.phone && !!navigator.share;
const lien = (id: string) => `${location.origin}${location.pathname}?m=${encodeURIComponent(mode?.kind === 'house' ? mode.house : '')}${versAdresse('planning', 'tache', id)}`;
export const lienTache = (t: { id: string }): string => (mode?.kind !== 'house' ? '' : `<p class="ltache"><button type="button" class="b s" data-lient="${esc(t.id)}">${partage() ? 'Envoyer cette tâche' : 'Copier le lien'}</button></p>`);

/** `dans` : une fenêtre ouverte rend le reste de la page inerte, la copie à l'ancienne doit s'y faire. */
export async function copier(texte: string, dans: HTMLElement = document.body): Promise<boolean> {
  try { await navigator.clipboard.writeText(texte); return true; } catch { /* presse-papiers refusé : à l'ancienne */ }
  const z = document.createElement('textarea'); z.value = texte; z.style.cssText = 'position:fixed;opacity:0'; dans.append(z); z.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* refusé aussi */ }
  z.remove(); return ok;
}
if (typeof document !== 'undefined') document.addEventListener('click', async (e) => {
  const b = (e.target as HTMLElement).closest?.<HTMLElement>('[data-lient]'); if (!b) return;
  const url = lien(b.dataset.lient!);
  if (partage()) { await navigator.share({ title: 'Ma Réno', url }).catch(() => {}); return; }
  const ok = await copier(url); b.focus({ preventScroll: true });
  const { toast } = await import('./save');
  toast(ok ? 'Lien copié. Il s\'ouvre chez les personnes qui ont accès à cette maison.' : 'Le lien n\'a pas pu être copié. Copiez l\'adresse affichée en haut du navigateur : elle mène à cette tâche.', false);
});
