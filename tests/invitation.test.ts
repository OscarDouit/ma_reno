// E-mail d'invitation à une maison (audit passe 4, Q30). Aucun envoi : seul le texte est fabriqué.
import { describe, expect, it } from 'vitest';
import { joinMail } from '../api/_invitation';
import { ROLES, type Role } from '../src/account/session';

const mail = (role: Role, more = {}) => joinMail({ site: 'https://exemple.fr', house: 'm-1', name: 'Maison des Lilas', from: 'Léa', email: 'lea@exemple.fr', role, isNew: false, ...more });
const PHRASES: Record<string, string> = {
  coproprietaire: "Votre rôle : Co-propriétaire. Vous pouvez tout modifier et inviter d'autres personnes.",
  artisan: "Votre rôle : Artisan. Vous voyez toute la maison, vous mettez à jour l'avancement des tâches et vous notez vos dépenses.",
  lecteur: 'Votre rôle : Lecteur. Vous voyez tout, sans rien modifier.',
};
/** Texte lu à l'écran : sans balises, entités décodées. */
const lu = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&nbsp;/g, ' ');

describe("e-mail d'invitation", () => {
  for (const [role, phrase] of Object.entries(PHRASES))
    it(`${role} : une phrase complète, la même dans les deux versions`, () => {
      const m = mail(role as Role);
      expect(m.text).toContain(phrase);
      expect(lu(m.html)).toContain(phrase);
      expect(phrase).toContain(ROLES[role as Role].vous); // écrite une seule fois, dans session.ts
      expect(m.text + lu(m.html)).not.toMatch(/en tant que|coproprietaire|undefined/);
    });
  it('dit qui invite, sur quelle maison, et mène à cette maison', () => {
    const m = mail('artisan');
    expect(m.subject).toBe('Léa vous invite sur la maison « Maison des Lilas »');
    expect(m.text).toContain('Ouvrir la maison : https://exemple.fr/?m=m-1');
    expect(m.html).toContain('href="https://exemple.fr/?m=m-1"');
    expect(m.text).toContain('parce que Léa (lea@exemple.fr) a saisi votre adresse');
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
