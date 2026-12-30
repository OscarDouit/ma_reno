import { expect, type Page } from '@playwright/test';

/** Erreurs console et exceptions de la page, collectées pendant le test. */
export function erreurs(page: Page, tag = '') {
  const out: string[] = [];
  page.on('pageerror', (e) => out.push(`${tag} exception : ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') out.push(`${tag} console : ${m.text().slice(0, 200)}`); });
  return out;
}

/** Épaisseur à l'écran d'une cloison entre deux pièces (7 cm) : le cadre d'une pièce suit son sol, entre les murs, donc deux pièces collées en sont séparées d'autant. */
export const cloisonPx = (page: Page) => page.evaluate(() => .07 * document.querySelector('#stage')!.clientWidth / (document.querySelector('#plan') as any).viewBox.baseVal.width);

/** Ouvre la maison d'exemple et attend qu'elle soit prête. */
export async function exemple(page: Page) {
  await page.goto('/?m=exemple');
  await page.locator('#ptabs [data-ptab=travaux]:visible, header nav [data-onglet=maison]:visible').first().waitFor();
  await page.waitForTimeout(2500);
}

/** La maison d'exemple sans ses travaux dessinés : l'après est identique à l'avant. */
export async function exempleSansTravaux(page: Page) {
  await page.goto('/?m=exemple&debug');
  await page.locator('#ptabs [data-ptab=travaux]:visible, header nav [data-onglet=maison]:visible').first().waitFor();
  await page.waitForTimeout(2500);
  await page.evaluate(() => {
    const a = (window as any).__app, { C, brut } = a.state;
    delete C.rooms['r-buand']; delete C.walls['w-ex0']; delete C.openings['o-ex20']; delete C.openings['o-ex21'];
    const sans = (c: string, id: string, cles: string[]) => { const o = { ...brut(C[c][id]) }; for (const k of cles) delete o[k]; C[c][id] = o; };
    sans('rooms', 'r-sejour', ['ap']); sans('rooms', 'r-bureau', ['nul']); sans('openings', 'o-ex10', ['ph', 'phA', 'avec']);
    a.panels.renderAll();
  });
}

/**
 * Textes visibles dont le contraste est sous 4,5:1 (3:1 pour les grands textes), fond calculé en
 * remontant les parents (fonds semi-transparents composés). Renvoie une ligne par élément fautif.
 */
export const contraste = () => {
  const P = (s: string) => { const m = s.match(/[\d.]+/g); if (!m) return null; const v = m.map(Number); if (s.startsWith('color(')) return v.length > 3 ? [v[0] * 255, v[1] * 255, v[2] * 255, v[3]] : v.map((x) => x * 255); return v; };
  const lum = ([r, g, b]: number[]) => { const f = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const fond = (e: Element) => {
    const st: number[][] = [];
    for (let x: Element | null = e; x; x = x.parentElement) { const v = P(getComputedStyle(x).backgroundColor); if (v && (v[3] === undefined || v[3] > 0)) { st.push(v); if (v[3] === undefined || v[3] >= 0.99) break; } }
    if (!st.length) return null;
    let base = st.pop()!.slice(0, 3);
    while (st.length) { const v = st.pop()!, a = v[3]; base = base.map((b, i) => v[i] * a + b * (1 - a)); }
    return base;
  };
  const out: string[] = [];
  for (const e of document.querySelectorAll('body *')) {
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
    const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity === 0 || e.closest('svg,canvas,#labels')) continue;
    const fg = P(cs.color), b = fond(e); if (!fg || !b) continue;
    let f = fg.slice(0, 3); if (fg[3] !== undefined) f = f.map((c, i) => c * fg[3] + b[i] * (1 - fg[3]));
    const L1 = lum(f), L2 = lum(b), cr = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const grand = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.6 && +cs.fontWeight >= 700);
    if (cr < (grand ? 3 : 4.5)) out.push(`${cr.toFixed(2)} ${e.tagName}.${String((e as any).className?.baseVal ?? e.className).slice(0, 30)} « ${[...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent!.trim()).join(' ').slice(0, 50)} »`);
  }
  return [...new Set(out)];
};

/* ---- les trois onglets de l'ordinateur (Maison, Travaux, Budget) et leurs vues ---- */
const ONGLET: Record<string, string> = { plan: 'maison', maison: 'maison', chantier: 'travaux', planning: 'travaux', artisans: 'travaux', dossier: 'travaux', budget: 'budget' };
/** Va à une vue comme une personne : l'onglet de l'en-tête, puis le choix en haut de l'écran. Déjà ouverte, elle revient à sa vue d'ensemble. */
export async function vers(page: Page, vue: string) {
  const o = page.locator(`header nav [data-onglet=${ONGLET[vue]}]`), dedans = (await o.getAttribute('aria-current')) === 'true';
  if (!dedans || vue === 'budget') await o.click();
  if (vue === 'budget') return;
  const c = page.locator(`.sous [data-go=${vue}]:visible`);
  await c.or(page.locator('.how')).first().waitFor({ timeout: 1500 }).catch(() => o.click()); // page sans ces choix : l'onglet allumé ramène à la vue d'ensemble
  if (await page.locator('.how').isVisible()) return; // maison vide : le plan propose par où commencer
  if (dedans || (await c.getAttribute('aria-pressed')) !== 'true') await c.click();
}
/** Vue ouverte : le choix allumé en haut de l'écran, ou l'onglet Budget, qui n'a qu'une vue. */
export const allume = (page: Page) => page.locator('.sous [aria-pressed=true]:visible, header nav [data-go=budget][aria-current=true]');
/** Le même chemin en clics envoyés aux boutons eux-mêmes, pour les fenêtres où un onglet peut être replié ou hors de l'écran. */
export async function versSansViser(page: Page, vue: string) {
  await page.evaluate((o) => { const b = document.querySelector<HTMLElement>(`header nav [data-onglet=${o}]`)!; if (b.getAttribute('aria-current') !== 'true') b.click(); }, ONGLET[vue]);
  if (vue !== 'budget') { await page.locator(`.sous [data-go=${vue}]`).first().waitFor({ state: 'attached' }); await page.evaluate((v) => document.querySelector<HTMLElement>(`.sous [data-go=${v}]`)!.click(), vue); } // trouvé et cliqué d'un coup : la barre peut se redessiner entre les deux
}

/** Téléphone : trois onglets (maison, travaux, budget), un bouton +, et des fiches qui montent du bas. */
export const tel = {
  /** Change d'onglet ; une fiche ouverte se ferme d'abord, comme avec le doigt : rien n'est actif dessous. */
  async onglet(page: Page, t: 'maison' | 'travaux' | 'budget') {
    await tel.fermer(page);
    await page.locator(`#ptabs [data-ptab=${t}]`).click();
    await expect(page.locator(`#ptabs [data-ptab=${t}]`)).toHaveAttribute('aria-current', 'true');
  },
  /** Vue de Travaux : chantier (Tâches), artisans, planning (Calendrier), dossier (Autorisations). */
  async travaux(page: Page, v: 'chantier' | 'artisans' | 'planning' | 'dossier' = 'chantier') {
    await tel.onglet(page, 'travaux');
    await page.locator(`.pvues [data-pgo=${v}]`).click();
  },
  async fermer(page: Page) {
    const x = page.locator('.pfeu .pfx');
    if (await x.count()) { await x.click(); await expect(page.locator('.pfeu')).toHaveCount(0); }
  },
  /** Bouton +, puis une ligne de la liste. */
  async ajouter(page: Page, nom: string) {
    await page.locator('#pajout').click();
    await page.locator('.pajouts button', { hasText: nom }).click();
  },
  fiche: (page: Page) => page.locator('.pfeu h2, .pcard h2'),
  page: (page: Page) => page.locator('#sc h2.pt'),
};
// ------------------------------------------------------------------ fiche à droite et autorisations (refonte, étape 4)
/** Déplie « Plus de réglages » et toutes les rubriques de la fiche ouverte à droite. */
export async function toutDeplier(page: Page) {
  const plus = page.locator('.t4f [data-t4plus]'); await page.locator('.t4f').waitFor();
  if (await plus.count() && (await plus.getAttribute('aria-expanded')) === 'false') await plus.click();
  await page.locator('.t4f details').evaluateAll((L) => L.forEach((d) => { (d as HTMLDetailsElement).open = true; }));
  await page.waitForTimeout(80);
}
/** Ouvre une tâche depuis le calendrier, tout déplié. */
export async function ouvrirTache(page: Page, id: string) {
  await page.click(`.gtr[data-task="${id}"]`); await page.locator('#e-t').waitFor(); await toutDeplier(page);
}
/** Ouvre une étape des autorisations et montre son outil. `k` : rep, fen, photo, plan ou form. */
export async function etapeDossier(page: Page, k: string) {
  const s = page.locator(`.dsec[data-k=${k}]`), b = s.locator('h3 button'); await s.waitFor({ timeout: 15_000 });
  if ((await b.getAttribute('aria-expanded')) !== 'true') await b.click();
  const voir = s.locator('[data-dpvoir]'); await s.locator('.dstc > *').first().waitFor();
  if (await voir.count()) await voir.click();
  await s.locator(k === 'rep' ? '.dpq' : '.dpou').waitFor();
}

/* ---- le plan : niveaux, calques et outils moins courants sont dans des menus ; la fiche de droite a deux parties ---- */
/** Clique un choix des barres du plan, en ouvrant d'abord le menu où il est rangé (niveaux, « Pièces », « Autres », ou « Vue » en 3D). */
export async function menu(page: Page, q: string) {
  const c = page.locator(q).first();
  if (!(await c.isVisible())) {
    const m = /data-(lvl|addlvl|roofed|nivset|v3)/.test(q) ? '[data-lvlmenu]' : /data-(layer|show)/.test(q) ? '[data-disp]' : /data-(ex|det|col|roof|n3|pnt)\b/.test(q) ? '[data-tmenu=vue3]' : '[data-tmenu=plus]';
    await page.locator(`#tools ${m}`).click();
  }
  await c.click();
}
/** Partie « Travaux » (ou « Dessin ») de la fiche ouverte à droite du plan. */
export const partie = (page: Page, p: 'dessin' | 'travaux') => page.locator(`#fmenu [data-partie=${p}]`).click();
/** Choisit une pièce sur le plan, en cliquant sur son nom. */
export const piece = (page: Page, id: string) => page.locator(`#plan [data-room="${id}"]`).first().click({ force: true });
/** Bouton du niveau affiché, quand le plan est à l'écran sans fiche ouverte ni toiture ni réseau : c'est la vue d'ensemble du plan. */
export const planSeul = (page: Page) => page.locator('.app.colonne:not(:has(#sheet[data-cote])) [data-lvlmenu]');
