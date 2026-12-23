// @ts-nocheck
/* Parcours débutant (rapport d'audit, « Le parcours débutant idéal ») :
   - type de projet facultatif (rafraîchir, rénover, agrandir) pour adapter les conseils ;
   - « Que voulez-vous faire en premier ? » : un premier chantier en quelques touches. */
import { C, S, esc, meta, uid, ymd, levels, roomsOf } from './state';
import { LOTS, TODAY } from './ref';
import { commit, put, toast } from './save';

export const PROJ = {
  rafraichir: { n: 'Rafraîchir', d: 'Peinture, sols, petits travaux', lots: ['peint', 'sol'] },
  renover: { n: 'Rénover', d: 'Électricité, plomberie, isolation…', lots: ['elec', 'plomb', 'iso', 'chauf'] },
  agrandir: { n: 'Agrandir', d: 'Extension, véranda, combles', lots: ['demol', 'toit', 'menu', 'iso'] },
};
/** Choix du type de projet (facultatif). */
export function projPick(cur = meta().proj || '') {
  return `<div class="projp" role="group" aria-label="Quel type de projet ? (facultatif)"><span>Votre projet <small>(facultatif)</small></span>${Object.entries(PROJ).map(([k, p]) => `<button type="button" data-proj="${k}" aria-pressed="${cur === k}" title="${p.d}">${p.n}</button>`).join('')}</div>`;
}


/** Ce que le type de projet change, en clair. */
const projWhy = (k) => `nous proposerons d'abord : ${PROJ[k].lots.map((l) => LOTS[l].n.toLowerCase()).join(', ')}`;
/** Écran de départ : rappel discret du projet choisi à la création, ou choix s'il n'a pas été fait (audit passe 2, N14). */
export function projLine() {
  const nm = (!meta().name || meta().name === 'Ma maison') && !S.ro ? '<p class="projr">Votre maison s\'appelle « Ma maison ». <button class="lnk" data-namehouse>Lui donner un nom</button></p>' : '';
  return (nm ? `<div class="projw" style="margin-bottom:0">${nm}</div>` : "") + projLine0();
}
function projLine0() {
  const k = meta().proj;
  if (!k || !PROJ[k]) return `<div class="projw">${projPick()}</div>`;
  return `<div class="projw"><p class="projr">Type de projet : <b>${PROJ[k].n}</b> · ${projWhy(k)}. ${S.ro ? '' : '<button class="lnk" data-projchg>Changer</button>'}</p></div>`;
}
document.addEventListener('click', (e) => { if (e.target.closest?.('[data-namehouse]')) { import('./hmenu').then((m) => m.renameInline()); return; } const b = e.target.closest?.('[data-projchg]'); if (b) b.closest('.projw').innerHTML = projPick(); });

/** « Que voulez-vous faire en premier ? » */
export function vFirst() {
  const pj = PROJ[meta().proj], sug = pj ? pj.lots : ['peint', 'sol', 'elec', 'plomb'], rest = Object.keys(LOTS).filter((k) => k !== 'autre' && !sug.includes(k));
  const lot = S.first?.lot || '', rs = levels().flatMap((l) => roomsOf(l.id).map((r) => ({ r, l })));
  const chip = (k) => `<button type="button" class="fchip" data-flot="${k}" aria-pressed="${lot === k}" style="--c:${LOTS[k].c}"><i></i>${LOTS[k].n}</button>`;
  return `<p class="kick">Première tâche</p><h2>Que voulez-vous faire en premier ?</h2>
  <p class="lead">Un corps de métier, les pièces concernées, une date et un budget approximatif : le planning et le budget se remplissent tout seuls. Tout se modifie ensuite.</p>
  <form class="first" data-firstf>
   <p class="plbl">Le travail${pj ? ` <small>· suggestions pour « ${pj.n} »</small>` : ''}</p>
   <div class="fchips">${sug.map(chip).join('')}</div>
   <details class="add"${sug.includes(lot) || !lot ? '' : ' open'}><summary>Autres corps de métier</summary><div class="fchips">${rest.map(chip).join('')}</div></details>
   ${rs.length ? `<p class="plbl">Dans quelles pièces ? <small>(aucune = toute la maison)</small></p><div class="frooms">${rs.map(({ r, l }) => `<label><input type="checkbox" name="r" value="${esc(r.id)}"> ${esc(r.n)}${levels().length > 1 ? ` <small>${esc(l.n)}</small>` : ''}</label>`).join('')}</div>` : ''}
   <div class="fg"><label>À partir du<input class="f" type="date" name="d" value="${ymd(TODAY + 14 * 864e5)}"></label><label>Durée (semaines)<input class="f" type="number" name="w" min="1" max="52" value="2"></label>
   <label class="full">Budget approximatif (€) <small>facultatif</small><input class="f" type="number" name="b" min="0" step="any" inputmode="numeric" placeholder="Ex. : 3000"></label></div>
   <button class="b p w" type="submit">Ajouter cette tâche</button>
  </form>`;
}

document.addEventListener('click', (e) => {
  const p = e.target.closest?.('[data-proj]');
  if (p && !S.ro) {
    const k = meta().proj === p.dataset.proj ? '' : p.dataset.proj;
    commit('', () => put('meta', { ...meta(), id: 'house', proj: k }));
    p.parentElement.querySelectorAll('[data-proj]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.proj === k)));
    if (k) toast(`Projet : ${PROJ[k].n.toLowerCase()} : ${projWhy(k)}${k === 'agrandir' ? '. L\'extension se dessinera dans « Après travaux »' : ''}.`, false);
    return;
  }
  const c = e.target.closest?.('[data-flot]');
  if (c) { S.first = { lot: c.dataset.flot }; c.closest('form').querySelectorAll('[data-flot]').forEach((x) => x.setAttribute('aria-pressed', String(x === c))); }
});
document.addEventListener('submit', (e) => {
  const f = e.target.closest?.('[data-firstf]'); if (!f) return;
  e.preventDefault();
  const lot = S.first?.lot;
  if (!lot) { toast('Choisissez d\'abord le travail (peinture, sols…)', false); return; }
  const rooms = [...f.querySelectorAll('input[name=r]:checked')].map((i) => i.value), id = uid('t');
  const names = rooms.map((r) => C.rooms[r]?.n).filter(Boolean);
  const t = { id, t: LOTS[lot].n + (names.length ? ' · ' + (names.length > 2 ? names.length + ' pièces' : names.join(', ')) : ''), lot, rooms, d: f.d.value || ymd(TODAY), w: Math.max(1, +f.w.value || 2), b: +f.b.value || 0, s: 0, st: 'todo', a: '' };
  S.first = null;
  commit('Première tâche ajoutée', () => put('tasks', t));
  toast(`« ${t.t} » est au planning${t.b ? ' et au budget' : ''}`, true);
  import('./nav').then((n) => n.go('planning'));
});
document.addEventListener('click', (e) => { if (e.target.closest?.('[data-first]') && !S.ro) { S.v = { k: 'first', from: { ...S.v } }; import('./panels').then((x) => { x.sheet(); document.getElementById('sheet').scrollTop = 0; }); } });
