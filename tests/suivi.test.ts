// Suivi d'avancement : éléments suivis, étapes par défaut ou réglées par type.
import { beforeEach, describe, expect, it } from 'vitest';
import { C } from '../src/app/state';
import { isDone, isTicket, stepOf, steps, tickets, typeOf } from '../src/app/wf';

beforeEach(() => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C.levels as any).l1 = { id: 'l1', n: 'RDC', o: 0 };
  (C as any).meta = null;
});

describe('suivi', () => {
  it('seuls les éléments avec des travaux sont suivis', () => {
    (C.openings as any).a = { id: 'a', lvl: 'l1', dir: 'h', x: 1, y: 0, kind: 'porte', ph: 'garde' };
    (C.openings as any).b = { id: 'b', lvl: 'l1', dir: 'h', x: 2, y: 0, kind: 'porte', ph: 'remplace' };
    (C.walls as any).w = { id: 'w', lvl: 'l1', a: [0, 0], b: [1, 0], ph: 'demol' };
    (C.items as any).p = { id: 'p', kind: 'poutre', lvl: 'l1', a: [0, 0], b: [2, 0], ph: 'neuf' };
    expect(isTicket(C.openings.a)).toBe(false);
    expect(tickets().map((x: any) => x.id).sort()).toEqual(['b', 'p', 'w']);
    expect([typeOf(C.openings.b), typeOf(C.walls.w), typeOf(C.items.p)]).toEqual(['open', 'wall', 'struct']);
  });
  it('étape par défaut, dernière étape = terminé, workflow réglé par type', () => {
    const o = { id: 'b', lvl: 'l1', dir: 'h', kind: 'porte', ph: 'remplace' };
    expect(stepOf(o).id).toBe('todo');
    expect(isDone({ ...o, wf: 'done' })).toBe(true);
    (C as any).meta = { id: 'house', wf: { open: [{ id: 'cmd', n: 'Commandée', c: '#000' }, { id: 'pose', n: 'Posée', c: '#0a0' }] } };
    expect(steps('open').map((s: any) => s.n)).toEqual(['Commandée', 'Posée']);
    expect(steps('wall').length).toBe(4);
    expect(stepOf({ ...o, wf: 'todo' }).id).toBe('cmd'); // étape inconnue : première étape
  });
});
