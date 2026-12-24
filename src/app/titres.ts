/* Titre de la page par écran et par maison, et lien d'évitement (audit passe 4, Q67). */
import { $, C, S, meta } from './state';
import { bas, defileur, hautPanneau } from './zoom';
import { fr } from './typo';

const App = S as any, Data = C as any;
const VUES: Record<string, string> = {
  planning: 'Planning', ptasks: 'Tâches', budget: 'Budget', pbud: 'Budget', dossier: 'Dossier de mairie', board: 'Suivi des poses', wfcfg: 'Étapes du suivi',
  qty: 'Quantités et estimation', gloss: 'Les mots du bâtiment', print: 'Plans en PDF', site: 'Situation et cadastre', calque: 'Plan de fond',
  fiche: 'Fiche de la maison', first: 'Premiers pas', chantier: 'Chantier', pdep: 'Dépenses', pexp: 'Dépense', ppay: 'Dépense', pplus: 'Plus', prep: 'À reprendre', pou: 'Photo à ranger', pphoto: 'Photo du chantier',
};
/** Nom de l'écran affiché. */
export function ecran(v = App.v, mode = App.mode): string {
  if (v.k === 'task' || v.k === 'ptask') return Data.tasks[v.id]?.t || 'Tâche';
  if (v.k === 'room' || v.k === 'proom' || v.k === 'pmeas') return Data.rooms[v.id]?.n || 'Pièce';
  return VUES[v.k] || (mode === '3d' ? 'Maison 3D' : 'Plan');
}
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
