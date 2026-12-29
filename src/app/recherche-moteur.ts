/* Moteur de la recherche, le même sur ordinateur et au téléphone (audit passe 5, NO15 et NT19).
   Il range la maison en fiches (pièces, tâches, artisans, dépenses, écrans, actions), puis note chacune d'après les mots tapés.
   Sans accents ni majuscules ; une faute de frappe n'est tolérée que si rien ne correspond exactement.
   Calcul seul : rien ici ne touche la page. */
import { C, S, eur, fd, levels, lvlName, pd, roomIn, tasks, ymd } from './state';
import { LOTS, TODAY, TYPES } from './ref';
import { roT, voit } from './droits';
import { stateTxt } from './etat';
import { versAdresse } from './adresse';
import { ecran } from './noms-ecrans';
import { pl } from './typo';

const App = S as any;
export type Groupe = 'piece' | 'tache' | 'ecran' | 'action' | 'artisan' | 'depense';
export const GROUPES: Record<Groupe, string> = { piece: 'Pièces', tache: 'Tâches', ecran: 'Écrans', action: 'Actions', artisan: 'Artisans', depense: 'Dépenses' };
/** c : clé stable, pour les derniers ouverts · n : nom · s : précision affichée · m : autres mots cherchés, avec le nom sous
    lequel les montrer quand ce sont eux qui répondent (vide : jamais montrés) · h : adresse · fais : action · a : artisan · r : rang. */
export type Fiche = { c: string; g: Groupe; n: string; s?: string; m?: [string, string][]; h?: string; fais?: string; a?: string; r?: number };

// ------------------------------------------------------------------ fiches de la maison
const points = (...x: (string | false | undefined)[]) => x.filter(Boolean).join(' · ');
const tachesDe = (a: string) => (tasks() as any[]).filter((t) => (t.a || '').trim() === a);
/** Jour d'une dépense ou d'un paiement prévu. */
const jour = (d: string) => fd(pd(d), { day: 'numeric', month: 'short', year: 'numeric' } as any);
/** Texte des dates cherchées : le mois en toutes lettres. */
const mois = (d: string) => fd(pd(d), { month: 'long', year: 'numeric' } as any);

function pieces(): Fiche[] {
  const L = (levels() as any[]).map((l) => l.id);
  return (Object.values(C.rooms) as any[]).filter((r) => L.includes(r.lvl) && (!App.phone || roomIn(r))).map((r) => ({
    c: 'piece:' + r.id, g: 'piece', n: r.n || 'Pièce', s: lvlName(r.lvl), m: [['', 'pièce ' + ((TYPES as any)[r.type] || TYPES.autre).n]],
    h: versAdresse('plan', r.lvl, r.id), r: L.indexOf(r.lvl),
  }));
}
function taches(): Fiche[] {
  return (tasks() as any[]).map((t) => {
    const lot = ((LOTS as any)[t.lot] || LOTS.autre).n, P = (t.rooms || []).map((id: string) => (C.rooms as any)[id]?.n).filter(Boolean);
    // les devis portent un montant : seulement pour qui voit ceux de la tâche
    const D = voit(t) ? (t.dv || []).map((d: any) => d.a).filter((a: string) => a && a !== t.a) : [];
    return {
      c: 'tache:' + t.id, g: 'tache', n: t.t || 'Tâche', s: points(stateTxt(t), t.a, lot),
      m: [['Pièces', P.join(', ')], ['Devis', D.join(', ')], ['', 'tâche ' + (t.rep ? 'à reprendre' : '')]],
      h: versAdresse('planning', 'tache', t.id), r: !t.d ? 1e15 : t.st === 'done' ? 2e15 - pd(t.d) : pd(t.d),
    };
  });
}
function artisans(): Fiche[] {
  const N = [...new Set((tasks() as any[]).map((t) => (t.a || '').trim()).filter((a) => a && !/^à choisir$/i.test(a)))];
  return N.map((a) => {
    const T = tachesDe(a);
    return { c: 'artisan:' + a, g: 'artisan', n: a, s: T.length > 1 ? pl(T.length, 'tâche') : T[0].t, m: [['', 'artisan entreprise']], ...(T.length > 1 ? { a } : { h: versAdresse('planning', 'tache', T[0].id) }) };
  });
}
/** Dépenses notées et paiements prévus, parmi les montants que cette personne peut voir. */
function depenses(): Fiche[] {
  const td = ymd(TODAY);
  return (tasks() as any[]).filter(voit).flatMap((t) => (t.pay || []).map((x: any): Fiche => {
    const m = +x.m || 0, d = x.p ? x.pd : x.d, tard = !x.p && x.d && x.d < td;
    return {
      c: `depense:${t.id}/${x.id}`, g: 'depense', n: x.n || (x.p ? 'Dépense' : 'Paiement'),
      s: points(eur(m), t.t, (x.p ? 'payé' : tard ? 'en retard, prévu' : 'prévu') + (d ? ' le ' + jour(d) : '')),
      m: [['Artisan', t.a || ''], ['', `${x.p ? 'dépense' : 'paiement'} ${Math.round(m)} ${m.toFixed(2)} ${d ? mois(d) : ''}`]],
      h: versAdresse('depenses', t.id, x.id), r: d ? -pd(d) : 0,
    };
  }));
}
function ecrans(): Fiche[] {
  const L = levels() as any[], tel = !!App.phone, R = Object.keys(C.rooms).length > 0, niv = L.some((l) => l.id === App.lvl) ? App.lvl : L[0]?.id;
  const e = (h: string, n: string, mots = '', s = ''): Fiche => ({ c: 'ecran:' + h, g: 'ecran', n, s, m: [['', mots]], h });
  const nom = (k: string) => ecran({ k }, 'plan');
  const plan = points('Sur le plan', L.length > 1 && lvlName(niv));
  const calques = !L.length ? [] : [
    e(versAdresse('plan', niv, 'electricite'), 'Électricité', 'prises lumières interrupteurs tableau électrique circuits', plan),
    e(versAdresse('plan', niv, 'plomberie'), 'Plomberie', 'tuyaux eau évacuations sanitaires', plan),
  ];
  const E = tel ? [
    e('#chantier', nom('chantier'), 'accueil aujourd\'hui retard'), e('#plan', 'Plan', 'niveaux'), ...calques,
    e('#planning', nom('ptasks'), 'planning travaux dates'), e('#depenses', App.art ? 'Vos montants' : nom('pdep'), 'dépenses argent payé paiements'),
    ...(App.art ? [] : [e('#budget', nom('pbud'), 'argent enveloppe corps de métier')]),
    ...(R ? [e('#maison', 'Maison 3D', 'trois dimensions visite')] : []),
    e('#dossier', nom('dossier'), 'mairie dossier permis déclaration préalable cerfa urbanisme travaux'), e('#lexique', nom('gloss'), 'glossaire lexique définitions'), e('#plus', nom('pplus'), 'réglages compte thème'),
  ] : [
    ...(tasks().length ? [e('#chantier', nom('chantier'), 'chantier travaux accueil tableau de bord avancement retard')] : []),
    e('#plan', 'Plan', 'dessiner pièces'), ...calques, ...(R ? [e('#maison', 'Maison 3D', 'trois dimensions')] : []),
    e('#planning', nom('planning'), 'planning tâches travaux dates'), e('#budget', App.art ? 'Vos montants' : nom('budget'), 'budget dépenses argent payé paiements enveloppe aides devis'),
    e('#dossier', nom('dossier'), 'mairie dossier permis déclaration préalable cerfa urbanisme travaux'),
    ...(L.length > 1 ? L.map((l) => e(versAdresse('plan', l.id), l.n || 'Niveau', 'niveau étage', 'Niveau du plan')) : []),
    ...(R ? [e('#maison/visite', 'Visiter la maison', '3D à hauteur d\'yeux marcher')] : []),
    ...(L.length ? [e('#plan/toiture', 'Toiture', 'toit pente combles fenêtre de toit', 'Sur le plan')] : []),
    e('#planning/poses', nom('board'), 'portes fenêtres murs étapes'), ...(App.art ? [] : [e('#budget/quantites', nom('qty'), 'surfaces matériaux estimation prix')]),
    e('#plan/pdf', nom('print'), 'imprimer télécharger exporter'), e('#plan/situation', nom('site'), 'adresse parcelle terrain'),
    e('#plan/fiche', nom('fiche'), 'année énergie chauffage DPE'), e('#lexique', nom('gloss'), 'glossaire lexique définitions'),
  ];
  return E.map((x, r) => ({ ...x, r }));
}
/** Ce que l'on sait faire d'ici, selon le rôle. `mode` : maison en ligne, exemple ou appareil. */
export type Contexte = { mode?: string; partage?: boolean; renommer?: boolean; theme?: string };
function actions({ mode, partage, renommer, theme }: Contexte): Fiche[] {
  const tel = !!App.phone, ro = !!App.ro, T = tasks().length > 0, ici = mode !== 'house' && mode !== 'sample';
  const a = (fais: string, n: string, mots: string, h?: string): Fiche => ({ c: 'action:' + fais, g: 'action', n, m: [['', mots]], ...(h ? { h } : { fais }) });
  const A = [
    !tel && !roT() && a('tache', 'Nouvelle tâche', 'ajouter créer travaux'),
    !tel && !ro && levels().length > 0 && a('piece', 'Ajouter une pièce', 'nouvelle créer dessiner dimensions'),
    tel && !ro && a('photo', 'Prendre une photo', 'appareil image'),
    (!ro || App.art) && T && a('depense', 'Noter une dépense', 'nouvelle ajouter ticket facture achat payer', tel ? '#depenses/nouvelle' : undefined),
    tel && !roT() && a('reprise', 'Noter un point à reprendre', 'défaut réserve malfaçon', '#chantier/reprise'),
    mode === 'house' && a('compte', partage ? 'Partage et membres' : 'Membres et compte', 'inviter partager artisan compte déconnexion'),
    mode === 'house' && !tel && a('telephone', 'Ouvrir sur mon téléphone', 'code QR viser appareil mobile'),
    !tel && ici && a('compte', 'Compte et sauvegarde', 'connexion partager'),
    !tel && renommer && a('renommer', 'Renommer la maison', 'nom changer'),
    ici && a('copie', 'Télécharger une copie', 'sauvegarde fichier exporter'),
    a('theme', theme === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre', 'affichage couleurs nuit jour'),
    !tel && a('raccourcis', 'Raccourcis clavier et souris', 'touches aide'),
  ];
  return (A.filter(Boolean) as Fiche[]).map((x, r) => ({ ...x, r }));
}
export const fiches = (ctx: Contexte = {}): Fiche[] => [...pieces(), ...taches(), ...ecrans(), ...actions(ctx), ...artisans(), ...depenses()];
/** Clé de l'écran affiché, pour les derniers ouverts. */
export function cleDe(v: any, adresse: string): string {
  if (v.k === 'room' || v.k === 'proom') return 'piece:' + v.id;
  if (v.k === 'task' || v.k === 'ptask') return 'tache:' + v.id;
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
export type Trouve = { f: Fiche; note: number; s: string };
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
    return [{ f, note, s: points(plus, f.s) }];
  });
  let L = passe(false); if (!L.length) L = passe(true);
  return L.sort((a, b) => b.note - a.note || (a.f.r ?? 0) - (b.f.r ?? 0) || a.f.n.localeCompare(b.f.n, 'fr', { numeric: true }));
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
/** Morceaux du texte à mettre en valeur : [début, fin[. */
export function trouves(t: string, q: string): [number, number][] {
  const A = aplatir(t), R: [number, number][] = [];
  for (const m of mots(q)) {
    let i = -1; const re = new RegExp(`(^|[^a-z0-9])${m}`).exec(A.t);
    if (re) i = re.index + re[1].length; else if (m.length > 2) i = A.t.indexOf(m);
    if (i >= 0) R.push([A.place[i], A.place[i + m.length] ?? t.length]);
  }
  return R.sort((a, b) => a[0] - b[0]).reduce<[number, number][]>((o, x) => { const p = o.at(-1); if (p && x[0] <= p[1]) p[1] = Math.max(p[1], x[1]); else o.push(x); return o; }, []);
}
