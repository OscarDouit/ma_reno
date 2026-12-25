// Q33 (audit passe 4) : menuiseries changées, repérées sur les façades, avec matériau et couleur avant et après.
import { beforeEach, describe, expect, it } from 'vitest';
import { C } from '../src/app/state';
import { dossierPages, popt } from '../src/app/print';
import { dpFacts, dpPieces, dpVerdict } from '../src/app/dossier';
import { menuiseries, manque } from '../src/app/menuis';

const op = (id: string, more: object) => ((C.openings as any)[id] = { id, lvl: 'l1', kind: 'fenetre', dir: 'h', x: 1.5, y: 4, w: 1, h: 1.15, sill: .95, ph: 'garde', ...more });
const A = { zoneU: 'oui', prot: 'non', vue: 'oui', aspect: 'oui', toit: 'non', terrain: 'non' };
const dpc4 = () => { const F = dpFacts(); return dpPieces(F, A, dpVerdict(F, A)).find((p) => p.c === 'DPC4')!; };
const reperes = (svg: string) => [...svg.matchAll(/data-rep="(\d+)"/g)].map((m) => +m[1]).sort((a, b) => a - b);
const COMPLET = { mat0: 'bois', col0: '9010', mat: 'alu', col: '7016' };

beforeEach(() => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C as any).meta = { id: 'house' };
  (C.levels as any).l1 = { id: 'l1', n: 'RDC', o: 0, h: 2.5, ground: true };
  (C.rooms as any).a = { id: 'a', lvl: 'l1', n: 'Séjour', type: 'sejour', x: 0, y: 0, w: 8, d: 4 };
});

describe('menuiseries changées', () => {
  it('numérotées par façade puis de gauche à droite, sans celles qu\'on garde', () => {
    op('nord', { y: 0, x: 2, ph: 'remplace' }); op('droite', { x: 6, ph: 'neuf' }); op('gauche', { x: 1.5, ph: 'remplace' }); op('garde', { x: 4 });
    expect(menuiseries().map((m) => [m.n, m.o.id])).toEqual([[1, 'gauche'], [2, 'droite'], [3, 'nord']]);
  });
  it('à remplacer : quatre données ; à créer : deux ; à supprimer : aucune', () => {
    op('r', { ph: 'remplace' }); op('n', { x: 4, ph: 'neuf' }); op('d', { x: 6.5, ph: 'demol' });
    const [r, n, d] = menuiseries();
    expect(manque(r)).toEqual(['mat0', 'col0', 'mat', 'col']); expect(manque(n)).toEqual(['mat', 'col']); expect(manque(d)).toEqual([]);
  });
  it('remplacées à l\'identique : rien à préciser', () => {
    (C as any).meta.dp = { aspect: 'non' }; op('r', { ph: 'remplace' });
    expect(manque(menuiseries()[0])).toEqual([]);
  });
});

describe('pièce DPC4', () => {
  it('« À compléter » tant qu\'il manque un matériau ou une couleur, puis « Prête »', () => {
    op('r', { ph: 'remplace', ...COMPLET, col: '' });
    expect(dpc4().st).toBe('part'); expect(dpc4().todo).toMatch(/1 menuiserie/);
    op('r', { ph: 'remplace', ...COMPLET }); expect(dpc4().st).toBe('ok');
  });
  it('les planches avant et après portent les mêmes repères et diffèrent', () => {
    op('a1', { ph: 'remplace', ...COMPLET }); op('a2', { x: 5, ph: 'remplace', ...COMPLET });
    const [av, ap] = dossierPages(popt(), { dpc4: true });
    expect(reperes(av)).toEqual([1, 2]); expect(reperes(ap)).toEqual([1, 2]);
    const dessin = (s: string) => s.slice(0, s.indexOf('ORIENTATION'));
    expect(dessin(av)).not.toBe(dessin(ap));
    for (const s of [av, ap]) { expect(s).toContain('Gris anthracite (RAL 7016)'); expect(s).toContain('Blanc cassé (RAL 9010)'); expect(s).toContain('Aluminium'); }
  });
  it('donnée absente : « À préciser » dans le tableau, jamais une valeur supposée', () => {
    op('r', { ph: 'remplace' });
    expect(dossierPages(popt(), { dpc4: true })[0].match(/À préciser/g)!.length).toBe(4);
  });
  it('trop de menuiseries pour la planche (A4) : une planche de tableau en plus', () => {
    for (let i = 0; i < 6; i++) op('r' + i, { x: .8 + i * 1.2, w: .8, ph: 'remplace', ...COMPLET });
    const P = dossierPages({ ...popt(), fmt: 'A4' }, { dpc4: true });
    const T = P.filter((x) => x.includes('TABLEAU DES MENUISERIES')); expect(T).toEqual([P.at(-1)]); expect(T[0].match(/data-lig/g)!.length).toBe(6);
  });
});
