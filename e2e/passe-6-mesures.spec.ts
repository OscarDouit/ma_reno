import { test, expect } from '@playwright/test';
import { erreurs, partie } from './outils';

/* Passe 6, étape 4 : la mesure tapée est celle entre les murs (T2), les écarts sont signalés. */
test('T2 : une pièce garde la mesure tapée et sa surface quand on lui colle une voisine ; un écart est signalé', async ({ page }) => {
  const errs = erreurs(page);
  await page.goto('/'); await page.click('[data-begin]'); await page.locator('[data-dimafter]').press('Enter');
  const piece = async (w: string, d: string, type: string, cote?: string) => {
    await page.fill('#dimpop [name=w]', w); await page.fill('#dimpop [name=d]', d);
    if (cote) await page.locator('#dimpop [name=s]').selectOption(cote, { force: true });
    await page.click('#dimpop [type=submit]');
    await expect(page.locator('#rqpop [data-rqd=w]')).toHaveValue(w); await expect(page.locator('#rqpop [data-rqd=d]')).toHaveValue(d);
    await page.click(`#rqpop [data-rq=${type}]`);
  };
  const ouvre = async (t: string) => { await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.locator('#plan [data-room]', { hasText: t }).click(); };
  await piece('421', '545', 'sejour');
  await page.locator('#plan').focus(); await page.keyboard.press('a'); await piece('300', '540', 'cuisine', 'droite');
  await ouvre('Séjour');
  await expect(page.locator('[data-rf=w]')).toHaveValue('421'); await expect(page.locator('[data-rf=d]')).toHaveValue('545');
  await expect(page.locator('#sc .kick').first()).toContainText('22,9');
  await ouvre('Cuisine');
  await expect(page.locator('.iss')).toContainText("5 cm d'écart");
  await page.click('[data-ecok]'); await expect(page.locator('.iss')).toHaveCount(0);
  await page.locator('#plan').focus(); await page.keyboard.press('a');
  await page.locator('#dimpop [name=n]').selectOption({ label: 'Séjour' }, { force: true }); await piece('421', '200', 'chambre', 'dessous');
  // retaper la mesure entre les murs : elle est tenue, et la voisine garde la sienne
  await ouvre('Séjour'); await page.fill('[data-rf=w]', '430'); await page.keyboard.press('Enter');
  await expect(page.locator('[data-rf=w]')).toHaveValue('430');
  await ouvre('Cuisine'); await expect(page.locator('[data-rf=w]')).toHaveValue('300');
  await partie(page, 'travaux'); await page.locator('.rmore > summary').click(); await page.locator('[data-fps=surf] > summary').click(); await page.fill('[data-rf=surfR]', '15,2'); await page.keyboard.press('Enter');
  await expect(page.locator('[data-surfr]')).toContainText('de plus');
  expect(errs).toEqual([]);
});
