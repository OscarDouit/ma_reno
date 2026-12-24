// @ts-nocheck
/* « Confiée à » : relie une tâche à un membre artisan (audit passe 4, Q42). C'est ce lien (t.mb = identifiant du membre)
   qui lui ouvre les montants de la tâche : prévu, paiements, devis retenu, factures. Réservé aux propriétaires. */
import { C, S, esc, tasks } from './state';
import { mode } from '../account/session';
import { sb } from '../platform/supabase';
import { commit, put } from './save';

let L = null, lu = 0; // membres artisans de la maison
const peut = () => mode?.kind === 'house' && ['proprietaire', 'coproprietaire'].includes(mode.role);
function lire() {
  if (Date.now() - lu < 60000) return; lu = Date.now(); // un artisan peut accepter l'invitation entre deux fiches
  sb.from('members').select('user_id,email,role').eq('house_id', mode.house).order('joined_at').then(({ data }) => {
    if (!data) { lu = 0; return; }
    const N = data.filter((m) => m.role === 'artisan'); if (JSON.stringify(N) === JSON.stringify(L)) return;
    L = N; import('./panels').then((p) => p.safeSheet());
  }, () => { lu = 0; });
}
const nom = (id) => L?.find((m) => m.user_id === id)?.email || 'un ancien membre';
/** Autres tâches du même artisan (champ « Artisan ») qui ne sont confiées à personne. */
const memes = (t) => { const a = (t.a || '').trim().toLowerCase(); return a && t.mb ? tasks().filter((x) => x.id !== t.id && !x.mb && (x.a || '').trim().toLowerCase() === a) : []; };

export function blocConfier(t) {
  if (!peut()) return ''; lire();
  if (!L || !L.length && !t.mb) return '';
  const M = memes(t), parti = t.mb && !L.some((m) => m.user_id === t.mb);
  return `<div class="mbb"><label for="e-mb">Confiée à</label><select class="f" id="e-mb" data-mb="${esc(t.id)}" aria-describedby="e-mbn"><option value="">Personne</option>${parti ? `<option value="${esc(t.mb)}" selected>Un ancien membre</option>` : ''}${L.map((m) => `<option value="${esc(m.user_id)}"${m.user_id === t.mb ? ' selected' : ''}>${esc(m.email)}</option>`).join('')}</select>
  <p class="note" id="e-mbn">${t.mb ? 'Cette personne voit les montants de cette tâche (prévu, paiements, devis retenu, factures) et peut y noter un paiement.' : 'Aucun artisan ne voit les montants de cette tâche. Confiez-la à un membre pour lui montrer les siens.'}</p>
  ${M.length ? `<button class="b s" data-mball="${esc(t.id)}">Lui confier aussi ${M.length > 1 ? `les ${M.length} autres tâches` : 'l\'autre tâche'} de ${esc(t.a.trim())}</button>` : ''}</div>`;
}
const confier = (t, mb) => { const n = { ...t }; if (mb) n.mb = mb; else delete n.mb; put('tasks', n); };

document.addEventListener('change', (e) => {
  const id = e.target.dataset?.mb, t = id && C.tasks[id]; if (!t || !peut() || S.ro) return;
  const v = e.target.value; if (v === (t.mb || '')) return;
  commit(v ? `Tâche confiée à ${nom(v)}` : 'Tâche confiée à personne', () => confier(t, v));
});
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-mball]'), t = b && C.tasks[b.dataset.mball]; if (!t || !peut() || S.ro) return;
  const M = memes(t); if (M.length) commit(`${M.length > 1 ? M.length + ' tâches confiées' : 'Tâche confiée'} à ${nom(t.mb)}`, () => M.forEach((x) => confier(x, t.mb)));
});
