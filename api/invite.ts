// Fonction serveur (Vercel) : accès anticipé, les comptes sont créés sur invitation.
// GET  /api/invite             : { admin } — la personne connectée peut-elle inviter ?
// GET  /api/invite?users=1     : la liste des comptes (administrateurs seulement).
// POST /api/invite { email }   : envoie l'e-mail d'invitation (lien pour choisir son mot de passe).
// POST /api/invite { action, id, … } : resend (renvoyer l'invitation), update (e-mail, nom),
//                                      suspend / restore, delete.
//
// Réservé aux adresses listées dans ADMIN_EMAILS. Variables Vercel :
//   ADMIN_EMAILS              adresses autorisées à inviter, séparées par des virgules
//   SUPABASE_SERVICE_ROLE_KEY clé secrète Supabase (à ne JAMAIS mettre dans le code ni dans une variable VITE_)
import { createClient } from '@supabase/supabase-js';
// Adresse et clé PUBLIQUE de Supabase (déjà visibles dans le site ; jamais la clé secrète ici).
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://bkvveacjpioyghyvzjlq.supabase.co';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_-4EivxWzJ-WmulNX_8JbwA_KGaNNT8e';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const admins = () => (process.env.ADMIN_EMAILS ?? '').split(/[,;\s]+/).map((s) => s.trim().replace(/^["']|["']$/g, '').toLowerCase()).filter(Boolean);
const opts = { auth: { persistSession: false, autoRefreshToken: false } };

async function admin(req: Request) {
  const url = SUPABASE_URL, key = SUPABASE_ANON_KEY;
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!url || !key || !token || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const { data, error } = await createClient(url, key, opts).auth.getUser(token);
  const email = data.user?.email?.toLowerCase();
  return !error && email && admins().includes(email) ? data.user : null;
}

export async function GET(req: Request) {
  // Ouvert sans connexion (dans le navigateur) : dit seulement si la configuration est complète, sans aucune valeur.
  if (!req.headers.get('authorization')) {
    return json({
      admin: false,
      config: {
        ADMIN_EMAILS: admins().length,
        SUPABASE_SERVICE_ROLE_KEY: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
        supabase: !!SUPABASE_URL && !!SUPABASE_ANON_KEY,
      },
    });
  }
  const me = await admin(req);
  if (!new URL(req.url).searchParams.has('users')) return json({ admin: !!me });
  if (!me) return json({ code: 'forbidden' }, 403);
  const sb = service(), users: any[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
    if (error) return json({ code: 'error', message: error.message }, 500);
    users.push(...data.users);
    if (data.users.length < 200) break;
  }
  // maisons de chacun, comme dans « Mes maisons » : à soi (propriétaire) et partagées avec soi
  const houses: Record<string, number> = {}, shared: Record<string, number> = {};
  const { data: ms, error: mErr } = await sb.from('members').select('user_id, role');
  for (const m of ms ?? []) {
    const t = m.role === 'proprietaire' ? houses : shared;
    t[m.user_id] = (t[m.user_id] ?? 0) + 1;
  }
  const ad = admins();
  return json({
    me: me.id,
    houses_error: mErr?.message ?? null,
    users: users
      .map((u) => ({
        id: u.id,
        email: u.email ?? '',
        name: (u.user_metadata?.name as string) ?? '',
        admin: ad.includes((u.email ?? '').toLowerCase()),
        status: u.banned_until && new Date(u.banned_until) > new Date() ? 'suspended' : u.last_sign_in_at || u.email_confirmed_at ? 'active' : 'invited',
        invited_at: u.invited_at ?? u.created_at,
        last_sign_in_at: u.last_sign_in_at ?? null,
        houses: mErr ? null : houses[u.id] ?? 0,
        shared: mErr ? null : shared[u.id] ?? 0,
      }))
      .sort((a, b) => String(b.invited_at).localeCompare(String(a.invited_at))),
  });
}

const service = () => createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY!, opts);
const site = (req: Request) => req.headers.get('origin') || new URL(req.url).origin;
const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 254;
function fail(error: { message?: string; status?: number }) {
  const m = error.message || '';
  if (/already been registered|already registered|already exists|email_exists/i.test(m)) return json({ code: 'exists' }, 409);
  if (error.status === 429 || /rate limit/i.test(m)) return json({ code: 'rate' }, 429);
  return json({ code: 'error', message: m }, 500);
}

/** Gestion d'un compte : renvoyer l'invitation, modifier, suspendre, réactiver, supprimer. */
async function manage(me: { id: string }, body: any, req: Request) {
  const id = String(body?.id ?? ''), sb = service();
  const { data, error } = await sb.auth.admin.getUserById(id);
  if (error || !data.user) return json({ code: 'notfound' }, 404);
  const u = data.user, isAdmin = admins().includes((u.email ?? '').toLowerCase());
  switch (body.action) {
    case 'resend': {
      if (u.last_sign_in_at || u.email_confirmed_at) return json({ code: 'active' }, 409);
      const r = await sb.auth.admin.inviteUserByEmail(u.email!, { redirectTo: `${site(req)}/?welcome=1` });
      return r.error ? fail(r.error) : json({ ok: true });
    }
    case 'update': {
      const attrs: any = {};
      if (typeof body.name === 'string') attrs.user_metadata = { ...u.user_metadata, name: body.name.trim().slice(0, 80) };
      if (typeof body.email === 'string' && body.email.trim().toLowerCase() !== u.email) {
        const e = body.email.trim().toLowerCase();
        if (!validEmail(e)) return json({ code: 'email' }, 400);
        if (isAdmin) return json({ code: 'self' }, 400); // l'adresse d'un administrateur se change dans ADMIN_EMAILS
        Object.assign(attrs, { email: e, email_confirm: true });
      }
      const r = await sb.auth.admin.updateUserById(id, attrs);
      return r.error ? fail(r.error) : json({ ok: true });
    }
    case 'suspend':
    case 'restore': {
      if (id === me.id || isAdmin) return json({ code: 'self' }, 400);
      const r = await sb.auth.admin.updateUserById(id, { ban_duration: body.action === 'suspend' ? '876000h' : 'none' } as any);
      return r.error ? fail(r.error) : json({ ok: true });
    }
    case 'delete': {
      if (id === me.id || isAdmin) return json({ code: 'self' }, 400);
      const r = await sb.auth.admin.deleteUser(id);
      return r.error ? fail(r.error) : json({ ok: true });
    }
  }
  return json({ code: 'action' }, 400);
}

export async function POST(req: Request) {
  const me = await admin(req);
  if (!me) return json({ code: 'forbidden' }, 403);
  let body: any = {};
  try { body = await req.json(); } catch { /* corps invalide */ }
  if (body?.action) return manage(me, body, req);
  const email = String(body?.email ?? '').trim().toLowerCase();
  if (!validEmail(email)) return json({ code: 'email' }, 400);
  // Le lien ramène sur le site, sur l'écran « Choisissez votre mot de passe ».
  const { error } = await service().auth.admin.inviteUserByEmail(email, { redirectTo: `${site(req)}/?welcome=1` });
  return error ? fail(error) : json({ ok: true });
}
