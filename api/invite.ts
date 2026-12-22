// Fonction serveur (Vercel) : accès anticipé, les comptes sont créés sur invitation.
// GET  /api/invite             : { admin } — la personne connectée peut-elle inviter ?
// POST /api/invite { email }   : envoie l'e-mail d'invitation (lien pour choisir son mot de passe).
//
// Réservé aux adresses listées dans ADMIN_EMAILS. Variables Vercel :
//   ADMIN_EMAILS              adresses autorisées à inviter, séparées par des virgules
//   SUPABASE_SERVICE_ROLE_KEY clé secrète Supabase (à ne JAMAIS mettre dans le code ni dans une variable VITE_)
//   (adresse et clé publique Supabase : api/_public.ts)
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
  return json({ admin: !!(await admin(req)) });
}

export async function POST(req: Request) {
  if (!(await admin(req))) return json({ code: 'forbidden' }, 403);
  let email = '';
  try { email = String((await req.json())?.email ?? '').trim().toLowerCase(); } catch { /* corps invalide */ }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return json({ code: 'email' }, 400);
  // Le lien ramène sur le site, sur l'écran « Choisissez votre mot de passe ».
  const site = req.headers.get('origin') || new URL(req.url).origin;
  const sb = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY!, opts);
  const { error } = await sb.auth.admin.inviteUserByEmail(email, { redirectTo: `${site}/?welcome=1` });
  if (error) {
    const m = error.message || '';
    if (/already been registered|already registered|already exists/i.test(m)) return json({ code: 'exists' }, 409);
    if (error.status === 429 || /rate limit/i.test(m)) return json({ code: 'rate' }, 429);
    return json({ code: 'error', message: m }, 500);
  }
  return json({ ok: true });
}
