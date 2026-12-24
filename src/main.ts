import '@fontsource-variable/archivo/wdth.css';
import './styles.css';
// Correctifs de la passe 4 : un fichier de style par lot, après styles.css pour pouvoir le compléter.
import './styles/lot-1a.css';
import './styles/lot-1b.css';
import './styles/lot-1c.css';
import './styles/lot-1d.css';
import './styles/lot-1e.css';
import './styles/lot-2a.css';
import './styles/lot-2b.css';
import './styles/lot-2c.css';
import './styles/lot-2d.css';
import './styles/lot-2e.css';
import './styles/lot-3a.css';
import './styles/lot-3b.css';
import './styles/lot-3c.css';
import './styles/lot-3d.css';
import './styles/lot-3e.css';
import './styles/lot-4a.css';
import './styles/lot-4b.css';
import './styles/lot-4c.css';
import './styles/lot-5a.css';
import './styles/passe-5-ordinateur.css';
import './styles/lot-5b.css';
import './styles/nav-telephone.css';
import './styles/passe-5-adresses.css';
import './styles/passe-5-destination.css';
import './styles/passe-5-relier.css';
import './styles/passe-5-chantier.css';
import './styles/passe-5-retrouver.css';
import './styles/passe-5-chercher.css';
import './styles/passe-5-appareils.css';
import './styles/passe-6-menu.css';
import { setAssetListener } from './platform/platform';
import { start } from './account/gate';
import { garderOutils } from './app/outils-pdf';

// Modules de l'application, dans l'ordre où ils s'initialisent.
import './app/typo-ecran';
import './app/titres';
import * as ref from './app/ref';
import * as state from './app/state';
import * as save from './app/save';
import * as derive from './app/derive';
import * as plan from './app/plan';
import * as openings from './app/openings';
import * as elec from './app/elec';
import * as plomb from './app/plomb';
import * as scene3d from './app/scene3d';
import * as hint from './app/hint';
import * as tools from './app/tools';
import * as calque from './app/calque';
import * as frise from './app/frise';
import * as panels from './app/panels';
import * as kbpose from './app/kbpose';
import { V } from './app/vars';
import * as nav from './app/nav';
import * as boot from './app/boot';
import * as walls from './app/walls';
import * as items from './app/items';
import * as struct from './app/struct';
import * as rules from './app/rules';
import * as rooms from './app/rooms';
import * as site from './app/site';
import * as qty from './app/qty';
import * as pay from './app/pay';
import * as guides from './app/guides';
import * as select from './app/select';
import * as phase from './app/phase';
import * as display from './app/display';
import * as wf from './app/wf';
import * as sx from './app/sx';
import * as dossierVue from './app/dossier-vue';
import * as menuis from './app/menuis';
import * as photos from './app/photos';
import * as roofui from './app/roofui';
import * as roof from './app/roof';
import * as facade from './app/facade';
import * as finish from './app/finish';
import * as walk from './app/walk';

setAssetListener(() => save.schedule());
for (const m of [ref, state, save, derive, plan, openings, elec, plomb, walls, items, struct, rules, rooms, site, qty, pay, guides, select, phase, display, wf, sx, dossierVue, menuis, photos, facade, finish, walk, hint, roofui, scene3d, tools, calque, frise, panels, nav, boot]) m.init();
start();

// Application installable et utilisable hors ligne (service worker généré au build).
if (import.meta.env.PROD) {
  navigator.serviceWorker?.addEventListener('controllerchange', () => { void garderOutils(); });
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}

// Bouton de diagnostic pour le support (?diag), chargé à part pour alléger le démarrage.
if (new URLSearchParams(location.search).has('diag')) void import('./app/diag').then((m) => m.init());

// Outils de diagnostic : ouvrir l'app avec ?debug expose l'état dans la console (window.__app).
if (new URLSearchParams(location.search).has('debug')) {
  (window as any).__app = { ref, state, save, roof, plan, elec, plomb, scene3d, nav, panels, walls, items, struct, rooms, guides };
}
// saisies par dimensions : gardées prêtes, pour que la première touche ne se perde pas
setTimeout(() => { kbpose.prete().catch(() => {}); import('./app/push').then((m) => { V.pousser = m.push; }).catch(() => {}); }, 500);
