import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { chercher, deArtisan, fiches, mots, ranger } from '../src/app/recherche-moteur';
import { lire, morceaux } from '../src/app/adresse';

// Chercher dans la maison (audit passe 5, NO15 et NT19)
const App = S as any, Data = C as any;
beforeEach(() => {
  Object.assign(Data, {
    levels: { l1: { id: 'l1', n: 'Rez-de-chaussée', o: 0, ground: true }, l2: { id: 'l2', n: 'Étage', o: 1 } },
    rooms: { r1: { id: 'r1', lvl: 'l1', n: 'Cuisine', type: 'cuisine' }, r2: { id: 'r2', lvl: 'l2', n: 'Chambre 1', type: 'chambre' }, r3: { id: 'r3', lvl: 'l2', n: 'Chambre 12', type: 'chambre', ph: 'neuf' } },
    tasks: {
      t1: { id: 't1', t: 'Peinture de toute la maison', lot: 'peint', a: 'Élec Moreau', st: 'todo', d: '2027-04-05', rooms: ['r1'], b: 3500, pay: [{ id: 'p1', n: 'Acompte', m: 1050.5, p: true, pd: '2026-12-02' }], dv: [{ a: 'Bains Design', m: 9 }] },
      t2: { id: 't2', t: 'Tableau électrique', lot: 'elec', a: 'Élec Moreau', st: 'done', d: '2026-11-02', rooms: [] },
      t3: { id: 't3', t: 'Mise en œuvre du parquet', lot: 'sol', a: 'à choisir', st: 'todo', d: '2027-03-15', rooms: ['r2'] },
    },
  });
  Object.assign(App, { phone: false, ro: false, art: false, lvl: 'l1', phase: 'existant' });
});
const noms = (q: string) => chercher(q, fiches()).map((x) => x.f.n);
const premier = (q: string) => noms(q)[0];

describe('recherche dans la maison', () => {
  it('ignore les accents, les majuscules, les petits mots et l\'ordre', () => {
    expect(premier('cuis')).toBe('Cuisine'); expect(premier('maison de la peinture')).toBe('Peinture de toute la maison');
    expect(premier('OEUVRE')).toBe('Mise en œuvre du parquet'); expect(premier('electrique')).toBe('Tableau électrique'); expect(noms('elec')).not.toContain('Plans en PDF'); expect(mots('de la')).toEqual(['de', 'la']);
  });
  it('met le nom exact avant le nom qui commence pareil', () => { expect(noms('chambre 1').slice(0, 2)).toEqual(['Chambre 1', 'Chambre 12']); });
  it('tolère une faute, seulement si rien ne correspond', () => {
    expect(premier('cuisnie')).toBe('Cuisine'); expect(premier('pienture')).toBe('Peinture de toute la maison'); expect(noms('zzzz')).toEqual([]); expect(noms('9999')).toEqual([]);
  });
  it('dit pourquoi une tâche répond quand son nom ne le montre pas', () => {
    expect(chercher('cuisine', fiches()).find((x) => x.f.c === 'tache:t1')!.s).toMatch(/^Pièces : Cuisine · À faire/);
    expect(chercher('bains design', fiches()).find((x) => x.f.c === 'tache:t1')!.x).toBe('Devis : Bains Design');
    expect(chercher('peinture', fiches()).find((x) => x.f.c === 'tache:t1')!.x).toBeFalsy();
  });
  it('trouve une dépense par son montant, son mois ou sa tâche', () => {
    for (const q of ['1050', '1 050', '1050,50', 'acompte décembre', 'acompte peinture']) expect(chercher(q, fiches()).map((x) => x.f.c), q).toContain('depense:t1/p1');
  });
  it('range par sorte, celle du meilleur résultat en premier', () => {
    expect(ranger(chercher('cuisine', fiches())).map((x) => x.g).slice(0, 2)).toEqual(['piece', 'tache']); expect(ranger(chercher('budget', fiches()))[0].g).toBe('ecran');
  });
  it('dit où mène chaque ligne', () => { for (const tel of [false, true]) { App.phone = tel; for (const f of fiches()) { expect(f.p, f.n).toBeTruthy(); expect(f.i, f.n).toBeTruthy(); } } });
  it('« chantier » mène à Travaux, avant les paiements « à mi-chantier »', () => {
    Data.tasks.t1.pay.push({ id: 'p2', n: 'Paiement à mi-chantier', m: 900 });
    for (const tel of [false, true]) { App.phone = tel; expect(premier('chantier')).toBe('Travaux'); expect(noms('chantier')).toContain('Paiement à mi-chantier'); }
  });
  it('« toit » mène au toit, en 3D au téléphone', () => {
    expect(chercher('toit', fiches())[0].f).toMatchObject({ n: 'Toit', h: '#plan/toiture' });
    App.phone = true; expect(chercher('toit', fiches())[0].f).toMatchObject({ n: 'Toit', p: 'Maison en 3D' });
  });
  it('trouve les niveaux, les cotes, la 3D et les gestes', () => {
    expect(premier('étage')).toBe('Étage'); expect(noms('cotes')).toContain('Voir les cotes'); expect(premier('3d')).toBe('Maison en 3D'); expect(premier('fenêtre')).toBe('Poser une fenêtre'); expect(premier('façade')).toBe('Façades');
  });
  it('un artisan mène à ses tâches et dépenses ; « à choisir » n\'en est pas un', () => {
    expect(fiches().filter((f) => f.g === 'artisan').map((f) => f.n).sort()).toEqual(['Bains Design', 'Élec Moreau']); // celui qui n'a fait qu'un devis compte aussi
    expect(deArtisan('Élec Moreau', fiches()).map((x) => x.f.c).sort()).toEqual(['depense:t1/p1', 'tache:t1', 'tache:t2']);
  });
  it('l\'artisan ne trouve ni montant, ni devis, ni paiement d\'une tâche qui ne lui est pas confiée', () => {
    Object.assign(App, { art: true, ro: true }); const F = fiches();
    expect(F.filter((f) => f.g === 'depense')).toEqual([]); expect(JSON.stringify(F)).not.toMatch(/€|1050|Acompte|Bains Design/);
    expect(F.some((f) => f.h === '#budget/quantites')).toBe(false); expect(chercher('bains design', F)).toEqual([]);
  });
  it('en lecture seule, aucune action qui modifie', () => {
    App.ro = true; for (const tel of [false, true]) { App.phone = tel; expect(fiches().filter((f) => f.g === 'action').map((f) => f.n).join()).not.toMatch(/Nouvelle|Ajouter|photo|Noter/); }
  });
  it('chaque adresse mène à un écran qui existe, sur les deux appareils', () => {
    for (const tel of [false, true]) { App.phone = tel; for (const f of fiches().filter((x) => x.h)) { const p = lire(morceaux(f.h!)!); expect(p.manque, f.h).toBeUndefined(); expect(p.v.k, f.h).not.toBe('pbig'); } }
  });
  it('au téléphone, pas de pièce absente du plan affiché', () => { App.phone = true; expect(fiches().map((f) => f.n)).not.toContain('Chambre 12'); });
});
