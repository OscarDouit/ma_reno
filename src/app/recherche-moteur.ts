/* Moteur de la recherche, le même sur ordinateur et au téléphone (audit passe 5, NO15 et NT19).
   Il range la maison en fiches (pièces, tâches, artisans, dépenses, écrans, actions), puis note chacune d'après les mots tapés.
   Sans accents ni majuscules ; une faute de frappe n'est tolérée que si rien ne correspond exactement.
   Calcul seul : rien ici ne touche la page. */
import { C, S, eur, fd, levels, lvlName, pd, roomIn, tasks, ymd } from './state';
import { LOTS, TODAY, TYPES } from './ref';
import { roT, voit } from './droits';
import { stateTxt } from './etat';
import { lire, versAdresse } from './adresse';
import { aChoisir, artisansDe, idArtisan } from './artisans';
import { ecran } from './noms-ecrans';
import { pl } from './typo';

const App = S as any;
export type Groupe = 'piece' | 'tache' | 'ecran' | 'action' | 'artisan' | 'depense';
export const GROUPES: Record<Groupe, string> = { piece: 'Pièces', tache: 'Tâches', ecran: 'Écrans', action: 'Actions', artisan: 'Artisans', depense: 'Dépenses' };
/** c : clé stable, pour les derniers ouverts · n : nom · p : où cela se trouve, écrit à droite · i : dessin · s : précision cherchée,
    écrite sous le nom d'une dépense · m : autres mots cherchés, avec le nom sous lequel les montrer quand ce sont eux qui répondent
    (vide : jamais montrés) · h : adresse · fais : action · a : artisan · r : rang. */
export type Fiche = { c: string; g: Groupe; n: string; p: string; i: string; s?: string; m?: [string, string][]; h?: string; fais?: string; a?: string; r?: number };

// ------------------------------------------------------------------ fiches de la maison
const points = (...x: (string | false | undefined)[]) => x.filter(Boolean).join(' · ');
const tachesDe = (a: string) => (tasks() as any[]).filter((t) => (t.a || '').trim() === a);
/** Jour d'une dépense ou d'un paiement prévu. */
const jour = (d: string) => fd(pd(d), { day: 'numeric', month: 'short', year: 'numeric' } as any);
/** Texte des dates cherchées : le mois en toutes lettres. */
const mois = (d: string) => fd(pd(d), { month: 'long', year: 'numeric' } as any);

function pieces(): Fiche[] {
  const L = (levels() as any[]).map((l) => l.id);
  const R = (Object.values(C.rooms) as any[]).filter((r) => L.includes(r.lvl) && (!App.phone || roomIn(r)));
  return R.map((r) => ({
    c: 'piece:' + r.id, g: 'piece', n: r.n || 'Pièce', i: 'piece', p: R.some((x) => x !== r && x.n === r.n) ? 'Pièce, ' + lvlName(r.lvl) : 'Pièce', s: lvlName(r.lvl), m: [['', 'pièce ' + ((TYPES as any)[r.type] || TYPES.autre).n]],
    h: versAdresse('plan', r.lvl, r.id), r: L.indexOf(r.lvl),
  }));
}
function taches(): Fiche[] {
  return (tasks() as any[]).map((t) => {
    const lot = ((LOTS as any)[t.lot] || LOTS.autre).n, P = (t.rooms || []).map((id: string) => (C.rooms as any)[id]?.n).filter(Boolean);
    // les devis portent un montant : seulement pour qui voit ceux de la tâche
    const D = voit(t) ? (t.dv || []).map((d: any) => d.a).filter((a: string) => a && a !== t.a) : [];
    return {
      c: 'tache:' + t.id, g: 'tache', n: t.t || 'Tâche', i: 'outils', p: 'Tâche', s: points(stateTxt(t), t.a, lot),
      m: [['Pièces', P.join(', ')], ['Devis', D.join(', ')], ['', 'tâche ' + (t.rep ? 'à reprendre' : '')]],
      h: versAdresse('planning', 'tache', t.id), r: !t.d ? 1e15 : t.st === 'done' ? 2e15 - pd(t.d) : pd(t.d),
    };
  });
}
/** Un artisan ouvre sa fiche là où elle existe, sinon la liste de ses tâches. L'artisan qui consulte n'a pas la liste des autres,
    et ne lit pas leurs noms dans les devis. */
function artisans(): Fiche[] {
  const fiche = !App.art && lire(['artisans', '-']).v.k === 'artisan';
  const N: { id: string; n: string; lots: string[] }[] = App.art ? [...new Set((tasks() as any[]).map((t) => (t.a || '').trim()).filter((a) => a && !aChoisir(a)))].map((n) => ({ id: idArtisan(n), n, lots: [] })) : artisansDe();
  return N.map(({ id, n, lots }): Fiche => {
    const T = tachesDe(n), m = lots.filter((l) => l !== 'autre').map((l) => (LOTS as any)[l].n).join(', ');
    const V = T.length ? T : (tasks() as any[]).filter((t) => (t.dv || []).some((d: any) => (d.a || '').trim() === n));
    return { c: 'artisan:' + id, g: 'artisan', n, i: 'personne', p: m ? 'Artisan, ' + m.toLowerCase() : 'Artisan', s: V.length ? pl(V.length, 'tâche') : '', m: [['', 'artisan entreprise ' + m]],
      ...(fiche ? { h: versAdresse('artisans', id) } : V.length === 1 ? { h: versAdresse('planning', 'tache', V[0].id) } : { a: n }) };
  }).filter((f) => f.h || tachesDe(f.a!).length);
}
/** Dépenses notées et paiements prévus, parmi les montants que cette personne peut voir. */
function depenses(): Fiche[] {
  const td = ymd(TODAY);
  return (tasks() as any[]).filter(voit).flatMap((t) => (t.pay || []).map((x: any): Fiche => {
    const m = +x.m || 0, d = x.p ? x.pd : x.d, tard = !x.p && x.d && x.d < td;
    return {
      c: `depense:${t.id}/${x.id}`, g: 'depense', n: x.n || (x.p ? 'Dépense' : 'Paiement'), i: 'euro', p: x.p ? 'Dépense' : 'Paiement',
      s: points(eur(m), t.t, (x.p ? 'payé' : tard ? 'en retard, prévu' : 'prévu') + (d ? ' le ' + jour(d) : '')),
      m: [['Artisan', t.a || ''], ['', `${x.p ? 'dépense' : 'paiement'} ${Math.round(m)} ${m.toFixed(2)} ${d ? mois(d) : ''}`]],
      h: versAdresse('depenses', t.id, x.id), r: d ? -pd(d) : 0,
    };
  }));
}
function ecrans(): Fiche[] {
  const L = levels() as any[], tel = !!App.phone, R = Object.keys(C.rooms).length > 0, niv = L.some((l) => l.id === App.lvl) ? App.lvl : L[0]?.id;
  const e = (h: string, n: string, p: string, i: string, mots = ''): Fiche => ({ c: 'ecran:' + h, g: 'ecran', n, p, i, m: [['', mots]], h });
  const nom = (k: string) => ecran({ k }, 'plan');
  const E = [
    ...(L.length > 1 || tel ? [...L].reverse().map((l) => e(versAdresse('plan', l.id), l.n || 'Niveau', 'Maison, niveau', 'niveaux', 'niveau étage plan')) : []),
    e('#plan', 'Plan', 'Maison', 'piece', 'dessiner pièces niveaux'),
    ...(R ? [e('#maison', 'Maison en 3D', 'Maison', 'cube', 'trois dimensions voir' + (tel ? ' visite façade extérieur' : ''))] : []),
    ...(L.length ? [
      e(versAdresse('plan', niv, 'electricite'), 'Électricité', 'Maison', 'eclair', 'prises lumières interrupteurs tableau électrique circuits'),
      e(versAdresse('plan', niv, 'plomberie'), 'Plomberie', 'Maison', 'goutte', 'tuyaux eau évier douche évacuations sanitaires'),
    ] : []),
    e('#chantier', 'Travaux', 'Toutes les tâches', 'coche', 'chantier tâches avancement retard accueil aujourd\'hui'),
    ...(!App.art && lire(['artisans']).v.k === 'artisans' ? [e('#artisans', 'Artisans', 'Travaux', 'personne', 'devis chiffrage entreprise contact téléphone')] : []),
    e('#planning', nom('planning'), 'Travaux', 'calendrier', 'planning agenda dates échéance'),
    e('#dossier', nom('dossier'), 'Travaux', 'pdf', 'mairie dossier permis déclaration préalable cerfa urbanisme'),
    e('#budget', App.art ? 'Vos montants' : 'Paiements à faire', 'Budget', 'euro', 'budget payer dépenses argent payé facture échéance échéancier' + (App.art ? '' : ' enveloppe aides')),
    ...(tel ? [] : [
      ...(R ? [e('#maison/visite', 'Visiter la maison', 'Maison, en 3D', 'cube', 'visite hauteur d\'yeux marcher')] : []),
      ...(L.length ? [e('#plan/toiture', 'Toit', 'Maison', 'maison', 'toiture pente combles fenêtre de toit')] : []),
      e('#planning/poses', nom('board'), 'Travaux', 'coche', 'portes fenêtres murs étapes'), ...(App.art ? [] : [e('#budget/quantites', nom('qty'), 'Budget', 'metre', 'surfaces matériaux estimation prix')]),
      e('#plan/pdf', nom('print'), 'Partager ou imprimer', 'pdf', 'imprimer télécharger exporter'), e('#plan/situation', nom('site'), 'Travaux, autorisations', 'niveaux', 'adresse parcelle terrain cadastre'),
      e('#plan/fiche', nom('fiche'), 'Renommer, surfaces, énergie', 'crayon', 'année énergie chauffage DPE nom'),
    ]),
    e('#lexique', 'Mots du bâtiment', '« ? » en haut à droite', 'aide', 'aide glossaire lexique définitions'),
  ];
  return E.map((x, r) => ({ ...x, r }));
}
/** Ce que l'on sait faire d'ici, selon le rôle. `mode` : maison en ligne, exemple ou appareil. */
export type Contexte = { mode?: string; partage?: boolean; renommer?: boolean; theme?: string; maisons?: boolean };
/** Au téléphone, les deux images n'existent qu'à partir de deux pièces et d'une porte. */
const deux = () => Object.keys(C.openings).length > 0 && (Object.values(C.rooms) as any[]).filter((r) => r.type !== 'exterieur').length > 1;
function actions({ mode, partage, renommer, theme, maisons }: Contexte): Fiche[] {
  const tel = !!App.phone, ro = !!App.ro, T = tasks().length > 0, ici = mode !== 'house' && mode !== 'sample', L = levels().length > 0, R = Object.keys(C.rooms).length > 0;
  const a = (fais: string, n: string, p: string, i: string, mots: string, h?: string): Fiche => ({ c: 'action:' + fais, g: 'action', n, p, i, m: [['', mots]], ...(h ? { h } : { fais }) });
  const A = [
    !tel && !ro && L && a('porte', 'Poser une porte', 'Maison', 'porte', 'ouverture ajouter'),
    !tel && !ro && L && a('fenetre', 'Poser une fenêtre', 'Maison', 'fenetre', 'ouverture baie ajouter'),
    !tel && !ro && L && a('tracer', 'Tracer une pièce', 'Maison', 'piece', 'dessiner'),
    !tel && !ro && L && a('piece', 'Ajouter une pièce', 'Maison, par ses dimensions', 'piece', 'nouvelle créer dessiner'),
    !tel && !ro && L && a('cote', 'Écrire une cote', 'Maison', 'metre', 'mesurer longueur distance dimension mètre'),
    tel && R && a('toit', 'Toit', 'Maison en 3D', 'maison', 'toiture couverture combles'),
    !roT() && a('tache', 'Ajouter une tâche', tel ? 'Bouton +' : 'Travaux', 'outils', 'nouvelle créer travaux'),
    !ro && T && a('devis', 'Ajouter un devis', tel ? 'Bouton +' : 'Travaux, Artisans', 'pdf', 'nouveau chiffrage prix'),
    !ro && a('artisan', 'Ajouter un artisan', 'Travaux, Artisans', 'personne', 'nouveau entreprise contact'),
    tel && !ro && a('photo', 'Prendre une photo', 'Bouton +', 'image', 'appareil image'),
    (!ro || App.art) && T && a('depense', 'Noter une dépense', tel ? 'Bouton +' : 'Budget', 'euro', 'nouvelle ajouter ticket facture achat payer', tel ? '#depenses/nouvelle' : undefined),
    tel && !ro && R && a('mesure', 'Prendre une mesure', 'Bouton +', 'metre', 'cote mètre dimension hauteur plafond noter'),
    tel && !roT() && a('reprise', 'Noter un point à reprendre', 'Bouton +', 'note', 'défaut réserve malfaçon', '#chantier/reprise'),
    L && a('cotes', 'Voir les cotes', 'Maison', 'metre', 'dimensions mesures longueur afficher mètre'),
    !tel && !ro && L && a('murs', 'Épaisseur des murs', 'Maison', 'epaisseur', 'mur niveau unité'),
    !tel && !ro && L && a('hauteurs', 'Hauteur sous plafond', 'Maison, « Murs et hauteurs »', 'metre', 'plafond hauteur niveau étage'),
    !tel && R && a('facades', 'Façades', 'Maison', 'maison', 'enduit couleur extérieur'),
    R && a('couleurs', 'Couleurs des pièces', 'Maison', 'oeil', 'afficher légende'),
    ...(R && (!tel || deux()) ? [a('projet', 'Après travaux', 'Maison', 'marteau', 'projet démolir créer avenir'), a('existant', 'Avant travaux', 'Maison', 'marteau', 'existant aujourd\'hui actuel')] : []),
    !tel && !ro && L && a('importer', 'Importer un plan', 'Maison', 'image', 'photo pdf décalquer plan de fond'),
    a('partage', 'Partager ou imprimer', tel ? 'En haut' : 'En haut à droite', 'partage', 'exporter export pdf tableur excel csv agenda copie inviter'),
    mode === 'house' && a('compte', partage ? 'Partage et membres' : 'Membres et compte', 'Partager ou imprimer', 'personne', 'inviter partager artisan déconnexion'),
    mode === 'house' && !tel && a('telephone', 'Ouvrir sur mon téléphone', 'Partager ou imprimer', 'telephone', 'code QR viser appareil mobile'),
    !tel && ici && a('compte', 'Compte et sauvegarde', 'Partager ou imprimer', 'personne', 'connexion partager enregistré enregistrer'),
    !tel && renommer && a('renommer', 'Renommer la maison', 'En haut à gauche', 'crayon', 'nom changer'),
    maisons && a('maisons', 'Mes maisons', 'En haut à gauche', 'maison', 'changer accueil projet'),
    ici && a('copie', 'Télécharger une copie', 'Partager ou imprimer', 'pdf', 'sauvegarde fichier exporter enregistré enregistrer'),
    a('theme', theme === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre', '« ? » en haut à droite', 'oeil', 'affichage nuit jour'),
    !tel && a('raccourcis', 'Raccourcis clavier et souris', '« ? » en haut à droite', 'aide', 'touches'),
  ];
  return (A.filter(Boolean) as Fiche[]).map((x, r) => ({ ...x, r }));
}
export const fiches = (ctx: Contexte = {}): Fiche[] => [...actions(ctx), ...ecrans(), ...pieces(), ...taches(), ...artisans(), ...depenses()];
/** Clé de l'écran affiché, pour les derniers ouverts. */
export function cleDe(v: any, adresse: string): string {
  if (v.k === 'room' || v.k === 'proom') return 'piece:' + v.id;
  if (v.k === 'task' || v.k === 'ptask') return 'tache:' + v.id;
  if (v.k === 'artisan') return 'artisan:' + v.id;
  if (v.k === 'ppay') return `depense:${v.id}/${v.m}`;
  return 'ecran:' + adresse;
}

// ------------------------------------------------------------------ chercher
/** Texte sans accents ni majuscules ; place[i] : rang, dans le texte d'origine, du caractère qui a donné le i-ème. */
function aplatir(t: string): { t: string; place: number[] } {
  let out = ''; const place: number[] = []; let i = 0;
  for (const c of t) {
    const p = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae');
    for (let j = 0; j < p.length; j++) place.push(i);
    out += p; i += c.length;
  }
  return { t: out, place };
}
const decoupe = (t: string) => aplatir(t).t.split(/[^a-z0-9]+/).filter(Boolean);
const VIDES = new Set(['a', 'au', 'aux', 'd', 'de', 'des', 'du', 'en', 'et', 'l', 'la', 'le', 'les', 'un', 'une']);
/** Mots cherchés. Les petits mots ne comptent que s'ils sont seuls ; « 1 050 » est un seul nombre. */
export function mots(q: string): string[] { const M = decoupe(q.replace(/(\d)\s(?=\d{3}(\D|$))/g, '$1')), L = M.filter((m) => !VIDES.has(m)); return L.length ? L : M; }

/** Nombre de fautes (lettre changée, en trop, oubliée ou inversée) entre deux mots. */
function ecart(a: string, b: string): number {
  const D = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    D[i] = [i];
    for (let j = 1; j <= b.length; j++) {
      D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) D[i][j] = Math.min(D[i][j], D[i - 2][j - 2] + 1);
    }
  }
  return D[a.length][b.length];
}
/** Un nombre, ou un mot de moins de quatre lettres, se cherche tel quel. */
function proche(q: string, m: string): boolean {
  if (q.length < 4 || /\d/.test(q)) return false;
  const max = q.length > 7 ? 2 : 1;
  for (let n = Math.max(3, q.length - max); n <= Math.min(m.length, q.length + max); n++) if (ecart(q, m.slice(0, n)) <= max) return true;
  return false;
}
/** `dedans` : une partie du mot suffit (jamais pour un mot que l'on ne montre pas). */
function noter(q: string, M: string[], fautes: boolean, dedans = true): number {
  let b = 0;
  for (const m of M) b = Math.max(b, m === q ? 10 : m.startsWith(q) ? 8 : dedans && q.length > 2 && !/^\d+$/.test(q) && m.includes(q) ? 4 : fautes && proche(q, m) ? 3 : 0);
  return b;
}
/** x : ce qui a répondu sans se voir dans le nom. */
export type Trouve = { f: Fiche; note: number; s: string; x?: string };
/** Les fiches qui répondent à tous les mots, les meilleures d'abord. `recents` : clés des derniers ouverts. */
export function chercher(q: string, F: Fiche[], recents: string[] = []): Trouve[] {
  const Q = mots(q); if (!Q.length) return [];
  const debut = aplatir(q.trim()).t;
  const P = F.map((f) => ({ f, n: decoupe(f.n), s: decoupe(f.s || ''), m: (f.m || []).map(([k, t]) => ({ k, t, M: decoupe(t) })) }));
  const passe = (fautes: boolean) => P.flatMap(({ f, n, s, m }): Trouve[] => {
    let note = 0, plus = '';
    for (const mot of Q) {
      const a = noter(mot, n, fautes) * 3, b = noter(mot, s, fautes) * 1.5;
      let c = 0, x = '';
      for (const y of m) { const v = noter(mot, y.M, fautes, !!y.k); if (v > c) { c = v; x = y.k && `${y.k} : ${y.t}`; } }
      if (!a && !b && !c) return [];
      if (!a && !b && x) plus = x; // ce qui a répondu ne se voit pas : on le dit
      note += Math.max(a, b, c);
    }
    note /= Q.length;
    if (aplatir(f.n).t.startsWith(debut)) note += 4;
    if (recents.includes(f.c)) note += 2;
    return [{ f, note, s: points(plus, f.s), x: plus }];
  });
  let L = passe(false); if (!L.length) L = passe(true);
  // une dépense porte souvent le nom de sa tâche ou de son échéance : elle passe après le reste, sauf si l'on cherche un nombre
  const apres = (x: Trouve) => +(x.f.g === 'depense' && !/\d/.test(q));
  return L.sort((a, b) => apres(a) - apres(b) || b.note - a.note || (a.f.r ?? 0) - (b.f.r ?? 0) || a.f.n.localeCompare(b.f.n, 'fr', { numeric: true }));
}
/** Résultats rangés par sorte, celle du meilleur résultat en premier. */
export function ranger(L: Trouve[]): { g: Groupe; L: Trouve[] }[] {
  return (Object.keys(GROUPES) as Groupe[]).map((g) => ({ g, L: L.filter((x) => x.f.g === g) })).filter((x) => x.L.length).sort((a, b) => b.L[0].note - a.L[0].note);
}
/** Tâches et dépenses d'un artisan, choisi dans la liste. */
export const deArtisan = (a: string, F: Fiche[]): Trouve[] => {
  const T = new Set(tachesDe(a).map((t) => t.id));
  return F.filter((f) => (f.g === 'tache' && T.has(f.c.slice(6))) || (f.g === 'depense' && T.has(f.c.slice(8).split('/')[0]))).map((f) => ({ f, note: f.g === 'tache' ? 2 : 1, s: f.s || '' })).sort((x, y) => (x.f.r ?? 0) - (y.f.r ?? 0));
};
