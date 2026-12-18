// @ts-nocheck
/* Finition des façades : matériau et teinte, existant et après travaux (meta.fac = { mat, tei, matP, teiP }).
   - en 3D : une peau texturée sur la face extérieure des façades (enduit, pierre, moellons, brique, bardage) ;
   - dans le dossier : la notice DPC11 (ligne Façades), la description du cerfa et la démarche
     (changer l'aspect des façades demande une déclaration préalable). */
import * as THREE from 'three';
import { S, esc, meta } from './state';
import { commit, put } from './save';
import { pillL } from './phase';

/** Finitions : [libellé, couleur par défaut]. */
export const FMATS = {
  enduit: ['Enduit', '#e7dfcf'], chaux: ['Enduit à la chaux', '#e4d9c3'], pierre: ['Pierre apparente', '#bcae94'], moellons: ['Moellons rejointoyés à la chaux', '#ad9f87'],
  brique: ['Brique', '#a35c40'], bardage: ['Bardage bois vertical', '#9a7652'], clin: ['Bardage bois à clin (horizontal)', '#9a7652'], ite: ['Isolation par l\'extérieur, enduit', '#ebe4d6'],
};
/** Teintes proposées selon la finition. */
export const FTEI = {
  blanc: ['Blanc cassé', '#efe9dc'], sable: ['Ton sable', '#e2cfa8'], pierre: ['Ton pierre', '#d6c7a9'], ocre: ['Ocre clair', '#dcb47c'], gris: ['Gris clair', '#cfccc4'], rose: ['Rosé', '#e3c2ae'],
  calcaire: ['Calcaire blond', '#cfbf9b'], granit: ['Granit gris', '#9d9a93'], gres: ['Grès roux', '#b48a68'], schiste: ['Schiste sombre', '#6f6a63'],
  rouge: ['Rouge', '#a35c40'], rosb: ['Rose orangé', '#c27a5c'],
  naturel: ['Bois naturel', '#a87d52'], grise: ['Bois grisé', '#8f8a80'], brun: ['Lasure brune', '#6b4a32'], noir: ['Noir', '#2e2e2e'], anthra: ['Gris anthracite', '#3d4145'],
};
const FAM = { enduit: 'e', chaux: 'e', ite: 'e', pierre: 'p', moellons: 'p', brique: 'b', bardage: 'w', clin: 'w' };
const TF = { e: ['blanc', 'sable', 'pierre', 'ocre', 'gris', 'rose'], p: ['calcaire', 'granit', 'gres', 'schiste'], b: ['rouge', 'rosb'], w: ['naturel', 'grise', 'brun', 'noir', 'anthra'] };
export const facTeis = k => TF[FAM[k]] || [];
const okT = (k, t) => !!t && facTeis(k).includes(t);
export const facTxt = (k, t) => (FMATS[k]?.[0] || '') + (okT(k, t) ? ', ' + FTEI[t][0].toLowerCase() : '');
export const facColor = (k, t) => (okT(k, t) ? FTEI[t] : FMATS[k] || FMATS.enduit)[1];

export const facCfg = () => ({ mat: 'enduit', tei: '', matP: '', teiP: '', ...(meta().fac || {}) });
const pMat = F => F.matP || F.mat;
const pTei = F => F.teiP || (F.matP && F.matP !== F.mat ? '' : F.tei || '');
/** Finition et teinte dans l'état (existant / projet). */
export const facNow = (ph = S.phase) => { const F = facCfg(); return ph === 'projet' ? { k: pMat(F), t: pTei(F) } : { k: F.mat, t: F.tei } };
/** L'aspect des façades change-t-il ? */
export function facChanges() { const F = facCfg(); return !!((F.matP && F.matP !== F.mat) || (F.teiP && F.teiP !== (F.tei || ''))) }
export const facBefore = () => { const F = facCfg(); return facTxt(F.mat, F.tei) };
export const facAfter = () => { const F = facCfg(); return facTxt(pMat(F), pTei(F)) };

// ------------------------------------------------------------------ panneau
export function facBlock() {
  const F = facCfg(), ro = S.ro, M = Object.entries(FMATS), sw = (k, t) => `<i class="facsw" style="background:${facColor(k, t)}"></i>`;
  const teis = (k, key, none) => facTeis(k).length ? pillL(key === 'tei' ? 'Teinte' : 'Teinte après travaux', 'fset', [['facf:' + key + ':', none], ...facTeis(k).map(t => ['facf:' + key + ':' + t, FTEI[t][0], FTEI[t][1]])], 'facf:' + key + ':' + (F[key] || '')) : '';
  const ch = facChanges();
  return `<details class="add lset facb"${ch ? ' open' : ''}><summary>${sw(F.mat, F.tei)}Façades <small>${esc(facBefore().toLowerCase())}${ch ? ' → ' + esc(facAfter().toLowerCase()) : ''}</small></summary>
  <div class="pills">${pillL('Finition actuelle', 'fset', M.map(([k, [n, h]]) => ['facf:mat:' + k, n, h]), 'facf:mat:' + F.mat)}${teis(F.mat, 'tei', 'Non précisée')}</div>
  <div class="pills">${pillL('Après travaux', 'fset', [['facf:matP:', 'Inchangée'], ...M.map(([k, [n, h]]) => ['facf:matP:' + k, n, h])], 'facf:matP:' + (F.matP || ''))}${teis(pMat(F), 'teiP', F.matP && F.matP !== F.mat ? 'Non précisée' : 'Inchangée')}</div>
  <p class="note" style="margin-top:6px">Visible en 3D. Changer l'aspect des façades (ravalement d'une autre teinte, enduit, bardage, isolation par l'extérieur) demande une déclaration préalable : c'est repris dans le Dossier.</p></details>`;
}

// ------------------------------------------------------------------ 3D
const TX = {};
/** Texture de façade (canvas) : { m, W, H } (taille du motif en mètres). */
export function facTex(k, t) {
  const col = facColor(k, t), key = k + col; if (TX[key]) return TX[key];
  const fam = FAM[k] || 'e', W = fam === 'b' ? 1.32 : fam === 'w' ? 1.2 : 2, H = fam === 'b' ? .78 : fam === 'w' ? (k === 'clin' ? 1.2 : 2) : 2;
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * H / W); const g = c.getContext('2d'), sx = c.width / W, sy = c.height / H;
  const base = new THREE.Color(col).offsetHSL(0, -.1, .07), sh = f => '#' + base.clone().multiplyScalar(f).getHexString(); let seed = 11; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  g.fillStyle = sh(1); g.fillRect(0, 0, c.width, c.height);
  if (fam === 'e') { for (let i = 0; i < 7000; i++) { g.fillStyle = sh(.93 + rnd() * .12); g.fillRect(rnd() * c.width, rnd() * c.height, 2, 2) } }
  else if (fam === 'p') {
    // assises de pierres de hauteurs variées (moellons : plus petites, plus irrégulières), joints clairs à la chaux
    g.fillStyle = '#' + base.clone().lerp(new THREE.Color('#e8e0cf'), .55).getHexString(); g.fillRect(0, 0, c.width, c.height); let y = 0;
    while (y < H - .01) { const rh = Math.min(H - y, k === 'moellons' ? .12 + rnd() * .14 : .18 + rnd() * .2); let x = -rnd() * .3;
      while (x < W) { const w = k === 'moellons' ? .15 + rnd() * .22 : .28 + rnd() * .4, j = .018; g.fillStyle = sh(.9 + rnd() * .26);
        const x0 = Math.max(0, x + j) * sx, x1 = Math.min(W, x + w - j) * sx; if (x1 > x0) { g.beginPath(); const r = 4; g.roundRect ? g.roundRect(x0, (y + j) * sy, x1 - x0, (rh - 2 * j) * sy, r) : g.rect(x0, (y + j) * sy, x1 - x0, (rh - 2 * j) * sy); g.fill() } x += w }
      y += rh }
  }
  else if (fam === 'b') { g.fillStyle = '#d8d1c4'; g.fillRect(0, 0, c.width, c.height); const bw = .22, bh = .065; for (let r = 0; r * bh < H - .001; r++) { const off = r % 2 ? bw / 2 : 0; for (let x = -off; x < W; x += bw) { g.fillStyle = sh(.82 + rnd() * .3); g.fillRect((x + .006) * sx, (r * bh + .006) * sy, (bw - .012) * sx, (bh - .012) * sy) } } }
  else { const bw = k === 'clin' ? .15 : .14; if (k === 'clin') { for (let r = 0; r * bw < H - .001; r++) { const gr = g.createLinearGradient(0, r * bw * sy, 0, (r + 1) * bw * sy); gr.addColorStop(0, sh(.75)); gr.addColorStop(.25, sh(1.05)); gr.addColorStop(1, sh(.95)); g.fillStyle = gr; g.fillRect(0, r * bw * sy, c.width, bw * sy) } }
    else for (let i = 0; i * bw < W - .001; i++) { g.fillStyle = sh(.88 + rnd() * .2); g.fillRect(i * bw * sx, 0, bw * sx, c.height); g.fillStyle = sh(.55); g.fillRect(i * bw * sx, 0, 3, c.height) } }
  const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  return TX[key] = { m: new THREE.MeshStandardMaterial({ map: tx, roughness: .95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), W, H };
}

export function init() {
  document.addEventListener('change', e => {
    const el = e.target, k = el.dataset && el.dataset.facf; if (!k || S.ro) return;
    const M = meta(), F = { ...facCfg(), [k]: el.value };
    if (k === 'mat' && !facTeis(el.value).includes(F.tei)) F.tei = '';
    if (k === 'matP' && !facTeis(el.value || F.mat).includes(F.teiP)) F.teiP = '';
    commit('Façades modifiées', () => put('meta', { ...M, id: 'house', fac: F }));
    import('./panels').then(m => m.sheet());
  });
}
