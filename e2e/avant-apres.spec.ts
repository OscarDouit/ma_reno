import { devices, test, expect, type Page } from '@playwright/test';
import { contraste, erreurs, exemple, exempleSansTravaux, partie, piece, tel, vers } from './outils';

// Refonte, étape 3 : deux images de la maison, avant et après travaux. Ce qui change avant change après ; l'inverse, jamais.

async function plan(page: Page) { await exempleSansTravaux(page); await vers(page, 'plan'); await expect(page.locator('#deux [data-phase=projet] svg path').first()).toBeAttached(); await page.waitForTimeout(300); }
const image = (page: Page, p: 'existant' | 'projet') => page.locator(`#deux [data-phase=${p}]`);

test('deux images : on clique pour passer de l\'une à l\'autre, sur le plan comme en 3D', async ({ page }) => {
  const errs = erreurs(page); await plan(page);
  await expect(image(page, 'existant')).toHaveAttribute('aria-pressed', 'true'); await expect(image(page, 'existant')).toContainText('Vous dessinez ici');
  await expect(image(page, 'projet')).toContainText('Aucun changement'); await expect(image(page, 'projet')).toContainText('Cliquez pour voir');
  const vb = await page.locator('#plan').getAttribute('viewBox');
  await image(page, 'projet').click(); await expect(image(page, 'projet')).toContainText('Vous dessinez ici'); await expect(page.locator('body')).toHaveClass(/\bap\b/);
  await expect(page.locator('#tmsg')).toHaveText('Ce que vous dessinez ici ne change pas l\'avant travaux.'); expect(await page.locator('#plan').getAttribute('viewBox')).toBe(vb);
  await vers(page, 'maison'); await expect(image(page, 'projet')).toHaveAttribute('aria-pressed', 'true');
  await image(page, 'existant').click(); await expect(image(page, 'existant')).toContainText('Vous êtes ici');
  await vers(page, 'budget'); await expect(page.locator('#deux')).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('une largeur changée après travaux ne change pas l\'avant ; changée avant, elle suit', async ({ page }) => {
  await plan(page); await image(page, 'projet').click(); await piece(page, 'r-bureau');
  const l = page.locator('#fmenu [data-rf=w]').first(), av = +(await l.inputValue());
  await l.fill(String(av + 20)); await l.press('Tab'); await expect(l).toHaveValue(String(av + 20)); await expect(image(page, 'projet')).toContainText('Mesures changées');
  await image(page, 'existant').click(); await expect(page.locator('#fmenu h2')).toHaveText('Bureau'); await expect(l).toHaveValue(String(av));
  await image(page, 'projet').click(); await expect(l).toHaveValue(String(av + 20));
});

test('supprimer une pièce d\'aujourd\'hui : à démolir, ou mal dessinée', async ({ page }) => {
  const errs = erreurs(page); await plan(page); await piece(page, 'r-bureau');
  await page.click('#fmenu [data-rdel]'); await expect(page.locator('#fmenu h2')).toHaveText('Pourquoi retirer Bureau ?');
  await page.click('[data-avq=rien]'); await expect(page.locator('#fmenu h2')).toHaveText('Bureau');
  await page.click('#fmenu [data-rdel]'); await page.keyboard.press('Escape'); await expect(page.locator('#fmenu h2')).toHaveText('Bureau');
  await page.click('#fmenu [data-rdel]'); await page.click('[data-avq=demolir]');
  await expect(page.locator('#fmenu h2')).toHaveText('Bureau à démolir'); await expect(image(page, 'projet')).toContainText('1 à démolir'); await expect(image(page, 'projet')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#fmenu [data-new]')).toHaveText('Ajouter la tâche'); await expect(page.locator('#plan text', { hasText: 'À démolir' }).first()).toBeAttached();
  await image(page, 'existant').click(); await expect(page.locator('#fmenu h2')).toHaveText('Bureau');
  await image(page, 'projet').click(); await page.click('[data-garder]'); await expect(page.locator('#fmenu [data-rdel]')).toHaveText('Démolir cette pièce'); await expect(image(page, 'projet')).toContainText('Aucun changement');
  await image(page, 'existant').click(); await page.click('#fmenu [data-rdel]'); await page.click('[data-avq=faux]'); await expect(page.locator('#plan [data-room=r-bureau]')).toHaveCount(0);
  await page.click('#undo'); await expect(page.locator('#plan [data-room=r-bureau]')).toHaveCount(1);
  expect(errs).toEqual([]);
});

test('une porte retirée après travaux se remet comme avant', async ({ page }) => {
  await plan(page); await image(page, 'projet').click();
  const o = page.locator('#plan [data-open]').first(), id = (await o.getAttribute('data-open'))!; await o.click({ force: true });
  await page.click('#fmenu [data-odel]'); await page.locator(`#plan [data-open="${id}"]`).last().click({ force: true });
  await expect(page.locator('#fmenu h2')).toContainText('à retirer'); await page.click('[data-garder]'); await expect(page.locator('#fmenu [data-odel]')).toHaveText('Retirer pendant les travaux');
});

test('une pièce créée après travaux : on la nomme d\'abord, puis ses travaux s\'ouvrent', async ({ page }) => {
  await plan(page); await image(page, 'projet').click(); await page.click('#tools [data-tool=draw]');
  const b = (await page.locator('#plan g[data-room="r-cuisine"]').boundingBox())!, x = b.x + b.width + 40;
  await page.mouse.move(x, b.y + 20); await page.mouse.down(); await page.mouse.move(x + 60, b.y + 60, { steps: 4 }); await page.mouse.move(x + 110, b.y + 110, { steps: 4 }); await page.mouse.up();
  await expect(page.locator('#rqpop')).toBeVisible(); await image(page, 'existant').click();
  await expect(page.locator('#tmsg')).toHaveText('Choisissez d\'abord le nom de la pièce.'); await expect(page.locator('#rqpop')).toBeVisible(); await expect(image(page, 'projet')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#rqpop [data-rq=bureau]'); await expect(page.locator('#fmenu [data-partie=travaux]')).toHaveAttribute('aria-pressed', 'true');
  await expect(image(page, 'projet')).toContainText('1 à créer'); await partie(page, 'dessin'); await expect(page.locator('#fmenu [data-rdel]')).toHaveText('Supprimer cette pièce');
  await image(page, 'existant').click(); await expect(page.locator('#plan text', { hasText: 'Bureau 2' })).toHaveCount(0);
});

test('3D : tout ce qui change la vue est dans un seul menu', async ({ page }) => {
  await plan(page); await vers(page, 'maison'); await page.click('#tools [data-tmenu=vue3]');
  const m = page.locator('#tools .tmvue'); await expect(m).toBeVisible(); await expect(m.locator('[data-ex]')).toBeVisible();
  await m.locator('[data-n3=e]').click(); await expect(m.locator('[data-n3=e]')).toHaveAttribute('aria-pressed', 'true'); await expect(m.locator('[data-pnt]')).toBeVisible(); await m.locator('[data-n3=e]').click();
  await page.keyboard.press('Escape'); await expect(m).toBeHidden(); await expect(page.locator('#tools [data-walk]')).toBeVisible();
});

test('au téléphone : les deux images en bas du plan et de la 3D, debout, couché, sombre et étroit', async ({ browser }) => {
  const { defaultBrowserType: _, ...TEL } = devices['iPhone 13'];
  for (const o of [{}, { colorScheme: 'dark' as const }, { viewport: { width: 750, height: 342 } }, { viewport: { width: 320, height: 568 } }]) {
    const page = await (await browser.newContext({ ...TEL, ...o })).newPage(), errs = erreurs(page), im = (p: string) => page.locator(`#pmbas [data-phase=${p}]`), ou = JSON.stringify(o);
    await exempleSansTravaux(page); await tel.onglet(page, 'maison');
    await expect(im('existant')).toContainText('Vous êtes ici'); await expect(im('projet')).toContainText('Aucun changement'); await expect(page.locator('#deux')).toHaveCount(0);
    await im('projet').tap(); await expect(im('projet')).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('body')).toHaveClass(/\bap\b/); await expect(im('existant')).toContainText('Touchez pour voir');
    // rien de coupé, assez grand pour le doigt, le message ne les cache pas, et le plan ne passe pas dessous
    expect(await page.evaluate(() => { const P = document.querySelector('#plan [data-room]')!.getBoundingClientRect(); return [...document.querySelectorAll('#pmbas .deux button')].filter((b) => { const r = b.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1 || r.height < 48 || r.right > innerWidth || !b.contains(t) || P.right > r.left && P.left < r.right && P.bottom > r.top; }).length; }), ou).toBe(0);
    expect(await page.evaluate(contraste), ou).toEqual([]);
    await page.tap('[data-pmvue="3d"]'); await expect(page.locator('#three canvas')).toBeVisible(); await expect(im('projet')).toHaveAttribute('aria-pressed', 'true');
    await im('existant').tap(); await expect(im('existant')).toContainText('Vous êtes ici'); await expect(page.locator('body')).not.toHaveClass(/\bap\b/);
    expect(errs, ou).toEqual([]); await page.close();
  }
});

test('exemple : démolir le Séjour réuni au Bureau, puis le garder, ne fait rien disparaître', async ({ page }) => {
  const errs = erreurs(page); await exemple(page); await vers(page, 'plan'); await image(page, 'projet').click(); await piece(page, 'r-sejour');
  const aire = page.locator('#plan text', { hasText: '37,1' }); await expect(aire.first()).toBeAttached();
  await page.click('#fmenu [data-rdel]'); await expect(page.locator('#plan [data-room=r-bureau] path[fill="#e0b100"]')).toHaveCount(1); await expect(aire).toHaveCount(0);
  await page.locator('#plan [data-room=r-sejour] path[fill="#e0b100"]').click({ force: true, position: { x: 30, y: 30 } });
  await expect(page.locator('#fmenu h2')).toHaveText('Séjour à démolir'); await expect(page.locator('#fmenu')).toContainText('Réunie après travaux avec Bureau');
  await page.click('[data-garder]'); await expect(aire.first()).toBeAttached(); await expect(page.locator('#plan [data-room=r-bureau]')).toHaveCount(0);
  await image(page, 'existant').click(); await expect(page.locator('#plan [data-room=r-bureau]').first()).toBeAttached(); expect(errs).toEqual([]);
});

test('une pièce ajoutée contre la maison garde le mur de 30 cm', async ({ page }) => {
  await plan(page); await image(page, 'projet').click(); await page.click('#tools [data-tool=draw]');
  const b = (await page.locator('#plan g[data-room="r-cuisine"]').boundingBox())!, cotes = async () => (await page.locator('#plan text').allTextContents()).filter((t) => /m²|×/.test(t)), avant = await cotes(); expect(avant.length).toBeGreaterThan(5);
  await page.mouse.move(b.x + b.width, b.y + 20); await page.mouse.down(); await page.mouse.move(b.x + b.width + 60, b.y + 60, { steps: 4 }); await page.mouse.move(b.x + b.width + 120, b.y + 120, { steps: 4 }); await page.mouse.up();
  await expect(page.locator('#rqpop .rqmur')).toContainText('Mur avec Cuisine'); await expect(page.locator('#rqpop [data-rqmur]')).toHaveValue('30'); expect(await cotes()).toEqual(expect.arrayContaining(avant));
});
