import { test, expect, devices } from '@playwright/test';
import { erreurs, exemple, tel, vers } from './outils';

// Vagues D et E de la 3e passe : retards visibles tâche par tâche, maison du téléphone gardée, dossier honnête.

test('téléphone : chaque tâche en retard le dit sur sa ligne', async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errs = erreurs(page);
  await exemple(page);
  await expect(page.locator('.ptb small.mal').first()).toContainText(/En retard de \d+ jours?/);
  expect(errs).toEqual([]);
  await ctx.close();
});

test('téléphone : une maison commencée sans rien saisir est encore là après rechargement', async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errs = erreurs(page);
  await page.goto('/?appareil=telephone');
  await page.locator('[data-begin]').first().click();
  await expect(page.locator('#ptabs [data-ptab=travaux]')).toBeVisible();
  await page.waitForTimeout(2500);
  await page.reload();
  await expect(page.locator('#ptabs [data-ptab=travaux]')).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('Créez votre première maison')).toHaveCount(0);
  expect(errs).toEqual([]);
  await ctx.close();
});

test('dossier : les réponses non données sont marquées « supposé, à confirmer »', async ({ page }) => {
  const errs = erreurs(page);
  await exemple(page);
  await vers(page, 'dossier');
  await expect(page.locator('.dpq')).toBeVisible();
  const sup = page.locator('.dpq .dpg', { hasText: 'Supposé' });
  const n = await sup.count();
  // une fois une réponse choisie, la mention disparaît de cette question
  if (n) {
    const row = page.locator('.dpqr').filter({ has: page.locator('.dpg', { hasText: 'Supposé' }) }).first();
    // confirmer la réponse supposée : la rouvrir et la choisir telle quelle
    await row.locator('button').first().click();
    await row.locator('[role=option][aria-selected=true]').click();
    await expect(sup).toHaveCount(n - 1);
  }
  expect(errs).toEqual([]);
});

test('téléphone : la légende de la 3D laisse voir la maison, un toucher affiche les libellés', async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errs = erreurs(page);
  await exemple(page);
  await tel.onglet(page, 'maison');
  await page.click('[data-pmvue="3d"]');
  // la légende ne sert qu'aux couleurs des travaux : la maison s'ouvre sans elle
  await expect(page.locator('#three canvas')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.tz-bot .lgb')).toBeHidden();
  await page.click('[data-pmo=vue]'); await page.click('.pmli [data-pmvue=trav]');
  const leg = page.locator('.tz-bot .lgb');
  await expect(leg).toBeVisible();
  // repliée : pictos et nombres sur une ligne, à moitié de la largeur au plus
  const st = (await page.locator('#stage').boundingBox())!, lb = (await leg.boundingBox())!;
  expect(lb.width).toBeLessThan(st.width * .6);
  await expect(leg.locator('.lgt').first()).not.toBeInViewport();
  await leg.click();
  await expect(leg).toHaveAttribute('aria-expanded', 'true');
  await expect(leg.locator('.lgt').first()).toBeVisible();
  expect(errs).toEqual([]);
  await ctx.close();
});

test('une pièce isolée supprimée part avec sa façade ; une façade vide se supprime', async ({ page }) => {
  const errs = erreurs(page);
  await page.goto('/');
  await page.click('[data-begin]');
  await page.click('.how [data-start].p');
  await page.locator('#tools [data-tool=draw][aria-pressed=true]').waitFor();
  const rect = async (x: number) => { await page.mouse.move(x, 250); await page.mouse.down(); await page.mouse.move(x + 200, 400, { steps: 6 }); await page.mouse.up(); };
  await rect(250); await page.click('[data-rq=sejour]');
  await page.click('#tools [data-tool=draw]'); await rect(650); await page.click('[data-rq=cuisine]');
  await page.click('#tools [data-tool=select]');
  await page.mouse.click(350, 330); await page.keyboard.press('Delete');
  await expect(page.locator('#plan')).toHaveAttribute('aria-label', /1 pièce/);
  // plus rien n'est dessiné à la place du séjour : un clic sur son ancien mur ne trouve pas de façade
  await page.mouse.click(350, 242);
  await expect(page.locator('#sc')).not.toContainText('mur de façade');
  await page.mouse.click(750, 330); await page.keyboard.press('Delete');
  await expect(page.locator('.facn')).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('un côté épaissi suit sa pièce quand on la déplace', async ({ page }) => {
  const errs = erreurs(page);
  await page.goto('/');
  await page.click('[data-begin]');
  await page.click('.how [data-start].p');
  await page.locator('#tools [data-tool=draw][aria-pressed=true]').waitFor();
  await page.mouse.move(300, 250); await page.mouse.down(); await page.mouse.move(600, 450, { steps: 6 }); await page.mouse.up();
  await page.click('[data-rq=sejour]');
  await page.click('#tools [data-tool=select]');
  await page.keyboard.press('Escape');
  const bb = (await page.locator('[data-room]').first().boundingBox())!;
  // côté gauche à 50 cm
  await page.mouse.click(bb.x - 4, bb.y + bb.height / 2);
  await page.locator('[data-sf=t]').fill('50'); await page.locator('[data-sf=t]').press('Enter'); await page.click('#fmenu [data-echoix="0"]');
  await expect(page.locator('#toast')).toContainText('Mur à 50 cm · les mesures des pièces ne changent pas');
  await page.keyboard.press('Escape');
  // on déplace la pièce de 150 px vers la droite
  const c = [bb.x + bb.width / 2, bb.y + bb.height / 2];
  await page.mouse.click(c[0], c[1]);
  await page.mouse.move(c[0], c[1]); await page.mouse.down(); await page.mouse.move(c[0] + 150, c[1], { steps: 10 }); await page.mouse.up();
  await expect(page.locator('#toast')).toContainText('Pièce déplacée');
  await page.keyboard.press('Escape');
  // le mur épais est toujours collé au côté gauche de la pièce, plus rien à l'ancienne place
  const nb = (await page.locator('[data-room]').first().boundingBox())!;
  const T = '[data-sf=t], [data-wf=t]';
  await page.mouse.click(bb.x - 4, bb.y + bb.height / 2);
  await expect(page.locator(T)).toHaveCount(0);
  await page.mouse.click(nb.x - 4, nb.y + nb.height / 2);
  await expect(page.locator(T)).toHaveValue('50');
  expect(errs).toEqual([]);
});

test('ouverture sans fenêtre : un trou dans le mur, sans menuiserie ni vitrage', async ({ page }) => {
  const errs = erreurs(page);
  await page.goto('/');
  await page.click('[data-begin]');
  await page.click('.how [data-start].p');
  await page.locator('#tools [data-tool=draw][aria-pressed=true]').waitFor();
  await page.mouse.move(300, 250); await page.mouse.down(); await page.mouse.move(600, 450, { steps: 6 }); await page.mouse.up();
  await page.click('[data-rq=sejour]');
  await page.click('#tools [data-tool=win]');
  await page.click('[data-okpick=trou]');
  const b = (await page.locator('#plan [data-room]').first().boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + 3);
  await page.locator('#plan [data-open]').first().waitFor();
  await page.click('#tools [data-tool=select]');
  await page.locator('#plan [data-open]').first().click();
  await expect(page.locator('#sc')).toContainText('Ouverture sans fenêtre');
  for (const ou of ['#sc', '#fmenu']) {
    await expect(page.locator(ou)).not.toContainText('Vitrage');
    await expect(page.locator(ou)).not.toContainText('Menuiserie');
  }
  await expect(page.locator('#fmenu [data-odel]')).toContainText('cette ouverture');
  await vers(page, 'maison');
  await page.locator('canvas').first().waitFor();
  await page.waitForTimeout(800);
  expect(errs).toEqual([]);
});

test('tirer un côté vers une pièce voisine : il s\'y colle, et la fusion est proposée', async ({ page }) => {
  const errs = erreurs(page);
  await page.goto('/');
  await page.click('[data-begin]');
  await page.click('.how [data-start].p');
  await page.locator('#tools [data-tool=draw][aria-pressed=true]').waitFor();
  const rect = async (x0: number, y0: number, x1: number, y1: number, q: string) => { await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x1, y1, { steps: 6 }); await page.mouse.up(); await page.click(`[data-rq=${q}]`); };
  await rect(300, 200, 600, 330, 'sdb');
  await page.click('#tools [data-tool=draw]'); await rect(300, 360, 650, 560, 'chambre');
  await page.click('#tools [data-tool=select]'); await page.keyboard.press('Escape');
  const bb = (await page.locator('#plan [data-room]').first().boundingBox())!;
  const y = bb.y + bb.height + 8;
  // on tire un peu trop loin : l'aimant ramène le côté sur le bord de la chambre
  await page.mouse.move(450, y); await page.mouse.down(); await page.mouse.move(450, y + 36, { steps: 12 }); await page.mouse.up();
  await expect(page.locator('#toast')).toContainText('Mur collé à « Chambre »');
  await page.keyboard.press('Escape');
  await page.mouse.click(450, bb.y + 40);
  await page.locator('[data-rmerge]').click();
  await expect(page.locator('#plan')).toHaveAttribute('aria-label', /1 pièce/);
  expect(errs).toEqual([]);
});
