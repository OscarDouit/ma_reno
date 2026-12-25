// Règle d'Oscar : régler un écart ou l'épaisseur d'un mur joue sur les murs, jamais sur une cote intérieure.
// Des plans tirés au hasard (toujours les mêmes) : murs tracés par une face, l'autre ou leur milieu, pièces récentes ou d'avant, écarts réglés à la suite.
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { fitNet, neuve, netDims, netPts, wallModel } from '../src/app/thick';
import { autoRooms } from '../src/app/rooms';
import { ecartsDe } from '../src/app/releve';
import { mursDe } from '../src/app/walls';

let P: typeof import('../src/app/releve-placer');
beforeEach(async () => { P = await import('../src/app/releve-placer'); });
const c = C as any, K = ['levels', 'rooms', 'openings', 'walls', 'items', 'elec', 'plomb'];
let graine = 1;
const hasard = () => (graine = (graine * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const un = <T,>(L: T[]) => L[Math.floor(hasard() * L.length)], entre = (a: number, b: number) => Math.round((a + hasard() * (b - a)) * 100) / 100;
const piece = (id: string, x: number, y: number, w: number, d: number, avant: boolean) => {
  const n = { id, lvl: 'l1', n: id, type: 'autre' }, o = avant ? {} : neuve('l1');
  return (c.rooms[id] = avant ? { ...n, x, y, w, d } : fitNet(w, d, (a: number, b: number) => ({ ...n, ...o, x, y, w: a, d: b })));
};
const mur = (a: number[], b: number[], t: number, cal?: number) => { const id = 'w' + Object.keys(c.walls).length; c.walls[id] = { id, lvl: 'l1', k: 'porteur', t, a, b, ...(cal == null ? {} : { cal }) }; };
/** Des rangées de pièces, dont une partie des murs est tracée. */
const rangees = (avant: boolean) => {
  const nx = un([1, 2, 3]), ny = un([2, 3]); let y = 0;
  for (let j = 0; j < ny; j++) { let x = 0, bas = 0; for (let i = 0; i < nx; i++) { const r = piece(`r${j}${i}`, x, y, entre(2, 4), 3, avant); x = r.x + r.w; bas = Math.max(bas, r.y + r.d); } y = bas; }
  if (hasard() < .5) for (const s of (wallModel('l1') as any).all.filter((s: any) => s.out)) if (hasard() < .4) mur(s.a, s.b, un([.2, .3, .6]), un([undefined, 0, 1, -1]));
};
/** Une pièce fermée par des murs tracés contre celle d'en dessous. */
const fermee = (avant: boolean) => {
  piece('bas', entre(-.45, .45), 3.6, entre(4.3, 5.4), 4.8, avant); const s = un([1, -1]);
  for (const [p, q] of [[[0, 3], [0, 0]], [[0, 0], [5, 0]], [[5, 0], [5, 3]]]) if (s < 0) mur(p, q, .6, s); else mur(q, p, .6, s);
  autoRooms('l1');
};
const plan = (i: number) => {
  graine = i + 1; for (let z = 0; z < 5; z++) hasard(); for (const k of K) c[k] = {}; S.lvl = 'l1'; c.levels.l1 = { id: 'l1', n: 'RDC', o: 0, h: 2.5, ext: un([.3, .4, .6]), int: .1 };
  const avant = hasard() < .3; if (hasard() < .7) rangees(avant); else fermee(avant);
};
/** Largeur, profondeur et longueur de chaque pan de mur, pièce par pièce. */
const cotes = () => new Map(Object.values(c.rooms).map((r: any) => { const L = netPts(r), n = netDims(r); return [r.id, { w: n.w, d: n.d, L: L.map((p, k) => { const q = L[(k + 1) % L.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); }) }]; }));
/** La plus grande différence entre deux relevés, en mètres. */
const ecartCotes = (A: any, B: any) => Math.max(...[...A].map(([id, a]: any) => { const b = B.get(id); if (!b || a.L.length !== b.L.length) return 9;
  return Math.max(Math.abs(a.w - b.w), Math.abs(a.d - b.d), Math.min(...a.L.map((_: number, k: number) => Math.max(...b.L.map((v: number, i: number) => Math.abs(v - a.L[(i + k) % a.L.length])))))); }));
const ecrire = (p: any) => { for (const k of K) for (const o of p[k] || []) c[k] = { ...c[k], [o.id]: o }; };

describe('aucune cote intérieure ne change', () => {
  it('quand on règle des écarts à la suite', () => {
    let n = 0;
    for (let i = 0; i < 250; i++) {
      plan(i); const avant = cotes();
      for (let k = 0; k < 6; k++) { const E = ecartsDe('l1'); if (!E.length) break; const R = P.reponses(un(E)); if (!R.length) break; const r: any = un(R); ecrire(r.P); n++; expect(ecartCotes(avant, cotes()), `plan ${i}, réponse ${r.k}`).toBeLessThan(.003); }
    }
    expect(n).toBeGreaterThan(100);
  }, 30000);
  it('quand on tape l\'épaisseur d\'une façade, même tracée par son milieu ou sa face extérieure, ou de toutes les façades d\'une pièce', () => {
    let n = 0;
    for (let i = 0; i < 100; i++) {
      plan(i); const avant = cotes(), base = { ...c }, remettre = () => { for (const k of K) c[k] = base[k]; };
      for (const s of (wallModel('l1') as any).all.filter((x: any) => x.out).slice(0, 8)) {
        const v = { k: 'side', lvl: 'l1', a: s.w ? s.w.a : s.a, b: s.w ? s.w.b : s.b, out: 1, rids: [s.rid], ...(s.w ? { wid: s.w.id } : {}) }, x = P.epaissirFacade(v, un([.2, .5, .9])); if (!x) continue;
        ecrire(x); n++; expect(ecartCotes(avant, cotes()), `plan ${i}, façade de ${s.rid}, côté ${s.w?.cal}`).toBeLessThan(.003); remettre();
      }
      for (const r of Object.values(base.rooms) as any[]) { const L = mursDe(r).filter((q: any) => q.out); if (!L.length) continue; ecrire(P.epaissirMurs('l1', L, .5)); expect(ecartCotes(avant, cotes()), `plan ${i}, tous les murs de ${r.id}`).toBeLessThan(.003); remettre(); }
    }
    expect(n).toBeGreaterThan(300);
  }, 30000);
  it('quand on épaissit plusieurs façades choisies ensemble, sans choisir de sens', async () => {
    const { epaissirVers } = await import('../src/app/sens-mur'); let n = 0, ko = 0;
    for (let i = 0; i < 60; i++) {
      plan(i); const avant = cotes(), L = (wallModel('l1') as any).all.filter((s: any) => s.out).filter(() => hasard() < .4).slice(0, 4).map((s: any) => s.w ? { w: s.w } : { side: { k: 'side', lvl: 'l1', a: s.a, b: s.b, out: 1, t: s.o1 - s.o0, rids: [s.rid] } }); if (!L.length) continue;
      const { P: p, ids } = epaissirVers('l1', L, un([.2, .5, .9])); expect(ids).toHaveLength(L.length); ecrire(p); n++; if (ecartCotes(avant, cotes()) > .003) ko++;
    }
    expect(n).toBeGreaterThan(40); expect(ko).toBe(0);
  }, 30000);
  it('façade tracée par son milieu, 30 puis 50 puis 20 cm : la face intérieure reste en place, le mur a la bonne épaisseur', () => {
    for (const cal of [0, 1, -1]) {
      for (const k of K) c[k] = {}; S.lvl = 'l1'; c.levels.l1 = { id: 'l1', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1 }; piece('a', 0, 0, 4, 3, false); mur([0, 0], [4, 0], .3, cal);
      const n = JSON.stringify(netPts(c.rooms.a));
      for (const t of [.5, .2, .3]) { ecrire(P.epaissirFacade({ k: 'side', lvl: 'l1', a: [0, 0], b: [4, 0], out: 1, rids: ['a'], wid: 'w0' }, t)); expect(JSON.stringify(netPts(c.rooms.a)), `${cal} ${t}`).toBe(n); const f: any = (wallModel('l1') as any).fac.find((s: any) => s.w); expect(f.o1 - f.o0).toBeCloseTo(t, 3); }
      expect(c.walls.w0.cal).toBeCloseTo(cal, 5);
    }
  });
});
