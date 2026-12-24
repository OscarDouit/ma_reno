// @ts-nocheck
/* Terrain : adresse (Géoplateforme IGN), parcelles cadastrales (Parcellaire Express), bâti et voies (BD TOPO),
   placement de la maison sur sa parcelle. Coordonnées locales en mètres autour de l'adresse, y vers le sud
   (même sens que le plan). Les données récupérées sont gardées dans la maison (meta.site) : le plan de masse
   s'imprime ensuite sans réseau. Seul le fond de carte du plan de situation est chargé à la demande. */
import { C, S, esc, levels, roomsOf, rpts, meta, toU, fromU, unit, UNITS } from './state';
import { wallModel } from './thick';
import { commit, put, toast } from './save';
import { fr } from './typo';
import { quitterDossier } from './retour-dossier';
import { defileur } from './zoom';

const GEO = 'https://data.geopf.fr/geocodage/search', WFS = 'https://data.geopf.fr/wfs/ows', WMTS = 'https://data.geopf.fr/wmts';
export const ATTRIB = 'Sources : IGN — Plan IGN, BD TOPO®, Parcellaire Express (PCI). Licence Ouverte Etalab 2.0.';
const RT = 6378137, RAD = Math.PI / 180;

export const site = () => { const s = meta().site; return s && s.data ? s : null };
const r2 = v => Math.round(v * 100) / 100;
/** Projection locale : lon/lat → mètres autour de (lon0, lat0), y vers le sud. */
export const proj = (lon0, lat0) => { const kx = RAD * RT * Math.cos(lat0 * RAD), ky = RAD * RT; return (lon, lat) => [(lon - lon0) * kx, -(lat - lat0) * ky] };
export const pts = f => { const o = []; for (let i = 0; i + 1 < f.length; i += 2) o.push([f[i], f[i + 1]]); return o };

// ------------------------------------------------------------------ géométrie
export const polyArea = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1] } return a / 2 };
export const centroid = P => { let a = 0, x = 0, y = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c } return Math.abs(a) < 1e-9 ? P[0] : [x / (3 * a), y / (3 * a)] };
export const inPoly = (pt, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c } return c };
const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0, q = [a[0] + t * dx, a[1] + t * dy]; return { d: Math.hypot(p[0] - q[0], p[1] - q[1]), q } };
/** Distance mini entre deux segments (qui ne se coupent pas) et les deux points en regard. */
export function segSeg(a, b, c, d) {
  let best = null;
  for (const [p, s0, s1, sw] of [[a, c, d, 0], [b, c, d, 0], [c, a, b, 1], [d, a, b, 1]]) { const r = segD(p, s0, s1); if (!best || r.d < best.d) best = { d: r.d, p: sw ? r.q : p, q: sw ? p : r.q } }
  return best;
}
const bbox = Ps => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const P of Ps) for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) } return { x0, y0, x1, y1 } };
/** Orientation principale d'un polygone (degrés, modulo 90) : celle de son plus long côté. */
export function mainAngle(Ps) {
  let L = 0, a = 0;
  for (const P of Ps) for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > L) { L = l; a = Math.atan2(q[1] - p[1], q[0] - p[0]) / RAD } }
  return ((a % 90) + 90) % 90;
}
/** Surface de l'union de polygones, par échantillonnage (pas de 5 cm). */
export function unionArea(Ps, step = .05) {
  if (!Ps.length) return 0; const b = bbox(Ps); let n = 0;
  const bb = Ps.map(P => bbox([P]));
  for (let y = b.y0 + step / 2; y < b.y1; y += step) for (let x = b.x0 + step / 2; x < b.x1; x += step) { for (let i = 0; i < Ps.length; i++) { const c = bb[i]; if (x < c.x0 || x > c.x1 || y < c.y0 || y > c.y1) continue; if (inPoly([x, y], Ps[i])) { n++; break } } }
  return n * step * step;
}

// ------------------------------------------------------------------ maison sur le terrain
/** Niveaux hors sol (le sous-sol est sous l'emprise). */
const aboveLv = () => { const L = levels(), g = L.find(l => l.ground) || L[0]; return L.filter(l => !g || l.o >= g.o) };
/** Emprise de la maison au plan : pièces (axes) et bandes de façade, tous niveaux hors sol ; terrasses à part. */
export function footprintPlan() {
  const P = [], ext = [], L = aboveLv(), g = L[0];
  for (const l of L) {
    for (const r of roomsOf(l.id)) { const q = rpts(r); if (q.length < 3) continue; if (r.type === 'exterieur') { if (l === g) ext.push(q) } else P.push(q) }
    for (const s of wallModel(l.id).fac) P.push(s.q);
  }
  return { P, ext };
}
/** Transformation plan → terrain : rotation de -nord autour du centre de l'emprise, puis translation (dx, dy). */
export function toSite(s = site(), north = +(meta().print || {}).north || 0) {
  const { P } = footprintPlan(), b = P.length ? bbox(P) : { x0: 0, y0: 0, x1: 0, y1: 0 }, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const t = -north * RAD, c = Math.cos(t), sn = Math.sin(t), dx = +(s && s.dx) || 0, dy = +(s && s.dy) || 0;
  return p => { const x = p[0] - cx, y = p[1] - cy; return [dx + x * c - y * sn, dy + x * sn + y * c] };
}
export function houseOnSite(s = site(), north) {
  const f = toSite(s, north), { P, ext } = footprintPlan();
  return { P: P.map(q => q.map(f)), ext: ext.map(q => q.map(f)) };
}
export const emprise = () => unionArea(houseOnSite().P);

// ------------------------------------------------------------------ données IGN
export async function geocode(q) {
  const r = await fetch(`${GEO}?q=${encodeURIComponent(q)}&limit=6&index=address`); if (!r.ok) throw new Error('geocode ' + r.status);
  const j = await r.json();
  return (j.features || []).map(f => ({ label: f.properties.label, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], type: f.properties.type }));
}
async function wfs(type, props, b) {
  const u = new URL(WFS);
  const q = { SERVICE: 'WFS', VERSION: '2.0.0', REQUEST: 'GetFeature', TYPENAMES: type, PROPERTYNAME: props, OUTPUTFORMAT: 'application/json', SRSNAME: 'EPSG:4326', COUNT: '3000', BBOX: `${b[1]},${b[0]},${b[3]},${b[2]},urn:ogc:def:crs:EPSG::4326` };
  for (const k in q) u.searchParams.set(k, q[k]);
  const r = await fetch(u); if (!r.ok) throw new Error(type + ' ' + r.status);
  return (await r.json()).features || [];
}
const rings = (g, p) => { if (!g) return []; const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; return polys.map(pl => pl[0].flatMap(c => p(c[0], c[1]).map(r2))) };
const line = (g, p) => { if (!g) return []; const ls = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []; return ls.map(l => l.flatMap(c => p(c[0], c[1]).map(r2))) };
const hit = (f, b) => { const B = bbox(f.map(pts)); return B.x1 >= b.x0 && B.x0 <= b.x1 && B.y1 >= b.y0 && B.y0 <= b.y1 };

/** Récupère parcelles, bâti et voies autour de l'adresse, choisit la parcelle et place la maison. */
export async function fetchSite(a) {
  const p = proj(a.lon, a.lat), ky = RAD * RT, kx = ky * Math.cos(a.lat * RAD);
  const box = (x0, y0, x1, y1) => [a.lon + x0 / kx, a.lat - y1 / ky, a.lon + x1 / kx, a.lat - y0 / ky]; // y vers le sud
  const getParcels = async b => (await wfs('CADASTRALPARCELS.PARCELLAIRE_EXPRESS:parcelle', 'geom,idu,section,numero,contenance', b)).map(f => ({ id: f.properties.idu, s: f.properties.section, n: String(+f.properties.numero || f.properties.numero), c: +f.properties.contenance || 0, r: rings(f.geometry, p) })).filter(x => x.r.length);
  let parcels = await getParcels(box(-60, -60, 60, 60));
  if (!parcels.length) throw new Error('Aucune parcelle cadastrale trouvée à cette adresse');
  const O = [0, 0];
  let sel = parcels.find(x => x.r.some(f => inPoly(O, pts(f))));
  if (!sel) { let bd = 1e9; for (const x of parcels) for (const f of x.r) { const P = pts(f); for (let i = 0; i < P.length; i++) { const d = segD(O, P[i], P[(i + 1) % P.length]).d; if (d < bd) { bd = d; sel = x } } } }
  const B = bbox(sel.r.map(pts)), m = 25, R = { x0: Math.min(B.x0, -20) - m, y0: Math.min(B.y0, -20) - m, x1: Math.max(B.x1, 20) + m, y1: Math.max(B.y1, 20) + m };
  if (R.x0 < -60 || R.y0 < -60 || R.x1 > 60 || R.y1 > 60) { const more = await getParcels(box(R.x0, R.y0, R.x1, R.y1)), seen = new Set(parcels.map(x => x.id)); for (const x of more) if (!seen.has(x.id)) parcels.push(x) }
  const bb = box(R.x0, R.y0, R.x1, R.y1);
  const [bf, rf] = await Promise.all([
    wfs('BDTOPO_V3:batiment', 'geometrie,usage_1,hauteur,altitude_minimale_sol,nombre_d_etages', bb),
    wfs('BDTOPO_V3:troncon_de_route', 'geometrie,nom_voie_ban_gauche,nom_collaboratif_gauche,largeur_de_chaussee,nature,position_par_rapport_au_sol,fictif', bb)]);
  const bati = bf.map(f => ({ r: rings(f.geometry, p), h: f.properties.hauteur ?? null, z: f.properties.altitude_minimale_sol ?? null, u: f.properties.usage_1 || '' })).filter(x => x.r.length && hit(x.r, R));
  const roads = rf.filter(f => !f.properties.fictif && (f.properties.position_par_rapport_au_sol ?? '0') === '0').flatMap(f => line(f.geometry, p).map(l => ({ l, n: f.properties.nom_voie_ban_gauche || f.properties.nom_collaboratif_gauche || '', w: +f.properties.largeur_de_chaussee || (/chemin|sentier/i.test(f.properties.nature || '') ? 3 : 5) }))).filter(x => hit([x.l], R));
  parcels = parcels.filter(x => hit(x.r, R));
  return { label: a.label, lon: a.lon, lat: a.lat, sel: [sel.id], dx: 0, dy: 0, at: new Date().toISOString().slice(0, 10), data: { parcels, bati, roads, R } };
}

/** Bâtiment existant sous la maison (ou le plus grand de la parcelle choisie). */
export function baseBuilding(s = site(), at) {
  if (!s) return null;
  const B = s.data.bati, pt = at || [s.dx || 0, s.dy || 0];
  let b = B.find(x => x.r.some(f => inPoly(pt, pts(f))));
  if (!b) { const sel = s.data.parcels.filter(x => s.sel.includes(x.id)).flatMap(x => x.r.map(pts)); let A = 0; for (const x of B) { const P = x.r.map(pts), c = centroid(P[0]); if (sel.some(S2 => inPoly(c, S2))) { const a = Math.abs(polyArea(P[0])); if (a > A) { A = a; b = x } } } }
  return b || null;
}
/** Place et oriente la maison sur le bâtiment existant (meilleur recouvrement parmi les 4 orientations). Renvoie { dx, dy, north } ou null. */
export function alignOn(s = site(), at) {
  const b = baseBuilding(s, at); if (!b) return null;
  const BP = b.r.map(pts), c = centroid(BP[0]), { P } = footprintPlan(); if (!P.length) return null;
  const ah = mainAngle(P), ab = mainAngle(BP), BB = bbox(BP);
  let best = null;
  for (let k = 0; k < 4; k++) {
    const th = ab - ah + 90 * k, north = -(((th + 180) % 360 + 360) % 360 - 180), H = houseOnSite({ ...s, dx: c[0], dy: c[1] }, north).P;
    // recouvrement : part des points de la maison qui tombent dans le bâtiment
    let inn = 0, n = 0; const hb = bbox(H), st = Math.max(.25, Math.max(hb.x1 - hb.x0, hb.y1 - hb.y0) / 40);
    for (let y = Math.min(hb.y0, BB.y0); y < Math.max(hb.y1, BB.y1); y += st) for (let x = Math.min(hb.x0, BB.x0); x < Math.max(hb.x1, BB.x1); x += st) { const a1 = H.some(Q => inPoly([x, y], Q)), a2 = BP.some(Q => inPoly([x, y], Q)); if (a1 || a2) n++; if (a1 && a2) inn++ }
    const sc = n ? inn / n : 0, pen = Math.abs(((north - (+(meta().print || {}).north || 0)) % 360 + 540) % 360 - 180) / 1e4;
    if (!best || sc - pen > best.sc) best = { sc: sc - pen, dx: r2(c[0]), dy: r2(c[1]), north: Math.round(north * 10) / 10 };
  }
  return best;
}
export const altSol = (s = site()) => { const b = baseBuilding(s); return b && b.z != null ? +b.z : null };
/** Contour des parcelles choisies : côtés non partagés entre deux parcelles choisies. */
export function selEdges(s = site()) {
  const R = s.data.parcels.filter(x => s.sel.includes(x.id)).flatMap(x => x.r.map(pts)), key = (a, b) => `${a[0].toFixed(1)},${a[1].toFixed(1)}|${b[0].toFixed(1)},${b[1].toFixed(1)}`, cnt = new Map(), E = [];
  for (const P of R) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < .01) continue; E.push([a, b]); const k1 = key(a, b), k2 = key(b, a); cnt.set(k1, (cnt.get(k1) || 0) + 1); cnt.set(k2, (cnt.get(k2) || 0) + 1) }
  return E.filter(([a, b]) => cnt.get(key(a, b)) < 2);
}
const CARD8 = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'];
/** Direction d'un vecteur du terrain (nord en haut, y vers le sud). */
export const compass = (x, y) => CARD8[((Math.round(Math.atan2(x, -y) / (Math.PI / 4)) % 8) + 8) % 8];
/** Distances de la maison aux limites : la plus courte dans chacune des 4 directions de la maison. */
export function limitDims(s = site()) {
  const north = +(meta().print || {}).north || 0, H = houseOnSite(s, north).P, E = selEdges(s), th = -north * RAD, best = {};
  const HE = H.flatMap(P => P.map((p, i) => [p, P[(i + 1) % P.length]]));
  for (const [a, b] of E) {
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1) continue;
    let m = null; for (const [c, d] of HE) { const r = segSeg(c, d, a, b); if (!m || r.d < m.d) m = r }
    if (!m || m.d < .05 || m.d > 40) continue;
    if (H.some(P => inPoly(m.q, P))) continue;
    const ang = Math.atan2(m.q[1] - m.p[1], m.q[0] - m.p[0]) - th, k = ((Math.round(ang / (Math.PI / 2)) % 4) + 4) % 4;
    if (!best[k] || m.d < best[k].d) best[k] = { ...m, k, a, b, dir: compass(m.q[0] - m.p[0], m.q[1] - m.p[1]) };
  }
  const out = Object.values(best).sort((x, y) => x.k - y.k), seen = {};
  for (const x of out) { seen[x.dir] = (seen[x.dir] || 0) + 1; if (seen[x.dir] > 1) x.dir += ` (${seen[x.dir]})` }
  return out;
}

// ------------------------------------------------------------------ fond de carte (plan de situation)
const imgCache = new Map();
const tileXY = (lon, lat, z) => { const n = 256 * 2 ** z, s = Math.sin(lat * RAD); return [(lon + 180) / 360 * n, (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n] };
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => rej(new Error('tuile')); i.src = src });
/** Clé du fond de carte : centre, échelle et taille (mm). */
export const mapKey = (lon, lat, sc, w, h) => `${lon.toFixed(5)},${lat.toFixed(5)},${sc},${Math.round(w)},${Math.round(h)}`;
export const mapImg = key => imgCache.get(key) || null;
/** Fond Plan IGN (WMTS) d'une zone w × h mm à l'échelle 1:sc, centré sur lon/lat → data URL JPEG. */
export async function loadMap(lon, lat, sc, w, h) {
  const key = mapKey(lon, lat, sc, w, h); if (imgCache.has(key)) return imgCache.get(key);
  const cos = Math.cos(lat * RAD), z = Math.max(5, Math.min(18, Math.round(Math.log2(156543.03 * cos * 1000 * 5 / sc)))), mpp = 156543.03 * cos / 2 ** z;
  const W = Math.round(w / 1000 * sc / mpp), Hh = Math.round(h / 1000 * sc / mpp), [cx, cy] = tileXY(lon, lat, z), x0 = cx - W / 2, y0 = cy - Hh / 2;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, Hh);
  const jobs = [];
  for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + Hh) / 256); ty++) for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + W) / 256); tx++) {
    const u = `${WMTS}?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${ty}&TILECOL=${tx}&FORMAT=image/png`;
    jobs.push(loadImg(u).then(im => g.drawImage(im, tx * 256 - x0, ty * 256 - y0)).catch(() => 0));
  }
  await Promise.all(jobs);
  const url = cv.toDataURL('image/jpeg', .85); imgCache.set(key, url); return url;
}

// ------------------------------------------------------------------ fiche « Terrain »
let found = [], busy = '', err = '';
const setSite = (patch, msg = '') => { const M = meta(); commit(msg, () => put('meta', { ...M, id: 'house', ...patch })) };
const north = () => +(meta().print || {}).north || 0;

/** Décale la maison pour que sa distance à la limite k vaille D (m). Si une autre limite non parallèle a été cotée
    juste avant (s.fix), sa distance est conservée : on résout les deux contraintes ensemble. */
export function setLimitDist(s, k, D) {
  if (!(D >= 0)) return null;
  const r3 = v => Math.round(v * 1000) / 1000, keep = s.fix !== k ? s.fix : undefined, D2 = keep !== undefined ? (limitDims(s).find(x => x.k === keep) || {}).d : undefined;
  let cur = { ...s };
  for (let it = 0; it < 5; it++) {
    const L = limitDims(cur), m = L.find(x => x.k === k); if (!m) return it ? { dx: cur.dx, dy: cur.dy, fix: k } : null;
    const n = [(m.p[0] - m.q[0]) / m.d, (m.p[1] - m.q[1]) / m.d], e = D - m.d, f = D2 !== undefined ? L.find(x => x.k === keep) : null;
    let t = [n[0] * e, n[1] * e];
    if (f) { const g = [(f.p[0] - f.q[0]) / f.d, (f.p[1] - f.q[1]) / f.d], e2 = D2 - f.d, det = n[0] * g[1] - n[1] * g[0]; if (Math.abs(det) > .25) t = [(e * g[1] - e2 * n[1]) / det, (e2 * n[0] - e * g[0]) / det] }
    cur = { ...cur, dx: r3((cur.dx || 0) + t[0]), dy: r3((cur.dy || 0) + t[1]) };
    if (Math.hypot(t[0], t[1]) < .0005) break;
  }
  return { dx: cur.dx, dy: cur.dy, fix: k };
}
/** Nord du plan qui rend la maison parallèle à la limite k (plus petite rotation). */
export function parallelNorth(s, k) {
  const m = limitDims(s).find(x => x.k === k); if (!m) return null;
  const ea = Math.atan2(m.b[1] - m.a[1], m.b[0] - m.a[0]) / RAD, ha = mainAngle(houseOnSite(s).P);
  let d = ((ea - ha) % 90 + 90) % 90; if (d > 45) d -= 90;
  return Math.round((north() - d) * 100) / 100;
}

function miniMap(s) {
  const { parcels, bati, roads } = s.data, H = houseOnSite(s), all = [...H.P, ...s.data.parcels.filter(x => s.sel.includes(x.id)).flatMap(x => x.r.map(pts))], b = bbox(all.length ? all : [[[-20, -20], [20, 20]]]), m = 12;
  const vb = [b.x0 - m, b.y0 - m, b.x1 - b.x0 + 2 * m, b.y1 - b.y0 + 2 * m], u = Math.max(vb[2], vb[3]) / 400;
  const path = P => 'M' + P.map(p => p.join(' ')).join('L') + 'Z';
  let o = `<svg class="smap" viewBox="${vb.join(' ')}" data-smap preserveAspectRatio="xMidYMid meet">`;
  o += `<rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="#f4f1ea"/>`;
  for (const r of roads) o += `<path d="M${pts(r.l).map(p => p.join(' ')).join('L')}" fill="none" stroke="#fff" stroke-width="${r.w}" stroke-linecap="round"/>`;
  for (const x of parcels) { const on = s.sel.includes(x.id); o += `<path d="${x.r.map(f => path(pts(f))).join('')}" data-idu="${esc(x.id)}" fill="${on ? '#e6dcc4' : '#f4f1ea'}" fill-opacity=".9" stroke="${on ? '#8a5a2b' : '#b9b2a3'}" stroke-width="${(on ? 2.2 : 1) * u}" style="cursor:pointer"><title>${esc(x.s + ' ' + x.n)} — ${x.c} m²</title></path>` }
  for (const x of bati) o += `<path d="${x.r.map(f => path(pts(f))).join('')}" fill="#c9c4b9" stroke="#8d877a" stroke-width="${.6 * u}" pointer-events="none"/>`;
  for (const x of parcels) if (s.sel.includes(x.id)) { const c = centroid(pts(x.r[0])); o += `<text x="${c[0]}" y="${c[1]}" font-size="${11 * u}" text-anchor="middle" fill="#8a5a2b" pointer-events="none" font-weight="600">${esc(x.s + ' ' + x.n)}</text>` }
  o += `<g data-shouse style="cursor:move">${H.ext.map(P => `<path d="${path(P)}" fill="none" stroke="#c0392b" stroke-width="${1.2 * u}" stroke-dasharray="${4 * u} ${3 * u}"/>`).join('')}${H.P.map(P => `<path d="${path(P)}" fill="#c0392b" fill-opacity=".55" stroke="#c0392b" stroke-width="${.8 * u}"/>`).join('')}</g>`;
  for (const d of limitDims(s)) { const mx = (d.p[0] + d.q[0]) / 2, my = (d.p[1] + d.q[1]) / 2, tw = (fmtD(d.d).length * 6.3 + 10) * u; o += `<line x1="${d.p[0]}" y1="${d.p[1]}" x2="${d.q[0]}" y2="${d.q[1]}" stroke="#1d1d1f" stroke-width="${1.2 * u}" pointer-events="none"/><circle cx="${d.q[0]}" cy="${d.q[1]}" r="${2.2 * u}" fill="#1d1d1f" pointer-events="none"/><g pointer-events="none"><rect x="${mx - tw / 2}" y="${my - 8 * u}" width="${tw}" height="${15 * u}" rx="${3 * u}" fill="#fff" stroke="#1d1d1f" stroke-width="${.8 * u}"/><text x="${mx}" y="${my + 3.5 * u}" font-size="${10.5 * u}" text-anchor="middle" font-weight="600" fill="#1d1d1f">${esc(fmtD(d.d))}</text></g>` }
  return o + '</svg>';
}
const fmtD = v => toU(v).toLocaleString('fr-FR', { maximumFractionDigits: UNITS[unit()].dec }) + '\u202f' + unit();

export function vSite() {
  const s = site(), ro = S.ro ? ' disabled' : '', M = meta();
  let h = `<p class="kick">Terrain</p><h2>Situation et cadastre</h2>
  <p class="lead">Retrouvez la parcelle de la maison sur le cadastre et placez la maison dessus : le plan de situation et le plan de masse en découlent.</p>
  <div class="srow"><input class="f" id="s-q" placeholder="Adresse du bien, ex. 3 rue de Pacé, L'Hermitage" value="${esc((s && s.label) || (M.print && M.print.addr) || '')}"${ro}><button class="b p" data-sfind${ro}>Chercher</button></div>`;
  if (busy) h += `<p class="note">${esc(busy)}…</p>`;
  if (err) h += `<p class="note warn">${esc(err)}</p>`;
  if (found.length) h += `<div class="slist">${found.map((f, i) => `<button class="lr" data-spick="${i}"><span>${esc(f.label)}</span><span class="v">Choisir</span></button>`).join('')}</div>`;
  if (s) {
    const sel = s.data.parcels.filter(x => s.sel.includes(x.id)), tot = sel.reduce((a, x) => a + x.c, 0), E = emprise(), z = altSol(s);
    h += `<h3>${esc(s.label)}</h3>${miniMap(s)}
    <p class="note">Touchez une parcelle pour l'ajouter au terrain ou la retirer. Faites glisser la maison (en rouge) pour la placer.</p>
    <h3>Placement précis</h3>
    ${(() => { const D = limitDims(s); return D.length ? `<div class="sdims">${D.map(d => `<label>Limite ${esc(d.dir)}<span class="sdi"><input class="f" type="number" inputmode="decimal" min="0" step="${UNITS[unit()].step}" data-sdist="${d.k}" value="${toU(d.d)}"${ro}><em>${unit()}</em><button class="b" data-spar="${d.k}" title="Rendre la maison parallèle à cette limite"${ro}>∥</button></span></label>`).join('')}</div>
    <p class="note">Tapez la distance voulue entre la maison et chaque limite : la maison se décale perpendiculairement à cette limite. ∥ la rend parallèle à la limite (réglez l'orientation avant les distances).</p>` : '<p class="note">Placez la maison dans le terrain pour afficher ses distances aux limites.</p>' })()}
    <div class="sdims"><label>Orientation (Nord du plan, en degrés)<span class="sdi"><input class="f" type="number" step="0.1" inputmode="decimal" data-snorth value="${north()}"${ro}><em>°</em></span></label></div>
    <div class="rt"><button data-srot="-1"${ro}>↺ 1°</button><button data-srot="-0.1"${ro}>↺ 0,1°</button><button data-srot="0.1"${ro}>↻ 0,1°</button><button data-srot="1"${ro}>↻ 1°</button><button data-salign${ro}>Caler sur le bâti du cadastre</button></div>
    <p class="note">La flèche du Nord des plans, des façades et de la coupe suit cette orientation.</p>
    <div class="facts f3"><div><b>${tot.toLocaleString('fr-FR')} m²</b><span>Terrain (${sel.length} parcelle${sel.length > 1 ? 's' : ''})</span></div><div><b>${Math.round(E).toLocaleString('fr-FR')} m²</b><span>Emprise au sol</span></div><div><b>${tot ? Math.round(E / tot * 100) : '—'} %</b><span>Emprise / terrain</span></div></div>
    ${sel.map(x => `<div class="lr"><span>Parcelle ${esc(x.s)} ${esc(x.n)}<br><small>${esc(x.id)}</small></span><span class="v">${x.c.toLocaleString('fr-FR')} m²</span></div>`).join('')}
    ${z != null ? `<p class="note">Altitude du sol d'après la BD TOPO : environ ${z.toFixed(1).replace('.', ',')} m NGF (précision de l'ordre du mètre).</p>` : ''}
    <button class="b w" data-sclear${ro} style="margin-top:8px">Retirer le terrain</button>`;
  }
  h += `<p class="note">${esc(ATTRIB)} Les limites cadastrales n'ont pas valeur de bornage : seul un géomètre-expert peut les fixer.</p>`;
  return h;
}

async function find() {
  const q = document.querySelector('#s-q')?.value.trim(); if (!q) return;
  busy = 'Recherche de l\'adresse'; err = ''; found = []; rerender();
  try { found = await geocode(q); if (!found.length) err = 'Adresse introuvable : précisez la commune ou le code postal.' } catch (e) { err = 'Le service d\'adresses de l\'IGN ne répond pas. Vérifiez la connexion.' }
  busy = ''; rerender();
}
async function pick(i) {
  const a = found[i]; if (!a) return; found = []; busy = 'Chargement du cadastre et du bâti'; err = ''; rerender();
  try {
    const s = await fetchSite(a), al = alignOn(s), M = meta();
    if (al) { s.dx = al.dx; s.dy = al.dy }
    setSite({ site: s, print: { ...(M.print || {}), addr: a.label, ...(al ? { north: al.north } : {}) } }, al ? 'Parcelle trouvée, maison calée sur le bâti du cadastre' : 'Parcelle trouvée');
  } catch (e) { console.error(e); err = e.message && /parcelle/.test(e.message) ? e.message : 'Le cadastre ne répond pas. Réessayez dans un instant.' }
  busy = ''; rerender();
}
const rerender = () => import('./panels').then(m => m.sheet());

export function init() {
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-sfind],[data-spick],[data-spar],[data-srot],[data-salign],[data-sclear],[data-gosite],[data-idu]'); if (!b) return; const d = b.dataset;
    if (d.gosite !== undefined) { if (S.v.k === 'dossier') quitterDossier(b, '[data-gosite]'); S.v = { k: 'site', from: { k: S.v.k } }; rerender().then(() => { defileur().scrollTop = 0 }); return }
    if (S.ro) return;
    if (d.sfind !== undefined) find();
    else if (d.spick !== undefined) pick(+d.spick);
    else if (d.idu && !V.sdrag) { const s = site(); if (!s) return; const sel = s.sel.includes(d.idu) ? s.sel.filter(x => x !== d.idu) : [...s.sel, d.idu]; if (!sel.length) return; setSite({ site: { ...s, sel } }) }
    else if (d.spar !== undefined) { const s = site(), n = s && parallelNorth(s, +d.spar); if (n == null) return; const M = meta(); setSite({ print: { ...(M.print || {}), north: n } }, 'Maison parallèle à la limite') }
    else if (d.srot !== undefined) { const M = meta(); setSite({ print: { ...(M.print || {}), north: Math.round((north() - +d.srot) * 100) / 100 } }) }
    else if (d.salign !== undefined) { const s = site(), al = s && alignOn(s); if (!al) { toast('Aucun bâtiment du cadastre sous la maison', false); return } const M = meta(); setSite({ site: { ...s, dx: al.dx, dy: al.dy }, print: { ...(M.print || {}), north: al.north } }, 'Maison calée sur le bâti') }
    else if (d.sclear !== undefined) { if (confirm(fr('Retirer le terrain (parcelles et placement) ?'))) setSite({ site: null }, 'Terrain retiré') }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 's-q') find() });
  document.addEventListener('change', e => {
    const el = e.target, d = el.dataset || {}; if (S.ro || (d.sdist === undefined && d.snorth === undefined)) return; const s = site(); if (!s) return;
    if (d.snorth !== undefined) { const v = parseFloat(String(el.value).replace(',', '.')); if (!isFinite(v)) { rerender(); return } const M = meta(); setSite({ print: { ...(M.print || {}), north: Math.round(((v + 180) % 360 + 360) % 360 * 100 - 18000) / 100 } }); return }
    const v = fromU(el.value), r = isFinite(v) ? setLimitDist(s, +d.sdist, v) : null; if (!r) { rerender(); return }
    setSite({ site: { ...s, ...r } }, 'Maison déplacée');
  });
  // glisser la maison sur la mini-carte
  document.addEventListener('pointerdown', e => {
    const g = e.target.closest && e.target.closest('[data-shouse]'); if (!g || S.ro) return; const svg = g.ownerSVGElement, s = site(); if (!svg || !s) return;
    e.preventDefault(); const M = svg.getScreenCTM().inverse(), at = ev => { const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(M); return [p.x, p.y] }, p0 = at(e);
    V.sdrag = { p0, d: [0, 0] }; svg.setPointerCapture?.(e.pointerId);
    const mv = ev => { const p = at(ev); V.sdrag.d = [p[0] - p0[0], p[1] - p0[1]]; g.setAttribute('transform', `translate(${V.sdrag.d[0]} ${V.sdrag.d[1]})`) };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); const dd = V.sdrag.d; setTimeout(() => { V.sdrag = null }, 0); if (Math.hypot(dd[0], dd[1]) > .05) setSite({ site: { ...s, dx: r2((s.dx || 0) + dd[0]), dy: r2((s.dy || 0) + dd[1]), fix: undefined } }) };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });
}
const V = { sdrag: null };
