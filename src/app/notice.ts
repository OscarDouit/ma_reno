// @ts-nocheck
/* DPC11 — notice des matériaux et des modalités d'exécution des travaux.
   Demandée aux abords d'un monument historique, en site patrimonial remarquable ou en site classé :
   l'architecte des Bâtiments de France y lit, élément par élément, ce qui existe, ce qui est prévu, la teinte,
   et comment les travaux seront faits.
   - menuiseries : tirées de la maquette (baies de façade à créer ou à remplacer, regroupées par type),
     matériau / vitrage / volets écrits sur les ouvertures, teinte et détails dans la notice ;
   - façades, toiture, zinguerie, clôture, extension : choix rapides + précision libre ;
   - modalités d'exécution : phrases types cochées selon le projet.
   Réglages dans meta.dp.notice ; PDF A4 (jsPDF), joint aussi au PDF du dossier. */
import { C, S, esc, meta } from './state';
import { commit, put, toast } from './save';
import { echecPdf } from './outils-pdf';
import { OK, OMAT, OGLZ, OSHUT, OCOL } from './openings';
import { opPh, pill, pillL } from './phase';
import { opSides, sideName } from './elev';
import { site } from './site';
import { decl, parcels, autoDesc } from './cerfa';
import { urba, PROT } from './urba';
import { facAfter, facBefore, facChanges } from './facade';
import { RMATS, matTxt, roofCfg, roofChanges, mainSec, secMatP, secTeiP, winLabel } from './roof';
import { fr } from './typo';

export const NOTE = () => ({ g: {}, p: {}, m: null, who: 'entreprise', start: '', dur: '', free: '', ...((meta().dp || {}).notice || {}) });
const saveN = (fn, msg = '') => { const M = meta(), dp = M.dp || {}, n = NOTE(); fn(n); commit(msg, () => put('meta', { ...M, id: 'house', dp: { ...dp, notice: n } })) };
const withPh = (ph, fn) => { const o = S.phase; S.phase = ph; try { return fn() } finally { S.phase = o } };

/** Teintes des menuiseries : les mêmes que sur chaque ouverture (o.col), pour la notice et la 3D. */
export const TEINTES = OCOL;
export const teinteTxt = c => { const t = TEINTES.find(x => x[0] === c); return !c ? '' : t ? (/^\d/.test(t[0]) ? `${t[1]} (RAL ${t[0]})` : t[1]) : c };

/** Postes de la notice hors menuiseries : choix d'existant, de projet, et précision. */
const TOITS = () => Object.values(RMATS).filter(v => !v[2]).map(v => v[0]);
export const POSTES = [
  { k: 'fac', n: 'Façades', ex: ['Enduit', 'Pierre apparente', 'Brique', 'Bardage bois', 'Moellons enduits'], pr: ['Inchangées', 'Ravalement à l\'identique', 'Enduit à la chaux, finition talochée', 'Enduit à la chaux, finition grattée', 'Rejointoiement de la pierre à la chaux', 'Bardage bois', 'Isolation par l\'extérieur + enduit'], ph: 'teinte d\'enduit, ex. sable ocré' },
  { k: 'toit', n: 'Toiture', get ex() { return TOITS() }, get pr() { return ['Inchangée', 'Réfection à l\'identique', ...TOITS()] }, ph: 'fenêtre de toit encastrée, pose…' },
  { k: 'zing', n: 'Gouttières et descentes', ex: ['Zinc', 'Cuivre', 'Aluminium', 'PVC'], pr: ['Inchangées', 'Zinc naturel', 'Cuivre', 'Aluminium laqué', 'PVC'], ph: 'demi-rondes, sur crochets…' },
  { k: 'clot', n: 'Clôture et portail', ex: ['Mur maçonné', 'Grille', 'Haie', 'Grillage', 'Aucune'], pr: ['Inchangés', 'Mur enduit comme la façade', 'Grille métallique peinte', 'Portail bois plein', 'Haie d\'essences locales'], ph: 'hauteur, teinte…' },
  { k: 'ext', n: 'Extension', ex: [], pr: ['Maçonnerie enduite comme la maison', 'Ossature bois et bardage', 'Véranda aluminium et vitrage', 'Pierre en parement'], ph: 'couverture, teinte, menuiseries…', only: F => F.sdpCree > 0 || F.empCree > 0 },
  { k: 'bouch', n: 'Ouvertures supprimées', ex: [], pr: ['Rebouchage maçonné, enduit raccordé sans surépaisseur', 'Rebouchage en retrait, encadrement conservé', 'Allège maçonnée, baie réduite'], ph: '', only: F => F.ouv.demol.length > 0 },
];

/** Menuiseries de façade à créer ou à remplacer, regroupées par type et état. */
export function groups() {
  const out = {};
  for (const ph of ['projet']) {
    const side = withPh(ph, opSides), north = +(meta().print || {}).north || 0;
    for (const o of Object.values(C.openings || {})) {
      const st = opPh(o); if (!['neuf', 'remplace'].includes(st) || !side[o.id]) continue;
      const K = OK[o.kind] || OK.porte, key = o.kind + '|' + st;
      const g = out[key] || (out[key] = { key, kind: o.kind, n: K.n, st, ops: [], sides: new Set(), glass: !!K.glass, ext: !!K.ext });
      g.ops.push(o); g.sides.add(sideName(side[o.id], north));
    }
  }
  const val = (L, f) => { const s = new Set(L.map(f)); return s.size === 1 ? [...s][0] : s.size ? '*' : '' };
  return Object.values(out).map(g => ({ ...g, sides: [...g.sides], mat: val(g.ops, o => o.mat || ''), glz: val(g.ops, o => o.glz || ''), shut: val(g.ops, o => o.shut || ''), col: val(g.ops, o => o.col || ''), dims: dims(g.ops) }))
    .sort((a, b) => (a.st === b.st ? 0 : a.st === 'neuf' ? 1 : -1) || b.ops.length - a.ops.length);
}
const cm = v => Math.round(v * 100);
function dims(L) { const c = {}; for (const o of L) { const K = OK[o.kind] || {}, k = `${cm(+o.w || K.w)} × ${cm(+o.h || K.h)}`; c[k] = (c[k] || 0) + 1 } return Object.entries(c).map(([k, n]) => (n > 1 ? n + ' × ' : '') + k + ' cm').join(', ') }

/** Phrases types des modalités d'exécution ; d : cochée par défaut pour ce projet. */
export function modals(F, G = groups()) {
  const rem = G.some(g => g.st === 'remplace'), neu = G.some(g => g.st === 'neuf'), roul = G.some(g => g.shut === 'roulants'), N = NOTE();
  const L = [
    ['depose', 'Dépose totale des menuiseries existantes, dormants compris : pas de pose en rénovation sur l\'ancien dormant.', rem],
    ['nu', 'Menuiseries posées en feuillure, au même nu que les menuiseries d\'origine (position dans l\'épaisseur du mur conservée).', rem || neu],
    ['encadr', 'Appuis, linteaux et encadrements existants conservés et restaurés.', rem],
    ['coffre', 'Volets roulants : coffre posé à l\'intérieur, invisible depuis l\'extérieur ; coulisses de la teinte des menuiseries.', roul],
    ['proport', 'Baies créées : proportions plus hautes que larges, linteau et appui dans les matériaux des baies existantes.', neu],
    ['bouch', 'Baies supprimées : rebouchage maçonné, enduit raccordé à l\'existant sans surépaisseur.', F.ouv.demol.length > 0],
    ['chaux', 'Enduits et rejointoiements à la chaux naturelle, sans ciment sur les maçonneries anciennes.', ['fac'].some(k => /chaux|Ravalement/.test(N.p[k]?.pr || ''))],
    ['echant', 'Teintes et échantillons présentés à l\'architecte des Bâtiments de France avant commande, si demandé.', true],
    ['dechets', 'Évacuation des déchets de chantier en déchetterie ; aucun dépôt sur le domaine public.', true],
  ];
  return L.map(([k, t, d]) => ({ k, t, on: N.m ? N.m.includes(k) : d }));
}

/** État de la pièce pour le bordereau. */
/** Teinte d'un groupe : celle des ouvertures (toutes la même), sinon l'ancienne saisie de la notice. */
export const gCol = (g, N = NOTE()) => g.col && g.col !== '*' ? g.col : (N.g[g.key] || {}).col || '';
export function noticeOk(F) {
  const G = groups(), N = NOTE(), P = POSTES.filter(p => !p.only || p.only(F));
  const changed = G.length || P.some(p => N.p[p.k] && N.p[p.k].pr && !/^Inchang/.test(N.p[p.k].pr));
  if (!changed) return 'todo';
  const gOk = G.every(g => g.mat && g.mat !== '*' && gCol(g, N));
  const pOk = P.filter(p => p.only).every(p => N.p[p.k] && N.p[p.k].pr);
  return gOk && pOk ? 'ok' : 'part';
}

// ------------------------------------------------------------------ vue
const WHO = [['entreprise', 'Par des entreprises'], ['moi', 'Par moi-même'], ['mixte', 'En partie par moi-même']];
export function vNotice(F, need) {
  if (!need.dpc11) return '';
  const G = groups(), N = NOTE(), ro = S.ro, P = POSTES.filter(p => !p.only || p.only(F)), st = noticeOk(F), M = modals(F, G);
  const sw = (key, cur) => `<div class="ntc">${TEINTES.map(([c, n, h]) => `<button class="nsw${cur === c ? ' on' : ''}" title="${esc(n)}" data-ncol="${esc(key)}:${c}"${ro ? ' disabled' : ''}><i style="background:${h}"></i>${esc(n)}</button>`).join('')}<input class="f" placeholder="Autre teinte (RAL…)" data-ncolt="${esc(key)}" value="${esc(cur && !TEINTES.some(t => t[0] === cur) ? cur : '')}"${ro ? ' disabled' : ''}></div>`;
  const gcard = g => {
    const n = N.g[g.key] || {}, f = (k, O) => g[k] === '*' ? '*' : g[k];
    const opts = (k, O) => [...(g[k] === '*' ? [['ng:' + g.key + ':' + k + ':*', 'Différents']] : []), ...Object.entries(O).map(([v, t]) => ['ng:' + g.key + ':' + k + ':' + v, t])];
    return `<div class="ntg"><div class="ntgh"><b>${g.ops.length} × ${esc(g.n.toLowerCase())}</b><em class="ntst ${g.st}">${g.st === 'neuf' ? 'à créer' : 'à remplacer'}</em></div>
    <small>Façade${g.sides.length > 1 ? 's' : ''} ${esc(g.sides.join(', '))} · ${esc(g.dims)}</small>
    <div class="pills">${pillL('Matériau', 'nset', opts('mat', OMAT), 'ng:' + g.key + ':mat:' + f('mat'))}${g.glass ? pillL('Vitrage', 'nset', opts('glz', OGLZ), 'ng:' + g.key + ':glz:' + f('glz')) : ''}${g.ext ? pillL('Volets', 'nset', opts('shut', OSHUT), 'ng:' + g.key + ':shut:' + f('shut')) : ''}</div>
    <p class="ntl">Teinte${g.col === '*' ? ' <small>(différente selon les ouvertures : choisissez-en une pour toutes)</small>' : ''}</p>${sw('g:' + g.key, gCol(g, N))}
    <input class="f" placeholder="Détails : petits bois, profil, poignée, ventilation…" data-ntx="g:${esc(g.key)}:det" value="${esc(n.det || '')}"${ro ? ' disabled' : ''}></div>`;
  };
  const prow = p => {
    const v = N.p[p.k] || {};
    return `<div class="ntp"><b>${p.n}</b>
    ${p.ex.length ? `<label><span>Avant travaux</span>${pill('nset', [['np:' + p.k + ':ex:', '—'], ...p.ex.map(t => ['np:' + p.k + ':ex:' + t, t])], 'np:' + p.k + ':ex:' + (v.ex || ''))}</label>` : ''}
    <label><span>Après travaux</span>${pill('nset', [['np:' + p.k + ':pr:', '—'], ...p.pr.map(t => ['np:' + p.k + ':pr:' + t, t])], 'np:' + p.k + ':pr:' + (v.pr || ''))}</label>
    ${p.ph !== '' ? `<input class="f" placeholder="Teinte, précision : ${esc(p.ph)}" data-ntx="p:${p.k}:col" value="${esc(v.col || '')}"${ro ? ' disabled' : ''}>` : ''}</div>`;
  };
  return `<h3>Notice des matériaux</h3><div class="pvc ntc0"><div class="pvh"><span class="dpc">DPC11</span><b>Matériaux et modalités d'exécution</b><em class="dps" data-pst="${st}">${st === 'ok' ? 'Prête' : st === 'part' ? 'À compléter' : 'À faire'}</em></div>
  <p class="note" style="margin:6px 0 10px">L'architecte des Bâtiments de France lit ici, élément par élément, ce qui existe, ce qui est prévu et la teinte. Les menuiseries viennent du plan ; choisir un matériau ici le note aussi sur les ouvertures.</p>
  ${G.length ? `<p class="ntl">Menuiseries extérieures</p><div class="ntgs">${G.map(gcard).join('')}</div>` : '<p class="note">Aucune menuiserie de façade à créer ou à remplacer sur le plan.</p>'}
  <p class="ntl" style="margin-top:14px">Autres éléments</p><div class="ntps">${P.map(prow).join('')}</div>
  <p class="ntl" style="margin-top:14px">Modalités d'exécution</p>
  <div class="ntm">${M.map(m => `<label><input type="checkbox" data-nmod="${m.k}"${m.on ? ' checked' : ''}${ro ? ' disabled' : ''}> ${esc(m.t)}</label>`).join('')}</div>
  <div class="ntw"><label><span>Travaux réalisés</span>${pill('nset', WHO.map(([v, t]) => ['nw:who:' + v, t]), 'nw:who:' + N.who)}</label>
  <label><span>Début prévu</span><input class="f" type="month" data-ntx="w:start" value="${esc(N.start)}"${ro ? ' disabled' : ''}></label>
  <label><span>Durée</span><input class="f" placeholder="ex. 3 mois" data-ntx="w:dur" value="${esc(N.dur)}"${ro ? ' disabled' : ''}></label></div>
  <textarea class="f" rows="3" placeholder="Autres précisions (facultatif)" data-ntx="w:free"${ro ? ' disabled' : ''}>${esc(N.free)}</textarea>
  <button class="b ${st === 'ok' ? 'p ' : ''}w" data-ndl style="margin-top:10px">Télécharger la notice (PDF A4)</button></div>`;
}

// ------------------------------------------------------------------ PDF
const clean = t => fr(String(t ?? '').replace(/[\u202f\u00a0]/g, ' ').replace(/œ/g, 'oe').replace(/Œ/g, 'OE').replace(/[’‘]/g, '\'').replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/×/g, 'x').replace(/[^\x09\x0a\x20-\x7e\u00a0-\u00ff]/g, ''));
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** Lignes du tableau « matériaux et teintes » : [élément, existant, projet, teinte / précisions]. */
export function noticeRows(F) {
  const G = groups(), N = NOTE(), rows = [];
  for (const g of G) {
    const n = N.g[g.key] || {}, carac = [g.mat && g.mat !== '*' ? OMAT[g.mat] : '', g.glass && g.glz && g.glz !== '*' ? OGLZ[g.glz].toLowerCase() : '', g.ext && g.shut && g.shut !== '*' && g.shut !== 'aucun' ? OSHUT[g.shut].toLowerCase() : ''].filter(Boolean).join(', ');
    rows.push([`${g.n}${g.ops.length > 1 ? ' (' + g.ops.length + ')' : ''}\nFaçade${g.sides.length > 1 ? 's' : ''} ${g.sides.join(', ')}\n${g.dims}`,
      g.st === 'neuf' ? 'Pas d\'ouverture (mur plein)' : 'Menuiserie existante à remplacer',
      `${g.st === 'neuf' ? 'Création' : 'Remplacement'}${carac ? ' : ' + carac : ''}`, [teinteTxt(gCol(g, N)), n.det].filter(Boolean).join('\n')]);
  }
  const rc = roofChanges(), rf = mainSec() || roofCfg();
  if (rc.neuf.length) rows.push([`Fenêtres de toit (${rc.neuf.length})\n${[...new Set(rc.neuf.map(w => winLabel(w, ' x ') + ' cm'))].join(', ')}`, matTxt(rf.mat, rf.tei) || 'Couverture', 'Création : fenêtres de toit encastrées dans le plan de la couverture', N.p.velux?.col || 'Cadre gris anthracite, sans volet extérieur apparent']);
  if (rc.demol.length) rows.push([`Fenêtres de toit supprimées (${rc.demol.length})`, 'Fenêtres de toit', 'Couverture refaite à l\'identique', '']);
  for (const p of POSTES.filter(p => !p.only || p.only(F))) { const v = { ...(p.k === 'fac' ? { ex: facBefore(), pr: facChanges() ? facAfter() : 'Inchangées' } : {}), ...(p.k === 'toit' ? { ex: matTxt(rf.mat, rf.tei), pr: rc.mat ? matTxt(secMatP(rc.matS[0]), secTeiP(rc.matS[0])) : '' } : {}), ...(N.p[p.k] || {}) }; if (!v.pr && !v.ex) continue; rows.push([p.n, v.ex || '-', v.pr || '-', v.col || '']) }
  return rows;
}

export async function downloadNotice(F, V) {
  try {
    const { jsPDF } = await import('jspdf'), doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    writeNotice(doc, F, V, true);
    const name = meta().name || 'Ma maison';
    doc.setProperties({ title: `${name} — notice DPC11`, creator: 'Ma Réno' }); doc.save(`${name} - DPC11 notice materiaux.pdf`.replace(/[\\/:*?"<>|]+/g, '-'));
  } catch (e) { console.error(e); toast(navigator.onLine ? 'Le document n\'a pas pu être créé. Vos réponses sont gardées : réessayez.' : echecPdf(), false) }
}

/** Écrit la notice dans un document jsPDF (nouvelle page A4 portrait sauf si first). */
export function writeNotice(doc, F, V, first = false) {
  if (!first) doc.addPage('a4', 'portrait');
  const W = 210, M = 18, X1 = W - M, N = NOTE(), D = decl(), s = site(), U = urba(), Pa = parcels();
  let y = 20;
  const page = () => { doc.addPage('a4', 'portrait'); y = 20 };
  const need = h => { if (y + h > 280) page() };
  const txt = (t, o = {}) => { doc.setFont('helvetica', o.b ? 'bold' : 'normal'); doc.setFontSize(o.s || 10); doc.setTextColor(o.c || 0); const L = doc.splitTextToSize(clean(t), o.w || X1 - M - (o.x || 0)); const lh = (o.s || 10) * .42; need(L.length * lh); doc.text(L, M + (o.x || 0), y); y += L.length * lh + (o.after ?? 1.5); return L.length };
  const h2 = t => { y += 3; need(12); doc.setFillColor(22, 23, 27); doc.rect(M, y - 4.2, 2, 5.2, 'F'); txt(t, { b: true, s: 11.5, x: 4, after: 3 }) };
  // en-tête
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(255); doc.setFillColor(22, 23, 27); doc.roundedRect(M, y - 4.5, 17, 6.5, 1.2, 1.2, 'F'); doc.text('DPC11', M + 8.5, y, { align: 'center' }); doc.setTextColor(0);
  y += 9; txt('Notice des matériaux et des modalités d\'exécution des travaux', { b: true, s: 16, after: 2 });
  txt('Déclaration préalable - pièce DPC11 (cerfa 16702)', { s: 9.5, c: 90, after: 6 });
  const adr = s ? s.label : '', who = [D.prenom, D.nom.toLocaleUpperCase('fr-FR')].filter(Boolean).join(' ');
  for (const [k, v] of [['Projet', meta().name || ''], ['Adresse du terrain', adr], ['Références cadastrales', Pa.map(p => `${p.pre !== '000' ? p.pre + ' ' : ''}${p.sec.replace(/^0(?=.)/, '')} ${+p.num}`).join(', ')], ['Déclarant', who]]) if (v) { const y0 = y; txt(k, { s: 9, c: 90, after: 0 }); y = y0; txt(v, { s: 10, x: 45, w: X1 - M - 45, after: 1.6 }) }
  h2('1. Le projet');
  txt(D.desc || autoDesc(F, V), { after: 2 });
  const prot = U && !U.err ? U.sup.map(x => `${PROT[x.k][1]} : ${x.n}`) : [];
  if (prot.length) txt('Le terrain est situé en ' + prot.join(' ; ').replace(/^Abords/, 'abords').replace(/^Site/, 'site') + '.', { after: 2 });
  if (U && U.zone && U.zone.lib && !U.err) txt(`Document d'urbanisme : ${U.doc || ''}${U.zone.lib && U.doc !== 'PSMV' ? ', zone ' + U.zone.lib : ''}.`, { s: 9.5, c: 60 });
  // tableau
  h2('2. Matériaux et teintes');
  const rows = noticeRows(F), cw = [44, 38, 48, X1 - M - 130], hd = ['Élément', 'Existant', 'Projet', 'Teinte, précisions'];
  const row = (r, head) => {
    doc.setFontSize(head ? 8.5 : 9); doc.setFont('helvetica', head ? 'bold' : 'normal');
    const L = r.map((c, i) => doc.splitTextToSize(clean(c), cw[i] - 3)), h = Math.max(...L.map(l => l.length)) * (head ? 3.6 : 3.9) + 3.2;
    if (y + h > 280) { page(); if (!head) row(hd, true) }
    if (head) { doc.setFillColor(238, 236, 230); doc.rect(M, y, X1 - M, h, 'F') }
    let x = M; L.forEach((l, i) => { doc.setFont('helvetica', head || i === 0 ? 'bold' : 'normal'); doc.text(l, x + 1.5, y + 4); x += cw[i] });
    doc.setDrawColor(200); doc.line(M, y + h, X1, y + h); y += h;
  };
  if (rows.length) { row(hd, true); for (const r of rows) row(r) } else txt('Aucun élément extérieur modifié.', { c: 90 });
  y += 2;
  // modalités
  h2('3. Modalités d\'exécution');
  const M_ = modals(F).filter(m => m.on);
  for (const m of M_) { need(6); doc.setFillColor(0); doc.circle(M + 1.5, y - 1.2, .55, 'F'); txt(m.t, { x: 5, after: 1.4 }) }
  const st = N.start ? (() => { const [a, b] = N.start.split('-'); return `${MOIS[+b - 1]} ${a}` })() : '';
  txt([WHO.find(w => w[0] === N.who)?.[1].replace(/^Par/, 'Travaux réalisés par').replace(/^En partie/, 'Travaux réalisés en partie') + '.', st ? `Début prévu : ${st}.` : '', N.dur ? `Durée estimée : ${N.dur}.` : ''].filter(Boolean).join(' '), { after: 2 });
  if (N.free) txt(N.free, { after: 2 });
  y += 4; need(14); doc.setDrawColor(180); doc.line(M, y, X1, y); y += 5;
  const d = new Date(); txt(`Fait le ${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}${D.lieu ? ', à ' + D.lieu : ''}.`, { s: 9.5, c: 60 });
  txt('Pièce jointe : plans de façades DPC4 (couleurs et menuiseries repérées), photographies DPC7 et DPC8.', { s: 9, c: 90 });
}

export function init() {
  const sheet = () => import('./panels').then(m => m.sheet());
  document.addEventListener('click', e => {
    if (S.ro) return;
    const st = e.target.closest('[data-nset]');
    if (st && !st.matches('.pill')) {
      const [t, a, b, ...rest] = st.dataset.nset.split(':'), v = rest.join(':');
      if (t === 'ng') { if (v === '*') return; const g = groups().find(x => x.key === a); if (!g) return; commit('Menuiseries précisées', () => { for (const o of g.ops) put('openings', { ...o, [b]: v }) }) }
      else if (t === 'np') saveN(n => { n.p = { ...n.p, [a]: { ...(n.p[a] || {}), [b]: v } } });
      else if (t === 'nw') saveN(n => { n[a] = b });
      sheet(); return;
    }
    const c = e.target.closest('[data-ncol]'); if (c) { const [, key, col] = c.dataset.ncol.match(/^g:(.*):([^:]+)$/) || []; if (key) { const g = groups().find(x => x.key === key); if (g) { const nv = gCol(g) === col ? '' : col; commit('Teinte des menuiseries', () => { for (const o of g.ops) put('openings', { ...o, col: nv }) }); saveN(n => { if (n.g[key]) n.g = { ...n.g, [key]: { ...n.g[key], col: '' } } }) } sheet() } return }
    if (e.target.closest('[data-ndl]')) { import('./dossier').then(m => { const F = m.dpFacts(); downloadNotice(F, m.dpVerdict(F)) }) }
  });
  document.addEventListener('change', e => {
    if (S.ro) return; const t = e.target;
    if (t.dataset.nmod) { const ks = [...document.querySelectorAll('[data-nmod]')].filter(x => x.checked).map(x => x.dataset.nmod); saveN(n => { n.m = ks }); return }
    if (t.dataset.ncolt) { const key = t.dataset.ncolt.replace(/^g:/, ''), g = groups().find(x => x.key === key), v = t.value.trim(); if (g) commit('Teinte des menuiseries', () => { for (const o of g.ops) put('openings', { ...o, col: v }) }); sheet(); return }
    if (t.dataset.ntx) { const [k, a, ...r] = t.dataset.ntx.split(':'), v = t.value; if (k === 'w') saveN(n => { n[a] = v }); else if (k === 'p') saveN(n => { n.p = { ...n.p, [a]: { ...(n.p[a] || {}), [r[0]]: v } } }); else if (k === 'g') { const key = t.dataset.ntx.slice(2, t.dataset.ntx.lastIndexOf(':')), f = t.dataset.ntx.slice(t.dataset.ntx.lastIndexOf(':') + 1); saveN(n => { n.g = { ...n.g, [key]: { ...(n.g[key] || {}), [f]: v } } }) } }
  });
}
