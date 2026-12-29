// @ts-nocheck
/* Les artisans, leurs devis et ce qu'on leur doit : tout se lit dans les tâches, rien n'est noté deux fois.
   Calcul et écriture seulement, sans dessin : l'ordinateur (artisans-vue.ts) et le téléphone s'en servent.
   Un devis compte chez l'artisan qui l'a fait (dv.a), pas chez celui à qui la tâche est confiée (t.a) : un artisan qui n'a
   remis qu'un devis est donc dans la liste. meta.arts : artisans notés à la main [{ id, n, lot, tel }]. */
import { C, S, eur, meta, pd, tasks, uid, ymd } from './state';
import { LOTS } from './ref';
import { lateDays } from './etat';
import { commit, put } from './save';
import { voit } from './droits';
import { paidSum, restDue, retained, schedule, sync, withPast } from './pay';

const cle = (n) => String(n || '').trim().replace(/\s+/g, ' ').toLowerCase();
/** Travail fait soi-même. */
export const nous = (n) => /^nous[- ]m[eê]mes?\b/.test(cle(n)) || /^moi[- ]m[eê]me/.test(cle(n));
/** Personne n'est encore choisi. */
export const aChoisir = (n) => /^(|[àa] (choisir|confier|d[ée]finir)|\?+)$/.test(cle(n));
/** Identifiant d'un artisan dans l'adresse : jamais son nom. */
export function idArtisan(n) { let h = 5381; for (const c of cle(n)) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return 'a' + h.toString(36); }
const lotDe = (t) => (LOTS[t.lot] ? t.lot : 'autre');

/** Devis que l'on peut encore accepter sur cette tâche. */
export const aAccepter = (t) => (t.st === 'done' || retained(t) ? [] : t.dv || []);
/** Où en est le devis d'une tâche. e : 'ok' accepté, 'recu' à accepter ou à comparer, 'rien' à recevoir. */
export function devisDe(t) {
  const ok = retained(t), L = aAccepter(t);
  if (ok) return { e: 'ok', m: +ok.m || 0, n: `Devis accepté : ${eur(ok.m)}` };
  if (L.length) return { e: 'recu', m: +L[0].m || 0, n: L.length > 1 ? `${L.length} devis à comparer` : `Devis à accepter : ${eur(L[0].m)}` };
  return { e: 'rien', m: 0, n: 'Devis à recevoir' };
}
/** Le devis d'une tâche, vu par un artisan : le sien d'abord. */
export function devisPour(t, n) {
  const k = cle(n), L = (t.dv || []).filter((v) => cle(v.a) === k), ok = L.find((v) => v.ok), pris = retained(t);
  if (ok) return { e: 'ok', m: +ok.m || 0, n: `Devis accepté : ${eur(ok.m)}` };
  if (pris && L.length) return { e: 'ecarte', m: +L[0].m || 0, n: `Devis écarté : ${eur(L[0].m)}` };
  if (L.length && t.st !== 'done') return { e: 'recu', m: +L[0].m || 0, n: L.length > 1 ? `${L.length} devis à comparer` : `Devis à accepter : ${eur(L[0].m)}` };
  if (L.length || pris || t.st === 'done') return { e: 'sans', m: 0, n: '' };
  return { e: 'rien', m: 0, n: 'Devis à recevoir' };
}

/** Tâches ouvertes que personne ne fait encore. */
export const aConfier = (T = tasks()) => T.filter((t) => t.st !== 'done' && aChoisir(t.a)).sort(parDate);
/** Tâches pour lesquelles on peut noter un devis. */
export const sansDevis = (T = tasks()) => T.filter((t) => t.st !== 'done' && !retained(t)).sort(parDate);
const parDate = (a, b) => pd(a.d) - pd(b.d);

/** Un artisan par nom, casse et espaces à part :
    { id, n, tel, lots, T (ses tâches), V (tâches où il n'a qu'un devis), P (ses paiements { t, x, tard }), cours, venir, finies,
      retards, accepter, attendre, acceptes, ecartes, paye, reste, du (à payer maintenant), fini } */
export function artisansDe(T = tasks(), arts = meta().arts || []) {
  const by = new Map(), td = ymd(Date.now());
  const de = (n) => { const k = cle(n); if (!by.has(k)) by.set(k, { id: idArtisan(n), n: String(n).trim(), tel: '', lots: new Set(), T: [], V: [], fiche: null }); return by.get(k); };
  for (const q of arts) if (cle(q.n)) { const a = de(q.n); a.fiche = q; a.tel = q.tel || ''; if (LOTS[q.lot] && q.lot !== 'autre') a.lots.add(q.lot); }
  for (const t of T) {
    const lui = aChoisir(t.a) || nous(t.a) ? '' : cle(t.a);
    if (lui) { const a = de(t.a); a.T.push(t); a.lots.add(lotDe(t)); }
    for (const v of t.dv || []) if (cle(v.a) && cle(v.a) !== lui) { const a = de(v.a); if (!a.V.includes(t)) a.V.push(t); a.lots.add(lotDe(t)); }
  }
  return [...by.values()].map((a) => {
    const ouvert = (t) => t.st === 'done', D = [...a.T, ...a.V].map((t) => devisPour(t, a.n).e), nb = (e) => D.filter((x) => x === e).length;
    a.T.sort((x, y) => ouvert(x) - ouvert(y) || parDate(x, y)); a.V.sort(parDate);
    const L = a.T.filter(voit), P = L.flatMap((t) => (t.pay || []).map((x) => ({ t, x, tard: !x.p && !!x.d && x.d < td }))).sort((p, q) => !!p.x.p - !!q.x.p || (p.x.d || '9').localeCompare(q.x.d || '9'));
    const som = (Q) => Math.round(Q.reduce((s, { x }) => s + (+x.m || 0), 0) * 100) / 100, n = (st) => a.T.filter((t) => (t.st || 'todo') === st).length;
    const paye = L.reduce((s, t) => s + ((t.pay || []).length ? paidSum(t) : +t.s || 0), 0);
    // devis accepté sans échéancier : ce qui reste se lit dans le devis
    const reste = som(P.filter((p) => !p.x.p)) + L.filter((t) => !(t.pay || []).length && retained(t)).reduce((s, t) => s + restDue(t), 0);
    const cours = n('doing'), venir = n('todo'), finies = n('done');
    return { ...a, lots: [...a.lots], P, cours, venir, finies, retards: a.T.filter((t) => lateDays(t) > 0).length, accepter: nb('recu'), attendre: nb('rien'), acceptes: nb('ok'), ecartes: nb('ecarte'), paye, reste, du: som(P.filter((p) => p.tard)), fini: !cours && !venir && !reste && !nb('recu') && D.length > 0 };
  }).sort((a, b) => a.fini - b.fini || debut(a) - debut(b) || a.n.localeCompare(b.n, 'fr'));
}
const debut = (a) => { const t = a.T.find((x) => x.st !== 'done') || a.V[0] || a.T[0]; return t ? pd(t.d) : Infinity; };
export const artisan = (id) => artisansDe().find((a) => a.id === id) || null;

// ------------------------------------------------------------------ écrire (propriétaires : S.ro est faux)
/** Montant écrit à la main, ou NaN. */
export const montant = (v) => { const x = parseFloat(String(v ?? '').replace(/[\s€]/g, '').replace(',', '.')); return isFinite(x) ? Math.round(x * 100) / 100 : NaN; };
/** Tâche avec un devis de plus, à accepter. */
export const avecDevis = (t, v) => ({ ...t, ...(nous(t.a) ? { a: '' } : {}), dv: [...(t.dv || []), { id: uid('d'), d: ymd(Date.now()), v: '', ok: 0, ...v, a: v.a.trim() }] });
/** Tâche dont ce devis est accepté : il fixe l'artisan et le budget, et donne ses paiements s'il n'y en a pas. */
export function devisAccepte(t, id) {
  const n = sync({ ...t, dv: (t.dv || []).map((v) => ({ ...v, ok: v.id === id ? 1 : 0 })) });
  if ((n.pay || []).length) return n;
  const deja = withPast(n), p = schedule(n, paidSum({ pay: deja }));
  return p ? sync({ ...n, pay: [...deja, ...p] }) : n;
}
/** Ajoute un devis à une tâche. Rend son identifiant, ou null. */
export function ajouterDevis(tid, v) {
  const t = C.tasks[tid]; if (!t || S.ro || !cle(v.a) || !(+v.m > 0)) return null;
  const n = avecDevis(t, v); commit('Devis ajouté', () => put('tasks', n)); return n.dv.at(-1).id;
}
export function accepterDevis(tid, id) {
  const t = C.tasks[tid], v = (t?.dv || []).find((x) => x.id === id); if (!v || v.ok || S.ro) return false;
  commit(`Devis accepté : ${v.a}`, () => put('tasks', devisAccepte(t, id))); return true;
}
/** Note un artisan, ou complète celui du même nom. Rend son identifiant, ou null. */
export function ajouterArtisan({ n, lot = 'autre', tel = '' }) {
  if (S.ro || !cle(n)) return null;
  const M = meta(), L = M.arts || [], deja = L.find((q) => cle(q.n) === cle(n)), q = { id: deja?.id || uid('ar'), n: n.trim(), lot, tel: tel.trim() };
  commit(deja ? 'Artisan mis à jour' : 'Artisan ajouté', () => put('meta', { ...M, id: 'house', arts: deja ? L.map((x) => (x === deja ? q : x)) : [...L, q] }));
  return idArtisan(n);
}
