// Toiture guidée (demande d'Oscar, 2026-12-28) : parties de la maison trouvées sur le plan, chacune sous le toit 1 ou sous son propre toit.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { C, S } from '../src/app/state';
import { autoSecs, roofGeom, roofZ } from '../src/app/roof';
import { choisirToit, joint, montent, num, parties, soucis, toit1, toitDe, toits } from '../src/app/toit-parties';

vi.mock('../src/app/panels', async (o) => ({ ...(await o() as any), renderAll: () => {} })); // rien à redessiner ici
const room = (id: string, lvl: string, n: string, x: number, y: number, w: number, d: number) => ((C.rooms as any)[id] = { id, lvl, n, type: 'autre', x, y, w, d });
beforeEach(() => {
  document.body.innerHTML = '<div id="toast"><span id="tmsg"></span><button id="undo" hidden></button></div><div id="hist"><button id="hundo"></button><button id="hredo"></button></div><div id="stage"></div>';
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C as any).meta = null; (S as any).phase = 'existant'; (S as any).ro = false;
  (C.levels as any).l0 = { id: 'l0', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1, ground: true };
  (C.levels as any).l1 = { id: 'l1', n: 'Étage', o: 1, h: 2.5, ext: .3, int: .1 };
  // étage en L (une avancée en bas à droite), garage plus bas à droite
  room('a', 'l0', 'Séjour', 0, 0, 7, 6); room('b', 'l0', 'Cuisine', 7, 0, 5, 8); room('g', 'l0', 'Garage', 12, 1, 4, 5);
  room('c', 'l1', 'Chambre', 0, 0, 7, 6); room('d', 'l1', 'Bureau', 7, 0, 5, 8);
});
const quel = (k: string) => { const p: any = parties().find((x: any) => x.k === k); return toitDe(p, toit1()); };

describe('parties de la maison', () => {
  it('trouve le corps principal, l\'avancée et l\'annexe plus basse', () => {
    const P = parties() as any[]; expect(P.map((p) => [p.k, p.n, !!p.bas])).toEqual([['corps', 'Corps principal', false], ['av1', 'Avancée', false], ['g', 'Garage', true]]);
    expect(P[1].adj).toBe('y0'); expect(P[1].b.x0).toBeCloseTo(6.7); expect(P[1].b.y1).toBeCloseTo(8.3);
  });
  it('par défaut, l\'avancée est sous le toit 1 et le garage a le sien', () => {
    expect(quel('av1')!.id).toBe(toit1()!.id); expect(quel('g')!.id).not.toBe(toit1()!.id); expect(num(toit1()!.id)).toBe(1);
  });
  it('l\'avancée prend son propre toit, qui croise le toit 1 sans le dépasser, puis revient dessous', () => {
    const id = choisirToit('av1', 'own'); expect(quel('av1')!.id).toBe(id); expect(toits().length).toBe(3);
    const G = roofGeom() as any, h = (r: any) => G.parts.find((p: any) => p.r === r).G.ridge; expect(h(id)).toBeLessThanOrEqual(h(toit1()!.id) + 1e-6);
    expect(joint(toits().find((s: any) => s.id === id))[0]).toBe('Croise le toit 1');
    choisirToit('av1', 'main'); expect(toits().length).toBe(2); expect(quel('av1')!.id).toBe(toit1()!.id);
  });
  it('le garage passe sous le toit 1 : un seul toit, une pente, ses murs montent', () => {
    choisirToit('g', 'main'); const T1 = toit1() as any; expect(toits().length).toBe(1); expect(T1.avec).toEqual(['g']); expect(T1.suit).toBe('1'); expect(quel('g')!.id).toBe(T1.id);
    const G = roofGeom() as any; expect(roofZ(G, 14, 5)).toBeCloseTo(roofZ(G, 3, 5)!, 5); expect(roofZ(G, 14, 7.5)).toBeNull(); expect(montent().map((m: any) => m[0])).toEqual(['Garage']);
    choisirToit('g', 'own'); expect((toit1() as any).avec).toEqual([]); expect(roofZ(roofGeom(), 14, 5)!).toBeLessThan(5);
  });
  it('une partie sans toit est signalée, le bouton lui en met un', () => {
    choisirToit('g', 'none'); expect(quel('g')).toBeNull(); const a: any = soucis().find((x: any) => /Garage/.test(x.t)); expect(a.t).toContain("n'a pas de toit"); a.f(); expect(quel('g')).toBeTruthy();
    expect(soucis().some((x: any) => /n'a pas de toit/.test(x.t))).toBe(false);
  });
  it('un toit qui monte dans celui du dessus est signalé, le bouton le baisse', () => {
    const L = (autoSecs() as any[]).map((s) => s.id === quel('g')!.id ? { ...s, pente: 60 } : s); (C as any).meta = { roof: { secs: L } };
    const a: any = soucis().find((x: any) => /trop haut/.test(x.t)); expect(a, JSON.stringify(soucis())).toBeTruthy(); a.f(); expect(soucis().some((x: any) => /trop haut/.test(x.t))).toBe(false);
  });
});
