// @ts-nocheck
/* Cerfa 16702*03 (déclaration préalable, constructions et travaux) prérempli.
   On remplit le PDF officiel (formulaire à champs, dans public/cerfa) avec pdf-lib, sans l'aplatir :
   il reste modifiable dans n'importe quel lecteur PDF.
   Rempli d'après la maquette : terrain et cadastre (site), nature des travaux et description,
   niveaux, emprise au sol, tableau des surfaces de plancher (ligne Logement), périmètres protégés,
   bordereau des pièces jointes. Le déclarant (identité, adresse) est saisi une fois dans l'onglet Dossier. */
import { C, S, esc, levels, meta, roomsOf } from './state';
import { commit, put, toast } from './save';
import { V } from './vars';
import { site } from './site';
import { garderOutils } from './outils-pdf';
import { RMATS, RTYPES, matTxt, roofCfg, roofChanges, secMatP, secTeiP, winLabel } from './roof';
import { opPh } from './phase';
import { facAfter, facBefore, facCfg, facChanges } from './facade';
import { OK } from './openings';
import { OMAT } from './openings';

export const CERFA_URL = '/cerfa/cerfa-16702-03.pdf';
const n1 = v => (Math.round(v * 10) / 10).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const pl = (n, s, p = s + 's') => `${n} ${n > 1 ? p : s}`;
export const decl = () => ({ nom: '', prenom: '', naiss: '', ncom: '', ndep: '', npays: 'France', num: '', voie: '', lieudit: '', cp: '', loc: '', tel: '', email: '', mailok: false, same: true, lot: '', cu: '', cuDate: '', zac: '', afu: '', pup: '', clot: false, usage: 'principale', parkA: '', parkB: '', lieu: '', desc: '', ...((meta().dp || {}).decl || {}) });

/** « 12 bis rue des Lilas 35000 Rennes » → numéro, voie, code postal, localité. */
export function splitAddr(label) {
  const s = String(label || '').trim(), m = s.match(/^(\d+\s?(?:bis|ter|quater|[a-d])?)?\s*(.*?)\s*(\d{5})\s+(.+)$/i);
  return m ? { num: (m[1] || '').trim(), voie: m[2].trim(), cp: m[3], loc: m[4].trim() } : { num: '', voie: s, cp: '', loc: '' };
}
/** Parcelles retenues (préfixe, section, numéro, superficie) d'après l'identifiant cadastral (IDU, 14 caractères). */
export function parcels() {
  const s = site(); if (!s) return [];
  return s.data.parcels.filter(x => s.sel.includes(x.id)).map(x => ({ pre: String(x.id).slice(5, 8) || '000', sec: String(x.s || String(x.id).slice(8, 10)).padStart(2, '0'), num: String(x.n || '').padStart(4, '0'), c: +x.c || 0 }));
}

/** Description courte des travaux, tirée de la maquette. */
export function autoDesc(F, V) {
  const parts = [], R = Object.values(C.rooms || {}), nv = R.filter(r => r.ph === 'neuf' && r.type !== 'exterieur'), dm = R.filter(r => r.ph === 'demol');
  if (nv.length) parts.push(`extension de la maison de ${n1(F.sdpCree)} m² de surface de plancher (${nv.map(r => r.n).join(', ')}), emprise au sol créée ${n1(F.empCree)} m²`);
  if (dm.length) parts.push(`démolition de ${n1(F.sdpSupp)} m² (${dm.map(r => r.n).join(', ')})`);
  const kinds = L => { const c = {}; for (const o of L) { const n = (OK[o.kind]?.n || 'ouverture').toLowerCase(); c[n] = (c[n] || 0) + 1 } return Object.entries(c).map(([n, k]) => k > 1 ? `${k} ${n.replace(/^(\S+)/, '$1s')}` : `1 ${n}`).join(', ') };
  if (F.ouv.neuf.length) parts.push(`création en façade de ${kinds(F.ouv.neuf)}`);
  if (F.ouv.demol.length) parts.push(`suppression (rebouchage) de ${kinds(F.ouv.demol)}`);
  if (F.ouv.remplace.length) { const m = [...new Set(F.ouv.remplace.map(o => OMAT[o.mat || ''] ).filter(x => x && x !== 'Non précisé'))]; parts.push(`remplacement de ${pl(F.ouv.remplace.length, 'menuiserie extérieure', 'menuiseries extérieures')}${m.length ? ' (' + m.join(', ').toLowerCase() + ')' : ''}`) }
  if (facChanges()) parts.push(facCfg().matP === 'ite' ? `isolation des façades par l'extérieur, finition ${facAfter().replace(/^Isolation par l'extérieur, /, '').toLowerCase()}` : `ravalement des façades : ${facAfter().toLowerCase()} (existant : ${facBefore().toLowerCase()})`);
  { const rc = roofChanges(), c = roofCfg();
    if (rc.neuf.length) parts.push(`création de ${pl(rc.neuf.length, 'fenêtre de toit', 'fenêtres de toit')} (${[...new Set(rc.neuf.map(w => winLabel(w)))].join(', ')} cm)`);
    if (rc.demol.length) parts.push(`suppression de ${pl(rc.demol.length, 'fenêtre de toit', 'fenêtres de toit')}`);
    if (rc.mat) { const re = rc.matS.filter(x => x.matP && x.matP !== x.mat), te = rc.matS.filter(x => !(x.matP && x.matP !== x.mat));
      if (re.length) parts.push(`réfection de la couverture en ${[...new Set(re.map(x => matTxt(secMatP(x), secTeiP(x)).toLowerCase()))].join(' et ')}`);
      if (te.length) parts.push(`couverture en ${[...new Set(te.map(x => matTxt(x.mat, secTeiP(x)).toLowerCase()))].join(' et ')} (changement de teinte)`) }
    for (const x of rc.secs) parts.push(x.ph === 'neuf' ? `création d'une toiture ${RTYPES[x.type] ? RTYPES[x.type].toLowerCase().replace(/ \(.*\)/, '') : ''} en ${matTxt(x.mat, x.tei).toLowerCase()}${x.type !== 'plat' ? `, pente ${x.pente}°` : ''}${x.n ? ` (${x.n})` : ''}` : `dépose de la toiture${x.n ? ` (${x.n})` : ''}`);
    if (V.toit && !rc.any) parts.push('modification de la toiture') }
  const t = parts.join(' ; ');
  return t ? `Travaux sur une maison individuelle existante : ${t}.` : 'Travaux sur une maison individuelle existante.';
}

/** Tous les champs du cerfa : { nom du champ: texte } et { nom de case: true }. */
export function cerfaValues(F, A, V, P) {
  const D = decl(), s = site(), T = s ? splitAddr(s.label) : { num: '', voie: '', cp: '', loc: '' }, ad = D.same && s ? T : D, tx = {}, ck = {};
  const set = (k, v) => { if (v !== undefined && v !== null && String(v).trim() !== '') tx[k] = String(v) };
  // 1. déclarant (particulier)
  set('D1N_nom', D.nom.toLocaleUpperCase('fr-FR')); set('D1P_prenom', D.prenom);
  if (D.naiss) { const [y, m, d] = D.naiss.split('-'); set('D1A_naissance', `${d}${m}${y}`) }
  set('D1C_commune', D.ncom); set('D1D_dept', D.ndep); set('D1E_pays', D.npays);
  // 2. coordonnées
  set('D3N_numero', ad.num); set('D3V_voie', ad.voie); set('D3W_lieudit', D.same ? '' : D.lieudit); set('D3L_localite', ad.loc); set('D3C_code', ad.cp);
  set('D3T_telephone', String(D.tel || '').replace(/\D/g, '').slice(-10));
  if (D.email && D.email.includes('@')) { const [a, b] = D.email.split('@'); set('D5GE1_email', a); set('D5GE2_email', b); if (D.mailok) ck.D5A_acceptation = true }
  // 3. terrain
  set('T2Q_numero', T.num); set('T2V_voie', T.voie); set('T2L_localite', T.loc); set('T2C_code', T.cp);
  const Pc = parcels(), suf = ['', 'P2', 'P3'];
  Pc.slice(0, 3).forEach((p, i) => { const k = suf[i]; set(`T2F${k}_prefixe`, p.pre); set(`T2S${k}_section`, p.sec); set(`T2N${k}_numero`, p.num); set(`T2T${k}_superficie`, p.c ? String(p.c) : '') });
  if (Pc.length) set('D5T_total', String(Pc.reduce((a, p) => a + p.c, 0)));
  // 3.2 situation juridique du terrain (oui / non / je ne sais pas)
  const T3 = { cu: ['T3A_CUoui', 'T3H_CUnon', 'T3B_CUnc'], lot: ['T3I_lotoui', 'T3L_lotnon', 'T3S_lotnc'], zac: ['T3J_ZACoui', 'T3Q_ZACnon', 'T3T_ZACnc'], afu: ['T3G_AFUoui', 'T3R_AFUnon', 'T3E_AFUnc'], pup: ['T3P_PUPoui', 'T3C_PUPnon', 'T3F_PUPnc'] };
  for (const [k, b] of Object.entries(T3)) { const i = ['oui', 'non', 'nsp'].indexOf(D[k]); if (i >= 0) ck[b[i]] = true }
  if (D.cu === 'oui' && D.cuDate) { const [y, m, d] = D.cuDate.split('-'); set('T3N_dates', `${d}/${m}/${y}`) }
  // 4.1 nature des travaux
  ck.C2ZB1_existante = true; if (D.clot) ck.C2ZC3_cloture = true; set('C2ZD1_description', D.desc || autoDesc(F, V));
  // 4.2 informations complémentaires
  const nv = Object.values(C.rooms || {}).filter(r => r.ph === 'neuf' && r.type !== 'exterieur');
  if (nv.some(r => /v[ée]randa/i.test(r.n))) ck.C5ZE3_veranda = true;
  if (nv.some(r => !/v[ée]randa/i.test(r.n))) ck.C5ZK1_extension = true;
  ck.C5ZD1_personnel = true; ck[D.usage === 'secondaire' ? 'C2ZF2_secondaire' : 'C2ZF1_principale'] = true;
  const L = levels(), g = L.find(l => l.ground) || L.find(l => (+l.o || 0) >= 0) || L[0], go = g ? +g.o || 0 : 0;
  const used = l => Object.values(C.rooms || {}).some(r => r.lvl === l.id && r.ph !== 'demol');
  set('C5ZJ1_niveaux', String(L.filter(l => (+l.o || 0) >= go && used(l)).length)); set('C5ZJ2_dessous', String(L.filter(l => (+l.o || 0) < go && used(l)).length));
  // 4.3 emprise au sol
  set('W3ES1_avanttravaux', n1(F.empE)); set('W3ES2_creee', n1(F.empCree)); set('W3ES3_supprimee', n1(F.empSupp));
  // 4.4 surfaces de plancher : habitation / logement (A existante, B créée, D supprimée, F totale) et totaux
  const tot = F.sdpE + F.sdpCree - F.sdpSupp;
  for (const r of ['L', 'S']) { set(`W2${r}A1`, n1(F.sdpE)); set(`W2${r}B1`, n1(F.sdpCree)); set(`W2${r}D1`, n1(F.sdpSupp)); set(`W2${r}F1`, n1(tot)) }
  // 4.5 stationnement
  set('S1A_stationnementavant', D.parkA); set('S1M_stationnementapres', D.parkB !== '' ? D.parkB : D.parkA);
  // 5. législation connexe : « non » par défaut (cas d'une maison), périmètres d'après les réponses
  for (const k of ['X1T0_eau', 'X1E0_environnement', 'X1D0_derogation', 'X1C0_classe', 'X1A0_ABF', 'X1L0_legislation', 'X1U0_raccordement', 'X1V0_toiture']) ck[k] = true;
  const pr = A.prots || [A.prot === 'oui' ? 'mh' : A.prot];
  if (pr.includes('mh')) ck.X2H_historique = true;
  if (pr.includes('spr')) ck.X2R_remarquable = true;
  if (pr.includes('classe')) ck.X2C_classe = true;
  // 7. engagement (la signature reste à faire)
  set('E1L_lieu', D.lieu || ad.loc); const d = new Date(); set('E1D_date', `${String(d.getDate()).padStart(2, '0')}${String(d.getMonth() + 1).padStart(2, '0')}${d.getFullYear()}`);
  // récépissé : nom du déposant
  set('R2N_deposant', [D.prenom, D.nom.toLocaleUpperCase('fr-FR')].filter(Boolean).join(' '));
  // bordereau des pièces jointes
  const BOX = { DPC1: 'P5PA2', DPC2: 'P5PB1', DPC3: 'P3GE1', DPC4: 'P3GD1', DPC5: 'P5PC1', DPC6: 'P3GF1', DPC7: 'P3GG1', DPC8: 'P3GH1', 'DPC8-1': 'P4LC1', DPC11: 'P4CD1' };
  for (const p of P) if (p.req && BOX[p.c]) ck[BOX[p.c]] = true;
  return { tx, ck };
}

const SITU = 'situation juridique du terrain';
/** Nombre de réponses données sur la situation juridique du terrain. */
const sitN = D => T3Q.filter(([k]) => D[k]).length;
/** Ce qui manque encore pour un cerfa complet. */
export function cerfaMissing() {
  const D = decl(), s = site(), m = [];
  if (!D.nom || !D.prenom) m.push('nom et prénom');
  if (!D.naiss || !D.ncom) m.push('date et lieu de naissance');
  if (!(D.same && s) && (!D.voie || !D.cp || !D.loc)) m.push('votre adresse');
  if (!s) m.push('adresse et parcelle du terrain (Situer la maison)');
  if (sitN(D) < T3Q.length) m.push(SITU);
  return m;
}

// caractères hors de la police standard du PDF (WinAnsi) remplacés
const clean = t => String(t).replace(/[\u202f\u00a0]/g, ' ').replace(/[≈]/g, '~').replace(/[^\x09\x0a\x0d\x20-\x7e\u00a0-\u00ff\u0152\u0153\u0160\u0161\u0178\u017d\u017e\u2013\u2014\u2018\u2019\u201a\u201c\u201d\u201e\u2020\u2021\u2022\u2026\u2030\u2039\u203a\u20ac\u2122]/g, '');

/** Formulaire officiel et outil PDF gardés sur l'appareil dès la première ouverture du Dossier : le cerfa se crée ensuite sans réseau. */
const BOITE = 'mareno-cerfa';
let garde = false, forme = false, enCours = null;
const boite = () => typeof caches === 'undefined' ? Promise.resolve(null) : caches.open(BOITE).catch(() => null);
const HORS = 'Le formulaire officiel demande une connexion la première fois.';
async function formulaire() {
  const b = await boite(), deja = b && await b.match(CERFA_URL);
  if (deja) { forme = true; return deja.arrayBuffer() }
  const res = await fetch(CERFA_URL).catch(() => { throw new Error(HORS) }); if (!res.ok) throw new Error('cerfa ' + res.status);
  const copie = res.clone(), octets = await res.arrayBuffer();
  if (String.fromCharCode(...new Uint8Array(octets, 0, 4)) !== '%PDF') throw new Error('cerfa : réponse inattendue');
  if (b) await b.put(CERFA_URL, copie).then(() => { forme = true }, () => {});
  return octets;
}
/** À l'ouverture du Dossier. Rien n'est téléchargé si l'appareil demande d'économiser les données. */
function preparerCerfa() {
  if (garde || enCours || navigator.connection?.saveData) return;
  enCours = Promise.all([formulaire(), import('pdf-lib').then(garderOutils)]).then(([, outil]) => { garde = forme && outil }, () => {}).then(() => { enCours = null; const e = document.getElementById('cfoff'); if (e) e.textContent = offTxt() });
}
const offTxt = () => garde ? 'Formulaire officiel gardé sur cet appareil : le cerfa se crée aussi sans connexion.' : HORS;

export async function downloadCerfa(F, A, V, P) {
  toast('Préparation du cerfa…', false);
  const [{ PDFDocument }, octets] = await Promise.all([import('pdf-lib'), formulaire()]);
  const pdf = await PDFDocument.load(octets), form = pdf.getForm(), { tx, ck } = cerfaValues(F, A, V, P);
  let n = 0;
  for (const [k, v] of Object.entries(tx)) { try { const f = form.getTextField(k), ml = f.getMaxLength(); if (k === 'C2ZD1_description') { try { f.setFontSize(10) } catch (_) { f.acroField.setDefaultAppearance('/Helv 10 Tf 0 g') } } f.setText(clean(ml ? String(v).slice(0, ml) : v)); n++ } catch (e) { console.warn('cerfa', k, e.message) } }
  for (const k of Object.keys(ck)) { try { form.getCheckBox(k).check(); n++ } catch (e) { console.warn('cerfa', k, e.message) } }
  const bytes = await pdf.save(), url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })), a = document.createElement('a');
  const name = (meta().name || 'Ma maison').replace(/[\\/:*?"<>|]+/g, '-');
  a.href = url; a.download = `${name} - cerfa 16702 declaration prealable.pdf`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast(`Cerfa prérempli : ${n} champs. Relisez-le, puis datez et signez.`, false);
}

// ------------------------------------------------------------------ vue (section de l'onglet Dossier)
/** Sections ouvertes ou fermées par la personne : gardé quand le panneau est redessiné, jamais replié pendant la saisie. */
const OPEN = {};
const isOpen = (k, d) => (OPEN[k] ?? (OPEN[k] = d)) ? ' open' : '';
const decTxt = miss => miss.some(x => /^(nom|date|votre)/.test(x)) ? ' · à compléter' : ' · complet';
const sitTxt = D => sitN(D) < T3Q.length ? ` · ${pl(sitN(D), 'réponse')} sur ${T3Q.length}` : ' · complet';
const nonTxt = D => sitN(D) ? 'Non pour le reste' : 'Non à tout';
const missTxt = miss => miss.length ? `À compléter : ${esc(miss.join(', '))}. Vous pouvez aussi le faire dans le PDF.` : '';
/** Met à jour les mentions « complet » sur place : redessiner la page ferait perdre le clavier au milieu des réponses. */
function live() {
  const D = decl(), miss = cerfaMissing(), $ = id => document.getElementById(id), full = sitN(D) >= T3Q.length; if (!$('cfsit')) return;
  $('cfdec').textContent = decTxt(miss); $('cfsit').textContent = sitTxt(D); $('cfcu').hidden = D.cu !== 'oui';
  $('cfmiss').hidden = !miss.length; $('cfmiss').innerHTML = missTxt(miss);
  const a = $('cfall'); if (a) { a.hidden = full; a.querySelector('button').textContent = nonTxt(D) }
}
const inp = (k, v, lab, o = '') => `<label>${lab}<input class="f" data-dpd="${k}" value="${esc(v)}"${o}${S.ro ? ' disabled' : ''}></label>`;
export function vCerfa(F, A, V, P) {
  setTimeout(preparerCerfa, 0);
  const D = decl(), s = site(), miss = cerfaMissing(), T = s ? splitAddr(s.label) : null, Pc = parcels();
  const { tx, ck } = cerfaValues(F, A, V, P), auto = Object.keys(tx).length + Object.keys(ck).length;
  return `<h3>Formulaire cerfa 16702*03</h3>
  <p class="note" style="margin-top:0">Le formulaire officiel, prérempli : ${auto} champs remplis d'après la maquette et vos réponses. Il reste modifiable dans un lecteur PDF.</p>
  <div class="cfs">
   <div class="cfr"><span>Terrain</span><b>${s ? esc(T.num + ' ' + T.voie + ', ' + T.cp + ' ' + T.loc) : 'À situer'}</b>${Pc.length ? `<small>Parcelle${Pc.length > 1 ? 's' : ''} ${Pc.map(p => `${p.sec.replace(/^0/, '')} ${+p.num}`).join(', ')} · ${Pc.reduce((a, p) => a + p.c, 0).toLocaleString('fr-FR')} m²</small>` : ''}</div>
   <div class="cfr"><span>Surfaces</span><b>${n1(F.sdpE)} → ${n1(F.sdpE + F.sdpCree - F.sdpSupp)} m² de plancher</b><small>Emprise au sol ${n1(F.empE)} → ${n1(F.empP)} m²</small></div>
  </div>
  <details class="dpo" data-cfo="dec"${isOpen('dec', true)}><summary>Déclarant<span id="cfdec">${decTxt(miss)}</span></summary>
  <p class="note" style="margin-top:6px">Gardé avec la maison : visible par les personnes avec qui vous la partagez.</p>
  <fieldset class="cfg"><legend>Identité</legend><div class="fg">${inp('nom', D.nom, 'Nom', ' autocomplete="family-name"')}${inp('prenom', D.prenom, 'Prénom', ' autocomplete="given-name"')}
   <label>Date de naissance<input class="f" type="date" autocomplete="bday" data-dpd="naiss" value="${esc(D.naiss)}"${S.ro ? ' disabled' : ''}></label>${inp('ncom', D.ncom, 'Commune de naissance')}
   ${inp('ndep', D.ndep, 'Département de naissance', ' inputmode="numeric" maxlength="3" placeholder="35"')}${inp('npays', D.npays, 'Pays de naissance')}</div></fieldset>
  <fieldset class="cfg"><legend>Contact</legend><div class="fg">${inp('tel', D.tel, 'Téléphone', ' type="tel" inputmode="tel" autocomplete="tel"')}${inp('email', D.email, 'Adresse électronique', ' type="email" inputmode="email" autocomplete="email"')}</div>
  <label class="chkl"><input type="checkbox" data-dpd="mailok"${D.mailok ? ' checked' : ''}${S.ro ? ' disabled' : ''}> Recevoir les réponses de la mairie par voie électronique</label></fieldset>
  <fieldset class="cfg"><legend>Adresse</legend>
  <label class="chkl"><input type="checkbox" data-dpd="same"${D.same ? ' checked' : ''}${S.ro ? ' disabled' : ''}> J'habite à l'adresse du terrain</label>
  ${D.same && s ? '' : `<div class="fg">${inp('num', D.num, 'Numéro')}${inp('voie', D.voie, 'Voie')}${inp('cp', D.cp, 'Code postal', ' inputmode="numeric" maxlength="5" autocomplete="postal-code"')}${inp('loc', D.loc, 'Localité', ' autocomplete="address-level2"')}</div>`}</fieldset>
  </details>
  <details class="dpo" data-cfo="sit"${isOpen('sit', sitN(D) < T3Q.length)}><summary>Situation juridique du terrain<span id="cfsit">${sitTxt(D)}</span></summary>
  <p class="note" style="margin-top:6px">Indiqué dans l'acte de vente ou par le notaire. En cas de doute, « Je ne sais pas » est accepté.</p>
  ${S.ro ? '' : `<div class="cfall" id="cfall"${sitN(D) < T3Q.length ? '' : ' hidden'}><button class="b s" data-cfnon>${nonTxt(D)}</button><small>Le cas le plus courant. Relisez ensuite les cinq réponses.</small></div>`}
  <div class="cft">${T3Q.map(([k, q, h]) => `<fieldset class="cfq"><legend><b>${q}</b>${h ? `<small>${h}</small>` : ''}</legend><div class="cfyn">${YNN.map(([v, n]) => `<label><input type="radio" name="cf-${k}" data-dpd="${k}" value="${v}"${D[k] === v ? ' checked' : ''}${S.ro ? ' disabled' : ''}><span>${n}</span></label>`).join('')}</div></fieldset>${k === 'cu' ? `<label id="cfcu"${D.cu === 'oui' ? '' : ' hidden'}><span><b>Date du certificat d'urbanisme</b></span><input class="f" type="date" data-dpd="cuDate" value="${esc(D.cuDate)}"${S.ro ? ' disabled' : ''}></label>` : ''}`).join('')}</div>
  </details>
  <details class="dpo" data-cfo="proj"${isOpen('proj', false)}><summary>Projet</summary>
  <label class="chkl"><input type="checkbox" data-dpd="clot"${D.clot ? ' checked' : ''}${S.ro ? ' disabled' : ''}> Les travaux comprennent aussi une clôture (création ou modification)</label>
  <label class="full" style="display:grid;gap:4px;margin-top:10px;font-size:14px;color:var(--mute);font-weight:600">Courte description des travaux<textarea class="f" data-dpd="desc" rows="5"${S.ro ? ' disabled' : ''}>${esc(D.desc || autoDesc(F, V))}</textarea></label>
  ${D.desc ? `<button class="lnk" data-dpdesc>Revenir au texte généré</button>` : '<p class="note" style="margin-top:4px">Texte généré d\'après la maquette : modifiez-le librement.</p>'}
  <div class="fg">${inp('parkA', D.parkA, 'Places de stationnement avant', ' inputmode="numeric"')}${inp('parkB', D.parkB, 'Après travaux', ' inputmode="numeric" placeholder="idem"')}
   <div class="pl"><span>Usage</span>${pillUsage(D.usage)}</div>${inp('lieu', D.lieu, 'Fait à', ` placeholder="${esc((D.same && T ? T.loc : D.loc) || 'Commune')}"`)}</div>
  </details>
  <p class="note" id="cfmiss" style="color:var(--ink)"${miss.length ? '' : ' hidden'}>${missTxt(miss)}</p>
  <button class="b p w" data-dpcerfa style="margin-top:12px">Télécharger le cerfa prérempli</button>
  <p class="note" id="cfoff">${offTxt()}</p>
  <p class="note">Rubriques laissées vides : logements créés (aucun), participation voirie et réseaux. La rubrique 5 est cochée « Non » partout, comme pour la plupart des maisons : vérifiez-la. Datez et signez avant le dépôt.</p>`;
}
const T3Q = [['lot', 'Le terrain est-il dans un lotissement ?', ''], ['cu', 'Avez-vous un certificat d\'urbanisme pour ce terrain ?', 'Souvent demandé par le notaire avant la vente.'], ['zac', 'Est-il dans une ZAC ?', 'Zone d\'aménagement concerté'], ['afu', 'Fait-il partie d\'une AFU ?', 'Association foncière urbaine'], ['pup', 'Est-il concerné par un PUP ?', 'Projet urbain partenarial']];
const YNN = [['oui', 'Oui'], ['non', 'Non'], ['nsp', 'Je ne sais pas']];
let pillUsage = u => `<select class="f" data-dpd="usage"${S.ro ? ' disabled' : ''}><option value="principale"${u !== 'secondaire' ? ' selected' : ''}>Résidence principale</option><option value="secondaire"${u === 'secondaire' ? ' selected' : ''}>Résidence secondaire</option></select>`;

export function init() {
  const saveAll = o => { const M = meta(), dp = M.dp || {}; commit('', () => put('meta', { ...M, id: 'house', dp: { ...dp, decl: { ...decl(), ...o } } })) }, save = (k, v) => saveAll({ [k]: v });
  document.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.cfo; if (k && e.target.isConnected) OPEN[k] = e.target.open }, true);
  document.addEventListener('change', e => {
    const el = e.target, k = el.dataset && el.dataset.dpd; if (!k || S.ro) return;
    save(k, el.type === 'checkbox' ? el.checked : el.value.trim());
    if (el.type === 'checkbox' || el.tagName === 'SELECT') import('./panels').then(m => m.sheet()); else live();
  });
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-cfnon]') || S.ro) return; const D = decl();
    saveAll(Object.fromEntries(T3Q.filter(([k]) => !D[k]).map(([k]) => [k, 'non'])));
    import('./panels').then(m => { V.sheetDirty = false; m.sheet(); document.querySelector('[data-dpd=lot]:checked')?.focus({ preventScroll: true }) });
  });
  document.addEventListener('click', e => { if (e.target.closest('[data-dpdesc]') && !S.ro) { save('desc', ''); import('./panels').then(m => m.sheet()) } });
}
