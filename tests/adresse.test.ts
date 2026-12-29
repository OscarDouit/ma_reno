import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { adresse, lire, morceaux, poser } from '../src/app/adresse';

// Une adresse par écran (audit passe 5, NO4 et NT7)
const App = S as any, Data = C as any;
beforeEach(() => {
  Object.assign(Data, {
    levels: { l1: { id: 'l1', n: 'Rez-de-chaussée', z: 0, ground: true }, l2: { id: 'l2', n: 'Étage', z: 1 } },
    rooms: { r1: { id: 'r1', lvl: 'l1', n: 'Cuisine' }, r2: { id: 'r2', lvl: 'l2', n: 'Chambre' } },
    openings: { o1: { id: 'o1', lvl: 'l2' } }, walls: {}, items: {}, elec: {}, plomb: {}, circuits: {},
    tasks: { t1: { id: 't1', t: 'Peinture de la chambre', b: 1200, pay: [{ id: 'p1', n: 'Acompte', m: 300 }] } },
  });
  Object.assign(App, { phone: false, mode: 'plan', sec: 'plan', v: { k: 'home' }, lvl: 'l1', layer: 'archi', view3: 'all', walk: null, roofEd: false });
});
const segs = (h: string) => morceaux(h)!;

describe('adresses des écrans', () => {
  it('laisse passer les liens d\'e-mail et ce qui n\'est pas un écran', () => {
    for (const h of ['', '#', '#access_token=abc&type=recovery', '#error=access_denied&error_code=403', '#sheet', '#%E0%A4%A']) expect(morceaux(h)).toBeNull();
  });
  it('lit encore les adresses d\'avant', () => {
    for (const o of ['chantier', 'plan', 'maison', 'planning', 'budget', 'dossier']) { const p = lire(segs('#' + o)); expect(p.sec).toBe(o); expect(p.manque).toBeUndefined(); }
  });
  it('écrit la même adresse que celle qu\'il lit, sur ordinateur', () => {
    for (const h of ['#plan', '#plan/l2', '#plan/l1/r1', '#plan/l2/r2', '#plan/l2/o1', '#plan/l1/electricite', '#plan/l2/plomberie', '#plan/pdf', '#plan/situation', '#plan/fiche', '#plan/l1/fond',
      '#chantier', '#maison', '#maison/l2', '#maison/r1', '#planning', '#planning/tache/t1', '#planning/poses', '#planning/poses/etapes', '#budget', '#budget/quantites', '#lexique']) {
      Object.assign(App, { view3: 'all', layer: 'archi', lvl: 'l1' }); poser(lire(segs(h))); expect(adresse()).toBe(h);
    }
  });
  it('et au téléphone', () => {
    App.phone = true;
    for (const h of ['#chantier', '#chantier/reprise', '#plan', '#plan/l2', '#plan/l1/r1', '#plan/l1/electricite/r1', '#planning', '#planning/tache/t1', '#budget', '#artisans', '#depenses/nouvelle/t1', '#depenses/t1/p1', '#lexique']) {
      Object.assign(App, { layer: 'archi', lvl: 'l1' }); poser(lire(segs(h))); expect(adresse()).toBe(h);
    }
  });
  it('une même adresse ouvre l\'écran équivalent sur chaque appareil', () => {
    expect(lire(segs('#planning/tache/t1'), false).v).toMatchObject({ k: 'task', id: 't1' });
    expect(lire(segs('#planning/tache/t1'), true).v).toMatchObject({ k: 'ptask', id: 't1' });
    expect(lire(segs('#depenses'), false).v.k).toBe('budget');
    expect(lire(segs('#depenses/t1/p1'), false).v).toMatchObject({ k: 'task', id: 't1' });
    expect(lire(segs('#plan/l1/electricite/r1'), false)).toMatchObject({ layer: 'elec', v: { k: 'home' } });
    expect(lire(segs('#planning/toutes'), false).v).toEqual({ k: 'planning' });
    expect(lire(segs('#planning/toutes'), true).v).toEqual({ k: 'chantier', m: 'toutes' });
    // anciens liens du téléphone : l'écran qui a repris leur contenu
    expect(lire(segs('#taches'), true).v.k).toBe('chantier'); expect(lire(segs('#plus'), true).v.k).toBe('chantier'); expect(lire(segs('#depenses'), true).v.k).toBe('budget');
  });
  it('dit ce qui manque et ouvre l\'onglet', () => {
    expect(lire(segs('#planning/tache/parti'))).toMatchObject({ manque: 'tache', v: { k: 'planning' } });
    expect(lire(segs('#depenses/t1/p9'), true)).toMatchObject({ manque: 'depense', v: { k: 'budget' } });
    expect(lire(segs('#plan/l1/r9'))).toMatchObject({ manque: 'piece', lvl: 'l1', v: { k: 'home' } });
  });
  it('ne contient ni nom ni montant', () => {
    poser(lire(segs('#planning/tache/t1'))); expect(adresse()).not.toMatch(/peinture|1200/i);
  });
});
