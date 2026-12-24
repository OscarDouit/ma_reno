// Triphasé (électricité) et matériau des tuyaux (plomberie) : PER, multicouche, cuivre.
import { beforeEach, describe, expect, it } from 'vitest';
import { C } from '../src/app/state';
import { cCable, cIb, cWarn, isTri, phaseGap, phaseMap, suggest } from '../src/app/elec';
import { pipe } from '../src/app/plomb';

let n = 0;
const circ = (type: string, pw: number, extra: any = {}) => {
  const id = 'c' + ++n;
  (C.circuits as any)[id] = { id, type, lvl: 'l0', sec: 2.5, A: 20, grp: 1, ...extra };
  const e = 'e' + n;
  (C.elec as any)[e] = { id: e, lvl: 'l0', kind: type === 'eclairage' ? 'dcl' : 'pac', x: 1, y: 1, h: 0, st: 'neuf', circ: id, pw, wd: '' };
  return (C.circuits as any)[id];
};
beforeEach(() => {
  for (const k of ['levels', 'rooms', 'elec', 'circuits', 'plomb'] as const) (C as any)[k] = {};
  C.meta = { id: 'house', elecPh: 'tri' } as any;
});

describe('triphasé', () => {
  it('un circuit n\'est triphasé que si la maison l\'est et que le type le permet', () => {
    const p = circ('pac', 9000, { tri: 1 }), l = circ('eclairage', 300, { tri: 1 });
    expect(isTri(p)).toBe(true);
    expect(isTri(l)).toBe(false);
    C.meta = { id: 'house', elecPh: 'mono' } as any;
    expect(isTri(p)).toBe(false);
    expect(cWarn(p).join(' ')).toMatch(/monophasé/);
  });
  it('calcule le courant en 400 V et un câble à 5 conducteurs', () => {
    const p = circ('pac', 9000, { tri: 1 });
    expect(cIb(p)).toBeCloseTo(9000 / (Math.sqrt(3) * 400), 3);
    expect(suggest(p)).toEqual({ sec: 1.5, A: 16 });
    expect(cCable({ ...p, sec: 2.5 })).toBe('5G2,5');
    // plaque en triphasé : 2,5 mm² et 20 A au moins
    expect(suggest(circ('cuisson', 7000, { tri: 1 }))).toEqual({ sec: 2.5, A: 20 });
  });
  it('répartit les circuits monophasés sur les trois phases', () => {
    for (const w of [3000, 2500, 2000, 1500, 1000, 500]) circ('spe', w);
    const { M, L } = phaseMap();
    expect(new Set(Object.values(M)).size).toBe(3);
    expect(phaseGap(L)).toBeLessThan(15);
  });
  it('respecte une phase choisie à la main', () => {
    const a = circ('spe', 3000, { ph: 2 });
    circ('spe', 3000);
    expect(phaseMap().M[a.id]).toBe(2);
    expect(phaseMap(false).M[a.id]).toBe(1);
  });
});

describe('matériau des tuyaux', () => {
  it('donne la correspondance PER, multicouche et cuivre', () => {
    expect(pipe(16, 'per')).toBe('PER Ø16');
    expect(pipe(16, 'mc')).toBe('multicouche 16×2');
    expect(pipe(25, 'mc')).toBe('multicouche 26×3');
    expect(pipe(20, 'cu')).toBe('cuivre 14/16');
  });
  it('suit le choix de la maison', () => {
    expect(pipe(20)).toBe('PER Ø20');
    C.meta = { id: 'house', plMat: 'mc' } as any;
    expect(pipe(20)).toBe('multicouche 20×2');
  });
});
