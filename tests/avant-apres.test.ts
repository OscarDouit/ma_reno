// Avant et après travaux : un changement fait avant se retrouve après, jamais l'inverse.
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../src/app/panels', () => ({ renderAll: () => {}, safeSheet: () => {}, sheet: () => {} }));
const M = async () => { document.body.innerHTML = '<div id="app"></div><div id="stage"><div id="hint"></div></div><div id="toast"><span id="tmsg"></span><button id="undo"></button></div><button id="hundo"></button><button id="hredo"></button><div id="hist"></div><svg id="plan"></svg><div id="tools"></div><div id="sheet"></div>'; const [st, sv, ph] = await Promise.all([import('../src/app/state'), import('../src/app/save'), import('../src/app/phase')]); await import('../src/app/avant-apres'); return { ...st, ...sv, ...ph } as any; };
let m: any;
beforeEach(async () => {
  m = await M(); const { C, S } = m;
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items', 'tasks']) C[k] = {};
  S.ro = false; S.ready = true; S.lvl = 'l'; C.levels.l = { id: 'l', n: 'RDC', o: 0, ext: .3, int: .1, ground: true };
  C.rooms.a = { id: 'a', lvl: 'l', n: 'A', type: 'sejour', x: 0, y: 0, w: 4, d: 3 }; C.rooms.b = { id: 'b', lvl: 'l', n: 'B', type: 'bureau', x: 4, y: 0, w: 3, d: 3 };
  C.openings.p = { id: 'p', lvl: 'l', kind: 'porte', dir: 'v', x: 4, y: 1.5, w: .8, h: 2.1 }; C.openings.f = { id: 'f', lvl: 'l', kind: 'fenetre', dir: 'h', x: 5.5, y: 0, w: 1, h: 1.2 };
  m.setPhase('existant');
});
const dans = (p: string, f: () => any) => { m.setPhase(p); return f(); };
const fait = (f: () => void) => m.commit('x', f);

describe('pièces', () => {
  it('agrandie après travaux : l\'avant garde sa mesure, et la maison enregistrée les deux', () => {
    const { C } = m; m.setPhase('projet'); fait(() => m.put('rooms', { ...C.rooms.a, w: 5, n: 'Grand A' }));
    expect(C.rooms.a.w).toBe(5); expect(dans('existant', () => [C.rooms.a.w, C.rooms.a.n])).toEqual([4, 'A']);
    expect(m.brut(C.rooms.a)).toMatchObject({ w: 4, n: 'A', ap: { w: 5, n: 'Grand A' } });
    m.undo(); expect(dans('projet', () => C.rooms.a.w)).toBe(4); m.redo(); expect(C.rooms.a.w).toBe(5); expect(dans('existant', () => C.rooms.a.w)).toBe(4);
  });
  it('changée avant travaux : l\'après suit, du même écart', () => {
    const { C } = m; m.setPhase('projet'); fait(() => m.put('rooms', { ...C.rooms.a, w: 5 }));
    m.setPhase('existant'); fait(() => m.put('rooms', { ...C.rooms.a, w: 4.5, d: 3.2, notes: 'x' }));
    expect(C.rooms.a.w).toBe(4.5); m.setPhase('projet'); expect([C.rooms.a.w, C.rooms.a.d, C.rooms.a.notes]).toEqual([5.5, 3.2, 'x']);
  });
  it('remise à sa mesure : plus rien à part', () => {
    const { C } = m; m.setPhase('projet'); fait(() => m.put('rooms', { ...C.rooms.a, w: 5 })); fait(() => m.put('rooms', { ...C.rooms.a, w: 4 })); expect(m.brut(C.rooms.a).ap).toBeUndefined();
  });
  it('dupliquée après travaux : la copie ne garde rien de l\'originale', () => {
    const { C } = m; m.setPhase('projet'); fait(() => m.put('rooms', { ...C.rooms.a, w: 5 })); fait(() => m.put('rooms', { ...C.rooms.a, id: 'c', x: 10, ph: 'neuf' }));
    expect(m.brut(C.rooms.c)).toMatchObject({ w: 5, ph: 'neuf' }); expect(m.brut(C.rooms.c).ap).toBeUndefined();
  });
  it('réunies après travaux : les deux restent avant', async () => {
    const { mergeRooms } = await import('../src/app/rooms'); const { S } = m; m.setPhase('projet'); mergeRooms('a', 'b');
    expect(m.roomsOf('l').map((r: any) => [r.id, r.w])).toEqual([['a', 7]]); expect(dans('existant', () => m.roomsOf('l').map((r: any) => [r.id, r.w]))).toEqual([['a', 4], ['b', 3]]); S.sel = null;
  });
  it('démolie puis gardée : ses portes reviennent, sauf sur une cloison à démolir', () => {
    const { C } = m; m.setPhase('projet'); fait(() => m.put('rooms', { ...C.rooms.b, ph: 'demol' }));
    expect(C.openings.f).toMatchObject({ ph: 'demol', avec: 'b' }); expect(C.openings.p.ph).toBeUndefined(); // la porte tient encore au mur de A
    fait(() => m.put('walls', { id: 'w', lvl: 'l', a: [4, 0], b: [7, 0], t: .1, k: 'cloison', ph: 'demol' }));
    fait(() => m.put('rooms', { ...C.rooms.b, ph: 'garde' })); expect(C.openings.f).toMatchObject({ ph: 'demol', avec: 'w' });
    fait(() => m.put('walls', { ...C.walls.w, ph: 'garde' })); expect(C.openings.f.ph).toBe('garde'); expect(C.openings.f.avec).toBeUndefined();
  });
});

describe('portes, murs, escaliers', () => {
  it('une fenêtre déplacée après travaux se dédouble : l\'ancienne à démolir, la nouvelle à créer', () => {
    const { C } = m; m.setPhase('projet'); fait(() => m.put('openings', { ...C.openings.f, x: 6 }));
    const L: any[] = Object.values(C.openings).filter((o: any) => o.kind === 'fenetre'); expect(L.map((o) => [o.x, o.ph, o.de]).sort()).toEqual([[5.5, 'demol', 'f'], [6, 'neuf', undefined]]);
    fait(() => m.put('openings', { ...C.openings.f, x: 6.2 })); expect(Object.keys(C.openings).length).toBe(3); // déjà à créer : elle bouge seule
    m.undo(); m.undo(); expect(m.brut(C.openings.f)).toMatchObject({ x: 5.5 }); expect(C.openings.f.ph).toBeUndefined(); expect(Object.keys(C.openings).length).toBe(2);
  });
  it('une porte qui suit sa pièce garde ses deux places, sans travaux en plus', () => {
    const { C } = m; m.setPhase('projet'); fait(() => { m.put('rooms', { ...C.rooms.a, w: 5 }); m.put('openings', { ...C.openings.p, x: 5 }); });
    expect(Object.keys(C.openings).length).toBe(2); expect(C.openings.p.x).toBe(5); expect(dans('existant', () => C.openings.p.x)).toBe(4);
  });
  it('un mur supprimé après travaux est à démolir ; une hauteur manquante complétée vaut avant et après', () => {
    const { C } = m; fait(() => m.put('walls', { id: 'w', lvl: 'l', a: [2, 0], b: [2, 3], t: .1, k: 'cloison' }));
    m.setPhase('projet'); fait(() => m.del('walls', 'w')); expect(C.walls.w.ph).toBe('demol');
    delete C.openings.f.h; fait(() => m.put('openings', { ...C.openings.f, h: 1.2 })); expect(Object.keys(C.openings).length).toBe(2); expect(dans('existant', () => C.openings.f.h)).toBe(1.2);
  });
  it('supprimer un niveau après travaux n\'y laisse rien', () => {
    const { C } = m; m.setPhase('projet'); fait(() => { m.del('openings', 'f'); m.del('openings', 'p'); m.del('levels', 'l'); }); expect(Object.keys(C.openings)).toEqual([]);
  });
});
