// @ts-nocheck
/* Tablette et ordinateur : ce que le téléphone a envoyé et qui attend une décision (audit passe 5, NT17).
   Mesures relevées, photos à ranger, photos des pièces. Chargé quand il y a quelque chose à montrer (duTelephone, phone.ts). */
import { C, S, esc, fd, lvlName, pd, tasks } from './state';
import { commit, put } from './save';
import { measEffect } from './measfx';
import { netDims } from './thick';
import { ajouter, aRanger, mFmt, pending, pieces, sansRanger } from './phone';
import { pl } from './typo';

/** `chantier` : seulement les photos à ranger. */
export const bloc = (chantier) => (chantier ? '' : mesures()) + (S.ro ? '' : photosARanger()) + (chantier ? '' : photosPrises());

/** Bandeau « N mesures relevées sur le chantier » : écart, effet sur le plan (pointillés), Appliquer au plan / Ignorer. */
function mesures() {
  const P = pending();
  if (!P.length) return '';
  if (!S.mprev || !P.some(({ r, m }) => r.id === S.mprev.rid && m.id === S.mprev.mid)) { S.mprev = { rid: P[0].r.id, mid: P[0].m.id }; requestAnimationFrame(() => import('./plan').then((x) => x.drawPlan())); }
  return `<section class="mrev" aria-label="Mesures relevées sur le chantier"><h3>📏 ${P.length} mesure${P.length > 1 ? 's' : ''} relevée${P.length > 1 ? 's' : ''} sur le chantier</h3>
   ${P.map(({ r, m }) => { const d = m.v - netDims(r)[m.k], on = S.mprev.rid === r.id && S.mprev.mid === m.id, e = measEffect(r, m);
    return `<div class="mrw${on ? ' on' : ''}"><p><b>${esc(r.n)} · ${m.k === 'w' ? 'largeur' : 'profondeur'}</b> : ${mFmt(r[m.k])} → <b>${mFmt(m.v)}</b> <span class="mrd">(écart ${d >= 0 ? '+' : '−'}${Math.round(Math.abs(d) * 100)} cm)</span><small>${m.by ? 'par ' + esc(m.by) + ' · ' : ''}${fd(new Date(m.at), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${m.f ? ' · <button class="lnk" data-mphoto="' + esc(m.f.id) + '">photo du mètre</button>' : ''}</small></p>
    ${on && e ? `<div class="mfx"><b>Effet sur le plan</b>${e.bad ? `<p>Impossible d'appliquer automatiquement : ${esc(e.bad)}. Corrigez le plan à la main.</p>` : `<ul>${e.txt.map((t) => `<li>${t}</li>`).join('')}</ul><p class="note">Pointillés orange sur le plan : position des murs si la mesure est appliquée.</p>`}</div>` : `<button class="lnk" data-mprev="${esc(r.id)}|${esc(m.id)}">Voir l'effet sur le plan</button>`}
    ${S.ro ? '' : `<div class="row2"><button class="b s p" data-mapply="${esc(r.id)}|${esc(m.id)}"${e && e.bad ? ' disabled' : ''}>Appliquer au plan</button><button class="b s" data-mign="${esc(r.id)}|${esc(m.id)}">Ignorer</button></div>`}</div>`; }).join('')}
   <p class="note">« Appliquer » s'annule comme toute modification. « Ignorer » garde la mesure dans l'historique de la pièce.</p></section>`;
}
/** Chaque photo sans destination demande « C'est où ? », comme au téléphone. Choisir range la photo : la liste (sx.ts) ne valide qu'au clic ou sur Entrée, pas à chaque flèche. */
function photosARanger() {
  const L = aRanger(); if (!L.length) return '';
  const T = tasks().filter((t) => t.st !== 'done').sort((a, b) => (b.st === 'doing') - (a.st === 'doing') || pd(a.d) - pd(b.d)), R = pieces();
  const nom = (r) => esc(r.n) + (R.some((x) => x !== r && x.n === r.n) ? ' · ' + esc(lvlName(r.lvl)) : '');
  const choix = `<option value="">Choisir…</option>${T.length ? `<optgroup label="Tâches">${T.map((t) => `<option value="tasks|${esc(t.id)}">${esc(t.t || 'Tâche')}</option>`).join('')}</optgroup>` : ''}${R.length ? `<optgroup label="Pièces">${R.map((r) => `<option value="rooms|${esc(r.id)}">${nom(r)}</option>`).join('')}</optgroup>` : ''}`;
  return `<section class="prang" aria-label="Photos à ranger"><h3>📷 ${pl(L.length, 'photo')} à ranger</h3><p class="note">Prise${L.length > 1 ? 's' : ''} au téléphone. Dites où : la photo ira dans la tâche ou dans la pièce.</p>
   <div role="list">${L.map((p) => { const q = `photo du ${fd(pd(p.d), { day: 'numeric', month: 'long' })}`; return `<div class="prg" role="listitem"><button class="ppic" data-mphoto="${esc(p.id)}" aria-label="Ouvrir la ${q}"><img alt="" data-blob="${esc(p.id)}"></button>
    <div><label>C'est où ?<select class="f" data-prang="${esc(p.id)}" aria-label="C'est où ? ${q}">${choix}</select></label><button class="lnk" data-prx="${esc(p.id)}" aria-label="Supprimer la ${q}">Supprimer</button></div></div>`; }).join('')}</div></section>`;
}
/** Photos des pièces ; en lecture seule, aussi celles qui ne sont pas encore rangées. */
function photosPrises() {
  const G = [...(S.ro ? [['À ranger', aRanger()]] : []), ...pieces().map((r) => [r.n, r.pics || []])].filter(([, L]) => L.length), n = G.reduce((a, [, L]) => a + L.length, 0);
  if (!n) return '';
  return `<details class="pprises"><summary>📷 ${n} photo${n > 1 ? 's' : ''} ${S.ro ? 'du chantier' : 'dans les pièces'}</summary>${G.map(([nom, L]) => `<p class="plbl">${esc(nom)}</p><div class="ppics">${L.map((p) => `<button class="ppic" data-mphoto="${esc(p.id)}" aria-label="Ouvrir la photo, ${esc(nom)}, ${fd(pd(p.d))}"><img alt="" data-blob="${esc(p.id)}"></button>`).join('')}</div>`).join('')}<p class="note">Prises au téléphone.</p></details>`;
}

document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-mapply],[data-mign]');
  if (!b) return;
  const [rid, mid] = (b.dataset.mapply || b.dataset.mign).split('|'), r = C.rooms[rid], m = r && (r.meas || []).find((x) => x.id === mid);
  if (!m || S.ro) return;
  const meas = r.meas.map((x) => (x.id === mid ? { ...x, st: b.dataset.mapply ? 'ok' : 'ign', done: Date.now() } : x));
  S.mprev = null;
  if (b.dataset.mapply) {
    const fx = measEffect(r, m); if (!fx || fx.bad) return;
    commit(`${r.n} : ${m.k === 'w' ? 'largeur' : 'profondeur'} ${mFmt(m.v)}`, () => { fx.rooms.forEach((q, i) => put('rooms', i ? q : { ...q, meas })); fx.ops.forEach((o) => put('openings', o)); });
  } else commit('Mesure ignorée', () => put('rooms', { ...r, meas }));
});
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-prx]');
  if (b && !S.ro) commit('Photo supprimée', () => sansRanger(b.dataset.prx));
});
document.addEventListener('change', (e) => {
  const s = e.target.closest?.('[data-prang]'); if (!s || S.ro) return;
  const id = s.dataset.prang, p = aRanger().find((x) => x.id === id), [coll, o] = s.value.split('|'), dest = o && C[coll][o];
  if (p && dest) commit('Photo ajoutée à « ' + (dest.t || dest.n) + ' »', () => { ajouter(coll, dest, p); sansRanger(id); });
});
