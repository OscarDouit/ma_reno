// @ts-nocheck
/* Ordinateur : les vues affichées en pleine page (Travaux et Budget, dessinés par travaux-lib.ts) et
   l'export du budget en tableur, depuis le menu de la maison. */
import { S, end, meta, pd, tasks } from './state';
import { LOTS, STL } from './ref';
import './planning-export'; // le calendrier en PDF et l'agenda, dans le même menu

export const WIDE_V = ['chantier', 'artisans', 'planning', 'budget', 'task', 'artisan', 'board', 'qty'];
// Une seule mise en page de Budget et Planning : ordinateur, iPad et fenêtre étroite ou zoomée (audit passe 2, N7 ; passe 4, Q25).
export const isWide = () => !S.phone;
/** La vue courante s'affiche-t-elle en pleine page ? */
export const widePage = (v = S.v) => isWide() && WIDE_V.includes(v.k);

// ------------------------------------------------------------------ export tableur
const cell = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s };
const num = n => (Math.round((+n || 0) * 100) / 100).toString().replace('.', ',');
export function exportCsv() {
  const T = tasks().sort((x, y) => pd(x.d) - pd(y.d)), rows = [['Tâche', 'Corps de métier', 'Artisan', 'Début', 'Fin', 'État', 'Prévu (€)', 'Payé (€)', 'Reste (€)', 'Paiement', 'Échéance', 'Montant (€)', 'Payé ?']];
  for (const t of T) {
    const base = [t.t, (LOTS[t.lot] || LOTS.autre).n, t.a || '', t.d || '', new Date(end(t)).toISOString().slice(0, 10), STL[t.st] || '', num(t.b), num(t.s), num((+t.b || 0) - (+t.s || 0))];
    const P = t.pay || [];
    if (!P.length) rows.push([...base, '', '', '', '']);
    P.forEach((x, i) => rows.push([...(i ? base.map(() => '') : base), x.n || '', x.d || '', num(x.m), x.p ? 'oui' : 'non']));
  }
  const csv = '\ufeff' + rows.map(r => r.map(cell).join(';')).join('\r\n'), name = (meta().name || 'ma-maison').replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase();
  const u = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), l = document.createElement('a');
  l.href = u; l.download = `${name}-budget.csv`; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000);
}
document.addEventListener('click', e => { if (e.target.closest?.('[data-csv]')) exportCsv() });
