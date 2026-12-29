import { test, expect, type Page } from '@playwright/test';
import { erreurs } from './outils';

// Lot 1D (audit passe 4) : ombres figées (Q22), visite face à la fenêtre (Q53), entrée en visite préparée (Q76).

type Doc = [string, Record<string, unknown>];
/** Ouvre une maison enregistrée sur l'appareil, avec les outils de diagnostic (window.__app). */
async function ouvrir(page: Page, docs: Doc[]) {
  await page.goto('/icon.svg');
  await page.evaluate((D) => new Promise<void>((ok, ko) => {
    const q = indexedDB.open('ma-reno', 1);
    q.onupgradeneeded = () => { q.result.createObjectStore('docs'); q.result.createObjectStore('blobs'); };
    q.onsuccess = () => { const t = q.result.transaction('docs', 'readwrite'); for (const [k, v] of D) t.objectStore('docs').put(v, 'house/local/' + k); t.oncomplete = () => { q.result.close(); ok(); }; t.onerror = ko; };
  }), docs);
  await prete(page, '/?m=local&debug');
}
async function prete(page: Page, url: string) {
  await page.goto(url);
  await page.waitForFunction(() => { const a = (window as any).__app; return a?.state.S.ready && Object.keys(a.state.C.rooms).length > 0; });
  await page.waitForTimeout(1500);
}
async function en3d(page: Page) {
  await page.click('nav [data-go=maison]');
  await page.waitForFunction(() => (window as any).__app.scene3d.G3.fitted && document.getElementById('busy')?.hidden);
  await page.waitForTimeout(1500);
}
/** Compte les images dessinées, les arrêts de la vue et les recalculs d'ombres à partir de maintenant. pause : le plus court arrêt de la vue (ms) avant un recalcul. */
const compter = (page: Page) => page.evaluate(() => {
  const w = window as any, G = w.__app.scene3d.G3, sh = G.dl.shadow; w.__n = { images: 0, arrets: 0, ombres: 0, pause: Infinity };
  if (w.__compte) return; w.__compte = 1;
  const um = sh.updateMatrices.bind(sh), rd = G.r.render.bind(G.r); let t0 = 0, t1 = performance.now(); // début de l'image d'avant, de celle en cours
  sh.updateMatrices = (...a: unknown[]) => { w.__n.ombres++; w.__n.pause = Math.min(w.__n.pause, t1 - t0); um(...a); };
  G.r.render = (s: unknown, c: unknown) => { w.__n.images++; t0 = t1; t1 = performance.now(); if (t1 - t0 > 150) w.__n.arrets++; rd(s, c); };
});
const compte = (page: Page) => page.evaluate(() => (window as any).__n as { images: number; arrets: number; ombres: number; pause: number });
/** L'image affichée est-elle la même qu'avec des ombres recalculées à l'instant ? */
const memesOmbres = (page: Page) => page.evaluate(() => {
  const { G3, render3 } = (window as any).__app.scene3d, vue = () => { render3(); return G3.r.domElement.toDataURL(); };
  const figees = vue(); G3.r.shadowMap.needsUpdate = true; return figees === vue();
});

test('Q22 : tourner la vue ne recalcule pas les ombres, une modification si', async ({ page }) => {
  const errs = erreurs(page);
  await prete(page, '/?m=exemple&debug');
  await en3d(page);
  await compter(page);
  const b = (await page.locator('#three canvas').boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(x + i * 12, y + i * 3);
  await page.mouse.up();
  await page.waitForTimeout(1500);
  const tour = await compte(page);
  expect(tour.images).toBeGreaterThan(3);
  // jamais d'ombres recalculées pendant que la vue tourne : seulement après un arrêt (180 ms sans image), car les panneaux
  // de chantier ont tourné vers la caméra. Une seule fois par arrêt ; leur nombre dépend de la machine, une image lente en est un.
  expect(tour.pause).toBeGreaterThan(150);
  expect(tour.ombres).toBeLessThanOrEqual(tour.arrets);
  expect(await memesOmbres(page)).toBe(true);
  // au repos, rien n'est dessiné
  await compter(page);
  await page.waitForTimeout(1500);
  expect((await compte(page)).images).toBe(0);
  // modification : toit affiché, donc nouvelles ombres
  await page.evaluate(() => { const a = (window as any).__app; a.state.S.roof = !a.state.S.roof; a.scene3d.build3(); });
  expect((await compte(page)).ombres).toBe(1);
  expect(await memesOmbres(page)).toBe(true);
  expect(errs).toEqual([]);
});

test('Q22 : les ombres suivent la lumière à l’entrée et à la sortie de la visite', async ({ page }) => {
  await prete(page, '/?m=exemple&debug');
  await en3d(page);
  await page.evaluate(() => { const b = document.createElement('button'); b.dataset.walk = ''; b.id = 'essai'; document.body.append(b); b.click(); });
  await page.waitForFunction(() => (window as any).__app.state.S.walk && document.getElementById('busy')?.hidden);
  await page.waitForTimeout(500);
  expect(await memesOmbres(page)).toBe(true);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !(window as any).__app.state.S.walk);
  await page.waitForTimeout(1500);
  expect(await memesOmbres(page)).toBe(true);
});

const maison = (o: Record<string, unknown>[], piece = {}): Doc[] => [
  ['levels/n0', { id: 'n0', n: 'RDC', h: 2.5, o: 0, ground: true }],
  ['rooms/a', { id: 'a', lvl: 'n0', n: 'Séjour', type: 'sejour', x: 0, y: 0, w: 6, d: 4, cond: 'renover', notes: '', floor: '', ...piece }],
  ...o.map((f, i): Doc => ['openings/f' + i, { id: 'f' + i, lvl: 'n0', kind: 'fenetre', w: 1.2, h: 1.15, sill: .95, hinge: 0, side: 1, cond: 'renover', notes: '', ...f }]),
  ['meta/house', { id: 'house', name: 'Maison exemple' }],
];
/** Entre en visite et renvoie l'écart (degrés) entre le regard et l'ouverture, et sa distance. */
async function regard(page: Page, id: string) {
  await en3d(page);
  await page.evaluate(() => { const b = document.createElement('button'); b.dataset.walk = 'a'; document.body.append(b); b.click(); });
  await page.waitForFunction(() => (window as any).__app.state.S.walk && document.getElementById('busy')?.hidden);
  return page.evaluate((id) => {
    const { G3 } = (window as any).__app.scene3d, o = (window as any).__app.state.C.openings[id], c = G3.cam, e = c.matrixWorld.elements, dx = o.x - c.position.x, dz = o.y - c.position.z;
    const a = Math.atan2(dx, -dz) - Math.atan2(-e[8], e[10]);
    return { ecart: Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 180 / Math.PI, distance: Math.hypot(dx, dz), x: c.position.x, z: c.position.z };
  }, id);
}

for (const [cote, f] of Object.entries({ haut: { dir: 'h', x: 4.5, y: 0 }, bas: { dir: 'h', x: 1.5, y: 4, side: -1 }, gauche: { dir: 'v', x: 0, y: 1.2 } }))
  test(`Q53 : pièce sans porte, la visite commence face à la fenêtre (côté ${cote})`, async ({ page }) => {
    const errs = erreurs(page);
    await ouvrir(page, maison([f]));
    const r = await regard(page, 'f0');
    expect(r.ecart).toBeLessThan(15);
    expect(r.distance).toBeGreaterThan(2);
    // on reste dans la pièce, pas le nez au mur
    expect(r.x).toBeGreaterThan(.4); expect(r.x).toBeLessThan(5.6); expect(r.z).toBeGreaterThan(.4); expect(r.z).toBeLessThan(3.6);
    expect(errs).toEqual([]);
  });

test('Q76 : la visite est préparée pendant que la 3D est au repos', async ({ page }) => {
  const errs = erreurs(page);
  await prete(page, '/?m=exemple&debug');
  await en3d(page);
  await compter(page);
  await page.waitForFunction(() => (window as any).__app.scene3d.G3.prep, null, { timeout: 20_000 });
  // la préparation ne dessine rien et ne change pas la vue
  expect((await compte(page)).images).toBe(0);
  expect(await memesOmbres(page)).toBe(true);
  await compter(page);
  // les programmes d'ombre, minuscules, ne se préparent pas : ils ne servent qu'au moment où l'ombre est dessinée
  const programmes = () => page.evaluate(() => (window as any).__app.scene3d.G3.r.info.programs.filter((p: any) => p.type !== 'MeshDepthMaterial').length);
  const avant = await programmes();
  await page.evaluate(() => { const b = document.createElement('button'); b.dataset.walk = ''; document.body.append(b); b.click(); });
  await page.waitForFunction(() => (window as any).__app.state.S.walk && document.getElementById('busy')?.hidden);
  const apres = await programmes();
  expect(apres - avant).toBeLessThanOrEqual(1);
  // une seule image dessinée à l'entrée, déjà au bon endroit
  expect((await compte(page)).images).toBe(1);
  expect(errs).toEqual([]);
});

test('murs de la 3D : l\'épaisseur du plan, et un appui sur un mur choisit la pièce qu\'il borde', async ({ page }) => {
  const errs = erreurs(page);
  const mur = (id: string, a: number[], b: number[], t: number, cal: number): Doc => [`walls/${id}`, { id, lvl: 'l1', a, b, t, cal, k: 'porteur', ph: 'garde' }];
  const piece = (id: string, n: string, x: number, w: number, rk: number): Doc => [`rooms/${id}`, { id, lvl: 'l1', n, type: 'chambre', cond: 'renover', x, y: 0, w, d: 5, rk, dr: 1 }];
  await ouvrir(page, [['levels/l1', { id: 'l1', n: 'Rez-de-chaussée', h: 2.5, o: 0, ground: true, ext: .5, int: .1 }],
    piece('a', 'Séjour', 0, 5, 1), piece('b', 'Bureau', 5, 4, 2), mur('m', [5, -.5], [5, 5.5], .6, -1)]);
  await en3d(page);
  const r = await page.evaluate(() => {
    const { G3, roomOf } = (window as any).__app.scene3d, V = G3.cam.position.constructor;
    const murs = G3.grp.children.filter((o: any) => o.userData.murs);
    // rayon tiré du milieu de chaque pièce vers le mur commun, à 1 m du sol
    const vise = (x: number, d: number) => { G3.ray.set(new V(x, 1, 2.5), new V(d, 0, 0)); const h = G3.ray.intersectObjects(murs, true)[0]; return [roomOf(h), Math.round(h.point.x * 100) / 100]; };
    return { a: vise(2, 1), b: vise(8, -1) };
  });
  expect(r.a[0]).toBe('a');
  expect(r.b[0]).toBe('b');
  expect(Math.abs((r.b[1] as number) - (r.a[1] as number))).toBeCloseTo(.6, 2); // l'épaisseur du plan, d'une face à l'autre
  expect(errs).toEqual([]);
});
