// E-mail d'invitation à une maison. Le « _ » du nom : Vercel n'en fait pas une adresse du site.
// À part de share.ts pour être testé sans envoyer d'e-mail (tests/invitation.test.ts).
import { ROLES, type Role } from '../src/account/session.js'; // « .js » : exigé par Node une fois compilé
import { fr, frHtml } from '../src/app/typo.js';

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** E-mail « Rejoindre la maison », aux couleurs des e-mails d'invitation (docs/emails). `email` : qui invite ; `to` : qui est invité. */
export function joinMail(o: { site: string; house: string; name: string; from: string; email: string; to: string; role: Role; isNew: boolean }) {
  const url = `${o.site}/?m=${encodeURIComponent(o.house)}`, F = 'font-family:Helvetica,Arial,sans-serif;';
  const role = ROLES[o.role], who = o.email && o.email !== o.from ? `${o.from} (${o.email})` : o.from;
  const why = `Vous recevez cet e-mail parce que ${who} a saisi votre adresse. Si vous ne connaissez pas cette personne, ignorez ce message.`;
  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#f4f3ef;"><div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f4f3ef;">Suivez les travaux, les tâches et le plan sur Ma Réno.</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f3ef;"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
 <tr><td style="padding:0 4px 20px 4px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
  <td style="vertical-align:middle;"><img src="${o.site}/icon-192.png" width="36" height="36" alt="" style="display:block;border:0;border-radius:9px;"></td>
  <td style="vertical-align:middle;padding-left:10px;${F}font-size:19px;font-weight:800;color:#16171b;">Ma Réno</td></tr></table></td></tr>
 <tr><td style="background:#ffffff;border-radius:16px;overflow:hidden;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr><td style="height:6px;line-height:6px;font-size:0;background:#ff5b1f;">&nbsp;</td></tr>
  <tr><td style="padding:34px 36px 8px 36px;${F}">
   <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:#61646d;">Invitation</p>
   <h1 style="margin:0 0 10px 0;font-size:26px;line-height:1.2;font-weight:800;color:#16171b;">${esc(o.from)} vous invite sur «&nbsp;${esc(o.name)}&nbsp;»</h1>
   <p style="margin:0;font-size:16px;line-height:1.55;color:#3d4048;">Ma Réno sert à suivre les travaux d'une maison. Votre rôle : <b style="color:#16171b;">${esc(role.n)}</b>. ${esc(role.vous)}</p>
   <p style="margin:12px 0 0 0;font-size:16px;line-height:1.55;color:#3d4048;">Cette invitation est pour le compte <b style="color:#16171b;">${esc(o.to)}</b> : connectez-vous avec cette adresse.</p>
  </td></tr>
  ${o.isNew ? `<tr><td style="padding:20px 36px 0 36px;${F}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#fff6d6;border-radius:10px;padding:14px 16px;font-size:14px;line-height:1.5;color:#3d4048;">
   <b style="color:#16171b;">Première fois sur Ma Réno ?</b> Vous recevez aussi l'e-mail « Votre accès à Ma Réno » : commencez par lui pour choisir votre mot de passe. La maison sera déjà dans votre compte.</td></tr></table></td></tr>` : ''}
  <tr><td style="padding:26px 36px 8px 36px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:10px;background:#ff5b1f;">
   <a href="${url}" style="display:inline-block;padding:14px 26px;${F}font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">Ouvrir la maison&nbsp;&nbsp;→</a></td></tr></table></td></tr>
  <tr><td style="padding:24px 36px 32px 36px;${F}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid #e7e5e0;padding-top:18px;font-size:13px;line-height:1.5;color:#61646d;">
   Le bouton ne marche pas ? Copiez ce lien dans votre navigateur :<br><a href="${url}" style="color:#ff5b1f;word-break:break-all;">${url}</a></td></tr></table></td></tr>
 </table></td></tr>
 <tr><td style="padding:20px 8px 0 8px;${F}font-size:12px;line-height:1.5;color:#8a8d95;text-align:center;">${esc(why)}<br>Ma Réno · le suivi des travaux de votre maison</td></tr>
</table></td></tr></table></body></html>`;
  const text = `${o.from} vous invite sur « ${o.name} ».\n\nMa Réno sert à suivre les travaux d'une maison. Votre rôle : ${role.n}. ${role.vous}\n\nCette invitation est pour le compte ${o.to} : connectez-vous avec cette adresse.\n\n`
    + (o.isNew ? `Première fois sur Ma Réno ? Commencez par l'e-mail « Votre accès à Ma Réno » pour choisir votre mot de passe.\n\n` : '')
    + `Ouvrir la maison : ${url}\n\n${why}\n`;
  return { subject: fr(`${o.from} vous invite sur la maison « ${o.name} »`), html: frHtml(html), text: fr(text) };
}

/** Demande de compte envoyée aux administrateurs. `kept` : l'invitation est gardée, la maison s'ajoutera toute seule au compte (audit passe 4, Q41). */
export function askMail(o: { site: string; house: string; from: string; email: string; role: Role; kept: boolean; byLink: boolean }) {
  const next = o.kept ? "L'invitation est gardée : la maison s'ajoutera toute seule à ce compte."
    : o.byLink ? "La personne devra ensuite ouvrir à nouveau son lien d'invitation." : 'La personne qui partage devra ensuite partager à nouveau.';
  const admin = `${o.site}/?admin=1`, role = ROLES[o.role].n;
  const why = (b: (s: string) => string) => o.byLink
    ? `${b(o.email)} a ouvert un lien d'invitation pour « ${b(o.house)} » (rôle : ${role}) et n'a pas encore de compte.`
    : `${b(o.from)} souhaite partager « ${b(o.house)} » avec ${b(o.email)} (rôle : ${role}), qui n'a pas encore de compte.`;
  return {
    subject: 'Ma Réno · demande de compte',
    text: fr(`${why((s) => s)}\nCréez le compte depuis l'administration : ${admin}\n${next}\n`),
    html: frHtml(`<p>${why((s) => `<b>${esc(s)}</b>`)}</p><p>Créez le compte depuis <a href="${esc(admin)}">l'administration</a>. ${next}</p>`),
  };
}
