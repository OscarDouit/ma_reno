import { test, expect } from '@playwright/test';
import { erreurs, exemple, menu, partie, piece, vers } from './outils';

// Refonte, après le second test : ce que la maquette montrait et que l'app ne faisait pas encore.

test('maison vide : une question, deux choix, rien d\'autre à l\'écran', async ({ page }) => {
  const errs = erreurs(page); await page.goto('/'); await page.click('[data-begin]');
  await expect(page.getByRole('heading', { name: 'Avez-vous déjà un plan ?' })).toBeVisible();
  await expect(page.locator('#empty .howc button')).toHaveCount(2); await expect(page.locator('#sheet')).toBeHidden(); await expect(page.locator('#tools button:visible')).toHaveCount(0);
  await page.locator('#empty .howc .p').click(); await expect(page.locator('#tools [data-tool=draw]')).toHaveAttribute('aria-pressed', 'true');
  expect(errs).toEqual([]);
});

test('pièce choisie : un contour orange, jamais remplie de couleur ; pas de cadre autour du plan', async ({ page }) => {
  await exemple(page); await vers(page, 'plan');
  const fond = () => page.locator('#plan g[data-room=r-cuisine] > :is(rect,path,polygon)').first().evaluate((e) => getComputedStyle(e).fill), avant = await fond();
  await piece(page, 'r-cuisine'); expect(await fond()).toBe(avant);
  expect(await page.locator('#plan').evaluate((e) => getComputedStyle(e).outlineStyle)).toBe('none');
  await page.keyboard.press('Escape'); await page.locator('#plan').focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
  await expect(page.locator('html')).toHaveClass(/clavier/); // au clavier, on doit voir où l'on est
});

test('travaux d\'une porte : une liste en mots, aucune couleur hors des cinq', async ({ page }) => {
  await exemple(page); await vers(page, 'plan'); await page.locator('#plan [data-open=o-ex0]').click({ force: true }); await partie(page, 'travaux');
  const L = page.locator('#sheet .pvl button'); await expect(L).toHaveCount(5); await L.nth(2).click(); await expect(page.locator('#sheet [data-oph=remplace]')).toHaveAttribute('aria-pressed', 'true');
  const c = await page.locator('#sheet .pvl i').evaluateAll((l) => l.map((e) => getComputedStyle(e).backgroundColor)); expect(new Set(c.slice(0, 3)).size).toBe(1); // garder, reprendre, remplacer : gris
  const x = await page.locator('#sheet .pvl').evaluate((e) => e.getBoundingClientRect().left - e.previousElementSibling!.getBoundingClientRect().left); expect(Math.abs(x)).toBeLessThan(1);
});

test('exemple : une cloison à démolir, une pièce, une porte et une fenêtre à créer', async ({ page }) => {
  const errs = erreurs(page); await exemple(page); await vers(page, 'plan'); const a = page.locator('#deux [data-phase=projet]');
  await expect(a).toContainText('1 à démolir, 3 à créer'); await expect(page.locator('#plan [data-room=r-buand]')).toHaveCount(0); await expect(page.locator('#plan [data-room=r-bureau]')).toHaveCount(1);
  await a.click(); await expect(page.locator('#plan [data-room=r-buand]')).toHaveCount(1); await expect(page.locator('#plan [data-room=r-bureau]')).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('électricité et plomberie : trois gestes courants, le reste sous « Autres », pas de volet au repos', async ({ page }) => {
  const errs = erreurs(page); await exemple(page); await vers(page, 'plan');
  for (const [l, t] of [['elec', 'Circuits et vérifications'], ['plomb', 'Débits, tuyaux et vérifications']]) {
    await menu(page, `#tools [data-layer=${l}]`); await expect(page.locator('#tools .resd > :is(button,.tmw)')).toHaveCount(5); await expect(page.locator('#sc h2:visible')).toHaveCount(0);
    await page.click('#tools [data-tmenu=plus]'); await page.click('#tools .tmres [data-reseau]'); await expect(page.locator('#sc h2')).toHaveText(t);
    await page.locator('#sc>.back').click(); await expect(page.locator('#sc h2:visible')).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'Revenir aux pièces' }).click(); await expect(page.locator('#tools [data-tool=draw]')).toBeVisible();
  expect(errs).toEqual([]);
});

test('3D : la maison avec son toit, deux boutons ; le chantier s\'avance puis se ferme ; une pièce se choisit', async ({ page }) => {
  const errs = erreurs(page); await exemple(page); await vers(page, 'maison'); await page.waitForTimeout(1500);
  await expect(page.locator('.tz-3d [data-walk]')).toBeVisible(); await expect(page.locator('.scrub')).toBeHidden(); await expect(page.locator('#sc h2:visible')).toHaveCount(0);
  await page.click('.tz-3d [data-film]'); await expect(page.locator('.scrub')).toBeVisible(); await page.click('#filmfin'); await expect(page.locator('.scrub')).toBeHidden();
  const b = (await page.locator('#three canvas').boundingBox())!; await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2 + 40); await expect(page.locator('#sc h2:visible').first()).toBeVisible();
  expect(errs).toEqual([]);
});

test('recherche : « hauteur » trouve la hauteur sous plafond', async ({ page }) => {
  await exemple(page); await vers(page, 'plan'); await page.keyboard.press('Control+k'); await page.keyboard.type('hauteur');
  await expect(page.locator('[role=option]', { hasText: 'Hauteur sous plafond' }).first()).toBeVisible();
});

test('après travaux, les murs d\'une pièce à créer sont bleus ; ceux de la maison d\'aujourd\'hui restent noirs', async ({ page }) => {
  const errs = erreurs(page); await exemple(page); await vers(page, 'plan'); await expect(page.locator('#deux')).toBeVisible();
  const bleus = () => page.locator('#plan path[fill="url(#hpn)"]').count(), noirs = () => page.locator('#plan path[fill="url(#hpw)"]').count();
  expect(await bleus()).toBe(0); await page.click('#deux [data-phase=projet]');
  await expect.poll(bleus).toBeGreaterThanOrEqual(3); expect(await noirs()).toBeGreaterThanOrEqual(3);
  await page.click('#deux [data-phase=existant]'); await expect.poll(bleus).toBe(0);
  expect(errs).toEqual([]);
});
