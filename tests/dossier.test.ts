// Dossier d'urbanisme : quelle autorisation selon les surfaces créées et les façades ; pièces en phase.
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S, roomsOf } from '../src/app/state';
import { setPhase } from '../src/app/phase';
import { dpFacts, dpPieces, dpVerdict } from '../src/app/dossier';

const F0 = { sdpE: 100, sdpP: 100, sdpCree: 0, sdpSupp: 0, empE: 80, empP: 80, empCree: 0, empSupp: 0, ouv: { neuf: [], demol: [], remplace: [] }, extWalls: 0, has: true };
const A0 = { zoneU: 'nsp', prot: 'non', vue: 'oui', aspect: 'oui', toit: 'non', terrain: 'non' };

describe('verdict', () => {
  it('rien ne change dehors : pas d\'autorisation', () => expect(dpVerdict(F0, A0).k).toBe('rien'));
  it('fenêtre créée en façade : déclaration préalable', () => expect(dpVerdict({ ...F0, ouv: { ...F0.ouv, neuf: [{}] } }, A0).k).toBe('dp'));
  it('menuiserie remplacée à l\'identique : rien', () => expect(dpVerdict({ ...F0, ouv: { ...F0.ouv, remplace: [{}] } }, { ...A0, aspect: 'non' }).k).toBe('rien'));
  it('extension de 15 m² : DP ; 30 m² hors zone U : permis ; 30 m² en zone U : DP', () => {
    expect(dpVerdict({ ...F0, sdpCree: 15, empCree: 15 }, A0).k).toBe('dp');
    expect(dpVerdict({ ...F0, sdpCree: 30, empCree: 30 }, A0).k).toBe('pc');
    expect(dpVerdict({ ...F0, sdpCree: 30, empCree: 30 }, { ...A0, zoneU: 'oui' }).k).toBe('dp');
  });
  it('zone U mais plus de 150 m² après travaux : permis et architecte au-delà de 40 m²', () => {
    expect(dpVerdict({ ...F0, sdpE: 140, sdpCree: 30, empCree: 30 }, { ...A0, zoneU: 'oui' }).k).toBe('pc');
    const v = dpVerdict({ ...F0, sdpE: 140, sdpCree: 45, empCree: 45 }, A0); expect(v.k).toBe('pc'); expect(v.archi).toBe(true);
  });
  it('secteur protégé : déclaration même sans changement visible', () => expect(dpVerdict(F0, { ...A0, prot: 'oui' }).k).toBe('dp'));
  it('pièces : DPC1 toujours, DPC2 si le volume change, photos si visible', () => {
    const F = { ...F0, sdpCree: 15, empCree: 15 }, P = dpPieces(F, A0, dpVerdict(F, A0)), r = c => P.find(p => p.c === c).req;
    expect([r('DPC1'), r('DPC2'), r('DPC4'), r('DPC7'), r('DPC11')]).toEqual([true, true, true, true, false]);
  });
});

describe('pièces existantes / à créer', () => {
  beforeEach(() => {
    for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
    (C.levels as any).l1 = { id: 'l1', n: 'RDC', o: 0, h: 2.5 }; (S as any).lvl = 'l1';
    (C.rooms as any).a = { id: 'a', lvl: 'l1', n: 'Séjour', type: 'sejour', x: 0, y: 0, w: 5, d: 4 };
    (C.rooms as any).b = { id: 'b', lvl: 'l1', n: 'Véranda', type: 'sejour', x: 5, y: 0, w: 3, d: 4, ph: 'neuf' };
  });
  it('une extension n\'existe qu\'en projet, et compte en surface créée', () => {
    setPhase('existant'); expect(roomsOf('l1').map(r => r.id)).toEqual(['a']);
    setPhase('projet'); expect(roomsOf('l1').map(r => r.id)).toEqual(['a', 'b']);
    const F = dpFacts(); expect(F.sdpCree).toBeGreaterThan(10); expect(F.empCree).toBeGreaterThan(10); expect(F.sdpP).toBeGreaterThan(F.sdpE);
  });
});
