import { test, expect, devices, type Page } from '@playwright/test';
import { erreurs, exemple, tel, vers, menu } from './outils';

// Lot 2D de la passe 4 (Q15) : aucun bouton des barres du plan et de la 3D ne passe sous un autre panneau.

/**
 * Boutons et champs des barres dont le centre ou un bord (à 4 px) est recouvert, ou qui sortent de la zone du plan.
 * La zone de toucher élargie des « ? » peut mordre sur le bouton voisin du même groupe : c'est voulu.
 */
const couverts = (quoi = '#tools button, #tools input, #hint button, #fmenu button, #fmenu input') => {
  const out: string[] = [];
  for (const b of document.querySelectorAll<HTMLElement>(quoi)) {
    let r = b.getBoundingClientRect();
    const cs = getComputedStyle(b);
    if (!r.width || !r.height || cs.visibility === 'hidden') continue;
    // menu flottant : transparent pendant un tracé, la souris passe au travers ; ses réglages défilent, on amène chacun sous les yeux avant de le juger
    if (b.closest('.dispm')) { b.scrollIntoView({ block: 'nearest' }); r = b.getBoundingClientRect(); }
    if (b.closest('#fmenu')) { if (cs.pointerEvents === 'none') continue; b.scrollIntoView({ block: 'nearest' }); r = b.getBoundingClientRect(); }
    const st = b.closest('#stage, #sheet')!.getBoundingClientRect();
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

/** Choisit un outil, où qu'il soit (barre, menu « Autres »). */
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
    await vers(page, 'plan');
    await page.waitForTimeout(400);
    for (const k of OUTILS) { await outil(page, k); await voir(`outil ${k}`); }
    await outil(page, 'select');
    // menus « niveaux » et « Autres » : tous leurs choix sont visibles et cliquables
    for (const [bouton, liste] of [['[data-lvlmenu]', '.tz-lvl button'], ['[data-tmenu=plus]', '.tmw-plus .tmenu button']]) {
      const b = page.locator(`#tools ${bouton}`); if (!(await b.isVisible())) continue;
      await b.click(); for (const c of await page.evaluate(couverts, liste)) faute.push(`menu ${bouton} · ${c}`); await b.click();
    }
    // tracé d'un mur commencé : le champ de longueur s'ajoute aux choix
    await outil(page, 'wall');
    const p = (await page.locator('#plan').boundingBox())!;
    await page.mouse.click(p.x + p.width / 2, p.y + p.height / 2);
    await expect(page.locator('#fmenu [data-wlen]')).toBeVisible();
    await voir('mur commencé');
    await page.keyboard.press('Escape');
    await outil(page, 'select');
    // menu « Pièces » : ses cases sont toutes visibles et cliquables
    await page.click('#tools [data-disp]');
    for (const c of await page.evaluate(couverts, '.dispm button, .dispm input')) faute.push(`menu Pièces · ${c}`);
    expect(await page.locator('.dispm').isVisible()).toBe(true);
    await page.click('#tools [data-disp]');
    for (const l of ['elec', 'plomb']) { await menu(page, `#tools [data-layer=${l}]`); await page.waitForTimeout(100); await voir(`calque ${l}`);
      await page.click('#tools [data-tmenu=plus]'); const m = page.locator('#tools .tmres'); expect(await m.evaluate((e) => e.scrollWidth - e.clientWidth), `« Autres » de ${l}, en largeur`).toBeLessThanOrEqual(0);
      await m.locator('button').last().scrollIntoViewIfNeeded(); await expect(m.locator('button').last()).toBeInViewport(); await page.keyboard.press('Escape'); }
    await menu(page, '#tools [data-layer=archi]');
    await menu(page, '#tools [data-roofed]');
    await page.waitForTimeout(300);
    await voir('toit');
    await vers(page, 'maison');
    await page.waitForTimeout(1500);
    await voir('3D');
    await menu(page, '#tools [data-n3=e]'); for (const c of await page.evaluate(couverts, '.tmvue button')) faute.push(`menu Vue · ${c}`); await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    await voir('3D, électricité');
    expect(faute).toEqual([]);
    expect(errs).toEqual([]);
    await page.close();
  });
}

/** Outils de mesure injectés dans la page : contraste d'une couleur CSS avec le fond réel d'un élément. */
const mesure = () => {
  const cx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const rgb = (c: string, fond = '#000') => { cx.fillStyle = fond; cx.fillRect(0, 0, 1, 1); cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); return [...cx.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  const lum = (v: number[]) => { const f = v.map((c) => (c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
  const fond = (e: Element | null): string => {
    if (!e) return '#fff';
    const c = getComputedStyle(e).backgroundColor;
    if (/^rgba\(.*, 0\)$/.test(c)) return fond(e.parentElement);
    return `rgb(${rgb(c, fond(e.parentElement)).join(',')})`;
  };
  const contraste = (c: string, f: string) => { const a = lum(rgb(c, f)), b = lum(rgb(f)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
  Object.assign(window, { __m: { contraste, fond } });
};
/** Bords des champs, des choix et des ronds visibles : contraste avec le fond autour, sous 3:1. */
const bordsPales = () => {
  const { contraste, fond } = (window as any).__m, out = new Set<string>();
  const Q = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), select, textarea, button.sx, .pck, .dvr .ck, .rt button, .seg3 button, .pseg button, .rqp';
  for (const e of document.querySelectorAll<HTMLElement>(Q)) {
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    if (!r.width || !r.height || cs.visibility === 'hidden' || (e as any).disabled || e.getAttribute('aria-pressed') === 'true') continue;
    // champ sans bord : le cadre est porté par son parent
    const b = parseFloat(cs.borderBottomWidth) ? e : e.parentElement!, bs = getComputedStyle(b);
    if (!parseFloat(bs.borderBottomWidth)) { out.add(`${e.tagName}.${e.className} : sans bord`); continue; }
    const k = contraste(bs.borderBottomColor, fond(b.parentElement));
    if (k < 3) out.add(`${e.tagName}.${e.className} ${k.toFixed(2)}`);
  }
  return [...out];
};
/** Barres de couleur : la couleur ou son contour ressort à 3:1 sur le fond de la page. */
const barresPales = () => {
  const { contraste, fond } = (window as any).__m, out = new Set<string>();
  for (const e of document.querySelectorAll<HTMLElement>('.gb, .t4ba i, .t4bv i, .trk i, .lr .bar i, .qlots i')) {
    const cs = getComputedStyle(e), f = fond(e.closest('.wcard, #sc') || document.body), trait = cs.boxShadow.match(/(rgba?|color)\([^)]+\)/)?.[0];
    if (!e.getBoundingClientRect().width) continue;
    // hachures : la teinte est dans --c
    const teinte = cs.backgroundImage === 'none' ? cs.backgroundColor : cs.getPropertyValue('--c');
    const k = Math.max(contraste(teinte, f), trait ? contraste(trait, f) : 1);
    if (k < 3) out.add(`${e.parentElement!.className}>${e.className} ${k.toFixed(2)}`);
  }
  return [...out];
};

for (const scheme of ['light', 'dark'] as const) {
  test(`bords des champs, barres et focus à 3:1 au moins (${scheme})`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: scheme });
    await page.addInitScript(mesure);
    const errs = erreurs(page), faute: string[] = [];
    const voir = async (ou: string) => { for (const c of [...await page.evaluate(bordsPales), ...await page.evaluate(barresPales)]) faute.push(`${ou} · ${c}`); };
    await exemple(page);
    for (const v of ['chantier', 'maison', 'plan', 'planning', 'budget', 'dossier']) {
      await vers(page, v);
      await page.waitForTimeout(700);
      await voir(v);
    }
    await vers(page, 'planning');
    await page.locator('.gtr').first().click();
    await page.waitForTimeout(500);
    await voir('fiche de tâche');
    await vers(page, 'budget');
    await page.click('[data-t4menu]'); await page.locator('[data-goqty]').first().click();
    await page.waitForTimeout(700);
    await voir('quantités');
    // contour du focus : 3:1 sur la page, sur un fond doux et sur la grille du plan
    const foc = await page.evaluate(() => {
      const { contraste } = (window as any).__m, b = document.createElement('button'), d = document.createElement('i');
      document.body.append(b, d); b.focus({ focusVisible: true } as any);
      const o = getComputedStyle(b).outlineColor;
      return ['--paper', '--soft', '--grid'].map((v) => { d.style.background = `var(${v})`; return contraste(o, getComputedStyle(d).backgroundColor); });
    });
    for (const k of foc) expect(k, 'contour du focus').toBeGreaterThanOrEqual(3);
    expect(faute).toEqual([]);
    expect(errs).toEqual([]);
    await page.close();
  });

  test(`téléphone : bords des champs à 3:1 au moins (${scheme})`, async ({ browser }) => {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], colorScheme: scheme });
    const page = await ctx.newPage();
    await page.addInitScript(mesure);
    const faute: string[] = [];
    await exemple(page);
    await tel.onglet(page, 'travaux');
    await page.waitForTimeout(500);
    await page.locator('.ptb').first().click();
    await page.waitForTimeout(500);
    for (const c of await page.evaluate(bordsPales)) faute.push(`tâche · ${c}`);
    await tel.fermer(page);
    await tel.ajouter(page, 'Une dépense');
    await page.waitForTimeout(500);
    for (const c of await page.evaluate(bordsPales)) faute.push(`dépense · ${c}`);
    expect(faute).toEqual([]);
    await ctx.close();
  });
}

test('« Première pièce tracée » reste lisible en sombre', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  await page.addInitScript(mesure);
  await page.goto('/');
  const k = await page.evaluate(() => ['rqok', 'okb'].map((c) => {
    const { contraste } = (window as any).__m, d = document.createElement('p'); d.className = c; document.body.append(d);
    return contraste(getComputedStyle(d).color, getComputedStyle(document.body).backgroundColor);
  }));
  for (const x of k) expect(x).toBeGreaterThanOrEqual(4.5);
  await page.close();
});

test('contraste élevé de Windows : barres et choix visibles', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, forcedColors: 'active' });
  await exemple(page);
  await vers(page, 'planning');
  await page.waitForTimeout(500);
  const bords = await page.locator('.gb').evaluateAll((l) => l.map((e) => getComputedStyle(e)).map((s) => s.borderTopStyle !== 'none' && s.borderTopColor !== s.backgroundColor || s.backgroundImage !== 'none' || s.backgroundColor !== getComputedStyle(document.body).backgroundColor));
  expect(bords.length).toBeGreaterThan(5);
  expect(bords.every(Boolean)).toBe(true);
  await vers(page, 'plan');
  await page.waitForTimeout(500);
  const fond = (q: string) => page.locator(q).evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(await fond('#tools [data-tool=select]')).not.toBe(await fond('#tools [data-tool=draw]'));
  await page.click('#tools [data-disp]');
  expect(await fond('#tools [data-layer=archi]')).not.toBe(await fond('#tools [data-layer=elec]'));
  await page.close();
});

test('chaque bouton réagit au survol et à l’appui', async ({ page }) => {
  await exemple(page);
  const aspect = (q: string) => page.locator(q).first().evaluate((e) => { const c = getComputedStyle(e); return [c.backgroundColor, c.borderColor, c.color, c.filter, c.translate].join('|'); });
  const essai = async (q: string) => {
    await page.locator(q).first().scrollIntoViewIfNeeded();
    await page.mouse.move(1, 899);
    await page.waitForTimeout(200);
    const repos = await aspect(q), b = (await page.locator(q).first().boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(200);
    const survol = await aspect(q);
    await page.mouse.down();
    await page.waitForTimeout(100);
    const appui = await aspect(q);
    // on relâche ailleurs : rien n'est déclenché
    await page.mouse.move(1, 899);
    await page.mouse.up();
    expect(survol, `survol de ${q}`).not.toBe(repos);
    expect(appui, `appui sur ${q}`).not.toBe(survol);
  };
  await vers(page, 'plan');
  await page.waitForTimeout(500);
  for (const q of ['header nav [data-go=budget]', '#tools [data-tool=draw]', '#tools [data-disp]', '#tools [data-lvlmenu]', '#tools [data-zoom="1"]', '#tools [data-tmenu]:visible', '#hmenu', '#sheet .b.p']) await essai(q);
  await page.locator('#plan [data-room]').first().click();
  for (const q of ['#fmenu [data-partie=travaux]', '#fmenu [data-fmferme]', '#fmenu .fm-d summary']) await essai(q);
  await vers(page, 'planning');
  await page.waitForTimeout(500);
  await essai('#sheet .t4p:visible');
  await essai('.gtr');
  await page.locator('.gtr').first().click();
  await page.waitForTimeout(500);
  await page.click('[data-rub=tp] summary'); // les cases des pièces sont repliées (audit passe 5, NO7)
  for (const q of ['.seg3 button[aria-pressed=false]', '.rt button[aria-pressed=false]']) await essai(q);
});

test('la pièce survolée ressort sur le plan', async ({ page }) => {
  await exemple(page);
  await vers(page, 'plan');
  await page.waitForTimeout(500);
  const piece = page.locator('#plan [data-room] > rect').first(), op = () => piece.evaluate((e) => getComputedStyle(e).fillOpacity);
  const avant = await op();
  await piece.hover();
  await page.waitForTimeout(200);
  expect(await op()).not.toBe(avant);
});

for (const width of [1280, 1440, 1920]) {
  test(`« Reporter dans le budget » aligné sur la page à ${width} px`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await exemple(page);
    await vers(page, 'budget');
    await page.click('[data-t4menu]'); await page.locator('[data-goqty]').first().click();
    const b = (await page.locator('[data-qbud]').boundingBox())!, t = (await page.locator('.qtot').boundingBox())!;
    expect(Math.abs(b.x - t.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(b.width - t.width)).toBeLessThanOrEqual(1);
    await page.close();
  });
}

test('petit écran, version complète : choix du mur, longueur et message ne se couvrent pas', async ({ browser }) => {
  for (const viewport of [{ width: 390, height: 664 }, { width: 800, height: 900 }]) {
    const page = await browser.newPage({ viewport });
    await exemple(page);
    await vers(page, 'plan');
    await page.waitForTimeout(400);
    await page.click('#tools [data-tool=wall]');
    const r = (await page.locator('#plan').boundingBox())!;
    await page.mouse.click(r.x + r.width * 0.6, r.y + r.height * 0.45);
    const Q = '#fmenu button, #fmenu input';
    await expect(page.locator('#fmenu [data-wlen]')).toBeVisible();
    expect(await page.evaluate(couverts, Q), `mur commencé, ${viewport.width} px`).toEqual([]);
    await page.mouse.click(r.x + r.width * 0.75, r.y + r.height * 0.45);
    await expect(page.locator('#toast')).toHaveClass(/\bon\b/);
    await page.waitForTimeout(300);
    expect(await page.evaluate(couverts, Q), `message affiché, ${viewport.width} px`).toEqual([]);
    await page.close();
  }
});
