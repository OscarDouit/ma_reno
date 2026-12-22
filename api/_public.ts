// Adresse et clé PUBLIQUE de Supabase pour les fonctions serveur (les mêmes que .env.production, déjà publiques
// dans le site). Les variables Vercel du même nom, si elles existent, ont la priorité.
// Ne JAMAIS mettre ici la clé service_role / secret.
export const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://bkvveacjpioyghyvzjlq.supabase.co';
export const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_-4EivxWzJ-WmulNX_8JbwA_KGaNNT8e';
