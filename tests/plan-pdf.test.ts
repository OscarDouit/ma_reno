// @ts-nocheck
// Le plan du PDF suit celui de l'écran : murs d'un seul tenant, contour unique, cotes qui ne se chevauchent pas (retour d'Oscar du 25/12).
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { rang } from '../src/app/thick';
import { inPoly } from '../src/app/geom';
import { corps } from '../src/app/walls';
import { bords, emprises, hachures } from '../src/app/murs-pdf';
import { pages, popt } from '../src/app/print';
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
  it('n\'a pas de cotes qui se chevauchent, en A3 comme en A4', () => {
    for (const fmt of ['A3', 'A4']) for (const cutDir of ['x', 'y']) {
      const s = plan({ fmt, cutDir }), T = [...s.matchAll(/<rect x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)" fill="#fff"(?: transform="translate\(([^ ]+) ([^)]+)\) rotate\(-90\)")?\/><text[^>]*>([^<]+)</g)].map(m => { const [x, y, w, h] = m.slice(1, 5).map(Number); return m[5] ? { n: m[7], x: +m[5] + y, y: +m[6] - x - w, w: h, h: w } : { n: m[7], x, y, w, h } });
      expect(T.length).toBeGreaterThan(20);
      T.forEach((a, i) => T.slice(i + 1).forEach(b => expect(a.x < b.x + b.w - .02 && b.x < a.x + a.w - .02 && a.y < b.y + b.h - .02 && b.y < a.y + a.h - .02, `${fmt} ${cutDir} : ${a.n} sur ${b.n}`).toBe(false)));
    }
  });
});
