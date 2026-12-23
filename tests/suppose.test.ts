// Travaux supposés tant que la personne n'a pas répondu (audit passe 4, Q19).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { C, S } from '../src/app/state';
import { chosen, isSup, newCond, supRooms } from '../src/app/suppose';
import { lines } from '../src/app/qty';

const R = { id: 'r', lvl: 'l1', n: 'Séjour', type: 'sejour', x: 0, y: 0, w: 5, d: 4 };
beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items', 'elec', 'plomb', 'tasks'] as const) (C as any)[k] = {};
  (C.levels as any).l1 = { id: 'l1', n: 'RDC', o: 0, h: 2.5, ground: true };
  (C as any).meta = null; (S as any).phase = 'existant';
});

describe('travaux supposés', () => {
  it('d\'après le type de projet ; rien à supposer pour une pièce à créer', () => {
    expect(newCond()).toEqual({ cond: 'renover', sup: 1 });
    (C as any).meta = { id: 'house', proj: 'rafraichir' };
    expect(newCond()).toEqual({ cond: 'rafraichir', sup: 1 });
    (S as any).phase = 'projet';
    expect(newCond()).toEqual({ cond: 'renover' });
  });
  it('une réponse retire « supposé », une maison déjà enregistrée ne change pas', () => {
    expect(chosen({ ...R, ...newCond() }, { ph: 'garde', cond: 'renover' })).toEqual({ ...R, ph: 'garde', cond: 'renover' });
    (C.rooms as any).r = { ...R, cond: 'renover' };
    expect(supRooms()).toEqual([]);
    const tot = () => lines().filter((x: any) => x.on).reduce((a: number, x: any) => a + x.tot, 0), avant = tot();
    expect(avant).toBeGreaterThan(0);
    (C.rooms as any).r = { ...R, ...newCond() };
    expect(supRooms().map((r: any) => r.id)).toEqual(['r']);
    expect(tot()).toBe(avant);
    expect(isSup({ ...R, ...newCond(), ph: 'demol' })).toBe(false);
  });
});
