import type { Page } from '@playwright/test';
import { test, expect } from './base-simulee';
import { erreurs, exemple, vers, piece, partie, menu } from './outils';

// Lot 3A (audit passe 4) : ouvertures et saisie du plan.

type Boite = { x: number; y: number; width: number; height: number };
const forme = (page: Page, n: string) => page.locator('#plan [data-room]', { hasText: n }).locator('rect,polygon').first();
const boite = async (page: Page, n: string) => (await forme(page, n).boundingBox())!;
const centre = (b: Boite) => [b.x + b.width / 2, b.y + b.height / 2] as const;
const msg = (page: Page) => page.locator('#toast.on #tmsg');
async function plan(page: Page) {
  await exemple(page);
  await vers(page, 'plan');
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
  await page.locator('[data-dimafter]').press('Enter');
  await expect(page.locator('#dimpop [name=w]')).toBeFocused();
}
const parCotes = async (page: Page, w: string, d: string) => {
  await page.locator('#dimpop [name=w]').fill(w); await page.locator('#dimpop [name=d]').fill(d);
  await page.keyboard.press('Enter');
  await expect(page.locator('#rqpop [data-rq]').first()).toBeFocused();
};

test('Q19 : travaux supposés, à confirmer avant le budget', async ({ page }) => {
  const errs = erreurs(page);
  await neuve(page);
  await parCotes(page, '400', '350');
  await page.keyboard.press('Escape');
  await partie(page, 'travaux');
  await expect(page.locator('#r-prevu-sx')).toHaveText('Rénover (supposé)'); await expect(page.locator('#r-prevu')).toHaveValue('');
  await page.locator('.rmore > summary').click(); await page.locator('[data-fps=surf] > summary').click();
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
  await vers(page, 'plan');
  await choisir(page, 'Pièce 1');
  await partie(page, 'travaux'); await expect(page.locator('#r-prevu')).toHaveValue('renover');
  expect(errs).toEqual([]);
});

/** Va jusqu'à un champ avec Tab, comme au clavier. */
async function tab(page: Page, sel: string) {
  for (let i = 0; i < 30; i++) { if (await page.locator(sel).first().evaluate((e) => e === document.activeElement)) return; await page.keyboard.press('Tab'); }
  throw new Error('Champ non atteint au clavier : ' + sel);
}

/** Liste de la fenêtre de saisie, au clavier : ouvrir, descendre jusqu'à l'option, valider. */
async function liste(page: Page, nom: string, texte: RegExp) {
  await tab(page, `#dimpop [name=${nom}] + .sx`);
  await page.keyboard.press('ArrowDown');
  const L = page.locator('.pmenu .pmo[data-sxi]');
  await expect(L.first()).toBeVisible(); await page.keyboard.press('Home');
  for (let i = await L.evaluateAll((O, t) => O.findIndex((o) => new RegExp(t).test(o.textContent!)), texte.source); i > 0; i--) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.locator(`#dimpop [name=${nom}] + .sx`)).toHaveText(texte);
}

test('Q69 : une liste ouverte dès l\'arrivée de la fenêtre de saisie garde le focus', async ({ page }) => {
  await neuve(page); await parCotes(page, '400', '350'); await page.keyboard.press('Escape');
  const dans = await page.evaluate(async () => {
    document.querySelector<HTMLElement>('[data-kbpose=door]')!.click();
    await Promise.resolve(); // les listes de la fenêtre sont prêtes
    const b = document.querySelector<HTMLElement>('#dimpop [name=k] + .sx')!; b.focus(); b.click();
    await new Promise((ok) => setTimeout(ok, 120));
    return !!document.activeElement?.closest('.pmenu');
  });
  expect(dans).toBe(true);
});

test('Q24 : maison de trois pièces avec portes, fenêtre, mur et escalier, au clavier seul', async ({ page }) => {
  const errs = erreurs(page), k = page.keyboard;
  await page.goto('/');
  await page.locator('[data-begin]').focus(); await k.press('Enter');
  await page.locator('[data-dimafter]').focus(); await k.press('Enter');
  for (const [i, [w, d, type]] of [['500', '400', 'sejour'], ['300', '400', 'cuisine'], ['350', '400', 'chambre']].entries()) {
    if (i) await k.press('a');
    await expect(page.locator('#dimpop [name=w]')).toBeFocused();
    await k.type(w); await k.press('Tab'); await k.type(d); await k.press('Enter');
    await expect(page.locator('#rqpop [data-rq]').first()).toBeFocused();
    await tab(page, `[data-rq=${type}]`); await k.press('Enter');
    await expect(page.locator('#rqpop')).toHaveCount(0);
    await expect(page.locator('#plan')).toBeFocused();
  }
  // deux portes : séjour vers cuisine, puis cuisine vers chambre, à 40 cm du coin
  const D = page.locator('#plan [data-open]');
  await k.press('d');
  await expect(page.locator('#plan')).toHaveAttribute('aria-label', /Outil Porte/);
  for (const [n, piece, c] of [[1, 'Séjour', ''], [2, 'Chambre', '40']] as const) {
    await k.press('Enter');
    await expect(page.locator('#dimpop').getByRole('button', { name: /^Pièce / })).toBeFocused();
    await liste(page, 'r', new RegExp(piece));
    await expect(page.locator('#dimpop [name=m] option:checked')).toContainText('vers Cuisine');
    if (c) { await tab(page, '#dimpop [name=c]'); await k.type(c); }
    await tab(page, '#dimpop [type=submit]'); await k.press('Enter');
    await expect(D).toHaveCount(n);
    await expect(page.locator('#fmenu h2')).toHaveText('Porte');
    await expect(page.locator('#plan')).toBeFocused();
  }
  await expect(page.locator('[data-of=dl],[data-of=dr]').filter({ visible: true }).first()).toBeVisible();
  const G = await page.locator('[data-of=dl]').inputValue(), R = await page.locator('[data-of=dr]').inputValue();
  expect([G, R]).toContain('40');
  // la même place est refusée, et le message est relié au champ
  await k.press('Enter'); await liste(page, 'r', /Chambre/); await liste(page, 'm', /vers Cuisine/);
  await tab(page, '#dimpop [name=c]'); await k.type('60'); await k.press('Enter');
  await expect(page.locator('#dim-err')).toContainText('Déjà une porte');
  await expect(page.locator('#dimpop [name=c]')).toBeFocused();
  await k.press('Escape');
  await expect(page.locator('#plan')).toBeFocused();
  // fenêtre en façade
  await k.press('f'); await k.press('Enter');
  await expect(page.locator('#dimpop [name=m] option:checked')).toContainText('façade');
  await tab(page, '#dimpop [type=submit]'); await k.press('Enter');
  await expect(D).toHaveCount(3);
  // cloison d'un mètre dans le séjour, puis escalier
  await k.press('m'); await k.press('Enter');
  await expect(page.locator('#dimpop').getByRole('button', { name: /^Pièce / })).toBeFocused();
  await liste(page, 'r', /Séjour/); await tab(page, '#dimpop [name=c]'); await k.type('120'); await k.press('Tab'); await k.type('100'); await k.press('Enter');
  await expect(page.locator('#plan [data-wall]')).toHaveCount(1);
  await k.press('g'); await k.press('Enter');
  await expect(page.locator('#dimpop').getByRole('button', { name: /^Pièce / })).toBeFocused();
  await liste(page, 'r', /Séjour/); await tab(page, '#dimpop [type=submit]'); await k.press('Enter');
  await expect(page.locator('#plan [data-item]')).toHaveCount(1);
  await expect(page.locator('#fmenu h2')).toHaveText('Escalier');
  // les ouvertures figurent dans la fiche de la pièce
  await k.press('v');
  await page.locator('#fmenu [data-fmferme]').focus(); await k.press('Enter');
  // fermer la fiche recule dans l'historique, un instant plus tard : la recherche ouverte avant ce recul serait refermée par lui
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#plan');
  await k.press('Control+k'); await expect(page.locator('dialog.rech input')).toBeFocused(); await k.type('cuisine'); await k.press('Enter');
  await page.locator('#fmenu [data-partie=travaux]').focus(); await k.press('Enter');
  await page.locator('[data-fpd=ouv] summary').focus(); await k.press('Enter'); await expect(page.locator('.rops button')).toHaveCount(2);
  await page.locator('.rops button').first().focus(); await k.press('Enter');
  await expect(page.locator('#fmenu h2')).toHaveText('Porte');
  // tout s'annule, une action à la fois
  await expect(page.locator('#hundo')).toBeEnabled();
  expect(errs).toEqual([]);
});

test('Q24 : un mur qui traverse la pièce la coupe en deux, un escalier trop long est refusé', async ({ page }) => {
  await neuve(page);
  await parCotes(page, '500', '200');
  await page.keyboard.press('Escape');
  await page.keyboard.press('g'); await page.keyboard.press('Enter');
  await liste(page, 't', /bas du plan/);
  await page.locator('#dimpop [type=submit]').click();
  await expect(page.locator('#dim-err')).toContainText('n\'y tient pas');
  await expect(page.locator('#dimpop [name=l]')).toHaveAttribute('aria-invalid', 'true');
  await page.keyboard.press('Escape');
  await page.keyboard.press('m');
  await page.locator('#hint [data-kbpose]').click();
  await page.locator('#dimpop [type=submit]').click();
  await expect(page.locator('#plan [data-room]')).toHaveCount(2);
  await page.keyboard.press('Control+z');
  await expect(page.locator('#plan [data-room]')).toHaveCount(1);
});

test('Q69 : fenêtre « Ajouter une pièce », arrière-plan inerte et erreur reliée au champ', async ({ page }) => {
  await neuve(page);
  expect(await page.locator('#app').evaluate((e) => !!e.closest('[inert]'))).toBe(true);
  for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); expect(await page.evaluate(() => { const a = document.activeElement!; return a === document.body || !!a.closest('#dimpop'); })).toBe(true); }
  const w = page.locator('#dimpop [name=w]'), d = page.locator('#dimpop [name=d]');
  await w.fill('4,00'); await d.fill('350'); await page.keyboard.press('Enter');
  await expect(w).toBeFocused();
  await expect(w).toHaveAttribute('aria-invalid', 'true');
  await expect(w).toHaveAttribute('aria-describedby', 'dim-err');
  await expect(page.locator('#dim-err')).toContainText(/^Largeur\u00a0: entre 50/);
  await page.locator('[data-dimfix]', { hasText: 'Vouliez-vous dire 400 cm ?' }).click();
  await expect(w).toHaveValue('400');
  await expect(page.locator('#dim-err')).toBeHidden();
  await d.fill(''); await page.keyboard.press('Enter');
  await expect(d).toBeFocused();
  await expect(page.locator('#dim-err')).toContainText('Profondeur : indiquez une valeur');
  await page.keyboard.press('Escape');
  await expect(page.locator('#dimpop')).toHaveCount(0);
  expect(await page.locator('#app').evaluate((e) => !!e.closest('[inert]'))).toBe(false);
});

test('Q54 : valeurs impossibles refusées sous le champ, l\'ancienne revient', async ({ page }) => {
  const errs = erreurs(page);
  await plan(page);
  await choisir(page, 'Bureau');
  const w = page.locator('[data-rf=w]'), avant = await w.inputValue(), err = page.locator('#ferr');
  for (const v of ['0', '-300', '', '99999']) {
    await w.fill(v); await page.keyboard.press('Enter');
    await expect(err, v).toContainText('L\'ancienne valeur est gardée');
    await expect(w).toHaveValue(avant);
    await expect(w).toBeFocused();
    await expect(w).toHaveAttribute('aria-describedby', 'ferr');
  }
  await expect(page.locator('#hundo')).toBeDisabled();
  // valeur tapée dans une autre unité : proposée, puis prise en un clic
  await w.fill('4'); await page.keyboard.press('Enter');
  await page.locator('[data-valfix]', { hasText: '400 cm' }).click();
  await expect(w).toHaveValue('400');
  await expect(err).toHaveCount(0);
  await page.keyboard.press('Control+z');
  // ouverture : plus large que son mur
  await partie(page, 'travaux'); await page.click('[data-fpd=ouv] summary'); await page.locator('.rops button').first().click();
  const l = page.locator('[data-of=w]'), l0 = await l.inputValue();
  await l.fill('4000'); await page.keyboard.press('Enter');
  await expect(err).toContainText('Largeur : entre');
  await expect(l).toHaveValue(l0);
  expect(errs).toEqual([]);
});

test('Q54 : une ouverture sur une autre est refusée, à la pose et en la glissant', async ({ page }) => {
  await neuve(page);
  await parCotes(page, '600', '400');
  await page.keyboard.press('Escape');
  const b = await boite(page, 'Pièce 1'), y = b.y + 2, D = page.locator('#plan [data-open]');
  await page.keyboard.press('f');
  await page.mouse.move(b.x + b.width * .3, y); await page.mouse.click(b.x + b.width * .3, y);
  await expect(D).toHaveCount(1);
  await page.keyboard.press('f');
  await page.mouse.move(b.x + b.width * .32, y);
  await expect(page.locator('#plan g[pointer-events=none] [stroke="var(--bad)"]').first()).toBeAttached();
  await page.mouse.click(b.x + b.width * .32, y);
  await expect(msg(page)).toContainText('Déjà une porte ou une fenêtre');
  await expect(D).toHaveCount(1);
  await page.mouse.click(b.x + b.width * .8, y);
  await expect(D).toHaveCount(2);
  await page.keyboard.press('v');
  const O = await ouvertures(page);
  await tirer(page, b.x + b.width * .8, y, b.x + b.width * .33, y);
  await expect(msg(page)).toContainText('recouvrirait');
  expect(await ouvertures(page)).toEqual(O);
});

test('Q54 : un tracé trop petit est expliqué', async ({ page }) => {
  await neuve(page);
  await page.keyboard.press('Escape');
  await page.keyboard.press('p');
  const s = (await page.locator('#stage').boundingBox())!, x = s.x + s.width / 2, y = s.y + s.height / 2;
  await tirer(page, x, y, x + 200, y + 3);
  await expect(msg(page)).toContainText('Trop petit pour une pièce');
  await expect(page.locator('#plan [data-room]')).toHaveCount(0);
});

test('Q61 : un clic sur le type valide la pièce, un nom saisi est gardé', async ({ page }) => {
  const errs = erreurs(page);
  await neuve(page);
  await parCotes(page, '400', '350');
  await expect(page.locator('[data-rqok]')).toBeHidden();
  await page.click('[data-rq=chambre]');
  await expect(page.locator('#rqpop')).toHaveCount(0);
  await expect(page.locator('#r-n')).toHaveValue('Chambre');
  await expect(page.locator('#plan')).toBeFocused();
  await page.keyboard.press('a');
  await parCotes(page, '300', '350');
  await page.locator('#rq-n').fill('Chambre d\'amis');
  await expect(page.locator('[data-rqok]')).toBeVisible();
  await page.click('[data-rq=chambre]');
  await expect(page.locator('#r-n')).toHaveValue('Chambre d\'amis');
  // la même, sans nom : numérotée ; puis un nom seul, avec Entrée
  await page.locator('#plan').focus(); await page.keyboard.press('a');
  await parCotes(page, '300', '350');
  await page.click('[data-rq=chambre]');
  await expect(page.locator('#r-n')).toHaveValue('Chambre 3');
  await page.keyboard.press('a');
  await parCotes(page, '300', '350');
  await page.locator('#rq-n').fill('Atelier'); await page.keyboard.press('Enter');
  await expect(page.locator('#r-n')).toHaveValue('Atelier');
  expect(errs).toEqual([]);
});

/** Lâche un fichier sur la page, comme depuis le bureau. */
async function deposer(page: Page, cible: string, nom = 'plan.png', lacher = true) {
  const dt = await page.evaluateHandle(async (n) => {
    const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, 400, 300); x.strokeRect(40, 40, 320, 220);
    const b = await new Promise<Blob>((r) => c.toBlob((z) => r(z!), 'image/png')), d = new DataTransfer(); d.items.add(new File([b], n, { type: 'image/png' })); return d;
  }, nom);
  await page.dispatchEvent(cible, 'dragover', { dataTransfer: dt });
  if (lacher) await page.dispatchEvent(cible, 'drop', { dataTransfer: dt });
}

test('Q38, Q59 : plan déposé sur le plan, détection annoncée, remplacement confirmé', async ({ page }) => {
  const errs = erreurs(page);
  await neuve(page);
  await parCotes(page, '400', '350'); await page.click('[data-rq=sejour]');
  await page.click('#fmenu [data-fmferme]'); await menu(page, '#tools [data-calque]');
  await expect(page.locator('#det-acc')).toHaveText('Avec un compte, les pièces peuvent être repérées automatiquement.');
  await deposer(page, '#plan', 'rdc.png', false);
  await expect(page.locator('#dropz')).toContainText('Déposez votre plan ici');
  await deposer(page, '#plan', 'rdc.png');
  await expect(page.locator('#dropz')).toHaveCount(0);
  await expect(page.locator('#sc h2')).toHaveText('Votre plan de fond');
  await expect(page.locator('#plan image')).toHaveCount(1);
  // un second plan ne remplace pas le premier sans le demander
  await expect(page.locator('#plan image')).toHaveAttribute('href', /^blob:/);
  const src = await page.locator('#plan image').getAttribute('href');
  await deposer(page, '#plan', 'autre.png');
  await expect(page.locator('#sc [role=alert]')).toContainText('« autre.png »');
  await expect(page.locator('[data-depot="1"]')).toBeFocused();
  await page.click('[data-depot="0"]');
  await expect(page.locator('[data-depot]')).toHaveCount(0);
  expect(await page.locator('#plan image').getAttribute('href')).toBe(src);
  await deposer(page, '#plan', 'autre.png'); await page.click('[data-depot="1"]');
  await expect.poll(() => page.locator('#plan image').getAttribute('href')).not.toBe(src);
  // à côté du plan : rien ne se passe, la page reste
  await deposer(page, '#sheet');
  await expect(page.locator('[data-depot]')).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('Q38 : déposer un plan sur une maison vide crée le rez-de-chaussée', async ({ page }) => {
  await page.goto('/?m=local');
  await page.locator('[data-startcal]').first().waitFor();
  await deposer(page, '#stage');
  await expect(page.locator('#plan image')).toHaveCount(1);
  await expect(page.locator('#sc')).toContainText('Rez-de-chaussée');
});

test('Q56 : contour orange de la pièce, du mur et de l\'ouverture survolés', async ({ page }) => {
  const errs = erreurs(page);
  await plan(page);
  const b = await boite(page, 'Bureau'), g = page.locator('#hovg > *');
  const cadre = async () => (await g.boundingBox())!;
  await page.mouse.move(...centre(b));
  await expect(g).toHaveCount(1);
  expect(await g.getAttribute('stroke')).toBe('var(--acc)');
  expect(Math.abs((await cadre()).width - b.width)).toBeLessThan(6);
  // sélectionnée, elle a déjà son cadre
  await page.mouse.click(...centre(b)); await page.mouse.move(b.x + b.width / 2 + 9, b.y + b.height / 2);
  await expect(g).toHaveCount(0);
  // ouverture, puis mur
  const O = Object.values(await ouvertures(page))[0];
  await page.mouse.move(O[0], O[1]);
  await expect(page.locator('#hovg rect')).toHaveCount(1);
  const s = await boite(page, 'Séjour');
  let mur = false;
  for (let y = s.y + 12; y < s.y + s.height && !mur; y += 9) { await page.mouse.move(s.x + 1, y); mur = (await page.locator('#hovg polygon').count()) === 1; }
  expect(mur).toBe(true);
  // la souris partie, plus rien
  await page.mouse.move(5, 5);
  await expect(g).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('au doigt, pincer avec l\'outil Porte zoome sans rien poser ; un simple appui pose', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true }), page = await ctx.newPage(), errs = erreurs(page);
  await plan(page);
  const cdp = await ctx.newCDPSession(page), D = page.locator('#plan [data-open]'), n = await D.count(), b = await boite(page, 'Séjour');
  const doigts = (type: string, p: number[][]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p.map(([x, y], id) => ({ x, y, id })) } as any);
  await page.locator('#plan').focus(); await page.keyboard.press('d');
  const x = b.x + 1, y = b.y + b.height * .3, k = async () => (await boite(page, 'Séjour')).width;
  const w0 = await k();
  await doigts('touchStart', [[x, y]]);
  await doigts('touchStart', [[x, y], [x + 120, y]]);
  for (const d of [150, 190, 240]) await doigts('touchMove', [[x, y], [x + d, y]]);
  await doigts('touchEnd', []);
  await expect(D).toHaveCount(n);
  expect(await k()).toBeGreaterThan(w0 * 1.3);
  await expect(page.locator('#hundo')).toBeDisabled();
  // un appui simple pose toujours
  await page.keyboard.press('0');
  const c = await boite(page, 'Séjour'); let pose = false;
  for (const f of [.15, .3, .5, .7, .85]) { await page.touchscreen.tap(c.x + 1, c.y + c.height * f); await page.waitForTimeout(80); if ((await D.count()) === n + 1) { pose = true; break; } }
  expect(pose).toBe(true);
  expect(errs).toEqual([]);
  await ctx.close();
});
