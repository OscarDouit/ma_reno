import type { Browser, Page } from '@playwright/test';
import { test, expect, COMPTES, MAISON, MOT_DE_PASSE, type BaseSimulee, type Compte } from './base-simulee';
import { erreurs } from './outils';

// Audit de la navigation (passe 5), étape 2, lot 2B : garder la destination.
// NT8 : à travers le choix du mot de passe. NT9 : au lancement. NO12 : en sortant de l'exemple. NO11 : entre le plan et la 3D.

const AUTRE = '20000000-0000-4000-8000-000000000002', NOUVEAU = 'nouveau-mot-de-passe';
/** Une seconde maison, dont le compte est propriétaire. */
const atelier = (base: BaseSimulee, compte: Compte) =>
  base.sql('insert into public.houses (id, name, created_by) values ($1, $2, $3)', [AUTRE, 'Atelier', COMPTES[compte].id]);
const params = (page: Page) => new URL(page.url()).searchParams;
const accueil = (page: Page) => page.getByRole('heading', { name: 'Mes maisons' });
async function choisir(page: Page) {
  await page.fill('[name=pw]', NOUVEAU); await page.fill('[name=pw2]', NOUVEAU); await page.keyboard.press('Enter');
}
const connecter = async (page: Page, compte: Compte) => {
  await page.fill('[name=email]', COMPTES[compte].email); await page.fill('[name=pw]', MOT_DE_PASSE); await page.keyboard.press('Enter');
};
/** Demande un nouveau mot de passe depuis l'écran de connexion ; rend l'adresse de retour confiée à l'e-mail. */
async function oubli(page: Page, compte: Compte) {
  await page.fill('[name=email]', COMPTES[compte].email);
  const [r] = await Promise.all([page.waitForRequest(/auth\/v1\/recover/), page.click('[data-magic]')]);
  await expect(page.getByRole('heading', { name: 'Regardez vos e-mails' })).toBeVisible();
  return new URL(new URL(r.url()).searchParams.get('redirect_to')!);
}
const telephone = { viewport: { width: 390, height: 664 }, screen: { width: 390, height: 664 }, hasTouch: true, isMobile: true };

test.describe('NT8 : le mot de passe ne fait pas perdre la maison', () => {
  test("l'adresse de retour de l'e-mail nomme la maison, même ouverte sur un autre appareil", async ({ base, browser }) => {
    await atelier(base, 'artisan');
    const page = await (await base.contexte(browser, null)).newPage(), errs = erreurs(page);
    await page.goto(base.url);
    const retour = await oubli(page, 'artisan');
    expect(retour.searchParams.get('reset')).toBe('1');
    expect(retour.searchParams.get('m')).toBe(MAISON.id);
    const ailleurs = await (await base.contexte(browser, 'artisan')).newPage(); // rien n'y est retenu
    await ailleurs.goto(retour.pathname + retour.search);
    await expect(ailleurs.getByRole('heading', { name: 'Nouveau mot de passe' })).toBeVisible();
    await choisir(ailleurs);
    await expect(ailleurs.locator('#bname')).toHaveText(MAISON.nom);
    expect(params(ailleurs).has('reset')).toBe(false);
    expect(errs).toEqual([]);
  });

  test("un e-mail qui ne ramène qu'à l'accueil : l'appareil se souvient de la maison et de l'écran", async ({ base, browser }) => {
    await atelier(base, 'proprietaire');
    const ctx = await base.contexte(browser, null), page = await ctx.newPage();
    await page.goto(base.url + '#budget');
    await oubli(page, 'proprietaire');
    const lien = await ctx.newPage(); // l'e-mail s'ouvre dans un autre onglet
    await lien.goto(`/?token_hash=lien-${COMPTES.proprietaire.email}&type=recovery`);
    await lien.click('[data-golink]');
    await choisir(lien);
    await expect(lien.locator('#bname')).toHaveText(MAISON.nom);
    await expect(lien.locator('header nav [aria-current=true]')).toHaveText('Budget');
    expect(await lien.evaluate(() => localStorage.getItem('mareno.destination'))).toBeNull(); // servie une fois
  });

  test('un nouvel artisan qui a une seule maison y arrive directement, avec une phrase', async ({ base, browser }) => {
    const t = (await base.doc('tasks', 't-peint'))!;
    await base.ecrire('proprietaire', 'tasks', 't-peint', { ...t, mb: COMPTES.artisan.id });
    const page = await (await base.contexte(browser, null, telephone)).newPage(), errs = erreurs(page);
    await page.goto(`/?token_hash=lien-${COMPTES.artisan.email}&type=invite`);
    await page.click('[data-golink]');
    await choisir(page);
    await expect(page.locator('#bname')).toHaveText(MAISON.nom);
    await expect(page.locator('#tmsg')).toHaveText('lea@exemple.fr vous a confié 2 tâches.');
    await page.reload();
    await expect(page.locator('#bname')).toHaveText(MAISON.nom);
    await page.waitForTimeout(1200);
    await expect(page.locator('#toast')).not.toHaveClass(/\bon\b/); // la phrase ne se répète pas
    expect(errs).toEqual([]);
  });

  test('sans tâche confiée, la phrase nomme la maison ; plusieurs maisons mènent à « Mes maisons »', async ({ base, browser }) => {
    const page = await (await base.contexte(browser, null)).newPage();
    await page.goto(`/?token_hash=lien-${COMPTES.lecteur.email}&type=invite&m=${MAISON.id}`);
    await page.click('[data-golink]');
    await choisir(page);
    await expect(page.locator('#tmsg')).toHaveText(`lea@exemple.fr partage « ${MAISON.nom} » avec vous.`);
    await atelier(base, 'artisan');
    const deux = await (await base.contexte(browser, null)).newPage();
    await deux.goto(`/?token_hash=lien-${COMPTES.artisan.email}&type=recovery`);
    await deux.click('[data-golink]');
    await choisir(deux);
    await expect(accueil(deux)).toBeVisible();
  });

  test("une destination retenue qui n'est pas à ce compte ne gêne pas, ce qui suit # traverse la connexion", async ({ base, browser }) => {
    const ctx = await base.contexte(browser, null), page = await ctx.newPage();
    await page.goto('/?m=' + AUTRE);
    await oubli(page, 'lecteur');
    const lien = await ctx.newPage();
    await lien.goto(`/?token_hash=lien-${COMPTES.lecteur.email}&type=recovery`);
    await lien.click('[data-golink]');
    await choisir(lien);
    await expect(lien.locator('#bname')).toHaveText(MAISON.nom);
    const c = await (await base.contexte(browser, null)).newPage();
    await c.goto(base.url + '#planning');
    await connecter(c, 'artisan'); // le mot de passe du lecteur vient de changer
    await expect(c.locator('#bname')).toHaveText(MAISON.nom);
    expect(new URL(c.url()).hash).toBe('#planning');
    await expect(c.locator('header nav [aria-current=true]')).toHaveText('Planning');
  });
});
