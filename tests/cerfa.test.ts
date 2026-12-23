// Cerfa 16702 : adresse découpée, champs remplis d'après les surfaces et les réponses.
import { beforeEach, describe, expect, it } from 'vitest';
import { C } from '../src/app/state';
import { cerfaMissing, cerfaValues, splitAddr } from '../src/app/cerfa';

const F0 = { sdpE: 100, sdpP: 115, sdpCree: 15, sdpSupp: 0, empE: 80, empP: 96, empCree: 16, empSupp: 0, ouv: { neuf: [{ kind: 'fenetre' }], demol: [], remplace: [] }, extWalls: 0, has: true };
const A0 = { zoneU: 'oui', prot: 'mh', vue: 'oui', aspect: 'oui', toit: 'non', terrain: 'non' };
const V0 = { k: 'dp', why: [], archi: false, facade: true, toit: false, prot: true, cree: 16 };
const P0 = [{ c: 'DPC1', req: true }, { c: 'DPC2', req: true }, { c: 'DPC4', req: true }, { c: 'DPC11', req: true }, { c: 'DPC5', req: false }];

beforeEach(() => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C as any).meta = { id: 'house', dp: { decl: { nom: 'Martin', prenom: 'Camille', naiss: '1990-04-12', email: 'c.m@exemple.fr', mailok: true } } };
  (C.levels as any).l1 = { id: 'l1', n: 'RDC', o: 0 };
  (C.rooms as any).a = { id: 'a', lvl: 'l1', n: 'Séjour', type: 'sejour', x: 0, y: 0, w: 5, d: 4 };
  (C.rooms as any).b = { id: 'b', lvl: 'l1', n: 'Véranda', type: 'sejour', x: 5, y: 0, w: 3, d: 4, ph: 'neuf' };
});

describe('cerfa 16702', () => {
  it('adresse IGN découpée', () => {
    expect(splitAddr('12 bis Rue des Lilas 35000 Rennes')).toEqual({ num: '12 bis', voie: 'Rue des Lilas', cp: '35000', loc: 'Rennes' });
    expect(splitAddr('Place de la Mairie 35000 Rennes')).toMatchObject({ num: '', voie: 'Place de la Mairie', cp: '35000' });
  });
  it('déclarant, surfaces, véranda, périmètre et bordereau', () => {
    const { tx, ck } = cerfaValues(F0, A0, V0, P0);
    expect(tx.D1N_nom).toBe('MARTIN'); expect(tx.D1A_naissance).toBe('12041990');
    expect([tx.D5GE1_email, tx.D5GE2_email, ck.D5A_acceptation]).toEqual(['c.m', 'exemple.fr', true]);
    expect([tx.W2LA1, tx.W2LB1, tx.W2LF1, tx.W3ES2_creee]).toEqual(['100', '15', '115', '16']);
    expect(ck.C2ZB1_existante && ck.C5ZE3_veranda && ck.X2H_historique).toBe(true);
    expect([ck.P5PA2, ck.P5PB1, ck.P3GD1, ck.P4CD1, ck.P5PC1]).toEqual([true, true, true, true, undefined]);
    expect(tx.C2ZD1_description).toMatch(/extension .*15 m².*Véranda.*création en façade de 1 fenêtre/);
    expect(tx.C5ZJ1_niveaux).toBe('1');
  });
  it('Q34 : situation juridique complète à cinq réponses sur cinq, pas avant', () => {
    const d = (C as any).meta.dp.decl, manque = () => cerfaMissing().includes('situation juridique du terrain');
    Object.assign(d, { lot: 'non', cu: 'non' }); expect(manque()).toBe(true);
    Object.assign(d, { zac: 'non', afu: 'nsp' }); expect(manque()).toBe(true);
    d.pup = 'non'; expect(manque()).toBe(false);
  });
});
