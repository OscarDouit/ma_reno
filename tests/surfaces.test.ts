// Surfaces habitable et de plancher (calcul indicatif).
import { beforeEach, describe, expect, it } from 'vitest';
import { C } from '../src/app/state';
import { hsp, levelSurf, lowH, roomSurf } from '../src/app/surfaces';
import { underRoof } from '../src/app/roof';

const room = (id: string, lvl: string, x: number, y: number, w: number, d: number, more = {}) => ((C.rooms as any)[id] = { id, lvl, n: id, type: 'autre', x, y, w, d, ...more });
beforeEach(() => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C.levels as any).l0 = { id: 'l0', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1, ground: true };
  (C.levels as any).l1 = { id: 'l1', n: 'Combles', o: 1, h: 2.5, ext: .3, int: .1 };
});

describe('surfaces', () => {
  it('pièce simple : habitable = plancher = nette quand elle est seule', () => {
    room('a', 'l0', 0, 0, 4, 3);
    const s = roomSurf(C.rooms.a);
    expect(s.hab).toBeCloseTo(12, 6); expect(s.sdp).toBeCloseTo(12, 6);
  });
  it('les cloisons comptent en surface de plancher, pas en surface habitable', () => {
    room('a', 'l0', 0, 0, 4, 3); room('b', 'l0', 4, 0, 2, 3);
    const L = levelSurf('l0');
    expect(L.sdp).toBeCloseTo(18, 6);
    expect(L.hab).toBeCloseTo(18 - .1 * 3, 6);
  });
  it('rampants : la partie de moins de 1,80 m est retirée', () => {
    // 2 pans, bas à 0,80 en haut et en bas, faîtage 2,80 : 1,80 atteint à mi-chemin du pied au faîtage
    room('c', 'l1', 0, 0, 4, 4, { plaf: '2y', lo: .8, hsp: 2.8 });
    const s = roomSurf(C.rooms.c);
    expect(s.hab).toBeCloseTo(4 * 2, 6); expect(s.low).toBeCloseTo(8, 6);
  });
  it("garage : hors surface habitable et déduit de la surface de plancher ; cave : plancher seulement", () => {
    room('g', 'l0', 0, 0, 3, 5, { type: 'garage' }); room('v', 'l0', 10, 0, 3, 3, { type: 'cave' });
    expect(roomSurf(C.rooms.g).hab).toBe(0); expect(roomSurf(C.rooms.g).sdp).toBe(0);
    expect(roomSurf(C.rooms.v).hab).toBe(0); expect(roomSurf(C.rooms.v).sdp).toBeCloseTo(9, 6);
  });
  it('sous-sol : hors surface habitable, compté en surface de plancher', () => {
    (C.levels as any).ls = { id: 'ls', n: 'Sous-sol', o: -1, h: 2.2 };
    room('f', 'ls', 0, 0, 4, 3, { type: 'buanderie' });
    expect(roomSurf(C.rooms.f).hab).toBe(0); expect(roomSurf(C.rooms.f).sdp).toBeCloseTo(12, 6);
  });
  it("combles : comptés en plancher s'ils sont aménageables, en habitable s'ils sont aménagés", () => {
    room('k', 'l1', 0, 0, 4, 4, { type: 'combles' });
    expect(roomSurf(C.rooms.k).sdp).toBe(0);
    C.rooms.k.cmb = 'able'; expect(roomSurf(C.rooms.k).sdp).toBeCloseTo(16, 6); expect(roomSurf(C.rooms.k).hab).toBe(0);
    C.rooms.k.cmb = 'amg'; expect(roomSurf(C.rooms.k).hab).toBeCloseTo(16, 6);
  });
  it("escalier : marches retirées de l'habitable ; trémie retirée au niveau du dessus", () => {
    C.levels.l1.n = 'Étage'; room('a', 'l0', 0, 0, 4, 4); room('b', 'l1', 0, 0, 4, 4);
    (C.items as any).s = { id: 's', lvl: 'l0', kind: 'escalier', x: 2, y: 2, l: 3, w: 1, rot: 0 };
    expect(roomSurf(C.rooms.a).hab).toBeCloseTo(16 - 3, 6);
    expect(roomSurf(C.rooms.a).sdp).toBeCloseTo(16, 6);
    expect(roomSurf(C.rooms.b).sdp).toBeCloseTo(16 - 3, 6);
  });
  it('combles sous la toiture : hauteurs et surface de plus de 1,80 m calculées d\'après le toit', () => {
    room('a', 'l0', 0, 0, 8, 6); room('k', 'l1', 0, 0, 8, 6, { type: 'combles', cmb: 'amg' });
    const k = C.rooms.k, s = roomSurf(k);
    expect(underRoof(k)).toBe(true);
    expect(hsp(k)).toBeGreaterThan(2.5); expect(lowH(k)).toBeLessThan(1.8);
    expect(s.hab).toBeGreaterThan(5); expect(s.hab).toBeLessThan(s.net - 5); expect(s.low).toBeCloseTo(s.net - s.hab, 0);
    (k as any).plafH = 1.7; expect(hsp(k)).toBeCloseTo(1.7, 6); expect(roomSurf(k).hab).toBe(0);
  });
});

