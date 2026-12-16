// Géométrie des pièces : réunion de contours et espaces fermés par des murs.
import { describe, expect, it } from 'vitest';
import { faces, inPoly, labelPt, polyArea, rectPoly, sides, union } from '../src/app/geom';

describe('réunion de pièces', () => {
  it('entrée + cage d\'escalier voisines : une pièce en L', () => {
    const U = union(rectPoly(5, 3.5, 1.75, 4), rectPoly(6.75, 3.5, 2.25, 2))!;
    expect(U).not.toBeNull();
    expect(U.length).toBe(6);
    expect(polyArea(U)).toBeCloseTo(7 + 4.5, 3);
    expect(inPoly(U, 8, 4)).toBe(true);
    expect(inPoly(U, 8, 7)).toBe(false);
  });
  it('deux rectangles alignés : un rectangle', () => {
    const U = union(rectPoly(0, 0, 2, 3), rectPoly(2, 0, 1, 3))!;
    expect(U.length).toBe(4);
    expect(polyArea(U)).toBeCloseTo(9, 3);
  });
  it('pièces éloignées ou qui se chevauchent : refus', () => {
    expect(union(rectPoly(0, 0, 2, 2), rectPoly(3, 0, 2, 2))).toBeNull();
    expect(union(rectPoly(0, 0, 2, 2), rectPoly(1, 0, 2, 2))).toBeNull();
  });
  it('côtés et normales vers l\'intérieur', () => {
    const S = sides(rectPoly(0, 0, 2, 1));
    const top = S.find(s => s.h && s.a[1] === 0)!;
    expect(top.n[1]).toBeCloseTo(1);
  });
  it('point d\'étiquette dans une pièce en L', () => {
    const L = union(rectPoly(0, 0, 4, 1), rectPoly(0, 1, 1, 4))!;
    const [x, y] = labelPt(L);
    expect(inPoly(L, x, y)).toBe(true);
  });
});

describe('murs fermés', () => {
  const W = (pts: number[][]) => pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
  it('quatre murs : une pièce', () => {
    const F = faces(W([[0, 0], [3, 0], [3, 2], [0, 2]]));
    expect(F.length).toBe(1);
    expect(polyArea(F[0])).toBeCloseTo(6, 3);
  });
  it('forme quelconque avec un mur en biais', () => {
    const F = faces(W([[0, 0], [4, 0], [4, 2], [2, 4], [0, 4]]));
    expect(F.length).toBe(1);
    expect(polyArea(F[0])).toBeCloseTo(16 - 2, 3);
  });
  it('cloison qui coupe la pièce en deux, bout de mur isolé ignoré', () => {
    const segs = [...W([[0, 0], [4, 0], [4, 3], [0, 3]]), [[2, 0], [2, 3]], [[3, 1], [3.5, 1]]];
    const F = faces(segs as any).map(polyArea).sort();
    expect(F.length).toBe(2);
    expect(F[0]).toBeCloseTo(6, 3); expect(F[1]).toBeCloseTo(6, 3);
  });
  it('murs qui se croisent et extrémité posée au milieu d\'un mur', () => {
    const segs = [[[0, 0], [4, 0]], [[4, 0], [4, 3]], [[4, 3], [0, 3]], [[0, 3], [0, 0]], [[1, 0], [1, 3]], [[0, 1.5], [5, 1.5]]];
    expect(faces(segs as any).length).toBe(4);
  });
  it('trait ouvert : rien', () => {
    expect(faces([[[0, 0], [3, 0]], [[3, 0], [3, 2]], [[3, 2], [0, 2]]] as any).length).toBe(0);
  });
});
