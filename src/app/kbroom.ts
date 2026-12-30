// @ts-nocheck
/* Dessiner par dimensions, tout au clavier. Chargé à la demande par kbpose.ts, qui garde les touches et les boutons.
   Pièce (audit passe 3, P5), sans glisser sur la grille.
   Utile aussi quand on a déjà les cotes (plan de notaire, métré). La pièce se colle au côté choisi d'une
   pièce existante, comme au tracé, puis on lui donne son type (« Quelle pièce est-ce ? »). */
import { C, S, axSides, esc, roomsOf, toU, uid, unit } from './state';
import { commit, put, toast } from './save';
import { newPh } from './phase';
import { overlaps, snapOut } from './overlap';
import { askRoom } from './roomask';
import { newCond } from './suppose';
import { drawPlan, focusPlan, held, reveal } from './plan';
import { OK, addOpen, onWall, opens } from './openings';
import { whyNot } from './rules';
import { lenCheck } from './saisie';
import { WT, addWall, endChain, wallT, wallsOf } from './walls';
import { newStair } from './items';
import { segDist } from './geom';
import { fitNet, netPts, neuve, thick } from './thick';
import { toolsUI } from './tools';
import { V } from './vars';
import { chargee, inRooms, wallChoices } from './kbpose';
import { murCommun } from './releve';
import { poserMur } from './releve-placer';
import { hist } from './save';

const r3 = (n) => Math.round(n * 1000) / 1000;
const SIDES = [['droite', 'à droite de'], ['dessous', 'en dessous de'], ['gauche', 'à gauche de'], ['dessus', 'au-dessus de']];

/** Rectangle de la nouvelle pièce, collé au côté choisi d'une pièce voisine (ou à droite de l'ensemble). `fin` : alignée en bas (ou à droite) de la voisine, au lieu du haut (T12). */
export function placeRect(w, d, near, side, fin = false, lvl = S.lvl) {
  const rs = roomsOf(lvl);
  const q = near && C.rooms[near];
  if (q) {
    if (side === 'droite') return { x: r3(q.x + q.w), y: fin ? r3(q.y + q.d - d) : q.y, w, d };
    if (side === 'gauche') return { x: r3(q.x - w), y: fin ? r3(q.y + q.d - d) : q.y, w, d };
    if (side === 'dessous') return { x: fin ? r3(q.x + q.w - w) : q.x, y: r3(q.y + q.d), w, d };
    return { x: fin ? r3(q.x + q.w - w) : q.x, y: r3(q.y - d), w, d };
  }
  if (!rs.length) return { x: 0, y: 0, w, d };
  const x1 = Math.max(...rs.map((r) => r.x + r.w)), y0 = Math.min(...rs.map((r) => r.y));
  return { x: r3(x1), y: r3(y0), w, d };
}

/** Ce qui reçoit le focus pour un champ : une liste est remplacée par son bouton (src/app/sx.ts). */
const ctl = (el) => el.tagName === 'SELECT' && el.nextElementSibling?.matches('.sx') ? el.nextElementSibling : el;
export function closeDim() { document.getElementById('dimpop')?.remove(); }

/** Fenêtre de saisie par dimensions. L'arrière-plan est inerte : le clavier et les lecteurs d'écran restent dans la fenêtre (audit passe 4, Q69).
    `submit(f, bad)` pose l'élément et renvoie faux si une valeur ne va pas ; `bad(champ, texte, valeur proposée)` l'explique. */
export function dimDialog({ title, fields, ok, init, submit }) {
  if (document.getElementById('dimpop')) return;
  const back = document.activeElement, p = document.createElement('div');
  p.id = 'dimpop'; p.className = 'rqpop dimpop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-labelledby', 'dim-t');
  p.innerHTML = `<h3 id="dim-t">${title}</h3>
   <form class="fg" novalidate>${fields}
    <p class="gmsg full" id="dim-err" role="alert" hidden></p>
    <div class="rqb full"><button class="b p" type="submit">${ok}</button><button type="button" class="b" data-dimno>Annuler</button></div>
   </form>`;
  document.body.append(p);
  const off = [...document.body.children].filter((x) => x !== p && x.tagName !== 'SCRIPT' && !x.hasAttribute('inert'));
  off.forEach((x) => x.setAttribute('inert', ''));
  const f = p.querySelector('form'), msg = p.querySelector('#dim-err');
  const shut = () => { p.remove(); off.forEach((x) => x.removeAttribute('inert')); };
  const close = () => { shut(); if (back?.isConnected && back !== document.body) back.focus(); else focusPlan(); };
  const clear = () => { msg.hidden = true; msg.textContent = ''; f.querySelectorAll('[aria-invalid]').forEach((x) => { x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); }); };
  const bad = (el, txt, fix) => {
    clear(); msg.textContent = txt; msg.hidden = false;
    if (fix != null) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'lnk'; b.dataset.dimfix = ''; b.textContent = `Vouliez-vous dire ${fix.toLocaleString('fr-FR')} ${unit()} ?`;
      b.onclick = () => { el.value = fix; clear(); el.focus(); }; msg.append(' ', b);
    }
    const c = ctl(el);
    c.setAttribute('aria-invalid', 'true'); c.setAttribute('aria-describedby', 'dim-err'); c.focus(); c.select?.();
    return false;
  };
  p.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } });
  p.addEventListener('input', (e) => { if (ctl(e.target).getAttribute('aria-invalid')) clear(); });
  p.querySelector('[data-dimno]').onclick = close;
  f.onsubmit = (e) => { e.preventDefault(); clear(); const done = submit(f, bad); if (done) { shut(); done(); } };
  init?.(f);
  const first = f.querySelector('input,select');
  setTimeout(() => {
    // le bouton d'une liste porte le nom de son champ, puis la valeur choisie
    f.querySelectorAll('select').forEach((s, i) => {
      const b = ctl(s), t = [...s.parentElement.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()); if (b === s || !t) return;
      const n = document.createElement('span'); n.id = 'dim-l' + i; t.replaceWith(n); n.append(t); b.id = 'dim-s' + i; b.setAttribute('aria-labelledby', `${n.id} ${b.id}`);
    });
    if (!p.contains(document.activeElement) && !p.querySelector('.sx.open')) ctl(first).focus(); // sauf si la personne écrit déjà, ou a déjà ouvert une liste (affichée hors de la fenêtre)
  }, 30);
}
/** Longueur saisie, en mètres ; sinon l'erreur est dite sur le champ. */
export function readLen(el, what, lo, hi, bad, dflt) {
  if (!String(el.value).trim() && dflt !== undefined) return dflt;
  const r = lenCheck(el.value, what, lo, hi);
  if (!r.txt) return r.v;
  bad(el, r.txt, r.fix);
  return null;
}
const lenField = (name, label, ph, attrs = '') => `<label>${label} (${unit()})<input class="f" name="${name}" inputmode="decimal" autocomplete="off" placeholder="${ph}" ${attrs}></label>`;
const roomOpts = (rs, cur) => rs.map((r) => `<option value="${esc(r.id)}"${r.id === cur ? ' selected' : ''}>${esc(r.n)}</option>`).join('');

/** Épaisseur du mur partagé si rien n'est tapé : après travaux, une pièce posée contre la maison d'aujourd'hui en garde la façade. */
const commun = (r) => thick(C.levels[S.lvl])[newPh() === 'neuf' && r && !r.fe ? 'ext' : 'int'];

export function openDim() {
  if (S.ro || !C.levels[S.lvl]) return;
  const rs = inRooms(), last = rs[rs.length - 1];
  dimDialog({
    title: 'Ajouter une pièce par ses dimensions', ok: 'Ajouter la pièce',
    fields: `${lenField('w', 'Largeur', toU(4))}${lenField('d', 'Profondeur', toU(3.5))}
    ${rs.length ? `<label>Où ?<select class="f" name="s">${SIDES.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
    <label>Pièce voisine<select class="f" name="n">${roomOpts(rs, last.id)}</select></label>
    <label>Aligner avec elle<select class="f" name="al"><option value="">en haut</option><option value="1"${S.dimFin ? ' selected' : ''}>en bas</option></select></label>
    ${lenField('t', 'Mur commun', toU(commun(last)))}` : '<p class="note full">Les pièces suivantes se colleront à celle-ci, du côté que vous choisirez.</p>'}`,
    // l'alignement se dit dans le sens de la voisine, et reste choisi pour les pièces suivantes
    init: (f) => { if (!f.s) return; const say = () => [...f.al.options].forEach((o, i) => { o.textContent = (/^dess/.test(f.s.value) ? ['à gauche', 'à droite'] : ['en haut', 'en bas'])[i]; }); say(); f.s.onchange = () => { say(); f.dataset.choisi = 1; }; f.n.onchange = () => { f.dataset.choisi = 1; f.t.placeholder = toU(commun(C.rooms[f.n.value])); }; f.al.onchange = () => { S.dimFin = !!f.al.value; }; },
    submit: (f, bad) => {
      const w = readLen(f.w, 'Largeur', .5, 50, bad); if (w == null) return false;
      const d = readLen(f.d, 'Profondeur', .5, 50, bad); if (d == null) return false;
      const t = f.t ? readLen(f.t, 'Mur commun', .02, 1.2, bad, 0) : 0; if (t == null) return false;
      // les mesures tapées sont celles entre les murs : l'épaisseur du mur commun s'y ajoute (T2)
      const base = { id: '_new', lvl: S.lvl, type: 'autre', ...neuve(S.lvl) };
      const at = (n, c) => fitNet(w, d, (a, b) => ({ ...placeRect(a, b, n, c, !!f.al?.value), ...base }));
      let r = at(f.n?.value, f.s?.value);
      // côté proposé d'office et déjà pris : la première place libre autour de la maison
      if (f.s && !f.dataset.choisi && overlaps(r).length) for (const q of [last, ...rs.filter((x) => x !== last)]) { const z = SIDES.map(([c]) => at(q.id, c)).find((x) => !overlaps(x).length); if (z) { r = z; break; } }
      if (overlaps(r).length) { const s = snapOut(r); const z = s && [fitNet(w, d, (a, b) => ({ ...s, ...base, w: a, d: b })), { ...s, ...base }].find((q) => !overlaps(q).length); if (z) r = z; else return bad(f.s, 'À cet endroit, la pièce chevaucherait une autre pièce : choisissez un autre côté ou une autre voisine.'); }
      return () => {
        const id = uid('r'), n = roomsOf(S.lvl).length + 1;
        const R = { x: r.x, y: r.y, w: r.w, d: r.d, id, lvl: S.lvl, rk: r.rk, dr: r.dr, fe: r.fe, n: 'Pièce ' + n, type: 'autre', ...newCond(), notes: '', floor: '', ph: newPh() };
        S.sel = id; S.v = { k: 'room', id };
        held(() => commit('', () => put('rooms', R)));
        // l'épaisseur du mur, dans la même annulation
        const h = hist[hist.length - 1], v = t && murCommun(C.rooms[id]); if (v && Math.abs(v.t - t) > 5e-4) { held(() => poserMur(v, t)); if (hist[hist.length - 2] === h) h.push(...hist.pop()); }
        reveal([C.rooms[id]]);
        askRoom(id);
      };
    },
  });
}

/* ---------- Portes, fenêtres, murs et escaliers par dimensions (audit passe 4, Q24) ---------- */
const curRoom = (rs) => (rs.find((r) => r.id === (S.v.k === 'open' ? S.oview : S.sel)) || (S.v.k === 'open' && C.openings[S.v.id] ? rs.find((r) => onWall(C.openings[S.v.id], r)) : null) || rs[rs.length - 1]).id;
/** Pas de pièce : on commence par là. */
const needRoom = (rs) => { if (rs.length) return false; toast('Commencez par une pièce : les murs viennent avec elle', false); openDim(); return true; };

/** Porte ou fenêtre : pièce, mur, modèle, largeur et distance au coin. */
export function openOpening(t = 'door') {
  const rs = inRooms(); if (needRoom(rs)) return;
  const kind = t === 'win' ? S.lastWin : S.lastDoor; let W = [], auto = true;
  const free = (r, w) => !opens(r.lvl).some((o) => o.dir === w.dir && Math.abs((w.dir === 'h' ? o.y : o.x) - w.line) < .2 && (w.dir === 'h' ? o.x : o.y) > w.a0 && (w.dir === 'h' ? o.x : o.y) < w.a1);
  const walls = (f) => {
    const r = C.rooms[f.r.value], K = OK[f.k.value]; W = wallChoices(r);
    // porte : d'abord un mur vers une voisine ; fenêtre : une façade ; si possible sans ouverture
    const good = (w) => (K.ext || ['entree', 'garage'].includes(f.k.value) ? !w.nb.length : !!w.nb.length) * 2 + free(r, w), best = W.reduce((a, w, i) => good(w) > good(W[a]) ? i : a, 0);
    f.m.innerHTML = W.map((w, i) => `<option value="${i}"${i === best ? ' selected' : ''}>${esc(w.n)}</option>`).join('');
    from(f);
  };
  const from = (f) => { f.querySelector('[data-from]').textContent = W[+f.m.value]?.dir === 'v' ? 'du haut' : 'de gauche'; };
  dimDialog({
    title: t === 'win' ? 'Poser une fenêtre par ses dimensions' : 'Poser une porte par ses dimensions', ok: 'Poser',
    fields: `<label>Pièce<select class="f" name="r">${roomOpts(rs, curRoom(rs))}</select></label>
     <label>Modèle<select class="f" name="k">${['door', 'win'].map((g) => `<optgroup label="${g === 'door' ? 'Portes' : 'Fenêtres et vitrages'}">${Object.entries(OK).filter(([, x]) => x.t === g).map(([k, x]) => `<option value="${k}"${k === kind ? ' selected' : ''}>${esc(x.n)}</option>`).join('')}</optgroup>`).join('')}</select></label>
     <label class="full">Mur<select class="f" name="m"></select></label>
     ${lenField('w', 'Largeur', '', `value="${toU(OK[kind].w)}"`)}
     <label><span>Distance au coin <span data-from></span> (${unit()})</span><input class="f" name="c" inputmode="decimal" autocomplete="off" placeholder="au milieu"></label>`,
    init: (f) => {
      walls(f); f.r.onchange = () => walls(f); f.m.onchange = () => from(f); f.w.oninput = () => (auto = false);
      f.k.onchange = () => { if (auto) f.w.value = toU(OK[f.k.value].w); walls(f); };
    },
    submit: (f, bad) => {
      const m = W[+f.m.value]; if (!m) return bad(f.m, 'Cette pièce n\'a pas de mur droit où poser une ouverture.');
      const L = r3(m.a1 - m.a0), w = readLen(f.w, 'Largeur', .3, Math.min(L, 10), bad); if (w == null) return false;
      const c = readLen(f.c, 'Distance au coin', 0, r3(L - w), bad, r3((L - w) / 2)); if (c == null) return false;
      const at = r3(m.a0 + c + w / 2), o = { kind: f.k.value, dir: m.dir, x: m.dir === 'h' ? at : r3(m.line), y: m.dir === 'h' ? r3(m.line) : at, w, side: m.side };
      const no = whyNot({ ...o, lvl: S.lvl, h: OK[o.kind].h, sill: OK[o.kind].s, ph: newPh() }); if (no) return bad(/Déjà/.test(no) ? f.c : f.k, no);
      return () => { S[OK[o.kind].t === 'win' ? 'lastWin' : 'lastDoor'] = o.kind; addOpen(o); focusPlan(); };
    },
  });
}

/** Le plus long passage à l'intérieur de la pièce, sur la ligne x (dir v) ou y (dir h) = c : [début, fin], ou null. */
export function across(r, dir, c) {
  const X = axSides(r).filter((s) => s.dir !== dir && c > s.a0 && c < s.a1).map((s) => s.line).sort((a, b) => a - b); let best = null;
  for (let i = 0; i + 1 < X.length; i += 2) if (!best || X[i + 1] - X[i] > best[1] - best[0]) best = [X[i], X[i + 1]];
  return best;
}
/** Cloison ou mur porteur dans une pièce : sens, distance au mur, longueur. */
export function openWall() {
  const rs = inRooms(); if (needRoom(rs)) return;
  const names = (f) => { const v = f.s.value === 'v'; f.querySelector('[data-from]').textContent = v ? 'de gauche' : 'du haut'; [...f.b.options].forEach((o, i) => (o.textContent = v ? ['du mur du haut', 'du mur du bas'][i] : ['du mur de gauche', 'du mur de droite'][i])); };
  dimDialog({
    title: 'Tracer un mur par ses dimensions', ok: 'Tracer le mur',
    fields: `<label>Pièce<select class="f" name="r">${roomOpts(rs, curRoom(rs))}</select></label>
     <label>Type<select class="f" name="k">${Object.entries(WT).map(([k, w]) => `<option value="${k}"${k === (S.wallKind || 'cloison') ? ' selected' : ''}>${w.n}</option>`).join('')}</select></label>
     <label>Sens sur le plan<select class="f" name="s"><option value="v">De haut en bas</option><option value="h">De gauche à droite</option></select></label>
     <label><span>Distance au mur <span data-from></span> (${unit()})</span><input class="f" name="c" inputmode="decimal" autocomplete="off" placeholder="au milieu"></label>
     <label>Longueur (${unit()})<input class="f" name="l" inputmode="decimal" autocomplete="off" placeholder="toute la pièce"></label>
     <label>En partant<select class="f" name="b"><option value="0"></option><option value="1"></option></select></label>`,
    init: (f) => { names(f); f.s.onchange = () => names(f); },
    submit: (f, bad) => {
      const r = C.rooms[f.r.value], v = f.s.value === 'v', q = netPts(r).map((p) => p[v ? 0 : 1]), o = Math.min(...q), t = wallT(f.k.value), L = r3(Math.max(...q) - o - t);
      // de la face du mur existant à celle du nouveau : ce qu'on mesure au mètre
      const c = readLen(f.c, 'Distance au mur', .1, r3(L - .1), bad, r3(L / 2)); if (c == null) return false;
      const ln = r3(o + c + t / 2), I = across(r, f.s.value, ln); if (!I) return bad(f.c, 'À cette distance, le mur ne traverse pas la pièce.');
      const M = r3(I[1] - I[0]), l = readLen(f.l, 'Longueur', .1, M, bad, M); if (l == null) return false;
      const a = f.b.value === '1' ? r3(I[1] - l) : I[0], b = r3(a + l), P = (t) => v ? [ln, t] : [t, ln];
      if (wallsOf(S.lvl).some((w) => segDist(P(a), w.a, w.b) < .02 && segDist(P(b), w.a, w.b) < .02)) return bad(f.c, 'Il y a déjà un mur à cet endroit.');
      return () => { S.wallKind = f.k.value; held(() => { V.wc = { a: P(a), s: P(a) }; addWall({ x: P(b)[0], y: P(b)[1], j: true }); endChain(); }); V.whov = null; toolsUI(); drawPlan(); focusPlan(); };
    },
  });
}

/** Escalier droit : sens de montée, largeur, longueur et place dans la pièce. */
export function openStair() {
  const rs = inRooms(); if (needRoom(rs)) return;
  const d = newStair({ x: 0, y: 0 });
  dimDialog({
    title: 'Poser un escalier par ses dimensions', ok: 'Poser l\'escalier',
    fields: `<label>Pièce<select class="f" name="r">${roomOpts(rs, curRoom(rs))}</select></label>
     <label>Sens de montée<select class="f" name="t"><option value="0">Vers la droite</option><option value="180">Vers la gauche</option><option value="270">Vers le haut du plan</option><option value="90">Vers le bas du plan</option></select></label>
     ${lenField('w', 'Largeur', '', `value="${toU(d.w)}"`)}${lenField('l', 'Longueur au sol', '', `value="${toU(d.l)}"`)}
     ${lenField('x', 'Distance au mur de gauche', '', 'value="0"')}${lenField('y', 'Distance au mur du haut', '', 'value="0"')}`,
    submit: (f, bad) => {
      const r = C.rooms[f.r.value], h = +f.t.value % 180 === 0, w = readLen(f.w, 'Largeur', .4, 3, bad); if (w == null) return false;
      const l = readLen(f.l, 'Longueur au sol', .5, 12, bad); if (l == null) return false;
      const W = h ? l : w, D = h ? w : l, fits = (n) => `La pièce fait ${toU(n).toLocaleString('fr-FR')} ${unit()} dans ce sens : l'escalier n'y tient pas.`;
      if (W > r.w + .0005) return bad(h ? f.l : f.w, fits(r.w)); if (D > r.d + .0005) return bad(h ? f.w : f.l, fits(r.d));
      const x = readLen(f.x, 'Distance au mur de gauche', 0, r3(r.w - W), bad, 0); if (x == null) return false;
      const y = readLen(f.y, 'Distance au mur du haut', 0, r3(r.d - D), bad, 0); if (y == null) return false;
      return () => {
        const id = uid('i'); S.hov = null; S.sel = null; S.selO = null; S.selW = null; S.v = { k: 'item', id };
        commit('Escalier posé', () => put('items', { ...d, w, l, rot: +f.t.value, x: r3(r.x + x + W / 2), y: r3(r.y + y + D / 2), id })); focusPlan();
      };
    },
  });
}
/** Fenêtre de saisie de l'outil choisi. */
export const POSE = { draw: openDim, door: () => openOpening('door'), win: () => openOpening('win'), wall: openWall, stair: openStair };
chargee(POSE);
