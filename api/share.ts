// Fonction serveur (Vercel) : partager une maison avec une adresse e-mail.
// POST /api/share { house, email, role }
//  - la personne a déjà un compte : elle devient membre tout de suite (la maison apparaît dans « Mes maisons ») ;
//  - sinon (administrateurs seulement, accès anticipé) : elle reçoit l'e-mail d'invitation (choix du mot de passe),
//    et la maison est déjà dans son compte.
// Dans les deux cas, un e-mail « Rejoindre la maison » part depuis le Gmail de Ma Réno.
//  - pas de compte et { ask: true } : l'invitation est gardée (table pending_members, migration 0009), le compte est
//    demandé aux administrateurs, et la maison s'ajoute au compte dès qu'il est ouvert.
// POST /api/share { invite, email } : sans connexion, la personne qui a reçu un lien d'invitation demande son compte.
// Réservé aux propriétaires et co-propriétaires de la maison (un co-propriétaire ne peut pas nommer de co-propriétaire).
// Variables Vercel (secrètes, jamais dans le code) : SUPABASE_SERVICE_ROLE_KEY ; pour l'e-mail, SMTP_USER (adresse Gmail)
// et SMTP_PASS (mot de passe d'application Google) ; facultatives : SMTP_HOST (smtp.gmail.com), SMTP_PORT (587).
import { createClient } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';
import { askMail, esc, joinMail } from './_invitation.js';
import type { Role } from '../src/account/session.js'; // « .js » : exigé par Node une fois compilé
import { fr, frHtml } from '../src/app/typo.js';
// Adresse et clé PUBLIQUE de Supabase (déjà visibles dans le site ; jamais la clé secrète ici).
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://bkvveacjpioyghyvzjlq.supabase.co';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_-4EivxWzJ-WmulNX_8JbwA_KGaNNT8e';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const ROLES = ['coproprietaire', 'maitre_oeuvre', 'artisan', 'lecteur'];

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
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f4f3ef;">Votre compte Ma Réno est prêt : choisissez votre mot de passe et commencez à suivre vos travaux.</div>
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
      <p style="margin:0;font-size:16px;line-height:1.55;color:#3d4048;">Votre accès est prêt pour <b style="color:#16171b;">${esc(o.email)}</b>. Choisissez votre mot de passe pour commencer.</p>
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
           <td style="vertical-align:top;padding:1px 0 10px 0;font-size:15px;line-height:1.45;color:#3d4048;"><b style="color:#16171b;">Planifier les travaux</b> et suivre le budget, tâche par tâche.</td></tr>
       <tr><td width="28" style="vertical-align:top;padding:2px 0 0 0;"><span style="display:inline-block;width:20px;height:20px;line-height:20px;text-align:center;border-radius:50%;background:#16171b;color:#fff;font-size:11px;font-weight:700;">3</span></td>
           <td style="vertical-align:top;padding:1px 0 0 0;font-size:15px;line-height:1.45;color:#3d4048;"><b style="color:#16171b;">Partager</b> votre maison avec vos proches et vos artisans.</td></tr>
      </table>
     </td></tr>
     <!-- lien de secours -->
     <tr><td style="padding:26px 36px 32px 36px;font-family:Helvetica,Arial,sans-serif;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid #e7e5e0;padding-top:18px;font-size:13px;line-height:1.5;color:#61646d;">
       Le bouton ne marche pas ? Copiez ce lien dans votre navigateur :<br>
       <a href="${o.link}" style="color:#ff5b1f;word-break:break-all;">${o.link.replace(/&/g, '&amp;')}</a><br><br>
       Ce lien sert une seule fois, pendant une durée limitée.
      </td></tr></table>
     </td></tr>
    </table>
   </td></tr>
   <!-- pied -->
   <tr><td style="padding:20px 8px 0 8px;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#8a8d95;text-align:center;">
    Vous recevez cet e-mail parce qu'un compte Ma Réno a été créé pour vous.<br>Si vous ne vous y attendiez pas, ignorez-le simplement.
   </td></tr>
  </table>
 </td></tr>
</table>
</body>
</html>
`;
  return { subject: 'Votre accès à Ma Réno', html: frHtml(html), text: fr(`Votre accès à Ma Réno est prêt. Choisissez votre mot de passe : ${o.link}\n`) };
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

const ADMINS = () => (process.env.ADMIN_EMAILS ?? '').split(/[,;\s]+/).map((x) => x.trim().replace(/^["']|["']$/g, '').toLowerCase()).filter(Boolean);
const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 254;
const service = () => createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY!, opts);
type Service = ReturnType<typeof service>;

async function findUser(sb: Service, email: string) {
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const u = data.users.find((x) => x.email?.toLowerCase() === email);
    if (u || data.users.length < 200) return u ?? null;
  }
  return null;
}

/** Garde l'invitation jusqu'à l'ouverture du compte (audit passe 4, Q41) ; faux si la migration 0009 n'est pas exécutée. */
async function keep(sb: Service, p: { house: string; email: string; role: string; by: string }) {
  const { error } = await sb.from('pending_members').upsert(
    { house_id: p.house, email: p.email, role: p.role, invited_by: p.by, expires_at: new Date(Date.now() + 90 * 864e5).toISOString() },
    { onConflict: 'house_id,email' });
  if (error) console.warn('invitation en attente', error.message);
  return !error;
}

/** Demande de compte par la personne qui a reçu un lien d'invitation. Le lien suffit : il donne déjà ce rôle à qui l'ouvre. */
async function askByLink(req: Request, code: string, email: string) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return json({ code: 'forbidden' }, 403);
  if (!validEmail(email)) return json({ code: 'email' }, 400);
  const sb = service();
  const { data: inv, error } = await sb.from('invites').select('house_id,role,created_by').eq('code', code).gt('expires_at', new Date().toISOString()).maybeSingle();
  if (error) return json({ code: 'error' }, 500);
  if (!inv) return json({ code: 'expired' }, 404);
  // Déjà demandé : pas de nouvel e-mail aux administrateurs, et pas plus de 30 demandes par maison.
  const { data: waiting, error: wErr } = await sb.from('pending_members').select('email').eq('house_id', inv.house_id).gt('expires_at', new Date().toISOString()).limit(30);
  const admins = ADMINS(), ready = admins.length && process.env.SMTP_USER && process.env.SMTP_PASS ? 'sent' : 'off'; // ce que répond une demande déjà faite
  if (waiting?.some((w) => w.email === email)) return json({ code: 'asked', mail: ready, kept: true });
  if (waiting && waiting.length >= 30) return json({ code: 'rate' }, 429);
  let user;
  try { user = await findUser(sb, email); } catch { return json({ code: 'error' }, 500); }
  // Un compte existe déjà : même réponse, pour ne pas dire à un inconnu qui a un compte ; l'écran rappelle de se connecter.
  if (user?.email_confirmed_at || user?.last_sign_in_at) return json({ code: 'asked', mail: ready, kept: !wErr });
  const kept = await keep(sb, { house: inv.house_id, email, role: inv.role, by: inv.created_by });
  const { data: h } = await sb.from('houses').select('name').eq('id', inv.house_id).maybeSingle();
  const site = req.headers.get('origin') || new URL(req.url).origin;
  const mail = admins.length ? await send(admins.join(','), askMail({ site, house: h?.name ?? 'une maison', from: '', email, role: inv.role as Role, kept, byLink: true })) : 'off';
  if (mail === 'sent' || mail === 'off') return json({ code: 'asked', mail, kept });
  // L'e-mail n'est pas parti : rien n'est gardé, pour que la personne puisse redemander.
  if (kept) await sb.from('pending_members').delete().eq('house_id', inv.house_id).eq('email', email);
  return json({ code: 'error' }, 500);
}

export async function POST(req: Request) {
  let body: any = {};
  try { body = await req.json(); } catch { /* corps invalide */ }
  const email = String(body?.email ?? '').trim().toLowerCase();
  if (typeof body?.invite === 'string') return askByLink(req, body.invite, email);
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token || !process.env.SUPABASE_SERVICE_ROLE_KEY) return json({ code: 'forbidden' }, 403);
  const { data: who } = await createClient(SUPABASE_URL, SUPABASE_ANON_KEY, opts).auth.getUser(token);
  const me = who.user;
  if (!me) return json({ code: 'forbidden' }, 403);

  const house = String(body?.house ?? ''), role = String(body?.role ?? '');
  if (!validEmail(email)) return json({ code: 'email' }, 400);
  if (!ROLES.includes(role)) return json({ code: 'role' }, 400);
  if (email === me.email?.toLowerCase()) return json({ code: 'self' }, 400);

  const sb = service();
  // Rôle de la personne qui partage : lu avec ses propres droits (comme dans l'application).
  const asMe = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { ...opts, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: mine, error: rErr } = await asMe.from('members').select('role').eq('house_id', house).eq('user_id', me.id).maybeSingle();
  if (rErr) return json({ code: 'error', message: 'rôle : ' + rErr.message }, 500);
  if (!mine || !['proprietaire', 'coproprietaire'].includes(mine.role)) return json({ code: 'forbidden', message: mine ? mine.role : 'pas membre' }, 403);
  if (role === 'coproprietaire' && mine.role !== 'proprietaire') return json({ code: 'role' }, 403);
  // « Maître d'œuvre » existe depuis la migration 0011 : vérifié avant d'ouvrir un compte ou d'envoyer un e-mail.
  if (role === 'maitre_oeuvre' && (await sb.from('docs_artisan').select('id').limit(1)).error) return json({ code: 'migration' }, 409);
  const { data: h } = await asMe.from('houses').select('name').eq('id', house).single();

  // Compte existant ?
  let user: any;
  try { user = await findUser(sb, email); } catch (e: any) { return json({ code: 'error', message: e?.message }, 500); }
  // Accès anticipé : seuls les administrateurs (ADMIN_EMAILS) peuvent faire entrer une personne sans compte.
  const admins = ADMINS();
  if (!user && !admins.includes((me.email ?? '').toLowerCase())) {
    // Invitation gardée jusqu'à l'ouverture du compte (audit passe 4, Q41), et compte demandé aux administrateurs.
    if (body?.ask !== true) return json({ code: 'noaccount' }, 403);
    const kept = await keep(sb, { house, email, role, by: me.id });
    const site = req.headers.get('origin') || new URL(req.url).origin;
    const mail = admins.length ? await send(admins.join(','), askMail({ site, house: h?.name ?? 'sa maison', from: me.email ?? '', email, role: role as Role, kept, byLink: false })) : 'off';
    return json({ code: 'asked', mail: mail === 'sent' || mail === 'off' ? mail : 'error', kept });
  }
  let invited = false, access: string | null = null; // lien de création du mot de passe, envoyé par le site
  const site = req.headers.get('origin') || new URL(req.url).origin;
  const smtp = !!(process.env.SMTP_USER && process.env.SMTP_PASS);
  // Pas de compte, ou une invitation jamais utilisée : e-mail pour choisir son mot de passe.
  if (!user || (!user.last_sign_in_at && !user.email_confirmed_at)) {
    // Avec Gmail configuré, le site envoie lui-même les deux e-mails, dans l'ordre (Supabase enverrait le sien en décalé).
    if (smtp) {
      const { data, error } = await sb.auth.admin.generateLink({
        type: 'invite', email, options: { redirectTo: `${site}/?welcome=1&m=${encodeURIComponent(house)}`, data: { invited_by: me.email, house_name: h?.name ?? '' } },
      });
      if (!error && data.user && data.properties?.hashed_token) {
        user = data.user;
        access = `${site}/?token_hash=${data.properties.hashed_token}&type=invite&m=${encodeURIComponent(house)}`; // la maison s'ouvre après le mot de passe (audit passe 5, NT8)
        invited = true;
      }
    }
  }
  if (!invited && (!user || (!user.last_sign_in_at && !user.email_confirmed_at))) {
    const { data, error } = await sb.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${site}/?welcome=1&m=${encodeURIComponent(house)}`,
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
  await sb.from('pending_members').delete().eq('house_id', house).eq('email', email); // déjà membre : plus rien à attendre
  const from = (me.user_metadata?.name as string) || me.email || "Quelqu'un";
  if (access) {
    const a = await send(email, accessMail({ site, link: access, email }));
    if (a !== 'sent') return json({ code: 'error', message: "e-mail d'accès : " + a }, 500);
    await wait(2500); // que « Rejoindre la maison » arrive bien après
  }
  const mail = await send(email, joinMail({ site, house, name: h?.name ?? 'Ma maison', from, email: me.email ?? '', to: email, role: role as Role, isNew: invited }));
  return json({ ok: true, invited, mail: mail === 'sent' || mail === 'off' ? mail : 'error', mail_error: mail === 'sent' || mail === 'off' ? undefined : mail });
}
