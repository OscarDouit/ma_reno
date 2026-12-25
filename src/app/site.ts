// @ts-nocheck
/* Terrain : adresse (Géoplateforme IGN), parcelles cadastrales (Parcellaire Express), bâti et voies (BD TOPO),
   placement de la maison sur sa parcelle. Coordonnées locales en mètres autour de l'adresse, y vers le sud
   (même sens que le plan). Les données récupérées sont gardées dans la maison (meta.site) : le plan de masse
   s'imprime ensuite sans réseau. Seul le fond de carte du plan de situation est chargé à la demande. */
import { C, levels, roomsOf, rpts, meta } from './state';
import { wallModel } from './thick';

const WMTS = 'https://data.geopf.fr/wmts';
export const ATTRIB = 'Sources : IGN — Plan IGN, BD TOPO®, Parcellaire Express (PCI). Licence Ouverte Etalab 2.0.';
export const RT = 6378137, RAD = Math.PI / 180;

export const site = () => { const s = meta().site; return s && s.data ? s : null };
export const r2 = v => Math.round(v * 100) / 100;
/** Projection locale : lon/lat → mètres autour de (lon0, lat0), y vers le sud. */
export const proj = (lon0, lat0) => { const kx = RAD * RT * Math.cos(lat0 * RAD), ky = RAD * RT; return (lon, lat) => [(lon - lon0) * kx, -(lat - lat0) * ky] };
export const pts = f => { const o = []; for (let i = 0; i + 1 < f.length; i += 2) o.push([f[i], f[i + 1]]); return o };

// ------------------------------------------------------------------ géométrie
export const polyArea = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1] } return a / 2 };
export const centroid = P => { let a = 0, x = 0, y = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c } return Math.abs(a) < 1e-9 ? P[0] : [x / (3 * a), y / (3 * a)] };
export const inPoly = (pt, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c } return c };
export const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0, q = [a[0] + t * dx, a[1] + t * dy]; return { d: Math.hypot(p[0] - q[0], p[1] - q[1]), q } };
/** Distance mini entre deux segments (qui ne se coupent pas) et les deux points en regard. */
export function segSeg(a, b, c, d) {
  let best = null;
  for (const [p, s0, s1, sw] of [[a, c, d, 0], [b, c, d, 0], [c, a, b, 1], [d, a, b, 1]]) { const r = segD(p, s0, s1); if (!best || r.d < best.d) best = { d: r.d, p: sw ? r.q : p, q: sw ? p : r.q } }
  return best;
}
export const bbox = Ps => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const P of Ps) for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) } return { x0, y0, x1, y1 } };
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
export const aboveLv = () => { const L = levels(), g = L.find(l => l.ground) || L[0]; return L.filter(l => !g || l.o >= g.o) };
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

