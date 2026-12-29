// Relecture des textes (audit passe 4, lot 5B) : lit tous les textes écrits dans le code, sans ouvrir l'application.
// Une chaîne refusée : reprendre le mot du glossaire (docs/ux-audit/passe-4/redacteur.md), pas la règle.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseSync } from 'vite';
import { fr, frHtml, pl } from '../src/app/typo';

const SRC = ['src', 'api'].flatMap((d) => (fs.readdirSync(d, { recursive: true }) as string[]).map((f) => path.join(d, f)))
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'));

type Texte = { ou: string; t: string };
/** Chaînes et gabarits d'un module, sans les commentaires ni les imports. « ◇ » marque une valeur calculée. */
function chaines(f: string): Texte[] {
  const s = fs.readFileSync(f, 'utf8'), out: Texte[] = [];
  const { program, errors } = parseSync(f, s); expect(errors, f).toEqual([]);
  const ligne = (i: number) => s.slice(0, i).split('\n').length;
  const lire = (n: any): void => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach(lire); return; }
    if (n.type === 'ImportDeclaration') return;
    if (n.type === 'Literal' && typeof n.value === 'string') out.push({ ou: `${f}:${ligne(n.start)}`, t: n.value });
    if (n.type === 'TemplateLiteral') out.push({ ou: `${f}:${ligne(n.start)}`, t: n.quasis.map((q: any) => q.value.cooked).join('◇') });
    for (const k in n) if (k !== 'type') lire(n[k]);
  };
  lire(program); return out;
}
/** Ce qui se lit à l'écran dans une chaîne : le texte entre les balises, puis les infobulles et noms annoncés. */
function lus(t: string): string[] {
  const noms = [...t.matchAll(/(?:aria-label|title|placeholder|alt)="([^"]*)"/g)].map((m) => m[1]);
  return [...t.replace(/<style[\s\S]*?<\/style>/g, '').split(/<[^>]*>/).map((x) => x.replace(/^[^<]*="[^<]*>/, '').replace(/<[^>]*$/, '')), ...noms]
    .map((x) => x.replace(/&nbsp;/g, '\u00a0').trim()).filter((x) => /[a-zà-ÿ]{2}/i.test(x) && !/^[a-z_./-]+$/.test(x)); // un mot seul sans majuscule : un identifiant
}
const TOUT = [...SRC.flatMap(chaines), { ou: 'index.html', t: fs.readFileSync('index.html', 'utf8').replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, '') }].flatMap(({ ou, t }) => lus(t).map((x) => ({ ou, t: x })));

/** mot interdit → ce qu'il faut écrire ; sauf : textes où le mot est juste. */
const BANNIS: { re: RegExp; dire: string; sauf?: RegExp }[] = [
  { re: /\bmodes? (Projet|Existant)|Existant \/ Projet|état existant/i, dire: '« Avant travaux » ou « Après travaux »', sauf: /^état existant$/i /* mots attendus par la mairie sur les planches */ },
  { re: /workflow/i, dire: '« suivi des poses »' },
  { re: /\bmigration\b|ADMIN_EMAILS|\bbase de données\b/i, dire: 'ce que la personne perd et ce qu\'elle peut faire' },
  { re: /\bmétrés?\b/i, dire: '« quantités »' },
  { re: /\bmaquette\b|\bvue 3D\b/i, dire: '« Maison 3D »' },
  { re: /\b(re)?cliqu(ez|er)\b/i, dire: '« touchez »', sauf: /^Cliquez pour voir$/ /* texte validé par Oscar pour les deux images de la maison */ },
  { re: /\bpans? de toit\b/i, dire: '« toit » (un pan est un versant)' },
  { re: /\bappareils? (électriques?|sanitaires?)\b/i, dire: '« équipement »' },
  { re: /dossier d'(autorisation|urbanisme)/i, dire: '« dossier de mairie »' },
  { re: /\bcoproprietaire\b/, dire: '« co-propriétaire »' },
  { re: /\bdétecté\w* par (l')?(IA|Claude)|\bpar IA\b/i, dire: '« détection automatique »' },
  { re: /\w\(s\)|\(e\)|[a-zé]·(e|s)\b/, dire: 'le pluriel juste, avec pl()' },
  { re: /chantiers? en cours|quel chantier|ce chantier/i, dire: '« tâche »' },
  { re: /une erreur (est survenue|s'est produite)|^erreur\b/i, dire: 'ce qui s\'est passé, ce qui est sauf et quoi faire' },
];

describe('mots de l\'application', () => {
  for (const { re, dire, sauf } of BANNIS)
    it(`pas de ${re.source.slice(0, 46)} : écrire ${dire}`, () => {
      expect(TOUT.filter(({ t }) => re.test(t) && !sauf?.test(t)).map(({ ou, t }) => `${ou} · ${t.slice(0, 120)}`)).toEqual([]);
    });
});

describe('ponctuation', () => {
  it('jamais collée au mot : une espace avant « ; ? ! » et à l\'intérieur des guillemets', () => {
    const colle = /[a-zà-ÿ)][?!;](?=\s|$)|«\S|\S»/i;
    expect(TOUT.filter(({ t }) => colle.test(t.replace(/[\u00a0 ]/g, ' ').replace(/&\w+;/g, '')) && /[à-ÿ' ]/i.test(t) && !/[{}=]|https?:/.test(t)).map(({ ou, t }) => `${ou} · ${t.slice(0, 120)}`)).toEqual([]);
  });
  it('fr() rend insécables toutes les espaces devant « : ; ? ! » et dans les guillemets', () => {
    expect(fr('Que faire ? Touchez « Plan » : c\'est prêt !')).toBe('Que faire\u00a0? Touchez «\u00a0Plan\u00a0»\u00a0: c\'est prêt\u00a0!');
    expect(fr('à 12:30, https://exemple.fr/?m=1')).toBe('à 12:30, https://exemple.fr/?m=1');
    expect(fr(fr('Oui ?'))).toBe(fr('Oui ?'));
    expect(TOUT.filter(({ t }) => / [:;?!»]|« /.test(fr(t))).map(({ ou }) => ou)).toEqual([]);
  });
  it('frHtml() ne touche pas aux balises', () => {
    expect(frHtml('<a style="color : red" href="?a=1">Prêt ?</a>')).toBe('<a style="color : red" href="?a=1">Prêt\u00a0?</a>');
  });
  it('les modèles d\'e-mails de docs/emails sont déjà en espaces insécables', () => {
    for (const f of fs.readdirSync('docs/emails')) {
      const t = fs.readFileSync(`docs/emails/${f}`, 'utf8').replace(/<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, '|');
      expect(t.match(/.{0,20}\S [:;?!»]|« .{0,20}/g), f).toBeNull();
    }
  });
});

describe('pluriels', () => {
  it('0 et 1 au singulier, puis s, x ou la forme donnée', () => {
    expect([pl(0, 'pièce'), pl(1, 'pièce'), pl(3, 'pièce'), pl(2, 'niveau'), pl(2, 'mur porteur', 'murs porteurs')])
      .toEqual(['0 pièce', '1 pièce', '3 pièces', '2 niveaux', '2 murs porteurs']);
  });
});
