// @ts-nocheck
/* Fiche du plan, dans la colonne de droite (refonte, étape 2) : les réglages de l'outil en main ou de l'élément choisi.
   Un choix par ligne, son logo à gauche, le choix en cours coché ; les réglages rares sous « Plus de réglages ».
   Petit écran et fenêtre basse : la même fiche, sous le plan.
   Chargé à la demande par menu.ts, pour ne pas alourdir le démarrage. */
import { $, C, S, axSides, esc, inRoom, isPoly, levels, lvlName, m2, mm, r3, rlabel, roomsOf, rpts, toU, unit, ust } from './state';
import { V } from './vars';
import { TYPES } from './ref';
import { NET } from './plomb';
import './entre-murs';
import { longueurs } from './cotes-mur';
import { OCOL, OGLZ, OK, OMAT, OSHUT, defCol, opGeo, opWhere, pushLeft, setDist, tailler, wallSide as coteMur } from './openings';
import { PMAT, PROF, SK, beamLen, beamW, beamWall, isStruct, onBearing, structName } from './struct';
import { stairOf } from './items';
import { WT, flipSide, mergeBtn, mursDesPieces, setWallT, sideKind, voisinesDe, wallSide, wallT, wlen } from './walls';
import { beamBtns, beamOverOf, issueBox, openWarn, sansHauteur } from './rules';
import { keepAsDemol, opPh, phase, pillL } from './phase';
import { area } from './derive';
import { CMB, PLAF, hsp, lowH } from './surfaces';
import { atticH, underRoof } from './roof';
import { mergeable } from './rooms';
import { overlaps, snapOut } from './overlap';
import { blocCote, brancherCote, questionCote } from './etirer';
import { champTip, tip } from './gloss';
import { netDims, solDroit, shellOf, thick } from './thick';
import { emptyLoops, loopNear } from './shell';
import { clearGuides, dimGeo, dimsOf, dropLastGuide, guidesOf } from './guides';
import { groupes } from './menu-groupe';
import { RO_OFF, unitPick } from './panels';
import { mark, refocus } from './focus';
import { prendreOutil, toolsUI } from './tools';
import { drawPlan, focusPlan } from './plan';
import { bas, defileur } from './zoom';
import { logo, tuile } from './logos';
import { base } from './forme';
import { coinsBloc, panOf, rectBloc } from './coins';
import { askLen, lenCheck } from './saisie';
import { pl } from './typo';
import { backTo } from './nav';
import { blocEcart, brancher, pastille } from './releve-placer';
import { blocEpaisseur, brancherEpaisseur, oublier } from './sens-mur';
import { tacheDOu, tachesDe } from './relier';
import { multi, multiBar, multiCount } from './select';
import { croquisEscalier, croquisForme, croquisMur, croquisOuverture, croquisPiece } from './croquis-menu';

// ------------------------------------------------------------------ présentation
/** Une ligne : logo sur sa pastille, nom, coche. `on` absent : une action, pas un choix. `ton` : couleur de la pastille, sinon celle de sa section. */
export const li = (attrs, dessin, nom, on, ton = '') => `<button type="button" class="fm-li"${ton ? ` data-ton="${ton}"` : ''} ${attrs}${on == null ? '' : ` aria-pressed="${!!on}"`}><i class="fm-lo" aria-hidden="true">${dessin}</i><span>${nom}</span></button>`;
/** Une section : un trait au-dessus, le même espace partout. `ton` : sa famille de couleur (position, type, sens, matiere, gris, rouge). */
export const sec = (h, ton = 'position') => h ? `<div class="fm-s" data-ton="${ton}">${h}</div>` : '';
const groupe = (nom, h, titre = true) => `<div class="fm-g" role="group" aria-label="${nom}">${titre ? `<b class="fm-gt">${nom}</b>` : ''}${h}</div>`;
/** Choix secondaires : tous visibles et repliés à chaque nouvelle sélection (demande d'Oscar), un seul bloc ouvert à la fois. */
let repli = '', vue = '';
const TONS = { usage: 'type', modele: 'type', profil: 'type', hprofil: 'type', poser: 'type', reglages: 'type', sens: 'sens', fini: 'matiere', reunir: 'matiere' };
/** Une rubrique repliée : sa valeur actuelle se lit à droite de son nom, ou dessous si la place manque. Ouverte, un filet relie ses lignes à son logo. */
const plier = (cle, dessin, nom, h, val = '') => `<details class="fm-d" data-ton="${TONS[cle] || 'position'}" data-fmd="${cle}"${repli === cle ? ' open' : ''}><summary><i class="fm-lo" aria-hidden="true">${dessin}</i><span><b>${nom}</b>${val ? `<small>${val}</small>` : ''}</span></summary><div class="fm-dc">${h}</div></details>`;
/** Les réglages rares d'un élément, repliés ensemble sous une seule ligne. */
const plus = (dit, h) => `<details class="fm-d fm-plus" data-ton="gris" data-fmd="plus"${plusOuvert ? ' open' : ''}><summary><i class="fm-lo" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg></i><span><b>Plus de réglages</b><small>${dit}</small></span></summary><div class="fm-dc">${h}</div></details>`;
const champ = (nom, attrs, v, u = unit()) => `<label>${nom}<span class="uin"><input class="f" type="number" inputmode="decimal" step="${ust()}" ${attrs} value="${v}"><i>${u}</i></span></label>`;
const champs = (...L) => `<div class="fg fm-f">${L.join('')}</div>`;
const note = (t) => `<p class="note">${t}</p>`;
const suppr = (attrs, nom) => li(attrs, logo('supprimer'), nom, undefined, 'rouge');
/** Après travaux, ce qui existe déjà ne s'efface pas : il est démoli, ou retiré. */
const oterEl = (x, attrs, nom, nomA = 'Retirer pendant les travaux') => (x ? keepAsDemol(x) : phase() === 'projet') ? li(attrs, logo('supprimer'), nomA) : suppr(attrs, nom);
const doubler = (attrs) => li(attrs, logo('dupliquer'), 'Dupliquer', undefined, 'gris');
/** Une valeur sur la même ligne que les choix : logo, nom aligné, petite case à droite. */
const ligne = (dessin, nom, attrs, titre, u = unit()) => `<label class="fm-v" title="${titre}"><i class="fm-lo" aria-hidden="true">${dessin}</i><span>${nom}</span><span class="uin"><input class="f" ${attrs}><i>${u}</i></span></label>`;
/** Longueur tapée pendant un tracé. */
const longueur = (attr, nom, v, ex, plus = '') => `<div class="fm-s fm-len" data-ton="position">${ligne(logo('cote'), nom, `${attr} type="text" inputmode="decimal" enterkeyhint="done" placeholder="${String(toU(ex)).replace('.', ',')}" autocomplete="off"`, v)}${plus}</div>`;

// ------------------------------------------------------------------ outils
const EPAIS = '<svg viewBox="0 0 36 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 3V21M23 3V21" stroke-width="2.4"/><path d="M2 12H9M6 9l3 3-3 3M34 12H27M30 9l-3 3 3 3"/></svg>';
const PENTE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11 12 5l9 6M5 20h14M5 11v9M19 11v9"/></svg>';
const ANGLE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 19H4L15 5"/><path d="M12 19a8 8 0 0 0-3.1-6.3"/></svg>';
function murs() {
  const sk = S.tool === 'struct' ? S.structKind || 'ipn' : '', wk = sk ? '' : S.wallKind || 'cloison';
  return { t: 'Tracer', logo: logo(sk || wk), h: (V.wc ? longueur('data-wlen', 'Longueur', 'Tapez la longueur du prochain trait, puis Entrée', 2.5, ligne(ANGLE, 'Angle <kbd>A</kbd>', `data-wang type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="libre" value="${V.wc.ang == null ? '' : String(V.wc.ang).replace('.', ',')}"`, 'Angle du prochain trait avec le mur d\'où il part ; vide : à main levée', '°') + li('data-wcote title="L\'épaisseur part de l\'autre côté de votre ligne"', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12H21" stroke-dasharray="3 3"/><path d="M12 8V3M9.5 5.5L12 3l2.5 2.5M12 16v5M9.5 18.5L12 21l2.5-2.5"/></svg>', 'Changer de côté <kbd>X</kbd>')) : '')
    + sec(groupe('Murs', Object.entries(WT).map(([k, w]) => li(`data-wkind="${k}"`, logo(k), w.n, wk === k)).join('')
      + (wk && !S.ro ? ligne(EPAIS, 'Épaisseur', `type="number" inputmode="decimal" step="${ust()}" min="${toU(.02)}" max="${toU(1.2)}" data-wthk="${wk}" value="${toU(r3(wallT(wk)))}"`, 'Retenue pour les prochains murs de ce type') : '')), 'type')
    + sec(groupe('Structure', Object.entries(SK).map(([k, x]) => li(`data-skind="${k}"`, logo(k), esc(x.n), sk === k)).join('')) + `<p class="fm-aide">${wk ? `Mur porteur ou cloison ${tip('porteur')}` : `Poutre et linteau ${tip('ipn')}`}</p>`, 'type') };
}
function mesurer() {
  const c = S.tool === 'cote', n = guidesOf(S.lvl).length, L = V.mt || V.ct;
  return { t: 'Mesurer', logo: logo(c ? 'cote' : 'metre'), h: (L ? longueur('data-mlen', c ? (V.ct?.b ? 'Écart de la ligne' : 'Longueur') : 'Distance', 'Tapez la valeur, puis Entrée', 1.2) : '')
    + sec(groupe('Je pose', li('data-fmoutil="metre"', logo('metre'), 'Un repère', !c) + li('data-fmoutil="cote"', logo('cote'), 'Une cote', c))
      + (V.mtLast && !L ? note(`Dernière distance : ${mm(V.mtLast)}`) : ''))
    + (n && !S.ro && !V.mt ? sec(groupe(`${n} repère${n > 1 ? 's' : ''}`, li('data-gundo', logo('retirer'), 'Retirer le dernier') + li('data-gclear', logo('effacer'), 'Tout effacer', undefined, 'rouge')), 'gris') : '') };
}
const modeles = (t, cur, attr) => Object.entries(OK).filter(([, x]) => x.t === t).map(([k, x]) => li(`${attr}="${k}"`, logo(k), esc(x.n), cur === k)).join('');
/** Hauteur d'une pièce, à côté de ses deux autres cotes. Sous la toiture, ou dehors, elle ne se règle pas ici. */
const hauteurDe = (r) => {
  if (r.type === 'exterieur' || underRoof(r)) return '';
  const h = champ(r.plaf ? 'Au faîtage' : 'Hauteur', `min="${toU(1)}" max="${toU(8)}" data-rf="hsp"${r.plaf ? '' : ' aria-label="Hauteur sous plafond"'}`, toU(hsp(r)));
  return r.plaf ? champTip('faitage', h) : h;
};
/** Croquis d'une pièce : ses cotes entre les murs, ou sa forme si elle est libre. */
const vueDe = (r) => !base(r) && !solDroit(r) ? croquisForme(r, hauteurDe(r)) : croquisPiece(r, champ('Largeur', `min="${toU(.5)}" data-rf="w" aria-label="Largeur"`, toU(netDims(r).w)), champ('Profondeur', `min="${toU(.5)}" data-rf="d" aria-label="Profondeur"`, toU(netDims(r).d)), hauteurDe(r));
const poserDe = (r) => r.type === 'exterieur' ? '' : plier('poser', logo('porte'), 'Porte ou fenêtre', li('data-picktool="door"', logo('porte'), 'Poser une porte') + li('data-picktool="win"', logo('fenetre'), 'Poser une fenêtre') + li('data-kbpose="door"', logo('porteDim'), 'Porte par dimensions') + li('data-kbpose="win"', logo('fenetreDim'), 'Fenêtre par dimensions'), 'Au clic ou par dimensions');
function outil() {
  const t = S.tool;
  if (t === 'metre' || t === 'cote') return S.ro && t === 'cote' ? null : mesurer();
  if (S.ro) return null;
  if (t === 'wall' || t === 'struct') return murs();
  if (t === 'draw') {
    // on enchaîne les pièces : l'essentiel sur la dernière, pour laisser la place de dessiner la suivante ; rien tant que la barre d'après tracé (#rqpop) le demande
    const r = !$('#rqpop') && S.v.k === 'room' && C.rooms[S.v.id];
    return { t: r ? esc(r.n) : 'Pièce', piece: r, logo: tuile(r && TYPES[r.type] ? r.type : 'autre'), h: (r ? vueDe(r) : '') + sec((r ? poserDe(r) : '') + li('data-dimroom', logo('dimensions'), r ? 'Pièce suivante par dimensions' : 'Taper ses dimensions'), 'type') };
  }
  if (t !== 'door' && t !== 'win') return null;
  const k = t === 'door' ? S.lastDoor : S.lastWin;
  return { t: t === 'win' ? 'Fenêtre' : k === 'passage' ? 'Passage' : 'Porte', logo: logo(k), h: sec(groupe('Modèle à poser', modeles(t, k, 'data-okpick'), false), 'type') + sec(li(`data-kbpose="${t}"`, logo('dimensions'), 'Placer par dimensions')) };
}

// ------------------------------------------------------------------ pièce
const dessus = (r) => { const L = levels(), [x, y] = rlabel(r); for (const l of L.slice(L.findIndex((q) => q.id === r.lvl) + 1)) for (const q of roomsOf(l.id)) if (q.type !== 'exterieur' && inRoom(q, x, y)) return q; return null; };
/** Forme du plafond, un choix par ligne, avec ce qui ne se règle que là. */
function plafond(r) {
  if (r.type === 'exterieur') return '';
  const num = (nom, k, v, a, b, x = '') => champ(nom, `min="${toU(a)}" max="${toU(b)}" data-rf="${k}"${x}`, v === '' ? '' : toU(v));
  const lignes = (k, o, cur, dessin) => Object.entries(o).map(([v, n]) => li(`data-fset="rf:${k}:${v}"${S.ro ? ' disabled' : ''}`, dessin(v), esc(n), v === cur)).join('');
  const cmb = r.type === 'combles' ? groupe('Combles', lignes('cmb', CMB, r.cmb || 'non', () => tuile('combles'))) : '', muret = r.lo != null && r.lo !== '' ? +r.lo : atticH(C.levels[r.lvl]) ?? .8;
  if (underRoof(r)) return champs(num('Hauteur du muret', 'lo', muret, 0, 3), num('Plafond plat à', 'plafH', +r.plafH > 0 ? +r.plafH : '', 1, 8, ' placeholder="aucun"')) + cmb
    + note('Le reste vient du plan de toiture : modifiez la pente ou la base du toit.');
  const o = r.plaf && dessus(r);
  return lignes('plaf', PLAF, r.plaf || '', (v) => v ? PENTE : logo('hauteur')) + (r.plaf ? champs(champTip('rampant', num('Au pied du rampant', 'lo', lowH(r), 0, 8))) : '') + cmb
    + (o ? `<p class="note warn">« ${esc(o.n)} » est juste au-dessus : des rampants ici sont inhabituels. Choisissez « Plat » si c'est une erreur.</p>` : '');
}
/** Épaisseur de tous les murs d'une pièce, ou de plusieurs, d'un coup. */
export function mursPiece(rs) {
  const L = mursDesPieces(rs); if (!L.length) return '';
  const E = L.filter((q) => q.out), I = L.filter((q) => !q.out), V2 = voisinesDe(rs).map((r) => `« ${esc(r.n)} »`);
  const un = (nom, k, M) => { const v = new Set(M.map((q) => Math.round(q.t * 1000))), n = v.size === 1; return champ(nom, `min="${toU(.02)}" max="${toU(1.2)}" data-rmur="${k}"${n ? '' : ' placeholder="Variable"'}`, n ? toU([...v][0] / 1000) : ''); };
  const T = L.map((q) => q.t), t0 = Math.min(...T), t1 = Math.max(...T);
  return plier('murs', logo('epaisseur'), 'Murs', champs(un('Tous les murs', 'tous', L), ...(E.length && I.length ? [un('Murs de façade', 'ext', E), un('Murs intérieurs', 'int', I)] : []))
    + note(V2.length ? `Un mur commun change aussi pour ${V2.length > 3 ? V2.length + ' pièces voisines' : V2.length > 1 ? V2.slice(0, -1).join(', ') + ' et ' + V2.at(-1) : V2[0]}.` : 'Les façades s\'épaississent vers l\'extérieur.')
    + (S.ro ? '' : li('data-rmurs', logo('plusieurs'), 'Choisir ces murs')), (t1 - t0 < .001 ? mm(t0) : `${toU(t0)} à ${mm(t1)}`).replace(/\./g, ','));
}
function piece(r) {
  const ov = r.okOver || S.ro ? [] : overlaps(r), h = plafond(r), T = TYPES[r.type] ? r.type : 'autre';
  const col = ov.length && snapOut(r), M = S.ro ? [] : mergeable(r);
  return { t: esc(r.n), piece: r, logo: tuile(T), h:
    issueBox('room', r.id) + (ov.length ? `<div class="banner ovwarn" role="alert"><b>Chevauche ${esc([...new Set(ov.map((z) => z.o.n))].join(', '))}</b> : la surface et le dossier comptent deux fois la zone commune.${col ? li(`data-ovfix="${esc(r.id)}"`, logo('gauche'), `Coller contre ${esc(ov[0].o.n)}`) : ''}${li(`data-ovkeep="${esc(r.id)}"`, logo('voir'), "C'est voulu (mezzanine…)")}</div>` : '')
    + vueDe(r)
    + (!base(r) && !solDroit(r) ? sec(note(`Forme libre, ${m2(area(r))}. Glissez-la pour la déplacer.`) + rectBloc(r, { li, note }, logo('rectangle'))) : '')
    // tout se suit dans une seule liste : le type est au logo du titre, les cotes sont au-dessus
    + sec((h ? plier('plafond', PENTE, 'Plafond', h, underRoof(r) ? 'Sous le toit' : r.plaf ? 'Rampants' : 'Plat') : '')
      + mursPiece([r])
      + plus('Position, coin…', plier('position', logo('position'), 'Position', note("Du coin haut gauche de la pièce à l'origine du plan.") + champs(champ('Depuis la gauche', 'data-rf="x"', toU(r.x)), champ('Depuis le haut', 'data-rf="y"', toU(r.y))), `${toU(r.x)} et ${mm(r.y)}`.replace(/\./g, ','))
      + coinsBloc(r, { li, plier, champ, champs, note })
      + (S.ro ? '' : plier('accoler', logo('autre'), 'Accoler une pièce', [['w', 'gauche', 'À gauche', 'Accoler à gauche'], ['n', 'haut', 'Au-dessus', 'Accoler au-dessus'], ['s', 'bas', 'En dessous', 'Accoler en dessous'], ['e', 'droite', 'À droite', 'Accoler à droite']].map(([k, d, n, a]) => li(`data-adj="${k}" aria-label="${a}"`, logo(d), n)).join(''), 'Un côté')
        + (M.length === 1 ? li(`data-rmerge="${esc(M[0].id)}" title="Les deux ne font plus qu'une. « ${esc(r.n)} » garde son nom."`, logo('reunir'), `Fusionner avec ${esc(M[0].n || 'la pièce voisine')}`, undefined, 'matiere')
          : M.length ? plier('reunir', logo('reunir'), 'Fusionner', M.map((o) => li(`data-rmerge="${esc(o.id)}"`, tuile(o.type), esc(o.n || 'Pièce'))).join('') + note(`Les deux ne font plus qu'une. « ${esc(r.n)} » garde son nom.`), `${M.length} voisines`) : ''))))
    + sec(`<div class="fm-2">${doubler(`data-dup="${esc(r.id)}"`)}${oterEl(r, `data-rdel="${esc(r.id)}"`, 'Supprimer', 'Démolir')}</div>`) };
}

// ------------------------------------------------------------------ porte, fenêtre
const maj = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const teinte = (nom, k, cur, sans) => pillL(nom, 'fset', [[`of:${k}:`, sans], ...OCOL.map(([c, n, h]) => [`of:${k}:${c}`, n + (/^\d/.test(c) ? ' · RAL ' + c : ''), h])], `of:${k}:${cur || ''}`);
function ouverture(o) {
  const K = OK[o.kind] || OK.porte, G = opGeo(o, S.oview), vitre = K.t === 'win' && K.s > 0 || K.sym === 'glass' || +o.sill > 0, bm = beamOverOf(o), ro = S.ro;
  const F = (nom, k, v, m = '') => champ(nom, `${m === '' ? '' : `min="${m}" `}data-of="${k}"`, v === '' ? '' : toU(v)), P = (nom, k, opts, cur) => pillL(nom, 'fset', opts.map(([v, n]) => [`of:${k}:${v}`, n]), `of:${k}:${cur}`);
  const rs = G ? G.rooms : [], vers = (s) => { const r = rs.find((x) => coteMur(o, x).n === s); return r ? r.n : rs.length ? "l'extérieur" : s > 0 ? 'un côté' : "l'autre côté"; }, glisse = K.sym === 'slide' || K.sym === 'pocket', g = pushLeft(o);
  const sens = (K.swing ? groupe(glisse ? 'Coulisse côté' : "S'ouvre vers", [1, -1].map((s) => li(`data-oside="${s}"`, logo(s > 0 ? 'haut' : 'bas'), esc(vers(s)), (o.side || 1) === s)).join('')) : '')
    + (glisse ? groupe('Se range', ["D'un côté", "De l'autre"].map((n, i) => li(`data-ohinge="${i}"`, logo(i ? 'droite' : 'gauche'), n, +!!o.hinge === i)).join('')) : '')
    + (K.door && K.hinge ? groupe('Gonds', li('data-opush="l" title="En poussant la porte, ses gonds sont à votre gauche."', logo('gauche'), 'Poussant gauche', g) + li('data-opush="r" title="En poussant la porte, ses gonds sont à votre droite."', logo('droite'), 'Poussant droit', !g)) : '');
  const nomP = bm && (bm.p === 'beton' ? 'le linteau' : bm.p === 'bois' ? 'la poutre' : "l'IPN");
  const fini = K.bare ? '' : `<div class="fm-p">${pillL('Menuiserie' + tip('menuiserie'), 'fset', Object.entries(OMAT).map(([k, v]) => ['of:mat:' + k, v]), 'of:mat:' + (o.mat || ''))}${K.glass ? P('Vitrage', 'glz', Object.entries(OGLZ), o.glz || '') : ''}
    ${K.glass && !['verriere', 'baie', 'oeil'].includes(o.kind) ? P('Petits bois' + tip('petitsbois'), 'pb', [['0', 'Aucun'], ['1', '1 traverse'], ['2', '2 traverses'], ['3', '3 traverses']], String(+o.pb || 0)) : ''}
    ${K.ext ? P('Volets', 'shut', Object.entries(OSHUT), o.shut || '') : ''}${teinte('Teinte', 'col', o.col, `Selon le matériau (${(OCOL.find((x) => x[0] === defCol(o)) || [])[1]})`)}
    ${K.ext && ['battants', 'persiennes', 'roulants'].includes(o.shut) ? teinte('Teinte des volets', 'colV', o.colV, 'Comme la menuiserie') : ''}</div>`;
  // gauche et droite, haut et bas : ce qu'on voit à l'écran
  const [g0, g1, l0, l1, c0, c1] = o.dir === 'v' ? ['Au-dessus', 'En dessous', 'haut', 'bas', 'Caler en haut', 'Caler en bas'] : ['À gauche', 'À droite', 'gauche', 'droite', 'Caler à gauche', 'Caler à droite'];
  return { t: esc(K.n), logo: logo(o.kind), h: issueBox('open', o.id)
    + croquisOuverture(o, G, { w: F('Largeur', 'w', o.w, toU(.3)), h: F('Hauteur', 'h', sansHauteur(o) ? '' : o.h, toU(.3)), sill: vitre ? champTip('allege', F('Allège', 'sill', o.sill || 0, 0)) : '', l: G ? F(g0, 'dl', G.dL, 0) : F('Position', 'pos', o.dir === 'h' ? o.x : o.y), r: G ? F(g1, 'dr', G.dR, 0) : '' },
      G && !G.r ? G.m0 && G.m1 ? 'Entre les deux murs voisins' : G.m0 || G.m1 ? 'Du mur voisin au bout de ce mur' : "D'un bout à l'autre du mur" : '')
    + (G ? sec((ro ? '' : `<div class="fm-ct"><button type="button" data-ocorner="l" aria-label="${c0}" title="${c0}">${logo(l0)}</button><button type="button" data-ocenter>Centrer</button><button type="button" data-ocorner="r" aria-label="${c1}" title="${c1}">${logo(l1)}</button></div>`)
      + (G.other ? li(`data-oview="${esc(G.other.id)}"`, logo('voir'), G.r ? `Mesurer côté ${esc(G.other.n)}` : "Mesurer de l'autre côté") : '')) : '')
    + plier('modele', logo(o.kind), 'Changer de modèle', groupe('Portes', modeles('door', o.kind, 'data-okind')) + groupe('Fenêtres et vitrages', modeles('win', o.kind, 'data-okind')) + (o.kind === 'galandage' ? `<p class="fm-aide">Porte à galandage ${tip('galandage')}</p>` : K.t === 'win' ? `<p class="fm-aide">Vantail ${tip('vantail')}</p>` : ''), esc(K.n))
    + (sens ? plier('sens', logo('sens'), "Sens d'ouverture", sens, [K.swing && esc(maj(vers(o.side || 1))), K.door && K.hinge && `poussant ${g ? 'gauche' : 'droit'}`].filter(Boolean).join(', ')) : '')
    + (fini ? plier('fini', logo('finition'), 'Matière, vitrage, teinte', fini, o.mat ? esc(OMAT[o.mat] || o.mat) : 'Menuiserie non précisée') : '')
    + sec(bm ? li(`data-iview="${esc(bm.id)}"`, logo('linteau'), `Voir ${nomP}`) + (ro ? '' : li(`data-idel="${esc(bm.id)}"`, logo('effacer'), `Supprimer ${nomP}`, undefined, 'rouge')) : '')
    + sec(!bm && !ro && opPh(o) === 'neuf' && (onBearing(o) || openWarn(o)) && !issueBox('open', o.id).includes('data-ipnover') ? beamBtns(o.id, 'b s') : '')
    + sec(doubler(`data-odup="${esc(o.id)}"`) + oterEl(o, `data-odel="${esc(o.id)}"`, `Supprimer ${K.cat === 'passage' ? 'ce passage' : K.bare ? 'cette ouverture' : K.t === 'door' ? 'cette porte' : 'cette fenêtre'}`)) };
}

// ------------------------------------------------------------------ murs, structure, escalier, cotes
const autres = () => S.ro ? '' : li('data-mpick', logo('plusieurs'), "Choisir d'autres murs");
const types = (attr, cur) => groupe('Type', Object.entries(WT).map(([k, w]) => li(`${attr}="${k}"`, logo(k), w.n, k === cur)).join(''), false);
/** Une épaisseur tapée, sinon un écart à placer, passe devant : ses réponses en entier, les réglages du mur (h, puis h2) repliés dessous. */
const ecartPuis = (v, k, t, h, h2) => { const q = blocEpaisseur(), b = q || blocEcart(v, li); return q || b.includes('data-ecr="non"') ? b + plier('reglages', logo(k), 'Type et réglages du mur', h + h2, `${WT[k].n}, ${mm(t)}`) : b + h + h2; };
/** Une seule longueur si aucun mur ne tourne à ses bouts ; sinon celle entre les murs et celle murs compris, comme sur le plan. */
const longs = (v, a, b) => { const l = longueurs(v); return Math.abs(l.total - l.dedans) < .002 ? [champ('Longueur', a, toU(l.dedans))] : [champ('Intérieur', a, toU(l.dedans)), champ('Total', b, toU(l.total))] };
function mur(w) {
  const k = w.k === 'porteur' ? 'porteur' : 'cloison', c = wallSide(w), t = +w.t || WT[k].t;
  return { t: WT[k].n, logo: logo(k), h: ecartPuis(S.v, k, t, croquisMur({ ...w, t }, champ('Épaisseur', `min="${toU(.02)}" max="${toU(1.2)}" data-wf="t"`, toU(t)), longs(w, `min="${toU(.01)}" data-wf="len"`, `min="${toU(.01)}" data-wf="tot"`), !!c?.out) + sec(types('data-wk', k), 'type'),
    sec(autres() + (c && !S.ro ? li('data-wdef', logo('epaisseur'), "Remettre l'épaisseur du niveau") : '') + oterEl(w, `data-wdel="${esc(w.id)}"`, 'Supprimer ce mur', 'Démolir ce mur'))) };
}
function coteDePiece(v) {
  const k = sideKind(v), seul = v.out && !v.rids.some((id) => C.rooms[id]), m = [(v.a[0] + v.b[0]) / 2, (v.a[1] + v.b[1]) / 2], b = seul ? loopNear(v.lvl, m) : -1;
  return { t: v.out ? 'Mur de façade' : 'Mur intérieur', logo: logo(k), h: ecartPuis(v, k, v.t, croquisMur(v, champ('Épaisseur', `min="${toU(.02)}" max="${toU(1.2)}" data-sf="t"`, toU(v.t)), panOf(v) ? [champ('Longueur du biais', S.ro ? 'disabled' : 'data-panl min="0"', toU(wlen(v)))] : longs(v, 'disabled', 'disabled'), v.out) + sec(types('data-sk', k), 'type'),
    sec((b >= 0 && !S.ro && emptyLoops(v.lvl).some(([, i]) => i === b) ? note("Ces façades n'entourent plus aucune pièce.") + suppr(`data-shdel="${m[0]},${m[1]}"`, 'Supprimer ces façades') : '') + autres() + mergeBtn(v, { li, note, logo }) + (S.ro || !v.rids.length ? '' : oterEl(null, 'data-sdel', 'Supprimer ce mur', 'Démolir ce mur')))) };
}
const FL = { 270: ['haut', 'Vers le haut du plan'], 0: ['droite', 'Vers la droite'], 90: ['bas', 'Vers le bas du plan'], 180: ['gauche', 'Vers la gauche'] };
function element(s) {
  if (!isStruct(s)) {
    const g = stairOf(s);
    return { t: 'Escalier', logo: logo('escalier'), h: croquisEscalier(s, champ('Largeur', `min="${toU(.4)}" max="${toU(3)}" data-if="w"`, toU(g.fw)), champ('Longueur au sol', `min="${toU(.5)}" max="${toU(12)}" data-if="l"`, toU(g.L)))
      + sec(groupe('Sens de montée', [270, 0, 90, 180].map((r) => li(`data-irot="${r}"`, logo(FL[r][0]), FL[r][1], g.rot === r)).join('')), 'sens') + sec(oterEl(s, `data-idel="${esc(s.id)}"`, 'Supprimer cet escalier')) };
  }
  if (s.kind === 'poteau') return { t: esc(structName(s)), logo: logo('poteau'), h: issueBox('item', s.id) + sec(groupe('Matériau', Object.entries(PMAT).map(([k, x]) => li(`data-fset="sf:p:${k}"`, logo(k), x.n, k === s.p)).join('')), 'type')
    + sec(champs(champ('Section', `min="${toU(.05)}" max="${toU(1)}" data-sf="c"`, toU(+s.c || .2)))) + sec(oterEl(s, `data-idel="${esc(s.id)}"`, 'Supprimer ce poteau')) };
  const P = PROF[s.p] || PROF.IPN, B = beamWall(s), droit = B && (Math.abs(B.ux) < .05 || Math.abs(B.uy) < .05);
  return { t: esc(structName(s)), logo: logo(s.p) || logo('poutre'), h: issueBox('item', s.id) + sec(note(`Longueur ${mm(beamLen(s))} · largeur ${Math.round(beamW(s) * 1000)} mm`)
    + champs(champ('Longueur', `min="${toU(.2)}" max="${toU(20)}" data-sf="len"`, toU(beamLen(s))), P.metal ? '' : `<label>Largeur<span class="uin"><input class="f" type="number" step="10" min="40" max="600" inputmode="numeric" data-sf="bw" value="${+s.bw || P.bw}"><i>mm</i></span></label>`))
    + plier('profil', logo(s.p) || logo('poutre'), 'Profil', Object.entries(PROF).map(([k, x]) => li(`data-sprof="${k}"`, logo(k) || logo('IPN'), esc(x.n), k === s.p)).join(''), esc(P.n))
    + plier('hprofil', logo('hauteur'), 'Hauteur', P.sizes.map((h) => li(`data-fset="sf:sz:${h}"`, '', `${h} mm`, h === (+s.sz || 200))).join(''), `${+s.sz || 200} mm`)
    + sec(B && B.wt && !B.under.length && !S.ro && droit ? li('data-sopen', logo('passage'), 'Ouvrir le mur sous la poutre') + note(`Crée un passage de ${mm(Math.max(.5, B.L - .4))} entre les appuis.`) : '')
    + sec(B && B.under.length ? groupe('Sous la poutre', B.under.map((u) => li(`data-osel="${esc(u.o.id)}"`, logo(u.o.kind), `${esc(OK[u.o.kind]?.n || 'Ouverture')} · ${mm(+u.o.w || .8)}`)).join('')) : '')
    + sec(oterEl(s, `data-idel="${esc(s.id)}"`, 'Supprimer cette poutre')) };
}
function annotation(v) {
  const d = v.g === 'd' && dimsOf(v.lvl).find((x) => x.id === v.id), g = v.g === 'g' && guidesOf(v.lvl).find((x) => x.id === v.id);
  return d || g ? { t: d ? `Cote de ${mm(dimGeo(d).L)}` : 'Repère', logo: logo(d ? 'cote' : 'metre'), h: S.ro ? sec(note('Lecture seule')) : sec(d ? blocCote(d, { ligne, note }) : '') + sec(d && questionCote(d) ? '' : suppr('data-annotdel', `Supprimer ${d ? 'cette cote' : 'ce repère'}`)) } : null;
}

// ------------------------------------------------------------------ niveau
let niveau = false;
function duNiveau() {
  const L = levels(), cl = C.levels[S.lvl]; if (!cl) return null;
  const e = (nom, k, v, a, b) => champ(nom, `min="${toU(a)}" max="${toU(b)}" data-lf="${k}" data-id="${esc(cl.id)}"`, toU(v));
  return { t: 'Murs et niveaux', logo: logo('niveaux'), ferme: 1, h: sec(groupe(`Épaisseurs de « ${esc(cl.n)} »`, champs(e('Façades', 'ext', thick(cl).ext, .05, 1.2), e('Murs intérieurs', 'int', thick(cl).int, .03, .6)) + note("Les façades partent vers l'extérieur : dessinez vos pièces avec leurs mesures intérieures.")))
    + sec(groupe('Hauteur des niveaux', `<div class="fg fm-f">${L.slice().reverse().map((l) => champ(esc(l.n), `min="${toU(1.5)}" max="${toU(6)}" data-lf="h" data-id="${esc(l.id)}"`, toU(l.h))).join('')}</div>`))
    + sec(shellOf(cl.id).length && !S.ro ? groupe('Façades fixes', note('Supprimer ou redessiner les pièces ne les déplace pas.') + li('data-shclear', logo(roomsOf(cl.id).length ? 'reunir' : 'supprimer'), roomsOf(cl.id).length ? 'Les faire suivre aux pièces' : 'Supprimer ces façades')) : '')
    + sec(unitPick()) };
}

// ------------------------------------------------------------------ quel contenu ?
const cleVue = () => { const v = S.v || {}; return ['room', 'open', 'wall', 'side', 'item', 'annot', 'multi'].includes(v.k) ? `${v.k}:${v.id || v.a + '' + v.b}` : ''; };
let pris = { t: '', v: '' }; // outil en main, et élément choisi quand on l'a pris
function choisi() {
  const v = S.v, f = V.fiche?.({ li, sec, note, logo, tuile }); if (f) return f;
  if (v.k === 'room') return C.rooms[v.id] && piece(C.rooms[v.id]);
  if (v.k === 'open') return C.openings[v.id] && ouverture(C.openings[v.id]);
  if (v.k === 'wall') return C.walls[v.id] && mur(C.walls[v.id]);
  if (v.k === 'side') return coteDePiece(v);
  if (v.k === 'item') return C.items?.[v.id] && element(C.items[v.id]);
  if (v.k === 'annot') return annotation(v);
  const q = v.k === 'multi' && blocEpaisseur(), g = v.k === 'multi' && groupes(li, plier, groupe, sec), h = q ? q + plier('reglages', logo('plusieurs'), 'Réglages de la sélection', g, 'Type, état, épaisseur') : g; return h ? { t: pl(multiCount(multi()), 'élément'), logo: logo('plusieurs'), h } : null;
}
function contenu() {
  if (S.mode !== 'plan' || S.phone || S.walk || !S.ready || !levels().length || NET() || S.roofEd || $('#app').classList.contains('dos')) return null;
  const v = cleVue(); if (pris.t !== S.tool) pris = { t: S.tool, v };
  if (v || S.tool !== 'select' || S.v.k !== 'home') niveau = false; // une autre fiche s'ouvre : elle prend la place
  // l'élément qu'on vient de poser se règle tout de suite ; l'outil repris repasse devant
  const m = V.wc || V.sc || V.mt || V.ct || pris.v === v || S.tool === 'draw' && S.v.k === 'room' ? outil() : null;
  if (m) return m;
  const c = v && choisi(); return c ? { ...c, choisi: 1 } : outil() || niveau && duNiveau() || null;
}

// ------------------------------------------------------------------ dessin
/* Une seule fiche : « Dessin », les réglages d'ici, et « Travaux », ce que montre le volet (panels.ts). Elle s'ouvre toujours sur « Dessin »,
   sauf quand on vient d'une tâche. `data-cote` de #sheet dit au style ce qui se voit : dessin, travaux, ou deux (rien à séparer). */
const E = $('#fmenu'), F = $('#sheet');
let dernier = '', cle = '', cote = 'dessin', plusOuvert = false, typesOuverts = false;
/** Le titre d'une pièce se règle sur place : son logo ouvre la liste des types, son nom est un champ. */
const titrePiece = (r, dessin) => `<button type="button" class="fm-ty" data-fmtypes aria-expanded="${typesOuverts}" aria-label="Type de pièce : ${esc((TYPES[r.type] || TYPES.autre).n)}" title="Changer le type de pièce"${S.ro ? ' disabled' : ''}><i class="fm-lo" aria-hidden="true">${dessin}</i></button><h2 class="vh">${esc(r.n)}</h2><label class="fm-titre"><input class="f" id="r-n" data-rf="n" value="${esc(r.n)}" aria-label="Nom de la pièce" title="Changer le nom" autocomplete="off"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19ZM14 7l3 3"/></svg></label><span class="fm-m2">${m2(area(r))}</span>`;
const typesDe = (r) => `<div class="fm-d fm-types" role="group" aria-label="Type de pièce"><div class="fm-dc">${Object.entries(TYPES).map(([k, t]) => li(`data-fset="rf:type:${k}"`, tuile(k), esc(t.n), k === (TYPES[r.type] ? r.type : 'autre'))).join('')}</div></div>`;
const petit = (d) => `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const DEUX = ['room', 'open', 'wall', 'side', 'item'];
/** Ce qui est choisi se règle-t-il aussi côté travaux ? */
const aTravaux = () => DEUX.includes(S.v.k) && !(S.v.k === 'item' && !isStruct(C.items?.[S.v.id] || {}));
/** Ouvre la fiche sur l'une de ses deux parties. */
export function partie(c) { cote = c; dessiner(true); }
/** `force` : le panneau vient de se redessiner, les valeurs des champs sont à reprendre. */
export function dessiner(force = false) {
  // valeur en cours de frappe, ou focus en route vers le champ suivant : on dessine avec le panneau, juste après (settle)
  if (!force && !E.hidden && (V.chg || V.typing && E.contains(V.typing))) { V.sheetDirty = true; return; }
  pastille();
  const cv = `${S.tool}|${cleVue()}`; if (cv !== vue) { vue = cv; repli = ''; plusOuvert = typesOuverts = false; cote = S.v.k === 'room' && tacheDOu() ? 'travaux' : 'dessin'; oublier(); }
  const m = contenu(), avait = E.contains(document.activeElement);
  if (!m) { delete F.dataset.cote; if (!E.hidden) { E.hidden = true; E.innerHTML = dernier = cle = ''; if (avait && S.mode === 'plan') focusPlan(); } return; }
  const c = `${S.tool}|${cleVue()}|${m.t}`, seg = !m.seul && (m.choisi || S.v.k === 'room' && S.tool === 'draw') && aTravaux(), n = seg && S.v.k === 'room' ? tachesDe(S.v.id).length : 0;
  F.dataset.cote = seg ? cote : m.choisi && !m.seul ? 'deux' : 'dessin';
  const retour = m.choisi ? multiBar() : '', b = (k, t) => `<button type="button" data-partie="${k}" aria-pressed="${cote === k}">${t}</button>`;
  const h = `<div class="fm-h">${m.piece ? titrePiece(m.piece, m.logo) : `<i class="fm-lo" aria-hidden="true">${m.logo}</i><h2>${m.t}</h2>`}<button type="button" class="fm-b" data-fmferme aria-label="${m.choisi || m.ferme ? 'Fermer' : 'Poser l\'outil'}" title="${m.choisi || m.ferme ? 'Fermer (Échap)' : 'Poser l\'outil (Échap)'}">${petit('M4 4l10 10M14 4L4 14')}</button>${m.piece && typesOuverts ? typesDe(m.piece) : ''}${seg ? `<div class="fm-seg" role="group" aria-label="Partie de la fiche">${b('dessin', 'Dessin')}${b('travaux', n ? `Travaux (${n})` : 'Travaux')}</div>` : ''}</div>${retour}<div class="fm-c">${m.h}</div>`;
  const meme = c === cle; cle = c;
  if (E.hidden || h !== dernier || force || E.querySelector('.fm-len')) {
    const k = avait ? mark(E, document.activeElement) : null, y = defileur().scrollTop;
    E.hidden = false; E.setAttribute('aria-label', 'Réglages de dessin'); E.innerHTML = dernier = h;
    if (S.ro) for (const e of E.querySelectorAll(`.fm-c input,.fm-c select,${RO_OFF}`)) if (!e.matches('[data-mlen]')) e.disabled = true;
    if (!meme && !bas()) F.scrollTop = 0; else if (meme && defileur().scrollTop !== y) defileur().scrollTop = y;
    refocus(E, k, meme);
  }
}

// ------------------------------------------------------------------ clics
E.addEventListener('toggle', (e) => {
  const k = e.target.dataset?.fmd; if (!k) return;
  if (k === 'plus') { plusOuvert = e.target.open; return; }
  if (e.target.open) { for (const d of E.querySelectorAll('.fm-d[open]:not(.fm-plus)')) if (d !== e.target) d.open = false; repli = k; } else if (repli === k) repli = ''; else return;
  if (e.target.open) e.target.scrollIntoView({ block: 'nearest' });
}, true);
/** La croix : l'outil se pose, ou l'élément n'est plus choisi. */
function fermer() {
  if (niveau && !cleVue()) { niveau = false; dessiner(); focusPlan(); return; }
  if (S.tool !== 'select') { prendreOutil('select'); focusPlan(); if (S.v.k !== 'room') return; }
  backTo();
}
E.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.partie) { partie(d.partie); F.scrollTop = 0; return; }
  if (d.fmtypes !== undefined) { typesOuverts = !typesOuverts; if (typesOuverts) F.scrollTop = 0; dessiner(true); return; }
  if (d.fset?.startsWith('rf:type:')) { typesOuverts = false; if (b.getAttribute('aria-pressed') === 'true') dessiner(true); return; }
  if (d.fmferme !== undefined) { fermer(); return; }
  if (d.wcote !== undefined) { flipSide(); if (e.detail) focusPlan(); return; }
  if (d.wkind) { S.wallKind = d.wkind; if (S.tool !== 'wall') prendreOutil('wall'); }
  else if (d.skind) { if (S.tool !== 'struct') prendreOutil('struct'); }
  else if (d.fmoutil) prendreOutil(d.fmoutil);
  else if (d.okpick) { if (OK[d.okpick].t === 'door') S.lastDoor = d.okpick; else S.lastWin = d.okpick; }
  else if (d.gclear !== undefined) { clearGuides(); return; }
  else if (d.gundo !== undefined) { dropLastGuide(); return; }
  else return;
  toolsUI(); drawPlan();
  // un modèle choisi à la souris ou au doigt rend la main au plan ; au clavier, le focus reste sur la ligne
  if (e.detail) focusPlan();
});
document.addEventListener('click', (e) => {
  if (!e.target.closest?.('[data-nivset]')) return;
  if (S.tool !== 'select') prendreOutil('select');
  S.sel = S.selO = S.selW = S.multi = null; S.v = { k: 'home' }; niveau = true; S.tmenu = null; S.lvlOpen = false;
  void import('./panels').then((p) => { p.renderAll(); E.querySelector('input')?.focus(); });
});
// épaisseur des prochains murs : prise en compte dès l'aperçu, retenue pour la fois suivante
E.addEventListener('change', (e) => {
  const k = e.target.dataset?.wthk; if (!k) return; e.stopPropagation();
  const v = askLen(e.target, 'Épaisseur', .02, 1.2); if (v === null) return;
  setWallT(k, v); if (!V.wc) V.whov = null; drawPlan();
});
E.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset?.wthk) { e.preventDefault(); e.stopPropagation(); e.target.blur(); if (!document.getElementById('ferr')) focusPlan(); } });
// largeur et distances d'une ouverture : les unes suivent les autres dès la frappe, avant même d'enregistrer
function suivre(el) {
  const k = el.dataset?.of, o = S.v.k === 'open' && C.openings[S.v.id]; if (!o || !['w', 'dl', 'dr'].includes(k) || !el.isConnected) return;
  const g = opGeo(o, S.oview); if (!g) return; const L = Math.max(0, r3(g.a1 - g.a0));
  const r = k === 'w' ? lenCheck(el.value, '', .3, Math.max(.3, L)) : lenCheck(el.value, '', 0, Math.max(0, r3(L - g.w)));
  // valeur incomplète ou impossible : les mesures enregistrées
  const n = opGeo(r.txt ? o : k === 'w' ? tailler(o, 'w', r.v, g) : setDist(o, g, k === 'dl' ? 'l' : 'r', r.v), S.oview);
  if (n) for (const [c, v] of [['w', n.w], ['dl', n.dL], ['dr', n.dR]]) { const x = c !== k && E.querySelector(`[data-of="${c}"]`); if (x) x.value = toU(v); }
}
E.addEventListener('input', (e) => suivre(e.target));
E.addEventListener('change', (e) => { const el = e.target; if (el.dataset?.of) setTimeout(() => suivre(el), 0); }); // valeur refusée : les autres reviennent aussi
brancher(E); brancherCote(E);
brancherEpaisseur(E);
// la barre d'après tracé vient ou s'en va : elle donne les mesures à la place de la fiche
new MutationObserver((L) => { if (L.some((m) => [...m.addedNodes, ...m.removedNodes].some((n) => n.id === 'rqpop'))) dessiner(); }).observe(document.body, { childList: true });
E.addEventListener('pointerdown', () => { V.sheetPress = true; }, true);
E.addEventListener('focusout', () => setTimeout(() => import('./panels').then((p) => p.settle()), 0));
E.setAttribute('role', 'region');
E.setAttribute('aria-label', lvlName(S.lvl) ? 'Réglages de dessin' : 'Réglages');
