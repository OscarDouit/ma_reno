/* Nom de chaque écran, pour le titre de la page (titres.ts) et les liens de retour (panels.ts). Nouvelle vue : une ligne ici.
   À part de titres.ts, qui observe la page dès l'import : les tests unitaires chargent panels.ts sans page. */
import { C, S } from './state';

const App = S as any, Data = C as any;
const VUES: Record<string, string> = {
  planning: 'Calendrier', artisans: 'Artisans', artisan: 'Artisan', ptasks: 'Tâches', budget: 'Budget', pbud: 'Budget', dossier: 'Autorisations', board: 'Suivi des poses', wfcfg: 'Étapes du suivi',
  qty: 'Quantités et estimation', gloss: 'Les mots du bâtiment', print: 'Plans en PDF', site: 'Situation et cadastre', calque: 'Plan de fond',
  fiche: 'Fiche de la maison', first: 'Premiers pas', chantier: 'Chantier', pdep: 'Dépenses', pexp: 'Dépense', ppay: 'Dépense', pplus: 'Plus', prep: 'À reprendre', pou: 'Photo à ranger', pphoto: 'Photo du chantier',
};
/** Nom de l'écran affiché. */
export function ecran(v = App.v, mode = App.mode): string {
  if (v.k === 'chantier' && !App.phone) return 'Tâches';
  if (v.k === 'task' || v.k === 'ptask') return Data.tasks[v.id]?.t || 'Tâche';
  if (v.k === 'room' || v.k === 'proom' || v.k === 'pmeas') return Data.rooms[v.id]?.n || 'Pièce';
  return VUES[v.k] || (mode === '3d' ? 'Maison 3D' : 'Plan');
}
