import { expect, test, type Page } from '@playwright/test';
import { erreurs } from './outils';

// Demande d'Oscar du 25 décembre : changer la valeur d'une cote posée étire l'espace mesuré, sans toucher au reste.
const maison = async (page: Page, rooms: any[], walls: any[]) => {
  await page.goto('/?m=local'); await expect(page.locator('#plan')).toBeVisible();
  await page.evaluate(async ([rooms, walls]) => {
    const db = await new Promise<IDBDatabase>((ok, ko) => { const r = indexedDB.open('ma-reno'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
    const tx = db.transaction('docs', 'readwrite'), s = tx.objectStore('docs');
    s.put({ id: 'l1', n: 'Rez-de-chaussée', h: 2.5, o: 0, ground: true, ext: .6, int: .1 }, 'house/local/levels/l1');
    rooms.forEach((r: any, i: number) => s.put({ lvl: 'l1', type: 'autre', cond: 'garde', rk: i + 1, dr: 1, ...r }, 'house/local/rooms/' + r.id));
    walls.forEach((w: any) => s.put({ lvl: 'l1', k: 'porteur', t: .6, cal: -1, ...w }, 'house/local/walls/' + w.id));
    await new Promise((ok) => (tx.oncomplete = ok)); localStorage.setItem('mareno.local', '1');
  }, [rooms, walls]);
  await page.reload(); await expect(page.locator('#plan [data-room]').first()).toBeVisible();
};
/** Un point du plan, en mètres, à l'écran. */
const ecran = (page: Page, x: number, y: number) => page.evaluate(([x, y]) => { const m = (document.querySelector('#plan') as any).getScreenCTM(); return [x * m.a + m.e, y * m.d + m.f]; }, [x, y]);
const clic = async (page: Page, x: number, y: number) => { const [a, b] = await ecran(page, x, y); await page.mouse.move(a, b, { steps: 2 }); await page.mouse.click(a, b); };
const poser = async (page: Page, x0: number, x1: number, y: number) => { await page.locator('#plan').focus(); await page.keyboard.press('k'); await clic(page, x0, y); await clic(page, x1, y); await clic(page, (x0 + x1) / 2, y); };
const vue = async (page: Page, n: string) => { if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/${n}.png` }); };
const champ = (page: Page) => page.locator('#fmenu [data-clen]');
const libre = { id: 'g', a: [-3, 3], b: [-3, 0] }, haut = { id: 'h', a: [-3, 0], b: [-.6, 0] }, sejour = { id: 'r', n: 'Séjour', x: 0, y: -2, w: 5, d: 6 };

test('espace pas encore fermé : la cote passe de 240 à 300, le mur libre bouge seul, Ctrl+Z remet tout', async ({ page }) => {
  const errs = erreurs(page); await maison(page, [sejour], [libre, haut]);
  await poser(page, -3, -.6, 1.5); await expect(champ(page)).toHaveValue('240'); await vue(page, '1-posee');
  await expect(page.locator('#fmenu')).not.toContainText('Le mur qui bouge'); await expect(page.locator('#fmenu [data-annotdel]')).toHaveText('Supprimer cette cote');
  // des chiffres tapés tout de suite vont dans la cote
  await page.keyboard.type('300'); await expect(champ(page)).toHaveValue('300'); await page.keyboard.press('Enter');
  // toujours des propositions numérotées : rien ne bouge avant d'avoir choisi
  const Q = page.locator('#fmenu [data-cchoix]'); await expect(Q.first()).toContainText('Bouger le mur de gauche'); await expect(Q.first()).toContainText('Aucune autre cote ne change'); await expect(Q.last()).toContainText('Garder 240'); await vue(page, '1b-propositions');
  await expect(champ(page)).toHaveValue('240'); await Q.first().click();
  await expect(page.locator('#toast')).toContainText('le mur de gauche a bougé de 60'); await expect(champ(page)).toHaveValue('300'); await vue(page, '2-etiree');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.locator('#plan [data-room]').first().click(); await expect(page.locator('[data-rf=w]')).toHaveValue('500');
  await page.locator('#plan').focus(); await page.keyboard.press('Control+z');
  // plus tard : un clic la choisit, un second ouvre sa valeur
  await clic(page, -1.2, 1.5); await expect(champ(page)).toHaveValue('240'); await clic(page, -1.2, 1.5); await expect(champ(page)).toBeFocused();
  await page.keyboard.type('200'); await page.keyboard.press('Enter'); await Q.first().click(); await expect(champ(page)).toHaveValue('200');
  // Suppr efface toujours la cote
  await page.keyboard.press('Delete'); await expect(champ(page)).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('entre deux pièces : rien ne bouge avant d\'avoir choisi, et le choix dit ce qui change', async ({ page }) => {
  const errs = erreurs(page);
  await maison(page, [{ id: 'g', n: 'Bureau', x: 0, y: 0, w: 3, d: 3 }, { id: 'm', n: 'Cuisine', x: 3, y: 0, w: 4.1, d: 3 }, { id: 'd', n: 'Chambre', x: 7, y: 0, w: 3.1, d: 3 }].map((r, i) => ({ ...r, x: [0, 3, 7.1][i] })), []);
  await poser(page, 3.1, 7.1, 2.4); await expect(champ(page)).toHaveValue('400'); await page.keyboard.type('450'); await page.keyboard.press('Enter');
  const Q = page.locator('#fmenu [data-cchoix]'), noms = page.locator('#plan [data-room]'), x = async () => (await noms.nth(0).boundingBox())!.x; await expect(Q).toHaveCount(5); await vue(page, '3-choix');
  // même présentation que les écarts : numéro, croquis, ce qui change
  await expect(page.locator('#fmenu .fm-pr .fm-no')).toHaveText(['1', '2', '3', '4', '5']); await expect(page.locator('#fmenu .fm-pr .fm-cr')).toHaveCount(5);
  await expect(Q.nth(0)).toContainText('Décaler tous les murs à droite'); await expect(Q.nth(0)).toContainText('Aucune autre cote ne change'); await expect(Q.nth(1)).toContainText('Décaler tous les murs à gauche');
  await expect(Q.filter({ hasText: 'Bouger le mur de gauche' })).toContainText('« Bureau » : largeur 300 → 250');
  // toutes les réponses en vue d'un coup, sans défiler
  const c = await page.locator('#fmenu .fm-c').evaluate((e) => e.scrollHeight - e.clientHeight); expect(c).toBeLessThan(2);
  // survoler montre le résultat, sans rien changer
  await Q.nth(0).hover(); await expect(page.locator('#plan')).toHaveAttribute('data-apercu', '1'); const x1 = await x(); await vue(page, '3b-apercu');
  await page.mouse.move(300, 800); await expect(page.locator('#plan[data-apercu]')).toHaveCount(0); expect(x1 - await x()).toBeGreaterThan(10); await expect(Q).toHaveCount(5);
  await Q.last().click(); await expect(Q).toHaveCount(0); await expect(champ(page)).toHaveValue('400');
  await champ(page).fill('450'); await champ(page).press('Enter'); await Q.nth(0).click(); await expect(champ(page)).toHaveValue('450'); await expect(page.locator('#toast')).toContainText('tous les murs à droite ont bougé de 50'); await vue(page, '4-decalee');
  expect(errs).toEqual([]);
});

test('entre deux entrées, murs épais tracés : chaque mur peut toujours bouger seul, ou la fenêtre dit pourquoi non', async ({ page }) => {
  // demande d'Oscar, 25 décembre, 18 h 46 : cuisine de 517 entre deux entrées, « pousser le mur de gauche ou de droite »
  const p = { type: 'autre', col: 1, d: 6.47, y: 0 };
  await maison(page, [{ ...p, id: 'g', n: 'Entrée', x: 0, y: -.17, w: 1.8, d: 6.64 }, { ...p, id: 'm', n: 'Cuisine', x: 2.4, w: 5.17 }, { ...p, id: 'd', n: 'Couloir', x: 8.17, y: -.08, w: 1.59, d: 6.55 }],
    [{ id: 'c1', a: [2.1, -.17], b: [2.1, 6.47], cal: 0 }, { id: 'c2', a: [7.87, -.08], b: [7.87, 6.47], cal: 0 }]);
  await poser(page, 2.4, 7.57, 3); await expect(champ(page)).toHaveValue('517'); await page.keyboard.type('600'); await page.keyboard.press('Enter');
  const Q = page.locator('#fmenu [data-cchoix]'); await expect(Q).toHaveCount(5); await expect(Q.nth(0)).toContainText('Aucune autre cote ne change');
  await expect(Q.filter({ hasText: 'Bouger le mur de gauche' })).toContainText('« Entrée » : largeur 180 → 97'); await expect(Q.filter({ hasText: 'Bouger le mur de droite' })).toContainText('« Couloir » : largeur 159 → 76'); await vue(page, '6-un-seul-mur');
  await Q.last().click(); await champ(page).fill('660'); await champ(page).press('Enter'); await expect(Q).toHaveCount(4);
  await expect(page.locator('#fmenu .fm-pr.non')).toHaveText(/Bouger le mur de droite\s*Impossible\. .*la pièce «\sCouloir\s»/); await vue(page, '7-impossible');
  await champ(page).fill('600'); await champ(page).press('Enter'); await Q.filter({ hasText: 'Bouger le mur de droite' }).click(); await expect(champ(page)).toHaveValue('600'); await expect(page.locator('#toast')).toContainText('le mur de droite a bougé de 83'); await vue(page, '8-cloison');
});

test('une pièce à cheval sur la ligne est annoncée avant de choisir', async ({ page }) => {
  await maison(page, [{ id: 'g', n: 'Bureau', x: 0, y: 0, w: 3, d: 3 }, { id: 'm', n: 'Cuisine', x: 3, y: 0, w: 4.1, d: 3 }, { id: 'd', n: 'Chambre', x: 7.1, y: 0, w: 3.1, d: 3 }, { id: 'h', n: 'Salon', x: 0, y: 3, w: 10.2, d: 3 }], []);
  await poser(page, 3.1, 7.1, 2.4); await expect(champ(page)).toHaveValue('400'); await page.keyboard.type('420'); await page.keyboard.press('Enter');
  await expect(page.locator('#fmenu [data-cchoix]', { hasText: 'Décaler tous les murs à droite' })).toContainText('« Salon » : largeur 1 020 → 1 040'); await expect(page.locator('#fmenu [data-cchoix]').first()).toContainText('Crée un décroché'); await vue(page, '5-annonce');
});

test('avec l\'outil Cote, cliquer une valeur déjà posée la choisit au lieu d\'en commencer une autre', async ({ page }) => {
  await maison(page, [sejour], [libre, haut]); await poser(page, -3, -.6, 1.5); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.keyboard.press('k');
  const [x, y] = await ecran(page, -1.8, 1.5); await page.mouse.click(x, y - 6);
  await expect(champ(page)).toHaveValue('240'); await expect(page.locator('#tools [data-tool=select]')).toHaveAttribute('aria-pressed', 'true');
});
