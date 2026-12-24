// Murs d'épaisseurs différentes : l'écart entre deux façades se place dans le mur choisi, les mesures des pièces ne changent jamais.
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { fitNet, netArea, netDims, rang, wallModel } from '../src/app/thick';
import { ecartsDe, etiquettes } from '../src/app/releve';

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
  it('29 cm : repéré du côté de la pièce trop courte, avec ses quatre réponses possibles', () => {
    maison(); const E = ecartsDe('l1'); expect(E).toHaveLength(1);
    expect(E[0]).toMatchObject({ rid: 'cuisine', autre: 'sejour', e: .29 });
    expect(P.reponses(E[0]).map((r: any) => [r.k, r.n, r.t])).toEqual([['facade', 'Cette façade', .59], ['derriere', 'Le mur avec chambre', .39], ['opposee', 'La façade du haut', .59]]);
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
  it('décroché voulu, au-delà de 50 cm, ou maison d\'avant : rien à placer', () => {
    maison(); R('cuisine').ecok = ['sejour']; expect(ecartsDe('l1')).toHaveLength(0);
    c.rooms = {}; add('a', 0, 0, 4, 3); add('b', 4, 0, 3, 3.6); expect(ecartsDe('l1')).toHaveLength(0);
    c.rooms = {}; maison(); for (const k of Object.keys(c.rooms)) delete R(k).rk; expect(ecartsDe('l1')).toHaveLength(0);
  });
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
  expect(n('ecart').map((x: any) => x.t)).toEqual([.59]); expect(n('sur').map((x: any) => x.t)).toContain(.45); expect(n('auto').length).toBeGreaterThan(3);
});
