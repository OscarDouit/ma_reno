import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { newClash, openClash, whyNot } from '../src/app/rules';
import { lenCheck } from '../src/app/saisie';

// Audit passe 4, Q54 : valeurs et poses impossibles refusées, avec la raison.
const porte = (id: string, x: number, plus = {}) => ({ id, lvl: 'n', kind: 'porte', dir: 'h', x, y: 0, w: .8, h: 2.04, sill: 0, ph: 'garde', ...plus });

describe('longueurs saisies', () => {
  it('accepte une valeur possible, dans l\'unité choisie', () => {
    expect(lenCheck('420', 'Largeur', .5, 50)).toEqual({ v: 4.2 });
    expect(lenCheck('5 000', 'Largeur', .5, 50)).toEqual({ v: 50 });
  });
  it('refuse vide, zéro, négatif et démesuré, en disant les limites', () => {
    for (const v of ['0', '-100', '99999']) expect((lenCheck(v, 'Largeur', .5, 50) as any).txt.replace(/\s/g, ' '), v).toBe('Largeur : entre 50 cm et 5 000 cm.');
    expect((lenCheck('', 'Largeur', .5, 50) as any).txt).toMatch(/^Largeur : indiquez une valeur entre/);
  });
  it('propose la valeur probable quand l\'unité est confondue', () => {
    expect((lenCheck('4,00', 'Largeur', .5, 50) as any).fix).toBe(400);
  });
});

describe('ouverture sur une autre', () => {
  beforeEach(() => {
    S.lvl = 'n';
    C.levels = { n: { id: 'n', o: 0, h: 2.5 } }; C.walls = {};
    C.rooms = { r: { id: 'r', lvl: 'n', type: 'sejour', x: 0, y: 0, w: 5, d: 4 } };
    C.openings = { a: porte('a', 1) };
  });
  it('refuse la même place, accepte à côté, au-dessus ou sur un autre mur', () => {
    expect(whyNot(porte('b', 1.5))).toMatch(/Déjà une porte/);
    expect(whyNot(porte('b', 1.8))).toBeNull();
    expect(whyNot(porte('b', 1, { kind: 'fen1', sill: 2.1, h: .4 }))).toBeNull();
    expect(whyNot(porte('b', 1, { y: 4 }))).toBeNull();
  });
  it('une ouverture supprimée et une nouvelle peuvent partager la place', () => {
    C.openings.a.ph = 'demol';
    expect(openClash(porte('b', 1.2, { ph: 'neuf' }))).toBeNull();
    expect(openClash(porte('b', 1.2))).not.toBeNull();
  });
  it('un recouvrement déjà enregistré ne bloque pas', () => {
    C.openings.b = porte('b', 1.3);
    expect(newClash(C.openings.b, { ...C.openings.b, x: 1.4 })).toBeNull();
    C.openings.b.x = 3;
    expect(newClash(C.openings.b, { ...C.openings.b, x: 1.4 })).toMatch(/recouvrirait/);
  });
});
