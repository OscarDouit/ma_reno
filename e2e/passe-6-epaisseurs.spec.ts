import { test, expect, type Page } from '@playwright/test';
import { erreurs } from './outils';

/* Passe 6 : murs d'épaisseurs différentes. Les mesures tapées font foi, l'écart se place dans le mur choisi. */
const piece = async (page: Page, w: string, d: string, type: string, cote?: string, voisine?: string, mur?: string) => {
  await page.locator('#plan').focus(); if (cote) await page.keyboard.press('a');
  await page.fill('#dimpop [name=w]', w); await page.fill('#dimpop [name=d]', d);
  if (voisine) await page.locator('#dimpop [name=n]').selectOption({ label: voisine }, { force: true });
  if (cote) await page.locator('#dimpop [name=s]').selectOption(cote, { force: true });
  if (mur) await page.fill('#dimpop [name=t]', mur);
  await page.click('#dimpop [type=submit]');
  await expect(page.locator('#rqpop [data-rqd=w]')).toHaveValue(w); await expect(page.locator('#rqpop [data-rqd=d]')).toHaveValue(d);
  await page.click(`#rqpop [data-rq=${type}]`);
};
const ouvre = async (page: Page, t: string) => { await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.locator('#plan [data-room]', { hasText: t }).click(); };
const mesure = async (page: Page, t: string, w: string, d: string) => { await ouvre(page, t); await expect(page.locator('[data-rf=w]')).toHaveValue(w); await expect(page.locator('[data-rf=d]')).toHaveValue(d); };
const maison = async (page: Page) => {
  await page.goto('/'); await page.click('[data-begin]'); await page.locator('[data-dimafter]').press('Enter');
  await page.fill('#dimpop [name=w]', '500'); await page.fill('#dimpop [name=d]', '700'); await page.click('#dimpop [type=submit]'); await page.click('#rqpop [data-rq=sejour]');
  await piece(page, '300', '300', 'chambre', 'droite', 'Séjour'); await piece(page, '300', '361', 'cuisine', 'dessous', 'Chambre');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
};

test('un écart se place dans le mur choisi, avec aperçu, sans changer une mesure', async ({ page }) => {
  const errs = erreurs(page); await maison(page);
  await expect(page.locator('[data-epais=ecart] text')).toHaveText('30 · écart 29');
  await expect(page.locator('[data-epais=auto]').first()).toBeAttached();
  await expect(page.locator('#ecp b')).toHaveText('1 écart à placer'); await expect(page.locator('#ecp')).toContainText('Rien d\'urgent'); await page.click('#ecp');
  const L = page.locator('#fmenu [data-ecr]'); await expect(L).toHaveCount(4);
  await expect(L.nth(0)).toContainText('Épaissir « Cuisine »'); await expect(L.nth(1)).toContainText('Épaissir le mur avec Chambre'); await expect(L.nth(1)).toContainText('39');
  if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/1-menu.png` });
  await L.nth(1).hover(); await expect(page.locator('#plan')).toHaveAttribute('data-apercu', '1'); await expect(page.locator('[data-epais=sur] text')).toHaveText('39');
  if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/2-apercu.png` });
  await page.mouse.move(400, 190); await expect(page.locator('[data-epais=ecart]')).toHaveCount(1);
  await L.nth(1).click(); await expect(page.locator('#ecp')).toHaveCount(0); await expect(page.locator('[data-epais=ecart]')).toHaveCount(0);
  await expect(page.locator('[data-wf=t]')).toHaveValue('39');
  if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/3-place.png` });
  await mesure(page, 'Cuisine', '300', '361'); await mesure(page, 'Chambre', '300', '300'); await mesure(page, 'Séjour', '500', '700');
  await page.locator('#plan').focus(); await page.keyboard.press('Control+z'); await expect(page.locator('#ecp b')).toHaveText('1 écart à placer');
  // un vrai décroché : plus rien à placer
  await page.click('#ecp'); await page.click('#fmenu [data-ecr=non]'); await expect(page.locator('#ecp')).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('le mur se tape avec la largeur et la profondeur, et son épaisseur ne change aucune mesure', async ({ page }) => {
  const errs = erreurs(page);
  await page.goto('/'); await page.click('[data-begin]'); await page.locator('[data-dimafter]').press('Enter');
  await page.fill('#dimpop [name=w]', '400'); await page.fill('#dimpop [name=d]', '300'); await page.click('#dimpop [type=submit]');
  await expect(page.locator('#rqpop [data-rqmur]')).toHaveCount(0); await page.click('#rqpop [data-rq=sejour]');
  await piece(page, '300', '300', 'cuisine', 'droite', 'Séjour', '20');
  await expect(page.locator('[data-epais=sur] text')).toHaveText('20');
  await page.locator('#plan').focus(); await page.keyboard.press('a');
  await page.fill('#dimpop [name=w]', '250'); await page.fill('#dimpop [name=d]', '300'); await page.locator('#dimpop [name=n]').selectOption({ label: 'Cuisine' }, { force: true }); await page.click('#dimpop [type=submit]');
  await expect(page.locator('.rqmur')).toContainText('Mur avec Cuisine'); await page.locator('#rqpop [data-rqd=d]').focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#rqpop [data-rqmur]')).toBeFocused();
  if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/4-mur.png` });
  await page.keyboard.type('45'); await page.keyboard.press('Enter');
  await expect(page.locator('[data-epais=sur] text').last()).toHaveText('45'); await page.click('#rqpop [data-rq=chambre]');
  await mesure(page, 'Chambre', '250', '300'); await mesure(page, 'Cuisine', '300', '300'); await mesure(page, 'Séjour', '400', '300');
  // plus tard, depuis le mur lui-même
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  expect(errs).toEqual([]);
});

test('les épaisseurs se masquent dans Affichage', async ({ page }) => {
  await maison(page); await page.click('[data-disp]'); await page.click('[data-show=epais]');
  await expect(page.locator('[data-epais]')).toHaveCount(0); await expect(page.locator('#ecp')).toBeVisible();
});

test('décroché entre deux façades de 60 cm tracées : signalé, puis placé sans changer une cote intérieure', async ({ page }) => {
  const errs = erreurs(page); await page.goto('/?m=local'); await expect(page.locator('#plan')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, ko) => { const r = indexedDB.open('ma-reno'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
    const tx = db.transaction('docs', 'readwrite'), s = tx.objectStore('docs');
    s.put({ id: 'l1', n: 'Rez-de-chaussée', h: 2.5, o: 0, ground: true, ext: .6, int: .1 }, 'house/local/levels/l1');
    s.put({ id: 'bas', lvl: 'l1', n: 'Atelier', type: 'garage', cond: 'garde', x: .39, y: 3.6, w: 4.61, d: 4.8 }, 'house/local/rooms/bas');
    s.put({ id: 'haut', lvl: 'l1', n: 'Bureau', type: 'bureau', cond: 'garde', rk: 1, dr: 1, col: 1, x: 0, y: 0, w: 5, d: 3.6, poly: [[5, 3.6], [.39, 3.6], [.39, 3], [0, 3], [0, 0], [5, 0]] }, 'house/local/rooms/haut');
    ([[[0, 3], [0, 0]], [[0, 0], [5, 0]], [[5, 0], [5, 3]], [[.39, 3.6], [5, 3.6]]] as const).forEach(([a, b], i) => s.put({ id: 'h' + i, lvl: 'l1', k: 'porteur', t: .6, a, b, cal: -1 }, 'house/local/walls/h' + i));
    await new Promise((ok) => (tx.oncomplete = ok)); localStorage.setItem('mareno.local', '1');
  });
  await page.reload(); await expect(page.locator('#ecp b')).toHaveText('1 écart à placer'); await page.click('#ecp');
  const L = page.locator('#fmenu [data-ecr]'), vue = async (n: string) => { if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/${n}.png` }); };
  await expect(L.filter({ hasText: 'Épaissir « Atelier »' })).toContainText('60 → 99'); await expect(L.filter({ hasText: 'Amincir « Bureau »' })).toContainText('60 → 21'); await expect(L).toHaveCount(4); await vue('d1');
  await L.filter({ hasText: 'Épaissir « Atelier »' }).hover(); await vue('d2'); await L.filter({ hasText: 'Amincir « Bureau »' }).hover(); await vue('d3');
  // voulu, puis revu
  await page.click('#fmenu [data-ecr=non]'); await expect(page.locator('#ecp')).toHaveCount(0);
  await page.click('#fmenu [data-ecr=revoir]'); await expect(page.locator('#ecp b')).toHaveText('1 écart à placer');
  // placé dans le mur : aucune cote intérieure ne change
  const cotes = async () => { await page.locator('#plan').getByText('Atelier', { exact: true }).click({ force: true }); await expect(page.locator('#sheet h2').first()).toHaveText('Atelier'); return [await page.locator('[data-rf=w]').inputValue(), await page.locator('[data-rf=d]').inputValue(), ...(await page.locator('#plan').textContent())!.match(/[\d,]+\s*m²/g)!]; };
  const avant = await cotes(); expect(avant[0]).toBe('461'); expect(avant).toHaveLength(4); await page.click('#ecp');
  await L.filter({ hasText: 'Épaissir « Atelier »' }).click(); await expect(page.locator('#ecp')).toHaveCount(0); await vue('d4');
  const ep = page.locator('[data-wf=t]'); await expect(ep).toHaveValue('99');
  // son épaisseur tapée ensuite non plus, vers l'extérieur
  await ep.fill('70'); await ep.press('Enter'); await vue('d6'); await page.locator('#fmenu [data-echoix="0"]').click(); await expect(page.locator('#ecp b')).toHaveText('1 écart à placer');
  expect(await cotes()).toEqual(avant);
  // une cote changée se retape dans la pièce, et sa voisine garde la sienne
  const w = page.locator('[data-rf=w]'); await w.fill('500'); await w.press('Enter'); await expect(w).toHaveValue('500'); await w.fill('461'); await w.press('Enter'); await expect(w).toHaveValue('461'); await vue('d5');
  expect(await cotes()).toEqual(avant);
  expect(errs).toEqual([]);
});

test('une façade dépasse de deux autres : l\'amincir, ou épaissir les deux autres, en un seul choix', async ({ page }) => {
  const errs = erreurs(page); await page.goto('/?m=local'); await expect(page.locator('#plan')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, ko) => { const r = indexedDB.open('ma-reno'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
    const tx = db.transaction('docs', 'readwrite'), s = tx.objectStore('docs');
    s.put({ id: 'l1', n: 'Rez-de-chaussée', h: 2.5, o: 0, ground: true, ext: .6, int: .6 }, 'house/local/levels/l1');
    ([['a', 'Bureau', 0, 0, 2.6, 5], ['b', 'Salon', 2.6, .17, 4.3, 4.83], ['c', 'Chambre', 6.9, .09, 2.8, 4.91]] as const).forEach(([id, n, x, y, w, d], i) => s.put({ id, lvl: 'l1', n, type: 'autre', cond: 'garde', rk: i + 1, dr: 1, x, y, w, d }, 'house/local/rooms/' + id));
    s.put({ id: 'w', lvl: 'l1', k: 'porteur', t: .6, a: [0, 0], b: [2.6, 0], cal: -1 }, 'house/local/walls/w');
    s.put({ id: 'x', lvl: 'l1', k: 'porteur', t: .68, a: [2.6, .17], b: [6.9, .17], cal: -1 }, 'house/local/walls/x');
    await new Promise((ok) => (tx.oncomplete = ok)); localStorage.setItem('mareno.local', '1');
  });
  await page.reload(); await expect(page.locator('#ecp b')).toHaveText('2 écarts à placer');
  await expect(page.locator('[data-epais=ecart] text')).toHaveText(['68 · écart 9', '60 · écart 9']); await page.click('#ecp');
  const L = page.locator('#fmenu [data-ecr]'), vue = async (n: string) => { if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/${n}.png` }); };
  const mince = L.filter({ hasText: 'Amincir « Bureau »' }), toutes = L.filter({ hasText: 'Épaissir les 2 façades' });
  await expect(mince).toContainText('60 → 51'); await expect(toutes).toContainText('68 → 77 et 60 → 69'); await expect(toutes).toContainText('Règle les 2 écarts'); await expect(L.locator('.fm-no')).toHaveText(['1', '2', '3', '4', '5']);
  // chaque réponse a son propre croquis
  const croquis = await L.locator('.fm-cr').evaluateAll((E) => E.map((x) => x.innerHTML)); expect(new Set(croquis).size).toBe(5);
  await expect(page.locator('#fmenu [data-wf=t]')).toBeHidden(); await expect(page.locator('#fmenu .fm-c')).toHaveJSProperty('scrollTop', 0); expect(await page.locator('#fmenu .fm-c').evaluate((c) => c.scrollHeight - c.clientHeight)).toBeLessThan(2); await vue('f1');
  const sols = () => page.locator('#plan').evaluate((e) => e.textContent!.match(/[\d,]+\s*m²/g)), avant = await sols(); expect(avant).toHaveLength(3);
  for (const [i, r] of [toutes, mince].entries()) {
    if (i) await page.click('#ecp'); await r.click(); await expect(page.locator('#ecp')).toHaveCount(0); await expect(page.locator('#toast')).toContainText('vos mesures n\'ont pas changé'); await vue('f' + (i + 2));
    expect(await sols()).toEqual(avant);
    if (!i) { await page.locator('#plan').focus(); await page.keyboard.press('Control+z'); await expect(page.locator('#ecp b')).toHaveText('2 écarts à placer'); }
  }
  expect(errs).toEqual([]);
});

test('deux murs qui ne ferment pas de pièce : leur épaisseur se choisit parmi des propositions numérotées, et ils se remettent en place', async ({ page }) => {
  const errs = erreurs(page); await page.goto('/?m=local'); await expect(page.locator('#plan')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, ko) => { const r = indexedDB.open('ma-reno'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
    const tx = db.transaction('docs', 'readwrite'), s = tx.objectStore('docs');
    s.put({ id: 'l1', n: 'Rez-de-chaussée', h: 2.5, o: 0, ground: true, ext: .3, int: .1 }, 'house/local/levels/l1');
    ([['gros', [3, -2], [3, 6], .6, -1], ['haut', [0, 0], [3, 0], .3, 1], ['gauche', [0, .3], [0, 3], .3, -1]] as const).forEach(([id, a, b, t, cal]) => s.put({ id, lvl: 'l1', k: 'porteur', t, a, b, cal }, 'house/local/walls/' + id));
    await new Promise((ok) => (tx.oncomplete = ok)); localStorage.setItem('mareno.local', '1');
  });
  await page.reload(); await expect(page.locator('#plan [data-wall]')).toHaveCount(3);
  // un point du plan, en mètres, à l'écran
  const clic = async (x: number, y: number) => { const p = await page.locator('#plan').evaluate((e, [x, y]) => { const q = (e as unknown as SVGSVGElement).createSVGPoint(); q.x = x; q.y = y; const m = (e.querySelector('[data-wall]') as SVGGraphicsElement).getScreenCTM()!; const r = q.matrixTransform(m); return [r.x, r.y]; }, [x, y]); await page.mouse.click(p[0], p[1]); };
  /** Faces gauche et droite du mur de gauche, en cm, lues dans la maison enregistrée. */
  const faces = () => page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok) => { const r = indexedDB.open('ma-reno'); r.onsuccess = () => ok(r.result); });
    const w: any = await new Promise((ok) => { const r = db.transaction('docs').objectStore('docs').get('house/local/walls/gauche'); r.onsuccess = () => ok(r.result); });
    const c = -w.cal * w.t / 2; return [Math.round((c - w.t / 2) * 100), Math.round((c + w.t / 2) * 100)];
  });
  const vue = async (n: string) => { if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/${n}.png` }); };
  const t = page.locator('#fmenu [data-ms="walls.t"]'), R = page.locator('#fmenu [data-echoix]'), deux = page.locator('#sc h2');
  await clic(1.5, .15); await expect(page.locator('#fmenu h2')).toHaveText('Mur porteur');
  await page.keyboard.down('Shift'); await clic(.15, 2); await page.keyboard.up('Shift'); await expect(deux).toHaveText('2 éléments');
  // les façons de faire s'affichent, numérotées ; rien n'est écrit avant le choix, l'aperçu non plus
  await t.fill('60'); await t.press('Enter'); await expect(page.locator('#fmenu .fm-ec')).toContainText('Passer 2 murs de 30 à 60 cm'); await expect(R).toHaveCount(4); await expect(page.locator('#fmenu [data-fmd=reglages]')).not.toHaveAttribute('open'); await expect(t).toBeHidden();
  for (const [i, s, c] of [[0, "Vers l'extérieur", 'Cote intérieure : 270 cm, inchangée'], [1, 'Des deux côtés', 'Cote intérieure : 270 → 255 cm'], [2, "Vers l'intérieur", 'Cote intérieure : 270 → 240 cm'], [3, 'Garder 30 cm', 'Rien ne change']] as const) { await expect(R.nth(i).locator('.fm-no')).toHaveText(String(i + 1)); await expect(R.nth(i)).toContainText(s); await expect(R.nth(i)).toContainText(c); }
  await vue('s1'); await R.nth(2).hover(); await expect(page.locator('#plan')).toHaveAttribute('data-apercu', '1'); await vue('s2'); expect(await faces()).toEqual([0, 30]);
  await R.nth(3).click(); await expect(R).toHaveCount(0); await expect(t).toHaveValue('30'); expect(await faces()).toEqual([0, 30]);
  await t.fill('60'); await t.press('Enter'); await R.nth(2).click(); await expect(page.locator('#toast')).toContainText("vers l'intérieur"); await expect.poll(faces).toEqual([0, 60]); await expect(deux).toHaveText('2 éléments');
  // des murs partis du mauvais côté : 30 retirés à l'intérieur, puis 60 vers l'extérieur
  await t.fill('30'); await t.press('Enter'); await expect(R.nth(2)).toContainText("Retirer à l'intérieur"); await expect(R.nth(2)).toContainText('240 → 270 cm'); await vue('s3'); await R.nth(2).click(); await expect.poll(faces).toEqual([0, 30]);
  // au clavier : Tab mène à la première proposition, et la montre
  await t.fill('60'); await t.press('Enter'); await expect(page.locator('#fmenu .fm-ec')).toBeFocused(); await page.keyboard.press('Tab'); await expect(R.first()).toBeFocused(); await expect(page.locator('#plan')).toHaveAttribute('data-apercu', '1');
  await page.keyboard.press('Enter'); await expect.poll(faces).toEqual([-30, 30]); await vue('s4');
  // choisir un autre mur abandonne la question
  await clic(3.3, 4); const un = page.locator('#fmenu [data-wf=t]'); await un.fill('40'); await un.press('Enter'); await expect(R).toHaveCount(4); await page.keyboard.press('Escape'); await clic(3.3, 4); await expect(R).toHaveCount(0); await expect(un).toHaveValue('60');
  expect(errs).toEqual([]);
});
