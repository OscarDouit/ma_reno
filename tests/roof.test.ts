import { describe, it, expect } from 'vitest';
import { fromPan, toPan, inPoly2, roofArea, winPos, winMove, winLabel } from '../src/app/roof';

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
  it('fenêtre de toit : cotes en vraie grandeur depuis l\'égout, le faîtage et les rives', () => {
    const G = { pans: [{ ...pan, r: 'main', li: 0 }] } as any, L = 4 / Math.cos(40 * Math.PI / 180), w = { r: 'main', pan: 0, u: 2, v: 1.5, sz: '78x98' };
    const P = winPos(G, w)!;
    expect(P.eave).toBeCloseTo(1.5 - .49); expect(P.ridge).toBeCloseTo(L - 1.5 - .49);
    // pente vers +y (bas du plan) : vu depuis le bas en regardant vers le haut du toit (+y), la droite est -x
    expect(P.right).toBeCloseTo(2 - .39); expect(P.left).toBeCloseTo(8 - 2.39);
    const m = winMove(G, w, 'eave', 1)!; expect(m.v).toBeCloseTo(1.49);
    const n = winMove(G, w, 'right', .5)!; expect(n.u).toBeCloseTo(.89);
    expect(winLabel({ sz: 'sur', cw: .6, ch: 1.2 })).toBe('60 × 120');
  });
});
