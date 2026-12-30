// @ts-nocheck
// Après le tracé d'une pièce : fenêtre « largeur, profondeur, type » (constat 5 de l'audit UX, puis passe 6, T6 et T7).
// Elle s'ouvre à côté de la pièce, sans la cacher (choix d'Oscar) ; sur un petit écran, c'est une barre compacte. Tracer la suivante la ferme.
import { C, S, esc, m2, r3, rpts, roomsOf, toU, unit } from './state';
import { TYPES } from './ref';
import { area } from './derive';
import { netDims, solDroit } from './thick';
import { commit, put, toast, undo } from './save';
import { ROOM_LEN, askLen } from './saisie';
import { steps } from './steps';
import { RPLAN, planOf, planSet, renderAll } from './panels';
import { inState } from './phase';
import { chosen, isSup } from './suppose';
import { murCommun } from './releve';

const MAIN = ['sejour', 'cuisine', 'chambre', 'sdb', 'wc', 'entree', 'bureau'];
let cur = null;

/** Ferme la barre ; si elle avait le focus, il revient au plan. */
export function closeAsk() { const p = document.getElementById('rqpop'), had = p?.contains(document.activeElement); p?.remove(); cur = null; if (had) document.getElementById('plan')?.focus({ preventScroll: true }); }

/** Ouvre la barre pour la pièce qui vient d'être tracée. `dims` : tracée à la souris, on commence par ses mesures. */
export function askRoom(id, dims = false) {
  closeAsk();
  // la barre remplace le message en cours (choix de projet…) au lieu de passer dessus (audit passe 3, P16)
  document.getElementById('toast')?.classList.remove('on');
  const r = C.rooms[id];
  if (!r || S.ro) return;
  cur = id;
  const first = Object.values(C.rooms).filter((x) => x.type !== 'exterieur').length <= 1;
  const p = document.createElement('div');
  p.id = 'rqpop'; p.className = innerWidth > 760 && innerHeight > 600 ? 'rqpop rqcote' : 'rqpop rqbar'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-labelledby', 'rq-t');
  const pill = (k) => `<button type="button" class="rqp" data-rq="${k}" style="--c:${TYPES[k].c}"><i aria-hidden="true"></i>${esc(TYPES[k].n)}</button>`;
  const N = !solDroit(r) ? null : netDims(r); // entre les murs : ce que donne le mètre
  // l'épaisseur du mur partagé avec la voisine, dans la foulée : elle ne change aucune mesure
  const MC = N && murCommun(r);
  const num = (k, n) => `<label>${n}<span class="uin"><input class="f" data-rqd="${k}" inputmode="decimal" autocomplete="off" value="${toU(N[k])}"><i>${unit()}</i></span></label>`;
  p.innerHTML = `<div class="rqtop"><h3 id="rq-t">Quelle pièce est-ce ?</h3><p class="rqok">✓ ${first ? 'Première pièce tracée' : 'Pièce tracée'} · <span data-rqm>${m2(area(r))}</span></p>
   ${!N ? '' : `<div class="rqd">${num('w', 'Largeur')}<span aria-hidden="true">×</span>${num('d', 'Profondeur')}</div>${MC ? `<label class="rqmur"><span>Mur avec ${esc(MC.avec.n)}</span><span class="uin"><input class="f" data-rqmur inputmode="decimal" autocomplete="off" value="${toU(MC.t)}"><i>${unit()}</i></span></label>` : ''}`}</div>
   <div class="rqps">${MAIN.map(pill).join('')}<button type="button" class="rqp" data-rqmore aria-expanded="false"><i aria-hidden="true" style="--c:#dcdcdc"></i>Autre…</button></div>
   <div class="rqps rqmore" hidden>${Object.keys(TYPES).filter((k) => !MAIN.includes(k)).map(pill).join('')}</div>
   <div class="rqfin"><label class="rqn"><span>Un autre nom ? (facultatif)</span><input class="f" id="rq-n" maxlength="60" autocomplete="off" placeholder="Chambre d'amis…"></label>
   <div class="rqb"><button type="button" class="b p" data-rqok hidden>Garder ce nom</button><button type="button" class="b" data-rqno>Plus tard</button></div></div>`;
  document.body.append(p);
  place(p, r);
  // un clic sur le type suffit (audit passe 4, Q61) ; un nom saisi avant est gardé, et se valide aussi seul
  const inp = p.querySelector('#rq-n'), name = () => inp.value.trim(), ok = () => (name() ? done(r.type, name()) : closeAsk());
  inp.addEventListener('input', () => { p.querySelector('[data-rqok]').hidden = !name(); });
  p.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.rq) done(b.dataset.rq, name());
    else if (b.hasAttribute('data-rqmore')) {
      const m = p.querySelector('.rqmore'); m.hidden = !m.hidden; b.setAttribute('aria-expanded', String(!m.hidden));
    } else if (b.hasAttribute('data-rqok')) ok();
    else if (b.hasAttribute('data-rqno')) closeAsk();
  });
  // mesures : appliquées en quittant le champ ; Entrée passe à la suivante, puis au type
  p.addEventListener('change', (e) => {
    if (e.target.dataset.rqmur !== undefined) {
      const v = murCommun(C.rooms[cur]), t = v && askLen(e.target, 'Mur', .02, 1.2), id = cur; if (!v || t === null || Math.abs(t - v.t) < 5e-4) return;
      import('./releve-placer').then((m) => { if (!C.rooms[id]) return; m.poserMur(v, r3(t)); if (!p.isConnected) return; p.querySelector('[data-rqm]').textContent = m2(area(C.rooms[id])); e.target.defaultValue = toU(t); place(p, C.rooms[id]); })
        .catch(() => toast('Épaisseur non enregistrée : vérifiez la connexion, puis retapez-la', false));
      return;
    }
    const el = e.target, k = el.dataset.rqd, q = C.rooms[cur]; if (!k || !q) return;
    const v = askLen(el, ...ROOM_LEN[k]); if (v === null || Math.abs(v - netDims(q)[k]) < 5e-4) return;
    import('./push').then((m) => {
      // la barre a pu se fermer entre-temps (Entrée, Entrée) : la mesure s'applique quand même
      if (!C.rooms[q.id]) return; m.fit(C.rooms[q.id], k, r3(v)); if (!p.isConnected) return;
      p.querySelector('[data-rqm]').textContent = m2(area(C.rooms[q.id])); const M = netDims(C.rooms[q.id]); p.querySelectorAll('[data-rqd]').forEach((x) => { const t = toU(M[x.dataset.rqd]); if (x !== document.activeElement) x.value = t; x.defaultValue = t; }); place(p, C.rooms[q.id]);
    }).catch(() => toast('Mesure non enregistrée : vérifiez la connexion, puis retapez-la', false));
  });
  p.addEventListener('keydown', (e) => {
    const k = e.target.dataset.rqd || (e.target.dataset.rqmur !== undefined ? 'mur' : '');
    if (k && e.key === 'Enter') { e.preventDefault(); const n = p.querySelector(k === 'w' ? '[data-rqd=d]' : k === 'd' ? '[data-rqmur]' : '[data-rq]') || p.querySelector('[data-rq]'); n.focus(); n.select?.(); }
    // rien n'a été tapé : Ctrl+Z annule le tracé, comme sur le plan
    if (k && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && e.target.value === e.target.defaultValue) { e.preventDefault(); closeAsk(); undo(); return; }
    if (e.key === 'Escape') { e.preventDefault(); closeAsk(); }
    if (e.key === 'Enter' && e.target === inp) { e.preventDefault(); ok(); }
  });
  setTimeout(() => { if (!p.contains(document.activeElement)) { const f = p.querySelector(dims ? '[data-rqd]' : '[data-rq]') || p.querySelector('[data-rq]'); f?.focus(); f?.select?.(); } }, 30);
}

/** « Chambre », puis « Chambre 2 » s'il y en a déjà une. */
function sameName(t) {
  const base = t === 'entree' ? 'Entrée' : t === 'sdb' ? 'Salle de bain' : TYPES[t].n;
  const n = Object.values(C.rooms).filter((x) => x.id !== cur && x.type === t).length;
  return n ? `${base} ${n + 1}` : base;
}

function done(type, n) {
  const r = C.rooms[cur];
  closeAsk();
  if (!r) return;
  commit('', () => put('rooms', { ...r, type, n: n || sameName(type) }));
  // à créer après travaux : ses travaux viennent tout de suite
  if (r.ph === 'neuf' && !S.phone && S.v.k === 'room') { S.tool = 'select'; renderAll(); import('./menu-plan').then((m) => m.partie('travaux')); toast('Pièce à créer. Notez maintenant ses travaux.', false); return; }
  const L = steps(), k = L.filter((x) => x.ok).length, next = L.find((x) => !x.ok);
  const lv = roomsOf(r.lvl).filter((x) => x.type !== 'exterieur');
  if (lv.length === 3) { const a = lv.reduce((s, x) => s + area(x), 0); toast(`Votre ${(C.levels[r.lvl]?.n || 'niveau').toLowerCase()} fait ${m2(a)}. ${Object.keys(C.openings).length ? 'Voyez-le en volume avec le bouton « 3D », en haut.' : 'Ajoutez portes et fenêtres : outil Porte ou Fenêtre, puis touchez un mur.'}`, false); return; }
  toast(next && !document.querySelector('#stage>.gpas') ? `Bravo ! ${next === L[1] ? 'Tracez la pièce voisine : elle se collera toute seule au mur commun.' : next === L[2] ? 'Ajoutez maintenant portes et fenêtres : choisissez l\'outil, puis touchez un mur.' : 'Étape suivante : ' + next.t.toLowerCase() + '.'} (${k}/${L.length})` : 'Pièce nommée', !next);
}

/** Fenêtre à côté de la pièce et de ses murs : à droite (elle peut dépasser sur le volet), sinon à gauche, dessous ou dessus ; faute de place, là où
    elle cache le moins. `autres` : les autres pièces du niveau, qu'elle évite aussi. */
function aCote(p, st, [x0, y0, x1, y1], autres) {
  const W = p.offsetWidth, H = p.offsetHeight, G = 12, lim = (v, a, b) => Math.max(a, Math.min(v, b));
  const X = (v) => lim(v, st.left + 8, innerWidth - W - 8), Y = (v) => lim(v, st.top + 8, innerHeight - H - 8), xc = X((x0 + x1 - W) / 2), yc = Y((y0 + y1 - H) / 2);
  const M = document.getElementById('fmenu')?.getBoundingClientRect(), L = { droite: [X(x1 + G), yc], gauche: [X(x0 - G - W), yc], bas: [xc, Y(y1 + G)], haut: [xc, Y(y0 - G - H)] };
  const sur = (x, y, q) => Math.max(0, Math.min(x + W, q[2]) - Math.max(x, q[0])) * Math.max(0, Math.min(y + H, q[3]) - Math.max(y, q[1]));
  // elle garde son côté pendant qu'on tape les mesures ; le menu flottant s'écarte de lui-même, sauf s'il a été posé à la main
  const note = ([k, [x, y]], i) => sur(x, y, [x0, y0, x1, y1]) * 100 + autres.reduce((s, q) => s + sur(x, y, q), 0) * 10 + (M?.width ? sur(x, y, [M.left, M.top, M.right, M.bottom]) : 0) + i - (p.dataset.cote === k ? 1e5 : 0);
  const [k, xy] = Object.entries(L).map((e, i) => [e, note(e, i)]).sort((a, b) => a[1] - b[1])[0][0];
  p.dataset.cote = k; return xy;
}
/** Pose la fenêtre à côté de la pièce. Petit écran : la barre en bas du plan ; ailleurs si elle y cacherait la pièce, en haut, puis sur un côté. */
function place(p, r) {
  const svg = document.getElementById('plan'), m = svg?.getScreenCTM();
  const st = document.getElementById('stage').getBoundingClientRect();
  const W = p.offsetWidth, H = p.offsetHeight;
  const mid = st.left + (st.width - W) / 2, dock = document.querySelector('#tools .tz-dock')?.getBoundingClientRect();
  const bas = (dock?.height ? dock.top : st.bottom - 60) - H - 10, haut = st.top + 70;
  let x = mid, y = bas;
  if (m) {
    const P = rpts(r).map(([a, b]) => { const q = svg.createSVGPoint(); q.x = a; q.y = b; return q.matrixTransform(m); });
    const X = P.map((q) => q.x), Y = P.map((q) => q.y), x1 = Math.max(...X), x0 = Math.min(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
    if (p.classList.contains('rqcote')) { const e = .3 * m.a, box = (q) => { const B = rpts(q).map(([a, b]) => [a * m.a + m.e, b * m.d + m.f]), bx = B.map((z) => z[0]), by = B.map((z) => z[1]); return [Math.min(...bx) - e, Math.min(...by) - e, Math.max(...bx) + e, Math.max(...by) + e]; };
      const [a, b] = aCote(p, st, box(r), roomsOf(r.lvl).filter((q) => q.id !== r.id).map(box)); p.style.left = Math.round(a) + 'px'; p.style.top = Math.round(b) + 'px'; return; }
    const libre = (a, b) => a >= st.left + 8 && a + W <= st.right - 8 && b >= st.top + 8 && (a + W < x0 - 6 || a > x1 + 6 || b + H < y0 - 6 || b > y1 + 6);
    const yc = Math.max(haut, Math.min(bas, (y0 + y1 - H) / 2));
    [x, y] = [[mid, bas], [mid, haut], [x1 + 24, yc], [x0 - 24 - W, yc]].find(([a, b]) => libre(a, b)) || [mid, y0 - haut > bas + H - y1 ? haut : bas];
  }
  p.style.left = Math.round(Math.max(st.left + 8, Math.min(x, st.right - W - 8))) + 'px';
  p.style.top = Math.round(Math.max(st.top + 8, Math.min(y, innerHeight - H - 8))) + 'px';
}
addEventListener('resize', closeAsk);
document.addEventListener('pointerdown', (e) => { if (cur && !e.target.closest('#rqpop,[data-phase]')) closeAsk(); }, true);

// « Que prévoyez-vous dans cette pièce ? » : une réponse règle statut et état actuel ensemble.
document.addEventListener('change', (e) => {
  const b = e.target.closest?.('select[data-rplan]');
  if (!b || S.ro || S.v.k !== 'room') return;
  const r = C.rooms[S.v.id], k = b.value;
  if (!r || planOf(r) === k && !isSup(r)) return;
  const set = planSet(k), lbl = RPLAN.find((x) => x[0] === k)[1];
  commit((r.n || 'Pièce') + (lbl === 'Rien' ? ' : aucun travail prévu' : ' à ' + lbl.toLowerCase()), () => put('rooms', chosen(r, set)));
  if ((r.ph || 'garde') !== set.ph && !inState(set.ph)) {
    S.sel = null; S.v = { k: 'home' };
    toast(set.ph === 'neuf' ? 'Pièce à créer. Elle s\'affiche en bleu dans « Après travaux ».' : 'Pièce à démolir. Elle s\'affiche en jaune dans « Après travaux ».', true);
    renderAll();
  }
});
// partie « Travaux » de la fiche : une section ouverte à la fois, gardée quand le panneau se redessine
document.addEventListener('toggle', (e) => {
  // les trois lignes de « Plus de détails » suivent la même règle
  const s = e.target.dataset?.fps;
  if (s) { if (e.target.open) { S.rsub = s; for (const d of document.querySelectorAll('.fps[open]')) if (d !== e.target) d.open = false; } else if (S.rsub === s) S.rsub = ''; return; }
  const k = e.target.dataset?.fpd; if (!k) return;
  if (e.target.open) { S.rmore = k; for (const d of document.querySelectorAll('.fpd[open]')) if (d !== e.target) d.open = false; } else if (S.rmore === k) S.rmore = '';
}, true);
