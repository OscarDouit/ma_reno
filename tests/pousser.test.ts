// Une mesure tapée pousse la suite de la maison (audit passe 6, T1).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { C } from '../src/app/state';
import { pushPlan, pushTxt } from '../src/app/push';

const p = (id: string, x: number, y: number, w: number, d: number, o = {}) => ({ id, lvl: 'l1', n: id.toUpperCase(), type: 'autre', x, y, w, d, ...o });
const poser = (...L: any[]) => { (C as any).rooms = Object.fromEntries(L.map((r) => [r.id, r])); };
const jouer = (id: string, k: string, v: number) => pushPlan((C.rooms as any)[id], k, v);
const pos = (P: any) => Object.fromEntries(P.rooms.map((r: any) => [r.id, [r.x, r.y, r.w, r.d]]));

beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items', 'elec', 'plomb']) (C as any)[k] = {};
  (C.levels as any).l1 = { id: 'l1', n: 'RDC', o: 0, h: 2.5 };
});

describe('pièces poussées', () => {
  it('plus large : la suite se décale en chaîne, sans changer de taille', () => {
    poser(p('a', 0, 0, 4, 3), p('b', 4, 0, 3, 3), p('c', 7, 0, 2, 3), p('e', -2, 0, 2, 3));
    const P = jouer('a', 'w', 4.5);
    expect(pos(P)).toEqual({ a: [0, 0, 4.5, 3], b: [4.5, 0, 3, 3], c: [7.5, 0, 2, 3] });
    expect(pushTxt(P)).toBe(' · 2 pièces se décalent, leurs mesures ne changent pas');
  });
  it('plus profonde : même chose vers le bas', () => {
    poser(p('a', 0, 0, 4, 3), p('b', 0, 3, 4, 2), p('c', 4, 0, 2, 3));
    expect(pos(jouer('a', 'd', 3.2))).toEqual({ a: [0, 0, 4, 3.2], b: [0, 3.2, 4, 2] });
  });
  it('un espace libre se remplit d\'abord', () => {
    poser(p('a', 0, 0, 4, 3), p('b', 4.3, 0, 3, 3));
    expect(pos(jouer('a', 'w', 4.2))).toEqual({ a: [0, 0, 4.2, 3] });
    expect(pos(jouer('a', 'w', 4.5))).toEqual({ a: [0, 0, 4.5, 3], b: [4.5, 0, 3, 3] });
  });
  it('plus étroite : la suite revient ; une pièce retenue reste, et le vide est annoncé', () => {
    poser(p('a', 0, 0, 4, 3), p('b', 4, 0, 3, 3), p('c', 7, 0, 2, 3));
    expect(pos(jouer('a', 'w', 3.6))).toEqual({ a: [0, 0, 3.6, 3], b: [3.6, 0, 3, 3], c: [6.6, 0, 2, 3] });
    poser(p('a', 0, 0, 4, 3), p('b', 4, 0, 3, 6), p('c', 0, 3, 4, 3));
    const P = jouer('a', 'w', 3.6);
    expect(pos(P)).toEqual({ a: [0, 0, 3.6, 3] });
    expect(pushTxt(P)).toContain("un vide s'ouvre entre A et B");
  });
  it('contour libre poussé, placard emporté, terrasse aussi', () => {
    const L = [[0, 0], [4, 0], [4, 2], [2, 2], [2, 4], [0, 4]];
    poser(p('a', 0, 0, 4, 3), p('b', 4, 0, 4, 4, { poly: L }), p('t', 8, 0, 3, 2, { type: 'exterieur' }), p('k', 4.2, .2, 1, 1, { okOver: true }), p('m', 1, 1, 1, 1, { okOver: true }));
    const P: any = jouer('a', 'w', 4.5);
    expect(pos(P)).toEqual({ a: [0, 0, 4.5, 3], b: [4.5, 0, 4, 4], t: [8.5, 0, 3, 2], k: [4.7, .2, 1, 1] });
    expect(P.rooms[1].poly).toEqual(L);
  });
  it('une pièce à démolir et une pièce à créer ne se poussent pas', () => {
    poser(p('a', 0, 0, 4, 3, { ph: 'neuf' }), p('b', 4, 0, 3, 3, { ph: 'demol' }));
    expect(pos(jouer('a', 'w', 5))).toEqual({ a: [0, 0, 5, 3] });
  });
});

describe('ce qui suit', () => {
  const o = (id: string, dir: string, x: number, y: number) => ({ id, lvl: 'l1', kind: 'porte', dir, x, y, w: .8, h: 2.04 });
  const poserO = (...L: any[]) => { (C as any).openings = Object.fromEntries(L.map((x) => [x.id, x])); };
  const suit = (P: any, c: string) => Object.fromEntries(P[c].map((x: any) => [x.id, [x.x, x.y]]));
  it('portes et fenêtres : mur commun, façades des pièces poussées, murs qui ne bougent pas', () => {
    poser(p('a', 0, 0, 4, 3), p('b', 4, 0, 3, 3), p('c', 0, 3, 7, 3));
    poserO(o('com', 'v', 4, 1.5), o('bout', 'v', 7, 1), o('nb', 'h', 5, 0), o('na', 'h', 1, 0), o('bc', 'h', 5.5, 3), o('sud', 'h', 6, 6));
    expect(suit(jouer('a', 'w', 4.5), 'openings')).toEqual({ com: [4.5, 1.5], bout: [7.5, 1], nb: [5.5, 0] });
    // la porte entre B et C sortirait du mur commun : elle suit B
    poserO(o('bc', 'h', 4.5, 3));
    expect(suit(jouer('a', 'w', 4.5), 'openings')).toEqual({ bc: [5, 3] });
  });
  it('pièce raccourcie : sa fenêtre reste dans son mur', () => {
    poser(p('a', 0, 0, 4, 3)); poserO(o('n', 'h', 3.5, 0));
    expect(suit(jouer('a', 'w', 3), 'openings')).toEqual({ n: [2.6, 0] });
  });
  it('murs tracés : commun, façade, et long mur coupé là où il se décale', () => {
    poser(p('a', 0, 0, 4, 3), p('b', 4, 0, 3, 3), p('c', 0, 3, 4, 3));
    (C as any).walls = { com: { id: 'com', lvl: 'l1', a: [4, 0], b: [4, 3], k: 'porteur', t: .2 }, nb: { id: 'nb', lvl: 'l1', a: [4, 0], b: [7, 0], k: 'porteur', t: .3 }, ouest: { id: 'ouest', lvl: 'l1', a: [0, 0], b: [0, 6], k: 'porteur', t: .3 } };
    const w = Object.fromEntries(jouer('a', 'w', 4.5).walls.map((x: any) => [x.id, [x.a, x.b]]));
    expect(w).toEqual({ com: [[4.5, 0], [4.5, 3]], nb: [[4.5, 0], [7.5, 0]] });
    (C as any).walls = { long: { id: 'long', lvl: 'l1', a: [4, 0], b: [4, 6], k: 'porteur', t: .2 } };
    const L = jouer('a', 'w', 4.5).walls.map((x: any) => [x.a, x.b]);
    expect(L).toEqual([[[4.5, 0], [4.5, 3]], [[4, 3], [4, 6]]]);
  });
  it('escalier, poutre, prise et évier de la pièce poussée ; prise posée sur le mur qui bouge', () => {
    poser(p('a', 0, 0, 4, 3), p('b', 4, 0, 3, 3));
    (C as any).items = { e: { id: 'e', lvl: 'l1', kind: 'droit', x: 5.5, y: 1 }, p: { id: 'p', lvl: 'l1', kind: 'poutre', a: [4, 0], b: [4, 3] }, f: { id: 'f', lvl: 'l1', kind: 'droit', x: 1, y: 1 } };
    (C as any).elec = { s: { id: 's', lvl: 'l1', x: 3.95, y: 1 }, t: { id: 't', lvl: 'l1', x: 4.05, y: 1 }, u: { id: 'u', lvl: 'l1', x: .1, y: 1 } };
    (C as any).plomb = { v: { id: 'v', lvl: 'l1', x: 6, y: .1 } };
    const P: any = jouer('a', 'w', 4.5);
    expect(P.items).toMatchObject([{ id: 'e', x: 6, y: 1 }, { id: 'p', a: [4.5, 0], b: [4.5, 3] }]);
    expect(suit(P, 'elec')).toEqual({ s: [4.45, 1], t: [4.55, 1] });
    expect(suit(P, 'plomb')).toEqual({ v: [6.5, .1] });
  });
  it('façades enregistrées : elles suivent, avec un décroché, et le vide se remplit d\'abord', () => {
    poser(p('a', 0, 0, 4, 3), p('b', 4, 0, 3, 3), p('c', 0, 3, 7, 3));
    (C.levels as any).l1.shell = [[[0, 0], [7, 0], [7, 6], [0, 6]]];
    const du0 = (S: any) => S.map((P: any) => { const i = P.findIndex((q: any) => !q[0] && !q[1]); return [...P.slice(i), ...P.slice(0, i)]; });
    expect(du0(jouer('a', 'w', 4.5).shell)).toEqual([[[0, 0], [7.5, 0], [7.5, 3], [7, 3], [7, 6], [0, 6]]]);
    poser(p('a', 0, 0, 4, 6));
    expect(jouer('a', 'w', 6).shell).toBe(null);
    expect(du0(jouer('a', 'w', 7.5).shell)).toEqual([[[0, 0], [7.5, 0], [7.5, 6], [0, 6]]]);
  });
});
