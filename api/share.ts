// Fonction serveur (Vercel) : partager une maison avec une adresse e-mail.
// POST /api/share { house, email, role }
//  - la personne a déjà un compte : elle devient membre tout de suite (la maison apparaît dans « Mes maisons ») ;
//  - sinon (administrateurs seulement, accès anticipé) : elle reçoit l'e-mail d'invitation (choix du mot de passe),
//    et la maison est déjà dans son compte.
// Dans les deux cas, un e-mail « Rejoindre la maison » part depuis le Gmail de Ma Réno.
// Réservé aux propriétaires et co-propriétaires de la maison (un co-propriétaire ne peut pas nommer de co-propriétaire).
// Variables Vercel (secrètes, jamais dans le code) : SUPABASE_SERVICE_ROLE_KEY ; pour l'e-mail, SMTP_USER (adresse Gmail)
// et SMTP_PASS (mot de passe d'application Google) ; facultatives : SMTP_HOST (smtp.gmail.com), SMTP_PORT (587).
import { createClient } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';
// Adresse et clé PUBLIQUE de Supabase (déjà visibles dans le site ; jamais la clé secrète ici).
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://bkvveacjpioyghyvzjlq.supabase.co';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_-4EivxWzJ-WmulNX_8JbwA_KGaNNT8e';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const ROLES = ['coproprietaire', 'artisan', 'lecteur'];
const ROLE_TXT: Record<string, string> = {
  coproprietaire: 'co-propriétaire : vous pourrez tout modifier et inviter d\'autres personnes',
  artisan: 'artisan : vous verrez la maison et pourrez mettre à jour les tâches',
  lecteur: 'lecteur : vous pourrez tout consulter',
};
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** E-mail « Rejoindre la maison », aux couleurs des e-mails d'invitation (docs/emails). */
function joinMail(o: { site: string; house: string; name: string; from: string; role: string; isNew: boolean }) {
  const url = `${o.site}/?m=${encodeURIComponent(o.house)}`, F = 'font-family:Helvetica,Arial,sans-serif;';
  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#f4f3ef;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f3ef;"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
 <tr><td style="padding:0 4px 20px 4px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
  <td style="vertical-align:middle;"><img src="${o.site}/icon-192.png" width="36" height="36" alt="" style="display:block;border:0;border-radius:9px;"></td>
  <td style="vertical-align:middle;padding-left:10px;${F}font-size:19px;font-weight:800;color:#16171b;">Ma Réno</td></tr></table></td></tr>
 <tr><td style="background:#ffffff;border-radius:16px;overflow:hidden;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr><td style="height:6px;line-height:6px;font-size:0;background:#ff5b1f;">&nbsp;</td></tr>
  <tr><td style="padding:34px 36px 8px 36px;${F}">
   <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:#61646d;">Invitation</p>
   <h1 style="margin:0 0 10px 0;font-size:26px;line-height:1.2;font-weight:800;color:#16171b;">Rejoignez « ${esc(o.name)} »</h1>
   <p style="margin:0;font-size:16px;line-height:1.55;color:#3d4048;"><b style="color:#16171b;">${esc(o.from)}</b> partage sa maison avec vous sur Ma Réno, en tant que ${esc(ROLE_TXT[o.role] ?? o.role)}.</p>
  </td></tr>
  ${o.isNew ? `<tr><td style="padding:20px 36px 0 36px;${F}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#fff6d6;border-radius:10px;padding:14px 16px;font-size:14px;line-height:1.5;color:#3d4048;">
   <b style="color:#16171b;">Première fois sur Ma Réno ?</b> Vous recevez aussi l'e-mail « Votre accès à Ma Réno » : commencez par lui pour choisir votre mot de passe. La maison sera déjà dans votre compte.</td></tr></table></td></tr>` : ''}
  <tr><td style="padding:26px 36px 8px 36px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:10px;background:#ff5b1f;">
   <a href="${url}" style="display:inline-block;padding:14px 26px;${F}font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">Ouvrir la maison&nbsp;&nbsp;→</a></td></tr></table></td></tr>
  <tr><td style="padding:24px 36px 32px 36px;${F}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid #e7e5e0;padding-top:18px;font-size:13px;line-height:1.5;color:#61646d;">
   Le bouton ne marche pas ? Copiez ce lien dans votre navigateur :<br><a href="${url}" style="color:#ff5b1f;word-break:break-all;">${url}</a></td></tr></table></td></tr>
 </table></td></tr>
 <tr><td style="padding:20px 8px 0 8px;${F}font-size:12px;line-height:1.5;color:#8a8d95;text-align:center;">Ma Réno · le suivi des travaux de votre maison</td></tr>
</table></td></tr></table></body></html>`;
  const text = `${o.from} partage « ${o.name} » avec vous sur Ma Réno, en tant que ${ROLE_TXT[o.role] ?? o.role}.\n\n`
    + (o.isNew ? `Première fois sur Ma Réno ? Commencez par l'e-mail « Votre accès à Ma Réno » pour choisir votre mot de passe.\n\n` : '')
    + `Ouvrir la maison : ${url}\n`;
  return { subject: `${o.from} vous invite à rejoindre « ${o.name} » sur Ma Réno`, html, text };
}

/** E-mail « Votre accès à Ma Réno » (copie de docs/emails/invite.html), envoyé par le site pour partir AVANT « Rejoindre la maison ». */
function accessMail(o: { site: string; link: string; email: string }) {
  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>Votre accès à Ma Réno</title>
</head>
<body style="margin:0;padding:0;background:#f4f3ef;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f4f3ef;">Votre accès anticipé est prêt : choisissez votre mot de passe et commencez à suivre vos travaux.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f3ef;">
 <tr><td align="center" style="padding:32px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
   <!-- logo -->
   <tr><td style="padding:0 4px 20px 4px;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
     <td style="vertical-align:middle;"><img src="${o.site}/icon-192.png" width="36" height="36" alt="" style="display:block;border:0;border-radius:9px;"></td>
     <td style="vertical-align:middle;padding-left:10px;font-family:Helvetica,Arial,sans-serif;font-size:19px;font-weight:800;color:#16171b;letter-spacing:-.2px;">Ma Réno</td>
    </tr></table>
   </td></tr>
   <!-- carte -->
   <tr><td style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 0 rgba(0,0,0,.06);">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
     <tr><td style="height:6px;line-height:6px;font-size:0;background:#ff5b1f;">&nbsp;</td></tr>
     <tr><td style="padding:34px 36px 8px 36px;font-family:Helvetica,Arial,sans-serif;">
      <span style="display:inline-block;background:#ffd23f;color:#16171b;font-size:11px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;padding:5px 9px;border-radius:6px;">Accès anticipé</span>
      <h1 style="margin:18px 0 10px 0;font-size:26px;line-height:1.2;font-weight:800;color:#16171b;letter-spacing:-.4px;">Bienvenue sur Ma Réno</h1>
      <p style="margin:0;font-size:16px;line-height:1.55;color:#3d4048;">Votre accès est prêt pour <b style="color:#16171b;">${esc(o.email)}</b>. Il ne vous reste qu'à choisir votre mot de passe.</p>
     </td></tr>
     <!-- bouton -->
     <tr><td style="padding:26px 36px 8px 36px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
       <td style="border-radius:10px;background:#ff5b1f;">
        <a href="${o.link}" style="display:inline-block;padding:14px 26px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">Créer mon mot de passe&nbsp;&nbsp;→</a>
       </td>
      </tr></table>
     </td></tr>
     <!-- ce que l'on peut faire -->
     <tr><td style="padding:24px 36px 6px 36px;font-family:Helvetica,Arial,sans-serif;">
      <p style="margin:0 0 12px 0;font-size:13px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:#61646d;">Avec Ma Réno, vous pouvez</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
       <tr><td width="28" style="vertical-align:top;padding:2px 0 10px 0;"><span style="display:inline-block;width:20px;height:20px;line-height:20px;text-align:center;border-radius:50%;background:#16171b;color:#fff;font-size:11px;font-weight:700;">1</span></td>
           <td style="vertical-align:top;padding:1px 0 10px 0;font-size:15px;line-height:1.45;color:#3d4048;"><b style="color:#16171b;">Dessiner votre maison</b>, pièce par pièce, et la visiter en 3D.</td></tr>
       <tr><td width="28" style="vertical-align:top;padding:2px 0 10px 0;"><span style="display:inline-block;width:20px;height:20px;line-height:20px;text-align:center;border-radius:50%;background:#16171b;color:#fff;font-size:11px;font-weight:700;">2</span></td>
           <td style="vertical-align:top;padding:1px 0 10px 0;font-size:15px;line-height:1.45;color:#3d4048;"><b style="color:#16171b;">Planifier les travaux</b> et suivre le budget, chantier par chantier.</td></tr>
       <tr><td width="28" style="vertical-align:top;padding:2px 0 0 0;"><span style="display:inline-block;width:20px;height:20px;line-height:20px;text-align:center;border-radius:50%;background:#16171b;color:#fff;font-size:11px;font-weight:700;">3</span></td>
           <td style="vertical-align:top;padding:1px 0 0 0;font-size:15px;line-height:1.45;color:#3d4048;"><b style="color:#16171b;">Partager</b> votre maison avec vos proches et vos artisans.</td></tr>
      </table>
     </td></tr>
     <!-- lien de secours -->
     <tr><td style="padding:26px 36px 32px 36px;font-family:Helvetica,Arial,sans-serif;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid #e7e5e0;padding-top:18px;font-size:13px;line-height:1.5;color:#61646d;">
       Le bouton ne marche pas ? Copiez ce lien dans votre navigateur :<br>
       <a href="${o.link}" style="color:#ff5b1f;word-break:break-all;">${o.link.replace(/&/g, '&amp;')}</a><br><br>
       Ce lien ne sert qu'une fois et n'est valable que pour une durée limitée.
      </td></tr></table>
     </td></tr>
    </table>
   </td></tr>
   <!-- pied -->
   <tr><td style="padding:20px 8px 0 8px;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#8a8d95;text-align:center;">
    Vous recevez cet e-mail parce qu'un accès à Ma Réno a été ouvert pour vous.<br>Si vous ne vous y attendiez pas, ignorez-le simplement.
   </td></tr>
  </table>
 </td></tr>
</table>
</body>
</html>
`;
  return { subject: 'Votre accès à Ma Réno', html, text: `Votre accès à Ma Réno est prêt. Choisissez votre mot de passe : ${o.link}\n` };
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Envoi par le Gmail de Ma Réno ; 'off' si SMTP_USER / SMTP_PASS ne sont pas configurées. */
async function send(to: string, m: { subject: string; html: string; text: string }): Promise<'sent' | 'off' | string> {
  const user = process.env.SMTP_USER, pass = process.env.SMTP_PASS;
  if (!user || !pass) return 'off';
  const port = +(process.env.SMTP_PORT || 587);
  try {
    await nodemailer.createTransport({ host: process.env.SMTP_HOST || 'smtp.gmail.com', port, secure: port === 465, auth: { user, pass } })
      .sendMail({ from: { name: 'Ma Réno', address: user }, to, ...m });
    return 'sent';
  } catch (e: any) {
    return String(e?.message || e);
  }
}

export async function POST(req: Request) {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token || !process.env.SUPABASE_SERVICE_ROLE_KEY) return json({ code: 'forbidden' }, 403);
  const { data: who } = await createClient(SUPABASE_URL, SUPABASE_ANON_KEY, opts).auth.getUser(token);
  const me = who.user;
  if (!me) return json({ code: 'forbidden' }, 403);

  let body: any = {};
  try { body = await req.json(); } catch { /* corps invalide */ }
  const house = String(body?.house ?? ''), role = String(body?.role ?? ''), email = String(body?.email ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return json({ code: 'email' }, 400);
  if (!ROLES.includes(role)) return json({ code: 'role' }, 400);
  if (email === me.email?.toLowerCase()) return json({ code: 'self' }, 400);

  const sb = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, opts);
  // Rôle de la personne qui partage : lu avec ses propres droits (comme dans l'application).
  const asMe = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { ...opts, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: mine, error: rErr } = await asMe.from('members').select('role').eq('house_id', house).eq('user_id', me.id).maybeSingle();
  if (rErr) return json({ code: 'error', message: 'rôle : ' + rErr.message }, 500);
  if (!mine || !['proprietaire', 'coproprietaire'].includes(mine.role)) return json({ code: 'forbidden', message: mine ? mine.role : 'pas membre' }, 403);
  if (role === 'coproprietaire' && mine.role !== 'proprietaire') return json({ code: 'role' }, 403);
  const { data: h } = await asMe.from('houses').select('name').eq('id', house).single();

  // Compte existant ?
  let user: any = null;
  for (let page = 1; page <= 50 && !user; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
    if (error) return json({ code: 'error', message: error.message }, 500);
    user = data.users.find((u) => u.email?.toLowerCase() === email) ?? null;
    if (data.users.length < 200) break;
  }
  // Accès anticipé : seuls les administrateurs (ADMIN_EMAILS) peuvent faire entrer une personne sans compte.
  const admins = (process.env.ADMIN_EMAILS ?? '').split(/[,;\s]+/).map((x) => x.trim().replace(/^["']|["']$/g, '').toLowerCase()).filter(Boolean);
  if (!user && !admins.includes((me.email ?? '').toLowerCase())) {
    // Demande de compte transmise aux administrateurs (audit passe 3, P8) : ils ouvrent le compte depuis l'administration.
    if (body?.ask !== true) return json({ code: 'noaccount' }, 403);
    if (!admins.length) return json({ code: 'asked', mail: 'off' });
    const site = req.headers.get('origin') || new URL(req.url).origin, hn = h?.name ?? 'sa maison';
    const mail = await send(admins.join(','), {
      subject: 'Ma Réno · demande de compte',
      text: `${me.email} souhaite partager « ${hn} » avec ${email} (rôle : ${role}), qui n'a pas encore de compte.\nCréez le compte depuis l'administration : ${site}/?admin=1\nLa personne qui partage devra ensuite partager à nouveau.`,
      html: `<p><b>${esc(me.email ?? '')}</b> souhaite partager « ${esc(hn)} » avec <b>${esc(email)}</b> (rôle : ${esc(role)}), qui n'a pas encore de compte.</p><p>Créez le compte depuis <a href="${esc(site)}/?admin=1">l'administration</a>. La personne qui partage devra ensuite partager à nouveau.</p>`,
    });
    return json({ code: 'asked', mail });
  }
  let invited = false, access: string | null = null; // lien de création du mot de passe, envoyé par le site
  const site = req.headers.get('origin') || new URL(req.url).origin;
  const smtp = !!(process.env.SMTP_USER && process.env.SMTP_PASS);
  // Pas de compte, ou une invitation jamais utilisée : e-mail pour choisir son mot de passe.
  if (!user || (!user.last_sign_in_at && !user.email_confirmed_at)) {
    // Avec Gmail configuré, le site envoie lui-même les deux e-mails, dans l'ordre (Supabase enverrait le sien en décalé).
    if (smtp) {
      const { data, error } = await sb.auth.admin.generateLink({
        type: 'invite', email, options: { redirectTo: `${site}/?welcome=1`, data: { invited_by: me.email, house_name: h?.name ?? '' } },
      });
      if (!error && data.user && data.properties?.hashed_token) {
        user = data.user;
        access = `${site}/?token_hash=${data.properties.hashed_token}&type=invite`;
        invited = true;
      }
    }
  }
  if (!invited && (!user || (!user.last_sign_in_at && !user.email_confirmed_at))) {
    const { data, error } = await sb.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${site}/?welcome=1`,
      data: { invited_by: me.email, house_name: h?.name ?? '' },
    });
    if (error) {
      if (error.status === 429 || /rate limit/i.test(error.message)) return json({ code: 'rate' }, 429);
      return json({ code: 'error', message: error.message }, 500);
    }
    user = data.user;
    invited = true;
  }

  const { data: already, error: aErr } = await sb.from('members').select('role').eq('house_id', house).eq('user_id', user!.id).maybeSingle();
  if (aErr) return json({ code: 'error', message: 'membres : ' + aErr.message }, 500);
  if (already) return json({ code: 'member', role: already.role }, 409);
  const { error } = await sb.from('members').insert({ house_id: house, user_id: user!.id, role, email });
  if (error) return json({ code: 'error', message: error.message }, 500);
  const from = (me.user_metadata?.name as string) || me.email || "Quelqu'un";
  if (access) {
    const a = await send(email, accessMail({ site, link: access, email }));
    if (a !== 'sent') return json({ code: 'error', message: "e-mail d'accès : " + a }, 500);
    await wait(2500); // que « Rejoindre la maison » arrive bien après
  }
  const mail = await send(email, joinMail({ site, house, name: h?.name ?? 'Ma maison', from, role, isNew: invited }));
  return json({ ok: true, invited, mail: mail === 'sent' || mail === 'off' ? mail : 'error', mail_error: mail === 'sent' || mail === 'off' ? undefined : mail });
}
