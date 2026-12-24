import type { Page } from '@playwright/test';
import { test, expect } from './base-simulee';
import { erreurs, exemple } from './outils';

// Lot 1B des correctifs de la passe 4 : fiche de tâche fiable (Q6, Q7, Q8, Q43a).
// Le navigateur de test affiche les dates dans l'ordre mois, jour, année : 03042027 est le 4 mars 2027.

/** Ouvre une tâche de la maison d'exemple depuis le planning. */
async function tache(page: Page, id: string) {
  await exemple(page);
  await page.click('nav [data-go=planning]');
  await page.click(`.gtr[data-task="${id}"]`);
  await expect(page.locator('#e-t')).toBeVisible();
}
/** Élément qui a le focus, sous une forme lisible ; « rien » s'il est perdu. */
const actif = (page: Page) => page.evaluate(() => {
  const a = document.activeElement as HTMLElement | null;
  if (!a || a === document.body) return 'rien';
  return a.id || [...a.attributes].filter((x) => x.name.startsWith('data-')).map((x) => `${x.name}=${x.value}`).join(' ') || `${a.tagName} ${a.textContent!.trim().slice(0, 30)}`;
});
const pose = (page: Page) => page.waitForTimeout(150);

test.describe('Q6 : la saisie n\'est jamais interrompue', () => {
  test('une date tapée au clavier est gardée, enregistrée à la sortie du champ', async ({ page }) => {
    const errs = erreurs(page);
    await tache(page, 't-ex7');
    await page.locator('[data-f=t]').focus();
    const debut = page.locator('[data-f=d]');
    await debut.focus();
    await page.keyboard.type('03042027', { delay: 60 });
    await expect(debut).toHaveValue('2027-03-04');
    await expect(page.locator('#toast')).not.toHaveClass(/on/); // rien n'est enregistré pendant la frappe
    await page.locator('[data-f=w]').focus();
    await pose(page);
    await expect(debut).toHaveValue('2027-03-04');
    await expect(page.locator('#sc')).toContainText('Fin prévue le 18 mars 2027');
    expect(errs).toEqual([]);
  });

  test('échéance d\'un paiement tapée au clavier, validée avec Entrée', async ({ page }) => {
    await tache(page, 't-ex7');
    const ech = page.locator('[data-tpf="p-ex7-2|d"]');
    await ech.focus();
    await page.keyboard.type('06152027', { delay: 60 });
    await page.keyboard.press('Enter');
    await pose(page);
    await expect(ech).toHaveValue('2027-06-15');
    expect(await actif(page)).toBe('data-tpf=p-ex7-2|d');
    await page.click('nav [data-go=planning]');
    await page.click('.gtr[data-task="t-ex7"]');
    await expect(ech).toHaveValue('2027-06-15');
  });

  test('une date incomplète ou impossible ne remplace pas la bonne', async ({ page }) => {
    await tache(page, 't-ex7');
    const ech = page.locator('[data-tpf="p-ex7-2|d"]'), avant = await ech.inputValue();
    await ech.focus();
    await page.keyboard.type('061500', { delay: 60 }); // année à moitié tapée
    await page.locator('[data-f=t]').focus();
    await pose(page);
    await expect(ech).toHaveValue(avant);
    await expect(page.locator('#tmsg')).toContainText('la date précédente est gardée');
    await ech.focus();
    await page.keyboard.press('Backspace');
    await page.locator('[data-f=t]').focus();
    await pose(page);
    await expect(ech).toHaveValue(avant);
  });

  test('Tab passe de champ en champ et chaque valeur est gardée', async ({ page }) => {
    await tache(page, 't-ex7');
    await page.locator('#e-t').focus();
    await page.keyboard.press('Control+a');
    await page.keyboard.type('Pompe à chaleur');
    const vus: string[] = [];
    const tab = async () => { await page.keyboard.press('Tab'); await pose(page); vus.push(await actif(page)); };
    for (let i = 0; i < 5; i++) await tab(); // les trois états, la pièce de la tâche (audit passe 5, NO7), puis la date
    await page.keyboard.type('03042027', { delay: 40 });
    await page.keyboard.press('Tab'); await pose(page); // bouton du calendrier
    if ((await actif(page)).includes('data-f=d')) await page.keyboard.press('Tab');
    await pose(page); vus.push(await actif(page));
    await page.keyboard.type('6');
    await tab();
    expect(vus).toEqual(['data-st=todo', 'data-st=doing', 'data-st=done', 'data-surplan=r-chauff', 'data-f=d', 'data-f=w', 'BUTTON Chauffage']);
    await expect(page.locator('.crumb')).toContainText('Pompe à chaleur');
    await expect(page.locator('[data-f=d]')).toHaveValue('2027-03-04');
    await expect(page.locator('[data-f=w]')).toHaveValue('6');
    await expect(page.locator('#sc')).toContainText('Fin prévue le 15 avril 2027');
  });

  test('montant tapé puis « payé » : un seul clic', async ({ page }) => {
    await tache(page, 't-ex7');
    const rond = page.locator('[data-tpaytog="t-ex7|p-ex7-0"]');
    await page.locator('[data-tpf="p-ex7-0|m"]').fill('4000');
    await rond.click();
    await expect(rond).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-tpf="p-ex7-0|m"]')).toHaveValue('4000');
    await expect(page.locator('.tsum')).toContainText(/4\s000\s€\s*Payé/);
  });

  test('un devis en cours de saisie survit à un autre changement de la fiche', async ({ page }) => {
    await tache(page, 't-ex8');
    await page.getByText('Ajouter un devis').click();
    await page.fill('#tdv-a', 'Élec Exemple');
    await page.fill('#tdv-m', '5100');
    await page.click('[data-st=doing]');
    await pose(page);
    await expect(page.locator('#tdv-a')).toHaveValue('Élec Exemple');
    await expect(page.locator('#tdv-m')).toHaveValue('5100');
    await page.click('[data-tdvadd]');
    await expect(page.locator('.pdv')).toHaveCount(1);
    await page.getByText('Ajouter un devis').click();
    await expect(page.locator('#tdv-m')).toHaveValue('');
  });

  test('24 actions au clavier : le focus n\'est jamais perdu', async ({ page }) => {
    await tache(page, 't-ex7');
    const pertes: string[] = [];
    let n = 0;
    /** Agit au clavier sur un élément ; attendu : ce qui doit avoir le focus ensuite (lui-même par défaut). */
    const agir = async (sel: string, touches: string[], attendu: RegExp = /./) => {
      n++;
      await page.locator(sel).first().focus();
      for (const t of touches) await (t.length > 1 ? page.keyboard.press(t) : page.keyboard.type(t));
      await page.waitForTimeout(250);
      const a = await actif(page);
      if (a === 'rien' || !attendu.test(a)) pertes.push(`${sel} [${touches.join(' ')}] : ${a}`);
    };
    // fiche d'une tâche
    await agir('#e-t', ['x', 'Tab'], /data-st=todo/);
    await agir('#e-t', ['y', 'Enter'], /e-t/);
    await agir('[data-f=w]', ['5', 'Tab']);
    await agir('[data-f=a]', ['z', 'Shift+Tab']);
    await agir('[data-st=doing]', ['Enter'], /data-st=doing/);
    await agir('[data-st=done]', ['Space'], /data-st=done/);
    await page.click('.tpmod summary');
    await agir('[data-rt=r-sejour]', ['Enter'], /data-rt=r-sejour/);
    await agir('[data-tpaytog="t-ex7|p-ex7-0"]', ['Enter'], /data-tpaytog=t-ex7\|p-ex7-0/);
    await agir('[data-tpf="p-ex7-1|n"]', ['s', 'Tab'], /data-tpaydel=p-ex7-1/);
    await agir('[data-tpf="p-ex7-1|m"]', ['9', 'Enter'], /p-ex7-1\|m/);
    await agir('[data-tpaynew]', ['Enter'], /data-tpaynew/);
    await agir('[data-tpaydel]', ['Enter'], /data-/);
    await agir('[data-tdvok="d-ex7-1"]', ['Enter'], /data-tdvok=d-ex7-1/);
    await agir('label:has([data-f=lot]) button.sx', ['Enter', 'ArrowDown', 'Enter']);
    await expect(page.locator('label:has([data-f=lot]) button.sx')).toBeFocused();
    await agir('.crumb [data-back]', ['Enter']); // retour au planning
    // budget
    await page.click('nav [data-go=budget]');
    await agir('[data-mf=marge]', ['5', 'Tab']);
    await agir('.pay [data-tpaytog]', ['Enter'], /data-/);
    // plan : barres et fiche d'une pièce
    await page.click('nav [data-go=plan]');
    await agir('#tools [data-tool=door]', ['Enter'], /data-tool=door/);
    await agir('#tools [data-zoom="1"]', ['Enter'], /data-zoom=1/);
    await agir('#tools [data-layer=elec]', ['Enter'], /data-layer=elec/);
    await agir('#tools [data-layer=archi]', ['Enter'], /data-layer=archi/);
    await agir('#sc [data-room=r-sejour]', ['Enter']);
    await agir('[data-rf=w]', ['Control+a', '5', '1', '0', 'Tab'], /data-rf=d/);
    await agir('[data-rf=d]', ['Control+a', '4', '6', '0', 'Enter']);
    expect(n).toBe(24);
    expect(pertes).toEqual([]);
  });

  test('Dossier : Tab de champ en champ dans le formulaire du cerfa', async ({ page }) => {
    await exemple(page);
    await page.click('nav [data-go=dossier]');
    await page.locator('details:has([data-dpd=nom])').first().evaluate((d: HTMLDetailsElement) => { d.open = true; });
    await page.locator('[data-dpd=nom]').focus();
    await page.keyboard.type('Martin');
    await page.keyboard.press('Tab'); await page.waitForTimeout(300);
    await expect(page.locator('[data-dpd=prenom]')).toBeFocused();
    await page.keyboard.type('Zoé');
    await page.keyboard.press('Tab'); await page.waitForTimeout(300);
    await expect(page.locator('[data-dpd=naiss]')).toBeFocused();
    await page.keyboard.type('05171985', { delay: 40 });
    await page.locator('[data-dpd=ncom]').focus(); await page.waitForTimeout(300);
    await expect(page.locator('[data-dpd=ncom]')).toBeFocused();
    await expect(page.locator('[data-dpd=nom]')).toHaveValue('Martin');
    await expect(page.locator('[data-dpd=prenom]')).toHaveValue('Zoé');
    await expect(page.locator('[data-dpd=naiss]')).toHaveValue('1985-05-17');
  });

  test('sur le plan, les raccourcis marchent encore après Entrée dans un champ', async ({ page }) => {
    await exemple(page);
    await page.click('nav [data-go=plan]');
    await page.click('#sc [data-room=r-sejour]');
    await page.locator('[data-rf=w]').fill('480');
    await page.keyboard.press('Enter');
    await pose(page);
    expect(await actif(page)).not.toBe('rien');
    await page.keyboard.press('d');
    await expect(page.locator('#tools [data-tool=door]')).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('Q7 : « Terminé » ne déclare rien payé', () => {
  test('le payé reste intact, puis « Noter le paiement » mène aux paiements prévus', async ({ page }) => {
    await tache(page, 't-ex7');
    const paye = page.locator('.tsum div').nth(1);
    await expect(paye).toContainText(/^0\s€/);
    await page.click('[data-st=done]');
    await expect(page.locator('#tmsg')).toHaveText(/Tâche terminée · reste 12\s500\s€ à régler/);
    await expect(paye).toContainText(/^0\s€/);
    await expect(page.locator('.restn')).toContainText(/Reste 12\s500\s€ à régler/);
    await page.click('[data-tpayrest]');
    await expect(page.locator('[data-tpaytog="t-ex7|p-ex7-0"]')).toBeFocused(); // trois paiements : à cocher un par un
    await expect(paye).toContainText(/^0\s€/);
    await page.click('[data-st=todo]');
    await expect(page.locator('.restn')).toHaveCount(0);
    await expect(paye).toContainText(/^0\s€/);
  });

  test('sans échéancier : le reste est noté en un clic, le déjà payé est conservé', async ({ page }) => {
    await tache(page, 't-ex15'); // peinture, 3 500 €, aucun paiement
    await page.locator('[data-f=s]').fill('500');
    await page.click('[data-st=done]');
    await expect(page.locator('.restn')).toContainText(/Reste 3\s000\s€ à régler/);
    await expect(page.locator('[data-f=s]')).toHaveValue('500');
    await page.click('[data-tpayrest]');
    await expect(page.locator('.tsum')).toContainText(/3\s500\s€\s*Payé/);
    await expect(page.locator('.pays .pay')).toHaveCount(2);
    await expect(page.locator('.restn')).toHaveCount(0);
  });

  test('statut changé depuis la liste d\'une pièce : même règle', async ({ page }) => {
    await exemple(page);
    await page.click('nav [data-go=maison]');
    await page.waitForTimeout(1500);
    await page.click('#sc [data-room=r-chauff]');
    const etat = page.locator('[data-cyc=t-ex7]');
    await etat.click(); await expect(etat).toHaveText('En cours');
    await etat.click(); await expect(etat).toHaveText('Terminée');
    await expect(page.locator('#sc .restn')).toContainText(/Reste 12\s500\s€ à régler/);
    await page.click('[data-tpayrest]');
    await expect(page.locator('.tsum div').nth(1)).toContainText(/^0\s€/);
  });
});

test('Q8 : « Chantier terminé » seulement quand toutes les tâches le sont', async ({ base, browser }) => {
  for (const id of ['t-elec', 't-peint', 't-demol']) await base.ecrire('proprietaire', 'tasks', id, { ...(await base.doc('tasks', id)), d: '2020-03-02', w: 2, st: 'todo' });
  const page = await (await base.contexte(browser, 'proprietaire', { viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(base.url);
  await page.click('nav [data-go=planning]');
  const titre = page.locator('.wph h2');
  await expect(titre).toHaveText('3 tâches en retard · fin prévue le 16 mars 2020');
  await base.ecrire('proprietaire', 'tasks', 't-elec', { ...(await base.doc('tasks', 't-elec')), st: 'done' });
  await base.ecrire('proprietaire', 'tasks', 't-demol', { ...(await base.doc('tasks', 't-demol')), st: 'done' });
  await expect(titre).toHaveText('1 tâche en retard · fin prévue le 16 mars 2020');
  await base.ecrire('proprietaire', 'tasks', 't-peint', { ...(await base.doc('tasks', 't-peint')), st: 'done' });
  await expect(titre).toHaveText('Chantier terminé');
});

test('Q6 : une liste ouverte garde son choix quand l\'autre personne modifie la tâche', async ({ base, browser }) => {
  const page = await (await base.contexte(browser, 'proprietaire', { viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(base.url);
  await page.click('nav [data-go=planning]');
  await page.click('.gtr[data-task="t-peint"]');
  await page.locator('label:has([data-f=lot]) button.sx').click();
  await expect(page.locator('.pmenu')).toBeVisible();
  await base.ecrire('coproprietaire', 'tasks', 't-peint', { ...(await base.doc('tasks', 't-peint')), w: 5 });
  await page.waitForTimeout(1500);
  await page.locator('.pmenu .pmo', { hasText: 'Plomberie' }).click();
  await expect(page.locator('label:has([data-f=lot]) button.sx')).toBeFocused();
  await expect.poll(async () => await base.doc('tasks', 't-peint')).toMatchObject({ lot: 'plomb', w: 5 });
  await expect(page.locator('[data-f=w]')).toHaveValue('5');
});

test.describe('Q43a : ce que la base refuse est grisé', () => {
  const ouvrir = async (base: any, browser: any, compte: 'artisan' | 'lecteur' | 'coproprietaire') => {
    const page: Page = await (await base.contexte(browser, compte, { viewport: { width: 1440, height: 900 } })).newPage();
    await page.goto(base.url);
    await page.click('nav [data-go=planning]');
    await page.click('.gtr[data-task="t-elec"]');
    return page;
  };
  const CHAMPS = ['#e-t', '[data-f=d]', '[data-f=w]', '[data-f=b]', '[data-f=a]', '[data-f=lot]', '[data-del]', '[data-tpf="p-solde|d"]', '[data-tpf="p-solde|m"]'];

  test('artisan : dates et budget inactifs, l\'état se change et part en base', async ({ base, browser }) => {
    const page = await ouvrir(base, browser, 'artisan');
    for (const c of CHAMPS) await expect(page.locator(c).first(), c).toBeDisabled();
    await expect(page.locator('[data-rt]')).toHaveCount(0); // les pièces se lisent, sans cases (audit passe 5, NO7)
    await expect(page.locator('#sc')).toContainText('fixés par le propriétaire');
    await page.click('[data-st=done]');
    await expect.poll(async () => (await base.doc('tasks', 't-elec'))?.st).toBe('done');
    expect(await base.doc('tasks', 't-elec')).toMatchObject({ s: 1500, b: 5000, d: '2026-12-14' });
    expect(base.requetes.filter((r) => r.statut >= 400)).toEqual([]);
  });

  test('lecteur : l\'état aussi est inactif ; sur le plan, la pièce ne se modifie pas', async ({ base, browser }) => {
    const page = await ouvrir(base, browser, 'lecteur');
    for (const c of [...CHAMPS, '[data-st=done]']) await expect(page.locator(c).first(), c).toBeDisabled();
    await expect(page.locator('[data-rt]')).toHaveCount(0);
    await page.click('nav [data-go=plan]');
    await page.click('#sc [data-room=r-sejour]');
    for (const c of ['[data-rf=n]', '[data-rf=w]', '[data-rdel]']) await expect(page.locator(c).first(), c).toBeDisabled();
  });

  test('co-propriétaire : tout reste modifiable, et la date tapée est en base', async ({ base, browser }) => {
    const page = await ouvrir(base, browser, 'coproprietaire');
    for (const c of [...CHAMPS, '[data-rt=r-sejour]', '[data-st=done]']) await expect(page.locator(c).first(), c).toBeEnabled();
    await page.locator('[data-f=d]').focus();
    await page.keyboard.type('02012027', { delay: 40 });
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await base.doc('tasks', 't-elec'))?.d).toBe('2027-02-01');
  });
});
