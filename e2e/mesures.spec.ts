import { test, expect, devices, type Browser, type BrowserContextOptions, type Locator, type Page } from '@playwright/test';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { erreurs, etapeDossier, exemple, partie } from './outils';

// Mesures d'efficacité (audit, rôle « mesureur ») : combien coûte chaque tâche clé, en gestes, en écrans et en temps.
// Le test ne juge pas les chiffres : il vérifie que la tâche aboutit, puis écrit les mesures en JSON,
// pour les comparer d'une passe à l'autre.
//   npx playwright test e2e/mesures.spec.ts --trace off
//   MESURES=docs/ux-audit/passe-N/mesures.json (défaut : test-results/mesures.json)
//   CAPTURES=dossier : enregistre aussi les captures d'écran du rapport.
//
// Temps estimé : modèle KLM (Card, Moran et Newell), sans lecture ni hésitation :
//   K touche (0,28 s débutant, 0,20 s habitué) · P viser 1,1 s · B appuyer ou relâcher 0,1 s
//   H passer de la souris au clavier 0,4 s · M décider 1,35 s · défilement compté comme P (convention de ce fichier).
// Temps machine : durée réelle du parcours joué par Playwright (réactivité de l'application, sans temps humain).

const SORTIE = process.env.MESURES || 'test-results/mesures.json';
const PARTS = 'test-results/mesures-parts';
const CAPTURES = process.env.CAPTURES || '';
const M = 1.35, P = 1.1, B = 0.1, H = 0.4;

// Un seul ouvrier, dans l'ordre : deux parcours en même temps fausseraient les temps.
test.describe.configure({ mode: 'default' });
test.use({ actionTimeout: 10_000 });

type Profil = 'débutant' | 'habitué';
type Mesure = {
  tache: number; nom: string; profil: Profil; appareil: 'ordinateur' | 'téléphone' | 'téléphone puis ordinateur'; variante: string;
  clics: number; glisser: number; touches: number; defilements: number; distancePx: number;
  ecrans: number; fenetres: number; decisions: number; recadrages: number; clicsPerdus: number; attenteMessageS: number; tempsEstimeS: number; tempsMachineS: number; attentePdfS?: number;
};

/** Joue les gestes d'une personne et les compte. */
class Acteur {
  n = { clics: 0, glisser: 0, touches: 0, defilements: 0, distance: 0, ecrans: 0, fenetres: 0, decisions: 0, mains: 0, recadrages: 0, perdus: 0, attente: 0 };
  pdf = 0; private t0 = 0; private pos = { x: 0, y: 0 }; private main: 'souris' | 'clavier' = 'souris'; private vu = '';
  constructor(public page: Page, private profil: Profil, private tactile = false) {}

  async debut() {
    this.n = { clics: 0, glisser: 0, touches: 0, defilements: 0, distance: 0, ecrans: 1, fenetres: 0, decisions: 0, mains: 0, recadrages: 0, perdus: 0, attente: 0 }; this.pdf = 0;
    const v = this.page.viewportSize()!; this.pos = { x: v.width / 2, y: v.height / 2 }; this.main = 'souris';
    this.vu = await this.signature(); this.t0 = Date.now();
  }
  /** Change d'appareil au milieu d'une tâche (téléphone, puis ordinateur) : les compteurs continuent. */
  async passerA(page: Page, tactile: boolean) {
    this.page = page; this.tactile = tactile;
    const v = page.viewportSize()!; this.pos = { x: v.width / 2, y: v.height / 2 }; this.n.ecrans++; this.vu = await this.signature();
  }
  /** Écran = onglet ouvert + titre de la page ; sur le plan, le panneau de droite ne compte pas comme un écran. */
  private signature() {
    return this.page.evaluate(() => {
      const vis = (e: Element | null) => !!e && !!(e as HTMLElement).offsetParent;
      const o = document.querySelector('#ptabs:not([hidden]) [aria-current=true], header nav [data-go=budget][aria-current=true], .sous [aria-pressed=true]');
      const onglet = (o as HTMLElement)?.dataset.ptab || (o as HTMLElement)?.dataset.go || '';
      const h = [...document.querySelectorAll('h1,h2,textarea.tt')].filter(vis).pop();
      const page = onglet === 'plan' && !document.body.classList.contains('phone') ? '' : h ? (h.matches('textarea') ? 'fiche tâche' : /\d|€/.test(h.textContent!) ? '' : h.textContent!.trim()) : '';
      const fen = ['rqpop', 'dimpop', 'ovpop'].filter((i) => document.getElementById(i)).join();
      return `${location.search}|${onglet}|${page}##${fen}`;
    }).catch(() => this.vu);
  }
  private async voir() {
    const s = await this.signature(), [e0, f0] = this.vu.split('##'), [e1, f1] = s.split('##');
    if (e1 !== e0) this.n.ecrans++;
    if (f1 && f1 !== f0) this.n.fenetres++;
    this.vu = s;
  }
  private viser(x: number, y: number) { this.n.distance += Math.hypot(x - this.pos.x, y - this.pos.y); this.pos = { x, y }; if (this.main !== 'souris') { this.main = 'souris'; if (!this.tactile) this.n.mains++; } }

  /** Un choix entre plusieurs possibilités (M du modèle). */
  decider(n = 1) { this.n.decisions += n; }
  async point(x: number, y: number) {
    this.viser(x, y); this.n.clics++;
    if (this.tactile) await this.page.touchscreen.tap(x, y); else { await this.page.mouse.move(x, y); await this.page.mouse.down(); await this.page.waitForTimeout(60); await this.page.mouse.up(); }
    await this.voir();
  }
  async cliquer(cible: string | Locator) {
    const l = (typeof cible === 'string' ? this.page.locator(cible) : cible).first();
    await l.waitFor();
    const dedans = () => l.evaluate((e) => { const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, t = document.elementFromPoint(x, y); return !!t && e.contains(t); });
    if (!(await dedans())) { this.n.defilements++; await l.evaluate((e) => e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' as ScrollBehavior })); await this.page.waitForTimeout(200); }
    // mise en page stable avant de viser (panneau qui glisse)
    let b = (await l.boundingBox())!; for (let i = 0; i < 20; i++) { await this.page.waitForTimeout(30); const c = (await l.boundingBox())!; if (c && Math.abs(c.x - b.x) + Math.abs(c.y - b.y) < 0.5) break; b = c || b; }
    // un message passe devant la cible : la personne attend qu'il parte
    if (!(await dedans()) && await l.evaluate((e) => { const r = e.getBoundingClientRect(); return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#toast'); })) {
      const t = Date.now(); await expect.poll(dedans, { timeout: 15_000, intervals: [100] }).toBe(true); this.n.attente += Date.now() - t;
      b = (await l.boundingBox())!;
    }
    expect(await dedans(), `cible cachée : ${l}`).toBe(true);
    await this.point(b.x + b.width / 2, b.y + b.height / 2);
  }
  /** Une vue : son onglet dans l'en-tête, puis le choix en haut de l'écran s'il n'est pas déjà le bon. */
  async vers(vue: string) {
    const o = this.page.locator(`header nav [data-onglet=${vue === 'budget' ? vue : vue === 'plan' || vue === 'maison' ? 'maison' : 'travaux'}]`), dedans = (await o.getAttribute('aria-current')) === 'true';
    if (!dedans || vue === 'budget') await this.cliquer(o);
    const c = this.page.locator(`.sous [data-go=${vue}]:visible`);
    if (vue !== 'budget') { await c.waitFor({ timeout: 1500 }).catch(() => this.cliquer(o)); await c.waitFor(); if (dedans || (await c.getAttribute('aria-pressed')) !== 'true') await this.cliquer(c); }
  }
  async glisser(x0: number, y0: number, x1: number, y1: number) {
    this.viser(x0, y0); this.viser(x1, y1); this.n.glisser++;
    if (this.tactile) {
      const c = await this.page.context().newCDPSession(this.page), t = (type: string, p: object[]) => c.send('Input.dispatchTouchEvent', { type, touchPoints: p } as any);
      await t('touchStart', [{ x: x0, y: y0 }]);
      for (let i = 1; i <= 6; i++) await t('touchMove', [{ x: x0 + ((x1 - x0) * i) / 6, y: y0 + ((y1 - y0) * i) / 6 }]);
      await t('touchEnd', []); await c.detach();
// le doigt simulé va si vite que Chromium ignore l'appui qui suit : on attend, sans le compter dans le temps machine
      await this.page.waitForTimeout(900); this.t0 += 900;
    } else { await this.page.mouse.move(x0, y0); await this.page.mouse.down(); await this.page.mouse.move(x1, y1, { steps: 6 }); await this.page.mouse.up(); }
    await this.voir();
  }
  private clavier(n: number) { this.n.touches += n; if (this.main !== 'clavier') { this.main = 'clavier'; if (!this.tactile) this.n.mains++; } }
  async touche(k: string, fois = 1) { for (let i = 0; i < fois; i++) { this.clavier(1); await this.page.keyboard.press(k); } await this.voir(); }
  async taper(texte: string) { this.clavier(texte.length); await this.page.keyboard.type(texte); }
  /** Remplit un champ : le toucher, tout sélectionner s'il est déjà rempli, taper. */
  async champ(cible: string, texte: string) {
    const l = this.page.locator(cible).first(); await this.cliquer(l);
    if (await l.inputValue()) { this.clavier(2); await l.evaluate((e: HTMLInputElement) => e.select()); }
    await this.taper(texte);
  }
  /** Date au clavier : 8 chiffres (jour, mois, année). */
  async date(cible: string, iso: string) { await this.cliquer(cible); this.clavier(8); await this.page.locator(cible).first().fill(iso); }
  /** Date au calendrier du navigateur : l'ouvrir, avancer de n mois, choisir le jour. Dans la fiche d'une tâche, taper la date ne marche pas (passe 4, E1). */
  async calendrier(cible: string, iso: string) {
    const l = this.page.locator(cible).first(), [a0, m0] = (await l.inputValue()).split('-').map(Number), [a1, m1] = iso.split('-').map(Number);
    await this.cliquer(l); this.n.clics += Math.abs((a1 - a0) * 12 + m1 - m0) + 1; this.decider(); await l.fill(iso);
  }
  /** Liste déroulante de l'application (src/app/sx.ts) : le bouton qui suit le <select>, puis l'option. */
  async liste(cible: string, valeur: string) {
    const i = await this.page.locator(cible).first().evaluate((s: HTMLSelectElement, v) => [...s.options].findIndex((o) => o.value === v), valeur);
    await this.cliquer(`${cible} + button.sx`);
    // clic perdu si le champ précédent s'enregistre et redessine la page au même instant : la personne reclique
    await this.page.waitForTimeout(150);
    if (!(await this.page.locator('.pmenu .pmo[data-sxi]').count())) { this.n.perdus++; await this.cliquer(`${cible} + button.sx`); }
    this.decider(); await this.cliquer(`.pmenu .pmo[data-sxi="${i}"]`);
  }

  fin(m: Pick<Mesure, 'tache' | 'nom' | 'appareil'> & { variante?: string }) {
    const n = this.n, K = this.profil === 'débutant' ? 0.28 : 0.2;
    const r: Mesure = {
      tache: m.tache, nom: m.nom, profil: this.profil, appareil: m.appareil, variante: m.variante || '',
      clics: n.clics, glisser: n.glisser, touches: n.touches, defilements: n.defilements, distancePx: Math.round(n.distance),
      ecrans: n.ecrans, fenetres: n.fenetres, decisions: n.decisions, recadrages: n.recadrages, clicsPerdus: n.perdus, attenteMessageS: Math.round(n.attente / 100) / 10,
      tempsEstimeS: Math.round((n.clics * (P + 2 * B) + n.glisser * (2 * P + 2 * B) + n.touches * K + n.defilements * P + n.mains * H + n.decisions * M + n.attente / 1000) * 10) / 10,
      tempsMachineS: Math.round((Date.now() - this.t0) / 100) / 10, ...(this.pdf ? { attentePdfS: Math.round(this.pdf / 100) / 10 } : {}),
    };
    mkdirSync(PARTS, { recursive: true });
    const cle = [r.tache, r.profil, r.appareil, r.variante].join('-').normalize('NFD').replace(/[^\w-]+/g, '_');
    writeFileSync(join(PARTS, cle + '.json'), JSON.stringify(r));
  }
}

/** Objectifs de la passe 4 (docs/ux-audit/passe-4/efficacite.md) : gestes = clics + glisser, temps estimé. */
const OBJECTIFS = {
  '1': { gestes: 12, tempsEstimeS: 30 }, '2': { gestes: 12, tempsEstimeS: 19 }, '3': { gestes: 8, tempsEstimeS: 60 },
  '4 dépense': { gestes: 3, tempsEstimeS: 8 }, '4 paiement': { gestes: 2, tempsEstimeS: 6 }, '5': { gestes: 5, tempsEstimeS: 12 },
  '6 plans': { gestes: 12, tempsEstimeS: 35 }, '6 cerfa': { gestes: 10, tempsEstimeS: 30 }, '7': { gestes: 3, tempsEstimeS: 15 },
};
test.afterAll(() => {
  let L: Mesure[] = [];
  try { L = readdirSync(PARTS).sort().map((f) => JSON.parse(readFileSync(join(PARTS, f), 'utf8'))); } catch { return; }
  mkdirSync(dirname(SORTIE), { recursive: true });
  writeFileSync(SORTIE, JSON.stringify({ date: new Date().toISOString().slice(0, 10), modele: { K: { debutant: 0.28, habitue: 0.2 }, P, B, H, M }, objectifs: OBJECTIFS, mesures: L }, null, 1) + '\n');
});

const TEL: BrowserContextOptions = { ...devices['iPhone 13'], locale: 'fr-FR' };
delete (TEL as any).defaultBrowserType;
const ORDI: BrowserContextOptions = { viewport: { width: 1440, height: 900 }, locale: 'fr-FR' };
async function ouvrir(browser: Browser, o: BrowserContextOptions) {
  const ctx = await browser.newContext(CAPTURES && !o.isMobile ? { ...o, deviceScaleFactor: 2 } : o), page = await ctx.newPage();
  return { ctx, page, errs: erreurs(page) };
}
async function capture(page: Page, nom: string) { if (CAPTURES) { mkdirSync(CAPTURES, { recursive: true }); await page.waitForTimeout(400); await page.screenshot({ path: join(CAPTURES, nom + '.png') }); } }

const PIECES = ['sejour', 'cuisine', 'entree', 'chambre', 'sdb'];
const nbPieces = (p: Page) => p.locator('#plan g[data-room]').count();
const nbOuvertures = (p: Page) => p.locator('#plan [data-open]').count();
/** Rectangles des pièces à l'écran. */
const cadres = (p: Page) => p.locator('#plan g[data-room]').evaluateAll((G) => G.map((g) => { const r = (g.querySelector('rect,path,polygon') as Element).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }));

/** Cinq pièces collées : trois en haut, deux en bas ; cadre donné en pixels. */
const cinq = (x: number, y: number, w: number, h: number) => [
  [x, y, x + w * 0.4, y + h / 2], [x + w * 0.4, y, x + w * 0.7, y + h / 2], [x + w * 0.7, y, x + w, y + h / 2],
  [x, y + h / 2, x + w * 0.55, y + h], [x + w * 0.55, y + h / 2, x + w, y + h],
];
/** La vue peut se recadrer entre deux pièces : la personne suit le plan des yeux, on suit donc ses coordonnées. */
const versPlan = (p: Page, C: number[][]) => p.evaluate((L) => { const m = (document.getElementById('plan') as any).getScreenCTM().inverse(); return L.map(([x, y, u, v]) => [m.a * x + m.e, m.d * y + m.f, m.a * u + m.e, m.d * v + m.f]); }, C);
const versEcran = (p: Page, C: number[][]) => p.evaluate((L) => { const m = (document.getElementById('plan') as any).getScreenCTM(); return L.map(([x, y, u, v]) => [m.a * x + m.e, m.d * y + m.f, m.a * u + m.e, m.d * v + m.f]); }, C);
async function tracer(a: Acteur, cadre: number[][]) {
  const plan = await versPlan(a.page, cadre); let avant = cadre;
  for (let i = 0; i < 5; i++) {
    const C = await versEcran(a.page, plan);
    if (Math.hypot(C[0][0] - avant[0][0], C[0][1] - avant[0][1]) + Math.abs(C[4][2] - avant[4][2]) > 4) a.n.recadrages++;
    avant = C;
    await a.glisser(C[i][0], C[i][1], C[i][2], C[i][3]);
    await expect(a.page.locator('#rqpop')).toBeVisible();
    a.decider(); await a.cliquer(`[data-rq=${PIECES[i]}]`);
    await expect(a.page.locator('#rqpop')).toHaveCount(0);
  }
  expect(await nbPieces(a.page)).toBe(5);
  await expect(a.page.locator('#plan')).toContainText('Séjour'); await expect(a.page.locator('#plan')).toContainText('Salle de bain');
}
/** Dix points de murs : cinq portes sur les murs intérieurs, cinq fenêtres en façade. */
async function murs(page: Page) {
  const R = (await cadres(page)).sort((a, b) => a.y - b.y || a.x - b.x), x0 = Math.min(...R.map((r) => r.x)), x1 = Math.max(...R.map((r) => r.x + r.w)), y0 = Math.min(...R.map((r) => r.y)), y1 = Math.max(...R.map((r) => r.y + r.h));
  const w = x1 - x0, h = y1 - y0, X = (f: number) => x0 + w * f, Y = (f: number) => y0 + h * f;
  return {
    portes: [[X(0.4), Y(0.25)], [X(0.7), Y(0.25)], [X(0.2), Y(0.5)], [X(0.85), Y(0.5)], [X(0.55), Y(0.75)]],
    fenetres: [[X(0.2), y0 + 1], [X(0.85), y0 + 1], [x0 + 1, Y(0.75)], [X(0.25), y1 - 1], [X(0.8), y1 - 1]],
  };
}
async function poser(a: Acteur, pts: number[][], outil: () => Promise<void>) {
  const avant = await nbOuvertures(a.page); a.decider(); await outil();
  for (const [i, [x, y]] of pts.entries()) { await a.point(x, y); await expect(a.page.locator('#plan [data-open]')).toHaveCount(avant + i + 1); }
}
const dans = (jours: number) => new Date(Date.now() + jours * 864e5).toISOString().slice(0, 10);
const TACHES = [['Refaire le tableau', 'elec', dans(14), '3', '4200'], ['Salle de bain', 'plomb', dans(35), '2', '3250'], ['Isoler les murs', 'iso', dans(49), '3', '5800'], ['Parquet du séjour', 'sol', dans(70), '1', '1900'], ['Peinture', 'peint', dans(77), '2', '1450']];
async function fiche(a: Acteur, [t, lot, d, w, b]: string[]) {
  await expect(a.page.locator('#t4-t')).toBeFocused();
  await a.taper(t);
  // le métier se devine d'après le nom (refonte, étape 4)
  await expect(a.page.locator(`[data-t4blot=${lot}]`)).toHaveAttribute('aria-pressed', 'true');
  await a.calendrier('#t4-d', d); await a.champ('#t4-w', w); await a.champ('#t4-b', b); await a.cliquer('.t4ok');
}

for (const profil of ['débutant', 'habitué'] as Profil[]) {
  test(`ordinateur, ${profil} : maison et 5 pièces, 10 ouvertures, 5 tâches`, async ({ browser }) => {
    const { ctx, page, errs } = await ouvrir(browser, ORDI), a = new Acteur(page, profil), expert = profil === 'habitué';
    await page.goto('/'); await page.locator('[data-begin]').waitFor();
    // 1. maison et 5 pièces collées
    await a.debut();
    a.decider(); await a.cliquer('[data-begin]');
    if (!expert) {
      await a.cliquer('[data-namehouse]'); await page.keyboard.press('Control+a'); await a.taper('Maison des Lilas'); await a.touche('Enter');
      a.decider(); await a.cliquer('[data-proj=renover]');
    }
    a.decider(); await a.cliquer('.how [data-start].p');
    await page.locator('#tools [data-tool=draw][aria-pressed=true]').waitFor();
    await tracer(a, cinq(260, 230, 600, 340));
    a.fin({ tache: 1, nom: 'Créer une maison et 5 pièces collées', appareil: 'ordinateur' });
    await capture(page, `t1-ordi-${expert ? 'habitue' : 'debutant'}`);

    // 2. dix portes et fenêtres
    const m = await murs(page); await a.debut();
    await poser(a, m.portes, () => expert ? a.touche('d') : a.cliquer('#tools [data-tool=door]'));
    await poser(a, m.fenetres, () => expert ? a.touche('f') : a.cliquer('#tools [data-tool=win]'));
    a.fin({ tache: 2, nom: 'Poser 5 portes et 5 fenêtres', appareil: 'ordinateur' });
    await capture(page, `t2-ordi-${expert ? 'habitue' : 'debutant'}`);

    // 3. cinq tâches avec lot, dates, durée et budget
    await a.debut();
    let reste = TACHES;
    if (!expert) {
      await a.vers('plan');
      // l'étape 5 de « Vos premiers pas » ; à défaut, le bouton du planning
      const pas = page.locator('#sc [data-first]').first();
      if (await pas.isVisible()) {
        await a.cliquer(pas); a.decider(); await a.cliquer('[data-flot=elec]');
        await a.date('[data-firstf] [name=d]', TACHES[0][2]); await a.champ('[data-firstf] [name=w]', TACHES[0][3]); await a.champ('[data-firstf] [name=b]', TACHES[0][4]);
        await capture(page, 't3-premier-chantier');
        await a.cliquer('[data-firstf] [type=submit]'); reste = TACHES.slice(1);
      }
    }
    if (!(await page.locator('.sous [data-go=planning][aria-pressed=true]').count())) await a.vers('planning');
    // la ligne « Ajouter une tâche » de la frise (passe 4, Q39) : lot deviné, début à la suite de la tâche précédente
    await a.cliquer('[data-rub=vite] summary'); await a.cliquer('#qa-t');
    for (const [i, [t, lot, d, w, b]] of reste.entries()) {
      await expect(page.locator('#qa-t')).toBeFocused();
      if (await page.locator('#qa-d').inputValue() !== d) { await a.date('#qa-d', d); await a.cliquer('#qa-t'); }
      await a.taper(t); await expect(page.locator('#qa-l')).toHaveValue(lot);
      await a.touche('Tab'); await a.taper(w); await a.touche('Tab'); await a.taper(b);
      if (i === 1) await capture(page, `t3-ligne-${expert ? 'habitue' : 'debutant'}`);
      await a.touche('Enter'); await expect(page.locator('#qa-t')).toHaveValue('');
    }
    await expect(page.locator('.gtr[data-task]')).toHaveCount(5);
    a.fin({ tache: 3, nom: 'Créer 5 tâches avec budget et dates', appareil: 'ordinateur' });
    await capture(page, `t3-planning-${expert ? 'habitue' : 'debutant'}`);
    expect(errs).toEqual([]); await ctx.close();
  });
}

test('ordinateur, habitué : 5 pièces par leurs cotes, tout au clavier', async ({ browser }) => {
  const { ctx, page, errs } = await ouvrir(browser, ORDI), a = new Acteur(page, 'habitué');
  await page.goto('/'); await page.locator('[data-begin]').waitFor();
  await a.debut(); a.decider(); await a.cliquer('[data-begin]'); a.decider(); await a.cliquer('[data-dimafter]');
  // largeur, profondeur, côté (rang dans la liste) ; voisine : la dernière pièce, proposée d'office
  const COTES = [['400', '350', 0], ['300', '350', 0], ['300', '350', 0], ['300', '300', 1], ['700', '300', 2]] as const;
  for (const [i, [w, d, bas]] of COTES.entries()) {
    if (i) await a.touche('a');
    await expect(page.locator('#dimpop [name=w]')).toBeFocused();
    await a.taper(w); await a.touche('Tab'); await a.taper(d);
    if (bas) { a.decider(); await a.touche('Tab'); await a.touche('ArrowDown', 1 + bas); await a.touche('Enter'); await a.touche('Tab', 3); }
    await a.touche('Enter');
    await expect(page.locator('#rqpop [data-rq]').first()).toBeFocused();
    a.decider(); await a.touche('Tab', ['sejour', 'cuisine', 'chambre', 'sdb', 'wc', 'entree', 'bureau'].indexOf(PIECES[i])); await a.touche('Enter');
    await expect(page.locator('#rqpop')).toHaveCount(0);
  }
  expect(await nbPieces(page)).toBe(5);
  a.fin({ tache: 1, nom: 'Créer une maison et 5 pièces collées', appareil: 'ordinateur', variante: 'par les cotes, au clavier' });
  await capture(page, 't1-ordi-cotes');
  expect(errs).toEqual([]); await ctx.close();
});

test('téléphone, débutant : maison, 10 ouvertures et 5 tâches par la version complète', async ({ browser }) => {
  const { ctx, page, errs } = await ouvrir(browser, TEL), a = new Acteur(page, 'débutant', true);
  await page.goto('/'); await page.locator('[data-begin]').waitFor();
  await a.debut();
  a.decider(); await a.cliquer('[data-begin]'); await capture(page, 't1-tel-arrivee');
  a.decider(); await a.cliquer('#haide');
  a.decider(); await a.cliquer('[data-bv=complet]');
  // la maison commencée sur le téléphone n'est plus là : « Mes maisons » propose d'en créer une
  await page.locator('.how, .hnew [data-new]').first().waitFor();
  if (await page.locator('.hnew [data-new]').isVisible()) {
    await capture(page, 't1-tel-maison-perdue');
    a.decider(); await a.cliquer('.hnew [data-new]'); await a.champ('.gform [name=n]', 'Maison des Lilas'); await a.cliquer('.gform [type=submit]');
  }
  a.decider(); await a.cliquer('.how [data-start].p');
  await page.locator('#tools [data-tool=draw][aria-pressed=true]').waitFor();
  await capture(page, 't1-tel-outils');
  const s = (await page.locator('#plan').boundingBox())!, haut = (await page.locator('#sheet').boundingBox())!.y;
  await tracer(a, cinq(s.x + 60, s.y + 120, s.width - 120, Math.min(haut, s.y + s.height) - s.y - 230));
  a.fin({ tache: 1, nom: 'Créer une maison et 5 pièces collées', appareil: 'téléphone', variante: 'version complète' });
  await capture(page, 't1-tel-5pieces');

  const m = await murs(page); await a.debut();
  await poser(a, m.portes, () => a.cliquer('#tools [data-tool=door]'));
  await poser(a, m.fenetres, () => a.cliquer('#tools [data-tool=win]'));
  a.fin({ tache: 2, nom: 'Poser 5 portes et 5 fenêtres', appareil: 'téléphone', variante: 'version complète' });
  await capture(page, 't2-tel');

  await a.debut(); await a.vers('planning');
  for (const t of TACHES) { await a.cliquer('#sc [data-new]'); await fiche(a, t); }
  await a.vers('planning');
  await expect(page.locator('#sc [data-task]')).toHaveCount(5);
  a.fin({ tache: 3, nom: 'Créer 5 tâches avec budget et dates', appareil: 'téléphone', variante: 'version complète' });
  await capture(page, 't3-tel');
  expect(errs).toEqual([]); await ctx.close();
});

for (const profil of ['débutant', 'habitué'] as Profil[]) {
  test(`téléphone, ${profil} : noter une dépense, solder un paiement`, async ({ browser }) => {
    const { ctx, page, errs } = await ouvrir(browser, TEL), a = new Acteur(page, profil, true), expert = profil === 'habitué';
    await exemple(page);
    await a.debut();
    // le débutant range sa dépense et la décrit ; l'habitué garde le chantier en cours, proposé d'office
    a.decider(); await a.cliquer('#pajout'); await a.cliquer('.pajouts [data-pgo=pexp]'); await a.champ('[data-pexpform] [name=m]', '48,90');
    if (!expert) { a.decider(); await a.cliquer(page.locator('[data-pexpform] .rqps:not([hidden]) [data-pexpt]').nth(1)); await a.champ('[data-pexpform] [name=n]', 'Raccords'); await capture(page, 't4-depense'); }
    await a.cliquer('[data-pexpform] [type=submit]'); await expect(page.locator('#toast')).toContainText('48,90');
    a.fin({ tache: 4, nom: 'Noter une dépense, solder un paiement', appareil: 'téléphone', variante: 'dépense' });

    await page.click('#ptabs [data-ptab=travaux]'); await a.debut();
    const L = page.locator('.pcarte .ptr:has([data-ppaid]):has(small.mal)');
    a.decider(); await a.cliquer('#ptabs [data-ptab=budget]'); await L.first().waitFor(); const n = await L.count();
    await capture(page, 't4-retards');
    a.decider(); await a.cliquer(L.first().locator('[data-ppaid]')); await expect(L).toHaveCount(n - 1);
    a.fin({ tache: 4, nom: 'Noter une dépense, solder un paiement', appareil: 'téléphone', variante: 'paiement' });
    expect(errs).toEqual([]); await ctx.close();
  });

  test(`ordinateur, ${profil} : noter une dépense, solder un paiement`, async ({ browser }) => {
    const { ctx, page, errs } = await ouvrir(browser, ORDI), a = new Acteur(page, profil);
    await exemple(page); await a.debut();
    a.decider(); await a.vers('planning'); a.decider(); await a.cliquer(page.locator('.gtr:has(.doing)'));
    await a.cliquer('[data-rub=gp] summary'); await a.cliquer('[data-tpaynew]'); const l = page.locator('.pays details[open] [data-tpf$="|m"]').last(); await l.waitFor();
    // nouvelle ligne : montant, puis « payé »
    const id = (await l.getAttribute('data-tpf'))!.split('|')[0];
    if (profil === 'débutant') await a.champ(`[data-tpf="${id}|n"]`, 'Raccords');
    await a.champ(`[data-tpf="${id}|m"]`, '48,90'.replace(',', '.')); await a.cliquer(`[data-tpaytog$="|${id}"]`);
    // le premier clic se perd : la fiche se redessine quand le champ enregistre sa valeur. La personne reclique.
    const paye = page.locator(`[data-tpaytog$="|${id}"]`); await page.waitForTimeout(700);
    if ((await paye.getAttribute('aria-pressed')) !== 'true') { a.n.perdus++; await a.cliquer(paye); }
    await expect(paye).toHaveAttribute('aria-pressed', 'true');
    a.fin({ tache: 4, nom: 'Noter une dépense, solder un paiement', appareil: 'ordinateur', variante: 'dépense' });
    await capture(page, `t4-ordi-${profil === 'débutant' ? 'debutant' : 'habitue'}`);
    await a.debut(); a.decider(); await a.vers('budget');
    const R = page.locator('.t4g:has(h3 .tard) .t4y [data-tpaytog][aria-pressed=false]'), n = await R.count(); a.decider(); await a.cliquer(R.first());
    await expect.poll(() => R.count()).toBeLessThan(n);
    a.fin({ tache: 4, nom: 'Noter une dépense, solder un paiement', appareil: 'ordinateur', variante: 'paiement' });
    expect(errs).toEqual([]); await ctx.close();
  });

  test(`${profil} : une mesure relevée au téléphone, appliquée au plan`, async ({ browser }) => {
    // Même navigateur pour les deux appareils : sans compte, le vrai passage du téléphone à l'ordinateur demande en plus une copie (non compté).
    const { ctx, page, errs } = await ouvrir(browser, TEL), a = new Acteur(page, profil, true), expert = profil === 'habitué';
    await page.goto('/'); await page.evaluate(() => localStorage.setItem('mareno.full', '1')); await page.reload();
    await page.click('[data-begin]'); await page.locator('[data-dimafter]').click();
    await page.fill('#dimpop [name=w]', '400'); await page.fill('#dimpop [name=d]', '350'); await page.press('#dimpop [name=d]', 'Enter');
    await page.click('[data-rq=sejour]'); await page.waitForTimeout(1200);
    await page.evaluate(() => localStorage.removeItem('mareno.full')); await page.goto('/?m=local'); await page.locator('#ptabs [data-ptab=travaux]').waitFor();
    await a.debut();
    a.decider();
    if (expert) { await a.cliquer('#ptabs [data-ptab=maison]'); await page.waitForTimeout(300); const r = (await cadres(page))[0]; a.decider(); await a.point(r.x + r.w / 2, r.y + r.h / 2); }
    else { await a.cliquer('#pajout'); await a.cliquer('.pajouts [data-pgo=pmes]'); a.decider(); await a.cliquer('.pfeu [data-ppiece]'); }
    a.decider(); await a.cliquer('[data-pmform] [name=w]');
    // le débutant tape ce qu'il lit sur le mètre et dans la fiche : des mètres
    await a.taper(expert ? '390' : '3,90'); await a.cliquer('[data-pmform] [type=submit]');
    if (!expert) { a.decider(); await expect(page.locator('[data-pmfix]')).toBeVisible(); await capture(page, 't5-metres'); await a.cliquer('[data-pmfix]'); }
    await expect(page.locator('.pcard')).toContainText('À vérifier sur ordinateur'); await capture(page, `t5-notee-${expert ? 'habitue' : 'debutant'}`);
    await page.waitForTimeout(800);
    const o = await ctx.newPage(); await o.setViewportSize({ width: 1440, height: 900 }); const e2 = erreurs(o);
    await o.goto('/?m=local&appareil=complet'); await o.locator('header nav [data-onglet=maison]').waitFor(); await o.locator('#plan g[data-room]').waitFor();
    await a.passerA(o, false);
    if (!(await o.locator('[data-mapply]').isVisible())) await a.vers('plan');
    await o.locator('[data-mapply]').waitFor(); await capture(o, `t5-revue-${expert ? 'habitue' : 'debutant'}`);
    a.decider(); await a.cliquer('[data-mapply]'); await expect(o.locator('[data-mapply]')).toHaveCount(0);
    a.fin({ tache: 5, nom: 'Mesure au téléphone appliquée au plan', appareil: 'téléphone puis ordinateur', variante: expert ? 'saisie en centimètres' : 'saisie en mètres, corrigée' });
    expect([...errs, ...e2]).toEqual([]); await ctx.close();
  });
}

/** Cadastre et Géoportail imités : une parcelle carrée autour d'une adresse fictive. Aucune requête ne sort. */
async function imiterIGN(page: Page) {
  const lon = -1.8, lat = 48.1, c = (m: number) => { const y = m / 111320, x = m / (111320 * Math.cos((lat * Math.PI) / 180)); return [[[lon - x, lat - y], [lon + x, lat - y], [lon + x, lat + y], [lon - x, lat + y], [lon - x, lat - y]]]; };
  const F = (type: string, coordinates: unknown, properties: object) => ({ type: 'Feature', geometry: { type, coordinates }, properties });
  const px = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==', 'base64');
  await page.route(/^https?:\/\/(?!localhost)/, (r) => {
    const u = decodeURIComponent(r.request().url()), headers = { 'access-control-allow-origin': '*' }, ok = (features: unknown[]) => r.fulfill({ headers, json: { type: 'FeatureCollection', features } });
    if (u.includes('/geocodage/')) return ok([F('Point', [lon, lat], { label: '12 rue des Lilas 35000 Exempleville', type: 'housenumber' })]);
    if (u.includes('PARCELLAIRE_EXPRESS:parcelle')) return ok([F('Polygon', c(18), { idu: '35000000AB0012', section: 'AB', numero: '0012', contenance: 1296 })]);
    if (u.includes('BDTOPO_V3:batiment')) return ok([F('Polygon', c(4.5), { usage_1: 'Résidentiel', hauteur: 6, altitude_minimale_sol: 40 })]);
    if (u.includes('BDTOPO_V3:troncon')) return ok([]);
    if (u.includes('zone-urba')) return ok([F('Point', [lon, lat], { libelle: 'UB', typezone: 'U', partition: 'DU_35000' })]);
    if (u.includes('/document')) return ok([F('Point', [lon, lat], { du_type: 'PLU', grid_title: 'EXEMPLEVILLE' })]);
    if (u.includes('/gpu/')) return ok([]);
    if (/wmts|wms/i.test(u)) return r.fulfill({ headers, contentType: 'image/png', body: px });
    return r.abort();
  });
}
for (const profil of ['débutant', 'habitué'] as Profil[]) {
  test(`ordinateur, ${profil} : dossier de mairie jusqu'aux PDF`, async ({ browser }) => {
    const { ctx, page } = await ouvrir(browser, ORDI), a = new Acteur(page, profil), expert = profil === 'habitué';
    await imiterIGN(page); await exemple(page);
    const photo = async (k: string) => {
      // bouton, puis choix du fichier dans la fenêtre du système (compté comme deux clics)
      const [fc] = await Promise.all([page.waitForEvent('filechooser'), a.cliquer(page.locator(`label:has([data-pvfile=${k}])`))]);
      a.n.clics += 2; await fc.setFiles('public/icon-512.png');
      const carte = page.locator(`[data-pvmap=${k}]`); await carte.waitFor();
      // la page se redessine une ou deux fois après la photo : on attend que la carte soit à l'écran et ne bouge plus
      let y = -1; await expect.poll(async () => { const v = await carte.evaluate((e) => { const q = e.getBoundingClientRect(); if (q.top < 60 || q.bottom > innerHeight) e.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior }); return e.getBoundingClientRect().top; }).catch(() => -1); const ok = v > 60 && v === y; y = v; return ok; }, { intervals: [400] }).toBe(true);
      const b = (await carte.boundingBox())!;
      a.n.defilements++; await a.glisser(b.x + b.width / 2, b.y + b.height * 0.85, b.x + b.width / 2, b.y + b.height * 0.6);
      await expect(page.locator(`.pvc:has([data-pvmap=${k}]) .dps`)).toHaveText('Prête');
    };
    /** Une étape à la fois : son titre, puis son outil. */
    const etape = async (k: string) => { await etapeDossier(page, k); a.n.clics += 2; };
    await a.debut(); a.decider(); await a.vers('dossier');
    if (!expert) { await a.cliquer('[data-dpo=why] summary'); await capture(page, 't6-arrivee'); }
    // terrain
    a.decider(); await etape('plan'); await a.cliquer('[data-gosite]'); await a.champ('#s-q', '12 rue des lilas exempleville'); await a.touche('Enter');
    a.decider(); await a.cliquer('[data-spick]'); await expect(page.locator('[data-sclear]')).toBeVisible();
    await capture(page, `t6-terrain-${expert ? 'habitue' : 'debutant'}`);
    await a.vers('dossier');
    // les deux photos demandées, puis le calage de la maquette
    await etape('photo'); await photo('dpc7'); await photo('dpc8');
    a.decider(); await a.cliquer('[data-insok]');
    await etape('plan'); let t0 = Date.now(); const [plans] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), a.cliquer('[data-dpdf]').then(() => { t0 = Date.now(); })]); a.pdf = Date.now() - t0;
    expect(plans.suggestedFilename()).toMatch(/\.pdf$/);
    a.fin({ tache: 6, nom: 'Dossier de mairie jusqu\'au PDF', appareil: 'ordinateur', variante: 'plans' });
    await capture(page, `t6-plans-${expert ? 'habitue' : 'debutant'}`);
    // le cerfa, avec l'identité et la situation du terrain
    await a.debut(); await etape('form');
    for (const [k, v] of [['nom', 'Exemple'], ['prenom', 'Camille']]) await a.champ(`[data-dpd=${k}]`, v);
    await a.date('[data-dpd=naiss]', '1985-04-12');
    for (const [k, v] of [['ncom', 'Rennes'], ['ndep', '35'], ['email', 'camille@exemple.fr']]) await a.champ(`[data-dpd=${k}]`, v);
    // les cinq questions sur le terrain : une seule réponse, à relire
    await a.cliquer('[data-cfnon]');
    for (const k of ['lot', 'cu', 'zac', 'afu', 'pup']) await expect(page.locator(`[data-dpd=${k}][value=non]`)).toBeChecked();
    const [cerfa] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), a.cliquer('[data-dpcerfa]').then(() => { t0 = Date.now(); })]); a.pdf = Date.now() - t0;
    expect(cerfa.suggestedFilename()).toContain('cerfa');
    a.fin({ tache: 6, nom: 'Dossier de mairie jusqu\'au PDF', appareil: 'ordinateur', variante: 'cerfa' });
    await capture(page, `t6-cerfa-${expert ? 'habitue' : 'debutant'}`);
    await ctx.close();
  });
}

test('partage avec un artisan : non mesuré, il faut un compte', async ({ browser }) => {
  // Sans compte, la fenêtre explique que le partage est réservé aux comptes : on vérifie seulement qu'elle s'ouvre.
  const { ctx, page } = await ouvrir(browser, ORDI);
  await page.goto('/'); await page.click('[data-begin]'); await page.locator('.how').waitFor(); await page.click('#hmenu');
  await capture(page, 't7-menu'); await page.locator('#hmpop button', { hasText: /^compte/i }).first().click();
  await expect(page.locator('body')).toContainText('sur invitation'); await capture(page, 't7-sans-compte');
  await ctx.close();
});
