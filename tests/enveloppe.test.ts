// Enveloppe de façades : les façades ne suivent plus les pièces.
import { beforeEach, describe, expect, it } from 'vitest';
import { C } from '../src/app/state';
import { netArea, wallModel } from '../src/app/thick';
import { facLoops } from '../src/app/shell';
import { autoRooms } from '../src/app/rooms';
import { roomsOf } from '../src/app/state';

const room = (id: string, x: number, y: number, w: number, d: number) => ((C.rooms as any)[id] = { id, lvl: 'l1', n: id, type: 'autre', x, y, w, d });
const facLen = () => wallModel('l1').fac.reduce((a, s) => a + Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), 0);
beforeEach(() => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C.levels as any).l1 = { id: 'l1', n: 'Combles', o: 0, h: 2.5, ext: .3, int: .1 };
});

describe('enveloppe de façades', () => {
  it('niveau vide avec ses seules façades', () => {
    C.levels.l1.shell = [[[0, 0], [8, 0], [8, 6], [0, 6]]];
    expect(facLen()).toBeCloseTo(28, 6); expect(wallModel('l1').inner.length).toBe(0);
  });
  it("une pièce dans l'enveloppe : façade inchangée, cloison côté vide", () => {
    C.levels.l1.shell = [[[0, 0], [8, 0], [8, 6], [0, 6]]];
    room('a', 0, 0, 4, 6);
    expect(facLen()).toBeCloseTo(28, 6);
    const m = wallModel('l1'); expect(m.inner.length).toBe(1); expect(m.inner[0].a[0]).toBeCloseTo(4, 6);
    expect(netArea(C.rooms.a)).toBeCloseTo(3.95 * 6, 6);
  });
  it("contour figé d'après les pièces : supprimer une pièce garde la façade", () => {
    room('a', 0, 0, 4, 6); room('b', 4, 0, 4, 6);
    const L = facLoops('l1'); expect(L.length).toBe(1);
    C.levels.l1.shell = L; delete (C.rooms as any).b;
    expect(facLen()).toBeCloseTo(28, 6);
  });
  it("une extension hors de l'enveloppe a ses propres façades, le mur commun devient intérieur", () => {
    C.levels.l1.shell = [[[0, 0], [8, 0], [8, 6], [0, 6]]];
    room('a', 0, 0, 8, 6); room('x', 8, 0, 3, 4);
    expect(facLen()).toBeCloseTo(28 + 3 + 3 + 4 - 4 + 0, 6); // 8+6+8+(6-4) côté maison + 3+4+3 extension
    expect(wallModel('l1').inner.length).toBe(1);
  });
  it('une cloison tracée dans des façades vides crée les pièces de part et d\'autre', () => {
    C.levels.l1.shell = [[[0, 0], [8, 0], [8, 6], [0, 6]]];
    (C.walls as any).w = { id: 'w', lvl: 'l1', a: [4, 0], b: [4, 6], k: 'cloison', t: .07 };
    expect(autoRooms('l1')).toBe(2); expect(roomsOf('l1').length).toBe(2);
  });
});
