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
