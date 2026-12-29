import type { Page } from '@playwright/test';
import { test, expect } from './base-simulee';
import { erreurs, exemple, tel, vers, menu, piece, toutDeplier } from './outils';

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
/** Mots que le glossaire bannit, sur l'écran affiché (« Cliquez pour voir » : texte validé pour les deux images de la maison). */
const BANNIS = /mode (Projet|Existant)|workflow|migration \d|maquette|recliquez|\bcliquez|pan de toit|appareil (électrique|sanitaire)|dossier d'autorisation|\(s\)|·e\b|chantiers? en cours/i;
async function relire(page: Page, ou: string) {
  expect(await page.evaluate(espaces), ou).toEqual([]);
  expect((await page.locator('body').innerText()).replace(/Cliquez pour voir/g, '').match(BANNIS)?.[0], ou).toBeUndefined();
}

test('Q29, Q72 : ordinateur, textes relus sur tous les écrans', async ({ page }) => {
  test.setTimeout(120_000); page.setDefaultTimeout(10_000);
  const errs = erreurs(page); await exemple(page);
  for (const k of ['chantier', 'plan', 'maison', 'planning', 'budget', 'dossier']) {
    await vers(page, k); await page.waitForTimeout(k === 'maison' ? 2000 : 600);
    await relire(page, k);
  }
  await vers(page, 'plan');
  for (const [quoi, sel] of [['niveaux', '#tools [data-lvlmenu]'], ['affichage', '#tools [data-disp]'], ['plan de fond', '#tools [data-calque]'], ['pièce', '#plan [data-room]'], ['travaux de la pièce', '#fmenu [data-partie=travaux]']]) {
    if (quoi === 'travaux de la pièce') await page.locator('#plan [data-room]').first().click();
    await menu(page, sel); await page.waitForTimeout(400); await relire(page, quoi);
    await vers(page, 'plan'); await page.waitForTimeout(200);
  }
  for (const l of ['elec', 'plomb']) { await menu(page, `#tools [data-layer=${l}]`); await page.waitForTimeout(400); await relire(page, l); }
  await vers(page, 'planning'); await page.locator('.gtr').first().locator('.gtl').click(); await page.waitForTimeout(400); await relire(page, 'tâche');
  await vers(page, 'budget'); await page.click('[data-t4menu]'); await page.locator('[data-goqty]').click(); await page.waitForTimeout(400); await relire(page, 'quantités');
  await page.click('#hmenu'); await relire(page, 'menu');
  expect(errs).toEqual([]);
});

test('Q29, Q72 : téléphone, textes relus sur tous les écrans', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await exemple(page);
  for (const k of ['maison', 'budget'] as const) { await tel.onglet(page, k); await page.waitForTimeout(600); await relire(page, k); }
  for (const k of ['chantier', 'artisans', 'planning', 'dossier'] as const) { await tel.travaux(page, k); await page.waitForTimeout(600); await relire(page, k); }
  for (const k of ['Une tâche', 'Un devis', 'Une dépense', 'Une mesure', 'Un point à reprendre']) { await tel.ajouter(page, k); await relire(page, k); await tel.fermer(page); }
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
  await vers(page, 'planning'); await page.locator('.gtr').first().locator('.gtl').click();
  const t = page.locator('#sc [data-f=t]'); await t.fill('Peinture : salon ?'); await t.press('Tab'); await page.waitForTimeout(400);
  await expect(page.locator('#sc [data-f=t]')).toHaveValue('Peinture : salon ?');
});

test('Q74 : les mots du bâtiment ont leur bulle, sans prendre le nom du champ', async ({ page }) => {
  await exemple(page);
  await vers(page, 'plan');
  // la fiche d'une fenêtre : allège, vantail, menuiserie, petits bois
  await page.locator('#plan [data-open=o-ex0]').waitFor({ state: 'attached' });
  const o = (await page.locator('#plan [data-open=o-ex0]').boundingBox())!;
  await page.mouse.click(o.x + o.width / 2, o.y + o.height / 2);
  // réglages rangés dans le menu du plan, un bloc ouvert à la fois
  const bulle = (k: string) => page.locator(`#fmenu [data-tip=${k}]`);
  await expect(bulle('allege')).toBeVisible();
  await page.click('#fmenu [data-fmd=modele] summary'); await expect(bulle('vantail')).toBeVisible();
  await page.click('#fmenu [data-fmd=fini] summary'); for (const k of ['menuiserie', 'petitsbois']) await expect(bulle(k)).toBeVisible();
  await expect(page.getByLabel(/^Allège/)).toHaveAttribute('data-of', 'sill');
  await bulle('allege').scrollIntoViewIfNeeded(); await page.waitForTimeout(200); // la bulle se ferme quand la page défile
  await bulle('allege').click();
  await expect(page.locator('#tippop')).toContainText('entre le sol et le bas d\'une fenêtre');
  await page.locator('#tippop [data-go=gloss]').click();
  for (const m of ['Allège', 'Vantail', 'Petits bois', 'Porte à galandage', 'Rampant', 'Faîtage', 'Égout', 'Rive', 'Giron', 'Menuiserie', 'Situation de travaux', 'Réserves', 'RGE'])
    await expect(page.locator('.gloss dt').getByText(m, { exact: true })).toBeVisible();
  // dans la fiche d'une tâche, aucun champ ne prend le nom d'une bulle
  await vers(page, 'planning'); await page.locator('.gtr').first().locator('.gtl').click();
  await toutDeplier(page); await expect(page.locator('.t4f label button.tip')).toHaveCount(0);
});

test('Q70 : listes, titres et groupes annoncés', async ({ page }) => {
  await exemple(page);
  await vers(page, 'maison'); await page.setViewportSize({ width: 860, height: 900 }); // sur grand écran, la 3D n'a plus de liste
  await page.locator('#sc .rooms [data-room]').first().waitFor(); const n = await page.locator('#sc .rooms [data-room]').count(); expect(n).toBeGreaterThan(1);
  await expect(page.locator('#sc .rooms').getByRole('listitem')).toHaveCount(n);
  await expect(page.locator('#sc').getByRole('list').first()).toBeVisible(); await page.setViewportSize({ width: 1440, height: 900 });
  await vers(page, 'chantier');
  await expect(page.getByRole('heading', { level: 3, name: 'En cours' })).toBeVisible(); await expect(page.locator('.t4').getByRole('listitem').first()).toBeVisible();
  await vers(page, 'budget');
  await expect(page.getByRole('heading', { level: 3, name: 'À payer' })).toBeVisible();
  await expect(page.locator('.t4').getByRole('listitem').first()).toBeVisible();
  await page.click('#haide'); const th = page.locator('.bienv [data-bv=theme]');
  await expect(th).toHaveText('Thème : auto'); await th.click(); await expect(th).toHaveText('Thème : clair'); await th.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
