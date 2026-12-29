// @ts-nocheck
/* Relief du toit. De loin, le motif des tuiles est posé à plat sur le pan ; de près, chaque tuile est un volume. Le passage se fait
   quand la vue s'arrête, jamais pendant le geste. Un appareil trop lent garde le relief léger. */
import * as THREE from 'three';
import { G3 } from './scene3d';
import { S } from './state';
import { duRendu } from './rendu-3d';

const doigt = matchMedia('(pointer:coarse)').matches;
/** Distance au toit (m) en dessous de laquelle les tuiles prennent du volume. */
const PRES = doigt ? 9 : 16;
let lent = false, t0 = 0, n = 0;
/** Déclare un pan. sombre : matière sous les tuiles en volume ; cle : ce qui les décrit ; faire(groupe) les pose. */
export function pan(o, sombre, cle, faire) { const T = G3.toit ||= { pans: [], box: new THREE.Box3(), plein: false }; o.updateMatrixWorld(true); T.box.union(new THREE.Box3().setFromObject(o)); T.pans.push({ o, clair: o.material, sombre, cle, faire, g: null }) }
/** Choisit le relief selon la distance. Vrai si le toit a changé d'aspect. */
export function relief() {
  const T = G3.toit; if (!T || G3.hold || !T.pans[0].o.parent) return false;
  const v = !lent && !S.walk && T.box.distanceToPoint(G3.cam.position) < PRES * (T.plein ? 1.15 : 1); if (v === T.plein) return false;
  const P = duRendu('pans', () => new Map()); T.plein = v; n = 0;
  for (const p of T.pans) { p.o.material = v ? p.sombre : p.clair;
    if (v && !p.g) { p.g = P.get(p.cle); if (!p.g) { p.g = new THREE.Group(); p.g.userData.garde = 1; p.faire(p.g); P.set(p.cle, p.g) } G3.grp.add(p.g) }
    if (p.g) p.g.visible = v }
  // les toits d'avant, plus affichés, ne s'accumulent pas
  if (P.size > 12) for (const [k, g] of P) if (!T.pans.some(p => p.g === g)) { vider(g); P.delete(k) }
  return true;
}
/** Libère les instances et les matières d'un groupe ; les formes partagées restent. */
export function vider(g) { g.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); if (o.material?.userData?.jet) o.material.dispose() }) }
/** Appelée à chaque image : cinq images lentes de suite avec les tuiles en volume, et l'appareil garde le relief léger. */
export function rythme() { const t = performance.now(), d = t - t0; t0 = t; if (!G3.toit?.plein || d > 400) { n = 0; return } n = d > 60 ? n + 1 : 0; if (n >= 5) lent = true }
