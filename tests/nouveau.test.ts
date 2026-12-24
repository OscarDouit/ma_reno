// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest';

// « Depuis votre dernière visite » (audit passe 5, NT20) : ce qu'on compare, et depuis quand.
let N: typeof import('../src/app/nouveau');
beforeAll(async () => { N = await import('../src/app/nouveau'); });
const T = { id: 't', t: 'Peinture', d: '2027-03-01', w: 2, st: 'todo' };
const maintenant = Date.parse('2026-12-24T12:00:00Z');

describe('début d\'une visite', () => {
  it('compare à ce qu\'on a vu en partant, après une vraie absence', () => {
    const v = { at: '2026-12-24T08:00:00Z', vu: { t: N.retenir(T) }, base: {}, depuis: '2026-12-20T08:00:00Z' };
    expect(N.debut(v, maintenant)).toEqual({ base: v.vu, depuis: v.at });
  });
  it('une courte absence continue la même visite', () => {
    const v = { at: '2026-12-24T11:45:00Z', vu: { t: N.retenir(T) }, base: {}, depuis: '2026-12-20T08:00:00Z' };
    expect(N.debut(v, maintenant)).toEqual({ base: v.base, depuis: v.depuis });
  });
  it('rien à dire la première fois', () => expect(N.debut(null, maintenant)).toEqual({}));
});
describe('ce qui a changé', () => {
  const a = N0();
  function N0() { return { d: '2027-03-01', w: 2, st: 'todo', mb: '', pics: ['p1'] }; }
  it('rien', () => expect(N.ecart(a, { ...T, pics: [{ id: 'p1' }] }, null).txt).toBe(''));
  it('une photo retirée ne compte pas', () => expect(N.ecart(a, T, null).txt).toBe(''));
  it('date, durée, état et photos', () => expect(N.ecart(a, { ...T, d: '2027-03-08', w: 3, st: 'doing', pics: [{ id: 'p1' }, { id: 'p2' }] }, null).txt).toBe('nouvelle date : 8 mars · durée : 3 semaines · commencée · 1 photo ajoutée'));
  it('une tâche confiée passe devant tout le reste', () => expect(N.ecart(undefined, { ...T, mb: 'moi' }, 'moi')).toEqual({ rang: 0, txt: 'vous est confiée' }));
  it('confiée à quelqu\'un d\'autre : une simple nouvelle tâche', () => expect(N.ecart(undefined, { ...T, mb: 'autre' }, 'moi').txt).toBe('nouvelle tâche'));
});
