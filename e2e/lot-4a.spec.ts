import { readFileSync } from 'node:fs';
import type { Download, Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { test, expect } from './base-simulee';
import { contraste, erreurs, exemple } from './outils';

// Lot 4A des correctifs de la passe 4 : saisie rapide (Q39), planning en PDF et agenda (Q40), première fourchette (Q58),
// « Précédent » et défilement sur ordinateur (Q17).

const jour = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const lignes = (page: Page) => page.locator('.gtr[data-task]');
const haut = (page: Page) => page.locator('#sheet').evaluate((e) => Math.round(e.scrollTop));
async function planning(page: Page) {
  await exemple(page); await page.click('nav [data-go=planning]'); await lignes(page).first().waitFor();
}
/** Une maison vide, gardée dans le navigateur. */
async function vide(page: Page) {
  await page.goto('/'); await page.click('[data-begin]'); await page.locator('.how').waitFor();
}
const texte = async (d: Download) => readFileSync((await d.path())!, 'utf8');
/** Fichier d'agenda lu : lignes dépliées, un objet par événement. */
const evenements = (s: string) => s.replace(/\r\n /g, '').split('BEGIN:VEVENT').slice(1).map((b) => Object.fromEntries(b.trim().split('\r\n').map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1)])));

test('Q39 : cinq tâches au clavier, lot deviné, chacune à la suite de la précédente', async ({ page }) => {
  const errs = erreurs(page);
  await vide(page); await page.click('nav [data-go=planning]');
  await page.click('#qa-t');
  for (const [t, w, b] of [['Refaire le tableau', '3', '4200'], ['Salle de bain', '2', '3250'], ['Isoler les murs', '3', '5800'], ['Parquet du séjour', '1', '1900'], ['Peinture', '2', '1450']]) {
    await page.keyboard.type(t); await page.keyboard.press('Tab'); await page.keyboard.type(w); await page.keyboard.press('Tab'); await page.keyboard.type(b);
    await page.keyboard.press('Enter');
    await expect(page.locator('#tmsg')).toContainText(`« ${t} » ajoutée`);
    await expect(page.locator('#qa-t')).toBeFocused(); await expect(page.locator('#qa-t')).toHaveValue('');
  }
  await expect(lignes(page)).toHaveCount(5);
  await expect(page.locator('.ggh')).toHaveText(['Électricité', 'Plomberie', 'Isolation & placo', 'Sols & escalier', 'Peinture']);
  await expect(page.locator('#qa-d')).toHaveValue(jour(11 * 7));
  expect(await page.evaluate(contraste)).toEqual([]);
  // une seule annulation retire la dernière, et la suivante repart de la précédente
  await page.click('#hundo'); await expect(lignes(page)).toHaveCount(4);
  await expect(page.locator('#qa-d')).toHaveValue(jour(9 * 7));
  await page.click('nav [data-go=budget]'); await expect(page.locator('.wtab tfoot')).toContainText(/15\s150/);
  expect(errs).toEqual([]);
});

test('Q39 : lot et début choisis à la main, saisie refusée expliquée', async ({ page }) => {
  await planning(page);
  await page.locator('#qa-t').fill('Peinture des volets');
  const lot = page.locator('#qa-l-sx');
  await expect(lot).toHaveText('Peinture');
  await lot.click(); await page.locator('.pmenu .pmo', { hasText: 'Menuiseries' }).click();
  await page.locator('#qa-t').press('End'); await page.keyboard.type(' et portes'); await expect(lot).toHaveText('Menuiseries');
  await page.locator('#qa-d').fill('2027-06-07');
  await page.locator('#qa-w').fill('0'); await page.keyboard.press('Enter');
  await expect(page.locator('#qa-err')).toContainText('entre 1 et 104'); await expect(page.locator('#qa-w')).toBeFocused();
  await expect(lignes(page)).toHaveCount(16);
  await page.locator('#qa-w').fill('1'); await page.keyboard.press('Enter');
  await expect(lignes(page)).toHaveCount(17);
  await expect(lignes(page).filter({ hasText: 'Peinture des volets et portes' })).toContainText('7 juin → 14 juin');
  await page.keyboard.press('Enter');
  await expect(page.locator('#qa-err')).toContainText('Indiquez'); await expect(lignes(page)).toHaveCount(17);
});

test('Q39 : la ligne n\'est proposée ni au lecteur ni à l\'artisan ; le lecteur garde le PDF et l\'agenda', async ({ base, browser }) => {
  for (const qui of ['lecteur', 'artisan'] as const) {
    const page = await (await base.contexte(browser, qui, { viewport: { width: 1440, height: 900 } })).newPage();
    await page.goto(base.url); await page.click('nav [data-go=planning]'); await lignes(page).first().waitFor();
    await expect(page.locator('[data-qa]')).toHaveCount(0); await expect(page.locator('[data-planpdf]')).toBeVisible();
    await page.context().close();
  }
});

test('Q39 : dans la fiche d\'une tâche neuve, le lot suit l\'intitulé', async ({ page }) => {
  await planning(page); await page.click('#sc [data-new]');
  await expect(page.locator('#e-t')).toBeFocused();
  await page.keyboard.type('Peinture du garage'); await page.keyboard.press('Tab');
  await expect(page.locator('#sc .kick')).toHaveText('Peinture');
});

test('Q40 : les seize tâches de l\'exemple tiennent sur une page', async ({ page }) => {
  const errs = erreurs(page);
  await planning(page);
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('[data-planpdf]')]);
  expect(d.suggestedFilename()).toBe('Maison de 1920 (exemple) - planning.pdf');
  if (process.env.SORTIES) await d.saveAs(process.env.SORTIES + '/planning.pdf');
  const doc = await PDFDocument.load(readFileSync((await d.path())!));
  expect(doc.getPageCount()).toBe(1);
  expect(errs).toEqual([]);
});

test('Q40 : agenda du planning, d\'une tâche et d\'une échéance, aux bonnes dates', async ({ page }) => {
  await planning(page);
  const prendre = async (sel: string) => { const [d] = await Promise.all([page.waitForEvent('download'), page.locator(sel).first().click()]); expect(d.suggestedFilename()).toMatch(/\.ics$/); return evenements(await texte(d)); };
  const tout = await prendre('[data-agenda=planning]');
  expect(tout).toHaveLength(12); // les quatre tâches finies n'y sont pas
  expect(tout.find((x) => x.SUMMARY === 'Placo et bandes')).toMatchObject({ 'DTSTART;VALUE=DATE': '20270215', 'DTEND;VALUE=DATE': '20270315' });
  await page.locator('.gtr[data-task=t-ex9]').click();
  expect(await prendre('[data-agenda=tache]')).toMatchObject([{ SUMMARY: 'Salle de bain complète', 'DTSTART;VALUE=DATE': '20270125', 'DTEND;VALUE=DATE': '20270222' }]);
  const [e] = await prendre('[data-agendap]');
  expect(e.SUMMARY).toMatch(/^Paiement prévu : .*€$/);
  expect(e['DTSTART;VALUE=DATE']).toBe((await page.locator('.pay.pe:not(.ok) .pd').first().inputValue()).replace(/-/g, ''));
  await page.click('nav [data-go=budget]');
  expect((await prendre('[data-agenda=paiements]')).length).toBeGreaterThan(3);
});

test('Q58 : première fourchette dans le Budget vide, une fois les travaux confirmés', async ({ page }) => {
  await vide(page);
  await page.click('nav [data-go=budget]'); await expect(page.locator('.est')).toHaveCount(0);
  await page.click('nav [data-go=plan]'); await page.click('.how [data-start].p');
  await page.locator('#tools [data-tool=draw][aria-pressed=true]').waitFor();
  await page.mouse.move(300, 250); await page.mouse.down(); await page.mouse.move(560, 450, { steps: 6 }); await page.mouse.up();
  await page.click('[data-rq=sejour]'); await expect(page.locator('#rqpop')).toHaveCount(0);
  await page.click('nav [data-go=budget]');
  await expect(page.locator('.est')).toContainText('Dites ce que vous prévoyez'); await expect(page.locator('.est')).not.toContainText('€');
  await page.click('.est [data-goqty]'); await page.click('[data-supok]');
  await page.click('nav [data-go=budget]');
  await expect(page.locator('.est h3')).toHaveText(/^Première estimation\u00a0: de [\d\s]+€ à [\d\s]+€$/);
  if (process.env.SORTIES) await page.screenshot({ path: process.env.SORTIES + '/apres-budget-vide.png' });
  expect(await page.evaluate(contraste)).toEqual([]);
  await page.click('nav [data-go=plan]'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await expect(page.locator('.estl')).toContainText('Première estimation');
  // un premier budget : la fourchette laisse la place aux vrais chiffres
  await page.click('nav [data-go=budget]'); await page.click('.est [data-goqty]'); await page.click('[data-qbud]');
  await page.click('nav [data-go=budget]'); await expect(page.locator('.est')).toHaveCount(0);
});

test('Q17 : « Précédent » ferme la tâche et la frise reste à la même hauteur', async ({ page }) => {
  const errs = erreurs(page);
  await planning(page);
  const l = page.locator('.gtr[data-task=t-ex13]');
  await l.scrollIntoViewIfNeeded();
  const y = await haut(page); expect(y).toBeGreaterThan(300);
  await l.click(); await expect(page.locator('#e-t')).toHaveValue('Parquet chêne'); expect(await haut(page)).toBe(0);
  await page.goBack(); await expect(l).toBeVisible(); expect(await haut(page)).toBe(y); await expect(l).toBeFocused();
  await page.goForward(); await expect(page.locator('#e-t')).toHaveValue('Parquet chêne');
  // fermée par le fil d'Ariane : « Précédent » ne la rouvre pas
  await page.click('.crumb [data-back]'); await expect(l).toBeVisible(); await expect.poll(() => haut(page)).toBe(y);
  await page.waitForTimeout(200); await page.goBack(); await expect(page.locator('nav [data-go=maison]')).toHaveAttribute('aria-current', 'true');
  await page.goForward(); await expect(l).toBeVisible(); await expect.poll(() => haut(page)).toBe(y);
  expect(errs).toEqual([]);
});

test('Q17 : tâche, puis Budget, puis « Précédent » deux fois', async ({ page }) => {
  await planning(page);
  await page.locator('.gtr[data-task=t-ex8]').click(); await page.locator('[data-f=w]').fill('4');
  await page.click('nav [data-go=budget]'); await page.locator('.kpis').waitFor();
  await page.goBack(); await expect(page.locator('[data-f=w]')).toHaveValue('4');
  await page.goBack(); await expect(page.locator('.gantt')).toBeVisible();
  // ouvrir deux tâches coup sur coup, supprimer la seconde
  await page.locator('.gtr[data-task=t-ex0]').click(); await page.keyboard.press('Escape'); await page.locator('.gtr[data-task=t-ex1]').click();
  await page.click('[data-del]'); await expect(lignes(page)).toHaveCount(15);
  await page.waitForTimeout(200); await page.goBack(); await expect(page.locator('nav [data-go=maison]')).toHaveAttribute('aria-current', 'true');
});
