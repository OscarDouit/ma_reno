import { expect, test, type Page } from '@playwright/test';
import { cloisonPx, erreurs } from './outils';

// Audit passe 6, étape 2 : dessiner sans se battre (T6, T7, T9, T12 et points d'accroche). Noms et mesures inventés.
const depart = async (page: Page) => {
  await page.goto('/');
  await page.click('[data-begin]');
  await page.click('.how [data-start].p');
  await page.locator('#tools [data-tool=draw][aria-pressed=true]').waitFor();
};
const glisser = async (page: Page, x0: number, y0: number, x1: number, y1: number) => { await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x1, y1, { steps: 8 }); await page.mouse.up(); };
const boite = async (page: Page, i: number) => (await page.locator('#plan [data-room]').nth(i).boundingBox())!;
const echelle = (page: Page) => page.evaluate(() => (document.querySelector('#plan') as any).viewBox.baseVal.width / document.querySelector('#stage')!.clientWidth);
const L = (page: Page, k: string) => page.locator(`#rqpop [data-rqd=${k}]`);

test('T7 : on tape largeur et profondeur juste après le tracé ; T6 : la fenêtre s\'ouvre à côté de la pièce, sans la cacher', async ({ page }) => {
  const errs = erreurs(page);
  await depart(page);
  await glisser(page, 300, 220, 520, 400);
  await expect(L(page, 'w')).toBeFocused();
  // des mesures rondes à la souris
  expect(Number(await L(page, 'w').inputValue()) % 5).toBe(0); expect(Number(await L(page, 'd').inputValue()) % 5).toBe(0);
  const p = (await page.locator('#rqpop').boundingBox())!, b = await boite(page, 0);
  expect(p.x >= b.x + b.width || p.x + p.width <= b.x || p.y >= b.y + b.height || p.y + p.height <= b.y).toBe(true);
  // elle s'ouvre à côté, à hauteur de la pièce
  expect(p.x - b.x - b.width).toBeLessThan(60); expect(p.y - b.y - b.height).toBeLessThan(60); expect(p.y + p.height).toBeGreaterThan(b.y);
  await page.keyboard.type('421'); await page.keyboard.press('Tab');
  await expect(L(page, 'd')).toBeFocused();
  await page.keyboard.type('545'); await page.keyboard.press('Enter');
  await expect(page.locator('#rqpop [data-rq]').first()).toBeFocused();
  await expect(L(page, 'd')).toHaveJSProperty('defaultValue', '545'); // mesures appliquées à la pièce
  await page.keyboard.press('Enter');
  await expect(page.locator('#rqpop')).toHaveCount(0);
  // la barre partie, le menu montre les mesures gardées
  await expect(page.locator('[data-rf=w]')).toHaveValue('421'); await expect(page.locator('[data-rf=d]')).toHaveValue('545');
  await expect(page.locator('#r-n')).toHaveValue('Séjour');
  expect(errs).toEqual([]);
});

test('T7 : la pièce collée à droite d\'une voisine grandit vers la gauche ; Ctrl+Z annule le tracé', async ({ page }) => {
  await depart(page);
  await glisser(page, 500, 250, 700, 400); await page.click('[data-rq=sejour]');
  await page.click('#tools [data-tool=draw]'); await glisser(page, 380, 250, 500, 400);
  await expect(L(page, 'w')).toBeFocused(); const v = await boite(page, 0);
  await page.keyboard.type('300'); await page.keyboard.press('Enter');
  await expect(L(page, 'w')).toHaveJSProperty('defaultValue', '300'); // mesure appliquée à la pièce
  const [a, b] = [await boite(page, 0), await boite(page, 1)];
  expect(Math.abs(a.x - v.x)).toBeLessThan(1); expect(Math.abs(a.x - b.x - b.width - await cloisonPx(page))).toBeLessThan(2);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-rf=w]')).toHaveValue('300');
  await page.click('#tools [data-tool=draw]'); await glisser(page, 500, 480, 650, 600);
  await expect(L(page, 'w')).toBeFocused(); await page.keyboard.press('Control+z');
  await expect(page.locator('#plan [data-room]')).toHaveCount(2); await expect(page.locator('#rqpop')).toHaveCount(0);
});

test('T9 : glisser une pièce non choisie la déplace ; Maj trace un cadre ; un clic avec l\'outil Pièce choisit la pièce', async ({ page }) => {
  await depart(page);
  await glisser(page, 300, 250, 450, 400); await page.click('[data-rq=sejour]');
  await page.click('#tools [data-tool=select]'); await page.keyboard.press('Escape');
  const b = await boite(page, 0), x = b.x + b.width / 2, y = b.y + b.height * .75;
  await glisser(page, x, y, x + 120, y);
  await expect(page.locator('#toast')).toContainText('Pièce déplacée');
  const c = await boite(page, 0); expect(Math.abs(c.x - b.x - 120)).toBeLessThan(6);
  await page.keyboard.press('Escape');
  await page.keyboard.down('Shift'); await glisser(page, x + 120, y, x + 160, y + 160); await page.keyboard.up('Shift');
  expect(Math.abs((await boite(page, 0)).x - c.x)).toBeLessThan(1);
  await page.keyboard.press('Escape');
  await page.click('#tools [data-tool=draw]'); await page.mouse.click(x + 120, y);
  await expect(page.locator('#r-n')).toHaveValue('Séjour');
  await page.click('#tools [data-tool=draw]'); await page.mouse.click(820, 650);
  await expect(page.locator('#toast')).toContainText('glissez d\'un angle à l\'autre');
});

test('T12 : la pièce ajoutée par dimensions s\'aligne en bas, choix retenu pour la suivante', async ({ page }) => {
  await depart(page);
  await glisser(page, 300, 250, 450, 450); await page.click('[data-rq=sejour]');
  for (const [i, w] of [[1, '200'], [2, '150']] as [number, string][]) {
    await page.locator('#plan').focus(); await page.keyboard.press('a');
    await page.locator('#dimpop [name=w]').fill(w); await page.locator('#dimpop [name=d]').fill('150');
    if (i === 1) await page.locator('#dimpop [name=al]').selectOption('1', { force: true });
    await page.keyboard.press('Enter'); await page.locator('#dimpop [type=submit]').click({ timeout: 500 }).catch(() => {});
    await expect(page.locator('#dimpop')).toHaveCount(0); await page.locator('[data-rqno]').click();
    const [a, b] = [await boite(page, 0), await boite(page, i)];
    expect(Math.abs(a.y + a.height - b.y - b.height)).toBeLessThan(2);
  }
});

test('accroche : à l\'angle d\'une façade, trois points ; au centre, le mur la prolonge et la pièce se ferme', async ({ page }) => {
  const errs = erreurs(page);
  await depart(page);
  await glisser(page, 300, 250, 500, 450); await page.click('[data-rq=sejour]');
  await page.click('#tools [data-tool=wall]'); await page.click('[data-wkind=porteur]');
  await page.fill('[data-wthk=porteur]', '20'); await page.keyboard.press('Enter');
  const m = await echelle(page), b = await boite(page, 0), R = b.x + b.width, e = .3 / m, T = page.locator('#plan [data-accroche]');
  // haut droite : on prolonge la façade du haut vers la droite
  await page.mouse.move(R + 3, b.y - e / 2); await expect(T).toHaveText('Centre du mur');
  await page.mouse.move(R + 3, b.y - e * .9); await expect(T).toHaveText('Face extérieure');
  await page.mouse.move(R + 3, b.y - 1); await expect(T).toHaveText('Face intérieure');
  await page.mouse.move(R + 3, b.y - e / 2); await page.mouse.click(R + 3, b.y - e / 2);
  await page.mouse.move(R + 160, b.y - e / 2, { steps: 5 }); await page.mouse.click(R + 160, b.y - e / 2);
  const y2 = b.y + b.height + e / 2;
  await page.mouse.move(R + 160, y2, { steps: 5 }); await page.mouse.click(R + 160, y2);
  // le dernier mur revient sur la façade du bas : l'espace est fermé, la pièce se crée
  await page.mouse.move(R + 2, y2, { steps: 6 }); await page.mouse.click(R + 2, y2);
  await expect(page.locator('#plan [data-room]')).toHaveCount(2);
  expect(errs).toEqual([]);
});

test('accroche : au survol d\'un mur, son nom ; loin de lui, une ligne montre l\'alignement', async ({ page }) => {
  await depart(page);
  await glisser(page, 300, 250, 600, 450); await page.click('[data-rq=sejour]');
  await page.click('#tools [data-tool=wall]');
  const b = await boite(page, 0), T = page.locator('#plan [data-accroche]');
  await page.mouse.move(b.x + b.width * .4, b.y + b.height + 16); await expect(T).toHaveText('Mur, face extérieure');
  await page.mouse.move(b.x + 3, b.y + b.height + 120); await expect(T).toHaveText('Aligné');
  // un tracé qui part de là reste aligné avec le mur de gauche
  await page.mouse.click(b.x + 3, b.y + b.height + 120);
  await page.mouse.move(b.x + 100, b.y + b.height + 120, { steps: 3 }); await page.mouse.click(b.x + 100, b.y + b.height + 120);
  const w = await page.locator('#plan [data-wall] line').last().evaluate((l) => Math.min(+l.getAttribute('x1')!, +l.getAttribute('x2')!));
  const x = await page.locator('#plan [data-room] rect').first().evaluate((r) => +r.getAttribute('x')!);
  expect(Math.abs(w - x)).toBeLessThan(.002);
});

test('T7 : mesures tapées d\'une traite et validées aussitôt : aucune n\'est perdue', async ({ page }) => {
  const errs = erreurs(page);
  await depart(page);
  await glisser(page, 300, 220, 520, 400);
  await expect(L(page, 'w')).toBeFocused();
  for (const c of '421') await page.keyboard.press(c);
  await page.keyboard.press('Tab');
  for (const c of '545') await page.keyboard.press(c);
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  await expect(page.locator('#rqpop')).toHaveCount(0);
  await expect(page.locator('[data-rf=w]')).toHaveValue('421'); await expect(page.locator('[data-rf=d]')).toHaveValue('545');
  await expect(page.locator('#r-n')).toHaveValue('Séjour');
  expect(errs).toEqual([]);
});

test('mur porteur : à l\'épaisseur des façades d\'office, posé contre la face extérieure, épaisseur retenue pour la fois suivante', async ({ page }) => {
  const errs = erreurs(page);
  await depart(page);
  await glisser(page, 400, 250, 600, 450); await page.click('[data-rq=sejour]');
  await page.click('#tools [data-tool=wall]'); await page.click('[data-wkind=porteur]');
  await expect(page.locator('[data-wthk=porteur]')).toHaveValue('30');
  const m = await echelle(page), b = await boite(page, 0), e = .3 / m, bas = b.y + b.height, T = page.locator('#plan [data-accroche]');
  // angle bas gauche : au milieu du mur, puis sur sa face extérieure ; de là, il se pose contre elle
  await page.mouse.move(b.x - 3, bas + e / 2); await expect(T).toHaveText('Centre du mur');
  await page.mouse.move(b.x - 3, bas + e); await expect(T).toHaveText('Face extérieure');
  await page.mouse.click(b.x - 3, bas + e);
  await page.mouse.move(b.x - 150, bas + e, { steps: 5 }); await page.mouse.click(b.x - 150, bas + e); await page.keyboard.press('Escape');
  const trait = () => page.locator('#plan [data-wall] line').last().evaluate((l) => ({ y: +l.getAttribute('y1')!, t: +l.getAttribute('stroke-width')! }));
  const y0 = await page.locator('#plan [data-room] rect').first().evaluate((r) => +r.getAttribute('y')! + +r.getAttribute('height')!), w = await trait();
  expect(Math.abs(w.y - y0 - .45)).toBeLessThan(.01); // son milieu : une façade et demie sous la pièce
  expect(w.t).toBeGreaterThan(.25);
  // l'épaisseur tapée sert au mur suivant, et reste après un rechargement
  await page.click('#tools [data-tool=wall]'); await page.fill('[data-wthk=porteur]', '42'); await page.keyboard.press('Enter');
  await page.reload(); await page.click('#tools [data-tool=wall]'); await page.click('[data-wkind=porteur]');
  await expect(page.locator('[data-wthk=porteur]')).toHaveValue('42');
  expect(errs).toEqual([]);
});

for (const ep of [20, 60]) test(`point d'accroche : un mur de ${ep} cm part exactement du point choisi, et sa cote aussi`, async ({ page }) => {
  const errs = erreurs(page);
  await depart(page);
  await glisser(page, 400, 450, 600, 650); await page.click('[data-rq=sejour]');
  const m = await echelle(page), b = await boite(page, 0), R = b.x + b.width, e = .3 / m, t = ep / 100;
  const [X, Y] = await page.locator('#plan [data-room] rect').first().evaluate((r) => [+r.getAttribute('x')! + +r.getAttribute('width')!, +r.getAttribute('y')!]);
  const num = (l: Element) => ['x1', 'y1', 'x2', 'y2'].map((k) => +l.getAttribute(k)!);
  const cote = async () => parseFloat((await page.locator('#plan [data-cote-trait]').textContent())!) / 100;
  // [où viser, nom affiché, départ attendu, milieu du mur] : depuis la face intérieure la cote comprend la façade traversée ; depuis la face extérieure, non
  for (const [dx, dy, nom, y0, milieu] of [[1, -1, 'Face intérieure', 0, t / 2], [e / 2, -1, 'Centre du mur', 0, .15], [e, -1, 'Face extérieure', 0, .3 + t / 2], [1, -e, 'Face extérieure', -.3, t / 2], [e, -e, 'Angle extérieur', -.3, .3 + t / 2]] as [number, number, string, number, number][]) {
    await page.click('#tools [data-tool=wall]'); await page.click('[data-wkind=porteur]');
    await page.fill('[data-wthk=porteur]', String(ep)); await page.keyboard.press('Enter');
    await page.mouse.move(R + dx, b.y + dy); await expect(page.locator('#plan [data-accroche]')).toHaveText(nom); await page.mouse.click(R + dx, b.y + dy);
    await page.mouse.move(R + dx, b.y - 150, { steps: 6 });
    const a = await page.locator('#plan line[stroke="#26282e"][stroke-opacity=".7"]').evaluate(num);
    expect(Math.abs(a[0] - X - milieu)).toBeLessThan(.01); expect(Math.abs(a[1] - Y - y0)).toBeLessThan(.01);
    expect(Math.abs(await cote() - Math.abs(a[3] - a[1]))).toBeLessThan(.02);
    await page.keyboard.type('200'); await page.keyboard.press('Enter'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    await expect(page.locator('#plan [data-wall]')).toHaveCount(1);
    const w = await page.locator('#plan [data-wall] line').first().evaluate(num);
    expect(Math.abs(w[0] - X - milieu)).toBeLessThan(.01); expect(Math.abs(w[1] - Y - y0)).toBeLessThan(.01); expect(Math.abs(w[1] - w[3] - 2)).toBeLessThan(.01);
    await page.keyboard.press('Control+z'); await expect(page.locator('#plan [data-wall]')).toHaveCount(0);
  }
  expect(errs).toEqual([]);
});

test('face intérieure : changer de côté pendant le tracé, au menu ou avec X', async ({ page }) => {
  await depart(page);
  await glisser(page, 400, 450, 600, 650); await page.click('[data-rq=sejour]');
  await page.click('#tools [data-tool=wall]'); await page.click('[data-wkind=porteur]');
  const b = await boite(page, 0), R = b.x + b.width, x = () => page.locator('#plan line[stroke="#26282e"][stroke-opacity=".7"]').evaluate((l) => +l.getAttribute('x1')!);
  await page.mouse.move(R + 1, b.y - 1); await page.mouse.click(R + 1, b.y - 1); await page.mouse.move(R + 1, b.y - 150, { steps: 6 });
  const x0 = await x(); await page.keyboard.press('x'); const x1 = await x(); expect(x0 - x1).toBeCloseTo(.3, 2);
  await page.keyboard.press('x'); expect(x0 - await x()).toBeCloseTo(.15, 2);
  await page.click('[data-wcote]'); expect(await x()).toBeCloseTo(x0, 2);
});

test('outil angle : le trait suivant fait l\'angle tapé avec le mur précédent, le curseur choisit le côté', async ({ page }) => {
  const errs = erreurs(page);
  await depart(page);
  await page.click('#tools [data-tool=wall]'); await page.click('[data-wkind=cloison]');
  await page.mouse.move(400, 400); await page.mouse.click(400, 400); await page.mouse.move(600, 400, { steps: 4 }); await page.mouse.click(600, 400);
  await page.mouse.move(640, 480, { steps: 3 }); await page.keyboard.press('a'); await expect(page.locator('[data-wang]')).toBeFocused();
  await page.keyboard.type('135'); await expect(page.locator('#plan [data-angle]')).toHaveText('135°');
  await page.keyboard.press('Enter'); await expect(page.locator('[data-wlen]')).toBeFocused();
  await page.keyboard.type('200'); await page.keyboard.press('Enter');
  await expect(page.locator('[data-wang]')).toHaveValue(''); // l'angle ne vaut que pour ce trait
  await page.keyboard.press('Escape');
  await expect(page.locator('#plan [data-wall]')).toHaveCount(2);
  const murs = await page.locator('#plan [data-wall]').evaluateAll((L) => L.map((g) => { const l = g.querySelector('line')!; return ['x1', 'y1', 'x2', 'y2'].map((k) => +l.getAttribute(k)!); }));
  const biais = murs.find((w) => Math.abs(w[1] - w[3]) > .5)!;
  expect(Math.abs(Math.atan2(biais[3] - biais[1], biais[2] - biais[0]) * 180 / Math.PI - 45)).toBeLessThan(.2); // vers le bas à droite : le côté du curseur
  expect(errs).toEqual([]);
});

test('arrivée sur un mur : ses deux faces et son centre se prennent, même sur un mur tracé par l\'autre face', async ({ page }) => {
  const errs = erreurs(page);
  await depart(page);
  const outil = async () => { await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.click('#tools [data-tool=wall]'); await page.click('[data-wkind=porteur]'); await page.fill('[data-wthk=porteur]', '60'); await page.keyboard.press('Enter'); };
  const point = async (x: number, y: number) => { await page.mouse.move(x, y, { steps: 3 }); await page.mouse.click(x, y); };
  // deux murs debout ; le trait du second est sa face droite, la plus loin de l'arrivée
  await outil(); await point(320, 600); await point(320, 350);
  await outil(); await point(620, 250); await point(620, 600); await page.keyboard.press('x'); await page.keyboard.press('Escape');
  const milieux = () => page.locator('#plan [data-wall]').evaluateAll((L) => L.map((g) => { const M = (document.querySelector('#plan') as SVGSVGElement).getScreenCTM()!; return +g.querySelector('line')!.getAttribute('x1')! * M.a + M.e; }).sort((a, b) => a - b));
  await outil();
  const m = await echelle(page), e = .3 / m, T = page.locator('#plan [data-accroche]'), cote = async () => parseFloat((await page.locator('#plan [data-cote-trait]').textContent())!.replace(',', '.'));
  const [g, d] = await milieux(), gauche = g + e, face = d - e, autre = d + e, y = 420, libre = (face - gauche) * m * 100;
  await page.mouse.move(gauche - 2, y); await expect(T).toContainText('Mur'); await page.mouse.click(gauche - 2, y);
  for (const [x, nom, plus] of [[face - 12, 'Au ras du mur', 0], [face + 3, 'Au ras du mur', 0], [d, 'Centre du mur', 30], [autre - 3, 'Autre face du mur', 60], [autre + 8, 'Autre face du mur', 60]] as [number, string, number][]) {
    await page.mouse.move(x, y, { steps: 3 }); await expect(T).toHaveText(nom); expect(Math.abs(await cote() - libre - plus)).toBeLessThan(2);
  }
  await page.mouse.move(face - 12, y, { steps: 3 }); await page.mouse.click(face - 12, y);
  await expect(page.locator('#plan [data-wall]')).toHaveCount(3); await page.mouse.move(face - 80, y + 90); await expect(page.locator('#plan [data-cote-trait]')).toHaveCount(0); // arrivé : le tracé est fini
  expect(errs).toEqual([]);
});
