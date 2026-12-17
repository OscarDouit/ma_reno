// Quantités (métré) tirées de la maquette.
import { beforeEach, describe, expect, it } from 'vitest';
import { C } from '../src/app/state';
import { byLot, lines, measure } from '../src/app/qty';

const room = (id: string, x: number, y: number, w: number, d: number, more = {}) => ((C.rooms as any)[id] = { id, lvl: 'l0', n: id, type: 'chambre', cond: 'renover', x, y, w, d, hsp: 2.5, ...more });
beforeEach(() => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items', 'elec', 'plomb', 'tasks'] as const) (C as any)[k] = {};
  (C.levels as any).l0 = { id: 'l0', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1, ground: true };
  (C as any).meta = null;
});

describe('métré', () => {
  it('murs ouvertures déduites, plinthes sans les portes', () => {
    room('a', 0, 0, 4, 3);
    (C.openings as any).d = { id: 'd', lvl: 'l0', kind: 'porte', dir: 'h', x: 1, y: 3, w: .8, h: 2 };
    (C.openings as any).f = { id: 'f', lvl: 'l0', kind: 'fenetre', dir: 'h', x: 2, y: 0, w: 1, h: 1.2 };
    const m = measure(C.rooms.a as any);
    expect(m.sol).toBeCloseTo(12, 6);
    expect(m.murs).toBeCloseTo(14 * 2.5 - .8 * 2 - 1 * 1.2, 6);
    expect(m.plint).toBeCloseTo(14 - .8, 6);
    expect(m.portes).toBe(1); expect(m.fen).toBe(1);
  });
  it('plafond sous rampants : surface réelle plus grande que le sol', () => {
    room('c', 0, 0, 4, 4, { type: 'combles', plaf: '2y', lo: .8, hsp: 2.8 });
    const m = measure(C.rooms.c as any);
    expect(m.plaf).toBeCloseTo(16 * Math.hypot(1, 2 / 2), 4);
  });
  it('une pièce en bon état ne compte aucun travaux par défaut', () => {
    room('a', 0, 0, 4, 3, { cond: 'bon' }); room('b', 4, 0, 3, 3, { cond: 'rafraichir' });
    const L = lines(), on = L.filter(x => x.on);
    expect(on.every(x => x.r!.id === 'b')).toBe(true);
    expect(Object.keys(byLot(L))).toEqual(['peint']);
  });
});

describe('ouvertures et qui fait', () => {
  const op = (id: string, more: any) => ((C.openings as any)[id] = { id, lvl: 'l0', kind: 'porte', dir: 'v', x: 4, y: 1.5, w: .83, h: 2.04, cond: 'bon', ...more });
  beforeEach(() => { room('a', 0, 0, 4, 3); room('b', 4, 0, 3, 3) });
  it('percement selon le mur : cloison, porteur (linteau / IPN), façade', async () => {
    const { measureOps } = await import('../src/app/qty');
    op('c', { exist: false });
    (C.walls as any).w = { id: 'w', lvl: 'l0', a: [4, 0], b: [4, 3], k: 'porteur', t: .2 };
    let M = measureOps(); expect(M.oplin).toBe(1); expect(M.opcl).toBe(0); expect(M.pint).toBe(1);
    op('c', { exist: false, w: 1.6, kind: 'double' }); M = measureOps(); expect(M.opipn).toBe(1); expect(M.betud).toBe(1);
    delete (C.walls as any).w; M = measureOps(); expect(M.opcl).toBe(1);
    op('c', { exist: true, cond: 'bon' }); M = measureOps(); expect(M.opcl + M.pint).toBe(0);
    op('f', { kind: 'fenetre', dir: 'h', x: 1, y: 0, w: 1, h: 1, exist: false }); M = measureOps(); expect(M.opfac).toBe(1); expect(M.fen).toBeCloseTo(1, 6);
  });
  it('moi : matériaux seuls à 20 % ; artisan : matériaux + pose à 10 %', () => {
    const x = lines().find(l => l.P.id === 'pmur')!;
    expect(x.pro).toBeCloseTo(x.q * (7 + 21) * 1.1, 6);
    expect(x.moi).toBeCloseTo(x.q * 7 * 1.2, 6);
    (C as any).meta = { id: 'house', qty: { who: { def: 'moi' } } };
    expect(lines().find(l => l.P.id === 'pmur')!.tot).toBeCloseTo(x.moi, 6);
  });
  it('un ancien prix global est réparti entre matériaux et pose', async () => {
    const { price } = await import('../src/app/qty');
    (C as any).meta = { id: 'house', qty: { p: { pmur: 56 } } };
    expect(price('pmur')).toEqual({ f: 14, mo: 42 });
  });
});
