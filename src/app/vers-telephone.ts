/* « Ouvrir sur mon téléphone » (audit passe 5, NT16) : un code à viser, qui ouvre au téléphone l'écran affiché ici.
   Chargé au premier usage, depuis le menu ⋯. */
import { mode } from '../account/session';
import { adresse, lire, morceaux } from './adresse';
import { copier } from './lien-tache';
import { ecran } from './noms-ecrans';
import { qrSvg } from './qr';
import { esc } from './state';

/** Adresse et nom de l'écran équivalent au téléphone. Ce qui ne s'y prépare pas (toiture, PDF…) mène à son onglet. */
export function cible(hash: string): { h: string; n: string } {
  const h = morceaux(hash) ? hash : adresse(), s = morceaux(h) ?? ['plan'], p = lire(s, true);
  if (p.v.k === 'pbig') return s[0] === 'planning' ? { h: '#planning', n: 'Calendrier' } : { h: '#plan', n: 'Plan' };
  return { h, n: p.visite ? 'Maison 3D' : ecran(p.v, p.mode) };
}
export function ouvrir(): void {
  if (mode?.kind !== 'house' || document.querySelector('dialog[open]')) return;
  const { h, n } = cible(location.hash), url = `${location.origin}${location.pathname}?m=${encodeURIComponent(mode.house)}${h}`;
  const d = document.createElement('dialog');
  d.className = 'raccourcis vtel'; d.setAttribute('aria-labelledby', 'vtel-t');
  d.innerHTML = `<div class="racch"><h2 id="vtel-t">Ouvrir sur mon téléphone</h2><button class="b s" data-vfin autofocus>Fermer</button></div>
  <p>Visez ce code avec l'appareil photo du téléphone : « ${esc(n)} » s'y ouvre.</p>
  <div class="pqrc" role="img" aria-label="Code QR vers cet écran">${qrSvg(url)}</div>
  <p class="note">Si le téléphone demande une connexion, utilisez le même compte : <b>${esc(mode.email)}</b>.</p>
  <button class="b w" data-vcop>Copier le lien</button><p class="note" role="status" data-vdit></p>`;
  // les touches tapées ici (Échap comprise) ne vont pas jusqu'au plan
  d.addEventListener('keydown', (e) => e.stopPropagation());
  d.addEventListener('click', async (e) => {
    e.stopPropagation();
    const c = e.target as Element;
    if (c === d || c.closest('[data-vfin]')) { d.close(); return; }
    const b = c.closest<HTMLElement>('[data-vcop]'); if (!b) return;
    const ok = await copier(url, d); b.focus();
    d.querySelector('[data-vdit]')!.textContent = ok ? 'Lien copié.' : 'Le lien n\'a pas pu être copié. Visez plutôt le code.';
  });
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}
