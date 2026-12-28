// Suivi d'avancement : éléments suivis, étapes par défaut ou réglées par type.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { C } from '../src/app/state';
import { isDone, isTicket, setBlocked, setStep, stepOf, steps, tickets, typeOf } from '../src/app/wf';
import { checkAll, issueBox } from '../src/app/rules';

vi.mock('../src/app/panels', async (o) => ({ ...(await o() as any), renderAll: () => {} })); // rien à redessiner ici
vi.mock('../src/app/save', async (o) => { const m: any = await o(); return { ...m, commit: (_: string, fn: () => void) => fn() }; }); // sans message à l'écran

beforeEach(() => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C.levels as any).l1 = { id: 'l1', n: 'RDC', o: 0 };
  (C as any).meta = null;
});

describe('suivi', () => {
  it('seuls les éléments avec des travaux sont suivis', () => {
    (C.openings as any).a = { id: 'a', lvl: 'l1', dir: 'h', x: 1, y: 0, kind: 'porte', ph: 'garde' };
    (C.openings as any).b = { id: 'b', lvl: 'l1', dir: 'h', x: 2, y: 0, kind: 'porte', ph: 'remplace' };
    (C.walls as any).w = { id: 'w', lvl: 'l1', a: [0, 0], b: [1, 0], ph: 'demol' };
    (C.items as any).p = { id: 'p', kind: 'poutre', lvl: 'l1', a: [0, 0], b: [2, 0], ph: 'neuf' };
    expect(isTicket(C.openings.a)).toBe(false);
    expect(tickets().map((x: any) => x.id).sort()).toEqual(['b', 'p', 'w']);
    expect([typeOf(C.openings.b), typeOf(C.walls.w), typeOf(C.items.p)]).toEqual(['open', 'wall', 'struct']);
  });
  it('étape par défaut, dernière étape = terminé, workflow réglé par type', () => {
    const o = { id: 'b', lvl: 'l1', dir: 'h', kind: 'porte', ph: 'remplace' };
    expect(stepOf(o).id).toBe('todo');
    expect(isDone({ ...o, wf: 'done' })).toBe(true);
    (C as any).meta = { id: 'house', wf: { open: [{ id: 'cmd', n: 'Commandée', c: '#000' }, { id: 'pose', n: 'Posée', c: '#0a0' }] } };
    expect(steps('open').map((s: any) => s.n)).toEqual(['Commandée', 'Posée']);
    expect(steps('wall').length).toBe(4);
    expect(stepOf({ ...o, wf: 'todo' }).id).toBe('cmd'); // étape inconnue : première étape
  });
  it('changer l\'étape ou le drapeau ne touche à aucune mesure : porte, mur, poutre', () => {
    const X: any = {
      openings: { id: 'b', lvl: 'l1', dir: 'h', x: 2, y: 0, w: 1.4, h: 2.15, sill: 0, kind: 'pf', ph: 'remplace' },
      walls: { id: 'w', lvl: 'l1', a: [0, 0], b: [1, 0], t: .2, ph: 'demol' },
      items: { id: 'p', kind: 'poutre', lvl: 'l1', a: [0, 0], b: [2, 0], sz: 200, ph: 'neuf' },
    };
    for (const [k, x] of Object.entries(X) as any) {
      const D = (C as any)[k]; D[x.id] = { ...x };
      setStep(D[x.id], 'doing'); setBlocked(D[x.id], true); setBlocked(D[x.id], false);
      const { wf, blk, wfh, ...reste } = D[x.id];
      expect(reste).toEqual(x);
      expect([wf, blk]).toEqual(['doing', false]);
      expect(wfh.map(({ s, b }: any) => s ?? b)).toEqual(['doing', true, false]);
    }
  });
  it('hauteur déjà effacée : signalée, jamais remplacée, et sans proposer de linteau', () => {
    const o = { id: 'b', lvl: 'l1', dir: 'h', x: 2, y: 0, w: 1.4, h: { s: 'doing' }, sill: 0, kind: 'pf', ph: 'remplace' };
    (C.walls as any).w = { id: 'w', lvl: 'l1', a: [0, 0], b: [4, 0], t: .2, k: 'porteur' };
    (C.openings as any).b = o;
    expect(checkAll().filter((c: any) => c.haut)).toHaveLength(1);
    expect(issueBox('open', 'b')).toContain('Hauteur effacée'); expect(issueBox('open', 'b')).not.toContain('data-ipnover');
    expect(C.openings.b.h).toEqual({ s: 'doing' });
    (C.openings as any).b = { ...o, h: 2.15 };
    expect(checkAll().filter((c: any) => c.haut)).toHaveLength(0);
  });
});
