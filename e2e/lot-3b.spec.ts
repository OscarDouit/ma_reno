import type { Browser, Locator, Page } from '@playwright/test';
import { test, expect, type Compte } from './base-simulee';
import { contraste, erreurs, exemple, ouvrirTache, vers } from './outils';

// Lot 3B des correctifs de la passe 4 : un retard propose de décaler la suite (Q37), les barres se glissent (Q38).

const ECRAN = { viewport: { width: 1440, height: 900 } };
const ligne = (page: Page, id: string) => page.locator(`.gtr[data-task="${id}"]`);
/** Ce que la ligne dit de la tâche à un lecteur d'écran : son état et ses dates. */
const dates = (page: Page, id: string) => ligne(page, id).locator('.gtl em');
const M: Record<string, string> = { 'janv.': 'janvier', 'févr.': 'février', mars: 'mars' };
/** « 4 janv. → 18 janv. » tel que la ligne l'écrit, avec ou sans l'année. */
const du = (t: string) => new RegExp(t.split(' → ').map((d, i) => `${i ? 'au' : 'du'} ${d.replace(/\S+$/, (m) => M[m])}`).join('( \\d{4})? '));
async function planning(page: Page) {
  await page.setViewportSize(ECRAN.viewport);
  await exemple(page);
  await vers(page, 'planning');
  await ligne(page, 't-ex8').waitFor();
}
/** Dates de toutes les tâches, lues sur la frise. */
const toutes = (page: Page) => page.locator('.gtr').evaluateAll((L) => Object.fromEntries(L.map((e) => [(e as HTMLElement).dataset.task, e.querySelector('.gtl em')!.textContent!.split(', du ').at(-1)])));
/** Pixels pour n jours sur la frise. */
const px = (page: Page, n: number) => page.locator('.gantt').evaluate((g, j) => j * 864e5 / (+g.dataset.b! - +g.dataset.a!) * g.querySelector('.gtr .gtk')!.clientWidth, n);
async function tirer(page: Page, quoi: Locator, dx: number, lacher = true) {
  await quoi.scrollIntoViewIfNeeded();
  const b = (await quoi.boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(x + dx / 2, y, { steps: 4 }); await page.mouse.move(x + dx, y, { steps: 4 });
  if (lacher) await page.mouse.up();
}
async function ouvrir(base: any, browser: Browser, compte: Compte): Promise<Page> {
  const page = await (await base.contexte(browser, compte, ECRAN)).newPage();
  await page.goto(base.url);
  await vers(page, 'planning');
  await ligne(page, 't-elec').waitFor();
  return page;
}

test('Q37 : « Électricité étage » de 3 à 10 semaines propose de décaler le placo, et rien ne bouge sans accord', async ({ page }) => {
  const errs = erreurs(page);
  await planning(page);
  const avant = await toutes(page);
  await ligne(page, 't-ex8').click();
  const duree = page.locator('[data-f=w]');
  await duree.fill('10'); await duree.press('Tab');
  const q = page.locator('#suite');
  await expect(q).toContainText('finit maintenant le 22 mars, 49 jours plus tard');
  await expect(q.locator('li', { hasText: 'Placo et bandes' })).toHaveText(/15 févr\. → 22 mars/);
  await expect(q).toContainText('Fin du chantier : 10 mai');
  await expect(page.locator('[data-f=b]')).toBeFocused(); // la question ne prend pas le focus de qui remplit la fiche
  expect(await page.evaluate(contraste)).toEqual([]);
  // rien d'autre n'a bougé ; la frise montre l'effet en pointillé
  await page.click('[data-t4x]');
  const { 't-ex8': e1, ...r1 } = await toutes(page), { 't-ex8': e0, ...r0 } = avant;
  expect(e1).not.toBe(e0); expect(r1).toEqual(r0);
  await expect(ligne(page, 't-ex11').locator('.gfut')).toBeVisible();
  expect(await page.evaluate(contraste)).toEqual([]);
  // garder les dates
  await page.click('[data-suiteno]');
  await expect(q).toHaveCount(0);
  expect((await toutes(page))['t-ex11']).toBe(avant['t-ex11']);
  await expect(ligne(page, 't-ex8')).toBeFocused();
  expect(errs).toEqual([]);
});

test('Q37 : « Décaler la suite » décale tout, et une seule annulation remet tout', async ({ page }) => {
  await planning(page);
  const avant = await toutes(page);
  await ligne(page, 't-ex8').click();
  const duree = page.locator('[data-f=w]');
  await duree.fill('8'); await duree.press('Tab');
  await expect(page.locator('#suite')).toBeVisible();
  // corrigé avant de répondre : la question compte toujours depuis la durée de départ
  await duree.fill('10'); await duree.press('Tab');
  await expect(page.locator('#suite')).toContainText('49 jours plus tard');
  await duree.fill('8'); await duree.press('Tab');
  await expect(page.locator('#suite')).toContainText('35 jours plus tard');
  await duree.fill('10'); await duree.press('Tab');
  await page.click('[data-suiteok]');
  await expect(page.locator('#suite')).toHaveCount(0);
  await expect(page.locator('#tmsg')).toContainText('tâches décalées · fin du chantier le');
  await page.click('[data-t4x]');
  const apres = await toutes(page);
  expect(apres['t-ex11']).toMatch(/^22 mars/);
  expect(apres['t-ex9']).toBe(avant['t-ex9']); // déjà prévue avant la fin de l'électricité : pas liée
  expect(apres['t-ex6']).toBe(avant['t-ex6']); // commencée
  await page.click('#hundo');
  const defait = await toutes(page);
  expect(defait['t-ex11']).toBe(avant['t-ex11']);
  expect(defait['t-ex15']).toBe(avant['t-ex15']);
});

test('Q37 : liens choisis dans la fiche, sans boucle possible', async ({ base, browser }) => {
  const page = await ouvrir(base, browser, 'proprietaire'), errs = erreurs(page);
  await ouvrirTache(page, 't-peint');
  await expect(page.locator('.lien')).toHaveText(/Électricité du séjour/);
  await page.click('[data-liendel=t-elec]');
  await expect(page.locator('.lien')).toHaveCount(0);
  await expect.poll(async () => (await base.doc('tasks', 't-peint')).after).toEqual([]);
  await page.click('[data-lienauto]');
  await expect(page.locator('.lien')).toHaveCount(1);
  await page.click('[data-liendel=t-elec]');
  // l'électricité attend la peinture : elle est proposée au décalage, pas décalée d'office
  await page.click('[data-t4x]'); await ouvrirTache(page, 't-elec');
  const choisir = async (n: string) => { await page.locator('.lienadd button').click(); await page.getByRole('option', { name: n }).click(); };
  await choisir('Peinture');
  await expect(page.locator('#suite')).toContainText('commence avant la fin de ce qu\'elle attend');
  await expect.poll(async () => (await base.doc('tasks', 't-elec')).after).toContain('t-peint');
  expect((await base.doc('tasks', 't-elec')).d).toBe('2026-12-14');
  await page.click('[data-suiteok]');
  await expect.poll(async () => (await base.doc('tasks', 't-elec')).d).toBe('2027-03-15');
  // la peinture ne peut plus attendre l'électricité
  await page.click('[data-t4x]'); await ouvrirTache(page, 't-peint');
  await page.locator('.lienadd button').click();
  await expect(page.getByRole('option', { name: 'Démolition' })).toBeVisible();
  await expect(page.getByRole('option', { name: 'Électricité' })).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('Q38 : glisser une barre la déplace, son bord change la durée, Échap renonce', async ({ page }) => {
  const errs = erreurs(page);
  await planning(page);
  const barre = ligne(page, 't-ex7').locator('.gb');
  await tirer(page, barre, await px(page, 14), false);
  await expect(page.locator('#gbulle')).toHaveText('18 janv. → 1 févr. · 2 semaines');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator('#gbulle')).toHaveText('');
  await expect(dates(page, 't-ex7')).toHaveText(du('4 janv. → 18 janv.'));
  await expect(page.locator('.wpage .gantt')).toBeVisible(); // la fiche ne s'est pas ouverte
  await page.waitForTimeout(100);
  await tirer(page, barre, await px(page, 14));
  await expect(dates(page, 't-ex7')).toHaveText(du('18 janv. → 1 févr.'));
  await expect(page.locator('#tmsg')).toContainText('Tâche déplacée au 18 janv.');
  // le bord : la durée, par semaines ; la suite est montrée pendant le geste, puis proposée
  await tirer(page, ligne(page, 't-ex8').locator('.gbe'), await px(page, 49), false);
  await expect(page.locator('#gbulle')).toContainText('10 semaines');
  await expect(ligne(page, 't-ex11').locator('.gfut')).toBeVisible();
  await page.mouse.up();
  await expect(dates(page, 't-ex8')).toHaveText(du('11 janv. → 22 mars'));
  await expect(page.locator('#suite')).toContainText('Placo et bandes');
  await expect(dates(page, 't-ex11')).toHaveText(du('15 févr.'));
  await page.click('[data-suiteok]');
  await expect(dates(page, 't-ex11')).toHaveText(du('22 mars'));
  // un simple clic ouvre toujours la fiche
  await ligne(page, 't-ex7').locator('.gb').click();
  await expect(page.locator('#e-t')).toHaveValue('Pompe à chaleur et radiateurs');
  expect(errs).toEqual([]);
});

test('Q38 : la frise au clavier : flèches, + et −, Entrée valide, Échap renonce', async ({ page }) => {
  await planning(page);
  const r = ligne(page, 't-ex7'), bulle = page.locator('#gbulle');
  await r.focus();
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('Shift+ArrowRight');
  await expect(bulle).toContainText('12 janv. → 26 janv. · 2 semaines');
  await page.keyboard.press('Escape');
  await expect(bulle).toHaveText('');
  await expect(dates(page, 't-ex7')).toHaveText(du('4 janv. → 18 janv.'));
  await expect(r).toBeFocused();
  await page.keyboard.press('Shift+ArrowRight'); await page.keyboard.press('Enter');
  await expect(dates(page, 't-ex7')).toHaveText(du('11 janv. → 25 janv.'));
  await expect(r).toBeFocused();
  // durée, puis la question se lit et se règle au clavier
  await ligne(page, 't-ex8').focus();
  for (let i = 0; i < 7; i++) await page.keyboard.press('+');
  await page.keyboard.press('Enter');
  await expect(page.locator('#suite-t')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#suite')).toHaveCount(0);
  await expect(ligne(page, 't-ex8')).toBeFocused();
  await expect(dates(page, 't-ex8')).toHaveText(du('11 janv. → 22 mars'));
  await expect(dates(page, 't-ex11')).toHaveText(du('15 févr.'));
  // quitter la barre garde le changement
  await r.focus(); await page.keyboard.press('-'); await page.keyboard.press('Tab');
  await expect(dates(page, 't-ex7')).toHaveText(du('11 janv. → 18 janv.'));
});

for (const compte of ['artisan', 'lecteur'] as Compte[]) test(`Q38 : un compte ${compte} ne peut rien glisser`, async ({ base, browser }) => {
  const page = await ouvrir(base, browser, compte), errs = erreurs(page), avant = await base.doc('tasks', 't-elec');
  await expect(page.locator('.gbe')).toHaveCount(0);
  await tirer(page, ligne(page, 't-elec').locator('.gb'), 120, false);
  await expect(page.locator('#gbulle')).toHaveText('');
  await page.mouse.up();
  await page.waitForTimeout(300);
  if (await page.locator('[data-t4x]').count()) await page.click('[data-t4x]');
  await ligne(page, 't-elec').focus();
  await page.keyboard.press('Shift+ArrowRight'); await page.keyboard.press('+');
  await expect(page.locator('#gbulle')).toHaveText('');
  await page.keyboard.press('Enter');
  await expect(page.locator('.lienadd,[data-liendel],[data-lienauto]')).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(await base.doc('tasks', 't-elec')).toEqual(avant);
  expect(errs).toEqual([]);
});

test('Q38 : au doigt, glisser de côté déplace la barre ; l\'autre personne voit la nouvelle date', async ({ base, browser }) => {
  const ctx = await base.contexte(browser, 'proprietaire', { viewport: { width: 1194, height: 834 }, hasTouch: true }), page = await ctx.newPage();
  await page.goto(base.url); await vers(page, 'planning');
  const b = (await ligne(page, 't-peint').locator('.gb').boundingBox())!, cdp = await ctx.newCDPSession(page), dx = Math.round(await px(page, 28));
  const doigt = (type: string, x: number, y: number) => cdp.send('Input.dispatchTouchEvent', { type: type as any, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const x = b.x + 4, y = b.y + b.height / 2;
  await doigt('touchStart', x, y); for (let i = 1; i <= 8; i++) await doigt('touchMove', x + dx * i / 8, y); await doigt('touchEnd', 0, 0);
  await expect.poll(async () => (await base.doc('tasks', 't-peint')).d).toMatch(/^2027-03-(2[789]|30)$/);
  const autre = await ouvrir(base, browser, 'coproprietaire');
  await expect(dates(autre, 't-peint')).toContainText(/(2[789]|30) mars/);
});

test('Q38 : un artisan ouvre ses tâches, à la souris et au clavier (remplace « Par métier » du Budget)', async ({ page }) => {
  const errs = erreurs(page);
  await planning(page);
  await vers(page, 'artisans');
  const a = page.locator('.t4 [data-artisan]', { hasText: 'Électricité' }).first();
  await a.focus(); await page.keyboard.press('Enter');
  await expect(a).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('.t4f h2')).toHaveText(await a.locator('.t4n b').innerText());
  const T = page.locator('.t4f [data-task]'), n = await T.count(); expect(n).toBeGreaterThan(1);
  expect(await page.evaluate(contraste)).toEqual([]);
  await page.locator('.t4f [data-task=t-ex8]').click();
  await expect(page.locator('#e-t')).toHaveValue('Électricité étage');
  await page.locator('.t4f [data-artisan]').click();
  await expect(T).toHaveCount(n);
  await page.click('[data-t4x]');
  await expect(page.locator('.t4f')).toHaveCount(0); await expect(a).toBeFocused();
  expect(errs).toEqual([]);
});
