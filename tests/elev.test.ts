// Façades et coupe générées depuis la maquette.
import { beforeEach, describe, expect, it } from 'vitest';
import { C } from '../src/app/state';
import { alt, cutDef, elevation, section, sideName } from '../src/app/elev';

const room = (id: string, lvl: string, x: number, y: number, w: number, d: number, more = {}) => ((C.rooms as any)[id] = { id, lvl, n: id, type: 'autre', x, y, w, d, ...more });
beforeEach(() => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C.levels as any).l0 = { id: 'l0', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1, ground: true };
  (C.levels as any).l1 = { id: 'l1', n: 'Étage', o: 1, h: 2.5, ext: .3, int: .1 };
});

describe('façades et coupe', () => {
  it('altitudes au format architecte', () => {
    expect(alt(0)).toBe('±0,00'); expect(alt(2.7)).toBe('+2,70'); expect(alt(-2.4)).toBe('-2,40');
  });
  it('les façades sont nommées d\'après la flèche du Nord', () => {
    expect(sideName('s', 0)).toBe('sud'); expect(sideName('n', 90)).toBe('ouest'); expect(sideName('e', 45)).toBe('nord-est');
  });
  it('élévation : largeur extérieure (façades comprises) et hauteur des deux niveaux', () => {
    room('a', 'l0', 0, 0, 6, 4); room('b', 'l1', 0, 0, 6, 4);
    const e = elevation('s', .01)!;
    // 6 m intérieurs + 2 × 0,30 de façade, sans toit (débords) : la boîte inclut 0,5 m de terrain de chaque côté
    expect(e.box.h1 - e.box.h0).toBeGreaterThanOrEqual(6.6 + 1 - 1e-6);
    expect(e.box.z1).toBeGreaterThanOrEqual(2.5 + .2 + 2.5 - 1e-6);
    expect(e.marks.map(m => m.t)).toContain('Étage');
  });
  it('coupe automatique : en travers de la plus grande longueur, à l\'écart des cloisons', () => {
    room('a', 'l0', 0, 0, 4, 4); room('b', 'l0', 4, 0, 4, 4); room('c', 'l1', 0, 0, 8, 4);
    const c = cutDef({})!;
    expect(c.ax).toBe('x'); expect(Math.abs(c.at - 4)).toBeGreaterThanOrEqual(.3);
    const s = section(c, .01)!;
    expect(s.svg).toContain('url(#hps)'); expect(s.svg).toContain('<text');
  });
});
