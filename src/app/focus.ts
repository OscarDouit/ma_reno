// @ts-nocheck
/* Garder le focus quand un panneau ou une barre se redessine (audit passe 4, Q6).
   Le contenu est remplacé d'un bloc (innerHTML) : on retient de quoi reconnaître l'élément actif, on redessine,
   puis on rend le focus à l'élément équivalent, avec la position du curseur. */

const FIELD = 'input,textarea,select';
const GO = 'button:not(:disabled),a[href],summary,[tabindex="0"]';
/** À l'écran, et pas dans une rubrique repliée : son contenu a une place, mais ne prend pas le focus. */
const seen = e => { const d = e.closest('details:not([open])'); return !!e.getClientRects().length && (!d || e.parentElement === d && e.tagName === 'SUMMARY' && !d.parentElement.closest('details:not([open])')) };

/** Texte sans égard aux espaces insécables, posées juste après le dessin (typo-ecran.ts). */
const plat = t => (t || '').replace(/\s+/g, ' ').trim();

/** Ce qui identifie un élément d'un dessin à l'autre : identifiant, sinon attributs data-*, sinon nom ou texte. */
function sign(e) {
  if (e.id) return '#' + e.id;
  const d = [...e.attributes].filter(a => a.name.startsWith('data-')).map(a => a.name + '=' + a.value).sort().join('|');
  return e.tagName + '|' + (d || plat(e.getAttribute('aria-label')) || e.getAttribute('name') || (e.matches(FIELD) ? '' : plat(e.textContent)));
}
const same = (root, k) => [...root.querySelectorAll(k.tag)].filter(e => sign(e) === k.sign);

/** Repère de l'élément e dans root, à passer ensuite à refocus. */
export function mark(root, e) {
  if (!e || e === root || !root.contains(e)) return null;
  const sx = e.matches('button.sx') && e._sel, el = sx || e, k = { tag: el.tagName, sign: sign(el), sx: !!sx };
  k.n = same(root, k).indexOf(el);
  k.val = [...el.attributes].find(a => a.name.startsWith('data-') && a.value.length > 3)?.value;
  k.i = [...root.querySelectorAll(GO)].filter(seen).findIndex(x => x === e || e.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING);
  if (e.matches('input,textarea')) { try { k.sel = [e.selectionStart, e.selectionEnd] } catch (_) { k.sel = null } }
  return k;
}
const grab = e => { if (!e) return false; e.focus({ preventScroll: true }); return document.activeElement === e };

/** Rend le focus à l'élément repéré. S'il n'existe plus : son voisin si la vue est la même, sinon le titre de la nouvelle vue. */
export function refocus(root, k, stay = true) {
  if (!k) return;
  // liste déroulante : son bouton est recréé juste après le dessin (voir sx.ts)
  if (k.sx) { queueMicrotask(() => { if (root.contains(document.activeElement)) return; const L = same(root, k); if (!grab((L[k.n] || L[0])?.nextElementSibling)) next(root, k, stay) }); return }
  const L = same(root, k), e = L[k.n] || L[0];
  if (e) {
    for (let d = e.parentElement?.closest('details'); d && root.contains(d); d = d.parentElement?.closest('details')) if (e.tagName !== 'SUMMARY' || d !== e.parentElement) d.open = true;
    if (grab(e)) {
      if (k.sel) { try { k.sel[0] == null ? e.type === 'number' && e.select() : e.setSelectionRange(...k.sel) } catch (_) { /* champ sans curseur */ } }
      return;
    }
    // rangé dans un menu refermé : le bouton qui l'ouvre
    if (grab(e.closest('.tmw,.pk')?.querySelector('[data-tmenu],.pill'))) return;
  }
  next(root, k, stay);
}
function next(root, k, stay) {
  if (stay) {
    const G = [...root.querySelectorAll(GO)].filter(seen);
    // même objet sous une autre forme : champ libre redevenu pastille, « Supprimer » devenu « Confirmer »
    if (k.val && grab(G.find(e => [...e.attributes].some(a => a.name.startsWith('data-') && a.value === k.val)))) return;
    if (G.length && grab(G[k.i < 0 ? G.length - 1 : Math.min(k.i, G.length - 1)])) return;
  }
  const h = root.querySelector('h2') || root.querySelector('[data-back]'); if (!h) return;
  if (h.tagName === 'H2') h.tabIndex = -1; grab(h);
}

/** Blocs dépliés et brouillons des formulaires d'ajout (« Ajouter un devis »…) : gardés tant que la vue reste la même. */
export function drafts(root, done) {
  const lab = d => plat(d.querySelector('summary')?.textContent), D = [...root.querySelectorAll('details[open]:not([data-rub])')].filter(d => !(done && d.matches('.add') && d.contains(done))).map(lab);
  const F = [...root.querySelectorAll('details.add input[id]')].filter(i => i.type !== 'file' && i.value !== i.defaultValue && !(done && i.closest('details').contains(done))).map(i => [i.id, i.value]);
  return () => { for (const d of root.querySelectorAll('details:not([data-rub])')) if (D.includes(lab(d))) d.open = true; for (const [id, v] of F) { const i = document.getElementById(id); if (i) i.value = v } };
}
