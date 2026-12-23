import { test, expect, type Browser, type Page } from '@playwright/test';
import { erreurs, exemple } from './outils';

// Lot 2A (audit passe 4) : gestes sûrs sur le plan. Q10 Échap, Q13 doigt, Q14 focus, Q11 annuler, Q55 vue stable.

type Boite = { x: number; y: number; width: number; height: number };
const forme = (page: Page, n: string) => page.locator('#plan [data-room]', { hasText: n }).locator('rect').first();
const boite = async (page: Page, n: string) => (await forme(page, n).boundingBox())!;
const centre = (b: Boite) => [b.x + b.width / 2, b.y + b.height / 2] as const;
/** Position de la pièce en mètres : ne dépend pas du cadrage. */
const place = (page: Page, n: string) => forme(page, n).evaluate((e) => ['x', 'y', 'width', 'height'].map((k) => +e.getAttribute(k)!));
const vue = (page: Page) => page.locator('#plan').getAttribute('viewBox');
const pieces = (page: Page) => page.locator('#plan [data-room]').count();
const msg = (page: Page) => page.locator('#toast.on #tmsg');
const surLePlan = (page: Page) => page.locator('#plan').focus();

async function plan(page: Page) {
  await exemple(page);
  await page.click('nav [data-go=plan]');
  await expect(forme(page, 'Bureau')).toBeVisible();
}
const choisir = async (page: Page, n: string) => {
  await page.mouse.click(...centre(await boite(page, n)));
  await expect(page.locator('#r-n')).toHaveValue(n);
};
/** Appuie et glisse, sans relâcher. */
async function tirer(page: Page, x0: number, y0: number, x1: number, y1: number) {
  await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x1, y1, { steps: 6 });
}
const repos = (page: Page) => page.waitForTimeout(350); // fin des transitions

/** Tablette tactile (iPad en paysage), et ses doigts. */
async function tablette(browser: Browser) {
  const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  const doigts = (type: string, p: [number, number][]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p.map(([x, y], id) => ({ x, y, id })) } as any);
  const glisse = async (x0: number, y0: number, x1: number, y1: number, fin = 'touchEnd') => {
    await doigts('touchStart', [[x0, y0]]);
    for (let i = 1; i <= 6; i++) await doigts('touchMove', [[x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6]]);
    if (fin) await doigts(fin, []);
  };
  await plan(page);
  return { page, doigts, glisse, toucher: async (n: string) => { await page.touchscreen.tap(...centre(await boite(page, n))); } };
}

test.describe('Q10 : Échap abandonne le geste', () => {
  test('déplacer, puis agrandir une pièce', async ({ page }) => {
    const errs = erreurs(page);
    await plan(page);
    await choisir(page, 'Terrasse');
    const avant = await place(page, 'Terrasse'), b = await boite(page, 'Terrasse'), [x, y] = centre(b);
    for (const [x0, y0] of [[x, y], [b.x + b.width, b.y + b.height]]) {
      await tirer(page, x0, y0, x0 + 60, y0 + 45);
      expect(await place(page, 'Terrasse')).not.toEqual(avant);
      await page.keyboard.press('Escape');
      expect(await place(page, 'Terrasse')).toEqual(avant);
      await page.mouse.move(x0 + 80, y0 + 60); await page.mouse.up();
      expect(await place(page, 'Terrasse')).toEqual(avant);
      await expect(page.locator('#r-n')).toHaveValue('Terrasse'); // toujours sélectionnée
      await expect(page.locator('#hundo')).toBeDisabled();
    }
    expect(errs).toEqual([]);
  });

  test('tracer une pièce : rien n\'est créé, l\'outil reste, un second Échap le quitte', async ({ page }) => {
    await plan(page);
    const n = await pieces(page), b = await boite(page, 'Terrasse');
    await page.click('#tools [data-tool=draw]');
    await tirer(page, b.x + b.width + 40, b.y + 10, b.x + b.width + 180, b.y + 90);
    await expect(page.locator('#plan [data-room]')).toHaveCount(n + 1);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(page.locator('#plan [data-room]')).toHaveCount(n);
    await expect(page.locator('#rqpop')).toHaveCount(0);
    await expect(page.locator('#tools [data-tool=draw]')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(page.locator('#tools [data-tool=draw]')).toHaveAttribute('aria-pressed', 'false');
  });

  test('mur, ouverture, escalier, tracé d\'un mur, cadre de sélection, déplacement de la vue', async ({ page }) => {
    const errs = erreurs(page);
    await plan(page);
    const etat = () => page.locator('#plan').evaluate((e) => [...e.querySelectorAll('[data-room] rect,[data-open],[data-item],[data-wall]')].map((x) => x.outerHTML.replace(/class="[^"]*"/g, '')).join('').length + '|' + e.querySelectorAll('[data-wall]').length);
    const essai = async (x0: number, y0: number, dx: number, dy: number, nom: string) => {
      await page.mouse.click(x0, y0); await page.mouse.move(x0, y0);
      const avant = await etat(), v = await vue(page), p = [await place(page, 'Séjour'), await place(page, 'Bureau')];
      await tirer(page, x0, y0, x0 + dx, y0 + dy);
      await page.keyboard.press('Escape'); await page.mouse.up();
      expect(await etat(), nom).toBe(avant); expect(await vue(page), nom).toBe(v);
      expect([await place(page, 'Séjour'), await place(page, 'Bureau')], nom).toEqual(p);
      await expect(page.locator('#hundo'), nom).toBeDisabled();
    };
    const s = await boite(page, 'Séjour');
    await essai(s.x + s.width * .2, s.y + s.height, 0, 40, 'mur entre deux pièces');
    const o = (await page.locator('#plan [data-open=o-ex0]').boundingBox())!;
    await essai(...centre(o), 40, 0, 'fenêtre');
    const e = (await page.locator('#plan [data-item=i-ex0]').boundingBox())!;
    await essai(...centre(e), 30, 30, 'escalier');
    await page.keyboard.press('Escape');
    await essai(s.x - 60, s.y + 40, 200, 100, 'cadre de sélection');
    await page.click('#tools [data-tool=wall]');
    await tirer(page, s.x + 30, s.y + 30, s.x + 130, s.y + 30);
    await page.keyboard.press('Escape'); await page.mouse.up();
    await expect(page.locator('#hundo')).toBeDisabled();
    await expect(page.locator('[data-wlen]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    const v = await vue(page);
    await page.mouse.move(s.x + 30, s.y + 30); await page.mouse.down({ button: 'middle' }); await page.mouse.move(s.x + 130, s.y + 90, { steps: 4 });
    expect(await vue(page)).not.toBe(v);
    await page.keyboard.press('Escape'); await page.mouse.up({ button: 'middle' });
    expect(await vue(page)).toBe(v);
    expect(errs).toEqual([]);
  });
});

test.describe('Q13 : au doigt', () => {
  test('un doigt fait défiler, un appui sélectionne, la pièce sélectionnée se glisse', async ({ browser }) => {
    const { page, glisse, toucher } = await tablette(browser), errs = erreurs(page);
    const avant = await place(page, 'Terrasse'), v = await vue(page), [x, y] = centre(await boite(page, 'Terrasse'));
    await glisse(x, y, x + 60, y - 40);
    expect(await place(page, 'Terrasse')).toEqual(avant);
    expect(await vue(page)).not.toBe(v);
    await expect(page.locator('#r-n')).toHaveCount(0);
    // un appui sélectionne
    await toucher('Terrasse');
    await expect(page.locator('#r-n')).toHaveValue('Terrasse');
    expect(await place(page, 'Terrasse')).toEqual(avant);
    // dérive de 8 px : rien ne bouge
    const [a, b] = centre(await boite(page, 'Terrasse'));
    await glisse(a, b, a + 8, b);
    expect(await place(page, 'Terrasse')).toEqual(avant);
    // sélectionnée : elle se glisse
    await glisse(a, b, a, b + 60);
    expect(await place(page, 'Terrasse')).not.toEqual(avant);
    await expect(msg(page)).toContainText('Pièce déplacée');
    expect(errs).toEqual([]);
    await page.context().close();
  });

  test('un geste interrompu par le système, ou un second doigt, ne change rien', async ({ browser }) => {
    const { page, glisse, doigts, toucher } = await tablette(browser);
    await toucher('Terrasse');
    await expect(page.locator('#r-n')).toHaveValue('Terrasse');
    const avant = await place(page, 'Terrasse'), [x, y] = centre(await boite(page, 'Terrasse'));
    await glisse(x, y, x, y + 60, 'touchCancel');
    expect(await place(page, 'Terrasse')).toEqual(avant);
    await glisse(x, y, x, y + 60, '');
    expect(await place(page, 'Terrasse')).not.toEqual(avant);
    await doigts('touchStart', [[x, y + 60], [x + 90, y]]);
    await doigts('touchEnd', []);
    expect(await place(page, 'Terrasse')).toEqual(avant);
    await expect(page.locator('#hundo')).toBeDisabled();
    await page.context().close();
  });

  test('murs, ouvertures et escalier : même règle', async ({ browser }) => {
    const { page, glisse } = await tablette(browser);
    const s = await boite(page, 'Séjour');
    const cibles: [string, () => Promise<readonly [number, number]>, RegExp][] = [
      ['mur', async () => { const b = await boite(page, 'Séjour'); return [b.x + b.width * .2, b.y + b.height]; }, /Entre/],
      ['fenêtre', async () => centre((await page.locator('#plan [data-open=o-ex0]').boundingBox())!), /./],
      ['escalier', async () => centre((await page.locator('#plan [data-item=i-ex0]').boundingBox())!), /Escalier/],
    ];
    expect(s.width).toBeGreaterThan(100);
    for (const [nom, ou, titre] of cibles) {
      let [x, y] = await ou();
      await glisse(x, y, x + 50, y + 50);
      await expect(page.locator('#hundo'), nom).toBeDisabled();
      [x, y] = await ou();
      await page.touchscreen.tap(x, y);
      await expect(page.locator('#sc h2').first(), nom).toHaveText(titre);
      await expect(page.locator('#sc [data-back]').first(), nom).toBeVisible();
      await glisse(x, y, x + 50, y + 50);
      await expect(page.locator('#hundo'), nom).toBeEnabled();
      while (await page.locator('#hundo').isEnabled()) await page.click('#hundo');
    }
    await page.context().close();
  });
});
