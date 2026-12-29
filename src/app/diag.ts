// @ts-nocheck
/* Diagnostic : ouvrir la maison avec « &diag » dans l'adresse affiche un bouton qui résume
   niveaux, pièces et toiture (sans adresse ni nom de personne), à copier pour le support. */
import { C, elevs, levels, rlabel, isPoly } from './state';
import { isAttic, atticH, topLevel, roofGeomC, underRoof, roofCfg } from './roof';
import { ceilAt } from './plafond';

const n2 = v => (v == null || isNaN(+v)) ? v : Math.round(+v * 100) / 100;
export function diagText() {
  const E = elevs(), L = levels(), G = roofGeomC(), cfg = roofCfg(), out = [];
  out.push('version ' + (typeof __BUILD__ !== 'undefined' ? __BUILD__ : '?'));
  out.push('toit ' + JSON.stringify({ type: cfg.type, pente: cfg.pente, base: cfg.base, top: topLevel()?.id, zb: n2(G?.zb), eave: n2(G?.eave), faite: n2(G?.top), parts: G?.parts?.map(p => p.G && [n2(p.G.zb), n2(p.G.top)]) }));
  for (const l of L) {
    const W = Object.values(C.walls || {}).filter(w => w.lvl === l.id).length;
    out.push(`niveau ${l.id} « ${l.n} » o=${l.o} h=${l.h} sol=${n2(E[l.id])}${l.ground ? ' RDC' : ''} combles=${isAttic(l)} muret=${n2(atticH(l))} murs=${W}`);
    for (const r of Object.values(C.rooms).filter(r => r.lvl === l.id)) {
      const [x, z] = rlabel(r);
      out.push(`  pièce ${r.id} « ${r.n} » ${r.type} ${isPoly(r) ? 'poly' : `${n2(r.x)},${n2(r.y)} ${n2(r.w)}×${n2(r.d)}`} plaf=${r.plaf || ''} lo=${r.lo ?? ''} hsp=${r.hsp ?? ''} plafH=${r.plafH ?? ''} cmb=${r.cmb || ''} sousToit=${underRoof(r)} plafondAuCentre=${n2(ceilAt(r, x, z))}`);
    }
  }
  return out.join('\n');
}
export function init() {
  if (!new URLSearchParams(location.search).has('diag')) return;
  const b = document.createElement('button'); b.textContent = 'Diagnostic';
  b.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:9999;padding:10px 14px;border-radius:10px;border:0;background:#16171b;color:#fff;font:600 14px system-ui';
  b.onclick = () => {
    const t = diagText(), box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:5%;z-index:10000;background:#fff;border-radius:12px;box-shadow:0 10px 40px #0005;display:flex;flex-direction:column;padding:12px;gap:8px';
    box.innerHTML = '<b style="font:600 15px system-ui">Copiez ce texte et collez-le dans la conversation</b><textarea readonly style="flex:1;font:12px ui-monospace,monospace;white-space:pre"></textarea><div style="display:flex;gap:8px"><button data-c style="padding:8px 12px">Copier</button><button data-x style="padding:8px 12px">Fermer</button></div>';
    const ta = box.querySelector('textarea'); ta.value = t;
    box.querySelector('[data-c]').onclick = async e => { try { await navigator.clipboard.writeText(t) } catch (_) { ta.select(); document.execCommand('copy') } e.target.textContent = 'Copié ✓' };
    box.querySelector('[data-x]').onclick = () => box.remove();
    document.body.appendChild(box);
  };
  document.body.appendChild(b);
}
