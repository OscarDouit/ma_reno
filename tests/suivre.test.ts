// Les ouvertures suivent leur pièce (audit passe 4, Q12).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { C } from '../src/app/state';
import { followOpens, followTxt } from '../src/app/follow';

const A = { id: 'a', lvl: 'l1', n: 'Séjour', type: 'sejour', x: 0, y: 0, w: 4, d: 3 };
const B = { id: 'b', lvl: 'l1', n: 'Cuisine', type: 'cuisine', x: 4, y: 0, w: 3, d: 3 };
const o = (id: string, dir: string, x: number, y: number, p = {}) => ({ id, lvl: 'l1', kind: 'fenetre', dir, x, y, w: 1, h: 1.15, sill: .95, ...p });
const poser = (...L: any[]) => { (C as any).openings = Object.fromEntries(L.map((x) => [x.id, x])); };
const suivre = (r: any, p: any) => { const f = followOpens(r, { ...r, ...p }); return { f, pos: Object.fromEntries(f.ops.map((x: any) => [x.id, [x.x, x.y]])), reste: f.left.map((x: any) => x.o.id) }; };

beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C.levels as any).l1 = { id: 'l1', n: 'RDC', o: 0, h: 2.5 };
  (C as any).rooms = { a: A, b: B };
});

describe('ouvertures et pièce', () => {
  it('pièce déplacée : la façade suit, le mur commun reste à la voisine', () => {
    poser(o('n', 'h', 2, 0), o('w', 'v', 0, 1), o('com', 'v', 4, 1.5, { kind: 'porte' }), o('loin', 'h', 5.5, 0));
    const s = suivre(A, { x: -2, y: 1 });
    expect(s.pos).toEqual({ n: [0, 1], w: [-2, 2] });
    expect(s.reste).toEqual(['com']);
    expect(followTxt(s.f)).toBe(' · 1 porte reste sur le mur de Cuisine');
  });
  it('pièce agrandie par la gauche : seul le mur de gauche entraîne sa fenêtre', () => {
    poser(o('n', 'h', 2, 0), o('w', 'v', 0, 1), o('com', 'v', 4, 1.5));
    const s = suivre(A, { x: -1, w: 5 });
    expect(s.pos).toEqual({ w: [-1, 1] }); expect(s.reste).toEqual([]);
  });
  it('mur raccourci : la fenêtre reste dans son mur, centrée s\'il est plus court qu\'elle', () => {
    poser(o('n', 'h', .6, 0));
    expect(suivre(A, { x: 1, w: 3 }).pos).toEqual({ n: [1.5, 0] });
    expect(suivre(A, { x: 3.4, w: .6 }).pos).toEqual({ n: [3.7, 0] });
  });
  it('pièce décalée d\'un centimètre à la fois : la fenêtre arrive avec elle contre la voisine', () => {
    poser(o('e', 'v', 3.9, 1)); let r: any = { ...A, x: -.1 }; (C.rooms as any).a = r;
    for (let i = 1; i <= 10; i++) { const n = { ...r, x: +(r.x + .01).toFixed(3) }, f = followOpens(r, n); for (const q of f.ops) (C.openings as any)[q.id] = q; (C.rooms as any).a = r = n; }
    expect(C.openings).toMatchObject({ e: { x: 4, y: 1 } });
  });
  it('contour libre déplacé : ses ouvertures aussi', () => {
    const P = { ...A, x: 0, y: 10, w: 4, d: 4, poly: [[0, 0], [4, 0], [4, 2], [2, 2], [2, 4], [0, 4]] };
    (C.rooms as any).a = P; poser(o('i', 'h', 3, 12), o('v', 'v', 2, 13));
    expect(suivre(P, { x: 1, y: 11 }).pos).toEqual({ i: [4, 13], v: [3, 14] });
  });
  it('terrasse déplacée : la baie de la maison ne bouge pas ; mur tracé : l\'ouverture y reste', () => {
    const T = { ...A, id: 't', type: 'exterieur', y: 3 }; (C.rooms as any).t = T; poser(o('s', 'h', 2, 3));
    expect(suivre(T, { y: 5 }).f).toEqual({ ops: [], left: [] });
    (C as any).walls = { w: { id: 'w', lvl: 'l1', a: [0, 3], b: [4, 3], k: 'porteur', t: .2 } };
    expect(suivre(A, { y: -1 }).reste).toEqual(['s']);
  });
  it('ouverture à créer, invisible en mode Existant : elle suit quand même', () => {
    poser(o('n', 'h', 2, 0, { ph: 'neuf' }));
    expect(suivre(A, { y: -1 }).pos).toEqual({ n: [2, -1] });
  });
});
