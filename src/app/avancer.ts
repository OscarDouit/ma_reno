/* Planning et Budget : « Voir le chantier avancer » ouvre la 3D et lance la frise des dates (audit passe 5, NO14).
   L'ancien « Voir la maison en 3D » doublait l'onglet voisin. */
import { C, S, tasks } from './state';
import { V } from './vars';

const App = S as any, Data = C as any;
/** Absent sans pièces ni tâches : il n'y aurait rien à voir avancer. */
export const voirAvancer = (): string => (Object.keys(Data.rooms).length && tasks().length ? '<button class="b s" data-avancer>Voir le chantier avancer</button>' : '');

/** Lance la frise dès que la 3D est là, si l'on est resté dessus. */
async function lancer(): Promise<void> {
  const [{ G3 }, { calm }] = await Promise.all([import('./scene3d'), import('./plan')]);
  if (calm()) return; // animations réduites : la frise est là, à faire glisser soi-même
  const debut = Date.now(), t = setInterval(() => {
    if (App.mode !== '3d' || App.v.k !== 'home' || V.playing || Date.now() - debut > 20_000) { clearInterval(t); return; }
    const attend = document.getElementById('busy');
    if (!(G3 as any).r || (attend && !attend.hidden)) return;
    clearInterval(t); document.getElementById('play')?.click();
  }, 200);
}
if (typeof document !== 'undefined') document.addEventListener('click', (e) => {
  if (!(e.target as HTMLElement).closest?.('[data-avancer]')) return;
  App.sel = null;
  void Promise.all([import('./nav'), import('./frise')]).then(([n, f]) => { n.go('maison'); f.film(true); void lancer(); });
});
