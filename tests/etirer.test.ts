// @ts-nocheck
/* Une cote posée dont on tape la valeur (demande d'Oscar, 25 décembre) : l'espace mesuré s'étire, aucune autre cote intérieure ne change.
   Les murs sont relus dans le SVG du plan, pas dans le code qui les déplace. */
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { fitNet, neuve, netDims, netPts, wallModel } from '../src/app/thick';
import { etirer } from '../src/app/etirer';
import { dimGeo } from '../src/app/guides';
import { autoRooms } from '../src/app/rooms';
import { dans, dessin } from './dessin-des-murs';

const COLS = ['rooms', 'walls', 'openings', 'items', 'elec', 'plomb', 'levels'];
const piece = (id, x, y, w, d) => (C.rooms[id] = fitNet(w, d, (a, b) => ({ id, lvl: 'l', n: id, type: 'autre', ...neuve0, x, y, w: a, d: b })));
let neuve0 = {};
const p = (id, x, y, w, d) => { neuve0 = neuve('l'); return piece(id, x, y, w, d) };
const mur = (id, a, b, cal = 1, t = .6) => { C.walls[id] = { id, lvl: 'l', a, b, k: 'porteur', t, cal } };
const cote = (a, b, o = 0) => { const d = { id: 'c', a, b, o }; C.levels.l = { ...C.levels.l, dims: [...(C.levels.l.dims || []), d] }; return d };
const ecrire = P => { for (const k of COLS) for (const o of P[k] || []) C[k] = { ...C[k], [o.id]: o } };
/** Tape la valeur et prend la première proposition, si c'est un mur seul qui ne change rien d'autre. */
const taper = (d, v) => { const x = etirer(d, v, 'l'), c = x.choix?.[0], fait = c && !c.tout && !c.suite && !c.autres.length ? c : undefined; if (fait) ecrire(fait.P); return { ...x, fait } };
const la = () => dimGeo(C.levels.l.dims.find(d => d.id === 'c'));
/** Espace libre mesuré dans le dessin, à gauche et à droite (ou en haut et en bas) d'un point. */
const libre = (q, i = 0) => { const Q = dessin(), go = s => { for (let k = 0; k < 20; k += .001) { const z = [...q]; z[i] += s * k; if (dans(Q, z, 0)) return k } return 99 }; return go(-1) + go(1) };
beforeEach(() => { for (const k of COLS) C[k] = {}; C.tasks = {}; C.levels.l = { id: 'l', n: 'RDC', o: 0, h: 2.5, ext: .6, int: .1 }; S.lvl = 'l'; S.phase = 'projet'; S.tool = 'select'; S.v = { k: 'home' } });

describe('le cas d\'Oscar : trois murs, le bas ouvert, la maison à droite', () => {
  // la maison commence à x = 0, sa façade de 60 va jusqu'à x = -0,60 ; l'espace mesuré : de -3,00 à -0,60, soit 2,40
  for (const [nom, traits] of Object.entries({
    'tracé par la face intérieure': () => { mur('g', [-3, 3], [-3, 0], -1); mur('h', [-3, 0], [-.6, 0], -1) },
    'tracé par la face extérieure': () => { mur('g', [-3.6, 3], [-3.6, -.6], 1); mur('h', [-3.6, -.6], [-.6, -.6], 1) },
    'tracé par le milieu': () => { mur('g', [-3.3, 3], [-3.3, -.3], 0); mur('h', [-3.3, -.3], [-.6, -.3], 0) },
    'le mur du haut posé contre celui de gauche': () => { mur('g', [-3, 3], [-3, -.6], -1); mur('h', [-3, 0], [-.6, 0], -1) },
    'le mur de gauche posé sous celui du haut': () => { mur('g', [-3, 3], [-3, 0], -1); mur('h', [-3.6, 0], [-.6, 0], -1) },
  })) for (const v of [3, 1.8]) it(`${nom}, de 240 à ${v * 100}`, () => {
    p('Séjour', 0, -2, 5, 6); traits(); const avant = netDims(C.rooms.Séjour), haut = libre([-1.5, 1.5], 0); expect(haut).toBeCloseTo(2.4, 2);
    const x = taper(cote([-3, 1.5], [-.6, 1.5]), v); expect(x.fait?.e).toBe('a');
    expect(la().L).toBeCloseTo(v, 3); expect(libre([-1, 1.5])).toBeCloseTo(v, 2);
    expect(netDims(C.rooms.Séjour)).toEqual(avant); expect(Object.keys(C.walls)).toHaveLength(2);
    // l'angle reste fermé, le haut reste à sa place, le mur garde ses 60 cm et sa longueur
    const Q = dessin(), g = -.6 - v; for (const q of [[g - .03, -.03], [g - .57, -.03], [g - .3, -.3], [g - .3, 2.9], [g + .5, -.3], [-.7, -.3]]) expect(dans(Q, q, 0), `${q}`).toBe(true);
    for (const q of [[g + .03, .03], [g - .64, 1], [g - .3, 3.1], [g + .5, -.64], [g - .3, -.64]]) expect(dans(Q, q, 0), `${q}`).toBe(false);
  });
  it('dans l\'autre sens (de droite à gauche) et avec une ligne décalée', () => {
    p('Séjour', 0, -2, 5, 6); mur('g', [-3, 3], [-3, 0], -1); mur('h', [-3, 0], [-.6, 0], -1);
    expect(taper(cote([-.6, 0], [-3, 0], -1), 3).fait?.e).toBe('b'); expect(libre([-1, 1.5])).toBeCloseTo(3, 2);
  });
  it('les portes, les prises et les autres cotes du mur le suivent', () => {
    p('Séjour', 0, -2, 5, 6); mur('g', [-3, 3], [-3, 0], -1); mur('h', [-3, 0], [-.6, 0], -1);
    C.openings.o = { id: 'o', lvl: 'l', kind: 'fenetre', dir: 'v', x: -3, y: 1, w: .8 }; C.elec.e = { id: 'e', lvl: 'l', x: -2.97, y: 2 }; C.elec.f = { id: 'f', lvl: 'l', x: -1, y: 1 };
    C.levels.l.dims = [{ id: 'z', a: [-3, 0], b: [-3, 3], o: 0 }]; taper(cote([-3, 1.5], [-.6, 1.5]), 3);
    expect(C.openings.o.x).toBeCloseTo(-3.6, 3); expect(C.elec.e.x).toBeCloseTo(-3.57, 3); expect(C.elec.f.x).toBe(-1); expect(C.levels.l.dims[0].a[0]).toBeCloseTo(-3.6, 3);
  });
  it('le mur de gauche borde aussi l\'espace du dessous : seul le morceau mesuré bouge', () => {
    p('Séjour', 0, -2, 5, 9); mur('g', [-3, 6], [-3, 0], -1); mur('h', [-3, 0], [-.6, 0], -1); mur('c', [-.6, 3], [-3, 3], 0, .1);
    expect(libre([-1, 4.5])).toBeCloseTo(2.4, 2); taper(cote([-3, 1.5], [-.6, 1.5]), 3);
    expect(libre([-1, 1.5])).toBeCloseTo(3, 2); expect(libre([-1, 4.5])).toBeCloseTo(2.4, 2); expect(Object.keys(C.walls)).toHaveLength(4);
  });
  it('un mur sur le chemin arrête tout, et le dit', () => {
    p('Séjour', 0, -2, 5, 6); mur('g', [-3, 3], [-3, 0], -1); mur('h', [-3, 0], [-.6, 0], -1); mur('x', [-4, 0], [-4, 3], 0, .1);
    const x = taper(cote([-3, 1.5], [-.6, 1.5]), 3.6); expect(x.fait).toBeUndefined();
  });
});

describe('une pièce déjà créée', () => {
  it('seule : le mur de droite bouge, sans rien demander', () => {
    p('A', 0, 0, 4, 3); const x = taper(cote([0, 1], [4, 1]), 5); expect(x.fait?.e).toBe('b'); expect(netDims(C.rooms.A)).toEqual({ w: 5, d: 3 });
  });
  it('collée à droite : c\'est le mur de gauche qui bouge, la voisine garde ses cotes et sa place', () => {
    const a = p('A', 0, 0, 4, 3), b = p('B', a.x + a.w, 0, 3, 3), P0 = JSON.stringify(netPts(b));
    expect(taper(cote([0, 1], [4, 1]), 4.6).fait?.e).toBe('a'); expect(netDims(C.rooms.A).w).toBeCloseTo(4.6, 3); expect(JSON.stringify(netPts(C.rooms.B))).toBe(P0);
  });
  it('avec une pièce dessous, façade tracée d\'un seul mur : la pièce du dessous ne change pas', () => {
    const a = p('A', 0, 0, 4, 3), b = p('B', 0, a.y + a.d, 4, 3); mur('g', [0, b.y + b.d], [0, 0], -1); const n = netDims(b);
    for (const v of [4.6, 3.7]) {
      const x = etirer(cote([0, 1], [4, 1]), v, 'l'), c = x.choix.find(c => c.e === 'a' && !c.tout); expect(c.autres).toEqual([]); const s = Object.fromEntries(COLS.map(k => [k, C[k]])); ecrire(c.P);
      expect(netDims(C.rooms.A).w).toBeCloseTo(v, 3); expect(netDims(C.rooms.B)).toEqual(n); expect(libre([2, 1.5])).toBeCloseTo(v, 2); expect(libre([2, 4.6])).toBeCloseTo(4, 2);
      for (const w of Object.values(C.walls)) expect(Math.min(Math.abs(w.a[0] - w.b[0]), Math.abs(w.a[1] - w.b[1]))).toBeLessThan(.002); Object.assign(C, s); C.levels.l = { ...C.levels.l, dims: [] };
    }
  });
  it('entre deux voisines : on demande, et chaque réponse dit vrai', () => {
    const g = p('G', 0, 0, 3, 3), a = p('A', g.x + g.w, 0, 4, 3); p('D', a.x + a.w, 0, 3, 3); const N = netPts(C.rooms.A).map(q => q[0]), x0 = Math.min(...N);
    const avant = Object.fromEntries(['G', 'D'].map(i => [i, netDims(C.rooms[i])])), x = taper(cote([x0, 1], [x0 + 4, 1]), 4.5); expect(x.fait).toBeUndefined(); expect(x.choix).toHaveLength(4);
    const s = Object.fromEntries(COLS.map(k => [k, C[k]]));
    for (const c of x.choix) {
      ecrire(c.P); expect(netDims(C.rooms.A).w).toBeCloseTo(4.5, 3); expect(la().L).toBeCloseTo(4.5, 3);
      for (const i of ['G', 'D']) { const q = c.autres?.find(z => z.n === i); expect(netDims(C.rooms[i]).w, i).toBeCloseTo(q ? q.a : avant[i].w, 3) } Object.assign(C, s);
    }
    expect(x.choix.map(c => [!!c.tout, c.autres.length])).toEqual([[true, 0], [true, 0], [false, 1], [false, 1]]);
  });
  it('décaler tous les murs : la maison s\'allonge, tout suit, les alignements restent, une pièce à cheval est annoncée', () => {
    const g = p('G', 0, 0, 3, 3), a = p('A', g.x + g.w, 0, 4, 3), d = p('D', a.x + a.w, 0, 3, 3), h = p('H', 0, a.y + a.d, d.x + d.w, 2);
    C.openings.o = { id: 'o', lvl: 'l', kind: 'fenetre', dir: 'h', x: d.x + 1.5, y: 0, w: 1 }; C.elec.e = { id: 'e', lvl: 'l', x: d.x + 1, y: 1 }; C.elec.f = { id: 'f', lvl: 'l', x: 1, y: 1 }; C.items.i = { id: 'i', lvl: 'l', kind: 'poteau', x: d.x + 1, y: 2 };
    const X = netPts(C.rooms.A).map(q => q[0]), avant = Object.fromEntries(Object.keys(C.rooms).map(i => [i, netDims(C.rooms[i])]));
    for (const v of [4.2, 3.8]) {
      const s = Object.fromEntries(COLS.map(k => [k, C[k]])), k = v - 4, x = etirer(cote([Math.min(...X), 1], [Math.max(...X), 1]), v, 'l'), c = x.choix.find(c => c.tout && c.e === 'b');
      expect(c.autres).toHaveLength(1); expect(c.autres[0]).toMatchObject({ n: 'H', k: 'w' }); expect(c.autres[0].a - c.autres[0].de).toBeCloseTo(k, 3); ecrire(c.P);
      for (const i of ['G', 'D']) expect(netDims(C.rooms[i]).w).toBeCloseTo(avant[i].w, 3);
      expect(C.openings.o.x).toBeCloseTo(d.x + 1.5 + k, 3); expect(C.elec.e.x).toBeCloseTo(d.x + 1 + k, 3); expect(C.elec.f.x).toBe(1); expect(C.items.i.x).toBeCloseTo(d.x + 1 + k, 3);
      expect(Math.max(...netPts(C.rooms.H).map(q => q[0]))).toBeCloseTo(Math.max(...netPts(C.rooms.D).map(q => q[0])), 3); Object.assign(C, s);
    }
  });
  it('une cote en biais, ou qui ne touche aucun mur, ne déplace rien', () => {
    p('A', 0, 0, 4, 3); expect(etirer(cote([0, 0], [4, 3]), 6, 'l').err).toBeTruthy(); expect(etirer({ id: 'q', a: [1, 1], b: [2, 1], o: 0 }, 3, 'l').err).toBeTruthy();
  });
});

describe('bouger une seule cloison, le reste de la maison en place (Oscar, 25 décembre, 18 h 46)', () => {
  // entrée de 180, cuisine de 517, entrée de 159 : murs de 60 tracés entre elles, façade du haut plus ou moins épaisse, donc trois profondeurs différentes
  const rangee = (cal, t = .6) => {
    const X = [0, 1.8, 1.8 + t, 6.97 + t, 6.97 + 2 * t, 8.56 + 2 * t], Y = [-.17, 0, -.08], l = (a, b) => cal ? cal > 0 ? b : a : (a + b) / 2;
    mur('g', [0, 6.47], [0, Y[0]], -1); mur('d', [X[5], Y[2]], [X[5], 6.47], -1); mur('b', [X[5], 6.47], [0, 6.47], -1);
    mur('h0', [0, Y[0]], [l(X[1], X[2]), Y[0]], -1, .43); mur('h1', [l(X[1], X[2]), 0], [l(X[3], X[4]), 0], -1, .6); mur('h2', [l(X[3], X[4]), Y[2]], [X[5], Y[2]], -1, .52);
    mur('c1', [l(X[1], X[2]), Y[0]], [l(X[1], X[2]), 6.47], cal, t); mur('c2', [l(X[3], X[4]), Y[2]], [l(X[3], X[4]), 6.47], cal, t);
    autoRooms('l'); const L = Object.values(C.rooms).sort((a, b) => a.x - b.x); expect(L).toHaveLength(3); ['G', 'M', 'D'].forEach((n, i) => { C.rooms[L[i].id] = { ...L[i], n } });
    C.openings.p = { id: 'p', lvl: 'l', kind: 'porte', dir: 'v', x: l(X[1], X[2]), y: 5.8, w: .85 }; C.openings.q = { id: 'q', lvl: 'l', kind: 'porte', dir: 'v', x: l(X[3], X[4]), y: 5.8, w: .85 };
    return cote([X[2], 3], [X[3], 3]);
  };
  const larg = () => Object.fromEntries(Object.values(C.rooms).map(r => [r.n, Math.round(netDims(r).w * 1000) / 10]));
  for (const cal of [1, -1, 0]) for (const v of [6, 4.9]) it(`murs tracés, épaisseur d'un côté, de l'autre ou au milieu (${cal}), 517 → ${Math.round(v * 100)}`, () => {
    const d = rangee(cal), k = v - 5.17, x = etirer(d, v, 'l'), s = Object.fromEntries(COLS.map(k => [k, C[k]])), L0 = larg(); expect(L0).toEqual({ G: 180, M: 517, D: 159 });
    expect(x.non).toEqual([]); expect(x.choix.map(c => !!c.tout)).toEqual([true, true, false, false]);
    for (const c of x.choix.filter(c => !c.tout)) {
      const n = c.e === 'a' ? 'G' : 'D', l = L0[n] / 100; expect(c.autres).toHaveLength(1); expect(c.autres[0]).toMatchObject({ n, k: 'w' }); expect(c.autres[0].a).toBeCloseTo(l - k, 3);
      ecrire(c.P); const p0 = netPts(Object.values(C.rooms).find(r => r.n === n)).map(q => q[0]), m = (Math.min(...p0) + Math.max(...p0)) / 2;
      // relu dans le dessin : la cuisine à la valeur tapée, la voisine réduite d'autant, le mur garde ses 60 cm et la porte le suit
      expect(libre([4, 3])).toBeCloseTo(v, 2); expect(libre([m, 3])).toBeCloseTo(l - k, 2); expect(libre([m, .2])).toBeCloseTo(l - k, 2); expect(libre([4, .2])).toBeCloseTo(v, 2);
      const o = n === 'G' ? 'p' : 'q'; expect(C.openings[o].x - s.openings[o].x).toBeCloseTo(n === 'G' ? -k : k, 3); expect(C.openings[o === 'p' ? 'q' : 'p']).toEqual(s.openings[o === 'p' ? 'q' : 'p']);
      for (const r of Object.values(C.rooms)) expect(netPts(r), r.n).toHaveLength(4); expect(Object.keys(C.walls)).toHaveLength(Object.keys(s.walls).length); Object.assign(C, s);
    }
  });
  it('sans mur tracé, voisine un peu plus longue : la cloison reste droite', () => {
    const g = p('G', 0, -.17, 1.8, 6.64), a = p('A', g.x + g.w, 0, 5.17, 6.47); p('D', a.x + a.w, -.08, 1.59, 6.55); const N = netPts(C.rooms.A).map(q => q[0]), x = etirer(cote([Math.min(...N), 3], [Math.max(...N), 3]), 6, 'l');
    expect(x.choix.filter(c => !c.tout && !c.suite).map(c => c.autres.map(q => [q.n, q.k, Math.round(q.a * 100)]))).toEqual([[['D', 'w', 76]], [['G', 'w', 97]]]);
  });
  it('impossible d\'un côté : ce choix reste là, avec la raison', () => {
    const x = etirer(rangee(0), 6.6, 'l'); expect(x.choix.some(c => !c.tout && c.e === 'b')).toBe(false); expect(x.non).toHaveLength(1); expect(x.non[0].o[0]).toBeGreaterThan(0); expect(x.non[0].err).toContain('« D »');
  });
});

it('au hasard : la valeur tapée est respectée, et aucune autre cote intérieure ne change sans être annoncée', () => {
  let g = 7, n = 0, demandes = 0; const h = () => (g = (g * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, un = L => L[Math.floor(h() * L.length)], entre = (a, b) => Math.round((a + h() * (b - a)) * 100) / 100;
  for (let i = 0; i < 250; i++) {
    for (const k of COLS) C[k] = {}; C.levels.l = { id: 'l', n: 'RDC', o: 0, h: 2.5, ext: un([.3, .4, .6]), int: .1 }; for (let z = 0; z < 5; z++) h();
    let y = 0; for (let j = 0; j < un([1, 2, 3]); j++) { let x = 0, bas = y; for (let k = 0; k < un([1, 2, 3]); k++) { const r = p(`r${j}${k}`, x, y, entre(2, 4), 3); x = r.x + r.w; bas = Math.max(bas, r.y + r.d) } y = bas }
    if (h() < .6) for (const s of wallModel('l').all.filter(s => s.out)) if (h() < .5) { const id = 'w' + Object.keys(C.walls).length; mur(id, s.a, s.b, un([1, -1, 0]), un([.2, .3, .6])) }
    const r = un(Object.values(C.rooms)), N = netPts(r), X = N.map(q => q[0]), Y = N.map(q => q[1]), hz = h() < .5, m = [(Math.min(...X) + Math.max(...X)) / 2, (Math.min(...Y) + Math.max(...Y)) / 2];
    const d = hz ? cote([Math.min(...X), m[1]], [Math.max(...X), m[1]]) : cote([m[0], Math.min(...Y)], [m[0], Math.max(...Y)]), v = Math.round((dimGeo(d).L + entre(-.6, .8)) * 100) / 100;
    const avant = new Map(Object.values(C.rooms).map(q => [q.id, netDims(q)])), x = etirer(d, v, 'l'), L = x.choix || []; if (L.length && L.every(c => c.autres.length || c.tout || c.suite)) demandes++;
    const s = Object.fromEntries(COLS.map(k => [k, C[k]]));
    for (const c of L) {
      ecrire(c.P); n++; expect(la().L, `plan ${i}`).toBeCloseTo(v, 3);
      expect(Math.abs(netDims(C.rooms[r.id])[hz ? 'w' : 'd'] - v), `plan ${i}, pièce`).toBeLessThan(.004);
      for (const [id, a] of avant) for (const k of ['w', 'd']) { if (id === r.id && k === (hz ? 'w' : 'd')) continue; if (c.autres?.some(q => q.n === id && q.k === 's')) continue; const dit = c.autres?.find(q => q.n === id && q.k === k); expect(Math.abs(netDims(C.rooms[id])[k] - (dit ? dit.a : a[k])), `plan ${i}, ${id}.${k}`).toBeLessThan(.0035) }
      for (const w of Object.values(C.walls)) expect(Math.min(Math.abs(w.a[0] - w.b[0]), Math.abs(w.a[1] - w.b[1])), `plan ${i}, mur en biais`).toBeLessThan(.003);
      Object.assign(C, s);
    }
  }
  expect(n).toBeGreaterThan(200); expect(demandes).toBeGreaterThan(20);
}, 60000);
