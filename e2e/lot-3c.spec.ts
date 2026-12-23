import { gzipSync } from 'node:zlib';
import { test, expect, type Page } from '@playwright/test';
import { erreurs } from './outils';

// Lot 3C (audit passe 4) : démarrage léger (Q48), vue 3D nommée et utilisable au clavier (Q68).

/** Fichiers du dossier assets demandés par la page (le service worker, lui, remplit son cache à part). */
const demandes = (page: Page) => { const L: string[] = []; page.on('request', (r) => { if (r.url().includes('/assets/')) L.push(r.url()); }); return L; };
const DOCS: [string, Record<string, unknown>][] = [
  ['levels/n0', { id: 'n0', n: 'RDC', h: 2.5, o: 0, ground: true }],
  ['rooms/a', { id: 'a', lvl: 'n0', n: 'Séjour', type: 'sejour', x: 0, y: 0, w: 6, d: 4, cond: 'renover', notes: '', floor: '' }],
  ['rooms/b', { id: 'b', lvl: 'n0', n: 'Cuisine', type: 'cuisine', x: 6, y: 0, w: 3, d: 4, cond: 'renover', notes: '', floor: '' }],
  ['tasks/t', { id: 't', t: 'Peinture', lot: 'peint', rooms: ['a'], d: '2026-12-01', w: 2, b: 500, s: 0, st: 'doing', a: '' }],
  ['meta/house', { id: 'house', name: 'Maison exemple' }],
];
/** Maison enregistrée sur l'appareil : contrairement à l'exemple, elle s'ouvre sur le plan, sans 3D. */
const preparer = async (page: Page) => {
  await page.goto('/icon.svg');
  await page.evaluate((D) => new Promise<void>((ok, ko) => {
    const q = indexedDB.open('ma-reno', 1);
    q.onupgradeneeded = () => { q.result.createObjectStore('docs'); q.result.createObjectStore('blobs'); };
    q.onsuccess = () => { const t = q.result.transaction('docs', 'readwrite'); for (const [k, v] of D) t.objectStore('docs').put(v, 'house/local/' + k); t.oncomplete = () => { q.result.close(); ok(); }; t.onerror = ko; };
  }), DOCS);
};
const ouvrir = async (page: Page) => {
  await page.goto('/?m=local&debug#plan');
  await page.waitForFunction(() => { const a = (window as any).__app; return a?.state.S.ready && a.state.S.mode === 'plan' && a.state.C.rooms.a; });
};
const surPlan = async (page: Page) => { await preparer(page); await ouvrir(page); };
/** Dossier de l'exemple, qui a des planches à télécharger. */
const dossierExemple = async (page: Page) => {
  await page.goto('/?m=exemple&debug');
  await page.waitForFunction(() => (window as any).__app?.state.S.ready);
  await page.click('nav [data-go=dossier]');
  await page.locator('[data-dpdf]').waitFor({ timeout: 15_000 });
};
const prete3d = (page: Page) => page.waitForFunction(() => (window as any).__app.scene3d.G3.fitted && document.getElementById('busy')?.hidden, null, { timeout: 30_000 });
const horsLignePret = async (page: Page) => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(async () => { for (const k of await caches.keys()) if (k.includes('precache')) return (await (await caches.open(k)).keys()).some((r) => r.url.includes('trois-lib')); return false; }), { timeout: 30_000 }).toBe(true);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 30_000 }).toBe(true);
};
const outilsGardes = (page: Page) => page.evaluate(async () => { const L: string[] = []; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) if (r.url.includes('/assets/pdf/')) L.push(k + ' ' + r.url); return L; });

test.describe.configure({ timeout: 60_000 });

test('Q48 : l’accueil ne télécharge ni la 3D ni les outils PDF', async ({ page }) => {
  const L = demandes(page);
  const html = await (await page.goto('/'))!.text();
  await page.locator('.gate').first().waitFor();
  await page.waitForTimeout(3000);
  expect(L.filter((u) => /trois-lib|dossier-lib|\/pdf\//.test(u))).toEqual([]);
  // tout ce que la page demande avant de pouvoir démarrer
  const js = [...html.matchAll(/(?:src|href)="([^"]+\.js)"/g)].map((m) => m[1]);
  const ko = (await Promise.all(js.map(async (u) => gzipSync(await (await page.request.get(u)).body()).length))).reduce((a, b) => a + b, 0) / 1000;
  expect(ko).toBeGreaterThan(200);
  expect(ko, 'JavaScript de démarrage, en Ko compressés').toBeLessThan(360);
});

test('Q48 : la 3D se charge au premier clic, l’attente est dite', async ({ page }) => {
  const errs = erreurs(page);
  await page.route('**/assets/trois-lib-*.js', async (r) => { await new Promise((ok) => setTimeout(ok, 2500)); await r.continue(); });
  await surPlan(page);
  await page.click('nav [data-go=maison]');
  await expect(page.locator('#busy')).toContainText('Chargement de la 3D…');
  await prete3d(page);
  await expect(page.locator('#three canvas')).toBeVisible();
  expect(errs).toEqual([]);
});

test('Q48 : la visite demandée depuis le plan attend la 3D', async ({ page }) => {
  const errs = erreurs(page);
  await page.route('**/assets/trois-lib-*.js', async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue(); });
  await surPlan(page);
  await page.evaluate(() => { const b = document.createElement('button'); b.dataset.walk = ''; document.body.append(b); b.click(); });
  await page.waitForFunction(() => (window as any).__app.state.S.walk && document.getElementById('busy')?.hidden, null, { timeout: 30_000 });
  await expect(page.locator('#three canvas')).toHaveAttribute('aria-label', /^Visite de la maison en 3D\u00a0: /);
  expect(errs).toEqual([]);
});

test('Q48 : après une première visite, la 3D s’ouvre hors ligne ; les outils PDF ne sont pas gardés d’avance', async ({ page, context }) => {
  await surPlan(page);
  await horsLignePret(page);
  expect(await outilsGardes(page)).toEqual([]);
  await context.setOffline(true);
  await ouvrir(page);
  await page.click('nav [data-go=maison]');
  await prete3d(page);
  // un PDF jamais créé sur cet appareil : le message dit quoi faire
  await dossierExemple(page);
  await page.locator('[data-dpdf]').click();
  await expect(page.locator('#toast')).toContainText('demande une connexion la première fois');
});

test('Q48 : un PDF créé une fois se crée ensuite hors ligne', async ({ page, context }) => {
  test.setTimeout(90_000);
  await dossierExemple(page);
  await horsLignePret(page);
  await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), page.locator('[data-dpdf]').click()]);
  await expect.poll(async () => (await outilsGardes(page)).filter((u) => /jspdf|svg2pdf/.test(u)).length).toBe(2);
  await context.setOffline(true);
  await dossierExemple(page);
  await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), page.locator('[data-dpdf]').click()]);
});

test('Q48 : le code QR se dessine quand on l’ouvre', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?m=exemple&debug&appareil=telephone');
  await page.waitForFunction(() => (window as any).__app?.state.S.ready);
  // la fin de l'ouverture peut encore choisir la première vue : on redemande la nôtre jusqu'à ce qu'elle tienne
  await expect(async () => {
    await page.evaluate(() => { const a = (window as any).__app; a.state.S.v = { k: 'pbig' }; a.panels.sheet(); });
    await page.waitForTimeout(300);
    await expect(page.locator('.pqr summary')).toBeVisible({ timeout: 200 });
  }).toPass({ timeout: 20_000 });
  await page.locator('.pqr summary').click();
  await expect(page.locator('.pqrc svg')).toBeVisible();
});

// sans service worker : il servirait le fichier depuis son cache, et la coupure simulée n'aurait pas lieu
test.describe('coupure pendant un chargement', () => {
  test.use({ serviceWorkers: 'block' });
  test('Q48 : 3D impossible à charger, on réessaie sans perdre la page', async ({ page }) => {
    await page.route('**/assets/trois-lib-*.js*', (r) => r.abort());
    await surPlan(page);
    await page.click('nav [data-go=maison]');
    await expect(page.locator('#empty')).toContainText('La 3D n\'a pas pu se charger');
    await page.unroute('**/assets/trois-lib-*.js*');
    await page.click('[data-re3]');
    await prete3d(page);
    await expect(page.locator('#empty')).toBeHidden();
  });

  test('Q48 : le Dossier et les plans en PDF se chargent à l’ouverture ; un échec se réessaie', async ({ page }) => {
    const L = demandes(page);
    await page.route('**/dossier-lib-*.js*', (r) => r.abort());
    await surPlan(page);
    await page.evaluate(() => { const a = (window as any).__app; a.state.S.v = { k: 'print' }; a.panels.sheet(); });
    const re = page.locator('#sheet').getByRole('button', { name: 'Réessayer' });
    await expect(re).toBeVisible();
    await page.unroute('**/dossier-lib-*.js*');
    await re.click();
    await expect(page.locator('#sheet [data-pdf]')).toBeVisible();
    await page.click('nav [data-go=dossier]');
    await expect(page.locator('.dosc').first()).toBeVisible();
    expect(L.filter((u) => /dossier-lib/.test(u)).length).toBeGreaterThan(1);
  });
});

test('Q68 : la vue 3D a un nom, se tourne et se zoome aux boutons et au clavier', async ({ page }) => {
  const errs = erreurs(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await surPlan(page);
  await page.click('nav [data-go=maison]');
  await prete3d(page);
  const vue = page.getByRole('img', { name: 'Maison en 3D : 1 niveau, 2 pièces, 1 en travaux' });
  await expect(vue).toBeVisible();
  const cam = () => page.evaluate(() => { const { cam, ctl } = (window as any).__app.scene3d.G3, p = cam.position, t = ctl.target; return { a: Math.atan2(p.x - t.x, p.z - t.z), h: p.y - t.y, d: p.distanceTo(t) }; });
  const c0 = await cam();
  await page.getByRole('button', { name: 'Tourner la vue vers la droite' }).click();
  const c1 = await cam();
  expect(c1.a - c0.a).toBeCloseTo(Math.PI / 6, 2);
  expect(c1.d).toBeCloseTo(c0.d, 2);
  await page.getByRole('button', { name: 'Zoomer', exact: true }).click();
  expect((await cam()).d).toBeLessThan(c0.d * 0.8);
  await page.getByRole('button', { name: 'Voir toute la maison' }).click();
  const c2 = await cam();
  expect(c2.a).toBeCloseTo(c0.a, 2);
  expect(c2.d).toBeCloseTo(c0.d, 2);
  // au clavier, la vue ayant le focus
  await vue.focus();
  await page.keyboard.press('ArrowLeft');
  expect((await cam()).a - c0.a).toBeCloseTo(-Math.PI / 6, 2);
  await page.keyboard.press('ArrowUp');
  expect((await cam()).h).toBeGreaterThan(c0.h + 0.5);
  await page.keyboard.press('-');
  expect((await cam()).d).toBeGreaterThan(c0.d * 1.2);
  for (let i = 0; i < 40; i++) await page.keyboard.press('+');
  const pres = await cam();
  expect(pres.d).toBeGreaterThan(1.9);
  await page.keyboard.press('Home');
  expect((await cam()).d).toBeCloseTo(c0.d, 2);
  expect(errs).toEqual([]);
});
