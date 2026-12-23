import type { Page } from '@playwright/test';
import { test, expect } from './base-simulee';
import { erreurs, exemple } from './outils';

// Lot 5B de la passe 4 : relecture des textes. Un mot par notion (Q29), espaces insécables (Q72), bulles du lexique (Q74),
// listes et noms annoncés (Q70). Les textes du code sont relus dans tests/textes.test.ts ; ici, ce que la page affiche.

/** Ponctuation précédée d'une espace ordinaire (ou guillemet suivi d'une), dans tout ce qui se lit hors du dessin et des champs. */
const espaces = () => {
  const RE = / [:;?!»]|« /, out: string[] = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode as Text;
    if (RE.test(n.data) && !n.parentElement!.closest('svg,script,style,textarea,option:not([value])')) out.push(n.data.trim().slice(0, 80));
  }
  for (const e of document.querySelectorAll('body *:not(svg *)')) for (const a of ['title', 'aria-label', 'placeholder', 'alt']) if (RE.test(e.getAttribute(a) || '')) out.push(`${a} : ${e.getAttribute(a)}`);
  if (RE.test(document.title)) out.push('titre : ' + document.title);
  return out;
};
/** Mots que le glossaire bannit, sur l'écran affiché. */
const BANNIS = /mode (Projet|Existant)|workflow|migration \d|maquette|recliquez|\bcliquez|pan de toit|appareil (électrique|sanitaire)|dossier d'autorisation|\(s\)|·e\b|chantiers? en cours/i;
async function relire(page: Page, ou: string) {
  expect(await page.evaluate(espaces), ou).toEqual([]);
  expect((await page.locator('body').innerText()).match(BANNIS)?.[0], ou).toBeUndefined();
}

test('Q29, Q72 : ordinateur, textes relus sur tous les écrans', async ({ page }) => {
  test.setTimeout(150_000);
  const errs = erreurs(page); await exemple(page);
  for (const k of ['plan', 'maison', 'planning', 'budget', 'dossier']) {
    await page.click(`header nav [data-go=${k}]`); await page.waitForTimeout(k === 'maison' ? 2000 : 600);
    await relire(page, k);
  }
  await page.click('header nav [data-go=plan]');
  for (const [quoi, sel] of [['pièce', '#sc .rooms [data-room]'], ['fiche', '#sc [data-go=fiche]'], ['plan de fond', '#sc .acts [data-calque]']]) {
    await page.locator(sel).first().click(); await page.waitForTimeout(400); await relire(page, quoi);
    await page.click('header nav [data-go=plan]'); await page.waitForTimeout(200);
  }
  for (const l of ['elec', 'plomb']) { await page.click(`#tools [data-layer=${l}]`); await page.waitForTimeout(400); await relire(page, l); }
  await page.click('header nav [data-go=planning]'); await page.locator('.gtr').first().locator('.gtl').click(); await page.waitForTimeout(400); await relire(page, 'tâche');
  await page.click('header nav [data-go=budget]'); await page.locator('[data-goqty]').first().click(); await page.waitForTimeout(400); await relire(page, 'quantités');
  await page.click('#hmenu'); await relire(page, 'menu');
  expect(errs).toEqual([]);
});

test('Q29, Q72 : téléphone, textes relus sur les cinq onglets', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await exemple(page);
  for (const k of ['chantier', 'plan', 'taches', 'depenses', 'plus']) {
    await page.locator(`#ptabs [data-ptab=${k}]`).tap(); await page.waitForTimeout(600); await relire(page, k);
  }
  await page.close();
});

test('Q72 : accueil et partage, une maison en ligne', async ({ base, browser }) => {
  const page = await (await base.contexte(browser, 'proprietaire', { viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto('/'); await expect(page.getByRole('heading', { name: 'Mes maisons' })).toBeVisible();
  await relire(page, 'Mes maisons');
  await page.locator('.hcard [data-share]').first().click(); await page.locator('[data-inv]').waitFor();
  await relire(page, 'partage');
});

test('Q72 : le texte saisi garde ses espaces, à l\'écran comme en mémoire', async ({ page }) => {
  await exemple(page);
  await page.click('header nav [data-go=planning]'); await page.locator('.gtr').first().locator('.gtl').click();
  const t = page.locator('#sc [data-f=t]'); await t.fill('Peinture : salon ?'); await t.press('Tab'); await page.waitForTimeout(400);
  await expect(page.locator('#sc [data-f=t]')).toHaveValue('Peinture : salon ?');
});

test('Q74 : les mots du bâtiment ont leur bulle, sans prendre le nom du champ', async ({ page }) => {
  await exemple(page);
  await page.click('header nav [data-go=plan]');
  await page.locator('#plan [data-open]').first().waitFor({ state: 'attached' });
  const id = await page.evaluate(() => { const e = [...document.querySelectorAll('#plan [data-open]')].find((x) => x.querySelector('*')); return (e as HTMLElement | undefined)?.dataset.open; });
  expect(id).toBeTruthy();
  // la fiche d'une fenêtre : allège, vantail, menuiserie, petits bois
  for (const o of await page.locator('#plan [data-open]').all()) {
    await o.dispatchEvent('pointerdown', { button: 0, pointerId: 1, isPrimary: true }); await o.dispatchEvent('pointerup', { button: 0, pointerId: 1, isPrimary: true });
    if (await page.locator('#sc [data-tip=allege]').count()) break;
  }
  for (const k of ['allege', 'vantail', 'menuiserie', 'petitsbois']) await expect(page.locator(`#sc [data-tip=${k}]`)).toBeVisible();
  await expect(page.getByLabel('Allège', { exact: true })).toHaveAttribute('data-of', 'sill');
  await page.locator('#sc [data-tip=allege]').click();
  await expect(page.locator('#tippop')).toContainText('entre le sol et le bas d\'une fenêtre');
  await page.locator('#tippop [data-go=gloss]').click();
  for (const m of ['Allège', 'Vantail', 'Petits bois', 'Porte à galandage', 'Rampant', 'Faîtage', 'Égout', 'Rive', 'Giron', 'Menuiserie', 'Situation de travaux', 'Réserves', 'RGE'])
    await expect(page.locator('.gloss dt').getByText(m, { exact: true })).toBeVisible();
  // le corps de métier d'une tâche porte bien le nom de sa liste, pas celui de la bulle
  await page.click('header nav [data-go=planning]'); await page.locator('.gtr').first().locator('.gtl').click();
  expect(await page.locator('#sc select[data-f=lot]').evaluate((s: HTMLSelectElement) => s.closest('label')!.querySelector('button.tip'))).toBeNull();
});

test('Q70 : listes, titres et groupes annoncés', async ({ page }) => {
  await exemple(page);
  await page.click('header nav [data-go=plan]');
  const n = await page.locator('#sc .rooms [data-room]').count(); expect(n).toBeGreaterThan(1);
  await expect(page.locator('#sc .rooms').getByRole('listitem')).toHaveCount(n);
  await expect(page.locator('#sc').getByRole('list').first()).toBeVisible();
  await page.click('header nav [data-go=planning]');
  await expect(page.getByRole('heading', { level: 3, name: 'Électricité' })).toBeVisible();
  await page.click('header nav [data-go=budget]');
  await expect(page.getByRole('columnheader', { name: 'Corps de métier' })).toHaveAttribute('scope', 'col');
  await expect(page.getByRole('group', { name: 'Pièces concernées par chaque corps de métier' })).toBeVisible();
  await page.click('#hmenu');
  const th = page.getByRole('menuitemradio'); await expect(th).toHaveCount(3);
  await expect(page.locator('[role=menuitemradio][aria-pressed]')).toHaveCount(0);
  await th.filter({ hasText: 'Sombre' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
