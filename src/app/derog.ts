// @ts-nocheck
/* DPC8-1 — note de dérogation aux règles du PLU pour la performance énergétique (art. L.152-5 du code de l'urbanisme).
   Pour une maison existante, la mairie peut accepter de dépasser une règle d'implantation, de hauteur ou d'emprise
   (dans la limite de 30 cm, art. R.152-5-1) pour :
   - isoler les façades par l'extérieur ;
   - isoler la toiture par l'extérieur (couverture rehaussée) ;
   - poser des protections solaires en saillie des façades.
   La note précise la nature de chaque dérogation et la justifie. Réglages dans meta.dp.dgn (meta.dp.derog : la réponse oui / non) ;
   PDF A4 (jsPDF), joint aussi au PDF du dossier, case P4LC1 du bordereau. */
import { S, esc, meta } from './state';
import { commit, put, toast } from './save';
import { echecPdf } from './outils-pdf';
import { site } from './site';
import { decl, parcels } from './cerfa';
import { fr } from './typo';

export const DG = () => ({ ite: {}, toit: {}, sol: {}, just: '', ...((meta().dp || {}).dgn || {}) });
const saveD = fn => { const M = meta(), dp = M.dp || {}, d = DG(); fn(d); commit('', () => put('meta', { ...M, id: 'house', dp: { ...dp, dgn: d } })) };

export const DTYPES = [
  { k: 'ite', n: 'Isolation des façades par l\'extérieur', ep: 'Épaisseur ajoutée (isolant + finition)', fac: true, reg: ['voie', 'lim', 'emp', 'haut'] },
  { k: 'toit', n: 'Isolation de la toiture par l\'extérieur', ep: 'Rehausse de la couverture', fac: false, reg: ['haut', 'lim'] },
  { k: 'sol', n: 'Protection solaire en saillie', ep: 'Saillie sur la façade', fac: true, reg: ['voie', 'lim', 'emp'] },
];
export const REGLES = { voie: 'recul par rapport à la voie', lim: 'recul par rapport aux limites séparatives', haut: 'hauteur maximale', emp: 'emprise au sol' };
const FACS = ['Nord', 'Sud', 'Est', 'Ouest'];
export const MAXCM = 30;

const on = () => DTYPES.filter(t => DG()[t.k].on);
const listFr = L => L.length > 1 ? L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1] : L[0] || '';

/** État de la pièce pour le bordereau. */
export function derogOk() {
  const T = on(), d = DG(); if (!T.length) return 'todo';
  return T.every(t => +d[t.k].ep > 0 && (d[t.k].reg || []).length && (!t.fac || (d[t.k].fac || []).length)) ? 'ok' : 'part';
}

/** Une phrase par dérogation demandée. */
export function derogLines() {
  const d = DG();
  return on().map(t => {
    const v = d[t.k], ep = +v.ep || 0, fac = (v.fac || []).map(f => f.toLowerCase()), reg = (v.reg || []).map(r => REGLES[r]);
    const fs = fac.length ? ` ${fac.length > 1 ? 'des façades' : 'de la façade'} ${listFr(fac)}` : '';
    let s = t.k === 'ite' ? `Isolation thermique par l'extérieur${fs} : ${ep} cm ajoutés en saillie de la façade existante${v.mat ? ` (${v.mat}${v.fin ? ', finition ' + v.fin : ''})` : v.fin ? ` (finition ${v.fin})` : ''}.`
      : t.k === 'toit' ? `Isolation de la toiture par l'extérieur : la couverture est rehaussée de ${ep} cm${v.mat ? ` (${v.mat})` : ''}, sans changer la pente ni le matériau de couverture.`
      : `Protection contre le rayonnement solaire${fs}${v.mat ? ` : ${v.mat}` : ''}, en saillie de ${ep} cm.`;
    if (reg.length) s += ` Règle${reg.length > 1 ? 's' : ''} du PLU concernée${reg.length > 1 ? 's' : ''} : ${listFr(reg)}, dépassée${reg.length > 1 ? 's' : ''} d'au plus ${ep} cm.`;
    return s;
  });
}

/** Justification générée (modifiable). */
export function autoJust() {
  const T = on(), d = DG(), k = T.map(t => t.k), voie = T.some(t => (d[t.k].reg || []).includes('voie'));
  const P = [];
  P.push(`Ces travaux ont pour seul objet d'améliorer la performance énergétique de la maison existante${k.includes('sol') ? ' et son confort d\'été' : ''} : ${listFr([k.includes('ite') && 'réduire les déperditions par les murs', k.includes('toit') && 'réduire les déperditions par la toiture', k.includes('sol') && 'limiter les apports solaires en été'].filter(Boolean))}.`);
  P.push(`${k.includes('ite') || k.includes('toit') ? 'L\'isolation ne peut être posée qu\'à l\'extérieur sans réduire les pièces habitables ni déposer les finitions intérieures ; elle' : 'Le dispositif'} entraîne un dépassement limité à ${Math.max(...T.map(t => +d[t.k].ep || 0))} cm, dans la limite de ${MAXCM} cm prévue par l'article R.152-5-1 du code de l'urbanisme.`);
  P.push('Le projet s\'insère dans le bâti existant : la finition et la teinte reprennent l\'aspect de la maison, les débords de toiture, appuis, encadrements et descentes d\'eaux pluviales sont adaptés à la nouvelle épaisseur.');
  if (voie) P.push('Pour la partie en saillie sur le domaine public, une permission de voirie sera demandée au gestionnaire de la voie.');
  return P.join(' ');
}

// ------------------------------------------------------------------ vue
export function vDerog(need, prot) {
  if (!need.dpc81) return '';
  const d = DG(), ro = S.ro, st = derogOk(), dis = ro ? ' disabled' : '';
  const chk = (k, v, lab, cur) => `<label><input type="checkbox" data-dgl="${k}:${v}"${(cur || []).includes(v) ? ' checked' : ''}${dis}> ${esc(lab)}</label>`;
  const card = t => {
    const v = d[t.k] || {}, ep = +v.ep || 0;
    return `<div class="dgt${v.on ? ' on' : ''}"><label class="dgh"><input type="checkbox" data-dgon="${t.k}"${v.on ? ' checked' : ''}${dis}> <b>${t.n}</b></label>
    ${v.on ? `<div class="dgb">
     <label class="dgf"><span>${t.ep}</span><span class="dgu"><input class="f" type="number" min="1" max="60" inputmode="numeric" data-dgx="${t.k}:ep" value="${esc(v.ep || '')}" placeholder="${t.k === 'sol' ? '30' : '16'}"${dis}> cm</span></label>
     ${ep > MAXCM ? `<p class="dgw">Au-delà de ${MAXCM} cm, la dérogation n'est pas possible : réduisez l'épaisseur ou respectez la règle.</p>` : ''}
     <label class="dgf"><span>${t.k === 'sol' ? 'Dispositif' : 'Isolant'}</span><input class="f" data-dgx="${t.k}:mat" value="${esc(v.mat || '')}" placeholder="${t.k === 'ite' ? 'fibre de bois 14 cm' : t.k === 'toit' ? 'panneaux de fibre de bois (sarking)' : 'brise-soleil orientables, casquette…'}"${dis}></label>
     ${t.k === 'ite' ? `<label class="dgf"><span>Finition</span><input class="f" data-dgx="ite:fin" value="${esc(v.fin || '')}" placeholder="enduit à la chaux, bardage bois…"${dis}></label>` : ''}
     ${t.fac ? `<p class="ntl">Façades</p><div class="dgc">${FACS.map(f => chk(t.k + ':fac', f, f, v.fac)).join('')}</div>` : ''}
     <p class="ntl">Règles du PLU dépassées</p><div class="dgc">${t.reg.map(r => chk(t.k + ':reg', r, REGLES[r][0].toUpperCase() + REGLES[r].slice(1), v.reg)).join('')}</div>
    </div>` : ''}</div>`;
  };
  return `<h3>Note de dérogation</h3><div class="pvc ntc0"><div class="pvh"><span class="dpc">DPC8-1</span><b>Dérogation au PLU pour isoler</b><em class="dps" data-pst="${st}">${st === 'ok' ? 'Prête' : st === 'part' ? 'À compléter' : 'À faire'}</em></div>
  <p class="note" style="margin:6px 0 10px">Le PLU impose des reculs, une hauteur, une emprise. Pour isoler une maison existante, la mairie peut accepter de les dépasser de ${MAXCM} cm au plus (art. L.152-5). Le règlement de votre zone dit ce qui est fixé : en cas de doute, demandez au service urbanisme.</p>
  ${prot ? '<p class="dgw">Aux abords d\'un monument historique, en site patrimonial remarquable ou en site classé, cette dérogation ne s\'applique en principe pas : l\'architecte des Bâtiments de France décide de l\'aspect.</p>' : ''}
  <div class="dgs">${DTYPES.map(card).join('')}</div>
  ${on().length ? `<label class="full" style="display:grid;gap:4px;margin-top:12px;font-size:14px;color:var(--mute);font-weight:600">Justification<textarea class="f" data-dgx="just" rows="6"${dis}>${esc(d.just || autoJust())}</textarea></label>
  ${d.just ? '<button class="lnk" data-dgauto>Revenir au texte proposé</button>' : '<p class="note" style="margin-top:4px">Texte écrit d\'après vos réponses : modifiez-le librement (pourquoi l\'isolation ne peut pas se faire autrement, gain attendu…).</p>'}
  <button class="b ${st === 'ok' ? 'p ' : ''}w" data-dgdl style="margin-top:10px">Télécharger la note (PDF A4)</button>` : '<p class="note">Cochez ce que vous prévoyez.</p>'}</div>`;
}

// ------------------------------------------------------------------ PDF
const clean = t => fr(String(t ?? '').replace(/[\u202f\u00a0]/g, ' ').replace(/œ/g, 'oe').replace(/Œ/g, 'OE').replace(/[’‘]/g, '\'').replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[^\x09\x0a\x20-\x7e\u00a0-\u00ff]/g, ''));
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** Écrit la note dans un document jsPDF (nouvelle page A4 portrait sauf si first). */
export function writeDerog(doc, first = false) {
  if (!first) doc.addPage('a4', 'portrait');
  const W = 210, M = 18, X1 = W - M, d = DG(), D = decl(), s = site(), Pa = parcels();
  let y = 20;
  const need = h => { if (y + h > 280) { doc.addPage('a4', 'portrait'); y = 20 } };
  const txt = (t, o = {}) => { doc.setFont('helvetica', o.b ? 'bold' : 'normal'); doc.setFontSize(o.s || 10); doc.setTextColor(o.c || 0); const L = doc.splitTextToSize(clean(t), o.w || X1 - M - (o.x || 0)); const lh = (o.s || 10) * .42; need(L.length * lh); doc.text(L, M + (o.x || 0), y); y += L.length * lh + (o.after ?? 1.5) };
  const h2 = t => { y += 3; need(12); doc.setFillColor(22, 23, 27); doc.rect(M, y - 4.2, 2, 5.2, 'F'); txt(t, { b: true, s: 11.5, x: 4, after: 3 }) };
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(255); doc.setFillColor(22, 23, 27); doc.roundedRect(M, y - 4.5, 19, 6.5, 1.2, 1.2, 'F'); doc.text('DPC8-1', M + 9.5, y, { align: 'center' }); doc.setTextColor(0);
  y += 9; txt('Note précisant la nature des dérogations demandées et leur justification', { b: true, s: 15, after: 2 });
  txt('Déclaration préalable - pièce DPC8-1 (cerfa 16702) - articles L.152-5 et R.152-5-1 du code de l\'urbanisme', { s: 9.5, c: 90, after: 6 });
  const who = [D.prenom, D.nom.toLocaleUpperCase('fr-FR')].filter(Boolean).join(' ');
  for (const [k, v] of [['Projet', meta().name || ''], ['Adresse du terrain', s ? s.label : ''], ['Références cadastrales', Pa.map(p => `${p.pre !== '000' ? p.pre + ' ' : ''}${p.sec.replace(/^0(?=.)/, '')} ${+p.num}`).join(', ')], ['Déclarant', who]]) if (v) { const y0 = y; txt(k, { s: 9, c: 90, after: 0 }); y = y0; txt(v, { s: 10, x: 45, after: 1.8 }) }
  h2('1. Dérogations demandées');
  txt('Le déclarant demande, pour améliorer la performance énergétique de sa maison existante, à déroger aux règles du plan local d\'urbanisme dans les conditions de l\'article L.152-5 du code de l\'urbanisme :', { after: 2.5 });
  for (const l of derogLines()) { need(6); doc.setFillColor(0); doc.circle(M + 1.5, y - 1.2, .55, 'F'); txt(l, { x: 5, after: 2 }) }
  h2('2. Justification');
  txt(d.just || autoJust(), { after: 2 });
  y += 4; need(14); doc.setDrawColor(180); doc.line(M, y, X1, y); y += 5;
  const dt = new Date(); txt(`Fait le ${dt.getDate()} ${MOIS[dt.getMonth()]} ${dt.getFullYear()}${D.lieu ? ', à ' + D.lieu : ''}.`, { s: 9.5, c: 60 });
  txt('Pièces jointes : plans de façades et de toiture DPC4 (avant / après), photographies DPC7 et DPC8.', { s: 9, c: 90 });
}

export async function downloadDerog() {
  try {
    const { jsPDF } = await import('jspdf'), doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    writeDerog(doc, true);
    const name = meta().name || 'Ma maison';
    doc.setProperties({ title: `${name} — note de dérogation DPC8-1`, creator: 'Ma Réno' }); doc.save(`${name} - DPC8-1 note de derogation.pdf`.replace(/[\\/:*?"<>|]+/g, '-'));
  } catch (e) { console.error(e); toast(navigator.onLine ? 'Le document n\'a pas pu être créé. Vos réponses sont gardées : réessayez.' : echecPdf(), false) }
}

export function init() {
  const sheet = () => import('./panels').then(m => m.sheet());
  document.addEventListener('change', e => {
    const t = e.target; if (S.ro || !t.dataset) return;
    if (t.dataset.dgon) { const k = t.dataset.dgon; saveD(d => { d[k] = { ...(d[k] || {}), on: t.checked } }); sheet(); return }
    if (t.dataset.dgl) { const [k, f, v] = t.dataset.dgl.split(':'); saveD(d => { const L = new Set(d[k][f] || []); t.checked ? L.add(v) : L.delete(v); d[k] = { ...d[k], [f]: [...L] } }); sheet(); return }
    if (t.dataset.dgx) { const [k, f] = t.dataset.dgx.split(':'), v = t.value.trim(); saveD(d => { if (k === 'just') d.just = v === autoJust() ? '' : v; else d[k] = { ...d[k], [f]: v } }); sheet(); return }
  });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-dgdl]')) { downloadDerog(); return }
    if (e.target.closest('[data-dgauto]') && !S.ro) { saveD(d => { d.just = '' }); sheet() }
  });
}
