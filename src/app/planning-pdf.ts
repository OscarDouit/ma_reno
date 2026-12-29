/* Planning en PDF (audit passe 4, Q40) : toujours une seule page, en A4, ou en A3 quand les tâches sont nombreuses.
   Sans montant : il se donne à un artisan ou à un client. Chargé au clic par planning-export.ts. */
import type { jsPDF } from 'jspdf';
import { LOTS, TODAY } from './ref';
import { end, fd, pd } from './state';
import { stateTxt, lateDays } from './etat';

type Doc = jsPDF;
/** Les polices standard d'un PDF n'ont ni espaces fines, ni œ, ni flèches. */
const net = (s: unknown) => String(s ?? '').replace(/[\u202f\u00a0]/g, ' ').replace(/œ/g, 'oe').replace(/Œ/g, 'OE').replace(/[’‘]/g, '\'').replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[^\x20-\x7e\u00a1-\u00ff]/g, '');
const rgb = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const vers = (c: number[], cible: number, k: number) => c.map((v) => Math.round(v + (cible - v) * k)) as [number, number, number];
const maj = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function ecrirePlanning(PDF: new (o: object) => Doc, taches: any[], maison: string): Doc {
  const T = taches.filter((t) => t.d).sort((a, b) => pd(a.d) - pd(b.d));
  const G = Object.keys(LOTS).map((k) => ({ L: (LOTS as any)[k], t: T.filter((x) => (LOTS as any)[x.lot] ? x.lot === k : k === 'autre') })).filter((g) => g.t.length).sort((a, b) => pd(a.t[0].d) - pd(b.t[0].d));
  const n = T.length + G.length, A3 = n > 36, W = A3 ? 420 : 297, H = A3 ? 297 : 210, M = 12, X1 = W - M, haut = 41, bas = H - 17;
  const doc = new PDF({ orientation: 'landscape', unit: 'mm', format: A3 ? 'a3' : 'a4', compress: true });
  const ecris = (s: unknown, x: number, y: number, pt: number, o: { b?: boolean; c?: number; w?: number } = {}) => {
    doc.setFont('helvetica', o.b ? 'bold' : 'normal').setFontSize(pt).setTextColor(o.c ?? 30);
    let t = net(s); if (o.w) for (let c = t; doc.getTextWidth(t) > o.w && c;) { c = c.slice(0, -1); t = c.trimEnd() + '...'; }
    doc.text(t, x, y); return doc.getTextWidth(t);
  };
  const an = { day: 'numeric', month: 'long', year: 'numeric' } as const, der = Math.max(...T.map(end));
  ecris(`${maison} : calendrier des travaux`, M, 19, 17, { b: true, w: X1 - M });
  ecris(`Du ${fd(pd(T[0].d), an)} au ${fd(der, an)} · ${T.length} tâche${T.length > 1 ? 's' : ''}`, M, 26, 10, { c: 90 });
  const ed = net(`Édité le ${fd(TODAY, an)}`); doc.text(ed, X1 - doc.getTextWidth(ed), 26);

  // colonnes : intitulé, artisan, dates, état, puis la frise en mois entiers
  const k = A3 ? 1.35 : 1, c1 = M + 62 * k, c2 = c1 + 34 * k, c3 = c2 + 31 * k, g0 = c3 + 27 * k, gw = X1 - g0;
  const d0 = new Date(pd(T[0].d)), d1 = new Date(der); const a = +new Date(d0.getFullYear(), d0.getMonth(), 1), b = +new Date(d1.getFullYear(), d1.getMonth() + 1, 1);
  const px = (t: number) => g0 + (t - a) / (b - a) * gw, h = Math.min(7.5, (bas - haut) / n), pt = Math.min(8.5, h * 1.75), pied = haut + n * h;
  for (const [s, x] of [['Tâche', M], ['Artisan', c1], ['Dates', c2], ['État', c3]] as const) ecris(s, x, haut - 2.2, 8, { b: true, c: 90 });
  const mois: number[] = []; for (const m = new Date(a); +m < b; m.setMonth(m.getMonth() + 1)) mois.push(+m);
  doc.setLineWidth(.15);
  mois.forEach((m, i) => {
    const x = px(m), large = px(mois[i + 1] ?? b) - x, dt = new Date(m), nom = maj(new Date(m).toLocaleDateString('fr-FR', { month: 'short' }));
    doc.setDrawColor(215).line(x, haut - 6, x, pied);
    ecris(large > 9 ? nom : nom[0], x + 1, haut - 2.2, large > 9 ? 8 : 6, { b: true, c: 90, w: Math.max(2, large) });
    if (!i || !dt.getMonth()) ecris(dt.getFullYear(), x + 1, haut - 6.6, 7.5, { c: 90 });
  });
  doc.line(X1, haut - 6, X1, pied).setDrawColor(120).line(M, haut, X1, haut);

  let y = haut;
  for (const g of G) {
    const c = rgb(g.L.c), fonce = vers(c, 0, .45);
    doc.setFillColor(c[0], c[1], c[2]).roundedRect(M, y + h * .3, 2.6, h * .45, .5, .5, 'F'); ecris(g.L.n, M + 4, y + h * .68, pt, { b: true, c: 70 }); y += h;
    for (const t of g.t) {
      const base = y + h * .66, f = { day: 'numeric', month: 'short' } as const, retard = lateDays(t) > 0;
      ecris(t.t || 'Tâche', M, base, pt, { w: c1 - M - 2 }); ecris(t.a, c1, base, pt, { w: c2 - c1 - 2, c: 70 });
      ecris(`${fd(pd(t.d), f)} - ${fd(end(t), f)}`, c2, base, pt, { w: c3 - c2 - 1 }); ecris(retard ? `Retard : ${lateDays(t)} j` : stateTxt(t), c3, base, pt, { b: retard, w: g0 - c3 - 1 });
      const x = px(pd(t.d)), w = Math.max(.8, px(end(t)) - x), r = Math.min(1, w / 2, h * .28);
      doc.setFillColor(...(t.st === 'done' ? vers(c, 0, 0) : vers(c, 255, t.st === 'doing' ? .35 : .75))).setDrawColor(...(retard ? [190, 20, 20] as [number, number, number] : fonce)).setLineWidth(retard ? .5 : .25).roundedRect(x, y + h * .2, w, h * .6, r, r, 'FD');
      y += h; doc.setDrawColor(232).setLineWidth(.12).line(M, y, X1, y);
    }
  }
  if (TODAY >= a && TODAY < b) { doc.setDrawColor(230, 80, 20).setLineWidth(.5).line(px(TODAY), haut - 1, px(TODAY), pied); }
  // légende
  let x = M; const ly = H - 9;
  for (const [s, v] of [['À faire', .75], ['En cours', .35], ['Terminée', 0]] as const) { doc.setFillColor(...vers([110, 110, 110], 255, v)).setDrawColor(70).setLineWidth(.25).roundedRect(x, ly - 2.6, 7, 3.2, .8, .8, 'FD'); x += 8.5 + ecris(s, x + 8.5, ly, 8) + 6; }
  doc.setDrawColor(190, 20, 20).setLineWidth(.5).roundedRect(x, ly - 2.6, 7, 3.2, .8, .8, 'S'); x += 8.5 + ecris('En retard', x + 8.5, ly, 8) + 6;
  doc.setDrawColor(230, 80, 20).line(x, ly - 3, x, ly + .8); ecris('Aujourd\'hui', x + 2, ly, 8);
  doc.setProperties({ title: `${maison} — calendrier des travaux`, creator: 'Ma Réno' });
  return doc;
}
