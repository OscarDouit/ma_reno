import type { Browser, Page } from '@playwright/test';
import { test, expect } from './base-simulee';
import { erreurs, exemple, vers, menu, partie } from './outils';

// Lot 2A (audit passe 4) : gestes sûrs sur le plan. Q10 Échap, Q13 doigt, Q14 focus, Q11 annuler, Q55 vue stable.

type Boite = { x: number; y: number; width: number; height: number };
const forme = (page: Page, n: string) => page.locator('#plan [data-room]', { hasText: n }).locator('rect,polygon').first();
const boite = async (page: Page, n: string) => (await forme(page, n).boundingBox())!;
const centre = (b: Boite) => [b.x + b.width / 2, b.y + b.height / 2] as const;
/** Position de la pièce en mètres : ne dépend pas du cadrage. */
const place = (page: Page, n: string) => forme(page, n).evaluate((e) => { const b = (e as unknown as SVGGraphicsElement).getBBox(); return [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 1000) / 1000); });
const vue = async (page: Page) => (await page.locator('#plan').getAttribute('viewBox'))!.split(' ').map((v) => (+v).toFixed(4)).join(' ');
const pieces = (page: Page) => page.locator('#plan [data-room]').count();
const msg = (page: Page) => page.locator('#toast.on #tmsg');
const surLePlan = (page: Page) => page.locator('#plan').focus();

async function plan(page: Page) {
  await exemple(page);
  await vers(page, 'plan');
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
    const etat = () => page.locator('#plan').evaluate((e) => [...e.querySelectorAll('[data-room] rect,[data-room] polygon,[data-open],[data-item],[data-wall]')].map((x) => x.outerHTML.replace(/class="[^"]*"/g, '')).join('').length + '|' + e.querySelectorAll('[data-wall]').length);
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
    await page.waitForTimeout(800); // la fiche s'est ouverte : le plan finit de se dégager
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
      ['mur', async () => { const b = await boite(page, 'Séjour'); return [b.x + b.width * .2, b.y + b.height]; }, /Mur|Cloison/],
      ['fenêtre', async () => centre((await page.locator('#plan [data-open=o-ex0]').boundingBox())!), /./],
      ['escalier', async () => centre((await page.locator('#plan [data-item=i-ex0]').boundingBox())!), /Escalier/],
    ];
    expect(s.width).toBeGreaterThan(100);
    for (const [nom, ou, titre] of cibles) {
      await page.waitForTimeout(600); // la fiche précédente s'est fermée : le plan revient au milieu
      let [x, y] = await ou();
      await glisse(x, y, x + 50, y + 50);
      await expect(page.locator('#hundo'), nom).toBeDisabled();
      await page.waitForTimeout(250); [x, y] = await ou(); // le plan se redessine à la fin du geste
      await page.touchscreen.tap(x, y);
      await expect(page.locator('#fmenu h2'), nom).toHaveText(titre);
      await expect(page.locator('#fmenu [data-fmferme]'), nom).toBeVisible();
      await page.waitForTimeout(800); [x, y] = await ou(); // la fiche s'est ouverte : le plan s'est dégagé
      await glisse(x, y, x + 50, y + 50);
      await expect(page.locator('#hundo'), nom).toBeEnabled();
      while (await page.locator('#hundo').isEnabled()) await page.click('#hundo');
      await page.keyboard.press('Escape'); // le menu de cet élément peut couvrir le suivant
    }
    await page.context().close();
  });
});

test.describe('Q14 : les touches du plan', () => {
  test('focus sur « Voir en 3D », 30 flèches : la pièce ne bouge pas', async ({ page }) => {
    await plan(page);
    await choisir(page, 'Bureau');
    const avant = await place(page, 'Bureau'), n = await pieces(page);
    await partie(page, 'travaux'); await page.locator('#sc button', { hasText: 'Voir en 3D' }).first().focus();
    for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowDown');
    expect(await place(page, 'Bureau')).toEqual(avant);
    // focus sur un onglet : ni suppression, ni changement d'outil ou de calque, ni fenêtre
    await page.locator('header nav [data-go=budget]').focus();
    for (const k of ['Backspace', 'Delete', 'd', 'e', 'a', 'r', 'Home']) await page.keyboard.press(k);
    await expect(page.locator('#plan [data-room]')).toHaveCount(n);
    await expect(page.locator('#tools [data-tool=select]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#tools [data-disp]')).toContainText('Pièces');
    await expect(page.locator('#dimpop')).toHaveCount(0);
    // souris sur le plan, Espace active bien le bouton qui a le focus
    await page.mouse.move(...centre(await boite(page, 'Bureau')));
    await page.keyboard.press('Space');
    await expect(page.locator('header nav [data-go=budget]')).toHaveAttribute('aria-current', 'true');
  });

  test('le plan prend le focus au clic et au clavier, et ses touches marchent', async ({ page }) => {
    await plan(page);
    await choisir(page, 'Bureau');
    await expect(page.locator('#plan')).toBeFocused();
    // le bas de la pièce, côté terrasse, n'a pas de voisine au-delà : il dit de combien elle a bougé
    const bas = async () => { const [x, y, , h] = await place(page, 'Bureau'); return [x, +(y + h).toFixed(3)]; }, [x, y] = await bas();
    await page.keyboard.press('ArrowDown');
    expect(await bas()).toEqual([x, +(y + .01).toFixed(3)]);
    await page.keyboard.press('ArrowUp');
    // au clavier, le focus sur le plan se voit
    await page.locator('#tools .sous button').first().focus();
    await page.keyboard.press('Shift+Tab');
    await surLePlan(page);
    expect(await page.locator('#plan').evaluate((e) => getComputedStyle(e).outlineStyle)).not.toBe('none');
    // un outil choisi à la souris rend la main au plan
    await page.click('#tools [data-tool=door]');
    await page.keyboard.press('f');
    await expect(page.locator('#tools [data-tool=win]')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('a');
    await expect(page.locator('#dimpop [name=w]')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#plan')).toBeFocused();
  });

  test('toiture : Retour arrière sur un onglet ne supprime pas le pan, Échap abandonne le glisser', async ({ page }) => {
    await plan(page);
    await menu(page, '#tools [data-roofed]');
    const pan = page.locator('#plan [data-rsec]').first();
    await expect(pan).toBeVisible();
    const n = await page.locator('#plan [data-rsec]').count(), b = (await pan.boundingBox())!, x = b.x + b.width * .3, y = b.y + b.height * .3;
    await page.mouse.click(x, y);
    await page.locator('header nav [data-go=budget]').focus();
    await page.keyboard.press('Backspace');
    await expect(page.locator('#plan [data-rsec]')).toHaveCount(n);
    await tirer(page, x, y, x + 70, y + 50);
    await page.keyboard.press('Escape'); await page.mouse.up();
    await expect(page.locator('#hundo')).toBeDisabled();
  });
});

test.describe('Q11 : « Annuler » dit vrai', () => {
  test('supprimer une pièce, en décaler une autre : le message suit', async ({ page }) => {
    await plan(page);
    const n = await pieces(page);
    await choisir(page, 'Terrasse');
    await page.keyboard.press('Delete'); await page.click('[data-avq=faux]');
    await expect(msg(page)).toHaveText('Pièce supprimée');
    await choisir(page, 'Cuisine');
    const avant = await place(page, 'Cuisine');
    await page.keyboard.press('ArrowRight');
    await expect(msg(page)).toContainText('Pièce déplacée de 1');
    await page.click('#undo');
    expect(await place(page, 'Cuisine')).toEqual(avant);
    await expect(msg(page)).toHaveText(/^Annulé\u00a0: Pièce déplacée/);
    await expect(page.locator('#undo')).toHaveText('Rétablir');
    await expect(page.locator('#undo')).toBeFocused();
    await page.keyboard.press('Enter');
    expect(await place(page, 'Cuisine')).not.toEqual(avant);
    await expect(msg(page)).toHaveText(/^Rétabli\u00a0: Pièce déplacée/);
    await expect(page.locator('#undo')).toHaveText('Annuler');
    // la suppression est toujours là, à son tour
    await page.keyboard.press('Enter');
    await expect(page.locator('#hundo')).toHaveAttribute('title', /Annuler\u00a0: Pièce supprimée/);
    await page.click('#hundo');
    await expect(page.locator('#plan [data-room]')).toHaveCount(n);
    // plus rien à annuler : le focus ne se perd pas
    await expect(page.locator('#hredo')).toBeFocused();
  });

  test('un message ne survit pas à une action sans message', async ({ page }) => {
    await plan(page);
    await choisir(page, 'Terrasse');
    await page.keyboard.press('Delete'); await page.click('[data-avq=faux]');
    await expect(msg(page)).toHaveText('Pièce supprimée');
    await page.keyboard.press('a');
    await page.locator('#dimpop [name=w]').fill('200'); await page.locator('#dimpop [name=d]').fill('200');
    await page.keyboard.press('Enter');
    await expect(page.locator('#rqpop')).toBeVisible();
    await expect(page.locator('#toast')).not.toHaveClass(/on/);
    await page.locator('[data-rqno]').click();
    await expect(page.locator('#plan')).toBeFocused();
    await page.keyboard.press('Control+z');
    await expect(msg(page)).toHaveText('Annulé : Pièce ajoutée');
  });

  test('des flèches rapprochées font une seule annulation, une pause en ouvre une autre', async ({ page }) => {
    await plan(page);
    await choisir(page, 'Terrasse');
    const avant = await place(page, 'Terrasse');
    for (let i = 0; i < 5; i++) await page.keyboard.press('Shift+ArrowDown');
    await expect(msg(page)).toHaveText(/Pièce déplacée de 50\scm/);
    const milieu = await place(page, 'Terrasse');
    await page.waitForTimeout(900);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Control+z');
    expect(await place(page, 'Terrasse')).toEqual(milieu);
    await page.keyboard.press('Control+z');
    expect(await place(page, 'Terrasse')).toEqual(avant);
    await expect(page.locator('#hundo')).toBeDisabled();
    await page.keyboard.press('Control+y');
    expect(await place(page, 'Terrasse')).toEqual(milieu);
    // ouverture et escalier : même règle
    for (const sel of ['[data-open=o-ex0]', '[data-item=i-ex0]']) {
      await page.mouse.click(...centre((await page.locator('#plan ' + sel).boundingBox())!));
      for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
      await expect(msg(page)).toHaveText(/déplacée? de 4\scm/);
      await page.keyboard.press('Control+z');
      await expect(page.locator('#hundo')).toHaveAttribute('title', /Pièce déplacée/);
    }
  });
});

test.describe('Q11 : à deux', () => {
  test('l\'autre renomme la pièce entre deux flèches : annuler ne défait que mes déplacements', async ({ base, browser }) => {
    const page = await (await base.contexte(browser, 'coproprietaire', { viewport: { width: 1440, height: 900 } })).newPage();
    await page.goto(base.url);
    await vers(page, 'plan');
    await page.locator('#plan [data-room]', { hasText: 'Chambre' }).click();
    await expect(page.locator('#r-n')).toHaveValue('Chambre');
    await page.keyboard.press('ArrowDown');
    await expect.poll(async () => (await base.doc('rooms', 'r-chambre'))!.y).not.toBe(4);
    await base.ecrire('proprietaire', 'rooms', 'r-chambre', { ...(await base.doc('rooms', 'r-chambre')), n: 'Chambre de Zoé' });
    await expect(page.locator('#plan')).toContainText('Chambre de Zoé');
    await page.keyboard.press('ArrowDown');
    while (await page.locator('#hundo').isEnabled()) await page.keyboard.press('Control+z');
    await expect.poll(async () => base.doc('rooms', 'r-chambre')).toMatchObject({ y: 4, n: 'Chambre de Zoé' });
  });
});

test.describe('Q55 : la vue ne saute plus', () => {
  test('une pièce sortie du cadre ne recadre pas ; « Voir tout » glisse', async ({ page }) => {
    await plan(page);
    await choisir(page, 'Terrasse');
    const v = await vue(page), [x, y] = centre(await boite(page, 'Terrasse'));
    await tirer(page, x, y, x - 260, y + 60); await page.mouse.up();
    await repos(page);
    expect(await vue(page)).toBe(v);
    const [x1, y1] = centre(await boite(page, 'Terrasse'));
    expect(Math.hypot(x1 - (x - 260), y1 - (y + 60))).toBeLessThan(15); // toujours sous la souris
    await page.keyboard.press('Control+z'); await repos(page);
    expect(await vue(page)).toBe(v);
    await page.keyboard.press('Control+y');
    // transition mesurée image par image
    const pas = await page.evaluate(async () => {
      const p = document.querySelector('#plan')!, L = new Set<string>(), t0 = performance.now();
      (document.querySelector('#tools [data-zoom="0"]') as HTMLElement).click();
      while (performance.now() - t0 < 400) { await new Promise(requestAnimationFrame); L.add(p.getAttribute('viewBox')!); }
      return L.size;
    });
    expect(pas).toBeGreaterThan(3);
    expect(await vue(page)).not.toBe(v);
  });

  test('tracer trois pièces ne change pas l\'échelle', async ({ page }) => {
    await page.goto('/');
    await page.click('[data-begin]');
    await page.locator('.how [data-picktool=draw], .how .p').first().click();
    const v = await vue(page);
    for (const [x, y, k] of [[200, 240, 'sejour'], [420, 240, 'cuisine'], [200, 420, 'chambre']] as const) {
      await page.keyboard.press('r');
      await tirer(page, x, y, x + 200, y + 160); await page.mouse.up();
      await page.click(`[data-rq=${k}]`);
      await repos(page);
      expect(await vue(page), k).toBe(v);
    }
  });

  test('animations réduites : aucun glissement, au plan comme en 3D', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await plan(page);
    const n = await page.evaluate(async () => {
      const p = document.querySelector('#plan')!, L = new Set<string>();
      (document.querySelector('#tools [data-zoom="1"]') as HTMLElement).click();
      for (let i = 0; i < 15; i++) { await new Promise(requestAnimationFrame); L.add(p.getAttribute('viewBox')!); }
      return [L.size, p.getAnimations().length];
    });
    expect(n).toEqual([1, 0]);
  });

  test('changer de niveau fond en douceur, la vue éclatée s\'écarte puis se repose', async ({ page }) => {
    const errs = erreurs(page);
    await plan(page);
    expect(await page.evaluate(() => { (document.querySelector('#tools [data-lvl=l2]') as HTMLElement).click(); return document.querySelector('#plan')!.getAnimations().length; })).toBe(1);
    await vers(page, 'maison');
    await expect(page.locator('#three canvas')).toBeVisible();
    await page.waitForTimeout(1500);
    // souris hors des boutons : leur couleur au survol (Q56) ne compte pas dans la comparaison
    const image = async () => { await page.mouse.move(1, 1); await page.evaluate(() => (document.activeElement as HTMLElement)?.blur()); await page.waitForTimeout(200); return page.locator('#three').screenshot(); };
    /** Nombre de pixels nettement différents entre deux images. */
    const ecart = (x: Buffer, y: Buffer) => page.evaluate(async (L) => {
      const [p, q] = await Promise.all(L.map(async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d')!; g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; }));
      let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 30) n++;
      return n;
    }, [x.toString('base64'), y.toString('base64')]);
    const reunie = await image();
    await menu(page, '#tools [data-ex]'); await page.keyboard.press('Escape'); await page.waitForTimeout(1500);
    const a = await image(); await page.waitForTimeout(400);
    expect((await image()).equals(a)).toBe(true); // au repos
    expect(await ecart(reunie, a)).toBeGreaterThan(5000);
    // retour, puis la même vue sans animation : l'arrivée est la même, ombres comprises
    await menu(page, '#tools [data-ex]'); await page.keyboard.press('Escape'); await page.waitForTimeout(1500);
    expect(await ecart(await image(), reunie)).toBeLessThan(50);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await menu(page, '#tools [data-ex]'); await page.keyboard.press('Escape'); await page.waitForTimeout(1500);
    expect(await ecart(await image(), a)).toBeLessThan(50);
    expect(errs).toEqual([]);
  });
});
