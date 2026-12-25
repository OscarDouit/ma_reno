// @ts-nocheck
// Le plan du PDF suit celui de l'écran : murs d'un seul tenant, contour unique, cotes qui ne se chevauchent pas (retour d'Oscar du 25/12).
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { rang } from '../src/app/thick';
import { inPoly } from '../src/app/geom';
import { corps } from '../src/app/walls';
import { bords, emprises, hachures } from '../src/app/murs-pdf';
import { elevation } from '../src/app/elev';
import { FMT, pages, popt } from '../src/app/print';
const COLS = ['rooms', 'walls', 'openings', 'items', 'elec', 'plomb','levels','tasks','guides'];
/** Maison en L aux murs de 30, 60 et 99 cm, avec un mur qui dépasse à gauche sans fermer de pièce. */
const maison = () => {
  for (const k of COLS) C[k] = {};
  C.levels.l = { id: 'l', n: 'RDC', o: 0, h: 2.7, ext: .6, int: .1 }; S.lvl='l'; S.phase='projet';
  const P=(id,n,type,x,y,w,d)=>{C.rooms[id]={id,lvl:'l',n,type,x,y,w,d,rk:rang('l'),dr:1}};
  const W=(id,a,b,t,cal,k='porteur')=>{C.walls[id]={id,lvl:'l',a,b,k,t,...(cal==null?{}:{cal}),ph:'garde'}};
  P('e1','Entrée','entree',-2.4,-.18,2.1,6.65);P('cu','Cuisine','cuisine',-.3,0,5.77,6.47);P('e2','Entrée','entree',5.47,-.08,2.4,6.55);
  P('ch','Chambre','chambre',7.87,1.56,6.24,4.91);P('sb','Salle de bain','sdb',7.87,-2.03,6.24,3.59);
  W('i1',[-.3,-.6],[-.3,6.47],.6);W('i2',[5.47,-.6],[5.47,6.47],.6);W('i3',[7.87,1.56],[7.87,6.47],.99);W('i4',[7.87,1.56],[14.11,1.56],.6);
  W('f0',[-2.4,6.47],[-2.4,-.18],.3,-1);
  W('g1',[-6.6,6.47],[-2.4,6.47],.6,1);W('g2',[-6.6,1],[-6.6,6.47],.6,1);
  const O=(id,kind,dir,x,y,w,h,sill,side)=>{C.openings[id]={id,lvl:'l',kind,dir,x,y,w,h,sill,side,ph:'garde'}};
  O('o1','porte','h',6.55,6.47,.83,2.04,0,-1);O('o2','porte','v',7.87,5.8,.83,2.04,0,1);O('o3','fenetre','h',11.4,-2.03,.58,.75,.8,1);
};
/** Maison de L mètres hors tout sur 10, façades de 60, découpée en pièces de 1,8 à 5 m par des porteurs tracés jusqu'à la face extérieure. */
const longue = L => {
  maison(); for (const k of ['rooms', 'walls', 'openings']) C[k] = {};
  const X = [0], D = [4.4, 1.8, 5, 2.4], w = L - 1.2; for (let i = 0; X.at(-1) + D[i % 4] + .6 < w - 1.8; i++) X.push(X.at(-1) + D[i % 4]); X.push(w);
  for (let i = 1; i < X.length; i++) {
    C.rooms['r' + i] = { id: 'r' + i, lvl: 'l', n: i % 2 ? 'Salle à manger' : 'Entrée', type: 'autre', x: X[i - 1], y: 0, w: X[i] - X[i - 1], d: 8.8, rk: i, dr: 1 };
    if (i > 1) C.walls['m' + i] = { id: 'm' + i, lvl: 'l', a: [X[i - 1], 0], b: [X[i - 1], 9.4], k: 'porteur', t: .3, ph: 'garde' };
    const o = { lvl: 'l', dir: 'h', x: (X[i] + X[i - 1]) / 2, h: 2.04, ph: 'garde' }; C.openings['o' + i] = { ...o, id: 'o' + i, kind: 'porte', y: 8.8, w: .83, side: -1 }; C.openings['f' + i] = { ...o, id: 'f' + i, kind: 'fenetre', y: 0, w: 1, h: 1.15, sill: .95, side: 1 };
    if (i > 1) C.openings['p' + i] = { ...o, id: 'p' + i, kind: 'porte', dir: 'v', x: X[i - 1], y: 7.6, w: .83, side: i % 2 ? 1 : -1 };
  }
};
/** Textes du dessin sur fond blanc, en mm : [{ n, x0, y0, x1, y1 }]. */
const boites = s => { const k = +s.match(/scale\(([^)]+)\)/)[1]; return [...s.matchAll(/<rect x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)" fill="#fff"(?: transform="translate\(([^ ]+) ([^)]+)\)( rotate\(-90\))?")?\/><text[^>]*>([^<]+)</g)].map(m => { const [x, y, w, h] = m.slice(1, 5).map(Number), X = +(m[5] || 0), Y = +(m[6] || 0), b = m[7] ? [X + y, Y - x - w, X + y + h, Y - x] : [X + x, Y + y, X + x + w, Y + y + h]; return { n: m[8], x0: b[0] * k, y0: b[1] * k, x1: b[2] * k, y1: b[3] * k } }) };
/** Emprise des lignes, rectangles, contours et textes dessinés à l'échelle, en mm sur la feuille. */
const emprise = s => {
  const X = [], Y = [], D = new DOMParser().parseFromString(s, 'image/svg+xml');
  for (const g of D.querySelectorAll('g[transform*="scale"]')) {
    const [a, b, k] = g.getAttribute('transform').match(/-?[\d.]+(?:e-?\d+)?/g).map(Number), pt = (x, y) => { X.push(a + x * k); Y.push(b + y * k) }, v = (e, n) => +e.getAttribute(n);
    for (const e of g.querySelectorAll('line, rect, text, path')) {
      if (e.closest('defs')) continue; const t = e.getAttribute('transform')?.match(/translate\(([^ ]+) ([^)]+)\)( rotate\(-90\))?/), q = (x, y) => t ? t[3] ? pt(+t[1] + y, +t[2] - x) : pt(+t[1] + x, +t[2] + y) : pt(x, y);
      if (e.tagName === 'line') { q(v(e, 'x1'), v(e, 'y1')); q(v(e, 'x2'), v(e, 'y2')) } else if (e.tagName === 'rect') { q(v(e, 'x'), v(e, 'y')); q(v(e, 'x') + v(e, 'width'), v(e, 'y') + v(e, 'height')) }
      else if (e.tagName === 'text') { const w = e.textContent.length * .5 * v(e, 'font-size'), m = e.getAttribute('text-anchor') === 'middle' ? w / 2 : 0; q(v(e, 'x') - m, v(e, 'y')); q(v(e, 'x') + w - m, v(e, 'y')) }
      else if (!/[a-z]/.test(e.getAttribute('d')) && !/A/.test(e.getAttribute('d'))) { const n = e.getAttribute('d').match(/-?[\d.]+(?:e-?\d+)?/g).map(Number); for (let i = 0; i + 1 < n.length; i += 2) q(n[i], n[i + 1]) }
    }
  }
  return { x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y) };
};
const dans = (Q, x, y) => Q.some(q => inPoly(q, x, y));
const plan = o => pages({ ...popt(), elev: false, sect: true, situ: false, masse: false, ...o }).svgs[0];

describe('plan du PDF', () => {
  beforeEach(maison);
  it('occupe exactement les murs dessinés à l\'écran', () => {
    const { H, N } = emprises('l'), E = corps('l').map(o => o.q), faux = [];
    for (let x = -7.503; x < 15; x += .05) for (let y = -3.003; y < 8; y += .05) if (dans(E, x, y) !== dans([...H, ...N], x, y)) faux.push([x, y]);
    expect(faux).toEqual([]);
  });
  it('n\'a aucun trait ni couture dans l\'épaisseur des murs', () => {
    const { H } = emprises('l'), B = bords(H); expect(B.length).toBeGreaterThan(10);
    for (const [a, b] of B) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; expect(dans(H, m[0] + n[0] * .005, m[1] + n[1] * .005)).toBe(false); expect(dans(H, m[0] - n[0] * .005, m[1] - n[1] * .005)).toBe(true) }
  });
  it('a des hachures continues d\'un mur à l\'autre', () => {
    const Q = [[[0, 0], [2, 0], [2, 1], [0, 1]], [[2, 0], [4, 0], [4, 1], [2, 1]]], c = L => L.map(([a, b]) => `${a.map(v => v.toFixed(3))} ${b.map(v => v.toFixed(3))}`);
    expect(c(hachures(Q, .1))).toEqual(c(hachures([[[0, 0], [4, 0], [4, 1], [0, 1]]], .1)));
  });
  it('cote la largeur totale d\'une face extérieure à l\'autre, mur isolé compris', () => {
    const X = corps('l').flatMap(o => o.q.map(p => p[0])), t = (Math.max(...X) - Math.min(...X)).toFixed(2).replace('.', ',');
    expect(plan({ fmt: 'A3' }).split(`>${t}</text>`).length).toBe(3); // en haut et en bas
  });
  it('n\'a pas de textes qui se chevauchent, quelle que soit la taille de la maison', () => {
    for (const [m, L] of [[maison, 0], ...[4, 9, 14, 20, 26, 34, 48].map(L => [() => longue(L), L])]) for (const fmt of ['A3', 'A4']) for (const cutDir of ['x', 'y']) {
      m(); const B = boites(plan({ fmt, cutDir })), n = `${L} m, ${fmt}, coupe ${cutDir}`; expect(B.length, n).toBeGreaterThan(10);
      B.forEach((a, i) => B.slice(i + 1).forEach(b => expect(Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > .1 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > .1, `${n} : ${a.n} sur ${b.n}`).toBe(false)));
    }
  });
  it('garde plans, façades et coupe dans le cadre, à la plus grande échelle qui tient', () => {
    const E = [];
    for (const L of [4, 9, 14, 20, 26, 34, 48, 70]) for (const fmt of ['A3', 'A4']) for (const cutDir of ['x', 'y']) {
      longue(L); const F = FMT[fmt], P = pages({ ...popt(), situ: false, masse: false, fmt, cutDir }); if (fmt === 'A3' && cutDir === 'x') E.push(P.sc);
      expect(P.svgs.length).toBeGreaterThan(2);
      P.svgs.forEach((s, i) => { const n = `${L} m, ${fmt}, coupe ${cutDir}, planche ${i + 1}`, e = emprise(s); expect(e.x0, n).toBeGreaterThan(20.5); expect(e.y0, n).toBeGreaterThan(10.5); expect(e.x1, n).toBeLessThan(F.w - 10 - F.col - .5); expect(e.y1, n).toBeLessThan(F.h - 10.5) });
    }
    expect(E).toEqual([...E].sort((a, b) => a - b)); expect(E[0]).toBe(50); expect(E[4]).toBe(125); // 26 m : 1:125, plus 1:200
  });
  it('ne répète pas une cote déjà posée par l\'utilisateur', () => {
    const n = () => (plan({}).match(/>5,17<\/text>/g) || []).length; const avant = n(); C.levels.l.dims = [{ id: 'd', a: [0, 3], b: [5.17, 3], o: 0 }]; expect(n()).toBe(avant);
  });
  it('sur une façade, aucun trait vertical là où un mur intérieur la rencontre', () => {
    longue(26); const T = elevation('s', .01).svg.split('<rect ').filter(x => x.includes('fill="#fff"') && +x.match(/height="([^"]+)"/)[1] > 2.4); expect(T.length).toBe(1); expect(+T[0].match(/width="([^"]+)"/)[1]).toBeCloseTo(26, 1);
  });
});
