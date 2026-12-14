// Écrans de compte : connexion, choix ou création de la maison, invitations, membres.
// Ils s'affichent par-dessus l'application, qui attend le choix (session.ready) pour charger.
import './account.css';
import * as idb from '../platform/idb';
import { sb } from '../platform/supabase';
import { choose, mode, pref, ROLES, type Role } from './session';

type House = { id: string; name: string; role: Role };
const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const logo = `<svg width="40" height="40" viewBox="0 0 28 28" aria-hidden="true"><path d="M3 13 14 4l11 9v12H3z" fill="var(--ink)"/><rect x="11" y="16" width="6" height="9" fill="var(--acc)"/></svg>`;

let root: HTMLElement | null = null;
function show(html: string, opts: { closable?: boolean } = {}) {
  if (!root) {
    root = document.createElement('div');
    root.className = 'gate';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    document.body.append(root);
  }
  root.innerHTML = `<div class="gcard">${opts.closable ? '<button class="gx" data-close aria-label="Fermer">×</button>' : ''}${html}</div>`;
  root.querySelector<HTMLElement>('[autofocus]')?.focus();
  return root;
}
function hide() {
  root?.remove();
  root = null;
}
const $ = <T extends HTMLElement = HTMLElement>(s: string) => root!.querySelector<T>(s)!;
function say(msg: string, ok = false) {
  const el = root?.querySelector<HTMLElement>('.gmsg');
  if (el) {
    el.textContent = msg;
    el.classList.toggle('ok', ok);
    el.hidden = !msg;
  }
}
function busy(btn: HTMLButtonElement | null, on: boolean) {
  root?.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.disabled = on));
  if (btn) btn.classList.toggle('wait', on);
}

function authError(e: any): string {
  const m = String(e?.message ?? e ?? '');
  const st = e?.status;
  if (/invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
  if (/email not confirmed/i.test(m)) return "Confirmez d'abord votre adresse avec le lien reçu par e-mail.";
  if (/already registered|already exists/i.test(m)) return 'Un compte existe déjà avec cet e-mail : connectez-vous.';
  if (/password/i.test(m) && /(short|least|weak|characters)/i.test(m)) return 'Mot de passe trop faible : au moins 8 caractères.';
  if (st === 429 || /rate limit|too many/i.test(m)) return 'Trop de tentatives : réessayez dans quelques minutes.';
  if (/invalid.*email|email.*invalid/i.test(m)) return 'Adresse e-mail invalide.';
  if (/fetch|network/i.test(m)) return 'Pas de connexion internet.';
  return 'Une erreur est survenue : ' + m;
}

// ------------------------------------------------------------------ démarrage
export async function start() {
  const qs = new URLSearchParams(location.search);
  const inv = qs.get('invite');
  if (inv) {
    pref.invite = inv;
    qs.delete('invite');
    history.replaceState(null, '', location.pathname + (qs.size ? '?' + qs : '') + location.hash);
  }
  if (!sb) return choose({ kind: 'local' });

  const { data } = await sb.auth.getSession();
  const session = data.session;
  if (!session) {
    if (pref.local && !pref.invite) return choose({ kind: 'local' });
    return loginScreen();
  }
  return afterLogin(session.user.email ?? '');
}

async function afterLogin(email: string) {
  pref.local = false;
  show(`<p class="kick">Ouverture…</p>`);
  const code = pref.invite;
  if (code) {
    pref.invite = null;
    const { data, error } = await sb!.rpc('join_house', { invite_code: code });
    if (error) {
      housesScreen(email, "Cette invitation n'est plus valable : demandez un nouveau lien.");
      return;
    }
    pref.house = data as string;
  }
  let houses: House[];
  try {
    houses = await myHouses();
  } catch {
    // Hors ligne : on rouvre la dernière maison avec la copie de l'appareil.
    const last = pref.house, cached = last && JSON.parse(localStorage.getItem('mareno.last') || 'null');
    if (cached && cached.id === last) return open(cached, email);
    show(`<p class="kick">Pas de connexion</p><h1>Impossible de charger vos maisons</h1><p class="lead">Vérifiez votre connexion internet puis réessayez.</p><button class="b p w" data-retry>Réessayer</button>`);
    $('[data-retry]').onclick = () => afterLogin(email);
    return;
  }
  const cur = houses.find((h) => h.id === pref.house) ?? (houses.length === 1 ? houses[0] : null);
  if (cur) return open(cur, email);
  if (!houses.length) return createScreen(email, true);
  housesScreen(email);
}

function open(h: House, email: string) {
  pref.house = h.id;
  localStorage.setItem('mareno.last', JSON.stringify(h));
  hide();
  choose({ kind: 'house', house: h.id, name: h.name, role: h.role, email });
}

async function myHouses(): Promise<House[]> {
  const uid = (await sb!.auth.getUser()).data.user?.id;
  const { data, error } = await sb!.from('members').select('role, houses(id,name)').eq('user_id', uid!);
  if (error) throw error;
  return (data ?? [])
    .map((r: any) => ({ id: r.houses?.id, name: r.houses?.name, role: r.role }))
    .filter((h) => h.id)
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

// ------------------------------------------------------------------ connexion
async function loginScreen(view: 'login' | 'signup' = 'login') {
  let invite = '';
  if (pref.invite) {
    const { data } = await sb!.rpc('invite_info', { invite_code: pref.invite });
    const i = Array.isArray(data) ? data[0] : null;
    invite = i
      ? `<p class="banner">Vous êtes invité·e à rejoindre <b>${esc(i.house_name)}</b> en tant que ${esc(ROLES[i.role as Role]?.n.toLowerCase())}. Connectez-vous ou créez un compte pour l'ouvrir.</p>`
      : `<p class="banner">Ce lien d'invitation n'est plus valable : demandez-en un nouveau.</p>`;
    if (!i) pref.invite = null;
  }
  const up = view === 'signup';
  show(`<div class="glogo">${logo}<span>Ma Réno</span></div>
  <h1>${up ? 'Créer un compte' : 'Connexion'}</h1>
  <p class="lead">${up ? 'Gratuit. Votre maison est sauvegardée en ligne et vous pouvez la partager.' : 'Retrouvez votre maison sur tous vos appareils.'}</p>
  ${invite}
  <form class="gform" novalidate>
   <label>E-mail<input class="f" type="email" name="email" autocomplete="email" required autofocus></label>
   <label>Mot de passe<input class="f" type="password" name="pw" autocomplete="${up ? 'new-password' : 'current-password'}" minlength="8" required></label>
   ${up ? '<p class="note">8 caractères minimum.</p>' : ''}
   <p class="gmsg" role="alert" hidden></p>
   <button class="b p w" type="submit">${up ? 'Créer mon compte' : 'Se connecter'}</button>
  </form>
  <button class="glink" data-magic>${up ? 'Recevoir plutôt un lien de connexion par e-mail' : 'Mot de passe oublié ? Recevoir un lien par e-mail'}</button>
  <p class="gswitch">${up ? 'Déjà un compte ?' : 'Pas encore de compte ?'} <button class="glink" data-view="${up ? 'login' : 'signup'}">${up ? 'Se connecter' : 'Créer un compte'}</button></p>
  <div class="gsep"><span>ou</span></div>
  <button class="b w" data-local>Continuer sans compte</button>
  <p class="note">Tout reste sur cet appareil, sans partage. Vous pourrez créer un compte plus tard et reprendre ce que vous avez fait.</p>`);

  const form = $<HTMLFormElement>('form');
  const val = () => ({ email: (form.email as HTMLInputElement).value.trim(), pw: (form.pw as HTMLInputElement).value });
  $('[data-view]').onclick = () => loginScreen(up ? 'login' : 'signup');
  $('[data-local]').onclick = () => {
    pref.local = true;
    pref.invite = null;
    hide();
    choose({ kind: 'local' });
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const { email, pw } = val();
    if (!email) return say('Indiquez votre e-mail.');
    if (pw.length < (up ? 8 : 1)) return say(up ? 'Mot de passe trop court : au moins 8 caractères.' : 'Indiquez votre mot de passe.');
    const btn = form.querySelector<HTMLButtonElement>('[type=submit]');
    busy(btn, true);
    say('');
    if (up) {
      const { data, error } = await sb!.auth.signUp({ email, password: pw, options: { emailRedirectTo: location.origin + location.pathname } });
      busy(btn, false);
      if (error) return say(authError(error));
      if (data.session) return afterLogin(email);
      return mailScreen(email, 'confirmer votre adresse');
    }
    const { error } = await sb!.auth.signInWithPassword({ email, password: pw });
    busy(btn, false);
    if (error) return say(authError(error));
    afterLogin(email);
  };
  $('[data-magic]').onclick = async () => {
    const { email } = val();
    if (!email) {
      say('Indiquez votre e-mail, puis cliquez à nouveau.');
      (form.email as HTMLInputElement).focus();
      return;
    }
    busy(null, true);
    const { error } = await sb!.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
    busy(null, false);
    if (error) return say(authError(error));
    mailScreen(email, 'vous connecter');
  };
}

function mailScreen(email: string, what: string) {
  show(`<div class="glogo">${logo}<span>Ma Réno</span></div>
  <h1>Regardez vos e-mails</h1>
  <p class="lead">Un lien vient d'être envoyé à <b>${esc(email)}</b>. Ouvrez-le sur cet appareil pour ${what}.</p>
  <p class="note">Rien reçu après quelques minutes ? Regardez dans les indésirables.</p>
  <button class="b w" data-back>Retour</button>`);
  $('[data-back]').onclick = () => loginScreen();
}

// L'onglet reste ouvert pendant qu'on clique sur le lien dans un autre : on suit la connexion.
sb?.auth.onAuthStateChange((ev, s) => {
  if (ev === 'SIGNED_IN' && s && !mode && root) afterLogin(s.user.email ?? '');
  if (ev === 'SIGNED_OUT' && mode?.kind === 'house') location.reload();
});

// ------------------------------------------------------------------ maisons
async function housesScreen(email: string, msg = '') {
  let houses: House[] = [];
  try {
    houses = await myHouses();
  } catch {
    msg ||= 'Impossible de charger vos maisons : vérifiez la connexion.';
  }
  const closable = mode?.kind === 'house';
  show(`<p class="kick">${esc(email)}</p><h1>Vos maisons</h1>
  <p class="gmsg" role="alert" ${msg ? '' : 'hidden'}>${esc(msg)}</p>
  <ul class="glist">${houses
    .map((h) => `<li><button data-house="${esc(h.id)}" aria-current="${mode?.kind === 'house' && mode.house === h.id}"><b>${esc(h.name)}</b><span>${ROLES[h.role].n}</span></button></li>`)
    .join('')}</ul>
  <button class="b p w" data-new>Nouvelle maison</button>
  <button class="glink" data-out>Se déconnecter</button>`, { closable });
  root!.querySelectorAll<HTMLElement>('[data-house]').forEach((b) => (b.onclick = () => {
    const h = houses.find((x) => x.id === b.dataset.house)!;
    if (mode) {
      pref.house = h.id;
      location.reload();
    } else open(h, email);
  }));
  $('[data-new]').onclick = () => createScreen(email, false);
  $('[data-out]').onclick = signOut;
  if (closable) $('[data-close]').onclick = hide;
}

async function localHouse() {
  return idb.entries<Record<string, unknown>>('docs', 'house/local/').catch(() => []);
}

async function createScreen(email: string, first: boolean) {
  const local = await localHouse();
  const rooms = local.filter(([k]) => k.startsWith('house/local/rooms/')).length;
  const meta = local.find(([k]) => k === 'house/local/meta/house')?.[1] as { name?: string } | undefined;
  show(`<p class="kick">${first ? 'Bienvenue' : esc(email)}</p><h1>${first ? 'Votre première maison' : 'Nouvelle maison'}</h1>
  <p class="lead">Donnez-lui un nom : son adresse, la ville, ou simplement « La maison ».</p>
  <form class="gform">
   <label>Nom<input class="f" name="n" maxlength="80" value="${esc(meta?.name && meta.name !== 'Ma maison' ? meta.name : '')}" placeholder="Ex. : Maison de Saint-Malo" required autofocus></label>
   ${local.length ? `<label class="gcheck"><input type="checkbox" name="imp" checked> Reprendre la maison dessinée sur cet appareil${rooms ? ` (${rooms} pièce${rooms > 1 ? 's' : ''})` : ''}</label>` : ''}
   <p class="gmsg" role="alert" hidden></p>
   <button class="b p w" type="submit">Créer la maison</button>
  </form>
  ${first ? '<button class="glink" data-out>Se déconnecter</button>' : '<button class="glink" data-back>Retour</button>'}`);
  const form = $<HTMLFormElement>('form');
  root!.querySelector<HTMLElement>('[data-out]')?.addEventListener('click', signOut);
  root!.querySelector<HTMLElement>('[data-back]')?.addEventListener('click', () => housesScreen(email));
  form.onsubmit = async (e) => {
    e.preventDefault();
    const name = (form.n as HTMLInputElement).value.trim() || 'Ma maison';
    const imp = (form.imp as HTMLInputElement | undefined)?.checked;
    const btn = form.querySelector<HTMLButtonElement>('[type=submit]');
    busy(btn, true);
    const { data, error } = await sb!.from('houses').insert({ name }).select('id,name').single();
    if (error || !data) {
      busy(btn, false);
      return say('La maison n\'a pas pu être créée : ' + (error?.message ?? ''));
    }
    try {
      if (imp) {
        say('Envoi de votre maison…', true);
        await importLocal(data.id, local, name);
      } else {
        await sb!.from('docs').insert({ house_id: data.id, coll: 'meta', id: 'house', data: { name } });
      }
    } catch (err) {
      busy(btn, false);
      return say("Une partie de la maison n'a pas pu être envoyée. Vous pouvez l'ouvrir et réessayer plus tard. " + String((err as Error)?.message ?? ''));
    }
    const h: House = { id: data.id, name: data.name, role: 'proprietaire' };
    if (mode) {
      pref.house = h.id;
      location.reload();
    } else open(h, email);
  };
}

/** Copie la maison locale (et ses fichiers) dans la maison en ligne. */
async function importLocal(house: string, local: [string, Record<string, unknown>][], name: string) {
  const rows = local.map(([k, data]) => {
    const [coll, id] = k.slice('house/local/'.length).split('/');
    return { house_id: house, coll, id, data: coll === 'meta' ? { ...data, name } : data, deleted: false };
  });
  if (!rows.some((r) => r.coll === 'meta')) rows.push({ house_id: house, coll: 'meta', id: 'house', data: { name }, deleted: false });
  const blobs = new Set<string>();
  for (const r of rows) for (const m of JSON.stringify(r.data).matchAll(/\/_blob\/([\w-]+)/g)) blobs.add(m[1]);
  for (const id of blobs) {
    const b = await idb.get<Blob>('blobs', id);
    if (!b) continue;
    const { error } = await sb!.storage.from('assets').upload(`${house}/${id}`, b, { upsert: true, contentType: b.type || undefined });
    if (error) throw error;
  }
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await sb!.from('docs').upsert(rows.slice(i, i + 200), { onConflict: 'house_id,coll,id' });
    if (error) throw error;
  }
}

async function signOut() {
  pref.house = null;
  localStorage.removeItem('mareno.last');
  await sb!.auth.signOut();
  location.reload();
}

// ------------------------------------------------------------------ menu du compte (clic sur le nom de la maison)
export async function accountMenu() {
  if (!sb) return;
  if (!mode || mode.kind === 'local') {
    show(`<div class="glogo">${logo}<span>Ma Réno</span></div><h1>Sur cet appareil</h1>
    <p class="lead">Votre maison n'est enregistrée que dans ce navigateur. Avec un compte gratuit, elle est sauvegardée en ligne, disponible sur votre téléphone et votre ordinateur, et vous pouvez la partager.</p>
    <button class="b p w" data-acc>Créer un compte ou se connecter</button>
    <p class="note">Ce que vous avez déjà fait sera proposé à la création de votre maison en ligne.</p>`, { closable: true });
    $('[data-close]').onclick = hide;
    $('[data-acc]').onclick = () => {
      pref.local = false;
      location.reload();
    };
    return;
  }
  const m = mode;
  const canInvite = m.role === 'proprietaire' || m.role === 'coproprietaire';
  show(`<p class="kick">${esc(m.email)}</p><h1>${esc(m.name)}</h1>
  <p class="lead">Vous êtes <b>${ROLES[m.role].n.toLowerCase()}</b> : ${ROLES[m.role].d.toLowerCase()}.</p>
  ${canInvite ? `<h2>Inviter quelqu'un</h2>
   <div class="ginv"><select class="f" id="g-role" aria-label="Rôle de la personne invitée">
    ${(['coproprietaire', 'artisan', 'lecteur'] as Role[]).filter((r) => r !== 'coproprietaire' || m.role === 'proprietaire')
      .map((r) => `<option value="${r}" ${r === 'artisan' ? 'selected' : ''}>${ROLES[r].n} — ${ROLES[r].d.toLowerCase()}</option>`).join('')}
   </select><button class="b p s" data-inv>Créer un lien</button></div>
   <div id="g-link"></div>` : ''}
  <h2>Membres</h2><ul class="glist mem" id="g-mem"><li class="note">Chargement…</li></ul>
  <p class="gmsg" role="alert" hidden></p>
  <div class="row2"><button class="b s" data-houses>Changer de maison</button><button class="b s" data-out>Se déconnecter</button></div>
  ${m.role === 'proprietaire' ? '<button class="del" data-hdel>Supprimer cette maison</button>' : '<button class="del" data-leave>Quitter cette maison</button>'}`, { closable: true });
  $('[data-close]').onclick = hide;
  $('[data-houses]').onclick = () => housesScreen(m.email);
  $('[data-out]').onclick = signOut;
  members(m.house, m.role);
  root!.querySelector<HTMLElement>('[data-inv]')?.addEventListener('click', async () => {
    const role = $<HTMLSelectElement>('#g-role').value;
    const { data, error } = await sb!.from('invites').insert({ house_id: m.house, role }).select('code').single();
    if (error || !data) return say("Le lien n'a pas pu être créé.");
    const url = `${location.origin}${location.pathname}?invite=${data.code}`;
    $('#g-link').innerHTML = `<p class="note">Lien valable 14 jours, pour ${ROLES[role as Role].n.toLowerCase()}. Envoyez-le à la personne : elle se connecte ou crée un compte, et la maison s'ajoute à son compte.</p>
     <div class="ginv"><input class="f" readonly value="${esc(url)}" aria-label="Lien d'invitation"><button class="b s" data-copy>${'share' in navigator ? 'Partager' : 'Copier'}</button></div>`;
    $('[data-copy]').onclick = async () => {
      if (typeof navigator.share === 'function') {
        navigator.share({ title: 'Ma Réno', text: `Rejoignez « ${m.name} » sur Ma Réno`, url }).catch(() => {});
      } else {
        await navigator.clipboard.writeText(url).catch(() => $<HTMLInputElement>('#g-link input').select());
        say('Lien copié.', true);
      }
    };
  });
  root!.querySelector<HTMLElement>('[data-hdel]')?.addEventListener('click', (e) => {
    const b = e.currentTarget as HTMLButtonElement;
    if (!b.dataset.sure) {
      b.dataset.sure = '1';
      b.textContent = 'Confirmer : supprimer définitivement la maison pour tous ses membres';
      return;
    }
    sb!.from('houses').delete().eq('id', m.house).then(({ error }) => {
      if (error) return say("La maison n'a pas pu être supprimée.");
      pref.house = null;
      location.reload();
    });
  });
  root!.querySelector<HTMLElement>('[data-leave]')?.addEventListener('click', async () => {
    const { error } = await sb!.rpc('leave_house', { h: m.house });
    if (error) return say("Impossible de quitter la maison.");
    pref.house = null;
    location.reload();
  });
}

async function members(house: string, myRole: Role) {
  const { data, error } = await sb!.from('members').select('user_id,role,email').eq('house_id', house).order('joined_at');
  const ul = root?.querySelector('#g-mem');
  if (!ul) return;
  if (error) {
    ul.innerHTML = '<li class="note">Liste indisponible.</li>';
    return;
  }
  const me = (await sb!.auth.getUser()).data.user?.id;
  const owner = myRole === 'proprietaire';
  ul.innerHTML = (data ?? []).map((u: any) => `<li><div><b>${esc(u.email || 'Membre')}${u.user_id === me ? ' (vous)' : ''}</b>
   ${owner && u.user_id !== me
     ? `<select class="f" data-mrole="${esc(u.user_id)}" aria-label="Rôle">${(Object.keys(ROLES) as Role[]).map((r) => `<option value="${r}" ${r === u.role ? 'selected' : ''}>${ROLES[r].n}</option>`).join('')}</select>`
     : `<span>${ROLES[u.role as Role]?.n ?? u.role}</span>`}</div>
   ${owner && u.user_id !== me ? `<button class="glink" data-mdel="${esc(u.user_id)}">Retirer</button>` : ''}</li>`).join('');
  ul.querySelectorAll<HTMLSelectElement>('[data-mrole]').forEach((s) => (s.onchange = async () => {
    const { error } = await sb!.from('members').update({ role: s.value }).eq('house_id', house).eq('user_id', s.dataset.mrole!);
    say(error ? "Le rôle n'a pas pu être changé." : 'Rôle mis à jour.', !error);
  }));
  ul.querySelectorAll<HTMLElement>('[data-mdel]').forEach((b) => (b.onclick = async () => {
    const { error } = await sb!.from('members').delete().eq('house_id', house).eq('user_id', b.dataset.mdel!);
    if (error) return say("Ce membre n'a pas pu être retiré.");
    members(house, myRole);
  }));
}
