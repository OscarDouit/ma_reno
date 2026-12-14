// Règles métier : électricité (NF C 15-100, simplifiée), câblage d'éclairage, plomberie (DTU 60.11, simplifié).
import { beforeEach, describe, expect, it } from 'vitest';
import { C } from '../src/app/state';
import { heatSpec, cMax } from '../src/app/elec';
import { perFor, pNet } from '../src/app/plomb';
import { cTopo } from '../src/app/scene3d';

const reset = () => {
  for (const k of ['levels', 'rooms', 'tasks', 'openings', 'elec', 'circuits', 'plomb'] as const) (C as any)[k] = {};
  C.meta = null;
};
let n = 0;
const dev = (lvl: string, kind: string, x: number, y: number, circ = '', h = 0) => {
  const id = 'e' + ++n;
  (C.elec as any)[id] = { id, lvl, kind, x, y, h, st: 'neuf', circ, wd: '' };
  return (C.elec as any)[id];
};
const room = (id: string, lvl: string, x: number, y: number, w: number, d: number) => ((C.rooms as any)[id] = { id, lvl, n: id, type: 'autre', x, y, w, d });

describe('électricité', () => {
  it('dimensionne le chauffage selon la puissance', () => {
    expect(heatSpec(2000)).toEqual({ sec: 1.5, A: 10 });
    expect(heatSpec(3000)).toEqual({ sec: 1.5, A: 16 });
    expect(heatSpec(5000)).toEqual({ sec: 4, A: 25 });
  });
  it('limite les prises par circuit', () => {
    expect(cMax({ type: 'prises', sec: 2.5 })).toBe(12);
    expect(cMax({ type: 'prises', sec: 1.5 })).toBe(8);
    expect(cMax({ type: 'prises', sec: 2.5, kitchen: 1 })).toBe(6);
  });
});

describe("câblage de l'éclairage", () => {
  beforeEach(() => {
    reset();
    (C.levels as any).l0 = { id: 'l0', n: 'RDC', o: 0, h: 2.5, ground: 1 };
    (C.levels as any).l1 = { id: 'l1', n: 'Étage', o: 1, h: 2.5 };
    room('cave', 'l0', 0, 0, 4, 4);
    room('escalier', 'l0', 4, 0, 2, 4);
    room('chambre', 'l0', 6, 0, 4, 4);
    room('palier', 'l1', 4, 0, 3, 4);
    (C.circuits as any).c0 = { id: 'c0', type: 'eclairage', lvl: 'l0', sec: 1.5, A: 16 };
    (C.circuits as any).c1 = { id: 'c1', type: 'eclairage', lvl: 'l1', sec: 1.5, A: 16 };
    dev('l0', 'tableau', 9.8, 3.8, '', 1.2);
  });

  it("met une boîte seulement là où le câble se sépare, la lampe seule est en bout de ligne", () => {
    const cave = dev('l0', 'dcl', 2, 2, 'c0');
    const lamp = dev('l0', 'dcl', 8, 2, 'c0');
    const sw = dev('l0', 'inter', 6.1, 1, 'c0', 1.1);
    const t = cTopo((C.circuits as any).c0);
    expect(t.B.map((b: any) => b.room)).toEqual(['chambre']);
    expect(t.role[sw.id]).toEqual(['P', 'R']);
    expect(t.role[lamp.id]).toEqual(['R', 'N', 'T']);
    expect(t.role[cave.id]).toEqual(['P', 'N', 'T']);
    // la lampe de la cave n'alimente rien derrière elle
    expect(t.L.some((l: any) => l.a.dev === cave)).toBe(false);
  });

  it("relie les va-et-vient d'escalier entre deux niveaux et commande les deux lampes", () => {
    const vBas = dev('l0', 'vv', 4.1, 1, 'c0', 1.1);
    const lBas = dev('l0', 'dcl', 5, 2, 'c0');
    const vHaut = dev('l1', 'vv', 4.1, 1, 'c1', 1.1);
    const lHaut = dev('l1', 'dcl', 5.5, 2, 'c1');
    const t = cTopo((C.circuits as any).c1);
    const roles = [t.role[vBas.id], t.role[vHaut.id]].map((r: any) => r.join(''));
    expect(roles.sort()).toEqual(['PN1N2', 'RN1N2']);
    expect(t.role[lHaut.id]).toEqual(['R', 'N', 'T']);
    expect(t.role[lBas.id]).toEqual(['R', 'N', 'T']);
    // la paire et la lampe du bas ne sont plus câblées par le circuit du rez-de-chaussée
    const t0 = cTopo((C.circuits as any).c0);
    expect(t0.role[vBas.id]).toBeUndefined();
    expect(t0.role[lBas.id]).toBeUndefined();
    // navettes entre les deux boîtes
    expect(t.L.some((l: any) => l.k === 'nav' && l.cd.includes('N1'))).toBe(true);
  });
});

describe('plomberie', () => {
  it('choisit le diamètre PER selon le diamètre intérieur mini', () => {
    expect(perFor(10)).toBe(12); // PER 12 (Ø int. 9,8 mm) admis pour 10 mm : lavabo, WC en pieuvre
    expect(perFor(12)).toBe(16);
    expect(perFor(13)).toBe(20);
    expect(perFor(9)).toBe(12);
  });
  it('calcule le débit probable avec le coefficient de simultanéité', () => {
    reset();
    (C.levels as any).l0 = { id: 'l0', n: 'RDC', o: 0, h: 2.5, ground: 1 };
    for (const [i, kind] of ['wc', 'lavabo', 'douche', 'evier'].entries())
      (C.plomb as any)['p' + i] = { id: 'p' + i, lvl: 'l0', kind, x: i, y: 0, wd: 'n', st: 'neuf' };
    const N = pNet();
    expect(N.n).toBe(4);
    expect(N.Q).toBeCloseTo(0.72, 2);
    expect(N.Qp).toBeCloseTo(0.72 * (0.8 / Math.sqrt(3)), 3);
  });
});
