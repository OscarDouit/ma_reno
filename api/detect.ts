// Fonction serveur (Vercel) : lecture automatique d'un plan importé, par Claude.
// GET  /api/detect -> { enabled }         : la détection est-elle disponible ?
// POST /api/detect (prompt, image)        : renvoie { result } (objet JSON décrit par le prompt)
//
// Réservée aux comptes connectés (jeton Supabase), pour éviter les abus.
// Variables Vercel : ANTHROPIC_API_KEY (secrète), VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY.
import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';
// Adresse et clé PUBLIQUE de Supabase (déjà visibles dans le site ; jamais la clé secrète ici).
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://bkvveacjpioyghyvzjlq.supabase.co';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_-4EivxWzJ-WmulNX_8JbwA_KGaNNT8e';

const MAX_IMAGE = 4 * 1024 * 1024; // Vercel refuse les requêtes de plus de 4,5 Mo
const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const fail = (code: string, status: number) => json({ code }, status);

async function user(req: Request) {
  const url = SUPABASE_URL, key = SUPABASE_ANON_KEY;
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!url || !key || !token) return null;
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.auth.getUser(token);
  return error ? null : data.user;
}

export async function GET(req: Request) {
  return json({ enabled: !!process.env.ANTHROPIC_API_KEY && !!(await user(req)) });
}

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) return fail('not_granted', 503);
  if (!(await user(req))) return fail('session_expired', 401);

  let prompt: string, image: File;
  try {
    const form = await req.formData();
    prompt = String(form.get('prompt') ?? '');
    image = form.get('image') as File;
  } catch {
    return fail('bad_request', 400);
  }
  if (!prompt || prompt.length > 8000 || !image || typeof image === 'string') return fail('bad_request', 400);
  if (!TYPES.has(image.type) || image.size > MAX_IMAGE) return fail('image_rejected', 413);
  const data = Buffer.from(await image.arrayBuffer()).toString('base64');

  const client = new Anthropic();
  let msg: Anthropic.Beta.BetaMessage;
  try {
    msg = await client.beta.messages.create(
      {
        model: 'claude-opus-5-5',
        max_tokens: 16000,
        // Si le modèle décline, l'API relance la même demande sur un modèle de repli.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image', source: { type: 'base64', media_type: image.type as 'image/jpeg', data } },
              { type: 'text', text: prompt },
            ],
          },
        ],
      },
      { signal: req.signal, timeout: 110_000 },
    );
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return fail('rate_limited', 429);
    if (e instanceof Anthropic.BadRequestError && /image/i.test(e.message)) return fail('image_rejected', 400);
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return fail('not_granted', 503);
    if (e instanceof Anthropic.APIUserAbortError) return fail('cancelled', 499);
    console.error('detect', e);
    return fail('failed', 502);
  }

  if (msg.stop_reason === 'refusal') return fail('refused', 422);
  const text = msg.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
  const a = text.indexOf('{'), z = text.lastIndexOf('}');
  if (a < 0 || z <= a) return fail(text.trim() ? 'invalid_json' : 'empty_completion', 422);
  try {
    return json({ result: JSON.parse(text.slice(a, z + 1)) });
  } catch {
    return fail('invalid_json', 422);
  }
}
