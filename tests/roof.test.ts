import { describe, it, expect } from 'vitest';
import { fromPan, toPan, inPoly2, roofArea } from '../src/app/roof';

const t = Math.tan(40 * Math.PI / 180);
const pan = { e0: [0, 0, 6], U: [1, 0], D: [0, 1], t, P: [[0, 0, 6], [8, 0, 6], [8, 4, 6 + 4 * t], [0, 4, 6 + 4 * t]], i: 0 };

describe('roof', () => {
  it('repère de pan : aller-retour plan ↔ (u, v)', () => {
    const p = fromPan(pan, 3, 2);
    const [u, v] = toPan(pan, p[0], p[1]);
    expect(u).toBeCloseTo(3); expect(v).toBeCloseTo(2);
    expect(p[2]).toBeCloseTo(6 + 2 * Math.sin(40 * Math.PI / 180));
  });
  it('point dans un pan', () => {
    expect(inPoly2([4, 2], pan.P)).toBe(true);
    expect(inPoly2([9, 2], pan.P)).toBe(false);
  });
  it('surface réelle de couverture = surface au sol / cos(pente)', () => {
    expect(roofArea({ pans: [pan] } as any)).toBeCloseTo(32 / Math.cos(40 * Math.PI / 180));
  });
});
