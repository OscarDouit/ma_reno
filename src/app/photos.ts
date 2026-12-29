// @ts-nocheck
/* Photographies du dossier de déclaration préalable :
   DPC7 (environnement proche) et DPC8 (paysage lointain).
   - la photo est gardée comme les pièces jointes (CAP.assets), allégée ;
   - le point et l'angle de prise de vue se lisent dans la photo (GPS et boussole du téléphone, EXIF)
     ou se placent sur une petite carte (appuyer = point, glisser = direction) ;
   - ils sont reportés sur le plan de masse et le plan de situation (cône « PV7 », « PV8 »),
     comme le demande le bordereau, et chaque photo a sa planche.
   Coordonnées : mètres du repère du terrain (x vers l'est, y vers le sud), angle en degrés depuis le nord, sens horaire. */
import { C, CAP, S, esc, meta } from './state';
import { assetLoad, assetSrc } from '../platform/platform';
import { commit, put, toast } from './save';
import { houseOnSite, mapImg, mapKey, centroid, proj, pts, site, compass } from './site';

export const PV = {
  dpc7: { c: 'DPC7', pv: 'PV7', n: 'Photographie de près', t: 'Environnement proche', tip: 'Depuis la rue ou le chemin d\'accès, à quelques mètres : on doit voir la maison et ses abords immédiats (clôture, voisins).', far: false },
  dpc8: { c: 'DPC8', pv: 'PV8', n: 'Photographie de loin', t: 'Paysage lointain', tip: 'De plus loin (bout de la rue, carrefour, point haut) : on doit situer la maison dans le quartier ou le paysage.', far: true },
};
export const photos = () => ({ ...((meta().dp || {}).photos || {}) });
export const photoOk = k => { const p = photos()[k]; return p && p.f ? (p.p ? 'ok' : 'part') : 'todo' };
const savePh = (k, v, msg = '') => { const M = meta(), dp = M.dp || {}, ph = { ...(dp.photos || {}) }; if (v) ph[k] = v; else delete ph[k]; commit(msg, () => put('meta', { ...M, id: 'house', dp: { ...dp, photos: ph } })) };

// ------------------------------------------------------------------ EXIF : position GPS et direction de la photo
/** Lit dans un JPEG la position (lat, lon), la direction (degrés) et la date de prise de vue, si présentes. */
export function readExif(buf) {
  const v = new DataView(buf); if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null;
  let o = 2;
  while (o + 4 < v.byteLength) {
    const mk = v.getUint16(o), len = v.getUint16(o + 2);
    if (mk === 0xffe1 && v.getUint32(o + 4) === 0x45786966) return tiff(v, o + 10);
    if ((mk & 0xff00) !== 0xff00) break; o += 2 + len;
  }
  return null;
}
function tiff(v, t) {
  const le = v.getUint16(t) === 0x4949, u16 = p => v.getUint16(p, le), u32 = p => v.getUint32(p, le);
  const rat = p => { const d = u32(p + 4); return d ? u32(p) / d : 0 };
  const ifd = (p, f) => { const n = u16(p); for (let i = 0; i < n; i++) { const e = p + 2 + i * 12; if (e + 12 > v.byteLength) break; f(u16(e), u16(e + 2), u32(e + 4), e + 8) } };
  const str = (cnt, vo) => { const p = cnt > 4 ? t + u32(vo) : vo; let s = ''; for (let i = 0; i < cnt - 1 && p + i < v.byteLength; i++) s += String.fromCharCode(v.getUint8(p + i)); return s };
  const out = {}; let gps = 0, exif = 0;
  ifd(t + u32(t + 4), (tag, type, cnt, vo) => { if (tag === 0x8825) gps = t + u32(vo); if (tag === 0x8769) exif = t + u32(vo) });
  if (exif) ifd(exif, (tag, type, cnt, vo) => { if (tag === 0x9003) out.date = str(cnt, vo); if (tag === 0xa405 && type === 3) { const f = u16(vo); if (f > 5 && f < 1000) out.f35 = f } });
  if (gps) {
    const g = {};
    ifd(gps, (tag, type, cnt, vo) => {
      if (tag === 1 || tag === 3) g[tag] = String.fromCharCode(v.getUint8(vo));
      if ((tag === 2 || tag === 4) && cnt === 3) { const p = t + u32(vo); g[tag] = rat(p) + rat(p + 8) / 60 + rat(p + 16) / 3600 }
      if (tag === 17) g[17] = rat(t + u32(vo));
    });
    if (g[2] != null && g[4] != null && (g[2] || g[4])) { out.lat = g[1] === 'S' ? -g[2] : g[2]; out.lon = g[3] === 'W' ? -g[4] : g[4] }
    if (g[17] != null) out.dir = g[17];
  }
  return out;
}

/** Photo allégée (2000 px au plus, JPEG) et ses dimensions. */
async function shrink(file) {
  const u = URL.createObjectURL(file);
  try {
    const im = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = u });
    const k = Math.min(1, 2000 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); return { blob: b || file, w: c.width, h: c.height };
  } finally { URL.revokeObjectURL(u) }
}
const bearing = (from, to) => ((Math.atan2(to[0] - from[0], -(to[1] - from[1])) * 180 / Math.PI) + 360) % 360;
export const houseC = () => { const s = site(); if (!s) return [0, 0]; const H = houseOnSite(s).P; return H.length ? centroid(H.sort((a, b) => b.length - a.length)[0]) : [s.dx || 0, s.dy || 0] };

async function addPhoto(k, file) {
  if (!file || !/^image\//.test(file.type)) { toast('Choisissez une photo', false); return }
  if (!CAP.assets) { toast('Les photos ne sont pas disponibles ici. Le reste de la maison fonctionne normalement.', false); return }
  toast('Préparation de la photo…', false);
  let ex = null; try { ex = readExif(await file.slice(0, 256 * 1024).arrayBuffer()) } catch (_) {}
  const { blob, w, h } = await shrink(file);
  let a; try { a = await CAP.assets.upload(blob) } catch (e) { toast('La photo n\'est pas enregistrée. Vérifiez votre connexion, puis choisissez-la à nouveau.', false); return }
  const old = photos()[k], s = site(), v = { f: { id: a.id, n: file.name.slice(0, 80), z: blob.size }, w, h, d: ex && ex.date ? ex.date.slice(0, 10).replace(/:/g, '-') : '' };
  if (ex && ex.f35) v.f35 = ex.f35;
  if (ex && ex.lat != null && s) {
    const p = proj(s.lon, s.lat)(ex.lon, ex.lat);
    if (Math.hypot(p[0], p[1]) < 3000) { v.p = [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]; v.a = Math.round(ex.dir != null ? ex.dir : bearing(v.p, houseC())); v.src = ex.dir != null ? 'gps' : 'gps-pos' }
  }
  if (!v.p && old && old.p) { v.p = old.p; v.a = old.a; v.src = old.src }
  if (old && old.f && old.f.id !== a.id) CAP.assets.delete(old.f.id).catch(() => {});
  savePh(k, v, 'Photo ajoutée');
  toast(v.src === 'gps' ? 'Photo ajoutée : point et direction lus dans la photo' : v.src === 'gps-pos' ? 'Photo ajoutée : point lu dans la photo, direction vers la maison' : S.phone ? 'Photo ajoutée. Sur ordinateur, montrez d\'où elle est prise' : 'Photo ajoutée : placez le point de prise de vue sur la carte', true);
  if (S.phone) await preparePhotos();
  import('./panels').then(m => m.sheet());
}

// ------------------------------------------------------------------ images pour le PDF (data URL)
const DATA = new Map();
/** Charge les photos en data URL (svg2pdf les intègre ainsi). Renvoie true si quelque chose a été chargé. */
export async function preparePhotos() {
  let n = 0;
  for (const p of Object.values(photos())) {
    if (!p || !p.f || DATA.has(p.f.id)) continue;
    try { const u = await assetLoad('/_blob/' + p.f.id), b = await (await fetch(u)).blob(); DATA.set(p.f.id, await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b) })); n++ } catch (_) {}
  }
  return n > 0;
}
export const photoData = p => p && p.f ? DATA.get(p.f.id) || '' : '';

// ------------------------------------------------------------------ dessin : cône de prise de vue
/** Repère de prise de vue en (x, y), direction a ; u = taille d'un millimètre de planche dans l'unité du dessin. */
export function pvMark(x, y, a, lab, u, col = '#d00000') {
  const L = 9 * u, h = 24 * Math.PI / 180, r = (+a || 0) * Math.PI / 180, d = t => [x + Math.sin(t) * L, y - Math.cos(t) * L];
  const [p1, p2] = [d(r - h), d(r + h)], tx = x - Math.sin(r) * 3.6 * u, ty = y + Math.cos(r) * 3.6 * u + 1 * u;
  return `<path d="M${x} ${y}L${p1[0]} ${p1[1]}A${L} ${L} 0 0 1 ${p2[0]} ${p2[1]}Z" fill="${col}" fill-opacity=".22" stroke="${col}" stroke-width="${.35 * u}"/><circle cx="${x}" cy="${y}" r="${1.1 * u}" fill="${col}"/>`
    + `<text x="${tx}" y="${ty}" font-family="Helvetica, Arial, sans-serif" font-size="${2.6 * u}" font-weight="bold" fill="${col}" text-anchor="middle">${lab}</text>`;
}
/** Repères des photos placées, dans le repère du terrain (pour le plan de masse) ou converti par f (plan de situation). */
export function pvSvg(u, f = p => p) {
  let o = ''; const P = photos();
  for (const [k, d] of Object.entries(PV)) { const p = P[k]; if (p && p.p) { const [x, y] = f(p.p); o += pvMark(x, y, p.a, d.pv, u) } }
  return o;
}

// ------------------------------------------------------------------ planche photo
/** Planche d'une photo : la photo au plus grand, légende et point de vue. F : format, A : zone de dessin. */
export function photoSheet(k, A) {
  const p = photos()[k], d = PV[k], src = photoData(p); if (!p || !src) return null;
  const W = A.X1 - A.X0, H = A.Y1 - A.Y0 - 16, r = Math.min(W / p.w, H / p.h), w = p.w * r, h = p.h * r, x = A.X0 + (W - w) / 2, y = A.Y0 + (H - h) / 2;
  const dir = p.p ? `${PV[k].pv} : vers le ${compass(Math.sin((+p.a || 0) * Math.PI / 180), -Math.cos((+p.a || 0) * Math.PI / 180)).toLowerCase()} (${Math.round(+p.a || 0)}°)` : 'Point de prise de vue non renseigné';
  const T = (tx, ty, s, o = '') => `<text x="${tx}" y="${ty}" font-family="Helvetica, Arial, sans-serif" ${o}>${esc(s)}</text>`;
  const body = `<image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none" href="${src}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#000" stroke-width=".35"/>`
    + T(A.X0, A.Y1 - 8, d.n.toUpperCase(), 'font-size="4.2" font-weight="bold"') + T(A.X0, A.Y1 - 3.4, `${d.t} · ${dir}${p.d ? ' · prise le ' + p.d.split('-').reverse().join('/') : ''}`, 'font-size="2.6"');
  const mid = (yy, px) => { let o = ''; yy += 6; o += T(px, yy, 'PRISE DE VUE', 'font-size="2.2" font-weight="bold"'); for (const t of [p.p ? `Repérée ${PV[k].pv} sur le plan de masse` : 'Point de vue à placer', p.p ? 'et sur le plan de situation.' : 'dans l\'onglet Dossier.', d.far ? 'Situe le terrain dans le paysage.' : 'Situe le terrain dans son', d.far ? '' : 'environnement proche.'].filter(Boolean)) { yy += 3.4; o += T(px, yy, t, 'font-size="1.9" fill="#333"') } return o };
  return { sc: 0, p: { title: d.n, view: '', body, mid, legend: [[pvMark(5, 2.6, 90, '', .5), 'Cône de prise de vue (plans)']], note: 'Photographie jointe au dossier, non retouchée.', north: 0 } };
}

// ------------------------------------------------------------------ vue (section de l'onglet Dossier)
/** Petite carte pour placer le point de vue : plan du terrain (près) ou fond IGN au 1:5000 (loin). */
function picker(k, s, F5) {
  const p = photos()[k], hc = houseC(), far = PV[k].far, R = far ? 220 : 45, c = p && p.p && Math.hypot(p.p[0] - hc[0], p.p[1] - hc[1]) > R * .8 ? [(p.p[0] + hc[0]) / 2, (p.p[1] + hc[1]) / 2] : hc;
  const vb = [c[0] - R, c[1] - R * .62, 2 * R, 2 * R * .62], u = R / 60;
  let o = '';
  if (far && F5) { const href = mapImg(mapKey(F5.lon, F5.lat, 5000, F5.w, F5.h)), mw = F5.w * 5, mh = F5.h * 5; o += href ? `<image x="${(s.dx || 0) - mw / 2}" y="${(s.dy || 0) - mh / 2}" width="${mw}" height="${mh}" preserveAspectRatio="none" href="${href}"/>` : `<rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="#eee"/>` }
  else {
    const D = s.data, path = P => 'M' + P.map(q => q.join(' ')).join('L') + 'Z';
    o += `<rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="#f6f5f1"/>`;
    for (const r of D.roads) o += `<path d="M${pts(r.l).map(q => q.join(' ')).join('L')}" fill="none" stroke="#fff" stroke-width="${r.w || 6}" stroke-linecap="round"/>`;
    for (const x of D.parcels) o += x.r.map(f => `<path d="${path(pts(f))}" fill="none" stroke="#c9c4b8" stroke-width="${.25 * u}"/>`).join('');
    for (const b of D.bati) o += b.r.map(f => `<path d="${path(pts(f))}" fill="#dcd9d2"/>`).join('');
    for (const x of D.parcels.filter(x => s.sel.includes(x.id))) o += x.r.map(f => `<path d="${path(pts(f))}" fill="#efe6cf" stroke="#8a7a55" stroke-width="${.5 * u}"/>`).join('');
  }
  o += houseOnSite(s).P.map(P => `<path d="M${P.map(q => q.join(' ')).join('L')}Z" fill="#16171b" fill-opacity=".85"/>`).join('');
  if (p && p.p) o += pvMark(p.p[0], p.p[1], p.a, PV[k].pv, u * 1.6);
  return `<svg class="pvmap" data-pvmap="${k}" viewBox="${vb.join(' ')}" preserveAspectRatio="xMidYMid slice">${o}</svg>`;
}
export function vPhotos(need, F5) {
  const s = site(), P = photos(), ro = S.ro || !CAP.assets;
  const card = k => {
    const d = PV[k], p = P[k], src = p && p.f ? assetSrc('/_blob/' + p.f.id) : '', st = photoOk(k);
    return `<div class="pvc"><div class="pvh"><span class="dpc">${d.c}</span><b>${d.n}</b><em class="dps" data-pst="${st}">${st === 'ok' ? 'Prête' : st === 'part' ? 'Point à placer' : 'À faire'}</em></div>
    <p class="note" style="margin:4px 0 0">${d.tip}</p>
    ${p && p.f ? `<div class="pvi">${src ? `<img src="${src}" alt="${esc(d.n)}">` : '<div class="pvl">Chargement…</div>'}</div>` : ''}
    ${ro ? '' : `<label class="b ${p && p.f ? '' : 'p '}w pvup"><input type="file" accept="image/*" data-pvfile="${k}" hidden>${p && p.f ? 'Remplacer la photo' : 'Prendre ou choisir une photo'}</label>`}
    ${p && p.f && s ? `<p class="note" style="margin:10px 0 4px;color:var(--ink)"><b>Point de prise de vue</b> · ${p.p ? (p.src === 'gps' ? 'lu dans la photo (GPS et boussole)' : p.src === 'gps-pos' ? 'lu dans la photo (GPS), direction vers la maison' : 'placé à la main') : 'appuyez sur la carte à l\'endroit où vous étiez, glissez vers ce que vous visiez'}</p>${picker(k, s, F5)}` : p && p.f ? '<p class="note">Situez d\'abord la maison pour placer le point de vue.</p>' : ''}
    ${p && p.f && !ro ? `<button class="lnk" data-pvdel="${k}">Retirer la photo</button>` : ''}</div>`;
  };
  const ks = Object.keys(PV).filter(k => need[k]);
  return ks.length ? `<h3>Photographies</h3><div class="pvs">${ks.map(card).join('')}</div>
  <p class="note">Une photo de téléphone suffit, sans retouche. Le point de vue se reporte tout seul sur le plan de masse (DPC2) et le plan de situation (DPC1).</p>` : '';
}

export function init() {
  document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.pvfile; if (!k || S.ro) return; const f = e.target.files && e.target.files[0]; e.target.value = ''; addPhoto(k, f) });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pvdel]'); if (!b || S.ro) return; const k = b.dataset.pvdel, p = photos()[k];
    if (p && p.f) CAP.assets && CAP.assets.delete(p.f.id).catch(() => {}); savePh(k, null, 'Photo retirée'); import('./panels').then(m => m.sheet());
  });
  // carte : appuyer = point de vue, glisser = direction
  let drag = null;
  const at = (svg, e) => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const q = pt.matrixTransform(svg.getScreenCTM().inverse()); return [q.x, q.y] };
  document.addEventListener('pointerdown', e => {
    const svg = e.target.closest && e.target.closest('[data-pvmap]'); if (!svg || S.ro) return; e.preventDefault();
    const k = svg.dataset.pvmap, p0 = at(svg, e); drag = { k, svg, p: p0, a: Math.round(bearing(p0, houseC())), moved: false };
    try { svg.setPointerCapture(e.pointerId) } catch (_) {}
    show(drag);
  });
  document.addEventListener('pointermove', e => { if (!drag) return; const q = at(drag.svg, e); if (Math.hypot(q[0] - drag.p[0], q[1] - drag.p[1]) > drag.svg.viewBox.baseVal.width / 60) { drag.a = Math.round(bearing(drag.p, q)); drag.moved = true } show(drag) });
  document.addEventListener('pointerup', () => { if (!drag) return; const { k, p, a } = drag, ph = photos()[k]; drag = null; if (!ph) return; savePh(k, { ...ph, p: [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10], a, src: 'main' }, 'Point de vue placé'); import('./panels').then(m => m.sheet()) });
  const show = d => { const u = d.svg.viewBox.baseVal.width / 120 * 1.6; let g = d.svg.querySelector('.pvlive'); if (!g) { g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'pvlive'); d.svg.append(g) } g.innerHTML = pvMark(d.p[0], d.p[1], d.a, PV[d.k].pv, u, '#ff5b1f') };
}
