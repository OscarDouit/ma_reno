import type { Page } from '@playwright/test';
import { test, expect } from './base-simulee';
import { allume, erreurs, etapeDossier, menu, piece as choisirPiece, planSeul, vers } from './outils';

// Audit de la navigation sur ordinateur (passe 5), étape 1 : supprimer les pièges.

const onglet = vers;
const haut = (page: Page) => page.locator('#sheet').evaluate((e) => e.scrollTop);

/** Maison de l'appareil, remplie avec la maison d'exemple, rouverte sur le Plan. */
async function maison(page: Page) {
  await page.goto('/?m=local&debug'); await page.locator('.how').waitFor();
  await page.evaluate(() => (window as any).__app.nav.loadSample());
  await page.waitForTimeout(1500);
  await expect(page.locator('#svst')).toHaveAttribute('data-st', 'ok', { timeout: 20_000 });
  await page.waitForTimeout(800);
  await page.goto('/?m=local#plan'); await planSeul(page).waitFor();
}
/** Première maison, vide, comme quelqu'un qui découvre l'application. */
async function commencer(page: Page) { await page.goto('/'); await page.click('[data-begin]'); await page.locator('.how').waitFor(); }
async function piece(page: Page, l: string, p: string) {
  // « Commencer le dessin » pose le focus sur l'outil Pièce un instant plus tard : on attend que ce soit fait
  const outil = page.locator('#tools [data-tool=draw]');
  if (await page.locator('#plan [data-room]').count() === 0) await expect(outil).toBeFocused();
  await page.locator('#plan').focus(); await page.keyboard.press('a');
  await page.fill('#dimpop [name=w]', l); await page.fill('#dimpop [name=d]', p); await page.click('#dimpop [type=submit]');
  await page.locator('#rqpop [data-rq]').first().click(); await expect(page.locator('#rqpop')).toHaveCount(0);
}

test('NO1 : la toiture se quitte au premier clic, par la croix ou avec Échap', async ({ page }) => {
  const errs = erreurs(page); await maison(page);
  const toit = page.locator('#sc h2', { hasText: /^Toiture$/ }), plan = planSeul(page);
  const entrer = async () => { await menu(page, '#tools [data-roofed]'); await expect(toit).toBeVisible(); };
  await entrer();
  await menu(page, '#tools [data-lvl=l1]');
  await expect(plan).toContainText('Rez-de-chaussée'); await expect(toit).toHaveCount(0);
  await expect(page.locator('#tools [data-lvlmenu]')).not.toContainText('Toit');
  await expect(page.locator('#plan')).toContainText('Séjour');
  await entrer(); await page.click('#sc > .back'); await expect(plan).toBeVisible();
  // un toit choisi : le premier Échap le lâche, le second sort
  await entrer(); await page.locator('#sc [data-rsel]').first().click(); await expect(page.locator('#sc [data-rsn]')).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.locator('#sc [data-rsn]')).toHaveCount(0); await expect(toit).toBeVisible();
  await page.keyboard.press('Escape'); await expect(plan).toBeVisible();
  expect(errs).toEqual([]);
});

test('NO2 : « Plans en PDF » et « Raccourcis » répondent avec un calque ou la toiture ouverts', async ({ page }) => {
  await maison(page);
  for (const reste of ['[data-layer=elec]', '[data-layer=plomb]', '[data-roofed]']) {
    await onglet(page, 'plan'); await menu(page, `#tools ${reste}`); await onglet(page, 'budget');
    await page.click('#haide'); await page.click('[data-bv=touches]');
    const d = page.getByRole('dialog', { name: 'Raccourcis clavier et souris' });
    await expect(d).toBeVisible(); await expect(allume(page)).toHaveText('Budget');
    await page.keyboard.press('Escape'); await expect(d).toHaveCount(0); await expect(allume(page)).toHaveText('Budget');
    await page.click('#hmenu'); await page.click('[data-hm=pdf]');
    await expect(page.locator('#sc h2', { hasText: 'Plans en PDF' })).toBeVisible(); await expect(page.locator('#sc [data-pdf]')).toBeVisible();
    if (reste !== '[data-roofed]') { await onglet(page, 'plan'); await menu(page, '#tools [data-layer=archi]'); }
  }
  // la touche « ? », mais pas dans un champ
  await onglet(page, 'planning'); await page.keyboard.press('?');
  await expect(page.locator('dialog.raccourcis')).toBeVisible(); await page.click('[data-raccfin]');
  await expect(page.locator('dialog.raccourcis')).toHaveCount(0);
  await page.locator('#sc [data-new]').first().click(); await expect(page.locator('#t4-t')).toBeFocused(); await page.keyboard.press('?');
  await expect(page.locator('dialog.raccourcis')).toHaveCount(0); await expect(page.locator('#t4-t')).toHaveValue('?');
});

for (const [quoi, bouton, titre] of [['Situer la maison', '[data-gosite]', 'Situation et cadastre'], ['Dessiner la toiture', '[data-roofgo]', 'Toiture']]) {
  test(`NO3 : « ${quoi} » ramène au Dossier, à la même étape`, async ({ page }) => {
    await maison(page); await onglet(page, 'dossier');
    if (titre === 'Toiture') { await etapeDossier(page, 'rep'); await page.click('[data-dpq="toit:oui"]'); }
    await etapeDossier(page, 'plan');
    const b = page.locator(`#sc ${bouton}`).first(); await b.waitFor(); await page.waitForTimeout(800);
    await b.scrollIntoViewIfNeeded(); await page.waitForTimeout(200);
    const y = (await b.boundingBox())!.y;
    await b.click();
    const fil = page.locator('#sc .crumb'); await expect(fil).toContainText('Autorisations'); await expect(fil).toContainText(titre);
    await fil.locator('[data-back]').click();
    await expect(page.locator('#sc .dosc')).toBeVisible(); await expect(allume(page)).toHaveText('Autorisations'); await expect.poll(() => new URL(page.url()).hash).toMatch(/^#dossier(\/\d+)?$/);
    await expect.poll(async () => Math.abs((await b.boundingBox())!.y - y)).toBeLessThan(6);
    await expect(b).toBeFocused();
  });
}
test('NO3 : depuis « Plans en PDF », la situation y ramène comme avant', async ({ page }) => {
  await maison(page); await onglet(page, 'plan'); await page.click('#hmenu'); await page.click('[data-hm=pdf]'); await page.locator('#sc [data-gosite]').click();
  await expect(page.locator('#sc .back')).toHaveText('Plans en PDF'); await page.click('#sc .back');
  await expect(page.locator('#sc [data-pdf]')).toBeVisible();
});

test('NO5 : « Continuer » rouvre l\'onglet, le niveau et la fiche', async ({ page }) => {
  await maison(page);
  const quitter = async () => { await page.click('#homeb'); await page.locator('.hcard[data-id=local]').waitFor(); };
  const continuer = page.locator('.hcard[data-id=local] .hgo [data-open]');
  await onglet(page, 'budget'); await quitter();
  await expect(continuer).toHaveText('Continuer · Budget'); await continuer.click();
  await expect(page.locator('#sc .t4bu')).toBeVisible(); await expect(allume(page)).toHaveText('Budget');
  // une pièce à l'étage
  await onglet(page, 'plan'); await menu(page, '#tools [data-lvl=l2]'); await choisirPiece(page, 'r-sdb'); await quitter();
  await expect(continuer).toHaveText('Continuer · Salle de bain'); await continuer.click();
  await expect(page.locator('#r-n')).toHaveValue('Salle de bain'); await expect(page.locator('#plan')).toContainText('Palier');
  // une tâche ouverte depuis le planning : « Précédent » la ferme
  await onglet(page, 'planning'); await page.locator('#sc [data-task]').first().click();
  const t = await page.locator('#e-t').inputValue(); await quitter(); await continuer.click();
  await expect(page.locator('#e-t')).toHaveValue(t); await expect(allume(page)).toHaveText('Calendrier');
  await page.goBack(); await expect(page.locator('#e-t')).toHaveCount(0); await expect(allume(page)).toHaveText('Calendrier');
});

test('NO6 : première session, recharger garde la maison et « Précédent » ramène à l\'accueil', async ({ page }) => {
  await commencer(page); expect(new URL(page.url()).search).toBe('?m=local');
  await page.reload(); await expect(page.locator('.how')).toBeVisible();
  // en changeant de maison, l'application recharge la page elle-même : Playwright y voit parfois une navigation interrompue
  // (« ERR_ABORTED »). On passe donc par l'historique de la page, et c'est l'écran obtenu qui compte.
  const historique = (n: number) => page.evaluate((x) => { setTimeout(() => history.go(x)); }, n);
  await historique(-1); await expect(page.locator('[data-begin]')).toBeVisible(); // rien de dessiné : le premier écran
  expect(new URL(page.url()).search).toBe('');
  await historique(1); await expect(page.locator('.how')).toBeVisible();
  expect(new URL(page.url()).search).toBe('?m=local');
  await page.click('[data-start]'); await piece(page, '500', '400');
  await expect(page.locator('#svst')).toHaveAttribute('data-st', 'ok'); await page.waitForTimeout(500);
  // depuis NO4, la pièce restée ouverte l'est encore après le rechargement
  const nom = await page.locator('#r-n').inputValue();
  await page.reload(); await expect(page.locator('#r-n')).toHaveValue(nom);
  await page.goBack(); await expect(planSeul(page)).toBeVisible(); await expect(page.locator('#plan [data-room]')).toHaveCount(1);
  while (new URL(page.url()).search) await page.goBack();
  await expect(page.locator('.hcard[data-id=local]')).toBeVisible();
});

/* Refonte : le guide est un bandeau en haut du plan (et de la 3D). Dans « Travaux », il ne reste que pour la dernière étape. */
test('NO9 : le guide de départ, en bandeau en haut du plan, jusqu\'à la première tâche', async ({ page }) => {
  await commencer(page); const l = page.locator('#stage > .gpas'); await expect(l).toHaveCount(0); await page.click('[data-start]');
  await expect(l).toContainText('Tracez une première pièce'); await expect(l.locator('.gpi')).toHaveText('1'); await expect(l).toContainText('sur 5');
  await piece(page, '500', '400'); await expect(l).toContainText('Tracez la pièce voisine'); await expect(page.locator('#sc .gpas')).toHaveCount(0);
  // il ne recouvre ni les boutons du haut, ni la fiche
  const R = async (q: string) => (await page.locator(q).first().boundingBox())!, g = await R('#stage > .gpas'), f = await R('#sheet'), h = await R('#tools .tz-top > :last-child');
  expect(g.x + g.width).toBeLessThanOrEqual(f.x); expect(g.x >= h.x + h.width || g.y >= h.y + h.height).toBe(true);
  await piece(page, '300', '400'); await expect(l).toContainText('Posez une porte');
  // le bandeau mène à l'outil, même si un calque est resté ouvert
  await menu(page, '#tools [data-layer=elec]'); await l.locator('.gpn').click();
  await expect(page.locator('#tools [data-tool=door]')).toHaveAttribute('aria-pressed', 'true');
  await onglet(page, 'budget'); await expect(page.locator('.gpas')).toHaveCount(0); await onglet(page, 'plan');
  await page.locator('#plan [data-room]').first().click(); await page.click('#fmenu [data-fmd=plus] > summary'); await page.click('#fmenu [data-fmd=poser] summary'); await page.click('#fmenu [data-kbpose=door]'); await page.click('#dimpop [type=submit]');
  await expect(l).toContainText('Dessinez ce qui va changer'); await l.getByRole('button', { name: 'Passer à « Après travaux »' }).click(); await expect(page.locator('#deux [data-phase=projet]')).toHaveAttribute('aria-pressed', 'true');
  // regarder « Après travaux » ne valide pas l'étape : il faut y dessiner quelque chose
  await expect(l.locator('.gpi')).toHaveText('4'); await expect(l).toContainText('Une pièce à créer, un mur à démolir…'); await expect(l.locator('.gpb')).toHaveCount(0);
  await piece(page, '200', '300'); await expect(l.locator('.gpi')).toHaveText('5'); await expect(l).toContainText('Notez vos travaux');
  // en 3D, il laisse sa place à la fiche d'une pièce
  await onglet(page, 'maison'); await expect(l).toContainText('Notez vos travaux', { timeout: 20_000 });
  await expect(page.locator('#sc h2')).toBeVisible(); // la fiche de la dernière pièce est ouverte
  await expect.poll(async () => { const g3 = await R('#stage > .gpas'), f3 = await R('#sheet'); return g3.x + g3.width - f3.x; }).toBeLessThanOrEqual(-8);
  await onglet(page, 'budget'); await expect(page.locator('.gpas')).toHaveCount(0);
  await onglet(page, 'planning'); const t = page.locator('#sc .gpas'); await expect(t).toContainText('Notez vos travaux');
  await t.getByRole('button', { name: 'Ajouter une tâche' }).click(); await expect(page.locator('.t4f h2')).toHaveText('Nouvelle tâche'); // la même fiche que « Ajouter une tâche »
  await page.locator('#t4-t').fill('Refaire le tableau'); await page.keyboard.press('Enter');
  await expect(page.locator('#sc [data-task]', { hasText: 'Refaire le tableau' }).first()).toBeVisible(); await expect(page.locator('.gpas')).toHaveCount(0);
});
test('NO9 : « Fermer le guide » le retire partout', async ({ page }) => {
  await commencer(page); await page.click('[data-start]'); await piece(page, '500', '400');
  await page.click('#stage > .gpas [data-stepshide]'); await expect(page.locator('.gpas')).toHaveCount(0);
  await onglet(page, 'chantier'); await expect(page.locator('.gpas')).toHaveCount(0); await onglet(page, 'plan'); await expect(page.locator('.gpas')).toHaveCount(0);
});

for (const l of [1024, 1440, 1920]) test(`NO13 : la fiche de tâche est alignée, à ${l} px`, async ({ page }) => {
  await page.setViewportSize({ width: l, height: 900 }); await maison(page);
  await onglet(page, 'planning'); await page.locator('#sc [data-task]').first().click(); await page.locator('#e-t').waitFor();
  const bords = await page.locator('.t4f > :not(.t4fh), .t4fh').evaluateAll((L) => L.filter((e) => (e as HTMLElement).offsetWidth).map((e) => [Math.round(e.getBoundingClientRect().left), e.className + ' ' + e.textContent!.trim().slice(0, 30)] as const));
  expect(bords.length).toBeGreaterThan(3); expect(bords.filter(([g]) => Math.abs(g - bords[0][0]) > 2)).toEqual([]);
  if (l < 1180) return; // fenêtre étroite : la fiche passe devant la liste
  // la fiche est à droite de la liste, sans la recouvrir
  const p = (await page.locator('.wpage.t4').boundingBox())!, f = (await page.locator('.t4f').boundingBox())!; expect(f.x).toBeGreaterThanOrEqual(p.x + p.width - 1); expect(f.x + f.width).toBeLessThanOrEqual(l + 1);
});
