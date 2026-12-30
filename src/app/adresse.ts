/* Une adresse par écran, la même sur ordinateur et au téléphone (audit passe 5, NO4 et NT7).
   Seul endroit qui écrit et qui lit ce qui suit # :
     #plan · #plan/<niveau> · #plan/<niveau>/<pièce ou élément> · #plan/<niveau>/electricite · #plan/toiture, pdf, situation, fiche
     #maison · #maison/<niveau>/<pièce> · #maison/visite
     #planning · #planning/toutes (ancien lien : les tâches de tous) · #planning/tache/<tâche> · #planning/poses · #planning/poses/etapes
     #budget · #budget/quantites · #dossier · #dossier/<étape>
     #chantier · #chantier/reprise · #artisans · #artisans/<artisan> · #depenses/nouvelle · #depenses/<tâche>/<paiement> · #lexique
     Encore lues, d'anciens liens : #taches, #depenses, #plus.
   Des identifiants, jamais un nom ni un montant. Les liens d'e-mail (#access_token=…) ne sont pas des adresses d'écran.
   Calcul seul : rien ici ne touche la page. */
import { C, S, levels } from './state';

const App = S as any, Data = C as any;
export type Vue = { k: string; id?: string; m?: string; from?: any };
/** Où mène une adresse. `manque` : ce qu'elle montrait n'existe pas (ou pas encore ici) ; on ouvre alors l'onglet. */
export type Place = { mode: 'plan' | '3d'; sec: string; v: Vue; lvl?: string; view3?: string; layer?: string; toit?: boolean; visite?: boolean; etape?: number; manque?: 'tache' | 'depense' | 'piece' | 'element' | 'niveau' };

// ------------------------------------------------------------------ écran affiché
/** Vues d'un élément du plan ou de la maison : elles allument Plan ou Maison 3D, pas la section d'origine. */
const ELEMENTS = new Set(['home', 'room', 'wall', 'open', 'dev', 'circ', 'item', 'annot', 'multi', 'side', 'calque', 'mat', 'tab', 'reseau', 'net3', 'elev', 'roof', 'fac']);
/** Onglets qui sont des pages entières : leur vue porte le nom de l'onglet. */
export const PAGES_ENTIERES = ['chantier', 'artisans', 'planning', 'budget', 'dossier'];
/** Onglet allumé sur ordinateur. */
export function section(v: Vue = App.v): string {
  if (v.k === 'board') return 'planning';
  if (v.k === 'qty') return 'budget';
  if (v.k === 'artisan') return 'artisans';
  // sur ordinateur, la fiche d'une tâche s'ouvre à côté d'une page des Travaux ou du Budget
  if (v.k === 'task' && !App.phone) return v.from && v.from.k !== 'dossier' && PAGES_ENTIERES.includes(v.from.k) ? v.from.k : 'chantier';
  if (PAGES_ENTIERES.includes(v.k)) return v.k;
  return ELEMENTS.has(v.k) || !App.sec ? (App.mode === 'plan' ? 'plan' : 'maison') : App.sec;
}
const reseau = () => App.layer === 'elec' || App.layer === 'plomb';
const enToit = () => !!App.roofEd && App.mode === 'plan' && !reseau() && ['home', 'roof', 'room'].includes(App.v.k);
/** Écran affiché, sans son niveau ni son calque : onglet | r (racine), e (élément du plan) ou f (fiche) | vue | identifiant. */
export function cle(): string {
  const v: Vue = App.v, o = section();
  if (App.walk) return `${o}|e|visite|`;
  if (enToit()) return `${o}|f|toiture|`;
  if (v.k === 'home' || v.k === o) return `${o}|r||`;
  return `${o}|${ELEMENTS.has(v.k) ? 'e' : 'f'}|${v.k}|${v.id ?? ''}`;
}
export const genre = (c: string) => c.split('|')[1];
export const ongletDe = (c: string) => c.split('|')[0];

// ------------------------------------------------------------------ écrire
const sol = () => { const L = levels() as any[]; return (L.find((l) => l.ground) || L[0])?.id; };
export const versAdresse = (...s: (string | number | null | undefined)[]) => '#' + s.filter((x) => x != null && x !== '').map((x) => encodeURIComponent(String(x))).join('/');
const DE_VUE: Record<string, string[]> = {
  planning: ['planning'], artisans: ['artisans'], board: ['planning', 'poses'], wfcfg: ['planning', 'poses', 'etapes'],
  budget: ['budget'], qty: ['budget', 'quantites'], gloss: ['lexique'],
  fiche: ['plan', 'fiche'], print: ['plan', 'pdf'], site: ['plan', 'situation'],
  chantier: ['chantier'], prep: ['chantier', 'reprise'],
};
/** Fiches du téléphone sans adresse à elles : celle de l'écran qui est dessous. */
const SANS = new Set(['padd', 'pmes', 'pform', 'pou', 'pphoto', 'pdpc']);
/** Adresse de l'écran affiché. `etape` : étape du Dossier en cours de lecture. */
export function adresse(etape = 0): string {
  const v: Vue = SANS.has(App.v.k) ? { k: App.fond?.k || 'chantier' } : App.v;
  if (App.walk) return versAdresse('maison', 'visite');
  if (enToit()) return versAdresse('plan', 'toiture');
  if (v.k === 'task' || v.k === 'ptask') return versAdresse('planning', 'tache', v.id);
  if (v.k === 'artisan') return versAdresse('artisans', v.id);
  if (v.k === 'pexp') return versAdresse('depenses', 'nouvelle', v.id);
  if (v.k === 'ppay') return versAdresse('depenses', v.id, v.m);
  if (v.k === 'pbig' && v.id) return '#' + v.id; // l'écran demandé, à ouvrir sur un plus grand
  if (v.k === 'dossier') return versAdresse('dossier', etape > 1 ? etape : null);
  if (DE_VUE[v.k]) return versAdresse(...DE_VUE[v.k]);
  if (!ELEMENTS.has(v.k) && v.k !== 'proom') return versAdresse(App.phone ? 'plan' : section());
  if (App.mode === '3d') {
    const L = Array.isArray(App.view3) ? App.view3.filter((id: string) => Data.levels[id]) : [];
    return versAdresse('maison', L.length === 1 ? L[0] : null, v.k === 'room' ? v.id : null);
  }
  const calque = App.layer === 'elec' ? 'electricite' : App.layer === 'plomb' ? 'plomberie' : null;
  const el = v.k === 'calque' ? 'fond' : calque && v.k === 'tab' ? 'tableau' : calque && v.k === 'mat' ? 'materiel' : v.k === 'side' ? null : v.id;
  return versAdresse('plan', calque || el || App.lvl !== sol() ? App.lvl : null, calque, el);
}

// ------------------------------------------------------------------ lire
const PREMIERS = ['plan', 'maison', 'planning', 'budget', 'dossier', 'chantier', 'artisans', 'taches', 'depenses', 'plus', 'lexique'];
/** Morceaux d'une adresse d'écran, ou null si ce n'en est pas une. */
export function morceaux(hash: string): string[] | null {
  const h = hash.replace(/^#\/?/, '');
  if (!h || /[=&]/.test(h)) return null;
  try { const s = h.split('/').filter(Boolean).map(decodeURIComponent); return PREMIERS.includes(s[0]) ? s : null; } catch { return null; }
}
const PLAN: [string, string][] = [['rooms', 'room'], ['openings', 'open'], ['walls', 'wall'], ['items', 'item']];
const RESEAU: Record<string, [string, string][]> = { elec: [['elec', 'dev'], ['circuits', 'circ']], plomb: [['plomb', 'dev']] };

const PAGES: Record<string, Vue> = { toiture: { k: 'home' }, fiche: { k: 'fiche' }, pdf: { k: 'print' }, situation: { k: 'site', from: { k: 'print' } } };
function lirePlan(s: string[], tel: boolean): Place {
  const p: Place = { mode: 'plan', sec: 'plan', v: { k: 'home' }, layer: 'archi' }, seul = s.length === 1 ? PAGES[s[0]] : undefined;
  if (seul && !Data.levels[s[0]]) return { ...p, v: tel ? { k: 'pbig', id: 'plan/' + s[0] } : seul, toit: !tel && s[0] === 'toiture' };
  s.forEach((x, i) => {
    if (Data.levels[x]) { p.lvl = x; return; }
    if (x === 'electricite') { p.layer = 'elec'; return; }
    if (x === 'plomberie') { p.layer = 'plomb'; return; }
    if (x === 'fond' || p.layer !== 'archi' && (x === 'tableau' || x === 'materiel')) { p.v = { k: tel ? 'home' : x === 'fond' ? 'calque' : x === 'tableau' ? 'tab' : 'mat' }; return; }
    const [col, k] = (p.layer === 'archi' ? PLAN : RESEAU[p.layer!]).find(([c]) => Data[c]?.[x]) || [];
    // au téléphone, une pièce s'ouvre aussi sur le plan d'un réseau (audit passe 5, NT10)
    if (!col && p.layer !== 'archi' && Data.rooms[x]) { if (tel) p.v = { k: 'proom', id: x }; return; }
    if (!col) { p.manque = i === 0 ? 'niveau' : x[0] === 'r' ? 'piece' : 'element'; return; }
    if (Data[col][x].lvl && Data.levels[Data[col][x].lvl]) p.lvl = Data[col][x].lvl;
    p.v = !tel ? { k: k!, id: x } : k === 'room' ? { k: 'proom', id: x } : { k: 'home' };
  });
  return p;
}
/** Écran d'une adresse, sur cet appareil. À appeler une fois la maison chargée. */
export function lire(s: string[], tel: boolean = !!App.phone): Place {
  const [o, a, b] = s;
  const page = (sec: string, v: Vue, vt: Vue = v): Place => ({ mode: tel || ['dossier', 'plan', 'chantier'].includes(sec) ? 'plan' : '3d', sec, v: tel ? vt : v });
  if (o === 'plan') return lirePlan(s.slice(1), tel);
  if (o === 'maison') {
    const p: Place = { mode: '3d', sec: 'maison', v: { k: 'home' } };
    s.slice(1).forEach((x) => { if (x === 'visite') p.visite = true; else if (Data.levels[x]) p.view3 = x; else if (Data.rooms[x]) p.v = { k: 'room', id: x }; else p.manque = 'piece'; });
    return p;
  }
  if (o === 'planning' || o === 'taches') {
    if (a === 'tache' && b) return Data.tasks[b] ? page('planning', { k: 'task', id: b, from: { k: 'planning' } }, { k: 'ptask', id: b }) : { ...page('planning', { k: 'planning' }, { k: 'chantier' }), manque: 'tache' };
    if (a === 'poses') return page('planning', b === 'etapes' ? { k: 'wfcfg', from: { k: 'board' } } : { k: 'board' }, { k: 'pbig', id: s.join('/') });
    return page('planning', { k: 'planning' }, a === 'toutes' ? { k: 'chantier', m: a } : { k: o === 'taches' ? 'chantier' : 'planning' });
  }
  // un artisan qui ouvre ce lien n'a que ses propres tâches à voir
  if (o === 'artisans') { const v = a ? { k: 'artisan', id: a } : { k: 'artisans' }; return App.art ? lire(['chantier'], tel) : page(tel ? 'plan' : 'artisans', v, { ...v }); }
  if (o === 'budget') return page('budget', a === 'quantites' ? { k: 'qty', from: { k: 'budget' } } : { k: 'budget' }, { k: 'budget' });
  if (o === 'depenses' && a && b && a !== 'nouvelle') { // sur ordinateur, une dépense se lit dans la fiche de sa tâche
    const la = (Data.tasks[a]?.pay || []).some((x: any) => x.id === b);
    return la ? page('budget', { k: 'task', id: a, from: { k: 'budget' } }, { k: 'ppay', id: a, m: b }) : { ...page('budget', { k: 'budget' }), manque: 'depense' };
  }
  if (o === 'depenses') return page('budget', { k: 'budget' }, a === 'nouvelle' ? { k: 'pexp', ...(b && Data.tasks[b] ? { id: b } : {}) } : { k: 'budget' });
  if (o === 'dossier') return { ...page('dossier', { k: 'dossier' }), etape: Math.max(0, parseInt(a, 10) || 0) };
  if (o === 'lexique') return page('plan', { k: 'gloss', from: { k: 'home' } }, { k: 'gloss', from: { k: 'chantier' } });
  if (o === 'chantier') return page(tel ? 'plan' : 'chantier', { k: 'chantier' }, { k: a === 'reprise' ? 'prep' : 'chantier' });
  return page('plan', { k: 'home' }, { k: 'chantier' });
}
/** Met l'état d'accord avec un écran, sans rien dessiner. La toiture et la visite s'ouvrent ensuite (retour-bureau.ts). */
export function poser(p: Place): void {
  Object.assign(App, { confirm: null, mode: p.mode, sec: p.sec, v: p.v, tool: 'select', cal: [], multi: null, hov: null, circFocus: null });
  const { k, id = null } = p.v;
  App.sel = ['room', 'proom'].includes(k) ? id : null;
  App.selO = k === 'open' ? id : null; App.selW = k === 'wall' ? id : null; App.selD = k === 'dev' ? id : null;
  if (p.layer) App.layer = p.layer;
  if (p.lvl && Data.levels[p.lvl]) App.lvl = p.lvl;
  if (p.view3) App.view3 = [p.view3];
}
/** Ce que montre cette vue existe-t-il encore ? */
export function existe(v: Vue): boolean {
  const c: Record<string, string[]> = { task: ['tasks'], ptask: ['tasks'], ppay: ['tasks'], room: ['rooms'], proom: ['rooms'], open: ['openings'], wall: ['walls'], item: ['items'], dev: ['elec', 'plomb'], circ: ['circuits'] };
  return v.k !== 'multi' && (!c[v.k] || c[v.k].some((x) => !!Data[x]?.[v.id!]));
}
