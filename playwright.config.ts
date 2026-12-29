import { defineConfig, devices } from '@playwright/test';
import { ADRESSE_FICTIVE, CLE_FICTIVE } from './e2e/preparation';

// Parcours dans un vrai navigateur (audit UX, passe 2) : zéro erreur console, contraste, parcours débutant.
// Lancer : npm run e2e (construit l'application puis la sert sur le port 4173).
// Jamais la vraie base : l'application est construite avec une adresse fictive, que e2e/base-simulee.ts sert
// au besoin, et le navigateur de test ne peut joindre que localhost.
export default defineConfig({
  globalSetup: './e2e/preparation.ts',
  testDir: 'e2e',
  timeout: 90_000,
  // les machines de GitHub sont parfois deux à trois fois plus lentes : une page peut y mettre plus de 5 s à s'ouvrir
  expect: { timeout: process.env.CI ? 20_000 : 5_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    // page « Comment ça marche » déjà vue : seul refonte-entete.spec.ts la montre
    storageState: { cookies: [], origins: [{ origin: 'http://localhost:4173', localStorage: [{ name: 'mareno.bienvenue', value: '1' }] }] },
    trace: 'off',
    // WebGL logiciel : la 3D tourne aussi sans carte graphique (intégration continue)
    launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'] },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: 'npx vite build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    env: { VITE_SUPABASE_URL: ADRESSE_FICTIVE, VITE_SUPABASE_ANON_KEY: CLE_FICTIVE },
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
