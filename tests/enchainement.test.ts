// Report du métré dans le planning : les lots se suivent dans l'ordre du chantier (audit passe 4, Q20).
import { describe, expect, it } from 'vitest';
import { enchainer, finDe, ordre, semaines } from '../src/app/enchainement';

describe('enchaînement des lots', () => {
  it('isolation, puis sols, puis peinture, sans chevauchement', () => {
    const p = enchainer([{ k: 'peint', pose: 3000 }, { k: 'sol', pose: 1000 }, { k: 'iso', pose: 5000 }], [], '2026-12-23');
    expect(p).toEqual({ iso: { d: '2026-12-23', w: 3 }, sol: { d: '2027-01-13', w: 1 }, peint: { d: '2027-01-20', w: 2 } });
  });
  it('une tâche déjà prévue garde ses dates, la suite commence après elle', () => {
    const p = enchainer([{ k: 'demol', pose: 100 }, { k: 'peint', pose: 100 }], [{ lot: 'iso', d: '2027-02-01', w: 4 }], '2026-12-23');
    expect(p.demol.d).toBe('2026-12-23');
    expect(p.peint.d).toBe('2027-03-01');
    expect(p.iso).toBeUndefined();
  });
  it('maçonnerie après la démolition, ravalement à la fin', () => {
    expect(ordre(true).slice(0, 2)).toEqual(['demol', 'autre']);
    expect(ordre(false).at(-1)).toBe('autre');
  });
  it('durée tirée de la pose, d\'une à 26 semaines', () => {
    expect([0, 2000, 2001, 1e6].map(semaines)).toEqual([1, 1, 2, 26]);
  });
  it('le changement d\'heure ne décale pas la date', () => {
    expect(finDe('2026-10-19', 1)).toBe('2026-10-26');
    expect(finDe('2027-03-22', 1)).toBe('2027-03-29');
  });
});
