// E-mail d'invitation à une maison (audit passe 4, Q30). Aucun envoi : seul le texte est fabriqué.
import { describe, expect, it } from 'vitest';
import { askMail, joinMail } from '../api/_invitation';
import { fr } from '../src/app/typo';
import { ROLES, type Role } from '../src/account/session';

const mail = (role: Role, more = {}) => joinMail({ site: 'https://exemple.fr', house: 'm-1', name: 'Maison des Lilas', from: 'Léa', email: 'lea@exemple.fr', to: 'paul@exemple.fr', role, isNew: false, ...more });
const PHRASES: Record<string, string> = {
  coproprietaire: "Votre rôle : Co-propriétaire. Vous pouvez tout modifier et inviter d'autres personnes.",
  maitre_oeuvre: "Votre rôle : Maître d'œuvre. Vous voyez tout et vous modifiez tout le calendrier : tâches, dates et liens.",
  artisan: "Votre rôle : Artisan. Vous voyez le plan et le calendrier, vous mettez à jour l'avancement des tâches et vous notez vos dépenses. Vous ne voyez que les montants des tâches qui vous sont confiées.",
  lecteur: 'Votre rôle : Lecteur. Vous voyez tout, sans rien modifier.',
};
/** Texte lu à l'écran : sans balises, entités décodées. */
const lu = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&nbsp;/g, '\u00a0');

describe("e-mail d'invitation", () => {
  for (const [role, phrase] of Object.entries(PHRASES))
    it(`${role} : une phrase complète, la même dans les deux versions`, () => {
      const m = mail(role as Role);
      expect(m.text).toContain(fr(phrase));
      expect(lu(m.html)).toContain(fr(phrase));
      expect(phrase).toContain(ROLES[role as Role].vous); // écrite une seule fois, dans session.ts
      expect(m.text + lu(m.html)).not.toMatch(/en tant que|coproprietaire|undefined/);
    });
  it('dit qui invite, sur quelle maison, et mène à cette maison', () => {
    const m = mail('artisan');
    expect(m.subject).toBe(fr('Léa vous invite sur la maison « Maison des Lilas »'));
    expect(m.text).toContain(fr('Ouvrir la maison : https://exemple.fr/?m=m-1'));
    expect(m.html).toContain('href="https://exemple.fr/?m=m-1"');
    expect(m.text).toContain('parce que Léa (lea@exemple.fr) a saisi votre adresse');
  });
  it('dit avec quelle adresse se connecter', () => {
    const m = mail('lecteur'), phrase = fr('Cette invitation est pour le compte paul@exemple.fr : connectez-vous avec cette adresse.');
    expect(m.text).toContain(phrase);
    expect(lu(m.html)).toContain(phrase);
  });
  it("sans nom, l'adresse n'est pas répétée ; les noms saisis ne deviennent pas des balises", () => {
    expect(mail('lecteur', { from: 'lea@exemple.fr' }).text).toContain('parce que lea@exemple.fr a saisi');
    expect(mail('lecteur', { name: '<b>x</b>' }).html).not.toContain('<b>x</b>');
  });
  it('première fois : renvoie à l\'e-mail du mot de passe', () => {
    expect(mail('artisan', { isNew: true }).text).toContain('Votre accès à Ma Réno');
    expect(mail('artisan').text).not.toContain('Votre accès à Ma Réno');
  });
});

describe('demande de compte aux administrateurs (audit passe 4, Q41)', () => {
  const ask = (more = {}) => askMail({ site: 'https://exemple.fr', house: 'Maison des Lilas', from: 'lea@exemple.fr', email: 'paul@exemple.fr', role: 'artisan', kept: true, byLink: false, ...more });
  it('invitation gardée : plus rien à refaire ; sinon, partager à nouveau', () => {
    expect(ask().text).toContain(fr('lea@exemple.fr souhaite partager « Maison des Lilas » avec paul@exemple.fr (rôle : Artisan)'));
    expect(ask().text).toContain("la maison s'ajoutera toute seule");
    expect(ask().text).not.toContain('partager à nouveau');
    expect(ask({ kept: false }).text).toContain('devra ensuite partager à nouveau');
    expect(ask({ kept: false, byLink: true }).text).toContain("ouvrir à nouveau son lien d'invitation");
  });
  it('mène à l\'administration ; les noms saisis ne deviennent pas des balises', () => {
    expect(ask().html).toContain('href="https://exemple.fr/?admin=1"');
    expect(ask({ house: '<img src=x>', email: '<b>@exemple.fr', byLink: true }).html).not.toMatch(/<img|<b>@/);
  });
});
