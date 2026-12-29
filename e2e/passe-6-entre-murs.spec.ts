import { test, expect, type Page } from '@playwright/test';
import { erreurs, vers } from './outils';

// Demandes d'Oscar du 24 décembre : marges et « Centrer » sur tout mur, y compris un mur tracé seul ; cotes en direct quand on déplace un élément.

const fm = (p: Page, q: string) => p.locator(`#fmenu ${q}`);
/** Trois murs tracés en U, sans pièce, celui du bas bien plus long que l'espace entre les deux autres. */
async function murs(page: Page) {
  await page.goto('/'); await page.click('[data-begin]'); await page.click('.how [data-start].p');
  await page.locator('#tools [data-tool=draw][aria-pressed=true]').waitFor();
  for (const P of [[[350, 250], [350, 550]], [[550, 250], [550, 550]], [[350, 550], [680, 550]]]) {
    await page.click('#tools [data-tool=wall]');
    for (const [x, y] of P) { await page.mouse.move(x, y, { steps: 4 }); await page.mouse.click(x, y); }
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  }
  await expect(page.locator('#plan [data-wall]')).toHaveCount(3);
}
const val = async (p: Page, k: string) => +(await fm(p, `[data-of=${k}]`).inputValue());
const cotes = async (p: Page) => (await p.locator('#plan [data-ecart]').allTextContents()).map((s) => parseFloat(s.replace(/\s/g, '').replace(',', '.')) * (/cm/.test(s) ? 1 : 100));

for (const [outil, nom] of [['[data-tool=door]', 'porte'], ['[data-tool=win]', 'fenêtre'], ['[data-tool=door]', 'passage']]) {
  test(`${nom} sur un mur tracé seul : marges entre les deux murs voisins, centrer, et cotes en direct`, async ({ page }) => {
    const errs = erreurs(page); await murs(page);
    await page.click(`#tools ${outil}`); if (nom === 'passage') await fm(page, '[data-okpick=passage]').click();
    await page.mouse.move(430, 552); await page.mouse.click(430, 552);
    await expect(fm(page, '[data-of=dl]')).toBeVisible(); await expect(fm(page, '[data-of=pos]')).toHaveCount(0);
    await expect(fm(page, '')).toContainText('Entre les deux murs voisins');
    const libre = (await val(page, 'dl')) + (await val(page, 'dr'));
    await fm(page, '[data-ocenter]').click();
    await expect.poll(async () => Math.abs((await val(page, 'dl')) - (await val(page, 'dr')))).toBeLessThan(.2);
    await fm(page, '[data-ocorner=l]').click(); await expect(fm(page, '[data-of=dl]')).toHaveValue('0');
    await fm(page, '[data-of=dr]').fill('40'); await fm(page, '[data-of=dr]').press('Enter');
    await expect.poll(async () => Math.round((await val(page, 'dl')) + 40 - libre)).toBe(0);
    // glisser : les deux cotes restent affichées et suivent, leur somme ne change pas
    await page.keyboard.press('Escape'); await page.click('#tools [data-tool=select]');
    const o = (await page.locator('#plan [data-open]').first().boundingBox())!, x = o.x + o.width / 2, y = 552;
    await page.mouse.move(x, y); await page.mouse.down(); const vus: number[] = [];
    for (const dx of [-15, -30, -45]) {
      await page.mouse.move(x + dx, y, { steps: 3 }); const c = await cotes(page);
      expect(c).toHaveLength(2); expect(Math.abs(c[0] + c[1] - libre)).toBeLessThan(1.1); vus.push(c[0]);
    }
    expect(vus[0]).toBeGreaterThan(vus[1]); expect(vus[1]).toBeGreaterThan(vus[2]);
    await page.mouse.up(); await expect.poll(async () => Math.abs((await val(page, 'dl')) - vus[2])).toBeLessThan(.6);
    expect(errs).toEqual([]);
  });
}

test('escalier glissé : ses distances aux murs s\'affichent, puis disparaissent', async ({ page }) => {
  const errs = erreurs(page); await page.goto('/?m=exemple'); await vers(page, 'plan');
  const e = page.locator('#plan [data-item=i-ex0]'); await expect(e).toBeAttached(); await page.waitForTimeout(400);
  const b = (await e.boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.click(x, y); await expect(page.locator('#plan [data-ecart]')).toHaveCount(0);
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 150, y + 60, { steps: 8 });
  expect(await page.locator('#plan [data-ecart]').count()).toBeGreaterThan(1);
  await page.mouse.up(); await expect(page.locator('#plan [data-ecart]')).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('« Caler » suit l\'écran : à gauche et à droite sur les murs du haut et du bas, en haut et en bas sur les murs de côté', async ({ page }) => {
  const errs = erreurs(page); await page.goto('/'); await page.click('[data-begin]'); await page.click('.how [data-start].p');
  await page.locator('#tools [data-tool=draw][aria-pressed=true]').waitFor();
  await page.mouse.move(350, 250); await page.mouse.down(); await page.mouse.move(650, 550, { steps: 6 }); await page.mouse.up(); await page.click('[data-rq=sejour]');
  for (const [i, [x, y, sens]] of ([[500, 250, 'h'], [500, 550, 'h'], [350, 400, 'v'], [650, 400, 'v']] as const).entries()) {
    // une fenêtre : sa zone de clic est centrée, contrairement à celle d'une porte et de son battant
    await page.click('#tools [data-tool=win]'); await page.mouse.move(x, y); await page.mouse.click(x, y);
    await expect(page.locator('#plan [data-open]')).toHaveCount(i + 1);
    const [l, r] = sens === 'h' ? ['Caler à gauche', 'Caler à droite'] : ['Caler en haut', 'Caler en bas'];
    await expect(fm(page, '')).toContainText(sens === 'h' ? 'À gauche' : 'Au-dessus');
    const id = await page.locator('#plan [data-open]').evaluateAll((L) => L.map((e) => (e as SVGElement).dataset.open)), o = page.locator(`#plan [data-open="${id.at(-1)}"]`);
    const ou = async () => { const b = (await o.boundingBox())!; return sens === 'h' ? b.x + b.width / 2 : b.y + b.height / 2; };
    await fm(page, '').getByRole('button', { name: r }).click(); await expect(fm(page, '[data-of=dr]')).toHaveValue('0'); const fin = await ou();
    await fm(page, '').getByRole('button', { name: l }).click(); await expect(fm(page, '[data-of=dl]')).toHaveValue('0'); const debut = await ou();
    expect(fin - debut, `${x}, ${y}`).toBeGreaterThan(50);
  }
  expect(errs).toEqual([]);
});
