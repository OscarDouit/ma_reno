// Murs d'épaisseurs différentes : l'écart entre deux façades se place dans le mur choisi, les mesures des pièces ne changent jamais.
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S, r3 } from '../src/app/state';
import { fitNet, netArea, netDims, rang, wallModel } from '../src/app/thick';
import { autoRooms } from '../src/app/rooms';
import { ecartSur, ecartsDe, etiquettes } from '../src/app/releve';

let P: typeof import('../src/app/releve-placer');
const c = C as any, R = (id: string) => c.rooms[id];
const add = (id: string, x: number, y: number, w: number, d: number, o: any = {}) => { const rk = rang('l1'); c.rooms[id] = fitNet(w, d, (a: number, b: number) => ({ id, lvl: 'l1', n: id, type: 'autre', rk, dr: 1, x: o.droite ? x - a : x, y: o.bas ? y - b : y, w: a, d: b })); return R(id); };
const nets = () => Object.fromEntries(Object.keys(c.rooms).map((k) => [k, netDims(R(k))]));
const ecrire = (p: any) => { for (const k of ['rooms', 'walls', 'openings', 'items', 'elec', 'plomb']) for (const o of p[k] || []) c[k][o.id] = o; };
beforeEach(async () => {
  P = await import('../src/app/releve-placer');
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items', 'elec', 'plomb']) c[k] = {};
  c.levels.l1 = { id: 'l1', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1 }; S.lvl = 'l1';
});
/** Séjour toute hauteur à gauche ; à droite, chambre derrière et cuisine devant, 29 cm trop courtes. */
const maison = () => { add('sejour', 0, 0, 5, 7); add('chambre', 5, 0, 3, 3); add('cuisine', 5, R('chambre').d, 3, 3.61); };

describe('écarts à placer', () => {
  it('29 cm : repéré du côté de la pièce trop courte, avec ses réponses possibles', () => {
    maison(); const E = ecartsDe('l1'); expect(E).toHaveLength(1);
    expect(E[0]).toMatchObject({ rid: 'cuisine', autre: 'sejour', e: .29 });
    expect(P.reponses(E[0]).map((r: any) => [r.k, r.n, r.t])).toEqual([['facade', 'La façade de « cuisine »', .59], ['derriere', 'Le mur avec chambre', .39], ['opposee', 'La façade du haut', .59]]);
    expect(P.reponses(E[0]).map((r: any) => r.d)).toEqual(['30 → 59\u202fcm', '10 → 39\u202fcm', '30 → 59\u202fcm']);
  });
  it('chaque réponse garde toutes les mesures et fait disparaître l\'écart', () => {
    for (const k of ['facade', 'derriere', 'opposee']) {
      c.rooms = {}; c.walls = {}; maison(); const n = nets(), r: any = P.reponses(ecartsDe('l1')[0]).find((x: any) => x.k === k); ecrire(r.P);
      expect(nets(), k).toEqual(n); expect(ecartsDe('l1'), k).toHaveLength(0); expect(c.walls[r.mur].t).toBe(r.t);
    }
  });
  it('derrière, la pièce la plus récente est celle du fond : elle garde aussi sa mesure', () => {
    add('sejour', 0, 0, 5, 7); add('cuisine', 5, 7, 3, 3.61, { bas: 1 }); add('chambre', 5, R('cuisine').y, 3, 3, { bas: 1 });
    R('cuisine').y -= .29; R('chambre').y -= .29;
    const n = nets(), E = ecartsDe('l1').filter((e) => e.rid === 'cuisine'); expect(E[0].e).toBe(.29);
    const r: any = P.reponses(E[0]).find((x: any) => x.k === 'derriere'); if (r) { ecrire(r.P); expect(nets()).toEqual(n); expect(r.t).toBe(.39); }
    expect(r).toBeTruthy();
  });
  it('portes, fenêtres et cloisons suivent la pièce qui avance', () => {
    maison(); const y = R('cuisine').y;
    c.openings.f = { id: 'f', lvl: 'l1', kind: 'fen2', dir: 'h', x: 6.5, y: y + R('cuisine').d, w: 1 };
    c.openings.p = { id: 'p', lvl: 'l1', kind: 'porte', dir: 'h', x: 6.5, y, w: .8 };
    c.openings.s = { id: 's', lvl: 'l1', kind: 'porte', dir: 'v', x: 5, y: y + 2, w: .8 };
    c.walls.w = { id: 'w', lvl: 'l1', k: 'cloison', t: .07, a: [6, y + 1], b: [8.1, y + 1] };
    const r: any = P.reponses(ecartsDe('l1')[0]).find((x: any) => x.k === 'derriere'), o = (id: string) => r.P.openings.find((q: any) => q.id === id);
    expect(o('f').y).toBeCloseTo(y + R('cuisine').d + .29, 6); expect(o('p')).toBeUndefined(); expect(o('s')).toBeUndefined();
    expect(r.P.walls.find((q: any) => q.id === 'w').a[1]).toBeCloseTo(y + 1.29, 6);
  });
  it('décroché voulu ou au-delà de 50 cm : rien à placer ; maison d\'avant : signalé aussi, sans rien changer', () => {
    maison(); R('cuisine').ecok = ['sejour']; expect(ecartsDe('l1')).toHaveLength(0);
    c.rooms = {}; add('a', 0, 0, 4, 3); add('b', 4, 0, 3, 3.6); expect(ecartsDe('l1')).toHaveLength(0);
    c.rooms = {}; maison(); for (const k of Object.keys(c.rooms)) delete R(k).rk; const n = nets(); expect(ecartsDe('l1')).toHaveLength(1); expect(nets()).toEqual(n);
  });
});
describe('décroché entre deux façades de 60 cm, la pièce du haut fermée par des murs tracés contre celle du bas (capture d\'Oscar)', () => {
  const capture = (rk: boolean, cal: number) => {
    c.levels.l1.ext = .6; c.rooms.bas = { id: 'bas', lvl: 'l1', n: 'bas', type: 'garage', x: .39, y: 3.6, w: 4.61, d: 4.8, ...(rk ? { rk: 1, dr: 1 } : {}) };
    [[[0, 3], [0, 0]], [[0, 0], [5, 0]], [[5, 0], [5, 3]]].forEach(([a, b], i) => { c.walls['h' + i] = { id: 'h' + i, lvl: 'l1', k: 'porteur', t: .6, a: cal < 0 ? a : b, b: cal < 0 ? b : a, cal } }); autoRooms('l1');
  };
  it('signalé une fois, quelle que soit la façon dont pièces et murs ont été faits', () => {
    for (const rk of [true, false]) for (const cal of [1, -1]) {
      c.rooms = {}; c.walls = {}; capture(rk, cal); expect(Object.keys(c.rooms)).toHaveLength(2);
      const E = ecartsDe('l1'); expect(E.map((e: any) => [e.rid, e.e]), `${rk} ${cal}`).toEqual([['bas', .39]]);
      const L = P.reponses(E[0]); expect(L.map((r: any) => r.k)).toEqual(['facade', 'opposee', 'mince']); expect(L[2].d).toBe('60 → 21\u202fcm');
      const n = nets(); for (const r of L) P.avec(r.P, () => { expect(ecartsDe('l1'), r.k).toHaveLength(0); expect(nets(), r.k).toEqual(n); });
      expect(nets()).toEqual(n);
    }
  });
  it('mur tracé par sa face extérieure : l\'épaissir ne prend rien sur la pièce', () => {
    add('a', 0, 0, 4, 3); add('b', 4, 0, 3, 3.3);
    R('a').d = 3.6; c.walls.w = { id: 'w', lvl: 'l1', k: 'porteur', t: .3, a: [0, 3.3], b: [4, 3.3], cal: 1 };
    const s: any = (wallModel('l1') as any).all.find((x: any) => x.rid === 'a' && x.out && x.m[1] > .9); R('a').d = 3.3; if (s) expect(s.out).toBe(true);
    const n = nets(), E = ecartsDe('l1').filter((e: any) => e.rid === 'a'); for (const e of E) for (const r of P.reponses(e)) P.avec(r.P, () => expect(nets(), r.k).toEqual(n));
  });
});
describe('trois pièces côte à côte, la première dépasse de 9 cm (capture d\'Oscar) : épaissir ou amincir', () => {
  const capture = () => {
    c.levels.l1.ext = .6; add('p5', 0, 0, 1.6, 5); add('p4', R('p5').w, .17, 4.3, 5); add('p3', r3(R('p4').x + R('p4').w), .09, 1.6, 5);
    c.walls.w4 = { id: 'w4', lvl: 'l1', k: 'porteur', t: .68, a: [R('p4').x, .17], b: [r3(R('p4').x + R('p4').w), .17] }; c.walls.w5 = { id: 'w5', lvl: 'l1', k: 'porteur', t: .6, a: [0, 0], b: [1.6, 0], cal: 1 };
    c.walls.w5.cal = (wallModel('l1') as any).fac.find((s: any) => s.w?.id === 'w5').o0 < -.01 ? -1 : 1;
  };
  const haut = () => ecartsDe('l1').filter((e: any) => e.m[1] < -.9);
  it('les deux écarts se règlent d\'un choix, en amincissant celle qui dépasse ou en épaississant les deux autres', () => {
    capture(); expect(haut().map((e: any) => [e.rid, e.e]).sort()).toEqual([['p3', .09], ['p4', .09]]);
    const e = haut().find((x: any) => x.rid === 'p3'), n = nets(), L = P.reponses(e), un = (k: string): any => L.find((r: any) => r.k === k);
    expect(un('mince')).toMatchObject({ n: 'La façade de « p5 »', t: .51 }); expect(un('mince').d).toContain('60 → 51\u202fcm'); expect(un('mince').d).toContain('règle 2 écarts');
    expect(un('toutes').n).toBe('Les 2 façades en retrait'); expect(un('toutes').d).toContain('« p4 » 68 → 77\u202fcm'); expect(un('toutes').d).toContain('« p3 » 60 → 69\u202fcm');
    expect(un('facade')).toMatchObject({ n: 'La façade de « p3 »', t: .69 });
    for (const k of ['mince', 'toutes']) P.avec(un(k).P, () => { expect(haut(), k).toHaveLength(0); expect(nets(), k).toEqual(n); });
    P.avec(un('facade').P, () => expect(haut()).toHaveLength(1));
  });
  it('le mur qui dépasse, une fois choisi, propose les mêmes réponses', () => { capture(); expect(ecartSur({ k: 'wall', id: 'w5' })).toBeTruthy(); expect(ecartSur({ k: 'wall', id: 'w4' })!.rid).toBe('p4'); });
});
describe('pièce plus profonde que sa voisine', () => {
  it('la largeur tapée vaut sur toute la pièce ; créée avant, elle garde son dessin', () => {
    add('a', 0, 0, 4, 3); add('b', 4, 0, 3, 3.2);
    expect(netDims(R('b'))).toEqual({ w: 3, d: 3.2 }); expect(netArea(R('b'))).toBeCloseTo(9.6, 6);
    const s = netArea(R('b')); delete R('b').dr; expect(netArea(R('b'))).not.toBeCloseTo(s, 3);
  });
});
describe('épaisseur tapée d\'un mur commun', () => {
  const cote = (a: string, b: string) => { const s: any = (wallModel('l1') as any).all.find((x: any) => x.rid === a && x.v?.rid === b); return { k: 'side', lvl: 'l1', a: s.a, b: s.b, out: 0, t: .1, rids: [a, b] }; };
  it('les mesures restent, et le côté choisi est celui qui laisse le moins d\'écarts', () => {
    maison(); const n = nets(), x: any = P.epaissir(cote('cuisine', 'chambre'), .39); ecrire(x.P);
    expect(nets()).toEqual(n); expect(ecartsDe('l1')).toHaveLength(0); expect(c.walls[x.mur].t).toBe(.39);
    // puis plus mince : l'écart revient, les mesures ne bougent toujours pas
    const y: any = P.epaissir({ ...cote('cuisine', 'chambre'), wid: x.mur }, .1); ecrire(y.P); expect(nets()).toEqual(n);
  });
  it('maison d\'avant : aucun changement proposé, l\'app fait comme avant', () => {
    maison(); for (const k of Object.keys(c.rooms)) delete R(k).rk; expect(P.epaissir(cote('cuisine', 'chambre'), .2)).toBeNull();
  });
});
it('étiquettes : supposée, réglée, écart', () => {
  maison(); c.walls.w = { id: 'w', lvl: 'l1', k: 'porteur', t: .45, a: [0, 0], b: [5, 0] };
  const L = etiquettes('l1'), n = (k: string) => L.filter((x: any) => x.k === k);
  expect(n('ecart').map((x: any) => [x.t, x.e])).toEqual([[.3, .29]]); expect(n('sur').map((x: any) => x.t)).toContain(.45); expect(n('auto').length).toBeGreaterThan(3);
});
