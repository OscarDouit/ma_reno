/* Première vue d'une maison : l'écran demandé par l'adresse, ou celui d'avant le rechargement (audit passe 5, NO4 et NT7).
   Une tâche ou une pièce absente de la copie de l'appareil est attendue le temps que la base réponde ; si elle n'existe
   plus, un message le dit et l'onglet reste ouvert. */
import { C, S } from './state';
import { V } from './vars';
import { mode } from '../account/session';
import { cle, lire, morceaux, poser, type Place } from './adresse';

const App = S as any, Data = C as any;
const TEXTE = { tache: ['Cette tâche n\'existe plus.', 'Cette tâche'], depense: ['Cette dépense n\'existe plus.', 'Cette dépense'], piece: ['Cette pièce n\'existe plus.', 'Cette pièce'], niveau: ['Ce niveau n\'existe plus.', 'Ce niveau'], element: ['Cet élément du plan n\'existe plus.', 'Cet élément du plan'] };
/** La base n'a pas encore répondu : la maison affichée est une copie. */
const copie = () => !!(V.stale || App.slow);
const dire = (m: string) => void import('./save').then((s) => s.toast(m, false));

/** Écran demandé mais absent : on l'attend, puis on le dit. */
export function absent(p: Place | null, demande = location.hash): void {
  if (!p?.manque) return;
  const m = TEXTE[p.manque];
  if (!copie()) { dire(m[0]); return; }
  const s = morceaux(demande)!, la = cle(), debut = Date.now();
  const t = setInterval(() => {
    if (cle() !== la) { clearInterval(t); return; } // passé à autre chose entre-temps
    const q = lire(s);
    if (!q.manque) {
      clearInterval(t);
      if (App.phone) { poser(q); void import('./panels').then((x) => x.renderAll()); } else void import('./retour-bureau').then((x) => x.ouvrir(q));
    } else if (!copie()) { clearInterval(t); dire(m[0]); }
    else if (Date.now() - debut > 12_000) { clearInterval(t); dire(`${m[1]} n'est pas dans la copie gardée sur cet appareil. Réessayez avec du réseau.`); }
  }, 250);
}
/** À appeler avant chaque dessin de la maison : ne fait quelque chose que la première fois. */
export function placer(): void {
  if (V.place || !App.ready || (mode?.kind === 'sample' && !Object.keys(Data.levels).length)) return;
  V.place = true; const demande = location.hash;
  let p: Place | null = null;
  if (!App.phone) p = V.arriver();
  // au téléphone, l'exemple, refait à chaque ouverture, commence toujours par le chantier
  else if (mode?.kind !== 'sample') { const s = morceaux(location.hash); if (s) { p = lire(s); poser(p); } }
  V.venu = !!p;
  absent(p, demande);
}
