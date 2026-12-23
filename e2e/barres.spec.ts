import { test, expect, type Page } from '@playwright/test';
import { erreurs, exemple } from './outils';

// Lot 2D de la passe 4 (Q15) : aucun bouton des barres du plan et de la 3D ne passe sous un autre panneau.

/**
 * Boutons et champs des barres dont le centre ou un bord (à 4 px) est recouvert, ou qui sortent de la zone du plan.
 * La zone de toucher élargie des « ? » peut mordre sur le bouton voisin du même groupe : c'est voulu.
 */
const couverts = (quoi = '#tools button, #tools input, #hint button') => {
  const st = document.getElementById('stage')!.getBoundingClientRect();
  const out: string[] = [];
  for (const b of document.querySelectorAll<HTMLElement>(quoi)) {
    const r = b.getBoundingClientRect(), cs = getComputedStyle(b);
    if (!r.width || !r.height || cs.visibility === 'hidden') continue;
    const nom = (b.innerText || b.getAttribute('aria-label') || b.className).trim().replace(/\s+/g, ' ');
    if (r.left < st.left - 1 || r.right > st.right + 1 || r.top < st.top - 1 || r.bottom > st.bottom + 1) { out.push(`${nom} : hors de la zone`); continue; }
    const m = 4, X = [r.left + m, r.left + r.width / 2, r.right - m], Y = [r.top + m, r.top + r.height / 2, r.bottom - m];
    for (const [x, y] of [[X[1], Y[1]], [X[0], Y[1]], [X[2], Y[1]], [X[1], Y[0]], [X[1], Y[2]]]) {
      const t = document.elementFromPoint(x, y);
      if (t && (b === t || b.contains(t) || t.contains(b) && t.tagName === 'LABEL')) continue;
      if (t?.closest('.tip')?.parentElement === b.parentElement && t.closest('.tip')) continue;
      out.push(`${nom} : sous ${t ? t.tagName + '.' + (t.getAttribute('class') || t.id) : 'rien'}`); break;
    }
  }
  return out;
};

// largeurs courantes d'ordinateur et de tablette ; 1366 × 650 : petit portable, barre du navigateur comprise
const TAILLES = [[861, 800], [900, 800], [1000, 800], [1080, 800], [1180, 800], [1194, 800], [1240, 800], [1280, 800], [1366, 650], [1440, 900], [1680, 900], [1920, 1000]];
const OUTILS = ['select', 'wall', 'door', 'win', 'struct', 'metre', 'cote'];

/** Choisit un outil, où qu'il soit (barre, menu « Mesurer » ou « Plus »). */
async function outil(page: Page, k: string) {
  const b = page.locator(`#tools [data-tool=${k}]`);
  if (!(await b.isVisible())) await page.locator(`#tools .tmw:has([data-tool=${k}])`).locator('[data-tmenu]').click();
  await b.click();
}

for (const [width, height] of TAILLES) {
  test(`tout bouton est cliquable à ${width} px, plan et 3D`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width, height } });
    const errs = erreurs(page), faute: string[] = [];
    const voir = async (ou: string) => { for (const c of await page.evaluate(couverts, undefined)) faute.push(`${ou} · ${c}`); };
    await exemple(page);
    await page.click('nav [data-go=plan]');
    await page.waitForTimeout(400);
    // la légende ouverte et repliée : elle ne prend pas la même place
    for (const legende of ['1', '0']) {
      if ((await page.locator('#tools [data-pleg]').getAttribute('aria-expanded')) !== String(legende === '1')) await page.click('#tools [data-pleg]');
      for (const k of OUTILS) {
        await outil(page, k);
        await voir(`outil ${k}, légende ${legende === '1' ? 'ouverte' : 'repliée'}`);
      }
      await outil(page, 'select');
    }
    // tracé d'un mur commencé : le champ de longueur s'ajoute aux choix
    await outil(page, 'wall');
    const p = (await page.locator('#plan').boundingBox())!;
    await page.mouse.click(p.x + p.width / 2, p.y + p.height / 2);
    await expect(page.locator('#tools [data-wlen]')).toBeVisible();
    await voir('mur commencé');
    await page.keyboard.press('Escape');
    await outil(page, 'select');
    // menu « Affichage » : ses cases sont toutes visibles et cliquables
    await page.click('#tools [data-disp]');
    for (const c of await page.evaluate(couverts, '.dispm button, .dispm input')) faute.push(`menu Affichage · ${c}`);
    expect(await page.locator('.dispm').isVisible()).toBe(true);
    await page.click('#tools [data-disp]');
    for (const l of ['elec', 'plomb']) { await page.click(`#tools [data-layer=${l}]`); await page.waitForTimeout(100); await voir(`calque ${l}`); }
    await page.click('#tools [data-layer=archi]');
    if (!(await page.locator('#tools [data-roofed]').isVisible())) await page.click('#tools [data-lvl][aria-pressed=true]');
    await page.click('#tools [data-roofed]');
    await page.waitForTimeout(300);
    await voir('toit');
    await page.click('nav [data-go=maison]');
    await page.waitForTimeout(1500);
    await voir('3D');
    await page.click('#tools [data-n3=e]');
    await page.waitForTimeout(500);
    await voir('3D, électricité');
    expect(faute).toEqual([]);
    expect(errs).toEqual([]);
    await page.close();
  });
}
