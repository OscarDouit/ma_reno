import type { Page } from '@playwright/test';
import { test, expect, COMPTES, MAISON, MOT_DE_PASSE } from './base-simulee';
import { ADRESSE_FICTIVE, CLE_FICTIVE, CLE_SECRETE_FICTIVE } from './preparation';
import { erreurs } from './outils';

// Lien de l'e-mail d'invitation ouvert avec un autre compte que celui invité (signalé par Oscar le 24 décembre 2026).
// Le partage passe par la vraie fonction api/share.ts, branchée sur la base simulée. Aucun e-mail ne part.

const titre = "Ce compte n'a pas accès à cette maison";
const connecter = async (page: Page, email: string) => {
  await page.fill('[name=email]', email);
  await page.fill('[name=pw]', MOT_DE_PASSE);
  await page.keyboard.press('Enter');
};

test('mauvais compte : l\'app le dit, propose d\'en changer, puis ouvre la maison', async ({ base, browser }) => {
  await base.creerCompte('invitee@exemple.fr');
  await base.creerCompte('autre@exemple.fr');
  // Léa partage la maison avec « invitee », comme depuis l'application
  Object.assign(process.env, { VITE_SUPABASE_URL: ADRESSE_FICTIVE, VITE_SUPABASE_ANON_KEY: CLE_FICTIVE, SUPABASE_SERVICE_ROLE_KEY: CLE_SECRETE_FICTIVE, ADMIN_EMAILS: 'admin@exemple.fr' });
  delete process.env.SMTP_USER; delete process.env.SMTP_PASS;
  globalThis.fetch = (e, i) => base.requeteServeur(e as RequestInfo, i);
  const { POST } = await import('../api/share');
  const ctxLea = await base.contexte(browser, 'proprietaire'), lea = await ctxLea.newPage();
  await ctxLea.route('**/api/share', async (route) => {
    const r = route.request(), rep = await POST(new Request(r.url(), { method: 'POST', headers: { 'content-type': 'application/json', authorization: r.headers().authorization ?? '' }, body: r.postData() }));
    await route.fulfill({ status: rep.status, contentType: 'application/json', body: await rep.text() });
  });
  await lea.goto('/');
  await lea.locator('.hcard [data-share]').first().click();
  await lea.fill('.gmail [name=email]', 'invitee@exemple.fr');
  await lea.check('[name=g-role][value=lecteur]');
  await lea.click('[data-send]');
  await expect(lea.locator('#g-sent')).toContainText('invitee@exemple.fr a maintenant accès');

  // l'e-mail s'ouvre dans un navigateur connecté à « autre »
  const page = await (await base.contexte(browser, null)).newPage(), errs = erreurs(page);
  await page.goto('/');
  await page.click('[data-signin]');
  await connecter(page, 'autre@exemple.fr');
  await expect(page.locator('.hme')).toContainText('autre@exemple.fr');
  await page.goto(base.url);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre, { timeout: 20_000 });
  await expect(page.locator('.gate')).toContainText('autre@exemple.fr');
  await expect(page.locator('.gate')).not.toContainText(MAISON.nom); // ce compte n'y a pas droit
  await expect(page.locator('.gate')).not.toContainText('invitee@');
  await page.reload(); // la maison demandée reste dans l'adresse
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre, { timeout: 20_000 });
  if (process.env.CAPTURE) await page.screenshot({ path: process.env.CAPTURE });

  await page.click('[data-switch]');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Connexion');
  await connecter(page, 'invitee@exemple.fr');
  await expect(page.locator('#bname')).toHaveText(MAISON.nom, { timeout: 20_000 }); // machine lente : la maison arrive après la page
  await expect(page.locator('#who')).toHaveText('Lecteur');
  expect(errs).toEqual([]);
});

test('mauvais compte : on peut rester sur le sien', async ({ base, browser }) => {
  await base.sql('delete from public.members where user_id = $1', [COMPTES.lecteur.id]);
  const page = await (await base.contexte(browser, 'lecteur')).newPage();
  await page.goto(base.url);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre, { timeout: 20_000 });
  await page.click('[data-home]');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mes maisons');
  await expect(page.locator('.hme')).toContainText(COMPTES.lecteur.email);
});

test('mauvais compte : la déconnexion échoue, l\'écran le dit et reste utilisable', async ({ base, browser }) => {
  await base.sql('delete from public.members where user_id = $1', [COMPTES.lecteur.id]);
  const page = await (await base.contexte(browser, 'lecteur')).newPage();
  await page.goto(base.url);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre, { timeout: 20_000 });
  base.panne = (r) => (r.chemin.endsWith('/logout') ? 500 : undefined);
  await page.click('[data-switch]');
  await expect(page.locator('.gmsg')).toBeVisible();
  base.panne = null;
  await page.click('[data-switch]');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Connexion');
});
