import { describe, it, expect } from 'vitest';
import { parseUrba, urbaAns, urbaProts } from '../src/app/urba';

const f = (p: any) => ({ properties: p });

describe('urba', () => {
  it('zone U d\'un PLUi, abords MH et SPR', () => {
    const u = parseUrba({
      zones: [f({ partition: 'DU_243500139', libelle: 'UG2a', libelong: '', typezone: 'U', urlfic: 'https://x/r.zip' })],
      docs: [f({ du_type: 'PLUi', grid_title: 'RENNES METROPOLE' })],
      mun: [f({ name: 'RENNES', insee: '35238', is_rnu: false })],
      sups: [f({ suptype: 'ac1', nomsuplitt: 'PDA - Centre Ville', typeass: 'Périmètre des abords' }), f({ suptype: 'ac4', nomsuplitt: 'SPR de Rennes' }), f({ suptype: 'ac1', nomsuplitt: 'PDA - Centre Ville' }), f({ suptype: 'pm1', nomsuplitt: 'PPRI' })],
    });
    expect(u.doc).toBe('PLUi');
    expect(u.zone).toMatchObject({ lib: 'UG2a', type: 'U', url: 'https://x/r.zip' });
    expect(u.sup.map((s: any) => s.k)).toEqual(['ac1', 'ac4']);
    expect(urbaAns(u)).toEqual({ zoneU: 'oui', prot: 'spr' });
    expect(urbaProts(u).sort()).toEqual(['mh', 'spr']);
  });
  it('zone N, sans protection', () => {
    const u = parseUrba({ zones: [f({ libelle: 'N', typezone: 'N', urlfic: '' })], docs: [f({ du_type: 'PLU' })] });
    expect(urbaAns(u)).toEqual({ zoneU: 'non', prot: 'non' });
  });
  it('commune au RNU : pas de zone, seuil de 20 m²', () => {
    const u = parseUrba({ mun: [f({ is_rnu: true })] });
    expect(u.doc).toBe('RNU');
    expect(urbaAns(u).zoneU).toBe('non');
  });
  it('erreur : aucune réponse déduite', () => {
    expect(urbaAns({ err: true })).toEqual({});
  });
});
