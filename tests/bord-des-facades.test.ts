// Un mur intérieur qui rejoint une façade ne dépasse jamais de son bord extérieur, ni au dessin, ni dans ses mesures (retour d'Oscar, capture du 25/12).
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { wallModel } from '../src/app/thick';
import { corps, wallsSvg } from '../src/app/walls';

let P: typeof import('../src/app/releve-placer');
beforeEach(async () => { P = await import('../src/app/releve-placer'); });
const c = C as any, u = .01;
/** Deux pièces côte à côte, un porteur de 60 entre elles tracé jusqu'à y0, façades du haut supposées ou tracées. */
const maison = (y0: number, cal: number | undefined, tracees: boolean) => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items', 'elec', 'plomb']) c[k] = {};
  S.lvl = 'l1'; c.levels.l1 = { id: 'l1', n: 'RDC', h: 2.5, o: 0, ext: .6, int: .1 };
  for (const [id, x, w, rk] of [['a', 0, 3, 1], ['b', 3, 4, 2]] as const) c.rooms[id] = { id, lvl: 'l1', n: id, type: 'autre', x, y: 0, w, d: 5, rk, dr: 1 };
  c.walls.i = { id: 'i', lvl: 'l1', k: 'porteur', t: .6, a: [3, 5], b: [3, y0], ...(cal == null ? {} : { cal }) };
  if (tracees) for (const [id, x0, x1] of [['f', 0, 3], ['g', 3, 7]] as const) c.walls[id] = { id, lvl: 'l1', k: 'porteur', t: .6, a: [x0, 0], b: [x1, 0], cal: -1 };
};
const bord = () => Math.min(...(wallModel('l1') as any).fac.flatMap((f: any) => f.q.map((p: any) => p[1])));
const traits = () => [...wallsSvg('l1', u, true).matchAll(/<line x1="([^"]*)" y1="([^"]*)" x2="([^"]*)" y2="([^"]*)" stroke="([^"]*)"/g)].filter((m) => Math.abs(+m[1] - +m[3]) < .01).map((m) => [m[5].startsWith('url') ? 'hachures' : 'contour', Math.min(+m[2], +m[4])] as const);
const droit = (nom: string) => {
  const T = traits(); expect(T.length, nom).toBeGreaterThan(1);
  for (const [k, y] of T) expect(y, `${nom}, ${k}`).toBeGreaterThanOrEqual(bord() - (k === 'contour' ? .6 * u : 0) - 1e-6);
  for (const x of corps('l1').filter((q: any) => q.w)) for (const p of x.q) expect(p[1], nom).toBeGreaterThanOrEqual(bord() - 1e-6);
};

describe('bord extérieur d\'une façade', () => {
  it('reste droit, quels que soient le point d\'arrivée du mur et son côté', () => {
    for (const cal of [undefined, 0, 1, -1]) for (const y0 of [0, -.3, -.6]) for (const t of [true, false]) { maison(y0, cal, t); droit(`cal ${cal}, jusqu'à ${y0}, façade ${t ? 'tracée' : 'supposée'}`); }
  });
  it('reste droit après une façade amincie ou épaissie : le mur tracé jusqu\'à sa face extérieure la suit', () => {
    for (const cal of [undefined, 0, 1, -1]) for (const y0 of [0, -.3, -.6]) for (const t of [.51, .77]) {
      maison(y0, cal, true);
      for (const [id, x0, x1] of [['f', 0, 3], ['g', 3, 7]] as const) { const x: any = P.epaissirFacade({ k: 'side', lvl: 'l1', a: [x0, 0], b: [x1, 0], out: 1, rids: [], wid: id }, t); for (const w of x.walls) c.walls = { ...c.walls, [w.id]: w }; }
      expect(bord()).toBeCloseTo(-t, 3); droit(`cal ${cal}, jusqu'à ${y0}, façade à ${t}`); if (y0 === -.6) expect(c.walls.i.b[1]).toBeCloseTo(-t, 3);
    }
  });
});
