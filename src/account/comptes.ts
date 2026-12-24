// Administration : inviter et gérer les comptes. Chargé à part, seulement quand la page d'administration s'ouvre.
import { loaderHtml } from '../app/loader';
import { ago, apiInvite, esc, plural } from './gate';

export async function adminInvite(box: HTMLElement) {
  box.innerHTML = `<section class="hadm"><h2>Inviter quelqu'un</h2>
   <p class="note">Saisissez l'e-mail de la personne : elle reçoit un lien pour choisir son mot de passe et ouvrir son compte.</p>
   <form class="hinv" novalidate><input class="f" type="email" name="email" placeholder="adresse@exemple.fr" autocomplete="off" required><button class="b p" type="submit">Inviter</button></form>
   <p class="imsg" role="status" hidden></p>
   <div class="ulist" data-users><div class="uload">${loaderHtml('Chargement des comptes…')}</div></div></section>`;
  const form = box.querySelector<HTMLFormElement>('form')!, out = box.querySelector<HTMLElement>('.imsg')!;
  usersList(box.querySelector<HTMLElement>('[data-users]')!);
  const tell = (m: string, ok = false) => { out.textContent = m; out.classList.toggle('ok', ok); out.hidden = !m; };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const inp = form.email as HTMLInputElement, email = inp.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return tell('Cette adresse e-mail n\'est pas complète. Exemple : prenom@exemple.fr.');
    const btn = form.querySelector<HTMLButtonElement>('button')!;
    btn.disabled = true; btn.classList.add('wait'); tell('');
    const { status, data: r } = await apiInvite('POST', { email });
    btn.disabled = false; btn.classList.remove('wait');
    if (status === 200) { inp.value = ''; usersList(box.querySelector<HTMLElement>('[data-users]')!); return tell(`Invitation envoyée à ${email}.`, true); }
    tell(r?.code === 'exists' ? 'Un compte existe déjà avec cette adresse.' : r?.code === 'rate' ? "Trop d'e-mails envoyés : réessayez dans une heure." : r?.code === 'email' ? 'Cette adresse e-mail n\'est pas complète. Exemple : prenom@exemple.fr.' : status === 0 ? 'Pas de connexion internet. Réessayez une fois connecté.' : (console.warn('invitation', r?.message), "L'invitation n'est pas partie. Réessayez dans un instant."));
  };
}

type AdmUser = { id: string; email: string; name: string; admin: boolean; status: 'invited' | 'active' | 'suspended'; invited_at: string; last_sign_in_at: string | null; houses: number | null; shared: number | null };
let uQ = '', uF = '';
const STATUS = { invited: 'Invitation envoyée', active: 'Actif', suspended: 'Suspendu' };
const dateFr = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

/** Liste des comptes pour l'administrateur : renvoyer l'invitation, modifier, suspendre, supprimer. */
async function usersList(el: HTMLElement) {
  const { status, data } = await apiInvite('GET', undefined, '?users=1');
  if (status !== 200) { el.innerHTML = `<p class="imsg">Les comptes ne s'affichent pas. Vérifiez votre connexion, puis rechargez la page.</p>`; console.warn('comptes', data?.message); return; }
  const users: AdmUser[] = data.users ?? [];
  const row = (u: AdmUser) => `<div class="urow" data-uid="${u.id}">
    <span class="uav">${esc((u.name || u.email).charAt(0).toUpperCase())}</span>
    <div class="uinfo"><b>${esc(u.name || u.email)}</b>${u.name ? `<span class="umail">${esc(u.email)}</span>` : ''}
     <span class="umeta"><i class="ust ${u.status}">${u.admin ? 'Administrateur' : STATUS[u.status]}</i>
      invité le ${dateFr(u.invited_at)} · ${u.last_sign_in_at ? 'connecté ' + ago(u.last_sign_in_at) : 'jamais connecté'} · ${u.houses == null ? `<span title="${esc(data.houses_error ?? '')}">maisons inconnues</span>` : plural(u.houses, 'maison') + (u.shared ? `, ${u.shared} partagée${u.shared > 1 ? 's' : ''}` : '')}</span></div>
    <div class="uact">
     ${u.status === 'invited' ? '<button class="b s" data-u="resend">Renvoyer</button>' : u.status === 'suspended' && !u.admin ? '<button class="b s" data-u="restore">Réactiver</button>' : '<button class="b s" data-u="edit">Modifier</button>'}
     <details class="umore"><summary aria-label="Autres actions pour ${esc(u.email)}">⋯</summary><div class="umenu">
      ${u.status === 'invited' || u.status === 'suspended' ? '<button data-u="edit">Modifier</button>' : ''}
      ${u.admin || u.id === data.me ? '' : `${u.status === 'suspended' ? '' : '<button data-u="suspend">Suspendre</button>'}<button class="danger" data-u="delete">Supprimer…</button>`}
     </div></details>
    </div>
    <p class="imsg umsg" role="status" hidden></p></div>`;
  const cnt = (k: string) => users.filter((u) => u.status === k).length;
  el.innerHTML = `<div class="uhead"><h3>${plural(users.length, 'compte')}</h3>
   <input class="f usearch" type="search" placeholder="Rechercher un nom ou un e-mail" aria-label="Rechercher un compte" value="${esc(uQ)}">
   <div class="ufil" role="group" aria-label="Filtrer par statut">${[['', 'Tous', users.length], ['invited', 'Invitation envoyée', cnt('invited')], ['active', 'Actifs', cnt('active')], ['suspended', 'Suspendus', cnt('suspended')]].filter((x) => !x[0] || x[2]).map(([k, n, c]) => `<button class="ufb" data-ufil="${k}" aria-pressed="${uF === k}">${n} <small>${c}</small></button>`).join('')}</div></div>
   <div class="ulst">${users.map(row).join('')}</div><p class="note unone" hidden>Aucun compte ne correspond.</p>`;
  const apply = () => {
    const q = uQ.trim().toLowerCase();
    let n = 0;
    el.querySelectorAll<HTMLElement>('.urow').forEach((r) => {
      const u = users.find((x) => x.id === r.dataset.uid)!;
      const ok = (!uF || u.status === uF) && (!q || (u.email + ' ' + (u.name || '')).toLowerCase().includes(q));
      r.hidden = !ok; if (ok) n++;
    });
    el.querySelector<HTMLElement>('.unone')!.hidden = n > 0;
  };
  el.querySelector<HTMLInputElement>('.usearch')!.oninput = (e) => { uQ = (e.target as HTMLInputElement).value; apply(); };
  el.querySelectorAll<HTMLElement>('[data-ufil]').forEach((b) => (b.onclick = () => { uF = b.dataset.ufil!; el.querySelectorAll('[data-ufil]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); apply(); }));
  apply();
  const ERR: Record<string, string> = { exists: 'Cette adresse est déjà utilisée par un autre compte.', email: 'Cette adresse e-mail n\'est pas complète. Exemple : prenom@exemple.fr.', rate: "Trop d'e-mails envoyés : réessayez dans une heure.", self: "Ce compte est administrateur : il ne se modifie pas ici.", active: 'Ce compte est déjà actif.', notfound: "Ce compte n'existe plus." };
  const act = async (r: HTMLElement, body: object, okMsg: string) => {
    const msg = r.querySelector<HTMLElement>('.umsg')!;
    r.querySelectorAll('button').forEach((b) => (b.disabled = true));
    const { status: st, data: d } = await apiInvite('POST', body);
    if (st === 200) { await usersList(el); const m = el.querySelector<HTMLElement>(`[data-uid="${(body as any).id}"] .umsg`); if (m && okMsg) { m.textContent = okMsg; m.classList.add('ok'); m.hidden = false; } return; }
    r.querySelectorAll('button').forEach((b) => (b.disabled = false));
    msg.classList.remove('ok'); msg.hidden = false;
    msg.textContent = ERR[d?.code] ?? (st === 0 ? 'Pas de connexion internet. Réessayez une fois connecté.' : (console.warn('comptes', d?.message), 'Le compte n\'a pas changé. Réessayez dans un instant.'));
  };
  el.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-u]'), r = b?.closest<HTMLElement>('[data-uid]');
    if (!b || !r) return;
    const u = users.find((x) => x.id === r.dataset.uid)!, k = b.dataset.u;
    const act2 = r.querySelector<HTMLElement>('.uact')!;
    if (k === 'resend') return act(r, { action: 'resend', id: u.id }, `Invitation renvoyée à ${u.email}.`);
    if (k === 'suspend') return act(r, { action: 'suspend', id: u.id }, 'Compte suspendu : la personne ne peut plus se connecter.');
    if (k === 'restore') return act(r, { action: 'restore', id: u.id }, 'Compte réactivé.');
    if (k === 'delete') {
      act2.innerHTML = `<span class="uconf">Supprimer ce compte${u.houses == null ? ' et les maisons qu\'il a créées' : u.houses ? ` et ${u.houses > 1 ? `ses ${u.houses} maisons` : 'sa maison'}` : ''} ? C'est définitif.</span>
       <button class="b s danger" data-u="delete-ok">Supprimer</button><button class="glink" data-u="cancel">Annuler</button>`;
      return;
    }
    if (k === 'delete-ok') return act(r, { action: 'delete', id: u.id }, '');
    if (k === 'cancel') return usersList(el);
    if (k === 'edit') {
      r.querySelector('.uinfo')!.innerHTML = `<form class="uedit" novalidate>
        <label>Nom<input class="f" name="name" value="${esc(u.name)}" placeholder="Prénom Nom" maxlength="80"></label>
        <label>E-mail<input class="f" type="email" name="email" value="${esc(u.email)}" ${u.admin ? 'disabled' : ''}></label></form>`;
      act2.innerHTML = '<button class="b p s" data-u="save">Enregistrer</button><button class="glink" data-u="cancel">Annuler</button>';
      r.querySelector<HTMLInputElement>('[name=name]')!.focus();
      r.querySelector('form')!.onsubmit = (ev) => { ev.preventDefault(); r.querySelector<HTMLButtonElement>('[data-u=save]')!.click(); };
      return;
    }
    if (k === 'save') {
      const f = r.querySelector<HTMLFormElement>('form')!;
      const body: any = { action: 'update', id: u.id, name: (f.elements.namedItem('name') as HTMLInputElement).value };
      if (!u.admin) body.email = (f.elements.namedItem('email') as HTMLInputElement).value;
      return act(r, body, 'Modifications enregistrées.');
    }
  };
}
