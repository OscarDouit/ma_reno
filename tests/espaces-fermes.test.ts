// @ts-nocheck
/* Fermeture des pièces, ouvertures et contours jugés sur les murs dessinés, avec leur épaisseur, pas sur les lignes qui ont servi à les tracer. */
import { beforeEach, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { autoRooms } from '../src/app/rooms';
import { vides } from '../src/app/vides';
import { corps } from '../src/app/walls';
import { murVu, netPts, opBand, placed, wallModel } from '../src/app/thick';
import { faces, polyArea } from '../src/app/geom';

const mur = (id, a, b, cal, t = .5, k = 'porteur') => { C.walls[id] = { id, lvl: 'l', a, b, k, t, ...(cal == null ? {} : { cal }), ph: 'garde' }; };
const boite = P => [Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[1]))].map(v => Math.round(v * 1000) / 1000);
beforeEach(() => {
  for (const k of ['rooms', 'walls', 'openings', 'items', 'levels', 'tasks', 'guides']) C[k] = {};
  C.levels.l = { id: 'l', n: 'RDC', kind: 'etage', h: 2.5, o: 0, ext: .5, int: .07 };
  S.lvl = 'l'; S.phase = 'projet';
});
const piece = () => { C.rooms.p = { id: 'p', lvl: 'l', n: 'Séjour', type: 'sejour', x: 0, y: 0, w: 5, d: 3, rk: 1, dr: 1, ph: 'garde', notes: '' }; };

it('trois murs sur le mur d\'une pièce, celui de gauche décalé vers l\'extérieur : l\'espace fermé devient une pièce', () => {
  piece(); // son mur du haut va de y = -0,5 à 0 ; celui de gauche, de x = -0,5 à 0
  mur('g', [-.33, -.5], [-.33, -3], -1); mur('h', [-.33, -3], [5, -3], -1); mur('d', [5, -3], [5, -.5], -1);
  C.openings.o = { id: 'o', lvl: 'l', kind: 'porte', dir: 'h', x: 2.4, y: -2.97, w: .5, h: 2.04, sill: 0, ph: 'garde' };
  const avant = { ...C.walls };
  expect(vides('l')).toHaveLength(1); expect(vides('l')[0].A).toBeCloseTo((5.33 - .02) * (2.5 - .02), 1);
  expect(autoRooms('l')).toBe(1); expect(vides('l')).toHaveLength(0);
  const n = Object.values(C.rooms).find(r => r.id !== 'p');
  // la surface est celle entre les faces
  expect(boite(netPts(n))).toEqual([-.33, -3, 5, -.5]); expect(polyArea(netPts(n))).toBeCloseTo(5.33 * 2.5, 2);
  expect(boite(netPts(C.rooms.p))).toEqual([0, 0, 5, 3]); // la voisine garde sa mesure
  for (const w of Object.values(avant)) expect(murVu(C.walls[w.id]).sh.map(v => Math.round(v * 100) + 0)).toEqual(w.id === 'g' ? [-25, 0] : w.id === 'h' ? [0, -25] : [25, 0]);
  // l'ouverture, posée à 3 cm de la ligne, traverse tout le mur
  const B = opBand(C.openings.o); expect(B.T).toBeCloseTo(.5); expect(B.o.y).toBeCloseTo(-3.25);
  // rien ne dépasse à gauche sous le nouveau mur : le dessin garde ses contours
  for (const c of corps('l')) for (const q of c.q) if (q[0] < -.52) expect(q[1]).toBeLessThan(-.49);
});

it('avant que la pièce se ferme aussi, l\'ouverture traverse le mur', () => {
  mur('h', [0, 0], [5, 0], -1); C.openings.o = { id: 'o', lvl: 'l', kind: 'porte', dir: 'h', x: 2.4, y: .03, w: .5 };
  expect(opBand(C.openings.o)).toMatchObject({ T: .5, o: { y: -.25 } });
});

it.each([['par leur face intérieure', [-1, -1, -1, -1]], ['par leur face extérieure', [1, 1, 1, 1]], ['par leur centre', [0, 0, 0, 0]], ['avant ce réglage', [null, null, null, null]]])('quatre murs tracés %s ferment une pièce entre leurs faces', (_, k) => {
  const P = [[0, 0], [4, 0], [4, 3], [0, 3]]; P.forEach((p, i) => mur('w' + i, p, P[(i + 1) % 4], k[i], .3));
  const A = polyArea(vides('l').length ? netVide() : [[0, 0], [1, 0], [1, 1]]);
  expect(autoRooms('l')).toBe(1); const n = Object.values(C.rooms)[0];
  if (k[0] != null) expect(polyArea(netPts(n))).toBeCloseTo(A, 2);
});
const netVide = () => faces(corps('l').flatMap(c => c.q.map((p, i) => [p, c.q[(i + 1) % 4]]))).sort((a, b) => polyArea(b) - polyArea(a)).map(F => F)[0];

it('les murs se touchent sans que leurs lignes se rejoignent : une pièce, chaque mur reste à sa place', () => {
  // le mur de droite est tracé par sa face droite ; ceux du haut et du bas s'arrêtent à sa première face
  mur('d', [5, 4], [5, 0], -1, .4); mur('h', [0, 0], [4.6, 0], 0, .2); mur('g', [.1, 4], [.1, 0], 0, .2); mur('b', [.1, 3.9], [4.6, 3.9], 0, .2);
  const vu = Object.values(C.walls).map(w => placed(w).a + ''); expect(autoRooms('l')).toBe(1);
  expect(boite(netPts(Object.values(C.rooms)[0]))).toEqual([.2, .1, 4.6, 3.8]);
  expect(Object.values(C.walls).map(w => murVu(w).a + '')).toEqual(vu);
});

it('un espace ouvert ne devient pas une pièce', () => {
  piece(); mur('g', [0, -.5], [0, -3], -1); mur('h', [0, -3], [5, -3], -1);
  expect(vides('l')).toHaveLength(0); expect(autoRooms('l')).toBe(0);
});
it('contre l\'angle d\'une maison, dans un creux, et avec un mur qui dépasse', () => {
  C.rooms.a = { id: 'a', lvl: 'l', n: 'A', type: 'autre', x: 0, y: 0, w: 4, d: 3, rk: 1, dr: 1, ph: 'garde' }; C.rooms.b = { id: 'b', lvl: 'l', n: 'B', type: 'autre', x: 4, y: 0, w: 4, d: 6, rk: 2, dr: 1, ph: 'garde' };
  mur('g', [.2, 3.5], [.2, 6.3], 1, .3); mur('b', [.2, 6], [3.57, 6], 1, .3); mur('z', [2, 6], [2, 5], 0, .1, 'cloison');
  const m = wallModel('l'); expect(m.failed).toBeFalsy(); const v = vides('l'); expect(v).toHaveLength(1);
  expect(autoRooms('l')).toBe(1); const n = Object.values(C.rooms).at(-1); expect(boite(netPts(n))[0]).toBeCloseTo(.2); expect(polyArea(netPts(n))).toBeGreaterThan(v[0].A * .97);
});
