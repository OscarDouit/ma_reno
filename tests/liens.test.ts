import { describe, expect, it } from 'vitest';
import { avantElle, graphe, possibles, suite, tropTot, type Tache } from '../src/app/liens';

// Q37 : liens entre tâches et effet d'un retard. Tâches de la maison d'exemple encore à faire.
const T: Tache[] = [
  { id: 'pac', lot: 'chauf', d: '2027-01-04', w: 2, st: 'todo' },
  { id: 'elec', lot: 'elec', d: '2027-01-11', w: 3, st: 'todo' },
  { id: 'sdb', lot: 'plomb', d: '2027-01-25', w: 4, st: 'todo' },
  { id: 'placo', lot: 'iso', d: '2027-02-15', w: 4, st: 'todo' },
  { id: 'parquet', lot: 'sol', d: '2027-03-15', w: 3, st: 'todo' },
  { id: 'peint', lot: 'peint', d: '2027-04-05', w: 5, st: 'todo' },
];
const avec = (id: string, x: Partial<Tache>) => T.map((t) => (t.id === id ? { ...t, ...x } : t));

describe('liens proposés', () => {
  it('suivent les lots et les dates, sans répéter ce qui en découle', () => {
    expect(avantElle(T, 'placo').sort()).toEqual(['elec', 'pac']);
    expect(avantElle(T, 'peint')).toEqual(['parquet']); // la salle de bain vient déjà avant le parquet
    expect(avantElle(T, 'sdb')).toEqual([]); // commence avant la fin de l'électricité
  });
  it('un lot « Autre » n\'en reçoit pas, et un choix vide les retire', () => {
    expect(avantElle(avec('placo', { lot: 'autre' }), 'placo')).toEqual([]);
    expect(avantElle(avec('placo', { after: [] }), 'placo')).toEqual([]);
  });
});

describe('décaler la suite', () => {
  it('électricité de 3 à 10 semaines : placo, puis sols, puis peinture', () => {
    expect(suite(T, 'elec', { w: 10 })).toEqual([{ id: 'placo', d: '2027-03-22' }, { id: 'parquet', d: '2027-04-19' }, { id: 'peint', d: '2027-05-10' }]);
  });
  it('un retard absorbé par la marge, ou une tâche raccourcie, ne décale rien', () => {
    expect(suite(T, 'elec', { w: 5 })).toEqual([]);
    expect(suite(T, 'elec', { w: 1 })).toEqual([]);
    expect(suite(T, 'elec', { d: '2027-01-01' })).toEqual([]);
  });
  it('une tâche commencée ne bouge pas, mais le retard la traverse', () => {
    expect(suite(avec('placo', { st: 'doing' }), 'elec', { w: 20 })).toEqual([{ id: 'parquet', d: '2027-05-31' }, { id: 'peint', d: '2027-06-21' }]);
  });
  it('un nouveau lien décale la tâche elle-même', () => {
    expect(suite(T, 'sdb', { after: ['elec'] })).toEqual([{ id: 'sdb', d: '2027-02-01' }]);
    expect(suite(T, 'placo', { after: [] })).toEqual([]);
  });
  it('avancer une tâche avant la fin de celles qu\'elle attend se signale', () => {
    expect(tropTot(T, 'placo', '2027-01-25')).toEqual(['elec']);
    expect(tropTot(T, 'placo', '2027-02-08')).toEqual([]);
  });
});

describe('jamais de boucle', () => {
  it('une tâche qui attend déjà celle-ci n\'est pas possible', () => {
    const L = avec('peint', { after: ['parquet'] }).map((t) => (t.id === 'parquet' ? { ...t, after: ['placo'] } : t));
    expect(possibles(L, 'placo').sort()).toEqual(['elec', 'pac', 'sdb']);
    expect(possibles(L, 'peint')).toContain('placo');
  });
  it('deux liens contraires enregistrés en même temps : un seul compte, le calcul se termine', () => {
    const L = avec('placo', { after: ['parquet', 'placo', 'inconnue'] }).map((t) => (t.id === 'parquet' ? { ...t, after: ['placo'] } : t));
    const g = graphe(L);
    expect([...g.get('placo')!]).toEqual(['parquet']);
    expect(g.get('parquet')!.has('placo')).toBe(false);
    expect(suite(L, 'elec', { w: 30 }).length).toBeLessThan(L.length);
  });
  it('liens au hasard : aucune boucle', () => {
    let s = 7; const alea = (n: number) => (s = (s * 1103515245 + 12345) % 2147483648) % n, LOTS = ['demol', 'elec', 'iso', 'sol', 'peint', 'autre'];
    for (let k = 0; k < 200; k++) {
      const L: Tache[] = Array.from({ length: 9 }, (_, i) => ({ id: 't' + i, lot: LOTS[alea(6)], d: `2027-0${1 + alea(9)}-1${alea(9)}`, w: 1 + alea(6), st: 'todo', ...(alea(2) ? { after: ['t' + alea(9), 't' + alea(9)] } : {}) }));
      const g = graphe(L), fait = new Set<string>();
      for (let n = 0; n < 9; n++) for (const [t, P] of g) if ([...P].every((p) => fait.has(p))) fait.add(t);
      expect(fait.size).toBe(9);
    }
  });
});
