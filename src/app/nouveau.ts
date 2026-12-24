/* « Depuis votre dernière visite » : en tête du Chantier, ce que les autres ont changé dans les tâches (audit passe 5, NT20).
   Chargé à part, juste après l'ouverture d'une maison en ligne. En la quittant, l'appareil retient l'état des tâches : des
   identifiants, des dates, des états, jamais un nom ni un montant. Au retour, on compare. La base dit quelles tâches quelqu'un
   d'autre a touchées : ce qu'on a fait soi-même sur un autre appareil n'est pas une nouveauté.
   L'artisan n'a que les nouvelles des tâches qui lui sont confiées. */
import { mode } from '../account/session';
import { sinceTxt } from '../account/nouveautes';
import { sb } from '../platform/supabase';
import { monId, voit } from './droits';
import { sheet } from './panels';
import { hist, redoSt } from './save';
import { C, S, esc, fd, pd, tasks } from './state';
import { pl } from './typo';
import { V } from './vars';

type Tache = { id: string; t?: string; d?: string; w?: number; st?: string; mb?: string; rep?: boolean; pics?: { id: string }[] };
/** Ce qu'on retient d'une tâche. */
export type Vu = { d: string; w: number; st: string; mb: string; pics: string[] };
type Etat = Record<string, Vu>;
/** `vu` : les tâches en quittant la maison, à l'heure `at`. `base` : celles de la visite d'avant, finie à l'heure `depuis`. */
export type Visite = { at: string; vu: Etat; depuis?: string; base?: Etat };

/** Une absence plus courte ne commence pas une nouvelle visite : répondre à un appel n'efface pas les nouvelles. */
const PAUSE = 30 * 60_000;
const LIGNES = 3;

export const retenir = (t: Tache): Vu => ({ d: t.d || '', w: +t.w! || 1, st: t.st || 'todo', mb: t.mb || '', pics: (t.pics || []).map((p) => p.id) });
/** La visite qui commence : à quoi comparer, et depuis quand. */
export function debut(v: Visite | null, maintenant = Date.now()): Pick<Visite, 'base' | 'depuis'> {
  if (!v) return {};
  return maintenant - Date.parse(v.at) < PAUSE ? { base: v.base, depuis: v.depuis } : { base: v.vu, depuis: v.at };
}
/** Ce qui a changé dans une tâche, en quelques mots ; vide si rien. `rang` : ce qui concerne le plus la personne d'abord. */
export function ecart(a: Vu | undefined, t: Tache, moi: string | null): { rang: number; txt: string } {
  const b = retenir(t), dits: string[] = [];
  let rang = 9;
  const dire = (r: number, x: string) => { dits.push(x); rang = Math.min(rang, r); };
  if (moi && b.mb === moi && a?.mb !== moi) dire(0, 'vous est confiée');
  if (!a) { if (!dits.length) dire(1, t.rep ? 'nouveau point à reprendre' : 'nouvelle tâche'); return { rang, txt: dits.join(' · ') }; }
  if (b.d !== a.d) dire(2, b.d ? `nouvelle date : ${fd(pd(b.d), { day: 'numeric', month: 'long' })}` : 'plus de date');
  if (b.w !== a.w) dire(2, `durée : ${pl(b.w, 'semaine')}`);
  if (b.st !== a.st) dire(3, b.st === 'done' ? 'terminée' : b.st === 'doing' ? (a.st === 'done' ? 'rouverte' : 'commencée') : 'de nouveau à faire');
  const n = b.pics.filter((x) => !a.pics.includes(x)).length;
  if (n) dire(4, `${pl(n, 'photo')} ajoutée${n > 1 ? 's' : ''}`);
  return { rang, txt: dits.join(' · ') };
}

let base: Etat | undefined, depuis: string | undefined;
let autres: Set<string> | null = null; // tâches touchées par quelqu'un d'autre ; null tant que la base n'a pas répondu
let demande = 0; // numéro de la dernière question posée à la base
let montrer = false; // la liste peut s'afficher sans faire bouger ce qu'on est en train de toucher
let touche = false; // la personne a déjà touché l'écran depuis le début de la visite
let tout = false; // liste dépliée

const cle = () => (mode?.kind === 'house' ? `mareno.visite.${mode.house}.${monId()}` : '');
function lue(): Visite | null { try { return JSON.parse(localStorage.getItem(cle()) || 'null'); } catch { return null; } }
/** Ce qu'on vient de faire ici est déjà connu : seuls les champs changés comptent, le reste peut venir d'un autre. Une tâche nouvelle qu'on modifie est lue. */
function absorber() {
  if (!base) return;
  for (const o of [...(hist as any[]), ...(redoSt as any[])]) for (const x of o) {
    if (x.col !== 'tasks' || !x.after) continue;
    const a = x.before && retenir(x.before), b = retenir(x.after), v = base[x.id];
    if (!a || !v) { base[x.id] = b; continue; }
    for (const k of ['d', 'w', 'st', 'mb'] as const) if (a[k] !== b[k]) (v as any)[k] = b[k];
    v.pics.push(...b.pics.filter((p) => !a.pics.includes(p) && !v.pics.includes(p)));
  }
}
/** En quittant l'écran. Une copie pas encore à jour ne dit rien de ce que la personne a vu. */
function quitter() {
  if (!S.ready || V.stale || !cle()) return;
  absorber();
  const v: Visite = { at: new Date().toISOString(), vu: Object.fromEntries((tasks() as Tache[]).map((t) => [t.id, retenir(t)])), depuis, base };
  try { localStorage.setItem(cle(), JSON.stringify(v)); } catch { /* stockage refusé ou plein : pas de nouvelles la prochaine fois */ }
}
/** Tâches touchées par quelqu'un d'autre depuis la dernière visite. */
async function demander() {
  if (!base || !depuis || mode?.kind !== 'house') return;
  const n = ++demande, artisan = !!S.art;
  // l'heure de l'appareil peut avancer un peu sur celle de la base
  const since = new Date(Date.parse(depuis) - 5 * 60_000).toISOString();
  const q = sb!.from(artisan ? 'docs_artisan' : 'docs').select(artisan ? 'id' : 'id,updated_by').eq('house_id', mode.house).eq('coll', 'tasks').gt('updated_at', since);
  const { data, error } = await q;
  if (n !== demande) return;
  if (error) { addEventListener('online', () => void demander(), { once: true }); return; }
  autres = new Set((data as unknown as { id: string; updated_by?: string }[]).filter((r) => artisan || r.updated_by !== monId()).map((r) => r.id));
  if (!touche) montrer = true;
  if (S.v.k === 'chantier' && montrer) sheet();
}
const lignes = () => (!base || !autres ? [] : (tasks() as Tache[]).filter((t) => autres!.has(t.id) && (!S.art || voit(t as any)))
  .map((t) => ({ t, ...ecart(base![t.id], t, monId()) })).filter((x) => x.txt).sort((a, b) => a.rang - b.rang || (a.t.d || '').localeCompare(b.t.d || '')));

/** Bloc en tête du Chantier, au téléphone et sur ordinateur ; vide s'il n'y a rien de neuf. */
export function bloc(): string {
  if (!montrer) return '';
  absorber();
  const L = lignes(); if (!L.length) return '';
  const vues = tout ? L : L.slice(0, LIGNES), r = L.length - vues.length;
  return `<section class="nouv" aria-label="Depuis votre dernière visite"><div class="nouvh"><h3>Depuis votre dernière visite<small>${sinceTxt(depuis!).replace(/^Depuis /, '')}</small></h3><button type="button" class="lnk" data-nvu>C'est vu</button></div>
  <div role="list">${vues.map(({ t, txt }) => `<div role="listitem"><button type="button" class="nouvl" ${(S as any).phone ? `data-pgo="ptask" data-id="${esc(t.id)}"` : `data-task="${esc(t.id)}"`} data-nid="${esc(t.id)}"><span><b>${esc(t.t || 'Tâche')}</b><small>${txt}</small></span><i aria-hidden="true">›</i></button></div>`).join('')}</div>
  ${r ? `<button type="button" class="lnk" data-ntout>Voir la suite (${r})</button>` : ''}</section>`;
}

/** À appeler une fois la maison choisie. */
export function suivre(): void {
  const commencer = () => { ({ base, depuis } = debut(lue())); autres = null; montrer = touche = tout = false; void demander(); };
  V.nouveau = bloc;
  commencer();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { quitter(); return; }
    const v = lue(); if (v && Date.now() - Date.parse(v.at) >= PAUSE) commencer();
  });
  addEventListener('pagehide', quitter);
  addEventListener('pointerdown', () => { touche = true; }, true);
  document.addEventListener('click', (e) => {
    const c = (e.target as Element).closest?.<HTMLElement>('[data-ptab],[data-go],[data-pgo],[data-task],[data-nvu],[data-ntout]');
    if (!c) return;
    const d = c.dataset;
    if (d.nvu !== undefined) { base = Object.fromEntries((tasks() as Tache[]).map((t) => [t.id, retenir(t)])); sheet(); return; }
    if (d.ntout !== undefined) { tout = true; sheet(); return; }
    // ouverte : cette nouvelle est lue
    if (d.nid && base && (C.tasks as any)[d.nid]) base[d.nid] = retenir((C.tasks as any)[d.nid]);
    if (autres) montrer = true; // on change d'écran : la liste peut prendre sa place au prochain dessin
  }, true);
}
