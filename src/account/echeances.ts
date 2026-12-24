// Ce qu'une maison demande de surveiller : retards et prochaine échéance (audit passe 4, Q44).
// Pour les maisons en ligne, la base fait le même calcul (house_summaries, migration 0010) : tests/maisons-sql.test.ts compare les deux.
import { end, pd } from '../app/state';
import { DAY, TODAY } from '../app/ref';

import type { Next, Watch } from './gate';

const valid = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;

export function watch(tasks: any[]): Required<Watch> {
  const dues: (Next & { o: number })[] = [];
  let late_pays = 0, late_amount = 0, late_tasks = 0;
  for (const t of tasks) {
    const title = t.t ?? null;
    if (valid(t.d)) {
      if (t.st !== 'done' && Math.round((TODAY - end(t)) / DAY) > 0) late_tasks++;
      if (t.st !== 'done' && t.st !== 'doing' && pd(t.d) >= TODAY) dues.push({ k: 'task', t: title, d: t.d, o: 0 });
    }
    for (const x of Array.isArray(t.pay) ? t.pay : []) {
      if (x.p || !valid(x.d)) continue;
      if (pd(x.d) < TODAY) { late_pays++; late_amount += +x.m || 0; }
      else dues.push({ k: 'pay', n: x.n || 'Paiement', t: title, m: +x.m || 0, d: x.d, o: 1 });
    }
  }
  dues.sort((a, b) => a.d.localeCompare(b.d) || a.o - b.o || (a.t ?? '').localeCompare(b.t ?? '') || (a.n ?? '').localeCompare(b.n ?? ''));
  const { o: _, ...next } = dues[0] ?? { o: 0 };
  return { late_pays, late_amount: Math.round(late_amount * 100) / 100, late_tasks, next: dues.length ? (next as Next) : null };
}
