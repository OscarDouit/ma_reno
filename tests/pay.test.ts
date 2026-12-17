// Devis et paiements rattachés aux tâches.
import { describe, expect, it } from 'vitest';
import { paidSum, planned, retained, sync } from '../src/app/pay';

const t0 = { id: 't', t: 'SDB', lot: 'plomb', d: '2027-01-04', w: 2, b: 5000, s: 300, a: '' } as any;
describe('devis et paiements', () => {
  it('le devis retenu fixe le budget prévu et l\'artisan', () => {
    const t = sync({ ...t0, dv: [{ id: 'a', a: 'A', m: 9000, ok: 0 }, { id: 'b', a: 'B', m: 8200, ok: 1 }] });
    expect(retained(t)!.a).toBe('B'); expect(t.b).toBe(8200); expect(t.a).toBe('B');
  });
  it('sans devis retenu, le budget saisi est gardé', () => {
    expect(sync({ ...t0, dv: [{ id: 'a', a: 'A', m: 9000, ok: 0 }] }).b).toBe(5000);
  });
  it('déjà payé = somme des paiements cochés', () => {
    const t = sync({ ...t0, pay: [{ id: '1', m: 1500, p: 1 }, { id: '2', m: 2000, p: 0 }, { id: '3', m: 1500, p: 1 }] });
    expect(paidSum(t)).toBe(3000); expect(t.s).toBe(3000); expect(planned(t)).toBe(5000);
  });
  it('sans échéancier, le montant payé saisi est gardé', () => {
    expect(sync({ ...t0 }).s).toBe(300);
  });
});
