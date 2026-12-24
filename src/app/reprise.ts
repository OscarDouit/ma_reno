/* Ordinateur : « Continuer » rouvre la maison là où on l'avait laissée (audit passe 5, NO5).
   Par maison et sur cet appareil : l'onglet, le niveau, et la fiche ouverte. L'onglet passe par l'adresse ; le reste est
   rendu une fois la maison chargée, et seulement en venant de « Mes maisons » : recharger la page n'y change rien. */
import { mode } from '../account/session';
import { $, C, S } from './state';

const App = S as any, Data = C as any;
const ONGLETS: Record<string, string> = { plan: 'Plan', maison: 'Maison 3D', planning: 'Planning', budget: 'Budget', dossier: 'Dossier' };
const FICHES = ['room', 'task', 'qty', 'board', 'fiche', 'print', 'site'];
const DEMANDE = 'mareno.reprendre';
type Place = { o: string; lvl?: string; v?: any; n?: string };

const cle = (id: string) => 'mareno.place.' + id;
function lire(id: string): Place | null {
  try { const p = JSON.parse(localStorage.getItem(cle(id)) || 'null'); return p && Object.hasOwn(ONGLETS, p.o) ? p : null; } catch { return null; }
}
/** Une fiche se rouvre si ce qu'elle montre existe encore. */
const existe = (v: any) => !!v && FICHES.includes(v.k) && (v.k === 'room' ? !!Data.rooms[v.id] : v.k === 'task' ? !!Data.tasks[v.id] : true);

function noter(): void {
  if (!App.ready || App.phone || !mode || mode.kind === 'sample') return;
  const o = document.querySelector<HTMLElement>('header nav button[aria-current=true]')?.dataset.go;
  if (!o || !Object.hasOwn(ONGLETS, o)) return;
  const v = App.v.k === 'gloss' ? App.v.from : App.v, p: Place = { o, lvl: App.lvl ?? undefined };
  if (existe(v)) { p.v = v; if (v.k === 'room') p.n = Data.rooms[v.id].n; }
  try { localStorage.setItem(cle(mode.kind === 'house' ? mode.house : mode.id || 'local'), JSON.stringify(p)); } catch { /* stockage plein : sans gravité */ }
}
addEventListener('pagehide', noter);
document.addEventListener('visibilitychange', () => { if (document.hidden) noter(); });

/** Où « Continuer » va mener : « Budget », « Cuisine »… ou rien. */
export function lieu(id: string): string {
  const p = App.phone ? null : lire(id);
  return p ? (p.n || ONGLETS[p.o]).slice(0, 30) : '';
}
/** À ajouter à l'adresse de la maison que l'on ouvre. */
export function reprendreIci(id: string): string {
  const p = App.phone ? null : lire(id);
  if (!p) return '';
  try { sessionStorage.setItem(DEMANDE, id); } catch { /* l'onglet suffira */ }
  return '#' + p.o;
}
/** Maison effacée, ou nouvelle maison sous le même nom interne. */
export const oublierLieu = (id: string): void => { try { localStorage.removeItem(cle(id)); } catch { /* rien à oublier */ } };

let attendu: string | null = null;
try { attendu = sessionStorage.getItem(DEMANDE); sessionStorage.removeItem(DEMANDE); } catch { /* pas de reprise */ }
if (attendu) new MutationObserver((_, o) => {
  if (!App.ready) return;
  o.disconnect();
  const p = lire(attendu!);
  if (!p || App.phone || location.hash !== '#' + p.o) return;
  if (p.lvl && Data.levels[p.lvl]) App.lvl = p.lvl;
  if (existe(p.v)) { App.v = p.v; if (p.v.k === 'room') App.sel = p.v.id; }
  import('./panels').then((m) => m.renderAll());
}).observe($('#sc') as HTMLElement, { childList: true });
