// Existant / projet : statut des ouvertures et des murs, vue filtrée, suppression en projet.
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { delOp, inState, newPh, opPh, setPhase, wPh } from '../src/app/phase';
import { opens } from '../src/app/openings';
import { wallsOf } from '../src/app/walls';

beforeEach(() => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C.levels as any).l1 = { id: 'l1', n: 'RDC', o: 0 };
  (S as any).lvl = 'l1';
});

describe('statuts', () => {
  it('anciennes données : à créer, sinon d\'après l\'état', () => {
    expect(opPh({ exist: false, cond: 'bon' })).toBe('neuf');
    expect(opPh({ cond: 'renover' })).toBe('remplace');
    expect(opPh({ cond: 'rafraichir' })).toBe('reprise');
    expect(opPh({ cond: 'bon' })).toBe('garde');
    expect(opPh({ ph: 'demol', cond: 'bon' })).toBe('demol');
    expect(wPh({})).toBe('garde');
  });
  it('vue existant sans ce qui est à créer, vue projet sans ce qui est supprimé', () => {
    (C.openings as any).a = { id: 'a', lvl: 'l1', dir: 'h', x: 1, y: 0, ph: 'neuf' };
    (C.openings as any).b = { id: 'b', lvl: 'l1', dir: 'h', x: 2, y: 0, ph: 'demol' };
    (C.walls as any).w = { id: 'w', lvl: 'l1', a: [0, 0], b: [1, 0], ph: 'neuf' };
    setPhase('existant');
    expect(opens('l1').map((o: any) => o.id)).toEqual(['b']); expect(wallsOf('l1')).toEqual([]); expect(newPh()).toBe('garde');
    setPhase('projet');
    expect(opens('l1').map((o: any) => o.id)).toEqual(['a']); expect(wallsOf('l1').length).toBe(1); expect(newPh()).toBe('neuf');
    expect(inState('remplace')).toBe(true);
  });
  it('en projet, supprimer une ouverture existante la marque « à supprimer »', () => {
    setPhase('projet');
    expect(delOp({ id: 'x', dir: 'h', ph: 'garde' })[0]).toMatch(/à supprimer/);
    expect(delOp({ id: 'x', dir: 'h', ph: 'neuf' })[0]).toBe('Ouverture supprimée');
    setPhase('existant');
    expect(delOp({ id: 'x', dir: 'h', ph: 'garde' })[0]).toBe('Ouverture supprimée');
  });
});

describe('murs des pièces et structure', () => {
  it('un mur tracé démoli sur un côté de pièce : plus de mur en projet, les pièces s\'agrandissent jusqu\'à l\'axe', async () => {
    const { wallModel, netArea } = await import('../src/app/thick');
    (C.levels as any).l1 = { id: 'l1', n: 'RDC', o: 0, ext: .3, int: .1 };
    (C.rooms as any).a = { id: 'a', lvl: 'l1', n: 'a', type: 'autre', x: 0, y: 0, w: 4, d: 3 };
    (C.rooms as any).b = { id: 'b', lvl: 'l1', n: 'b', type: 'autre', x: 4, y: 0, w: 3, d: 3 };
    (C.walls as any).w = { id: 'w', lvl: 'l1', a: [4, 0], b: [4, 3], k: 'cloison', t: .07, ph: 'demol' };
    setPhase('existant');
    expect(wallModel('l1').inner.length).toBe(0); // le mur tracé (conservé ici) se dessine lui-même
    const A0 = netArea(C.rooms.a as any);
    setPhase('projet');
    expect(wallModel('l1').inner.length).toBe(0); // démoli : aucun mur entre a et b
    expect(netArea(C.rooms.a as any)).toBeGreaterThan(A0);
  });
  it('poutres : anciennes « à poser » = à créer ; masquées en existant', async () => {
    const { itemsOf } = await import('../src/app/items');
    (C.items as any).p = { id: 'p', kind: 'poutre', lvl: 'l1', a: [0, 0], b: [2, 0], p: 'IPN', cond: 'renover' };
    (C.items as any).q = { id: 'q', kind: 'poutre', lvl: 'l1', a: [0, 1], b: [2, 1], p: 'IPN', cond: 'bon' };
    setPhase('existant'); expect(itemsOf('l1').map((x: any) => x.id)).toEqual(['q']);
    setPhase('projet'); expect(itemsOf('l1').length).toBe(2);
  });
});
