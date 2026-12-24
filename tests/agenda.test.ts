import { describe, expect, it } from 'vitest';
import { jsPDF } from 'jspdf';
import { ics, rdvPaiement, rdvTache } from '../src/app/agenda';
import { fourchette } from '../src/app/fourchette';
import { ecrirePlanning } from '../src/app/planning-pdf';

describe('fichier d\'agenda (Q40)', () => {
  const t = { id: 't1', t: 'Pose ; peinture, vernis', d: '2027-03-22', w: 2, a: 'Élec Moreau' };
  const s = ics([rdvTache(t, 'Maison'), rdvPaiement(t, { id: 'p1', n: 'Solde', d: '2027-12-31', m: 1 }, '1 €', 'Maison')], 'Maison', new Date('2027-01-02T03:04:05.678Z'));
  it('dates en journées entières, fin exclue, changement d\'heure et d\'année compris', () => {
    expect(s).toContain('DTSTART;VALUE=DATE:20270322\r\nDTEND;VALUE=DATE:20270405\r\n');
    expect(s).toContain('DTSTART;VALUE=DATE:20271231\r\nDTEND;VALUE=DATE:20280101\r\n');
    expect(s).toContain('DTSTAMP:20270102T030405Z');
  });
  it('ponctuation protégée, lignes de 75 octets au plus', () => {
    expect(s).toContain('SUMMARY:Pose \\; peinture\\, vernis');
    const long = ics([{ id: 'x', titre: 'é'.repeat(200), debut: '2027-01-01', fin: '2027-01-02' }], 'M');
    for (const l of long.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(long.replace(/\r\n /g, '')).toContain('é'.repeat(200));
  });
});
describe('planning en PDF (Q40)', () => {
  it.each([1, 16, 90])('%i tâches sur une page', (n) => {
    const T = Array.from({ length: n }, (_, i) => ({ id: 't' + i, t: `Tâche ${i} avec un intitulé vraiment très long pour la colonne`, d: `202${6 + i % 3}-0${1 + i % 9}-15`, w: 3, lot: ['elec', 'inconnu', 'sol'][i % 3], st: ['todo', 'doing', 'done'][i % 3], a: 'Artisan' }));
    expect(ecrirePlanning(jsPDF as any, T, 'Maison').getNumberOfPages()).toBe(1);
  });
});
describe('première fourchette (Q58)', () => {
  it.each([[11000, 8000, 14000], [950, 700, 1200], [100, 100, 200], [250000, 200000, 300000]])('%i € : de %i à %i €', (t, a, b) => expect(fourchette(t)).toEqual([a, b]));
});
