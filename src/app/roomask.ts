// @ts-nocheck
// Après le tracé d'une pièce : bulle « Quelle pièce est-ce ? » ancrée à la pièce (constat 5 de l'audit UX).
import { C, S, esc, m2, rpts, roomsOf } from './state';
import { TYPES } from './ref';
import { area } from './derive';
import { commit, put, toast } from './save';
import { steps } from './steps';
import { RPLAN, planOf, planSet, renderAll } from './panels';
import { inState } from './phase';
import { chosen, isSup } from './suppose';

const MAIN = ['sejour', 'cuisine', 'chambre', 'sdb', 'wc', 'entree', 'bureau'];
let cur = null;

/** Ferme la bulle ; si elle avait le focus, il revient au plan. */
export function closeAsk() { const p = document.getElementById('rqpop'), had = p?.contains(document.activeElement); p?.remove(); cur = null; if (had) document.getElementById('plan')?.focus({ preventScroll: true }); }

/** Ouvre la bulle pour la pièce qui vient d'être tracée. */
export function askRoom(id) {
  closeAsk();
  // la bulle remplace le message en cours (choix de projet…) au lieu de passer dessus (audit passe 3, P16)
  document.getElementById('toast')?.classList.remove('on');
  const r = C.rooms[id];
  if (!r || S.ro) return;
  cur = id;
  const first = Object.values(C.rooms).filter((x) => x.type !== 'exterieur').length <= 1;
  const p = document.createElement('div');
  p.id = 'rqpop'; p.className = 'rqpop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-labelledby', 'rq-t');
  const pill = (k) => `<button type="button" class="rqp" data-rq="${k}" style="--c:${TYPES[k].c}"><i aria-hidden="true"></i>${esc(TYPES[k].n)}</button>`;
  p.innerHTML = `<p class="rqok">✓ ${first ? 'Première pièce tracée' : 'Pièce tracée'} · ${m2(area(r))}</p>
   <h3 id="rq-t">Quelle pièce est-ce ?</h3>
   <div class="rqps">${MAIN.map(pill).join('')}<button type="button" class="rqp" data-rqmore aria-expanded="false"><i aria-hidden="true" style="--c:#dcdcdc"></i>Autre…</button></div>
   <div class="rqps rqmore" hidden>${Object.keys(TYPES).filter((k) => !MAIN.includes(k)).map(pill).join('')}</div>
   <label class="rqn">Un autre nom ? (facultatif)<input class="f" id="rq-n" maxlength="60" autocomplete="off" placeholder="Chambre d'amis…"></label>
   <div class="rqb"><button type="button" class="b p" data-rqok hidden>Garder ce nom</button><button type="button" class="b" data-rqno>Plus tard</button></div>`;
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
  p.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeAsk(); }
    if (e.key === 'Enter' && e.target === inp) { e.preventDefault(); ok(); }
  });
  setTimeout(() => { if (!p.contains(document.activeElement)) p.querySelector('[data-rq]')?.focus(); }, 30);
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
  const L = steps(), k = L.filter((x) => x.ok).length, next = L.find((x) => !x.ok);
  const lv = roomsOf(r.lvl).filter((x) => x.type !== 'exterieur');
  if (lv.length === 3) { const a = lv.reduce((s, x) => s + area(x), 0); toast(`Votre ${(C.levels[r.lvl]?.n || 'niveau').toLowerCase()} fait ${m2(a)}. ${Object.keys(C.openings).length ? 'Voyez-le en volume dans l\'onglet « Maison 3D ».' : 'Ajoutez portes et fenêtres : outil Porte ou Fenêtre, puis touchez un mur.'}`, false); return; }
  toast(next ? `Bravo ! ${next === L[1] ? 'Tracez la pièce voisine : elle se collera toute seule au mur commun.' : next === L[2] ? 'Ajoutez maintenant portes et fenêtres : choisissez l\'outil, puis touchez un mur.' : 'Étape suivante : ' + next.t.toLowerCase() + '.'} (${k}/${L.length})` : 'Pièce nommée', !next);
}

/** Place la bulle à côté de la pièce, à l'écran. */
function place(p, r) {
  const svg = document.getElementById('plan'), m = svg?.getScreenCTM();
  const st = document.getElementById('stage').getBoundingClientRect();
  const W = p.offsetWidth, H = p.offsetHeight;
  let x = st.left + (st.width - W) / 2, y = st.top + 70;
  if (m) {
    const P = rpts(r).map(([a, b]) => { const q = svg.createSVGPoint(); q.x = a; q.y = b; return q.matrixTransform(m); });
    const x1 = Math.max(...P.map((q) => q.x)), x0 = Math.min(...P.map((q) => q.x)), y0 = Math.min(...P.map((q) => q.y));
    x = x1 + 16 + W < st.right - 8 ? x1 + 16 : x0 - 16 - W > st.left + 8 ? x0 - 16 - W : x;
    y = y0;
  }
  p.style.left = Math.round(Math.max(st.left + 8, Math.min(x, st.right - W - 8))) + 'px';
  p.style.top = Math.round(Math.max(st.top + 60, Math.min(y, st.bottom - H - 70))) + 'px';
}
addEventListener('resize', closeAsk);
document.addEventListener('pointerdown', (e) => { if (cur && !e.target.closest('#rqpop')) closeAsk(); }, true);

// « Que prévoyez-vous dans cette pièce ? » : une réponse règle statut et état actuel ensemble.
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-rplan]');
  if (!b || S.ro || S.v.k !== 'room') return;
  const r = C.rooms[S.v.id], k = b.dataset.rplan;
  if (!r || planOf(r) === k && !isSup(r)) return;
  const set = planSet(k), lbl = RPLAN.find((x) => x[0] === k)[1];
  commit((r.n || 'Pièce') + (lbl === 'Rien' ? ' : aucun travail prévu' : ' à ' + lbl.toLowerCase()), () => put('rooms', chosen(r, set)));
  if ((r.ph || 'garde') !== set.ph && !inState(set.ph)) {
    S.sel = null; S.v = { k: 'home' };
    toast(set.ph === 'neuf' ? 'Pièce à créer. Elle s\'affiche en rouge dans « Après travaux ».' : 'Pièce à démolir. Elle s\'affiche en jaune dans « Après travaux ».', true);
    renderAll();
  }
});
document.addEventListener('toggle', (e) => { if (e.target.matches?.('.rmore')) S.rmore = e.target.open; }, true);
