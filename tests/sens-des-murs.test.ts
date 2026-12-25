// Épaissir un mur dans le sens choisi : vers l'extérieur par défaut, même quand le mur ne ferme pas encore de pièce.
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { fitNet, murVu, neuve, netDims, wallModel } from '../src/app/thick';
import { corps, wallSide } from '../src/app/walls';
import { inPoly } from '../src/app/geom';

let M: typeof import('../src/app/sens-mur');
beforeEach(async () => { M = await import('../src/app/sens-mur'); for (const k of ['levels', 'rooms', 'openings', 'walls', 'items', 'elec', 'plomb']) c[k] = {}; S.lvl = 'l1'; c.levels.l1 = { id: 'l1', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1 }; });
const c = C as any;
const mur = (id: string, a: number[], b: number[], t: number, cal?: number) => { c.walls[id] = { id, lvl: 'l1', k: 'porteur', t, a, b, ...(cal == null ? {} : { cal }) }; };
const piece = (id: string, x: number, y: number, w: number, d: number) => { const o = neuve('l1'); c.rooms[id] = fitNet(w, d, (a: number, b: number) => ({ id, lvl: 'l1', n: id, type: 'autre', ...o, x, y, w: a, d: b })); };
const ecrire = (P: any) => { for (const k of ['rooms', 'walls', 'openings']) for (const o of P[k] || []) c[k] = { ...c[k], [o.id]: o }; };
/** Ce que le mur dessiné occupe : [x min, x max, y min, y max]. */
const boite = (id: string) => { const q = murVu(c.walls[id]).q, X = q.map((p: number[]) => p[0]), Y = q.map((p: number[]) => p[1]); return [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)].map(v => Math.round(v * 1000) / 1000 + 0); };
const vers = (ids: string[], t: number, sens?: string) => ecrire(M.epaissirVers('l1', ids.map(id => ({ w: c.walls[id] })), t, sens).P);
const plein = (x: number, y: number) => corps('l1').some((b: any) => inPoly(b.q, x, y));
/** Le cas d'Oscar : deux murs de 30 tracés par leur face extérieure, ouverts en bas, contre un mur de 60. */
const cas = (coin: 'commun' | 'face') => { mur('gros', [3, -2], [3, 6], .6, -1); mur('haut', [0, 0], [3, 0], .3, 1); mur('gauche', [0, coin === 'face' ? .3 : 0], [0, 3], .3, -1); };

describe('sens d\'épaississement', () => {
  for (const coin of ['commun', 'face'] as const) for (const ordre of [['haut', 'gauche'], ['gauche', 'haut']]) it(`deux murs sans pièce, coin ${coin}, ${ordre[0]} d'abord : la cote intérieure ne change pas, l'angle reste fermé`, () => {
    cas(coin); expect(boite('gauche').slice(0, 2)).toEqual([0, .3]); expect(boite('haut').slice(2)).toEqual([0, .3]);
    vers(ordre, .6);
    expect(boite('gauche').slice(0, 2)).toEqual([-.3, .3]); expect(boite('haut').slice(2)).toEqual([-.3, .3]);
    for (const [x, y] of [[-.28, -.28], [-.28, .1], [.1, -.28], [.28, .28], [-.28, .32]]) expect(plein(x, y), `${x} ${y}`).toBe(true);
    expect(plein(-.32, 0)).toBe(false); expect(plein(0, -.32)).toBe(false);
  });
  it('remettre deux murs partis vers l\'intérieur : 30 vers l\'intérieur, puis 60 vers l\'extérieur', () => {
    cas('commun'); vers(['haut', 'gauche'], .6, 'int'); expect(boite('gauche').slice(0, 2)).toEqual([0, .6]);
    vers(['haut', 'gauche'], .3, 'int'); expect(boite('gauche').slice(0, 2)).toEqual([0, .3]);
    vers(['haut', 'gauche'], .6, 'ext'); expect(boite('gauche').slice(0, 2)).toEqual([-.3, .3]); expect(boite('haut').slice(2)).toEqual([-.3, .3]); expect(plein(-.28, -.28)).toBe(true);
  });
  it('des deux côtés : le milieu ne bouge pas', () => { cas('commun'); vers(['gauche'], .5, 'deux'); expect(boite('gauche').slice(0, 2)).toEqual([-.1, .4]); });
  it('un aller et retour rend le même dessin', () => {
    for (const s of ['ext', 'deux', 'int']) { c.walls = {}; cas('commun'); const a = ['haut', 'gauche'].map(boite); vers(['haut', 'gauche'], .45, s); vers(['haut', 'gauche'], .12, s); vers(['haut', 'gauche'], .3, s); expect(['haut', 'gauche'].map(boite), s).toEqual(a); }
  });
  it('mur seul, centré : rien ne dit où est l\'extérieur, il s\'épaissit des deux côtés de son trait', () => { mur('x', [0, 0], [3, 0], .1, 0); expect(M.dehors(c.walls.x)).toBe(0); vers(['x'], .2, 'deux'); expect(boite('x').slice(2)).toEqual([-.1, .1]); expect(c.walls.x.cal).toBe(0); });
  it('le mur de prolongement prend l\'extérieur de l\'angle suivant', () => { mur('a', [0, 0], [2, 0], .3, 1); mur('b', [2, 0], [4, 0], .3, 1); mur('d', [4, 0], [4, 3], .3, 1); expect(M.dehors(c.walls.a)).toBe(-1); });
  it('façade d\'une pièce : vers l\'extérieur garde la cote, vers l\'intérieur la réduit d\'autant, façade extérieure en place', () => {
    for (const cal of [undefined, 0, 1, -1]) {
      c.rooms = {}; c.walls = {}; piece('a', 0, 0, 4, 3); mur('f', [0, 0], [4, 0], .3, cal);
      const n0 = netDims(c.rooms.a).d, f = () => (wallModel('l1') as any).fac.find((s: any) => s.w), o1 = f().o1; expect(wallSide(c.walls.f)?.out).toBe(1);
      vers(['f'], .5); expect(netDims(c.rooms.a).d, `ext ${cal}`).toBeCloseTo(n0, 3); expect(f().o1).toBeCloseTo(o1 + .2, 3);
      vers(['f'], .7, 'int'); expect(netDims(c.rooms.a).d, `int ${cal}`).toBeCloseTo(n0 - .2, 3); expect(f().o1).toBeCloseTo(o1 + .2, 3);
    }
  });
  it('côté de pièce sans mur tracé : le mur naît à la bonne place dans les trois sens', () => {
    for (const [s, dn, dehors] of [['ext', 0, .5], ['deux', -.1, .4], ['int', -.2, .3]] as const) {
      c.rooms = {}; c.walls = {}; piece('a', 0, 0, 4, 3); const q = (wallModel('l1') as any).fac.find((x: any) => x.m[1] < -.9);
      ecrire(M.epaissirVers('l1', [{ side: { k: 'side', lvl: 'l1', a: q.a, b: q.b, out: 1, t: .3, rids: ['a'] } }], .5, s).P);
      expect(netDims(c.rooms.a).d, s).toBeCloseTo(3 + dn, 3); expect((wallModel('l1') as any).fac.find((x: any) => x.w).o1, s).toBeCloseTo(dehors, 3);
    }
  });
  const rep = (L: any[], t: number) => M.reponsesEp('l1', L, t).map((x: any) => [x.n, ...x.l].map((s: string) => s.replace(/[\u00a0\u202f]/g, ' ')));
  it('propositions pour le cas d\'Oscar : la cote intérieure est dite pour chacune', () => {
    cas('commun'); const L = () => ['haut', 'gauche'].map(id => ({ w: c.walls[id] }));
    expect(rep(L(), .6)).toEqual([['Vers l\'extérieur', 'Cote intérieure : 270 cm, inchangée'], ['Des deux côtés', 'Cote intérieure : 270 → 255 cm'], ['Vers l\'intérieur', 'Cote intérieure : 270 → 240 cm']]);
    vers(['haut', 'gauche'], .6, 'int'); expect(rep(L(), .3)).toEqual([['Retirer à l\'extérieur', 'Cote intérieure : 240 cm, inchangée'], ['Retirer des deux côtés', 'Cote intérieure : 240 → 255 cm'], ['Retirer à l\'intérieur', 'Cote intérieure : 240 → 270 cm']]);
  });
  it('mur entre deux pièces : garder toutes les cotes, ou dire quelle pièce change', () => {
    piece('a', 0, 0, 4, 3); const r = c.rooms.a; piece('b', r.x + r.w, 0, 3, 3); const s = (wallModel('l1') as any).inner[0], L = [{ side: { k: 'side', lvl: 'l1', a: s.a, b: s.b, out: 0, t: s.t, rids: ['a', 'b'] } }];
    const R = rep(L, .2); expect(R).toEqual([['Garder toutes les cotes', 'Aucune cote intérieure ne change', 'Les pièces d\'un côté se décalent'], ...['a', 'b'].sort((p, q) => R.findIndex((x: any) => x[0].includes(p)) - R.findIndex((x: any) => x[0].includes(q))).map(id => [`Prendre sur « ${id} »`, `« ${id} » : largeur ${id === 'a' ? '400 → 390' : '300 → 290'} cm`]), ['Des deux côtés', '« a » : largeur 400 → 395 cm', '« b » : largeur 300 → 295 cm']]);
  });
  it('mur seul, sans extérieur connu : les côtés sont nommés d\'après le plan', () => { mur('x', [0, 0], [3, 0], .1, 0); expect(rep([{ w: c.walls.x }], .2)).toEqual([['Des deux côtés', '5 cm de chaque côté'], ['Vers le bas du plan', 'L\'autre face ne bouge pas'], ['Vers le haut du plan', 'L\'autre face ne bouge pas']]); });
  it('façade d\'une pièce : la pièce qui change est nommée', () => { piece('a', 0, 0, 4, 3); mur('f', [0, 0], [4, 0], .3, -1); expect(rep([{ w: c.walls.f }], .5)).toEqual([['Vers l\'extérieur', 'Aucune cote intérieure ne change'], ['Des deux côtés', '« a » : profondeur 300 → 290 cm'], ['Vers l\'intérieur', '« a » : profondeur 300 → 280 cm']]); });
});
