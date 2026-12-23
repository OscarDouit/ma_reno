import type { Page } from '@playwright/test';
import { test, expect } from './base-simulee';
import { erreurs, exemple } from './outils';

// Lot 3A (audit passe 4) : ouvertures et saisie du plan.

type Boite = { x: number; y: number; width: number; height: number };
const forme = (page: Page, n: string) => page.locator('#plan [data-room]', { hasText: n }).locator('rect').first();
const boite = async (page: Page, n: string) => (await forme(page, n).boundingBox())!;
const centre = (b: Boite) => [b.x + b.width / 2, b.y + b.height / 2] as const;
const msg = (page: Page) => page.locator('#toast.on #tmsg');
async function plan(page: Page) {
  await exemple(page);
  await page.click('nav [data-go=plan]');
  await expect(forme(page, 'Bureau')).toBeVisible();
}
const choisir = async (page: Page, n: string) => {
  await page.mouse.click(...centre(await boite(page, n)));
  await expect(page.locator('#r-n')).toHaveValue(n);
};
async function tirer(page: Page, x0: number, y0: number, x1: number, y1: number, fin = true) {
  await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x1, y1, { steps: 6 });
  if (fin) await page.mouse.up();
}
/** Milieu de chaque ouverture à l'écran. */
const ouvertures = (page: Page) => page.locator('#plan').evaluate((p) => Object.fromEntries([...p.querySelectorAll('[data-open]')].map((e) => { const r = e.firstElementChild!.getBoundingClientRect(); return [e.getAttribute('data-open')!, [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]]; })));
/** Ouvertures posées sur le contour d'une pièce, à 25 px près. */
const surLeMur = (O: Record<string, number[]>, b: Boite) => Object.keys(O).filter((k) => {
  const [x, y] = O[k], t = 25, dx = Math.min(Math.abs(x - b.x), Math.abs(x - b.x - b.width)), dy = Math.min(Math.abs(y - b.y), Math.abs(y - b.y - b.height));
  return x > b.x - t && x < b.x + b.width + t && y > b.y - t && y < b.y + b.height + t && Math.min(dx, dy) < t;
});
const dedans = (O: Record<string, number[]>, b: Boite, L: string[]) => L.filter((k) => surLeMur(O, b).includes(k));

test.describe('Q12 : les ouvertures suivent leur pièce', () => {
  test('déplacer, agrandir, une flèche, une cote : un seul Ctrl+Z remet tout', async ({ page }) => {
    const errs = erreurs(page);
    await plan(page);
    await choisir(page, 'Bureau');
    const O0 = await ouvertures(page), b0 = await boite(page, 'Bureau'), M = surLeMur(O0, b0);
    expect(M.length).toBeGreaterThan(1);
    // glisser : elles suivent déjà pendant le geste
    const [x, y] = centre(b0);
    await tirer(page, x, y, x - 90, y, false);
    const vif = await ouvertures(page), partis = M.filter((k) => vif[k][0] !== O0[k][0] || vif[k][1] !== O0[k][1]);
    expect(partis.length).toBeGreaterThan(0);
    await page.mouse.up();
    const b1 = await boite(page, 'Bureau'), O1 = await ouvertures(page);
    for (const k of partis) { expect(Math.abs(O1[k][0] - O0[k][0] - (b1.x - b0.x)), k).toBeLessThan(3); expect(Math.abs(O1[k][1] - O0[k][1] - (b1.y - b0.y)), k).toBeLessThan(3); }
    // les autres restent sur leur mur (à l'épaisseur près : un mur intérieur peut devenir une façade)
    for (const k of Object.keys(O0).filter((z) => !partis.includes(z))) expect(Math.hypot(O1[k][0] - O0[k][0], O1[k][1] - O0[k][1]), k).toBeLessThan(15);
    await expect(msg(page)).toHaveText(/^Pièce déplacée · \d portes? restent? sur le mur/);
    // puis agrandie par la gauche : la fenêtre du mur de gauche part avec lui
    const g = partis.find((k) => Math.abs(O1[k][0] - b1.x) < 25)!;
    await tirer(page, b1.x, b1.y + b1.height / 2, b1.x - 50, b1.y + b1.height / 2);
    const O2 = await ouvertures(page), b2 = await boite(page, 'Bureau');
    expect(b2.width).toBeGreaterThan(b1.width + 30);
    expect(dedans(O2, b2, partis)).toEqual(partis);
    expect(Math.abs(O2[g][0] - O1[g][0] - (b2.x - b1.x))).toBeLessThan(3);
    await page.keyboard.press('Control+z');
    expect(await ouvertures(page)).toEqual(O1);
    await page.keyboard.press('Control+z');
    expect(await ouvertures(page)).toEqual(O0);
    await expect(page.locator('#hundo')).toBeDisabled();
    // flèches, puis cote au clavier
    await choisir(page, 'Bureau');
    await page.keyboard.press('Shift+ArrowDown');
    expect(dedans(await ouvertures(page), await boite(page, 'Bureau'), partis)).toEqual(partis);
    await page.keyboard.press('Control+z');
    expect(await ouvertures(page)).toEqual(O0);
    await choisir(page, 'Bureau');
    await page.locator('[data-rf=d]').fill('420'); await page.keyboard.press('Enter');
    expect(dedans(await ouvertures(page), await boite(page, 'Bureau'), partis)).toEqual(partis);
    await page.locator('#hundo').click();
    expect(await ouvertures(page)).toEqual(O0);
    expect(errs).toEqual([]);
  });

  test('sur une voisine, puis « Coller contre » : elles suivent jusqu\'à la place finale', async ({ page }) => {
    await plan(page);
    await choisir(page, 'Bureau');
    const O0 = await ouvertures(page), b0 = await boite(page, 'Bureau'), [x, y] = centre(b0);
    await tirer(page, x, y, x - 120, y - 45);
    await page.click('#ovpop [data-ov=fix]');
    const O1 = await ouvertures(page), b1 = await boite(page, 'Bureau');
    const partis = Object.keys(O0).filter((k) => Math.hypot(O1[k][0] - O0[k][0], O1[k][1] - O0[k][1]) > 15);
    expect(partis.length).toBeGreaterThan(0);
    for (const k of partis) { expect(Math.abs(O1[k][0] - O0[k][0] - (b1.x - b0.x)), k).toBeLessThan(3); expect(Math.abs(O1[k][1] - O0[k][1] - (b1.y - b0.y)), k).toBeLessThan(3); }
    await page.keyboard.press('Control+z');
    expect(await ouvertures(page)).toEqual(O0);
    await expect(page.locator('#hundo')).toBeDisabled();
  });
});

/** Maison neuve, plan vide, prête à dessiner. */
async function neuve(page: Page) {
  await page.goto('/');
  await page.click('[data-begin]');
  await page.locator('[data-dimafter]').click();
  await expect(page.locator('#dimpop [name=w]')).toBeFocused();
}
const parCotes = async (page: Page, w: string, d: string) => {
  await page.locator('#dimpop [name=w]').fill(w); await page.locator('#dimpop [name=d]').fill(d);
  await page.keyboard.press('Enter');
  await expect(page.locator('#rqpop')).toBeVisible();
};

test('Q19 : travaux supposés, à confirmer avant le budget', async ({ page }) => {
  const errs = erreurs(page);
  await neuve(page);
  await parCotes(page, '400', '350');
  await page.keyboard.press('Escape');
  await expect(page.locator('.rplan [aria-pressed=true]')).toHaveCount(0);
  await expect(page.locator('[data-rplan=renover]')).toContainText('supposé');
  await page.locator('.rmore > summary').click();
  await expect(page.locator('[data-goqty]')).toContainText('à confirmer');
  await page.click('[data-goqty]');
  await expect(page.locator('#qsup')).toContainText('1 pièce supposée à rénover');
  await expect(page.locator('.qtot')).toContainText('provisoire');
  // reporter demande d'abord de confirmer
  await page.click('[data-qbud]');
  await expect(msg(page)).toContainText('confirmez-la');
  await expect(page.locator('[data-supok]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#qsup')).toHaveCount(0);
  await expect(page.locator('.qtot')).toContainText('selon vos choix');
  await page.click('[data-qbud]');
  await expect(msg(page)).toContainText('au budget');
  // la réponse est cochée dans la fiche
  await page.click('nav [data-go=plan]');
  await choisir(page, 'Pièce 1');
  await expect(page.locator('[data-rplan=renover]')).toHaveAttribute('aria-pressed', 'true');
  expect(errs).toEqual([]);
});
