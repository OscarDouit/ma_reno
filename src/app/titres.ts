/* Titre de la page par écran et par maison, et lien d'évitement (audit passe 4, Q67). */
import { $, S, meta } from './state';
import { bas, defileur, hautPanneau } from './zoom';
import { fr } from './typo';
import { ecran } from './noms-ecrans';

const App = S as any;
let compte = ''; // écran de compte ouvert par-dessus la maison (connexion, Mes maisons…)
/** À appeler quand un écran de compte s'ouvre (son titre) ou se ferme (rien). */
export function titrer(ecranCompte?: string | null): void { compte = (ecranCompte || '').trim().replace(/\s*[.!]$/, ''); maj(); }
function maj(): void {
  const t = compte ? [compte] : App.ready ? [ecran(), (meta() as any).name || 'Ma maison'] : [];
  document.title = fr([...t, 'Ma Réno'].join(' · '));
  // un seul titre principal à la fois : un écran de compte a déjà le sien
  const h = $('#h1') as HTMLElement; h.hidden = !!compte || !App.ready; h.textContent = t.join(' · ');
  const plein = ($('#app') as HTMLElement).classList.contains('dos') || App.phone;
  ($('#evit') as HTMLElement).textContent = plein ? 'Aller au contenu' : 'Aller au panneau';
}
new MutationObserver(maj).observe($('#sc') as HTMLElement, { childList: true });
// pas de vraie ancre : l'adresse après # est celle de l'onglet
($('#evit') as HTMLElement).addEventListener('click', (e) => {
  e.preventDefault();
  const p = $('#sheet') as HTMLElement, d = defileur();
  // le temps du focus seulement : sinon un clic dans le vide du panneau prendrait le focus
  p.tabIndex = -1; p.focus({ preventScroll: true }); p.addEventListener('blur', () => p.removeAttribute('tabindex'), { once: true });
  d.scrollTop = bas() && d !== p ? hautPanneau() : 0;
});
