// @ts-nocheck
/* Aides en bas de la vue (plan, visite) : chaque texte reste affiché jusqu'à ce que la personne ait agi
   (première modification enregistrée pendant qu'il est visible), puis se range dans un petit bouton « i ».
   Une aide déjà suivie reste rangée aux visites suivantes. Un clic sur le « i » la rouvre ou la range. */
const OPEN_MS = Infinity, REOPEN_MS = 15000, AFTER_ACT_MS = 2500, KEY = 'mareno.hints';
const done = new Set<string>((() => { try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] } })());
const until = new Map<string, number>(), keys: string[] = [];
let timer = 0;
const kid = (t: string) => { let i = keys.indexOf(t); if (i < 0) { keys.push(t); i = keys.length - 1 } return i };
/** Referme à l'écran les aides dont le temps d'affichage est passé, et reprogramme la suivante. */
function tick() {
  clearTimeout(timer); const now = Date.now(); let next = Infinity;
  document.querySelectorAll('.hintx.open').forEach((el: any) => {
    const t = keys[+el.dataset.hk], u = until.get(t) ?? 0;
    if (u <= now) { el.classList.remove('open'); el.querySelector('[data-hinti]')?.setAttribute('aria-expanded', 'false') } else next = Math.min(next, u);
  });
  if (next < Infinity) timer = window.setTimeout(tick, next - now + 30);
}
/** Aide repliable : txt est du HTML déjà échappé. cls : classe en plus (style de la vue). */
export function hintBox(txt: string, cls = ''): string {
  if (!txt) return '';
  if (!until.has(txt)) until.set(txt, done.has(txt) ? 0 : Date.now() + OPEN_MS);
  const open = (until.get(txt) as number) > Date.now();
  setTimeout(tick, 0);
  return `<div class="hintx${cls ? ' ' + cls : ''}${open ? ' open' : ''}" data-hk="${kid(txt)}"><button class="hi" data-hinti title="Aide" aria-label="Aide" aria-expanded="${open}">i</button><span class="ht">${txt}</span></div>`;
}
/** La personne vient d'agir (modification enregistrée) : les aides ouvertes à l'écran se rangent peu après, pour de bon. */
export function acted() {
  const t = Date.now() + AFTER_ACT_MS;
  document.querySelectorAll('.hintx.open').forEach((el: any) => {
    const k = keys[+el.dataset.hk];
    if (!k || done.has(k)) return;
    done.add(k);
    if ((until.get(k) ?? 0) > t) until.set(k, t);
  });
  try { localStorage.setItem(KEY, JSON.stringify([...done].slice(-60))) } catch {}
  tick();
}
export function init() {
  document.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest('[data-hinti]'); if (!b) return;
    const el = b.closest('.hintx') as HTMLElement, t = keys[+el.dataset.hk], o = !el.classList.contains('open');
    until.set(t, o ? Date.now() + REOPEN_MS : 0); el.classList.toggle('open', o); b.setAttribute('aria-expanded', String(o)); tick();
  });
}
