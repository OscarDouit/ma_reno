import { expect, test, type Locator, type Page } from '@playwright/test';
import { erreurs } from './outils';

// Accroches, survol, fermeture des pièces et ouvertures suivent le mur dessiné, avec son épaisseur, pas la ligne qui a servi à le tracer. Maisons inventées.
/** « Couper un coin » est rangé sous « Plus de réglages ». */
const coin = async (menu: Locator) => { const plus = menu.locator('.fm-plus'); if ((await plus.getAttribute('open')) === null) await plus.locator('> summary').click(); await menu.getByText('Couper un coin').click(); };
type Mur = [string, [number, number], [number, number], number, number, string?]; // id, a, b, côté de l'épaisseur, épaisseur
async function maison(page: Page, murs: Mur[], pieces: any[] = [], ouvertures: any[] = []) {
  await page.goto('/?m=local');
  await expect(page.locator('#plan')).toBeVisible();
  await page.evaluate(async ([murs, pieces, ouvertures]) => {
    const db = await new Promise<IDBDatabase>((ok, ko) => { const r = indexedDB.open('ma-reno'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
    const tx = db.transaction('docs', 'readwrite'), s = tx.objectStore('docs'), put = (c: string, o: any) => s.put({ lvl: 'l1', ...o }, `house/local/${c}/${o.id}`);
    s.put({ id: 'l1', n: 'Rez-de-chaussée', h: 2.5, o: 0, ground: true, ext: .5, int: .07 }, 'house/local/levels/l1');
    for (const [id, a, b, cal, t, ph] of murs as any[]) put('walls', { id, a, b, k: 'porteur', t, cal, ph: ph || 'garde' });
    for (const p of pieces as any[]) put('rooms', { type: 'chambre', cond: 'renover', rk: 1, dr: 1, ...p });
    for (const o of ouvertures as any[]) put('openings', { ph: 'garde', sill: 0, h: 2.04, ...o });
    await new Promise((ok) => (tx.oncomplete = ok));
    localStorage.setItem('mareno.local', '1');
  }, [murs, pieces, ouvertures] as any);
  await page.reload();
  await expect(page.locator('#plan [data-wall],#plan [data-room]').first()).toBeAttached();
}
/** Coordonnées du plan (en mètres) vers l'écran. */
const ecran = (page: Page, x: number, y: number) => page.evaluate(([x, y]) => { const s = document.querySelector('#plan') as SVGSVGElement, q = new DOMPoint(x, y).matrixTransform(s.getScreenCTM()!); return [q.x, q.y] as [number, number]; }, [x, y]);
/** Attend que le cadrage du plan ne bouge plus : il se recale quand le menu et les barres arrivent, et un point calculé avant tomberait à côté. */
const pose = (page: Page) => page.evaluate(async () => {
  const vue = () => { const m = (document.querySelector('#plan') as SVGSVGElement).getScreenCTM()!; return [m.a, m.e, m.f].join(); };
  for (let v = vue(), t = performance.now(), fin = t + 10_000; performance.now() - t < 400 && performance.now() < fin;) { await new Promise((ok) => setTimeout(ok, 50)); const n = vue(); if (n !== v) { v = n; t = performance.now(); } }
});
const points = (page: Page) => page.locator('#plan circle').evaluateAll((L) => L.map((c) => [+c.getAttribute('cx')!, +c.getAttribute('cy')!]));
const pres = (P: number[][], x: number, y: number) => P.some((p) => Math.hypot(p[0] - x, p[1] - y) < .004);
const porteur = async (page: Page) => { await page.keyboard.press('Escape'); await page.click('#tools [data-tool=wall]'); await page.click('[data-wkind=porteur]'); };

// angle isolé de deux murs de 60 cm : trait sur la face intérieure, épaisseur vers l'extérieur (en bas à gauche)
const ANGLE: Mur[] = [['v', [0, -4], [0, 0], 1, .6], ['h', [0, 0], [5, 0], 1, .6]];

for (const crans of [0, 4, 9]) test(`angle de deux murs : ses points se montrent des quatre côtés, zoom ${crans}`, async ({ page }) => {
  const errs = erreurs(page);
  await maison(page, ANGLE);
  await porteur(page);
  const [cx, cy] = await ecran(page, -.3, .3);
  await page.mouse.move(cx, cy); for (let i = 0; i < crans; i++) await page.mouse.wheel(0, -120);
  await page.waitForTimeout(250);
  const px = (await ecran(page, 1, 0))[0] - (await ecran(page, 0, 0))[0], r = 8 / px, T = page.locator('#plan [data-accroche]');
  for (const [x, y, nom, ox, oy] of [
    [-.6 - r, .6 + r, 'Coin extérieur', -.6, .6], [-.6 + r, .6 - r, 'Coin extérieur', -.6, .6], // dehors, et dans l'épaisseur
    [-.6 - r, .6 - r / 2, 'Coin extérieur', -.6, .6], [-.6 + r / 2, .6 + r, 'Coin extérieur', -.6, .6],
    [r, -r, 'Coin intérieur', 0, 0], [-.3, .3, 'Centre de l\'angle', -.3, .3],
  ] as [number, number, string, number, number][]) {
    const [ex, ey] = await ecran(page, x, y); if (ex < 5 || ey < 60) continue;
    await page.mouse.move(ex + 1, ey); await page.mouse.move(ex, ey);
    await expect(T, `${x} ${y}`).toHaveText(nom); const P = await points(page);
    for (const [a, b] of [[ox, oy], [-.6, .6], [0, 0], [-.3, .3]]) expect(pres(P, a, b), `point ${a} ${b} depuis ${x} ${y}`).toBe(true);
    await expect(page.locator('#plan')).not.toContainText('Aligné');
  }
  // on part exactement du coin choisi
  const [ex, ey] = await ecran(page, -.6, .6); await page.mouse.move(ex - 3, ey + 3); await page.mouse.click(ex - 3, ey + 3);
  await page.mouse.move(ex - 3, ey + 90, { steps: 3 });
  const L = await page.locator('#plan line[stroke-dasharray]').last().evaluate((l) => ['x1', 'y1'].map((k) => +l.getAttribute(k)!)); expect(L).toEqual([-.6, .6]);
  expect(errs).toEqual([]);
});

test('ligne « Aligné » : sur les faces dessinées', async ({ page }) => {
  await maison(page, ANGLE);
  await porteur(page);
  const [x, y] = await ecran(page, -2.5, .6); await page.mouse.move(x, y + 4); await page.mouse.move(x, y + 3);
  await expect(page.locator('#plan [data-accroche]')).toHaveText('Aligné');
  expect(await page.locator('#plan line[stroke-dasharray][pointer-events=none]').evaluateAll((L) => L.map((l) => +l.getAttribute('y1')!))).toContain(.6);
});

test('mur dont l\'épaisseur est d\'un seul côté : survol, sélection, poignées et clic sur le mur dessiné', async ({ page }) => {
  const errs = erreurs(page);
  await maison(page, [['h', [0, 0], [5, 0], -1, .6]]); // dessiné de y = -0,6 à 0
  await page.keyboard.press('v');
  const u = await page.evaluate(() => (document.querySelector('#plan') as any).viewBox.baseVal.width / document.querySelector('#stage')!.clientWidth);
  const [x, y] = await ecran(page, 2.2, -.5); await page.mouse.move(x - 5, y); await page.mouse.move(x, y);
  const Y = (await page.locator('#hovg polygon').getAttribute('points'))!.split(' ').map((p) => +p.split(',')[1]);
  expect(Math.abs(Math.min(...Y) + .6)).toBeLessThan(3 * u); expect(Math.abs(Math.max(...Y))).toBeLessThan(3 * u);
  await page.mouse.click(x, y);
  await expect(page.locator('#plan [data-wh]')).toHaveCount(2);
  for (const e of ['a', 'b']) expect(await page.locator(`#plan [data-wh=${e}] circle`).last().evaluate((c) => +c.getAttribute('cy')!)).toBeCloseTo(-.3, 3);
  // tirer la poignée allonge le mur sans le faire glisser de côté
  const [hx, hy] = await ecran(page, 5, -.3), [gx, gy] = await ecran(page, 6, -.3);
  await page.mouse.move(hx, hy); await page.mouse.down(); await page.mouse.move(gx, gy, { steps: 6 }); await page.mouse.up();
  const b = await page.locator('#plan [data-wh=b] circle').last().evaluate((c) => [+c.getAttribute('cx')!, +c.getAttribute('cy')!]);
  expect(b[0]).toBeGreaterThan(5.8); expect(b[1]).toBeCloseTo(-.3, 3);
  expect(errs).toEqual([]);
});

test('espace fermé par trois murs sur celui d\'une pièce, le premier décalé : bouton, pièce entre les faces, ouverture dans toute l\'épaisseur', async ({ page }) => {
  const errs = erreurs(page);
  await maison(page, [['g', [-.33, -.5], [-.33, -3], -1, .5], ['h', [-.33, -3], [5, -3], -1, .5], ['d', [5, -3], [5, -.5], -1, .5]],
    [{ id: 'p', n: 'Chambre', x: 0, y: 0, w: 5, d: 3 }], [{ id: 'o', kind: 'porte', dir: 'h', x: 2.4, y: -2.97, w: .8 }]);
  await expect(page.locator('#plan [data-room]')).toHaveCount(1);
  await pose(page);
  const haut = await page.locator('#plan [data-open=o]').evaluate((g) => { const b = (g as SVGGElement).getBBox(); return [b.y, b.y + b.height]; });
  expect(haut[0]).toBeLessThan(-3.48); expect(haut[1]).toBeGreaterThan(-3.02);
  await page.getByRole('button', { name: 'Créer la pièce' }).click();
  await expect(page.locator('#plan [data-room]')).toHaveCount(2);
  await expect(page.locator('#plan [data-ferme]')).toHaveCount(0);
  await expect(page.locator('#plan [data-room]').last()).toContainText('13,3'); // 5,33 × 2,50 m entre les faces
  // le fond, le survol, le cadre et la zone à cliquer s'arrêtent aux faces des murs ; le mur commun se choisit lui-même
  const SOL = [-.33, -3, 5, -.5], boite = (l: any) => l.evaluate((e: Element) => { const b = (e as SVGGraphicsElement).getBBox(); return [b.x, b.y, b.x + b.width, b.y + b.height].map((v) => Math.round(v * 100) / 100); });
  const piece = page.locator('#plan [data-room]').last(); expect(await boite(piece.locator('rect,polygon').first())).toEqual(SOL);
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await pose(page);
  const [sx, sy] = await ecran(page, 1, -1); await page.mouse.move(sx - 4, sy); await page.mouse.move(sx, sy); expect(await boite(page.locator('#hovg > *'))).toEqual(SOL);
  await page.mouse.click(sx, sy); await expect(page.locator('#r-n')).toHaveValue('Pièce 2');
  expect(await boite(page.locator('#plan > [stroke="var(--acc)"][fill=none]').first())).toEqual(SOL);
  const [mx, my] = await ecran(page, 1, -.25); await page.mouse.click(mx, my); await expect(page.locator('[data-wf=t]')).toHaveValue('50');
  await page.locator('#plan').focus();
  await page.keyboard.press('Control+z'); await expect(page.locator('#plan [data-room]')).toHaveCount(1);
  expect(errs).toEqual([]);
});

test('écart placé dans la façade : un mur s\'accroche sur sa nouvelle épaisseur, aussi après « Annuler » et après réouverture', async ({ page }) => {
  const errs = erreurs(page);
  await maison(page, [], [{ id: 'a', n: 'Séjour', x: 0, y: 0, w: 5, d: 7 }, { id: 'b', n: 'Cuisine', x: 5, y: 0, w: 3, d: 6.7, rk: 2 }]);
  const faces = async () => { // bas de la façade de Cuisine, lu dans le dessin
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await porteur(page);
    const bas = await page.locator('#plan path[fill="url(#hpw)"]').evaluateAll((L) => Math.max(...L.map((p) => (p.getAttribute('d')!.match(/-?[\d.]+/g)!.map(Number))).filter((n) => Math.max(...n.filter((_, i) => i % 2 === 0)) > 7.9 && Math.min(...n.filter((_, i) => i % 2)) > 5).flatMap((n) => n.filter((_, i) => i % 2))));
    const [x, y] = await ecran(page, 7.7, bas); await page.mouse.move(x, y + 9); await page.mouse.move(x, y + 3);
    await expect(page.locator('#plan [data-accroche]')).toHaveText('Mur, face extérieure'); const P = await points(page); expect(Math.min(...P.map((p) => Math.abs(p[1] - bas)))).toBeLessThan(.002); return bas;
  };
  const mince = await faces(); await page.keyboard.press('Escape'); await page.keyboard.press('v');
  await page.click('#ecp'); await page.locator('#fmenu [data-ecr="0"]').click(); await expect(page.locator('#ecp')).toHaveCount(0);
  const gros = await faces(); expect(gros - mince).toBeCloseTo(.3, 2);
  await page.keyboard.press('Escape'); await page.keyboard.press('v'); await page.locator('#plan').focus(); await page.keyboard.press('Control+z'); expect(await faces()).toBeCloseTo(mince, 3);
  await page.keyboard.press('Escape'); await page.keyboard.press('v'); await page.locator('#plan').focus(); await page.keyboard.press('Control+y'); await expect(page.locator('#svst')).toHaveAttribute('data-st', 'ok');
  await page.reload(); await expect(page.locator('#plan [data-room]')).toHaveCount(2); expect(await faces()).toBeCloseTo(gros, 3);
  expect(errs).toEqual([]);
});

test('un petit mur ferme un couloir : la pièce se crée et aucun autre mur ne s\'allonge', async ({ page }) => {
  const errs = erreurs(page);
  await maison(page, [['pt', [.3, 0], [2.8, 0], -1, .52], ['v', [.3, 4], [.3, 0], -1, .3], ['bg', [-4.2, 3.98], [-4.2, 1.18], -1, .6], ['bh', [-4.2, 1.18], [.3, 1.18], -1, .3], ['haut', [-4.8, -.52], [0, -.52], 1, .6]],
    [{ id: 'a', n: 'Cuisine', x: .3, y: 0, w: 2.5, d: 4 }, { id: 'b', n: 'Séjour', x: -4.2, y: 1.18, w: 4.5, d: 2.8, rk: 2 }]);
  // ce que les murs couvrent vraiment à l'écran, point par point
  const murs = () => page.evaluate(() => {
    const s = document.querySelector('#plan') as SVGSVGElement, H = 'url(#hpw)', E = [...s.querySelectorAll(`[fill="${H}"],[stroke="${H}"]`)] as SVGGeometryElement[], out: string[] = [];
    for (let x = -6.02; x < 3.6; x += .11) for (let y = -1.63; y < 4.8; y += .11) { const p = new DOMPoint(x, y); if (E.some((e) => e.getAttribute('fill') === H ? e.isPointInFill(p) : e.isPointInStroke(p))) out.push(x.toFixed(2) + ',' + y.toFixed(2)); }
    return out;
  });
  const avant = await murs(); expect(avant.length).toBeGreaterThan(200);
  await porteur(page); await page.fill('[data-wthk]', '30'); await page.keyboard.press('Enter');
  for (const y of [.08, .88]) { const [px, py] = await ecran(page, -4.8, y); await page.mouse.move(px + 3, py + (y < .5 ? 2 : -2)); await page.mouse.click(px + 1, py + (y < .5 ? 1 : -1)); }
  await expect(page.locator('#plan [data-room]')).toHaveCount(3); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  const apres = await murs(), neufs = apres.filter((p) => !avant.includes(p)).map((p) => p.split(',').map(Number));
  expect(avant.filter((p) => !apres.includes(p))).toEqual([]);
  expect(neufs.length).toBeGreaterThan(5); expect(neufs.filter(([x, y]) => x < -5.11 || x > -4.49 || y < .07 || y > .89)).toEqual([]);
  expect(errs).toEqual([]);
});

test('un mur choisi a le même contour orange, sur le mur dessiné, quel que soit son type, seul ou avec d\'autres', async ({ page }) => {
  const errs = erreurs(page);
  // deux pièces séparées par une cloison ; façade du haut tracée (40), les autres d'office (50) ; deux murs seuls de 30 cm, épaisseur d'un seul côté
  await maison(page, [['f', [0, 0], [4, 0], -1, .4], ['l', [5, 4.1], [5, 5.2], -1, .3], ['c', [-2, 4.4], [2, 4.4], 1, .3], ['j', [3.2, 4.1], [3.2, 5.2], -1, .3, 'demol']],
    [{ id: 'a', n: 'Séjour', x: 0, y: 0, w: 4, d: 3 }, { id: 'b', n: 'Cuisine', x: 4, y: 0, w: 3, d: 3, rk: 2 }]);
  const contours = () => page.locator('#plan [data-choisi]').evaluateAll((L) => L.map((e) => { const b = (e as SVGGraphicsElement).getBBox(), s = document.querySelector('#plan') as SVGSVGElement, k = 1.5 * s.viewBox.baseVal.width / s.clientWidth;
    return { fill: e.getAttribute('fill'), stroke: e.getAttribute('stroke'), trait: Math.round(+e.getAttribute('stroke-width')! / k * 10), b: [b.x + k, b.y + k, b.x + b.width - k, b.y + b.height - k].map((v) => Math.round(v * 100) / 100 + 0) }; }));
  const clic = async (x: number, y: number, m: any = {}) => { const [px, py] = await ecran(page, x, y); await page.mouse.click(px, py, m); };
  const MURS: [string, number, number, number[]][] = [
    ['façade tracée', 1, -.2, [-.5, -.4, 4, 0]], ['façade d\'office', 1, 3.25, [-.5, 3, 7.5, 3.5]], ['cloison entre deux pièces', 4.035, 2.4, [4, 0, 4.07, 3]], ['mur seul', 5.15, 4.5, [5, 4.1, 5.3, 5.2]],
  ];
  const vus = [];
  for (const [nom, x, y, b] of MURS) {
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await clic(x, y); const L = await contours(); expect(L, nom).toHaveLength(1);
    for (let i = 0; i < 4; i++) expect(Math.abs(L[0].b[i] - b[i]), `${nom} ${L[0].b}`).toBeLessThan(.02);
    vus.push(JSON.stringify([L[0].fill, L[0].stroke, L[0].trait]));
    expect(await page.locator('#plan [data-wall] [stroke="var(--acc)"]').count(), nom).toBe(0); // plus aucun mur rempli d'orange
  }
  expect(new Set(vus).size).toBe(1);
  // plusieurs murs : chacun son contour, exactement là où il est dessiné
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await clic(5.15, 4.5); await page.keyboard.down('Shift'); await clic(0, 4.55); await page.keyboard.up('Shift');
  const L = await contours(); expect(L.map((c) => c.b).sort()).toEqual([[-2, 4.4, 2, 4.7], [5, 4.1, 5.3, 5.2]].sort()); expect(new Set([...vus, ...L.map((c) => JSON.stringify([c.fill, c.stroke, c.trait]))]).size).toBe(1);
  // un mur à démolir, vu « Après travaux », garde lui aussi son contour
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.getByRole('button', { name: 'Après travaux', exact: true }).click(); await clic(3.35, 4.4);
  const J = await contours(); expect(J.map((c) => c.b)).toEqual([[3.2, 4.1, 3.5, 5.2]]); expect(vus).toContain(JSON.stringify([J[0].fill, J[0].stroke, J[0].trait]));
  expect(errs).toEqual([]);
});

/** Bouts du mur `id` tel qu'il est enregistré. */
const mur = (page: Page, id: string) => page.evaluate(async (id) => {
  const db = await new Promise<IDBDatabase>((ok) => { const r = indexedDB.open('ma-reno'); r.onsuccess = () => ok(r.result); });
  const w = await new Promise<any>((ok) => { const r = db.transaction('docs').objectStore('docs').get(`house/local/walls/${id}`); r.onsuccess = () => ok(r.result); }); return w && [w.a, w.b];
}, id);

// un gros mur vertical (60, de x = -0,6 à 0) ; un mur horizontal posé juste dessus, dont le bout s'arrête avant la face extérieure
for (const [nom, h] of [['trait en bas', ['h', [4, 0], [-.35, 0], 1, .3]], ['trait en haut', ['h', [4, -.3], [-.35, -.3], -1, .3]], ['centré', ['h', [4, -.15], [-.35, -.15], 0, .3]]] as [string, Mur][])
  test(`allonger un mur montre les points de l'autre et s'aligne sur ses faces, ${nom}`, async ({ page }) => {
    const errs = erreurs(page), y = h[1][1];
    await maison(page, [['v', [0, 0], [0, 3], 1, .6], h]);
    let [mx, my] = await ecran(page, 2, -.15); await page.mouse.click(mx, my); await expect(page.locator('#plan [data-wh]')).toHaveCount(2);
    const T = page.locator('#plan [data-accroche]'), px = (await ecran(page, 1, 0))[0] - (await ecran(page, 0, 0))[0], ec = 7 / px;
    const tire = async (de: number, x: number, n: string, bout: number) => {
      const [ax, ay] = await ecran(page, de, -.15), [bx, by] = await ecran(page, x, -.15);
      await page.mouse.move(ax, ay); await page.mouse.down(); await page.mouse.move((ax + bx) / 2, ay, { steps: 3 }); await page.mouse.move(bx, by + 2, { steps: 3 });
      await expect(T).toHaveText(n); const P = await points(page); for (const k of [-.6, -.3, 0]) expect(P.some((q) => Math.abs(q[0] - k) < .004 && q[1] < .001 && q[1] > -.301), `point ${k}`).toBe(true);
      await page.mouse.up(); await expect.poll(() => mur(page, 'h')).toEqual([[4, y], [bout, y]]);
      expect(await mur(page, 'v')).toEqual([[0, 0], [0, 3]]);
    };
    await tire(-.35, -.6 - ec, 'Autre face du mur', -.6);
    await tire(-.6, ec, 'Au ras du mur', 0);
    expect(errs).toEqual([]);
  });

test('allonger un mur relié à un autre : sur sa face, l\'autre reste en place ; plus loin, il suit', async ({ page }) => {
  const errs = erreurs(page);
  await maison(page, [['v', [-.3, 0], [-.3, 3], 0, .6], ['h', [4, 0], [-.3, 0], 1, .3]]);
  const [mx, my] = await ecran(page, 2, -.15); await page.mouse.click(mx, my); await expect(page.locator('#plan [data-wh]')).toHaveCount(2);
  const px = (await ecran(page, 1, 0))[0] - (await ecran(page, 0, 0))[0], c = await page.locator('#plan [data-wh=b] circle').last().evaluate((c) => [+c.getAttribute('cx')!, +c.getAttribute('cy')!]);
  expect(c[0]).toBeCloseTo(-.6, 3); // le rond est au bout du mur dessiné
  const tire = async (de: number, x: number) => { const [ax, ay] = await ecran(page, de, c[1]), [bx] = await ecran(page, x, 0); await page.mouse.move(ax, ay); await page.mouse.down(); await page.mouse.move((ax + bx) / 2, ay, { steps: 3 }); await page.mouse.move(bx, ay, { steps: 3 }); await page.mouse.up() };
  await tire(-.6, -.6 - 6 / px); await page.waitForTimeout(150); expect(await mur(page, 'h')).toEqual([[4, 0], [-.3, 0]]); // il y est déjà
  await tire(-.6, 5 / px); await expect.poll(() => mur(page, 'h')).toEqual([[4, 0], [0, 0]]); expect(await mur(page, 'v')).toEqual([[-.3, 0], [-.3, 3]]);
  await page.keyboard.press('Control+z'); await expect.poll(() => mur(page, 'h')).toEqual([[4, 0], [-.3, 0]]);
  await page.mouse.click(mx, my); await tire(-.6, 1.6); await expect.poll(async () => (await mur(page, 'h'))[1][0]).toBeGreaterThan(1); expect((await mur(page, 'v'))[0]).toEqual((await mur(page, 'h'))[1]);
  expect(errs).toEqual([]);
});

test('voisin épaissi de 30 à 60 : cote intérieure, épaisseur du voisin et cote totale, au bout du mur dessiné ; les deux se tapent', async ({ page }) => {
  const errs = erreurs(page);
  await maison(page, [['v', [0, 0], [0, -3], -1, .3], ['h', [0, 0], [3, 0], 1, .6]]);
  const choisir = async (x: number, y: number) => { const [a, b] = await ecran(page, x, y); await page.mouse.click(a, b) };
  await choisir(-.15, -.5); const ep = page.locator('[data-wf=t]'); await expect(ep).toHaveValue('30'); await ep.fill('60'); await ep.press('Enter'); await page.click('#fmenu [data-echoix="0"]');
  await page.keyboard.press('Escape'); await choisir(1.5, .3); const I = page.locator('[data-wf=len]'), L = page.locator('[data-wf=tot]'), c = (n: string) => page.locator(`#plan [data-cmur=${n}]`);
  const rond = async () => (await page.locator('#plan [data-wh=a] circle').last().evaluate((c) => +c.getAttribute('cx')!));
  await expect(L).toHaveValue('360'); await expect(I).toHaveValue('300'); await expect(c('dedans')).toHaveText(/^300/); await expect(c('mur')).toHaveText(/^60/); await expect(c('total')).toHaveText(/^360/); expect(await rond()).toBeCloseTo(-.6, 3);
  await L.fill('400'); await L.press('Enter'); await expect.poll(() => mur(page, 'h')).toEqual([[0, 0], [3.4, 0]]); await expect(L).toHaveValue('400');
  await I.fill('250'); await I.press('Enter'); await expect.poll(() => mur(page, 'h')).toEqual([[0, 0], [2.5, 0]]); await expect(L).toHaveValue('310');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await expect(page.locator('#plan [data-cmur]')).toHaveCount(0); // rien de choisi : le dessin seul
  expect(errs).toEqual([]);
});

test('la buanderie : supprimer le mur du haut l\'enlève vraiment ; tirer son bout ne fait rien apparaître', async ({ page }) => {
  const errs = erreurs(page);
  // mur de gauche de 60 épaissi autour de sa ligne, mur de 30 au-dessus, pièce posée sur leurs lignes ; les murs du niveau font 50
  await maison(page, [['v', [0, .3], [0, 4], 0, .6], ['h', [0, 0], [3.3, 0], 1, .3], ['d', [3.3, -2], [3.3, 4], -1, .6], ['b', [0, 4], [3.3, 4], -1, .3]], [{ id: 'p', n: 'Buanderie', x: 0, y: 0, w: 3.3, d: 4, col: 1 }], [{ id: 'o', kind: 'porte', dir: 'h', x: 2.6, y: 0, w: .9 }]);
  const facades = () => page.locator('#plan').evaluate((s) => (s.innerHTML.match(/fill="url\(#hpw\)"/g) || []).length), clic = async () => { const [x, y] = await ecran(page, 1, .15); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.mouse.click(x, y); await expect(page.locator('#plan [data-wh=a]')).toHaveCount(1) };
  const n = await facades(); await clic();
  const [ax, ay] = await page.locator('#plan [data-wh=a] circle').last().evaluate((c) => { const r = c.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }), [bx] = await ecran(page, .7, 0);
  await page.mouse.move(ax, ay); await page.mouse.down(); await page.mouse.move((ax + bx) / 2, ay, { steps: 3 }); await page.mouse.move(bx, ay, { steps: 3 }); const pendant = await facades(), secours = await page.locator('#plan line[stroke-linecap=square][stroke="#16171b"]').count(); await page.mouse.up();
  await expect.poll(async () => (await mur(page, 'h'))[0][0]).toBeGreaterThan(.5); expect(secours, 'dessin de secours pendant le geste').toBe(0); expect(pendant).toBeLessThanOrEqual(n); expect(await facades()).toBeLessThanOrEqual(n);
  await page.keyboard.press('Control+z'); await expect.poll(() => mur(page, 'h')).toEqual([[0, 0], [3.3, 0]]);
  await clic(); await page.getByRole('button', { name: 'Supprimer ce mur' }).click(); await expect.poll(() => mur(page, 'h')).toBeFalsy(); await expect(page.locator('#plan [data-open]')).toHaveCount(0);
  expect(await facades()).toBeLessThan(n); await expect(page.locator('#plan')).toContainText('Buanderie');
  await page.keyboard.press('Control+z'); await expect.poll(() => mur(page, 'h')).toEqual([[0, 0], [3.3, 0]]); await expect(page.locator('#plan [data-open]').first()).toBeAttached(); expect(await facades()).toBe(n);
  await clic(); await page.getByRole('button', { name: "Remettre l'épaisseur du niveau" }).click(); await expect(page.locator('[data-wf=t]')).toHaveValue('50');
  expect(errs).toEqual([]);
});

test('une pièce déjà enregistrée dont le contour entrait dans un mur : cadre, mesures et coins suivent les murs dessinés', async ({ page }) => {
  const errs = erreurs(page);
  const c = [[0, 0], [4.1, 0], [4.1, 1.25], [3.6, 1.25], [3.6, 5.8], [0, 5.8]];
  await maison(page, [['g', [-.6, 5.8], [-.6, 0], 1, .6], ['h', [-.6, 0], [3.6, 0], -1, .6], ['b', [3.6, 5.8], [-.6, 5.8], -1, .6], ['d1', [3.5, 0], [3.5, 1.25], .6667, .6], ['d2', [3, 1.25], [3, 7], -1, .6]],
    [{ id: 'p', n: 'Pièce 9', x: -.6, y: 0, w: 4.1, d: 5.8, poly: c, col: 1 }, { id: 'l', n: 'Salon', x: 6, y: 0, w: 5, d: 4, poly: [[0, 0], [3, 0], [3, 2], [5, 2], [5, 4], [0, 4]] }]);
  const choisir = async (x, y) => { await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.mouse.click(...await ecran(page, x, y)); }, menu = page.locator('#fmenu');
  await choisir(1, 4.6); await expect(menu.locator('[data-rf=w]')).toHaveValue('300'); await expect(menu.locator('[data-rf=d]')).toHaveValue('580'); await expect(menu).not.toContainText('Forme libre'); await expect(menu.locator('[data-rrect]')).toHaveCount(0);
 
  await coin(menu); await menu.getByRole('button', { name: 'Coin haut gauche' }).click(); await expect(menu.locator('[data-coinf$=":0"]')).toHaveValue('90'); await expect(menu.locator('[data-rf=w]')).toHaveValue('300');
 
  await page.keyboard.press('Escape'); await page.keyboard.press('Control+z'); await choisir(1, 4.6);
  await menu.locator('[data-rf=w]').fill('320'); await page.keyboard.press('Enter'); await expect(menu.locator('[data-rf=w]')).toHaveValue('320'); await expect(menu.locator('[data-rf=d]')).toHaveValue('580');
 
  await choisir(7, 3); await expect(menu).toContainText('Forme libre'); await expect(menu.locator('[data-rrect]')).toContainText('Agrandir en rectangle, 500 × 400');
  await menu.locator('[data-rrect]').click(); await expect(menu.locator('[data-rf=w]')).toHaveValue('500');
  expect(errs).toEqual([]);
});

test('couper un coin entre des murs tracés : l\'ancien angle disparaît, « Annuler » remet tout, et un angle resté d\'avant s\'enlève', async ({ page }) => {
  const errs = erreurs(page), M: Mur[] = [['g', [-.6, 5.8], [-.6, 0], 1, .6], ['h', [-.6, 0], [3.6, 0], -1, .6], ['b', [3.6, 5.8], [-.6, 5.8], -1, .6], ['d', [3, 0], [3, 5.8], -1, .6]];
  const P = { id: 'p', n: 'Atelier', type: 'autre', col: 1, x: -.6, y: 0, w: 3.6, d: 5.8 }, menu = page.locator('#fmenu');
  const choisir = async () => { await pose(page); const [x, y] = await ecran(page, 1.8, 5); await page.mouse.click(x, y); await expect(page.locator('#r-n')).toHaveValue('Atelier'); if (!await menu.getByRole('button', { name: 'Coin haut gauche' }).isVisible()) await coin(menu); };
  // un mur est-il dessiné à cet endroit ? Lu sur l'écran : son motif ou son trait
  const noir = (x: number, y: number) => page.evaluate(([x, y]) => { const s = document.querySelector('#plan') as SVGSVGElement, p = s.createSVGPoint(); p.x = x; p.y = y; return [...s.querySelectorAll<SVGGeometryElement>('path[fill="url(#hpw)"]')].some((e) => e.isPointInFill(p)) || [...s.querySelectorAll<SVGGeometryElement>('[data-wall] line:not([stroke=transparent])')].some((e) => e.isPointInStroke(p)); }, [x, y]);
  await maison(page, M, [P]); await choisir(); expect(await noir(-.3, .5)).toBe(true);
  await menu.getByRole('button', { name: 'Coin haut gauche' }).click(); await expect.poll(() => noir(-.4, -.4)).toBe(false); expect(await noir(-.3, 3)).toBe(true); expect(await noir(2.5, -.3)).toBe(true);
  await expect(page.locator('[data-rf=w]')).toHaveValue('300'); await expect(menu.locator('[data-coinw]')).toHaveCount(0);
  await page.keyboard.press('Control+z'); await expect.poll(() => noir(-.4, -.4)).toBe(true); await expect.poll(() => noir(.3, .3)).toBe(false);
  // maison d'avant : le coin est coupé, l'angle de murs est resté
  await maison(page, M, [{ ...P, poly: [[1.8, 0], [3.6, 0], [3.6, 5.8], [0, 5.8], [0, 3.75]] }]); await choisir(); expect(await noir(-.3, .5)).toBe(true);
  await menu.getByRole('button', { name: 'Enlever l\'ancien angle de murs' }).click(); await expect.poll(() => noir(-.3, .5)).toBe(false); await expect(menu.locator('[data-coinw]')).toHaveCount(0); await expect(page.locator('[data-rf=w]')).toHaveValue('300');
  if (process.env.VUE) await page.screenshot({ path: process.env.VUE });
  expect(errs).toEqual([]);
});
