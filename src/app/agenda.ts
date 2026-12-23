/* « Ajouter à mon agenda » (audit passe 4, Q40) : un fichier .ics que lisent Google Agenda, Apple et Outlook.
   Journées entières, sans occuper la personne. L'identifiant suit la tâche : rouvrir un fichier plus récent la met à jour. */
import { finDe } from './enchainement';

export type Rdv = { id: string; titre: string; debut: string; /** premier jour qui n'en fait plus partie */ fin: string; detail?: string };

const echap = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
/** Lignes de 75 octets au plus, sans couper un caractère (RFC 5545). */
function plier(l: string): string {
  const out: string[] = []; let cur = '', n = 0;
  for (const c of l) {
    const o = new TextEncoder().encode(c).length;
    if (n + o > 75) { out.push(cur); cur = ' '; n = 1; }
    cur += c; n += o;
  }
  return [...out, cur].join('\r\n');
}
const jour = (s: string) => s.replace(/-/g, '');

export function ics(L: Rdv[], maison: string, now = new Date()): string {
  const st = now.toISOString().replace(/[-:]|\.\d+/g, ''), seq = Math.floor(now.getTime() / 60000);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ma Reno//Planning//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${echap(maison)}`,
    ...L.flatMap((x) => ['BEGIN:VEVENT', `UID:${x.id}@ma-reno`, `DTSTAMP:${st}`, `SEQUENCE:${seq}`, `DTSTART;VALUE=DATE:${jour(x.debut)}`, `DTEND;VALUE=DATE:${jour(x.fin)}`,
      `SUMMARY:${echap(x.titre)}`, ...(x.detail ? [`DESCRIPTION:${echap(x.detail)}`] : []), 'TRANSP:TRANSPARENT', 'END:VEVENT']),
    'END:VCALENDAR', ''].map(plier).join('\r\n');
}

type Tache = { id: string; t?: string; d: string; w: number; a?: string };
type Paiement = { id: string; n?: string; d: string; m: number };
export const rdvTache = (t: Tache, maison: string): Rdv => ({ id: t.id, titre: t.t || 'Tâche', debut: t.d, fin: finDe(t.d, +t.w || 1), detail: [t.a && `Artisan : ${t.a}`, maison].filter(Boolean).join('\n') });
/** montant : déjà mis en forme (« 3 500 € »). */
export const rdvPaiement = (t: Tache, x: Paiement, montant: string, maison: string): Rdv => {
  const [y, m, d] = x.d.split('-').map(Number), apres = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  return { id: `${t.id}-${x.id}`, titre: `Paiement prévu : ${x.n || 'Paiement'}, ${montant}`, debut: x.d, fin: apres, detail: [t.t, t.a && `Artisan : ${t.a}`, maison].filter(Boolean).join('\n') };
};
