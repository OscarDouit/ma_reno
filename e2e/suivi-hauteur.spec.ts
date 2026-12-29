import { test, expect, type Page } from '@playwright/test';
import { erreurs, exemple, partie, vers } from './outils';

// Le suivi d'avancement écrivait son historique dans le champ de la hauteur : une porte passait à 0 cm.

const hauteur = (p: Page) => p.locator('#fmenu [data-of=h]');

test('« Avancement » : l\'étape suivante et le drapeau gardent la hauteur de l\'ouverture', async ({ page }) => {
  const errs = erreurs(page); await exemple(page);
  await vers(page, 'plan'); await page.locator('#plan [data-open=o-ex0]').click({ force: true });
  const h = await hauteur(page).inputValue(); expect(+h).toBeGreaterThan(0);
  await partie(page, 'travaux'); await page.locator('#sheet [data-pmk=oph]').click(); await page.locator('#sheet .pmenu [data-oph=remplace]').click();
  await page.locator('#sheet .pbtn[data-wfs]').click(); await expect(page.locator('#tmsg')).toContainText('en cours'); await expect(hauteur(page)).toHaveValue(h);
  await page.locator('#sheet [data-wfb="1"]').click(); await expect(page.locator('#sheet .wfbn')).toBeVisible(); await expect(hauteur(page)).toHaveValue(h);
  // l'historique garde les deux actions
  await expect(page.locator('#sheet .wfh li')).toHaveCount(2);
  expect(errs).toEqual([]);
});

test('hauteur déjà effacée dans une maison enregistrée : signalée, champ vide, puis redonnée', async ({ page }) => {
  await exemple(page);
  // l'exemple finit de s'enregistrer en arrière-plan : on attend que le compte ne bouge plus
  const docs = () => page.evaluate(() => new Promise<number>((ok) => { const q = indexedDB.open('ma-reno'); q.onsuccess = () => { const c = q.result.transaction('docs').objectStore('docs').count(IDBKeyRange.bound('house/exemple/openings/', 'house/exemple/openings/\uffff')); c.onsuccess = () => ok(c.result); }; }));
  await expect.poll(docs).toBeGreaterThan(10);
  // la maison de cet appareil : une copie de l'exemple, avec une ouverture abîmée comme avant la correction
  await page.evaluate(() => new Promise<void>((ok, ko) => {
    const q = indexedDB.open('ma-reno'); q.onerror = () => ko(q.error);
    q.onsuccess = () => {
      const tx = q.result.transaction('docs', 'readwrite'), st = tx.objectStore('docs'); tx.oncomplete = () => ok(); tx.onerror = () => ko(tx.error);
      st.openCursor(IDBKeyRange.bound('house/exemple/', 'house/exemple/\uffff')).onsuccess = (e) => {
        const c = (e.target as IDBRequest<IDBCursorWithValue | null>).result; if (!c) return;
        const k = String(c.key).replace('house/exemple/', 'house/local/'), v = c.value;
        st.put(k.endsWith('openings/o-ex0') ? { ...v, h: { s: 'doing' }, wf: 'doing', ph: 'remplace' } : v, k); c.continue();
      };
    };
  }));
  await page.goto('/?m=local'); await vers(page, 'plan');
  await expect(page.locator('#plan [data-open=o-ex0]')).toBeAttached(); await page.click('#brand'); const ligne = page.locator('#sheet [data-chk="open:o-ex0"]'); await expect(ligne).toContainText('Hauteur effacée'); await ligne.click();
  await expect(hauteur(page)).toHaveValue(''); await expect(page.locator('#sheet .iss')).toContainText('Hauteur effacée');
  await hauteur(page).fill('215'); await hauteur(page).press('Tab');
  await expect(hauteur(page)).toHaveValue('215'); await expect(page.locator('#sheet .iss')).toHaveCount(0);
  await expect(page.locator('#svst')).toHaveAttribute('data-st', 'ok'); await page.reload();
  await page.locator('#plan [data-open=o-ex0]').click({ force: true }); await expect(hauteur(page)).toHaveValue('215');
});
