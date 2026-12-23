import { test, expect } from '@playwright/test';
import { erreurs, exemple } from './outils';

// Vague C de la 3e passe : écrans moyens et thème sombre.

/** Boutons de la barre du haut coupés ou cachés (hors de la zone du plan ou de la barre elle-même). */
const coupes = () => {
  const st = document.getElementById('stage')!.getBoundingClientRect(), tp = document.querySelector('#tools .tz-top');
  if (!tp) return ['pas de barre'];
  const bar = tp.getBoundingClientRect();
  return [...tp.querySelectorAll('button')].filter((b) => !b.hidden && (b as HTMLElement).offsetParent).map((b) => {
    const r = b.getBoundingClientRect();
    return r.left < Math.max(st.left, bar.left) - 1 || r.right > Math.min(st.right, bar.right) + 1 ? (b.textContent || b.getAttribute('aria-label') || '?').trim() : '';
  }).filter(Boolean);
};

for (const width of [1000, 1080, 1180]) {
  test(`barre du haut entière à ${width} px, plan et 3D`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    const errs = erreurs(page);
    await exemple(page);
    await page.click('nav [data-go=plan]');
    await page.waitForTimeout(500);
    expect(await page.evaluate(coupes), 'plan').toEqual([]);
    await page.click('nav [data-go=maison]');
    await page.waitForTimeout(1500);
    expect(await page.evaluate(coupes), '3D').toEqual([]);
    expect(errs).toEqual([]);
    await page.close();
  });
}
