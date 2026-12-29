import { beforeAll, describe, expect, it, vi } from 'vitest';
import { RMATS, matTxt } from '../src/app/roof';
import { C, S } from '../src/app/state';
import { TODAY } from '../src/app/ref';
import { lateTasks, roomCat, roomLate, roomWork } from '../src/app/derive';

let K: any;
beforeAll(async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, addListener() {} }));
  K = await import('../src/app/couverture');
});
const aire = (Q: number[][]) => Math.abs(Q.reduce((s, p, i) => { const q = Q[(i + 1) % Q.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);

describe('couvertures', () => {
  it('garde le nom des tuiles déjà enregistrées, sans les proposer', () => {
    expect(matTxt('tcanal', '')).toBe('Tuile canal, tige de botte (tuile creuse)');
    expect(matTxt('tmeca', 'rouge')).toBe('Tuile mécanique à emboîtement (à côtes, losangée), rouge');
    for (const k of ['tcanal', 'tmeca', 'tuile']) expect((RMATS as any)[k][2]).toBe(1);
  });
  it('sait dessiner chaque couverture', () => {
    const libres = ['chaume', 'solaire', 'membrane', 'vegetal'];
    for (const k of Object.keys(RMATS)) expect(!!K.TUILE[k] || libres.includes(k), k).toBe(true);
  });
  it('découpe un pan à décrochés en morceaux convexes, sans trou ni recouvrement', () => {
    const L = [[0, 0], [7, 0], [7, -2], [12, -2], [12, 4], [0, 4]], U = [[0, 0], [3, 0], [3, 2], [6, 2], [6, 0], [9, 0], [9, 5], [0, 5]];
    for (const Q of [L, U, [...L].reverse()]) {
      const M: number[][][] = K.morceaux(Q);
      expect(M.reduce((s, m) => s + aire(m), 0)).toBeCloseTo(aire(Q), 6);
      for (const m of M) { const T = m.map((p, i) => { const q = m[(i + 1) % m.length], r = m[(i + 2) % m.length]; return Math.sign((q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0])); }).filter(Boolean); expect(new Set(T).size).toBe(1); }
    }
    expect(K.morceaux([[0, 0], [8, 0], [6, 3], [2, 3]])).toHaveLength(1);
  });
});

describe('tâche en retard dans la vue 3D', () => {
  it('la pièce garde son état et reçoit une pastille', () => {
    const jour = (n: number) => new Date(+new Date(TODAY) + n * 864e5).toISOString().slice(0, 10), r = { id: 'r1' };
    (C as any).tasks = { a: { id: 'a', rooms: ['r1'], st: 'doing', d: jour(-60), w: 1 }, b: { id: 'b', rooms: ['r1'], st: 'todo', d: jour(30), w: 1 } };
    S.at = TODAY;
    expect(roomCat(r)).toBe('doing'); expect(roomLate(r)).toBe(true); expect(lateTasks()).toHaveLength(1); expect(roomWork(r)).toBe('En travaux, en retard');
    (C as any).tasks.a.st = 'done'; expect(roomLate(r)).toBe(false); expect(roomWork(r)).toBe('En travaux');
  });
});
