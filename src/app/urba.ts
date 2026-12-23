// @ts-nocheck
/* Règles d'urbanisme du terrain, lues sur le Géoportail de l'urbanisme (API Carto de l'IGN, sans clé) :
   - le document en vigueur (PLU, PLUi, PSMV, carte communale ou RNU) et la zone où tombe la maison ;
   - les servitudes patrimoniales : abords de monument historique (AC1), sites inscrits ou classés (AC2),
     site patrimonial remarquable (AC4).
   Le résultat est gardé dans meta.dp.urba (partagé avec la maison) et sert de réponse par défaut aux
   questions « zone U » et « secteur protégé » du dossier ; une réponse donnée à la main reste prioritaire. */
import { S, meta } from './state';
import { commit, put } from './save';
import { site } from './site';
import { houseC } from './photos';

const API = 'https://apicarto.ign.fr/api/gpu/';
const RAD = Math.PI / 180, RT = 6378137;
export const PROT = { ac1: ['mh', 'Abords de monument historique'], ac4: ['spr', 'Site patrimonial remarquable'], ac2: ['classe', 'Site inscrit ou classé'] };
const ORDER = ['spr', 'mh', 'classe'];

/** Position de la maison en longitude / latitude (le site est en mètres, x vers l'est, y vers le sud). */
export function houseLL(s = site()) {
  if (!s) return null;
  const [x, y] = houseC(), kx = RAD * RT * Math.cos(s.lat * RAD), ky = RAD * RT;
  return [+(s.lon + x / kx).toFixed(6), +(s.lat - y / ky).toFixed(6)];
}

export const urba = () => (meta().dp || {}).urba || MEM || null;
let MEM = null, BUSY = '';

/** Ce que la détection répond aux questions du dossier (rien si elle ne sait pas). */
export function urbaAns(u = urba()) {
  if (!u || u.err) return {};
  const o = {};
  if (u.zone && u.zone.type) o.zoneU = /^U/i.test(u.zone.type) ? 'oui' : 'non';
  else if (u.doc === 'RNU' || u.doc === 'CC') o.zoneU = 'non';
  const ks = (u.sup || []).map(x => PROT[x.k] && PROT[x.k][0]).filter(Boolean);
  o.prot = ORDER.find(k => ks.includes(k)) || 'non';
  return o;
}
/** Toutes les protections détectées (le cerfa a une case pour chacune). */
export const urbaProts = (u = urba()) => [...new Set((u && !u.err ? u.sup || [] : []).map(x => PROT[x.k] && PROT[x.k][0]).filter(Boolean))];

/** Lecture brute des réponses de l'API (testée à part). */
export function parseUrba({ zones = [], cc = [], docs = [], mun = [], sups = [] }) {
  const P = f => f.properties || {};
  const Z = zones.map(P), z = Z.find(p => !/^PSMV/i.test(p.partition || '')) || Z[0];
  const d = docs.map(P), dm = d.find(p => p.du_type && p.du_type !== 'PSMV') || d[0];
  const m = mun.map(P)[0] || {};
  let doc = dm ? String(dm.du_type || '').toUpperCase().replace('PLUI', 'PLUi') : null;
  if (!doc && cc.length) doc = 'CC';
  if (!doc && m.is_rnu) doc = 'RNU';
  const seen = new Set(), sup = [];
  for (const p of sups.map(P)) {
    const k = String(p.suptype || '').toLowerCase(); if (!PROT[k]) continue;
    const n = p.nomsuplitt || p.nomass || PROT[k][1], key = k + n; if (seen.has(key)) continue; seen.add(key);
    sup.push({ k, n, t: p.typeass || '' });
  }
  return {
    doc, docName: dm ? dm.grid_title || '' : '', commune: m.name || '', insee: m.insee || '',
    psmv: d.some(p => p.du_type === 'PSMV') || Z.some(p => /^PSMV/i.test(p.partition || '')),
    zone: z ? { lib: z.libelle || '', long: z.libelong || '', type: z.typezone || '', url: /^https?:/.test(z.urlfic || '') ? z.urlfic : '' } : null,
    sup,
  };
}

async function get(path, ll) {
  const u = new URL(API + path); u.searchParams.set('geom', JSON.stringify({ type: 'Point', coordinates: ll }));
  const r = await fetch(u); if (!r.ok) throw new Error(path + ' ' + r.status);
  return (await r.json()).features || [];
}

/** Interroge le Géoportail pour la position actuelle de la maison et garde le résultat. */
export async function fetchUrba(force = false) {
  const ll = houseLL(); if (!ll) return null;
  const key = ll.join(','), u0 = urba();
  if (!force && u0 && u0.p && dist(u0.p, ll) < 25 && !u0.err) return u0;
  if (BUSY === key) return null; BUSY = key;
  let u;
  try {
    const [zones, cc, docs, mun, sups] = await Promise.all(['zone-urba', 'secteur-cc', 'document', 'municipality', 'assiette-sup-s'].map(p => get(p, ll).catch(e => p === 'zone-urba' || p === 'assiette-sup-s' ? Promise.reject(e) : [])));
    u = { ...parseUrba({ zones, cc, docs, mun, sups }), p: ll, at: new Date().toISOString().slice(0, 10) };
  } catch (e) { console.warn(e); u = { p: ll, err: true, at: new Date().toISOString().slice(0, 10) } }
  finally { BUSY = '' }
  MEM = u;
  if (!S.ro) { const M = meta(); commit('', () => put('meta', { ...M, id: 'house', dp: { ...(M.dp || {}), urba: u } })) }
  return u;
}
const dist = (a, b) => { const k = RAD * RT; return Math.hypot((a[0] - b[0]) * k * Math.cos(a[1] * RAD), (a[1] - b[1]) * k) };

/** À appeler à l'affichage : lance la détection si elle manque ou si la maison a bougé. Promesse vraie si quelque chose a changé. */
export function ensureUrba() {
  const ll = houseLL(); if (!ll) return Promise.resolve(false);
  const u = urba(); if (u && u.p && dist(u.p, ll) < 25) return Promise.resolve(false);
  if (BUSY) return Promise.resolve(false);
  return fetchUrba().then(Boolean);
}

const nice = t => /[a-z]/.test(t) ? t : t.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, c => c.toUpperCase()).replace(/\b(De|Du|Des|La|Le|Les|Et|Sur|En)\b/g, w => w.toLowerCase()).replace(/\bPlui\b/g, 'PLUi').replace(/\bPlu\b/g, 'PLU');
const DOC = { PLU: 'du PLU', PLUi: 'du PLU intercommunal', PSMV: 'du plan de sauvegarde (PSMV)', POS: 'du POS', CC: 'de la carte communale', RNU: '' };
/** Phrase affichée sous une question. */
export function urbaNote(k, u = urba()) {
  if (BUSY && !u) return 'Recherche sur le Géoportail de l\'urbanisme…';
  if (!u) return '';
  if (u.err) return 'Le Géoportail de l\'urbanisme n\'a pas répondu. Réessayez, ou répondez vous-même.';
  if (k === 'zoneU') {
    if (u.zone && u.zone.type && u.doc === 'PSMV') return `Secteur sauvegardé (plan de sauvegarde et de mise en valeur)${u.docName ? ' de ' + nice(u.docName) : ''} : zone urbaine.`;
    if (u.zone && u.zone.type) return `Zone ${u.zone.lib || u.zone.type}${u.zone.long ? ' (' + u.zone.long + ')' : ''} ${DOC[u.doc] || ''}${u.docName ? ' — ' + nice(u.docName) : ''}.`.replace(/\s+\./, '.').replace(/\s+/g, ' ');
    if (u.doc === 'RNU') return 'Pas de PLU : la commune suit le règlement national d\'urbanisme (seuil de 20 m²).';
    if (u.doc === 'CC') return 'Carte communale, pas de PLU : le seuil reste 20 m².';
    return 'Aucun document d\'urbanisme trouvé sur le Géoportail : demandez en mairie.';
  }
  if (k === 'prot') return u.sup.length ? u.sup.map(s => `${PROT[s.k][1]} : ${s.n}`).join(' · ') + '.' : 'Aucun périmètre patrimonial (monument historique, SPR, site) trouvé.';
  return '';
}
