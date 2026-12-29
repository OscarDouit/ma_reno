/** Porte d'entrée du Dossier et des planches PDF (audit passe 4, Q48) : leur code (dossier-lib.ts) n'est chargé
    qu'à l'ouverture, ou discrètement une fois la maison affichée. Hors ligne, il vient du cache de départ. */
import { recharger } from './recharge';
import { S } from './state';

let D: typeof import('./dossier-lib') | null = null, enCours: Promise<void> | null = null, rate = false;
const charger = (): Promise<void> => enCours ??= recharger('dossier-lib', () => import('./dossier-lib')).then((m) => { D = m; rate = false; }, (e) => { enCours = null; rate = true; throw e; });
const redessiner = () => { if (S.v.k === 'dossier' || S.v.k === 'print' || S.v.k === 'site') import('./panels').then((m) => m.sheet()); };

function vue(titre: string, dessin: 'vDossier' | 'vPrint' | 'vSite'): string {
  if (D) return D[dessin]();
  if (rate) return `<h2>${titre}</h2><p class="note" role="alert">Cette page n'a pas pu se charger. Vérifiez votre connexion, puis réessayez.</p><button class="b p" data-redos style="margin-top:12px">Réessayer</button>`;
  charger().then(redessiner, redessiner);
  return `<h2>${titre}</h2><p class="note" role="status">Chargement…</p>`;
}
export const vDossier = () => vue('Dossier', 'vDossier');
export const vSite = () => vue('Situation et cadastre', 'vSite');
export const vPrint = () => vue('Plans en PDF', 'vPrint');

/** Portes et fenêtres changées, en PDF. */
export const pdfMenuiseries = () => charger().then(() => D!.downloadMenuis());

let vu = false;
/** Préchargement discret après l'affichage de la maison, sauf si l'appareil économise les données. */
export function prechargerDossier(): void {
  if (vu || D) return; vu = true;
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  const go = () => { charger().catch(() => { vu = false; rate = false; }); };
  setTimeout(() => 'requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 4000 }) : go(), 1500);
}

export function init(): void {
  document.addEventListener('click', (e) => {
    const t = e.target as Element;
    if (t.closest('[data-gopdf]')) { S.v = { k: 'print' }; import('./panels').then((m) => m.sheet()); }
    else if (t.closest('[data-redos]')) { rate = false; import('./panels').then((m) => m.sheet()); }
  });
}
