/* Première ouverture d'une maison partagée : une seule phrase, qui dit ce qu'on y attend de vous (audit passe 5, NT8). */
import { C, S } from '../app/state';
import { toast } from '../app/save';
import { pl } from '../app/typo';
import { sb, storedId } from '../platform/supabase';

export async function accueillir(house: string, name: string): Promise<void> {
  const { data } = await sb!.rpc('house_summaries');
  const de = (data as { id: string; owner_email: string | null }[] | null)?.find((h) => h.id === house)?.owner_email;
  if (!de) return;
  while (!(S as any).ready) await new Promise((ok) => setTimeout(ok, 100));
  const moi = storedId(), n = (Object.values((C as any).tasks) as any[]).filter((t) => t.mb === moi && t.st !== 'done').length;
  toast(n ? `${de} vous a confié ${pl(n, 'tâche')}.` : `${de} partage « ${name} » avec vous.`, false);
}
