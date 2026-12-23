// Q1 (audit passe 4) : une pièce décalée sur sa voisine ne doit jamais empêcher de calculer les murs, donc d'ouvrir la maison.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { C } from '../src/app/state';
import { netArea, wallModel } from '../src/app/thick';
import { overlaps, slideOut } from '../src/app/overlap';

const room = (id: string, x: number, y: number, w: number, d: number, type = 'autre') => ((C.rooms as any)[id] = { id, lvl: 'l1', n: id, type, x, y, w, d });
const vide = () => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C.levels as any).l1 = { id: 'l1', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1 };
};
beforeEach(vide);

const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
// Rez-de-chaussée et étage de la maison d'exemple
const RDC: any[] = [['sejour', 0, 0, 5, 4.5], ['cuisine', 5, 0, 4, 3.5], ['entree', 5, 3.5, 1.75, 4], ['esc', 6.75, 3.5, 2.25, 2], ['wc', 6.75, 5.5, 2.25, 2], ['bureau', 0, 4.5, 5, 3]];
const ETAGE: any[] = [['ch1', 0, 0, 4.5, 4], ['ch2', 4.5, 0, 4.5, 4], ['sdb', 0, 4, 3.5, 3.5], ['palier', 3.5, 4, 3.25, 3.5], ['esc', 6.75, 4, 2.25, 1.5], ['wc', 6.75, 5.5, 2.25, 2]];

describe('pièce décalée sur sa voisine (Q1)', () => {
  it('trois pièces collées, la troisième remontée de 1 cm : les murs se calculent', () => {
    room('sejour', 0, 0, 4, 3); room('cuisine', 4, 0, 3, 3); room('chambre', 0, 2.99, 4, 3);
    const m = wallModel('l1');
    expect(m.failed).toBeFalsy();
    expect(m.fac.length).toBeGreaterThan(3);
    expect(m.outer.flat().every(Number.isFinite)).toBe(true);
  });
  it.each([['rez-de-chaussée', RDC], ['étage', ETAGE]])("maison d'exemple, %s : aucun décalage ne fait échouer les murs", (_n, plan) => {
    for (const [id] of plan) for (const [dx, dy] of DIRS) for (const pas of [.01, .02, .1, .6]) {
      vide(); for (const r of plan as any[]) room(r[0], r[1], r[2], r[3], r[4]);
      const r = (C.rooms as any)[id]; r.x = +(r.x + dx * pas).toFixed(3); r.y = +(r.y + dy * pas).toFixed(3);
      const m = wallModel('l1');
      expect(m.failed, `${id} ${dx},${dy} de ${pas} m`).toBeFalsy();
      expect(m.outer.flat().every(Number.isFinite)).toBe(true);
    }
  });
  it('si le calcul échoue pour une autre raison, les pièces restent dessinées et mesurées', () => {
    const err = vi.spyOn(console, 'warn').mockImplementation(() => {});
    room('sejour', 0, 0, 4, 3); room('cuisine', 4, 0, 3, 3);
    (C.levels as any).l1.shell = [[null, null, null]];
    const m = wallModel('l1');
    expect(m.failed).toBe(true);
    expect(m.inner).toHaveLength(7); // le mur commun une seule fois
    expect(netArea(C.rooms.sejour)).toBeCloseTo(12, 6);
    expect(err).toHaveBeenCalled(); err.mockRestore();
    // réparé dès que la cause disparaît
    delete (C.levels as any).l1.shell;
    expect(wallModel('l1').failed).toBeFalsy();
  });
});

describe('coller une pièce déplacée contre sa voisine (Q1)', () => {
  it('la pièce glisse au plus court et garde ses dimensions', () => {
    room('a', 0, 0, 4, 3); const b: any = room('b', 3.4, 0, 3, 3);
    expect(slideOut(b)).toMatchObject({ x: 4, y: 0, w: 3, d: 3 });
  });
  it('entre deux voisines trop serrées, elle ressort du côté libre', () => {
    room('a', 0, 0, 4, 3); room('c', 6, 0, 4, 3); const b: any = room('b', 3.5, .5, 3, 2);
    const q = slideOut(b); expect(q).toBeTruthy();
    expect(q).toMatchObject({ w: 3, d: 2 }); expect(overlaps(q)).toHaveLength(0);
  });
  it('sans chevauchement, rien ne bouge', () => {
    room('a', 0, 0, 4, 3); const b: any = room('b', 4, 0, 3, 3);
    expect(slideOut(b)).toMatchObject({ x: 4, y: 0 });
  });
});
