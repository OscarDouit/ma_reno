import { test, expect, type Page } from '@playwright/test';
import { cloisonPx, erreurs, exemple } from './outils';

// Q1 (audit passe 4) : une pièce décalée sur sa voisine ne bloque plus la maison.

async function glisser(page: Page, x0: number, y0: number, x1: number, y1: number) {
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move(x1, y1, { steps: 8 });
  await page.mouse.up();
}
const boite = async (page: Page, n: string) => (await page.locator('#plan [data-room]', { hasText: n }).locator('rect,polygon').first().boundingBox())!;
const centre = (b: { x: number; y: number; width: number; height: number }) => [b.x + b.width / 2, b.y + b.height / 2] as const;

/** Séjour, Cuisine à droite, Chambre dessous : trois pièces collées. */
async function troisPieces(page: Page) {
  await page.goto('/');
  await page.click('[data-begin]');
  await page.locator('.how [data-picktool=draw], .how .b.p').first().click();
  const nommer = async (k: string) => { await page.click(`[data-rq=${k}]`); await expect(page.locator('#rqpop')).toHaveCount(0); };
  await glisser(page, 300, 250, 480, 380);
  await nommer('sejour');
  await page.keyboard.press('r');
  const s = await boite(page, 'Séjour');
  await glisser(page, s.x + s.width, s.y, s.x + s.width + 140, s.y + s.height);
  await nommer('cuisine');
  await page.keyboard.press('r');
  const t = await boite(page, 'Séjour');
  await glisser(page, t.x, t.y + t.height, t.x + t.width, t.y + t.height + 120);
  await nommer('chambre');
  await page.keyboard.press('v');
  await expect(page.locator('#plan')).toHaveAttribute('aria-label', /3 pièces/);
}
const choisir = async (page: Page, n: string) => {
  // le menu de la pièce d'avant montre toutes ses rubriques et peut couvrir le nom de celle-ci : on le ferme d'abord
  if (await page.locator('#fmenu').isVisible()) await page.keyboard.press('Escape');
  await page.mouse.click(...centre(await boite(page, n)));
  await expect(page.locator('#r-n')).toHaveValue(n);
};
const enregistre = (page: Page) => expect(page.locator('#svst')).toHaveAttribute('data-st', 'ok');
async function rouvrir(page: Page) {
  await enregistre(page);
  // recharger garde la maison à l'écran (audit passe 5, NO6), puis elle se rouvre aussi depuis « Mes maisons »
  await page.reload();
  await expect(page.locator('#plan')).toHaveAttribute('aria-label', /3 pièces/);
  await page.click('#homeb');
  await page.locator('.hcard').getByText('Continuer').click();
  await expect(page.locator('#plan')).toHaveAttribute('aria-label', /3 pièces/);
  await expect(page.locator('#plan [data-room]')).toHaveCount(3);
  await expect(page.locator('#sc .skel')).toHaveCount(0);
}

test('flèche : pièce décalée de 1 cm, la maison se rouvre', async ({ page }) => {
  const errs = erreurs(page);
  await troisPieces(page);
  await choisir(page, 'Chambre');
  await page.keyboard.press('ArrowUp');
  await rouvrir(page);
  // la 3D s'ouvre aussi
  await page.click('nav [data-go=maison]');
  await page.waitForTimeout(1500);
  expect(errs).toEqual([]);
});

test('souris : « Garder quand même » conserve le chevauchement, et la maison se rouvre', async ({ page }) => {
  const errs = erreurs(page);
  await troisPieces(page);
  await choisir(page, 'Chambre');
  const a = await boite(page, 'Chambre'), [x, y] = centre(a);
  await glisser(page, x, y, x + 37, y - 45);
  await expect(page.locator('#ovpop')).toContainText('chevauche');
  await page.click('#ovpop [data-ov=keep]');
  await expect(page.locator('#ovpop')).toHaveCount(0);
  const b = await boite(page, 'Chambre');
  expect(b.y).toBeLessThan(a.y - 20);
  await rouvrir(page);
  expect(errs).toEqual([]);
});

test('souris : « Coller contre » garde les dimensions, un seul Ctrl+Z remet tout', async ({ page }) => {
  const errs = erreurs(page);
  await troisPieces(page);
  await choisir(page, 'Chambre');
  const dims = () => page.locator('#fmenu [data-rf=w], #fmenu [data-rf=d]').evaluateAll((L) => L.map((i: any) => i.value));
  const avant = await dims(); expect(avant.length).toBe(2);
  const a = await boite(page, 'Chambre'), [x, y] = centre(a);
  await glisser(page, x, y, x, y - 45);
  await page.click('#ovpop [data-ov=fix]');
  expect(await dims()).toEqual(avant);
  const s = await boite(page, 'Séjour'), b = await boite(page, 'Chambre');
  expect(Math.abs(b.y - (s.y + s.height) - await cloisonPx(page))).toBeLessThan(2);
  await page.keyboard.press('Control+z');
  const c = await boite(page, 'Chambre');
  expect(Math.abs(c.x - a.x) + Math.abs(c.y - a.y)).toBeLessThan(2);
  expect(errs).toEqual([]);
});

test('souris : « Annuler » et Échap remettent la pièce à sa place', async ({ page }) => {
  const errs = erreurs(page);
  await troisPieces(page);
  await choisir(page, 'Chambre');
  const a = await boite(page, 'Chambre'), [x, y] = centre(a);
  for (const fin of ['clic', 'echap']) {
    await glisser(page, x, y, x + 37, y - 45);
    await expect(page.locator('#ovpop')).toBeVisible();
    if (fin === 'clic') await page.click('#ovpop [data-ov=no]'); else await page.keyboard.press('Escape');
    await expect(page.locator('#ovpop')).toHaveCount(0);
    const b = await boite(page, 'Chambre');
    expect(Math.abs(b.x - a.x) + Math.abs(b.y - a.y)).toBeLessThan(2);
    await expect(page.locator('#r-n')).toHaveValue('Chambre');
  }
  expect(errs).toEqual([]);
});

test('sans réponse, le déplacement est gardé et la question se ferme', async ({ page }) => {
  const errs = erreurs(page);
  await troisPieces(page);
  await choisir(page, 'Chambre');
  const [x, y] = centre(await boite(page, 'Chambre'));
  await glisser(page, x, y, x + 37, y - 45);
  await expect(page.locator('#ovpop')).toBeVisible();
  await page.click('nav [data-go=budget]');
  await expect(page.locator('#ovpop')).toHaveCount(0);
  await page.click('nav [data-go=plan]');
  await rouvrir(page);
  // bas de la pièce : la façade du séjour passe en son centre
  const b = await boite(page, 'Chambre');
  await page.mouse.click(b.x + b.width / 2, b.y + b.height * .85);
  await expect(page.locator('#r-n')).toHaveValue('Chambre');
  await expect(page.locator('.ovwarn')).toBeVisible();
  const cotes = () => page.locator('#fmenu [data-rf=w], #fmenu [data-rf=d]').evaluateAll((L) => L.map((i: any) => i.value)), avant = await cotes(); expect(avant.length).toBe(2);
  // le bouton de la fiche fait comme la question : la pièce glisse sans changer de taille
  await page.click('.ovwarn [data-ovfix]');
  await expect(page.locator('.ovwarn')).toHaveCount(0);
  expect(await cotes()).toEqual(avant); // les mesures entre les murs, celles qu'on lit au mètre
  expect(errs).toEqual([]);
});

test("maison d'exemple : les 20 décalages de l'audit, sans erreur", async ({ page }) => {
  const errs = erreurs(page);
  await exemple(page);
  await page.click('nav [data-go=plan]');
  for (const n of ['Séjour', 'Cuisine', 'Entrée', 'WC', 'Bureau']) {
    for (const k of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
      await choisir(page, n);
      const avant = await boite(page, n);
      await page.keyboard.press(k);
      await expect(page.locator('#plan [data-room]').first()).toBeVisible();
      expect(errs, `${n} ${k}`).toEqual([]);
      expect(await boite(page, n), `${n} ${k} : la pièce a bougé`).not.toEqual(avant);
      await page.keyboard.press('Control+z');
    }
  }
});

test("si les murs d'un niveau sont incalculables, les pièces s'affichent et le plan l'explique", async ({ page }) => {
  await troisPieces(page);
  await enregistre(page);
  // enveloppe abîmée, écrite directement dans la base du navigateur
  const n = await page.evaluate(async () => {
    let k = 0;
    for (const { name } of await indexedDB.databases()) {
      const db: IDBDatabase = await new Promise((ok, ko) => { const r = indexedDB.open(name!); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
      for (const st of [...db.objectStoreNames]) await new Promise<void>((ok) => {
        const tx = db.transaction(st, 'readwrite'); tx.oncomplete = () => ok();
        tx.objectStore(st).openCursor().onsuccess = (e: any) => {
          const c = e.target.result; if (!c) return;
          if (/\/levels\//.test(String(c.key))) { c.update({ ...c.value, shell: [[null, null, null]] }); k++; }
          c.continue();
        };
      });
      db.close();
    }
    return k;
  });
  expect(n).toBeGreaterThan(0);
  const errs = erreurs(page);
  await rouvrir(page);
  await expect(page.locator('#wfail')).toContainText('Vos pièces sont toujours là');
  expect(errs).toEqual([]);
});
