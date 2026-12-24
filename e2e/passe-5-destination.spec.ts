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
    await expect(c.locator('#bname')).toHaveText(MAISON.nom, { timeout: 20_000 }); // connexion lente sur les machines de vérification
    expect(new URL(c.url()).hash).toBe('#planning');
    await expect(c.locator('header nav [aria-current=true]')).toHaveText('Planning');
  });
});

test.describe('NT9 : la dernière maison au lancement', () => {
  /** Ouvre la maison, puis ferme l'application : le prochain onglet est un lancement. */
  async function dejaVenu(base: BaseSimulee, browser: Browser, compte: Compte, options = {}) {
    const ctx = await base.contexte(browser, compte, options), p = await ctx.newPage();
    await p.goto(base.url); await expect(p.locator('#bname')).toHaveText(MAISON.nom); await p.waitForTimeout(500);
    await p.close();
    return ctx;
  }

  test('au téléphone, le lancement rouvre la maison ; la flèche mène à « Mes maisons », et y reste', async ({ base, browser }) => {
    const ctx = await dejaVenu(base, browser, 'proprietaire', telephone), page = await ctx.newPage(), errs = erreurs(page);
    let pages = 0; page.on('request', (r) => { if (r.isNavigationRequest()) pages++; });
    await page.goto('/');
    await expect(page.locator('#bname')).toHaveText(MAISON.nom);
    expect(params(page).get('m')).toBe(MAISON.id);
    expect(pages).toBe(1); // sans chargement de plus
    await page.click('#homeb');
    await expect(accueil(page)).toBeVisible();
    await page.reload();
    await expect(accueil(page)).toBeVisible();
    expect(errs).toEqual([]);
  });

  test("sur ordinateur, le lancement rouvre l'écran quitté", async ({ base, browser }) => {
    const ctx = await base.contexte(browser, 'proprietaire'), p = await ctx.newPage();
    await p.goto(base.url); await p.click('header nav [data-go=budget]'); await expect(p.locator('#sc .kpis')).toBeVisible();
    await p.goto('about:blank'); await p.close();
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(page.locator('header nav [aria-current=true]')).toHaveText('Budget');
    await page.click('#homeb');
    await expect(accueil(page)).toBeVisible();
  });

  test('jamais après une déconnexion', async ({ base, browser }) => {
    const ctx = await dejaVenu(base, browser, 'proprietaire'), page = await ctx.newPage();
    await page.goto('/?m=' + MAISON.id); await expect(page.locator('#bname')).toHaveText(MAISON.nom);
    await page.click('#homeb'); await page.click('[data-out]');
    await expect(page.locator('[data-begin]')).toBeVisible();
    await page.close();
    const suite = await ctx.newPage();
    await suite.goto('/');
    await expect(suite.locator('[data-begin]')).toBeVisible();
  });

  test('une maison retirée : un message une fois, puis « Mes maisons », sans boucle', async ({ base, browser }) => {
    const ctx = await dejaVenu(base, browser, 'artisan');
    await base.sql('delete from public.members where user_id = $1', [COMPTES.artisan.id]);
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(accueil(page)).toBeVisible();
    await expect(page.locator('.gmsg')).toBeVisible();
    await page.close();
    const suite = await ctx.newPage();
    await suite.goto('/');
    await expect(accueil(suite)).toBeVisible();
    await expect(suite.locator('.gmsg')).toBeHidden();
  });

  test('un autre compte sur le même appareil arrive sur ses maisons', async ({ base, browser }) => {
    const ctx = await dejaVenu(base, browser, 'proprietaire'), p = await ctx.newPage();
    await p.goto('/?m=exemple');
    await p.evaluate(() => localStorage.removeItem('sb-base-auth-token'));
    await p.goto('/'); await p.click('[data-signin]'); await connecter(p, 'lecteur');
    await expect(accueil(p)).toBeVisible();
    await p.close();
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(accueil(page)).toBeVisible();
  });

  test('« Changer de compte » ouvre la maison du lien, au même écran, et non la dernière maison', async ({ base, browser }) => {
    await base.creerCompte('paul@exemple.fr', '10000000-0000-4000-8000-000000000009');
    await base.sql('insert into public.houses (id, name, created_by) values ($1, $2, $3)', [AUTRE, 'Atelier', '10000000-0000-4000-8000-000000000009']);
    const ctx = await base.contexte(browser, null), p = await ctx.newPage();
    await p.goto('/?m=' + AUTRE); await p.fill('[name=email]', 'paul@exemple.fr'); await p.fill('[name=pw]', MOT_DE_PASSE); await p.keyboard.press('Enter');
    await expect(p.locator('#bname')).toHaveText('Atelier'); await p.close();
    const page = await ctx.newPage(); // lancement par le lien d'un e-mail destiné à un autre compte
    await page.goto(base.url + '#planning');
    await expect(page.getByRole('heading', { name: "Ce compte n'a pas accès à cette maison" })).toBeVisible();
    await page.click('[data-switch]');
    await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
    await connecter(page, 'lecteur');
    await expect(page.locator('#bname')).toHaveText(MAISON.nom);
    expect(new URL(page.url()).hash).toBe('#planning');
    await expect(page.locator('header nav [aria-current=true]')).toHaveText('Planning');
  });

  test('session expirée : la maison est nommée ; « Continuer sans compte » ne la redemande plus', async ({ base, browser }) => {
    const ctx = await dejaVenu(base, browser, 'proprietaire'), p = await ctx.newPage();
    await p.goto('/?m=exemple'); await p.evaluate(() => localStorage.removeItem('sb-base-auth-token')); await p.close();
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(page.locator('.banner')).toHaveText(`Connectez-vous pour rouvrir « ${MAISON.nom} ».`);
    await page.click('[data-local]'); await expect(accueil(page)).toBeVisible(); await page.close();
    const suite = await ctx.newPage();
    await suite.goto('/');
    await expect(accueil(suite)).toBeVisible();
  });

  test("maison de l'appareil : rouverte si quelque chose y est gardé, sinon le premier écran", async ({ context }) => {
    const a = await context.newPage();
    await a.goto('/'); await a.click('[data-begin]'); await a.locator('.how').waitFor(); await a.close();
    const b = await context.newPage();
    await b.goto('/'); await expect(accueil(b)).toBeVisible(); // rien n'a été dessiné
    await b.click('[data-new]'); await b.fill('[name=n]', 'Chez nous'); await b.click('[type=submit]');
    await expect(b.locator('#bname')).toHaveText('Chez nous'); await b.close();
    const c = await context.newPage();
    await c.goto('/');
    await expect(c.locator('#bname')).toHaveText('Chez nous');
    expect(params(c).get('m')).toBe('local');
  });
});

test.describe("NO12 : sortir de l'exemple", () => {
  test('sans maison, le bouton ouvre directement le choix du départ', async ({ page }) => {
    await page.goto('/'); await page.click('.welgo a[href="?m=exemple"]');
    const sortir = page.locator('.exb .b');
    await expect(sortir).toHaveText('Créer ma maison');
    await sortir.click();
    await expect(page.getByRole('heading', { name: 'Comment voulez-vous commencer ?' })).toBeVisible();
  });

  test('avec une maison, il la nomme et y ramène ; le menu du compte aussi', async ({ page }) => {
    await page.goto('/?m=local'); await page.locator('.how').waitFor();
    await page.click('#homeb'); await page.click('[data-new]'); await page.fill('[name=n]', 'Chez nous'); await page.click('[type=submit]');
    await expect(page.locator('#bname')).toHaveText('Chez nous');
    await page.goto('/?m=exemple');
    const sortir = page.locator('.exb .b');
    await expect(sortir).toHaveText('Revenir à « Chez nous »');
    await page.click('#brand');
    await expect(page.locator('.gcard .b.p')).toHaveText('Revenir à « Chez nous »');
    await page.click('[data-close]');
    await sortir.click();
    await expect(page.locator('#bname')).toHaveText('Chez nous');
  });

  test('connecté : la dernière maison en ligne, ou « Mes maisons » si aucune n\'a été ouverte ici', async ({ base, browser }) => {
    const page = await (await base.contexte(browser, 'artisan', telephone)).newPage();
    await page.goto('/?m=exemple');
    await expect(page.locator('.exb .b')).toHaveText('Mes maisons');
    await page.goto(base.url); await expect(page.locator('#bname')).toHaveText(MAISON.nom);
    await page.goto('/?m=exemple');
    // un nom courant tient en entier (changé et mesuré d'un coup : le panneau peut se redessiner entre deux appels)
    expect(await page.locator('.exb .b').evaluate((b) => { b.textContent = 'Revenir à « Chez nous »'; return b.scrollWidth <= b.clientWidth; })).toBe(true);
    await page.locator('.exb .b').click();
    await expect(page.locator('#bname')).toHaveText(MAISON.nom);
  });
});

test.describe('NO11 : le niveau suit entre le plan et la 3D', () => {
  const vue = (page: Page) => page.evaluate(() => { const { scene3d: s, state } = (window as any).__app, t = s.G3.ctl.target, c = s.G3.cam.position; return { y: t.y, d: Math.hypot(c.x - t.x, c.y - t.y, c.z - t.z), lvl: state.S.lvl, v3: state.S.view3 }; });
  const trois = async (page: Page) => { await page.click('header nav [data-go=maison]'); await expect(page.locator('#three canvas')).toBeVisible(); await page.waitForTimeout(900); };
  async function maison(page: Page) {
    await page.goto('/?m=exemple&debug'); await page.locator('header nav [data-go=plan]').click(); await expect(page.locator('#tools [data-lvl]').first()).toBeVisible();
  }

  test('de la 3D au plan : le niveau isolé s\'ouvre, sauf si une pièce d\'un autre niveau est choisie', async ({ page }) => {
    await maison(page);
    await page.click('#tools [data-lvl=l1]'); await trois(page);
    await page.click('#tools [data-v3=l3]');
    await page.click('header nav [data-go=plan]');
    await expect(page.locator('#tools [data-lvl=l3]')).toHaveAttribute('aria-pressed', 'true');
    // toute la maison affichée : le plan garde son niveau
    await trois(page); await page.click('#tools [data-v3=all]');
    await page.click('header nav [data-go=plan]');
    await expect(page.locator('#tools [data-lvl=l3]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('la visite préparée en arrière-plan ne renomme pas la vue 3D', async ({ page }) => {
    await maison(page); await trois(page);
    await expect.poll(() => page.evaluate(() => !!(window as any).__app.scene3d.G3.prep), { timeout: 60_000 }).toBe(true);
    await expect(page.locator('#three canvas')).toHaveAttribute('aria-label', /^Maison en 3D/);
  });

  test('du plan à la 3D : toute la maison, cadrée sur le niveau ; « Tout » rend la vue entière', async ({ page }) => {
    await maison(page);
    await page.click('#tools [data-lvl=l1]'); await trois(page);
    const tout = await vue(page);
    await page.click('header nav [data-go=plan]'); await page.click('#tools [data-lvl=l2]'); await trois(page);
    const etage = await vue(page);
    expect(etage.v3).toBe('all');
    expect(etage.d).toBeLessThan(tout.d * 0.95);
    await expect(page.locator('#three canvas')).toHaveAttribute('aria-label', /Étage mis en évidence/);
    await page.click('#tools [data-v3d=fit]'); await page.waitForTimeout(600);
    expect((await vue(page)).d).toBeCloseTo(tout.d, 0);
    await expect(page.locator('#three canvas')).not.toHaveAttribute('aria-label', /mis en évidence/);
  });
});
