import type { Page } from '@playwright/test';
import { test, expect, COMPTES, MAISON, MOT_DE_PASSE, type BaseSimulee, type Compte } from './base-simulee';
import { erreurs } from './outils';

// Lot 2C des correctifs de la passe 4 : premier contact (Q30, Q36) et « Mes maisons » (Q51, Q64).

const connecter = async (page: Page, compte: Compte) => {
  await page.fill('[name=email]', COMPTES[compte].email);
  await page.fill('[name=pw]', MOT_DE_PASSE);
  await page.keyboard.press('Enter');
};
/** Surface nette de la maison ouverte, lue dans l'application elle-même. */
const nette = async (page: Page) => (await page.getByText(/^3 pièces · [\d,]+ m²$/).first().innerText()).split(' · ')[1];
/** Une seconde maison, dont le compte est propriétaire. */
async function maisonA(base: BaseSimulee, compte: Compte, nom: string) {
  const id = '20000000-0000-4000-8000-000000000002';
  await base.sql('insert into public.houses (id, name, created_by) values ($1, $2, $3)', [id, nom, COMPTES[compte].id]);
  return id;
}

test("Q36 : le lien de l'e-mail mène à la connexion, puis à la bonne maison", async ({ base, browser }) => {
  await maisonA(base, 'artisan', 'Atelier'); // une autre maison : il faut ouvrir celle du lien
  const page = await (await base.contexte(browser, null)).newPage(), errs = erreurs(page);
  await page.goto(base.url);
  await expect(page.getByText("Connectez-vous pour ouvrir la maison qu'on partage avec vous.")).toBeVisible();
  await expect(page.locator('[data-begin]')).toHaveCount(0);
  await page.click('[data-magic]'); // un détour ne fait pas perdre l'explication
  await expect(page.locator('.gmsg')).toBeVisible();
  await connecter(page, 'artisan');
  await expect(page.locator('#bname')).toHaveText(MAISON.nom);
  await expect(page.locator('#who')).toHaveText('Artisan');
  expect(new URL(page.url()).searchParams.get('m')).toBe(MAISON.id);
  expect(errs).toEqual([]);
});

test("Q36 : même chemin pour qui s'est déjà servi de l'application sans compte ; les autres adresses ne changent pas", async ({ base, browser }) => {
  const page = await (await base.contexte(browser, null)).newPage();
  await page.goto('/');
  await expect(page.locator('[data-begin]')).toBeVisible(); // accueil général
  await page.evaluate(() => localStorage.setItem('mareno.local', '1'));
  await page.goto('/?m=local');
  await expect(page.locator('.gate')).toHaveCount(0);
  await page.goto(base.url);
  await expect(page.getByText("la maison qu'on partage avec vous")).toBeVisible();
  await page.click('[data-local]');
  await expect(page.getByRole('heading', { name: 'Mes maisons' })).toBeVisible();
});

test('Q36 : une maison déjà ouverte sur cet appareil est nommée', async ({ base, browser }) => {
  const page = await (await base.contexte(browser, 'proprietaire')).newPage();
  await page.goto(base.url);
  await expect(page.locator('#bname')).toHaveText(MAISON.nom);
  await page.goto('/');
  await page.evaluate(() => localStorage.removeItem('sb-base-auth-token')); // session expirée
  await page.goto(base.url);
  await expect(page.locator('.banner')).toHaveText(`Connectez-vous pour rouvrir « ${MAISON.nom} ».`);
});

test('Q30 : une phrase par rôle, dans le partage et sur le lien d\'invitation', async ({ base, browser }) => {
  const page = await (await base.contexte(browser, 'proprietaire')).newPage();
  await page.goto('/');
  await page.locator('.hcard [data-share]').first().click();
  await expect(page.locator('.grole', { hasText: 'Artisan' })).toContainText("Voit le plan et le calendrier, met à jour l'avancement des tâches et note ses dépenses. Ne voit que les montants des tâches que vous lui confiez.");
  await page.click('[data-inv]');
  await expect(page.locator('#g-link')).toContainText('La personne aura le rôle « Artisan ».');
  const lien = await page.locator('#g-link input').inputValue();
  await base.sql('grant execute on function public.invite_info(text) to anon'); // refusé par les migrations 0001 à 0008 : voir le test suivant
  const invite = await (await base.contexte(browser, null)).newPage();
  await invite.goto(lien);
  await expect(invite.locator('.banner')).toContainText("Votre rôle : Artisan. Vous voyez le plan et le calendrier, vous mettez à jour l'avancement des tâches et vous notez vos dépenses.");
  await expect(invite.locator('.banner')).not.toContainText('en tant que');
});

test("Q36 : un lien d'invitation valable le reste pour qui n'est pas connecté", async ({ base, browser }) => {
  await base.creerCompte('paul@exemple.fr');
  await base.sql("insert into public.invites (house_id, role, code, created_by) values ($1, 'lecteur', 'code-fictif', $2)", [MAISON.id, COMPTES.proprietaire.id]);
  const page = await (await base.contexte(browser, null)).newPage();
  await page.goto('/?invite=code-fictif');
  await expect(page.locator('.banner')).toContainText("Connectez-vous pour ouvrir la maison qu'on partage avec vous.");
  await page.fill('[name=email]', 'paul@exemple.fr');
  await page.fill('[name=pw]', MOT_DE_PASSE);
  await page.keyboard.press('Enter');
  await expect(page.locator('#bname')).toHaveText(MAISON.nom);
  await expect(page.locator('#who')).toHaveText('Lecteur');
});

test('Q64 : la maison partagée passe avant « Nouvelle maison »', async ({ base, browser }) => {
  const page = await (await base.contexte(browser, 'artisan')).newPage();
  const ordre = () => page.locator('.hcard:not(.hex) h3, .hnew > b').allInnerTexts();
  await page.goto('/');
  await expect(page.locator('.hwrap > .lead')).toHaveText('1 maison partagée avec vous.');
  expect(await ordre()).toEqual([MAISON.nom, 'Nouvelle maison']);
  await expect(page.locator('.hwrap .b.p')).toHaveText(['Ouvrir']); // un seul bouton principal
  await maisonA(base, 'artisan', 'Atelier');
  await page.reload();
  await expect(page.locator('.hwrap > .lead')).toHaveText('1 maison à vous, 1 partagée avec vous.');
  expect(await ordre()).toEqual(['Atelier', MAISON.nom, 'Nouvelle maison']);
});

test('Q51 : la même surface dans « Mes maisons » et dans la maison', async ({ base, browser }) => {
  const page = await (await base.contexte(browser, 'proprietaire')).newPage();
  await page.goto(base.url + '#plan'); // un chantier lancé s'ouvre sur « Chantier » (audit passe 5, NO8)
  const attendue = await nette(page);
  await page.goto('/');
  await expect(page.locator('.hcard [data-area]')).toHaveText(attendue);
  // lecture des murs impossible : la surface approchée reste, dite comme telle
  base.panne = (r) => (r.chemin === '/rest/v1/docs' ? 500 : undefined);
  await page.reload();
  await expect(page.locator('.hcard [data-area]')).toHaveText(/^environ \d+ m²$/);
});

test('Q51 : même surface aussi pour une maison gardée sur l\'appareil', async ({ base, browser }) => {
  const page = await (await base.contexte(browser, null)).newPage();
  await page.goto('/?m=local');
  await expect(page.locator('#plan')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, ko) => { const r = indexedDB.open('ma-reno'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
    const tx = db.transaction('docs', 'readwrite'), s = tx.objectStore('docs');
    s.put({ id: 'l1', n: 'Rez-de-chaussée', h: 2.5, o: 0, ground: true }, 'house/local/levels/l1');
    for (const [id, x, w] of [['a', 0, 5], ['b', 5, 3], ['c', 8, 4]] as const) s.put({ id, lvl: 'l1', n: id, type: 'chambre', x, y: 0, w, d: 4, cond: 'renover' }, 'house/local/rooms/' + id);
    await new Promise((ok) => (tx.oncomplete = ok));
    localStorage.setItem('mareno.local', '1');
  });
  await page.reload();
  const attendue = await nette(page);
  expect(attendue).toBe('47,2 m²'); // 48 m² tracés, deux cloisons de 10 cm sur 4 m
  await page.goto('/');
  await expect(page.locator('.hcard [data-area]')).toHaveText(attendue);
});
