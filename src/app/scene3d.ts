// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { area, roomCat, roomColor, roomWork } from './derive';
import { isStair, itemsOf, stairOf, stairsOf } from './items';
import { PMAT, PROF, beamW, beamWall } from './struct';
import { EK, ccol, cdevs, circs, devs, fr, live, roomAt, tab, ucol } from './elec';
import { colHex, onWall, opMesh, opens, wallRun } from './openings';
import { back, pl, sheet } from './panels';
import { calm, drawPlan } from './plan';
import { PK, ROT, pBack, pCalc, pNear, pNet, pdevs, plive } from './plomb';
import { $, C, S, elevs, esc, inRoom, isPoly, levels, lvlName, r3, rlabel, roomsOf, rpts, rroom, rsides } from './state';
import { segDist } from './geom';
import { netPts, opBand, wallModel, wallShift } from './thick';
import { finMat, finNow } from './finish';
import { ceilAt } from './elev';
import { facNow, facTex } from './facade';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as THREE from 'three';
import { toolsUI } from './tools';
import { WT, wallOpens, wallUnder, wallsOf, wlen } from './walls';
import { V } from './vars';
import { play3, stop3 } from './move3';
import * as TX from './tex';
import { roofOnce, underRoof, roofGeomC, rwColIn, rwColOut, roofDrawn } from './roof';
import { RMATS, atticH, matCol, roofGeom, roofMat, roofTei, roofWins, winCorners } from './roof';

export const G3={ok:true};
export function init3(){
 if(G3.r||!G3.ok)return;
 try{
  const el=$('#three');G3.r=new THREE.WebGLRenderer({antialias:true,alpha:true});G3.r.setPixelRatio(Math.min(2,devicePixelRatio||1));
  G3.r.shadowMap.enabled=true;G3.r.shadowMap.type=THREE.PCFSoftShadowMap;
  // ombres figées : recalculées seulement quand la maquette, la lumière ou un repère change (shadows3), pas à chaque image (audit passe 4, Q22)
  G3.r.shadowMap.autoUpdate=false;G3.r.shadowMap.needsUpdate=true;
  G3.r.domElement.addEventListener('webglcontextrestored',()=>{shadows3();render3()});
  // rendu identique au prototype (three r128) : couleurs non converties, intensités ×π
  THREE.ColorManagement.enabled=false;G3.r.outputColorSpace=THREE.LinearSRGBColorSpace;el.appendChild(G3.r.domElement);
  G3.sc=new THREE.Scene();G3.cam=new THREE.PerspectiveCamera(FOV,1,.1,3000);
  G3.sc.add(new THREE.HemisphereLight(0xffffff,0x8a7a66,.62*Math.PI));
  const dl=new THREE.DirectionalLight(0xffffff,.6*Math.PI);dl.castShadow=true;{const mx=G3.r.capabilities.maxTextureSize||2048,n=Math.min(matchMedia('(pointer:coarse)').matches?2048:4096,mx);dl.shadow.mapSize.set(n,n)}dl.shadow.normalBias=.015;
  Object.assign(dl.shadow.camera,{left:-25,right:25,top:25,bottom:-25,near:1,far:120});dl.shadow.bias=-.0008;G3.sc.add(dl);G3.sc.add(dl.target);G3.dl=dl;
  G3.grp=new THREE.Group();G3.sc.add(G3.grp);
  G3.ctl=new OrbitControls(G3.cam,G3.r.domElement);G3.ctl.enableDamping=false;G3.ctl.minPolarAngle=.15;G3.ctl.maxPolarAngle=1.45;G3.ctl.screenSpacePanning=true;
  // la molette / le pincement zooment vers le pointeur (et non vers le centre) ; double-clic : recentrer sur le point visé
  G3.ctl.zoomToCursor=true;
  // clic molette maintenu : déplacer la vue (comme dans le plan) ; clic droit aussi
  G3.ctl.mouseButtons={LEFT:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.PAN,RIGHT:THREE.MOUSE.PAN};
  G3.r.domElement.addEventListener('mousedown',e=>{if(e.button===1)e.preventDefault()});
  G3.ctl.addEventListener('change',render3);
  G3.ray=new THREE.Raycaster();let down=null;
  for(const k of['pointerdown','wheel'])el.addEventListener(k,stop3,{capture:true,passive:true});
  G3.r.domElement.addEventListener('pointerdown',e=>down={x:e.clientX,y:e.clientY});
  G3.r.domElement.addEventListener('dblclick',e=>{const rc=G3.r.domElement.getBoundingClientRect(),v=new THREE.Vector2((e.clientX-rc.left)/rc.width*2-1,-(e.clientY-rc.top)/rc.height*2+1);
   G3.ray.setFromCamera(v,G3.cam);const h=G3.ray.intersectObjects(G3.grp.children,true)[0];if(!h)return;const d=h.point.clone().sub(G3.ctl.target);
   G3.ctl.target.add(d);G3.cam.position.add(d);{const o=G3.cam.position.clone().sub(G3.ctl.target);G3.cam.position.copy(G3.ctl.target).add(o.multiplyScalar(Math.max(G3.ctl.minDistance/o.length(),1/1.6)))}G3.ctl.update()});
  G3.r.domElement.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)return;down=null;
   const rc=G3.r.domElement.getBoundingClientRect(),v=new THREE.Vector2((e.clientX-rc.left)/rc.width*2-1,-(e.clientY-rc.top)/rc.height*2+1);
   G3.ray.setFromCamera(v,G3.cam);const hs=G3.ray.intersectObjects(G3.grp.children,true),dh=N3()&&hs.find(x=>x.object.userData.dev),hit=hs.find(roomOf),sn=N3()&&!dh&&((()=>{const h=hs.find(netOf);return h?netOf(h):null})()||segAt(e.clientX-rc.left,e.clientY-rc.top,rc.width,rc.height));
   if(sn){S.sel=null;S.selD=null;if(sn.k==='circ'){S.layer='elec';S.v={k:'circ',id:sn.id}}else{S.layer='plomb';S.v={k:'net3',t:sn.t}}build3();sheet();$('#sheet').scrollTop=0}
   else if(dh){const u=dh.object.userData.dev;S.layer=u.c;S.selD=u.id;S.sel=null;S.circFocus=null;S.v={k:'dev',id:u.id};build3();sheet();$('#sheet').scrollTop=0}
   else if(hit){S.selD=null;selectRoom(roomOf(hit))}else if(S.sel||S.selD||['room','dev','circ','net3'].includes(S.v.k)){S.sel=null;S.selD=null;if(['room','dev','circ','net3'].includes(S.v.k))S.v={k:'home'};build3();sheet()}});
  new ResizeObserver(()=>{if(S.mode==='3d'){size3();render3()}}).observe(el);
 }catch(e){G3.ok=false;G3.r=null}
}
export function size3(){if(!G3.r)return;const el=$('#three'),W=el.clientWidth||1,H=el.clientHeight||1;G3.r.setSize(W,H);const s=G3.s||10,a=W/H;
 G3.cam.aspect=a;G3.cam.updateProjectionMatrix()}
/** Objectif long (champ vertical, degrés) : perspective naturelle, peu de déformation, comme une photo prise de loin. */
const FOV=28,TAN=Math.tan(FOV*Math.PI/360);
export const MAT={};export function mat(c,o={}){const k=c+JSON.stringify(o);return MAT[k]||(MAT[k]=new THREE.MeshStandardMaterial({color:c,roughness:.92,metalness:0,...o}))}
const IB=new Map(),DUM=new THREE.Object3D();
// Murs, sols, marches : une boîte unité partagée, instanciée par matériau (voir ibFlush).
let UBOX=null;
/** Boîte tournée autour de la verticale (ry en radians), instanciée comme box(). */
export function rbox(w,h,d,m,x,y,z,ry){if(!UBOX){UBOX=new THREE.BoxGeometry(1,1,1);UBOX.userData.keep=1}
 DUM.rotation.set(0,ry,0);DUM.scale.set(Math.max(.005,w),Math.max(.005,h),Math.max(.005,d));DUM.position.set(x,y,z);ibAdd(UBOX,m,null,null,true);DUM.rotation.set(0,0,0)}
export function box(w,h,d,m,x,y,z,room){if(!UBOX){UBOX=new THREE.BoxGeometry(1,1,1);UBOX.userData.keep=1}
 DUM.rotation.set(0,0,0);DUM.scale.set(Math.max(.01,w),Math.max(.01,h),Math.max(.01,d));DUM.position.set(x,y,z);ibAdd(UBOX,m,null,room||null,true)}
/** Murs tracés trait par trait : boîtes orientées le long du trait, ouvertes aux portes et fenêtres. */
function walls3(lid,y,H,cut,xr,tr,capM,wallM,bb,h0=0){
 const pm=h0?wallM:mat('#a99b85',xr?tr:{}),cm=wallM;
 for(const w0 of wallsOf(lid)){const L=wlen(w0);if(L<.02)continue;const sh=wallShift(w0),w=sh?{...w0,a:[w0.a[0]+sh[0],w0.a[1]+sh[1]],b:[w0.b[0]+sh[0],w0.b[1]+sh[1]]}:w0;const T=Math.max(.04,+w.t||WT[w.k]?.t||.07),P=w.k==='porteur',m=P?pm:cm,M=[m,m,cut?capM:m,m,m,m];
  const ux=(w.b[0]-w.a[0])/L,uy=(w.b[1]-w.a[1])/L,ang=-Math.atan2(uy,ux);
  const piece=(t0,t1,y0,y1)=>{y0=Math.max(y0,h0);if(t1-t0<.005||y1-y0<.005)return;const c=(t0+t1)/2;DUM.rotation.set(0,ang,0);DUM.scale.set(t1-t0,y1-y0,T);DUM.position.set(w.a[0]+ux*c,y+(y0+y1)/2,w.a[1]+uy*c);ibAdd(UBOX,M,null,null,true)};
  if(!UBOX){UBOX=new THREE.BoxGeometry(1,1,1);UBOX.userData.keep=1}
  let cur=-T/2;for(const o of xr?[]:wallOpens(w)){piece(cur,o.t0,0,H);piece(o.t0,o.t1,0,Math.min(H,o.sill));piece(o.t0,o.t1,Math.min(H,o.sill+o.h),H);cur=Math.max(cur,o.t1)}
  piece(cur,L+T/2,0,H);
  for(const p of[w.a,w.b]){bb.x0=Math.min(bb.x0,p[0]);bb.z0=Math.min(bb.z0,p[1]);bb.x1=Math.max(bb.x1,p[0]);bb.z1=Math.max(bb.z1,p[1])}bb.y0=Math.min(bb.y0,y);bb.y1=Math.max(bb.y1,y+H)}}
export const roomOf=h=>h.object.userData.room||(h.object.userData.rooms&&h.instanceId!=null?h.object.userData.rooms[h.instanceId]:null);
/** Niveaux choisis en vue Maison : 'all' ou une liste d'identifiants (on en ajoute ou retire un par clic). */
export const v3set=()=>Array.isArray(S.view3)?S.view3.filter(id=>C.levels[id]):[];
export function visLevels(){const L=levels(),s=v3set();return s.length?L.filter(l=>s.includes(l.id)):L}
/* ---------- réseaux en 3D (vue « rayons X ») ---------- */
export const N3=()=>S.n3.e||S.n3.p;
// conducteurs (couleurs NF C 15-100)
export const CND={P:['Phase','#b03a2e','rouge ou marron'],N:['Neutre','#1f6fd1','bleu clair'],T:['Terre','repeating-linear-gradient(90deg,#2e9d3a 0 6px,#f2d024 6px 12px)','vert/jaune'],R:['Retour lampe','#f39c12','orange'],N1:['Navette 1','#8e44ad','violet'],N2:['Navette 2','#2b2b2b','noir ou gris']};
export const DIM={transparent:true,opacity:.07,depthWrite:false};
V.UG=null;export function ug(){if(!V.UG){V.UG={c:new THREE.CylinderGeometry(1,1,1,14),s:new THREE.SphereGeometry(1,12,8)};V.UG.c.userData.keep=1;V.UG.s.userData.keep=1;
 const cv=document.createElement('canvas');cv.width=64;cv.height=4;const x=cv.getContext('2d');for(let i=0;i<4;i++){x.fillStyle=i%2?'#f2d024':'#2e9d3a';x.fillRect(i*16,0,16,4)}
 V.UG.gy=new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(cv),roughness:.5})}return V.UG}
export const cmat=k=>k==='T'?ug().gy:mat(CND[k][1],{roughness:.5});
// focus : le réseau mis en évidence (circuit, type de canalisation, appareil de plomberie)
export function foc3(){if(S.mode!=='3d')return null;const v=S.v;
 if(v.k==='circ'&&C.circuits[v.id])return{k:'circ',id:v.id};
 if(v.k==='dev'&&S.layer==='elec'&&C.elec[v.id]){const d=C.elec[v.id],ci=topoCirc(d);return ci&&C.circuits[ci]?{k:'circ',id:ci,dev:d.id}:{k:'edev',id:d.id,dev:d.id}}
 if(v.k==='dev'&&S.layer==='plomb'&&C.plomb[v.id]){const d=C.plomb[v.id],c=pCalc(d),ids=new Set([d.id]);for(const t of['ef','ec','ev'])if(c[t]&&c[t].src)ids.add(c[t].src.id);return{k:'pdev',id:d.id,ids,dev:d.id}}
 if(v.k==='net3')return{k:'pt',t:v.t};return null}
export function m3(geo,m,x,y,z,par){const g=new THREE.Mesh(geo,m);g.position.set(x,y,z);g.castShadow=true;g.receiveShadow=true;(par||G3.grp).add(g);return g}
// découpe un tracé en tronçons d'équerre (x, puis z, puis y)
export function axPts(P){const o=[P[0].slice()];for(let i=1;i<P.length;i++){let a=o[o.length-1];for(const k of[0,2,1]){if(Math.abs(a[k]-P[i][k])<.004)continue;a=a.slice();a[k]=P[i][k];o.push(a)}}return o}
export const axOf=(a,b)=>Math.abs(a[0]-b[0])>.001?0:Math.abs(a[2]-b[2])>.001?2:1;
// Performances : les tronçons (câbles, tuyaux, coudes) d'un même matériau sont regroupés
// en un seul objet instancié (InstancedMesh) : quelques appels de dessin au lieu de milliers d'objets.
function ibAdd(geo,m,net,room,sh){const k=geo.uuid+(Array.isArray(m)?m.map(x=>x.uuid).join():m.uuid);let b=IB.get(k);if(!b){b={geo,m,mx:[],nets:[],rooms:[],sh:!!sh};IB.set(k,b)}DUM.updateMatrix();b.mx.push(DUM.matrix.clone());b.nets.push(net||null);b.rooms.push(room||null)}
export function ibFlush(){for(const b of IB.values()){const im=new THREE.InstancedMesh(b.geo,b.m,b.mx.length);b.mx.forEach((x,i)=>im.setMatrixAt(i,x));im.instanceMatrix.needsUpdate=true;im.computeBoundingSphere();im.userData.nets=b.nets;im.userData.rooms=b.rooms;im.receiveShadow=b.sh;im.castShadow=b.sh&&!(!Array.isArray(b.m)&&b.m.transparent);/* vitrages, garde-corps vitrés : le soleil passe */G3.grp.add(im)}IB.clear()}
export const netOf=h=>h.object.userData.net||(h.object.userData.nets&&h.instanceId!=null?h.object.userData.nets[h.instanceId]:null);
export function rod(a,b,r,m,net){const k=axOf(a,b),L=Math.abs(a[k]-b[k]);if(L<.002)return;DUM.rotation.set(k===2?Math.PI/2:0,0,k===0?Math.PI/2:0);DUM.scale.set(r,L,r);
 DUM.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);ibAdd(ug().c,m,net)}
export function knot(p,r,m){DUM.rotation.set(0,0,0);DUM.scale.setScalar(r);DUM.position.set(p[0],p[1],p[2]);ibAdd(ug().s,m,null)}
export function tube(P,r,m,net){const Q=axPts(P);for(let i=1;i<Q.length;i++){rod(Q[i-1],Q[i],r,m,net);if(net)G3.segs.push({a:Q[i-1],b:Q[i],net})}for(let i=1;i<Q.length-1;i++)knot(Q[i],r,m)}
// câble électrique : gaine à la couleur du circuit ; conducteurs visibles quand le circuit est sélectionné ou « Phase / neutre / terre » activé
export function cable(P,cd,col,foc,dim,net){const Q=axPts(P);
 if(dim){tube(Q,.02,mat(col,DIM),net);return}
 if(!cd||(!foc&&!S.pnt)){tube(Q,cd?.024:.016,mat(cd?col:'#7f8c8d',{roughness:.6}),net);return}
 const n=cd.length,rr=foc?.022:.013,cr=foc?.011:.0065;
 for(let i=1;i<Q.length;i++){const a=Q[i-1],b=Q[i],k=axOf(a,b),pp=[0,1,2].filter(x=>x!==k);
  cd.forEach((c,j)=>{const an=2*Math.PI*j/n+.5,o=[0,0,0];o[pp[0]]=Math.cos(an)*rr;o[pp[1]]=Math.sin(an)*rr;
   const A=[a[0]+o[0],a[1]+o[1],a[2]+o[2]],B=[b[0]+o[0],b[1]+o[1],b[2]+o[2]];rod(A,B,cr,cmat(c));if(i<Q.length-1)knot(B,cr,cmat(c))})}
 tube(Q,rr+cr+.007,mat(col,{transparent:true,opacity:foc?.16:.3,depthWrite:false}),net)}
export const NRM={n:[0,1],s:[0,-1],w:[1,0],e:[-1,0]};
export function tagDev(o,ud){o.traverse(x=>{x.userData.dev=ud})}
// ---------- topologie d'un circuit : boîtes de dérivation, liaisons et conducteurs ----------
// éclairage : une boîte de dérivation par pièce au plafond, alimentée depuis le tableau ; étoile vers les commandes et les points lumineux ;
// va-et-vient : phase + 2 navettes d'un côté, retour + 2 navettes de l'autre. Autres circuits : repiquage d'appareil en appareil.
// va-et-vient appariés dans toute la maison (escalier entre deux niveaux…) ; la paire appartient au circuit des lampes commandées (côté q)
export function vvPairs(){const v=devs().filter(d=>d.kind==='vv'&&live(d)&&C.circuits[d.circ]),E=elevs(),used=new Set(),P=[],rid=d=>(roomAt(d.lvl,d.x,d.y)||{}).id;
 const litR=d=>{const r=rid(d);return!!r&&devs().some(x=>live(x)&&(EK[x.kind]||{}).f==='light'&&x.lvl===d.lvl&&rid(x)===r)};
 const dist=(a,b)=>(a.lvl===b.lvl&&rid(a)===rid(b)?0:100)+Math.abs(a.x-b.x)+Math.abs(a.y-b.y)+(a.lvl===b.lvl?0:40+Math.abs((E[a.lvl]||0)-(E[b.lvl]||0)));
 for(const a of v){if(used.has(a.id))continue;let best=null,bd=1e9;for(const b of v)if(b!==a&&!used.has(b.id)){const dd=dist(a,b);if(dd<bd){bd=dd;best=b}}
  if(!best)continue;used.add(a.id);used.add(best.id);let p=a,q=best;if(litR(p)&&!litR(q))[p,q]=[q,p];P.push({p,q,c:q.circ})}
 // lampes des pièces d'une paire sans autre commande : rattachées au circuit de la paire
 P.own={};for(const pr of P)for(const e of[pr.p,pr.q]){const r=rid(e);if(!r)continue;const here=devs().filter(x=>live(x)&&x.lvl===e.lvl&&rid(x)===r);
  if(here.some(x=>['inter','pouss'].includes(x.kind)))continue;for(const x of here)if((EK[x.kind]||{}).f==='light')P.own[x.id]=pr.c}
 return P}
export function topoCirc(d,VP){VP=VP||vvPairs();const pr=d.kind==='vv'&&VP.find(x=>x.p===d||x.q===d);return pr?pr.c:(VP.own[d.id]||d.circ)}
export function cTopo(c){const T=tab(),E=elevs(),VP=vvPairs(),ds=cdevs(c).filter(d=>topoCirc(d,VP)===c.id).concat(devs().filter(d=>live(d)&&d.circ!==c.id&&C.circuits[d.circ]&&topoCirc(d,VP)===c.id)),L=[],B=[],role={},K=d=>EK[d.kind]||{},node=d=>({lvl:d.lvl,x:d.x,y:d.y,dev:d});
 const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)+(a.lvl===b.lvl?0:40+Math.abs((E[a.lvl]||0)-(E[b.lvl]||0)));
 const chain=(start,nodes,cd)=>{const rest=nodes.slice();let cur=start||rest.shift();
  while(rest.length){let bi=0,bd=1e9;rest.forEach((n,i)=>{const dd=dist(n,cur);if(dd<bd){bd=dd;bi=i}});const n=rest.splice(bi,1)[0];L.push({a:cur,b:n,cd,k:'feed'});cur=n}};
 const tN=T?{lvl:T.lvl,x:T.x,y:T.y,dev:T}:null,com=c.type==='com';
 if(c.type!=='eclairage'||!ds.length){const cd=com?null:['P','N','T'];chain(tN,ds.map(node),cd);for(const d of ds)role[d.id]=cd;return{L,B,role}}
 const g={};for(const d of ds){const r=roomAt(d.lvl,d.x,d.y),k=r?r.id:'_'+d.id;(g[k]=g[k]||{k,r,lvl:d.lvl,ds:[]}).ds.push(d)}
 const GG=Object.values(g),gOf=d=>GG.find(G=>G.ds.includes(d)),lit=G=>G.ds.some(d=>K(d).f==='light'),PR=VP.filter(x=>x.c===c.id),inPair=d=>PR.some(x=>x.p===d||x.q===d);
 // une boîte seulement là où le câble se sépare : pièce avec commande, ou qui reçoit navettes / retour
 const cmdG=new Set(),need=new Set(),ret=[];
 for(const pr of PR){const gp=gOf(pr.p),gq=gOf(pr.q);need.add(gp);need.add(gq);cmdG.add(gq);
  // la paire commande aussi les lampes de la pièce du premier interrupteur (escalier en bas / palier en haut) si rien d'autre ne les commande
  pr.rp=gp!==gq&&lit(gp)&&!gp.ds.some(d=>K(d).f==='cmd'&&d!==pr.p&&!inPair(d));if(pr.rp)cmdG.add(gp)}
 for(const d of ds)if(K(d).f==='cmd'&&!inPair(d)){need.add(gOf(d));cmdG.add(gOf(d))}
 for(const G of [...cmdG])if(!lit(G)){const t=GG.filter(H=>lit(H)&&!cmdG.has(H)).sort((x,y)=>dist(x.ds[0],G.ds[0])-dist(y.ds[0],G.ds[0]))[0];if(t){need.add(t);cmdG.add(t);ret.push([G,t])}}
 for(const G of GG)if(need.has(G)){const r=G.r;G.box=r?{lvl:G.lvl,x:r3(r.x+r.w/2-Math.min(.45,r.w/4)),y:r3(r.y+r.d/2-Math.min(.45,r.d/4)),box:1,room:r.n,id:'b'+c.id+G.k}:{lvl:G.lvl,x:G.ds[0].x,y:G.ds[0].y,box:1,room:'',id:'b'+c.id+G.k};B.push(G.box)}
 // alimentation : tableau → boîtes, et repiquage direct dans les boîtes DCL des pièces sans commande
 chain(tN,B,['P','N','T']);
 // points lumineux sans boîte : en bout de ligne, raccordés au point le plus proche (jamais un passage vers une autre pièce)
 const free=ds.filter(d=>!need.has(gOf(d))),got=[...(tN?[tN]:[]),...B];
 for(const d of free.slice().sort((a,b)=>Math.min(...got.map(n=>dist(n,a)))-Math.min(...got.map(n=>dist(n,b))))){const n=node(d);if(got.length){const f=got.slice().sort((x,y)=>dist(x,n)-dist(y,n))[0];L.push({a:f,b:n,cd:['P','N','T'],k:'feed'})}got.push(n);role[d.id]=['P','N','T']}
 for(const pr of PR){const p=pr.p,q=pr.q,gp=gOf(p),gq=gOf(q);L.push({a:gp.box,b:node(p),cd:['P','N1','N2'],k:'drop'});L.push({a:gq.box,b:node(q),cd:['R','N1','N2'],k:'drop'});
  role[p.id]=['P','N1','N2'];role[q.id]=['R','N1','N2'];role[p.id].mate=q;role[q.id].mate=p;if(gp!==gq)L.push({a:gq.box,b:gp.box,cd:pr.rp?['R','N1','N2']:['N1','N2'],k:'nav'})}
 for(const d of ds)if(K(d).f==='cmd'&&!role[d.id]){L.push({a:gOf(d).box,b:node(d),cd:['P','R'],k:'drop'});role[d.id]=['P','R']}
 for(const[G,t]of ret)L.push({a:G.box,b:t.box,cd:['R'],k:'nav'});
 for(const d of ds)if(!role[d.id]){const G=gOf(d),cd=K(d).f==='light'&&cmdG.has(G)?['R','N','T']:['P','N','T'];L.push({a:G.box,b:node(d),cd,k:'drop'});role[d.id]=cd}
 return{L,B,role}}
export function dCond(d){const K=EK[d.kind]||{},c=C.circuits[topoCirc(d)];if(!c||c.type==='com'||K.g==='tab'||!K.ct||!live(d))return null;return cTopo(c).role[d.id]||['P','N','T']}
export function elec3(Y,HH,F){const T=tab(),E=elevs(),fc=F&&F.k==='circ'?F.id:null;
 const devOn=d=>!F||(fc&&(d.circ===fc||(T&&d.id===T.id)))||F.dev===d.id;
 for(const d of devs()){if(Y[d.lvl]===undefined)continue;const K=EK[d.kind]||EK.prise,y0=Y[d.lvl],c=C.circuits[d.circ],on=F&&F.dev===d.id,dm=!devOn(d);
  const col=on?'#ff5b1f':d.st==='supprimer'?'#9aa3ad':K.f==='secu'?'#16171b':ucol(c),ud={c:'elec',id:d.id},op=dm?DIM:d.st==='supprimer'||d.st==='deplacer'?{transparent:true,opacity:.45}:{};let g;
  if(K.g==='tab'){const v=NRM[d.wd]||[0,1];g=m3(new THREE.BoxGeometry(v[0]?.14:.55,.7,v[0]?.55:.14),mat(on?'#ff5b1f':'#26282e',op),d.x+v[0]*.07,y0+(+d.h||1.2),d.y+v[1]*.07)}
  else if(K.ceil){g=m3(new THREE.CylinderGeometry(K.f==='light'?.11:.08,K.f==='light'?.07:.08,.06,20),mat(K.f==='light'&&!on?'#ffd23f':col,{...op,emissive:K.f==='light'&&!dm?'#ffb000':'#000000',emissiveIntensity:K.f==='light'?.35:0}),d.x,y0+HH[d.lvl]-.03,d.y)}
  else{const v=NRM[d.wd]||[0,0],big=K.f==='heat',w=big?(d.kind==='seche'?.5:.7):.11,h=big?(d.kind==='seche'?.9:.5):.11,t=big?.08:.035,yh=y0+(+d.h||0)+(big?h/2:0);
   g=m3(new THREE.BoxGeometry(v[0]?t:w,h,v[0]?w:t),mat(big?(on?'#ff5b1f':'#f4f4f2'):col,op),d.x+v[0]*t/2,yh,d.y+v[1]*t/2);
   if(!big&&!on&&!dm){const f=m3(new THREE.BoxGeometry(v[0]?t*.4:w*.62,h*.62,v[0]?w*.62:t*.4),mat('#ffffff'),d.x+v[0]*(t+.002),yh,d.y+v[1]*(t+.002));f.userData.dev=ud}}
  g.userData.dev=ud}
 // câbles : suivent la topologie du circuit (tableau → boîtes de dérivation → appareils) ; chaque circuit a son couloir décalé
 const CL=circs().filter(c=>cdevs(c).length),sp=.05;
 CL.forEach((c,ci)=>{const col=ucol(c),foc=fc===c.id,dim=!!F&&!foc,net={k:'circ',id:c.id},o=(ci-(CL.length-1)/2)*sp,tp=cTopo(c),com=c.type==='com';
  const yc=lid=>Y[lid]+HH[lid]-.09-(ci%3)*.035,vis=lid=>Y[lid]!==undefined;
  for(const b of tp.B){if(!vis(b.lvl))continue;const g=m3(new THREE.BoxGeometry(.14,.08,.14),mat(foc?'#ffffff':'#e2ddd3',dim?DIM:{}),b.x+o,yc(b.lvl),b.y+o);g.userData.net=net}
  const top=n=>n.box||n.dev&&n.dev.kind==='tableau'?[n.x+o,n.y+o]:[n.x,n.y],low=n=>{if(n.box)return null;const K=EK[n.dev.kind]||{};if(K.ceil)return null;return Y[n.lvl]+(+n.dev.h||(K.g==='tab'?1.2:0))+(K.g==='tab'?.36:.06)};
  tp.L.forEach((l,j)=>{const a=l.a,b=l.b,va=vis(a.lvl),vb=vis(b.lvl);if(!va&&!vb)return;const ta=top(a),tb=top(b),dd=l.k==='feed'?0:((j%5)-2)*.022,P=[];
   const stub=(from,to)=>(elevs()[from]||0)>(elevs()[to]||0)?Y[to]+HH[to]+.5:Y[to]-.4;
   if(va){const h=low(a);if(h!==null&&!a.box)P.push([a.x,h,a.y]);P.push([ta[0],yc(a.lvl),ta[1]])}else P.push([ta[0],stub(a.lvl,b.lvl),ta[1]]);
   if(!vb){P.push([ta[0],stub(b.lvl,a.lvl),ta[1]]);cable(P,com?null:l.cd,col,foc,dim,net);return}
   const y=yc(b.lvl);P.push([ta[0],y,ta[1]]);if(dd)P.push([ta[0]+dd,y,ta[1]+dd]);P.push([tb[0]+dd,y,ta[1]+dd],[tb[0]+dd,y,tb[1]+dd],[tb[0],y,tb[1]]);
   const h=low(b);if(h!==null)P.push([b.x,h,b.y]);else if(!b.box&&(EK[b.dev.kind]||{}).ceil)P.push([b.x,Y[b.lvl]+HH[b.lvl]-.06,b.y]);
   cable(P,com?null:l.cd,col,foc,dim,net)})})}
// hauteur de raccordement (m) par appareil
export const HC={wc:.18,wcs:.9,lavabo:.55,vasque2:.55,douche:1.05,baignoire:.6,bidet:.2,evier:.55,lv:.3,ll:.3,ballon:.15,nourrice:.4,compteur:.5,robext:.6};
export function fix3(d,y0,H,par,dm){const K=PK[d.kind],sel=d.id===S.selD&&S.layer==='plomb'&&S.v.k==='dev',op=dm?DIM:d.st==='supprimer'||d.st==='deplacer'?{transparent:true,opacity:.45}:{},
  W=mat(sel?'#ff5b1f':d.st==='supprimer'?'#b9bec5':'#fbfbf8',{roughness:.35,...op}),B=mat(sel?'#ff5b1f':'#b98a5a',op),w=K.w,dp=K.dp,zb=-dp/2,
  bx=(a,b,c,m,x,y,z)=>m3(new THREE.BoxGeometry(a,b,c),m,x,y,z,par),cy=(r,h,m,x,y,z,sz)=>{const g=m3(new THREE.CylinderGeometry(r,r*.92,h,24),m,x,y,z,par);if(sz)g.scale.z=sz;return g};
 switch(K.sh){
  case'wc':bx(w-.04,.38,.17,W,0,.56,zb+.09);cy(w/2,.4,W,0,.2,zb+.18+(dp-.18)/2,(dp-.18)/w);break;
  case'wcs':bx(w,1.1,.12,mat('#c9ccd1',op),0,.55,zb+.06);cy(.18,.3,W,0,.42,zb+.12+(dp-.12)/2,(dp-.12)/.36);break;
  case'lav':cy(.08,.78,W,0,.39,zb+.18);bx(w,.14,dp,W,0,.81,0);break;
  case'lav2':bx(w,.6,dp,B,0,.45,0);bx(w,.06,dp,W,0,.78,0);break;
  case'dou':bx(w,.06,dp,W,0,.03,0);bx(w,1.9,.02,mat('#8fd0f2',dm?DIM:{transparent:true,opacity:.35,roughness:.1}),0,1,dp/2-.01);break;
  case'bain':bx(w,.56,dp,W,0,.28,0);bx(w-.14,.02,dp-.14,mat('#9fd6ef',op),0,.565,0);break;
  case'bid':cy(w/2,.4,W,0,.2,0,dp/w);break;
  case'evi':bx(w,.86,dp,B,0,.43,0);bx(w,.04,dp,mat(sel?'#ff5b1f':'#c9ccd1',op),0,.88,0);break;
  case'box':bx(w,.85,dp,W,0,.425,0);cy(.17,.02,mat('#2f3239',op),0,.45,dp/2+.005).rotation.x=Math.PI/2;break;
  case'bal':cy(w/2*.92,1.45,W,0,.75,0);break;
  case'nou':bx(w,.12,dp,mat(sel?'#ff5b1f':'#26282e',op),0,.4,0);break;
  case'chu':m3(new THREE.CylinderGeometry(.06,.06,H+.16,16),mat(sel?'#ff5b1f':'#8a6d3b',op),0,H/2-.08,0,par);break;
  default:bx(w,.22,dp,mat(sel?'#ff5b1f':d.kind==='compteur'?'#2e86de':'#7f8c8d',op),0,HC[d.kind]||.5,0)}}
export const PCOL={ef:'#2e86de',ec:'#e4572e',ev:'#8a6d3b'},PNAME={ef:'Eau froide',ec:'Eau chaude',ev:'Évacuations'};
export function plomb3(Y,HH,F){const L=plive(),yOf=(s,h)=>Y[s.lvl]!==undefined?Y[s.lvl]+h:null;
 const on=net=>!F||(F.k==='pt'&&net.t===F.t)||(F.k==='pdev'&&(net.dev===F.id||(F.ids.has(net.dev)&&net.t!=='ev')));
 const pm=net=>mat(PCOL[net.t],on(net)?{roughness:.45}:DIM);
 const devOn=d=>!F||(F.k==='pdev'&&F.ids.has(d.id))||(F.k==='pt'&&(F.t==='ev'?(PK[d.kind]?.ev||d.kind==='chute'):F.t==='ec'?(PK[d.kind]?.ec||d.ec||d.kind==='ballon'||PK[d.kind]?.hub):(PK[d.kind]?.ef||PK[d.kind]?.src==='ef'||PK[d.kind]?.hub)));
 for(const d of pdevs()){if(Y[d.lvl]===undefined||!PK[d.kind])continue;const g=new THREE.Group();g.position.set(d.x,Y[d.lvl],d.y);g.rotation.y=-(ROT[d.wd||'n']||0)*Math.PI/180;G3.grp.add(g);fix3(d,Y[d.lvl],HH[d.lvl],g,!devOn(d));tagDev(g,{c:'plomb',id:d.id})}
 // alimentation : départ de la source, descente au sol, parcours d'équerre au sol, remontée au raccord
 const feed=(s,d,t,o,hc)=>{const net={k:'pt',t,dev:d.id},yd=Y[d.lvl],bk=PK[d.kind].hub||PK[d.kind].src?{x:d.x,y:d.y}:pBack(d),ys=yOf(s,HC[s.kind]||.4),yr=yd+.05+(o>0?.05:0);
  const P=[];if(ys!==null)P.push([s.x+o,ys,s.y+o]);P.push([s.x+o,yr,s.y+o],[bk.x+o,yr,s.y+o],[bk.x+o,yr,bk.y+o],[bk.x+o,yd+hc,bk.y+o]);tube(P,.03,pm(net),net)};
 for(const d of L){if(Y[d.lvl]===undefined)continue;const K=PK[d.kind];if(!K||K.sink)continue;const hc=HC[d.kind]||.5;
  if(K.hub){const se=pNear(d,s=>s.kind==='compteur'),sc=pNear(d,s=>s.kind==='ballon');if(se)feed(se,d,'ef',-.05,hc);if(sc)feed(sc,d,'ec',.05,hc);continue}
  const c=pCalc(d);
  if(c.ef&&c.ef.src)feed(c.ef.src,d,'ef',-.05,d.kind==='ballon'?.15:hc);
  if(c.ec&&c.ec.src)feed(c.ec.src,d,'ec',.05,hc);
  if(c.ev&&c.ev.src){const s=c.ev.src,net={k:'pt',t:'ev',dev:d.id},m=pm(net),bk=pBack(d),y=Y[d.lvl]+.07,r=K.ev/2000+.015,ns=d.wd==='n'||d.wd==='s'||!d.wd,
    P=ns?[[bk.x,y,bk.y],[bk.x,y,s.y],[s.x,y,s.y]]:[[bk.x,y,bk.y],[s.x,y,bk.y],[s.x,y,s.y]];tube([[bk.x,Y[d.lvl]+Math.min(.3,hc),bk.y],...P],r,m,net);
   if(s.lvl!==d.lvl&&Y[s.lvl]!==undefined)tube([[s.x,y,s.y],[s.x,Y[s.lvl]+.3,s.y]],.06,m,net)}}}
// sélection d'un câble ou d'un tuyau : le plus proche du clic à l'écran
export function segAt(px,py,W,H){let best=11,hit=null;const pr=p=>{const v=new THREE.Vector3(p[0],p[1],p[2]).project(G3.cam);return[(v.x+1)/2*W,(1-v.y)/2*H,v.z]};
 for(const s of G3.segs||[]){const a=pr(s.a),b=pr(s.b),dx=b[0]-a[0],dy=b[1]-a[1],l2=dx*dx+dy*dy||1e-9,t=Math.max(0,Math.min(1,((px-a[0])*dx+(py-a[1])*dy)/l2)),d=Math.hypot(a[0]+t*dx-px,a[1]+t*dy-py);if(d<best){best=d;hit=s.net}}
 return hit}
export function vNet3(t){const L=plive().filter(d=>t==='ev'?PK[d.kind]?.ev:t==='ec'?(PK[d.kind]?.ec||d.ec)&&!PK[d.kind]?.src:PK[d.kind]?.ef),N=pNet();
 return`${back('Maison')}<p class="kick">Plomberie · réseau</p><h2><i class="dot3" style="--c:${PCOL[t]}"></i>${PNAME[t]}</h2>
 <p class="lead">${t==='ev'?'Évacuations PVC vers les chutes, avec une pente de 1 à 3 cm par mètre.':t==='ec'?'Depuis le chauffe-eau, directement ou par la nourrice.':`Depuis l'arrivée d'eau : tuyau principal PER Ø${N.main}.`} Touchez le vide pour tout réafficher.</p>
 <h3>${pl(L.length,'appareil')}</h3>${L.map(d=>{const c=pCalc(d),x=c[t];return`<button class="crow" data-pdev3="${esc(d.id)}"><i style="--c:${PCOL[t]}"></i><span><b>${esc(PK[d.kind].n)}</b><small>${esc(lvlName(d.lvl))}${x?` · ${t==='ev'?`PVC Ø${x.dia}${x.len?' · '+x.len+' m':''}`:`PER Ø${x.per}${x.len?' · '+x.len+' m':''}`}`:''}</small></span></button>`}).join('')}`}
export function vCond(cd,sec,K,d){if(!cd)return'';const mt=cd.mate,mr=mt?roomAt(mt.lvl,mt.x,mt.y):null,mw=mt?`${mr?mr.n:'?'}${mt.lvl!==d.lvl?' ('+lvlName(mt.lvl)+')':''}`:'';return`<h3>Raccordement</h3><div class="conds">${cd.map(k=>`<div><i style="background:${CND[k][1]}"></i><span><b>${CND[k][0]}</b><small>Fil ${CND[k][2]} · ${fr(sec)} mm²</small></span></div>`).join('')}</div>
 ${mt?`<p class="note">Va-et-vient couplé avec celui de <b>${esc(mw)}</b> : deux navettes relient les deux interrupteurs en passant par les boîtes de dérivation. ${cd[0]==='P'?'Ce côté reçoit la phase.':'Ce côté renvoie le retour lampe vers les points lumineux.'}</p>`:K&&K.f==='cmd'?'<p class="note">L\'interrupteur coupe la phase : le retour lampe repart vers le point lumineux. Pas de neutre à l\'interrupteur.</p>':K&&K.f==='light'&&cd[0]==='R'?'<p class="note">La phase arrive commandée par l\'interrupteur (retour lampe) ; neutre et terre viennent directement du circuit.</p>':'<p class="note">Couleurs imposées : bleu clair pour le neutre, vert/jaune pour la terre ; la phase peut être de toute autre couleur.</p>'}`}
/* Repères d'état posés au milieu des pièces (mode « Couleurs des travaux ») : panneau de chantier, cône, drapeau. */
export const MARK={
 doing:['En travaux','<path d="M32 3Q34 3 35 5L61 52Q63 57 58 57H6Q1 57 3 52L29 5Q30 3 32 3Z" fill="#e3242b" stroke="#16171b" stroke-width="1.4"/><path d="M32 15 51 49H13Z" fill="#ffd400"/><circle cx="28" cy="27.5" r="2.8" fill="#16171b"/><path d="M28 31 30.5 39M30.5 39 27 46M30.5 39 33 46M28.5 33 34 39.5" stroke="#16171b" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M33 38 39.5 44.5" stroke="#16171b" stroke-width="1.3"/><path d="M37 47Q41 40 46 47Z" fill="#16171b"/><path d="M19 47H45" stroke="#16171b" stroke-width="1.2"/><rect x="30.6" y="57" width="2.8" height="17" fill="#7d828a"/><rect x="21" y="73" width="22" height="5" rx="2.5" fill="#16171b"/>'],
 todo:['Travaux à venir','<rect x="12" y="72" width="40" height="6" rx="2" fill="#2b2b2b"/><path d="M28 10Q32 6 36 10L48 72H16Z" fill="#ff6a1a" stroke="#b8430a" stroke-width="1"/><path d="M24.2 28H39.8L41.6 38H22.4ZM20.4 50H43.6L45.4 60H18.6Z" fill="#fff"/>'],
 done:['Terminée','<ellipse cx="20" cy="76" rx="10" ry="3" fill="#16171b55"/><path d="M20 8V76" stroke="#5b5f66" stroke-width="3" stroke-linecap="round"/><path d="M21 9H55L48 21L55 33H21Z" fill="#1f8a4c"/><path d="M29 21 34 26 44 15" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>']};
export const markSvg=(k,w=64,h=80)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 80" width="${w}" height="${h}">${MARK[k][1]}</svg>`;
/* Repères en volume : géométries partagées (gardées entre deux reconstructions), textures SVG pour la face du panneau et le drapeau. */
const GEO={},MKT={};
const geo=(k,f)=>{if(!GEO[k]){GEO[k]=f();GEO[k].userData.keep=1}return GEO[k]};
function svgMat(k,svg,o={}){if(MKT[k])return MKT[k];const t=new THREE.TextureLoader().load('data:image/svg+xml,'+encodeURIComponent(svg),()=>{shadows3();render3()});
 t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return MKT[k]=new THREE.MeshStandardMaterial({map:t,alphaTest:.4,roughness:.6,...o})}
// pictogramme « travaux » (ouvrier à la pelle) dessiné dans le triangle jaune : boîte 100 × 87 = triangle intérieur
const SIGN_PICTO='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 87" width="800" height="696"><g fill="#141414" stroke="#141414" stroke-linecap="round" stroke-linejoin="round"><circle cx="41" cy="33" r="6" stroke="none"/><path d="M42 42 47.5 56" stroke-width="8" fill="none"/><path d="M47 56 41.5 65 39 74M47 56 53 65 53.5 74" stroke-width="5.5" fill="none"/><path d="M43.5 45 51 52.5 57.5 57" stroke-width="4.2" fill="none"/><path d="M49 48.5 63 62.5" stroke-width="2.4" fill="none"/><path d="M60.5 60.5 68 63 66 70.5 58.5 67Z" stroke-width="1"/><path d="M60 74Q62 62 71 60.5Q79.5 60 81.5 74Z" stroke="none"/><path d="M19 73.2H81.5V76.8H19Z" stroke="none"/></g></svg>';
const FLAG_FACE='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 24" width="272" height="192"><path d="M0 0H34L27 12L34 24H0Z" fill="#1f8a4c"/><path d="M8 12 13 17 23 6" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SW=.72;
/** Triangle équilatéral de côté w aux coins arrondis (rayon rc), base sur y=0, centré en x. */
function rtri(w,rc){const h=w*Math.sqrt(3)/2,P=[[0,h],[-w/2,0],[w/2,0]],sh=new THREE.Shape();
 const pt=(a,b,d)=>{const L=Math.hypot(b[0]-a[0],b[1]-a[1]);return[a[0]+(b[0]-a[0])*d/L,a[1]+(b[1]-a[1])*d/L]},d=rc*Math.sqrt(3);
 for(let i=0;i<3;i++){const p=P[i],a=P[(i+2)%3],b=P[(i+1)%3],s0=pt(p,a,d),s1=pt(p,b,d);if(i)sh.lineTo(s0[0],s0[1]);else sh.moveTo(s0[0],s0[1]);sh.quadraticCurveTo(p[0],p[1],s1[0],s1[1])}
 sh.closePath();return sh}
function mk(g,m,x,y,z,grp){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;grp.add(o);return o}
const MKB={
 // panneau AK14 sur pied, socle en croix
 doing(g){const H=SW*Math.sqrt(3)/2,ri=SW/(2*Math.sqrt(3)),bd=.07,wi=(ri-bd)*2*Math.sqrt(3),hi=wi*Math.sqrt(3)/2,by=.47,c=by+ri;
  mk(geo('sgPl',()=>{const e=new THREE.ExtrudeGeometry(rtri(SW,.05),{depth:.024,bevelEnabled:false});e.translate(0,-ri,-.012);return e}),mat('#a3a8ae',{roughness:.45,metalness:.35}),0,c,0,g);
  mk(geo('sgR',()=>new THREE.ShapeGeometry(rtri(SW-.012,.045),6).translate(0,-ri+.012/(2*Math.sqrt(3)),0)),mat('#d81f26',{roughness:.45}),0,c,.0125,g);
  mk(geo('sgY',()=>new THREE.ShapeGeometry(rtri(wi,.02),6).translate(0,-(ri-bd),0)),mat('#ffd200',{roughness:.5}),0,c,.0135,g);
  mk(geo('sgPi',()=>new THREE.PlaneGeometry(wi,hi).translate(0,hi/2-(ri-bd),0)),svgMat('picto',SIGN_PICTO,{alphaTest:0,transparent:true,depthWrite:false,roughness:.6}),0,c,.0145,g);
  mk(geo('post',()=>new THREE.CylinderGeometry(.016,.016,1,12)),mat('#8a8f98',{metalness:.4,roughness:.5}),0,by/2,-.026,g).scale.y=by;
  for(const r of[0,Math.PI/2])mk(geo('foot',()=>new THREE.BoxGeometry(.36,.05,.08)),mat('#26272b'),0,.025,-.026,g).rotation.y=r+.6},
 // cône de signalisation avec bandes réfléchissantes
 todo(g){mk(geo('cnB',()=>new THREE.BoxGeometry(.34,.035,.34)),mat('#26272b'),0,.0175,0,g);
  mk(geo('cn',()=>new THREE.CylinderGeometry(.022,.13,.56,24,1,true)),mat('#ff6a1a',{roughness:.6,side:THREE.DoubleSide}),0,.315,0,g);
  for(const[y0,y1]of[[.2,.27],[.36,.42]]){const r0=.13-(y0-.035)/.56*.108,r1=.13-(y1-.035)/.56*.108;
   mk(geo('bd'+y0,()=>new THREE.CylinderGeometry(r1+.002,r0+.002,y1-y0,24,1,true)),mat('#f4f4f2',{roughness:.35}),0,(y0+y1)/2,0,g)}},
 // fanion « terminé » sur un mât
 done(g){mk(geo('fB',()=>new THREE.CylinderGeometry(.09,.1,.04,20)),mat('#26272b'),0,.02,0,g);
  mk(geo('fP',()=>new THREE.CylinderGeometry(.012,.012,.9,10)),mat('#8a8f98',{metalness:.4}),0,.45,0,g);
  mk(geo('fF',()=>new THREE.PlaneGeometry(.34,.24)),svgMat('flag',FLAG_FACE,{side:THREE.DoubleSide}),.18,.76,0,g)}};
function roomMark(r,y){const k=roomCat(r);if(!MKB[k])return;const g=new THREE.Group(),s=Math.max(.55,Math.min(1.1,rroom(r)*1.1));
 MKB[k](g);g.scale.setScalar(s);let[px,pz]=rlabel(r);
 // le repère évite les escaliers posés dans la pièce
 const st=stairsOf(r.lvl).map(stairOf),free=(x,z)=>!st.some(q=>x>q.x0-.2&&x<q.x1+.2&&z>q.y0-.2&&z<q.y1+.2);
 if(!free(px,pz)){const c=[[.5,.25],[.5,.75],[.25,.5],[.75,.5],[.25,.25],[.75,.25],[.25,.75],[.75,.75],[.12,.12],[.88,.12],[.12,.88],[.88,.88]].map(([a,b])=>[r.x+a*r.w,r.y+b*r.d]).find(([x,z])=>free(x,z)&&inRoom(r,x,z));if(c){[px,pz]=c;g.scale.multiplyScalar(.8)}}
 g.position.set(px,y+.002,pz);if(k==='doing'||k==='done')(G3.marks||(G3.marks=[])).push(g);G3.grp.add(g)}
/** Le panneau et le fanion se tournent vers la caméra (rotation autour de la verticale seulement). */
function faceMarks(){if(!G3.marks)return;const c=G3.cam.position;G3.marks=G3.marks.filter(g=>g.parent);for(const g of G3.marks){const p=new THREE.Vector3();g.getWorldPosition(p);g.rotation.y=Math.atan2(c.x-p.x,c.z-p.z)}}
/** Escalier (élément) en volume : marches fines sans contremarche posées sur deux limons, jusqu'au sol du niveau du dessus. */
function stairs3(s,y){const g=stairOf(s),wood=mat('#b88a5e',{roughness:.7});
 for(let k=0;k<g.n;k++){const[x,z]=g.P((k+.5)*g.td,0);box(g.ax?g.td*1.08:g.fw,.045,g.ax?g.fw:g.td*1.08,wood,x,y+(k+1)*g.sh-.0225,z,null)}
 const len=Math.hypot(g.L,g.H),ang=Math.atan2(g.H,g.L),sm=mat('#7a5a3e',{roughness:.7}),gg=geo('ubx',()=>new THREE.BoxGeometry(1,1,1));
 for(const sd of[-1,1]){const m=new THREE.Mesh(gg,sm),[x,z]=g.P(g.L/2,sd*(g.fw/2+.02));m.scale.set(len,.2,.04);m.position.set(x,y+g.H/2-.06,z);
  // la boîte s'allonge selon x ; on l'oriente dans le sens de montée puis on l'incline
  m.rotation.order='YXZ';m.rotation.y=-g.rot*Math.PI/180;m.rotation.z=ang;m.castShadow=true;G3.grp.add(m)}}
/** Poutre ou poteau. Une poutre posée sur une ouverture se place juste au-dessus d'elle (elle reprend le mur au-dessus du trou),
    sinon sous le plafond. Hc : hauteur de coupe (niveau seul). Le mur qui porte la poutre est alors montré en entier (plein, avec
    son trou) : on voit la poutre dans son mur plutôt qu'en l'air. */
function struct3(s,y,Hc,H,wallM,det){const gg=geo('ubx',()=>new THREE.BoxGeometry(1,1,1)),sel=S.v.k==='item'&&S.v.id===s.id,cut=Hc<H-.01;
 const part=(m,l,h,w,x,yy,z,ry)=>{if(h<=.001||l<=.001)return;const o=new THREE.Mesh(gg,m);o.scale.set(l,h,w);o.position.set(x,yy,z);o.rotation.y=ry||0;o.castShadow=!m.transparent;o.receiveShadow=!m.transparent;G3.grp.add(o)};
 if(s.kind==='poteau'){const c=+s.c||.2;part(mat(sel?'#ff5b1f':(PMAT[s.p]||PMAT.acier).c,{roughness:.6,metalness:s.p==='acier'?.4:0}),c,H,c,s.x,y+H/2,s.y);return}
 const B=beamWall(s);if(!B)return;const{L,ux,uy,wt,under}=B,P=PROF[s.p]||PROF.IPN,h=(+s.sz||200)/1000,ry=-Math.atan2(uy,ux);
 const at=(t,yy,l,hh,w,m)=>part(m,l,hh,w,s.a[0]+ux*t,yy,s.a[1]+uy*t,ry);
 const lint=under.length?Math.max(...under.map(u=>u.top)):0,bot=Math.min(H-h,lint?lint-.004:H-h),top=y+bot+h;// 4 mm sous le dessus de la baie : pas de scintillement avec la sous-face du mur
 // mur coupé dans cette vue : sa partie haute (au-dessus de la coupe) est montrée en transparence, percée de ses ouvertures
 if(cut&&wt&&!det){const iv=B.ops.map(u=>[Math.max(B.tw0,u.t0),Math.min(B.tw1,u.t1),u]).filter(v=>v[1]>v[0]).sort((p,q)=>p[0]-q[0]),wm=mat('#e9e2d6',{transparent:true,opacity:.35,depthWrite:false});
  const band=(t0,t1,b0,b1)=>{if(t1-t0>.005&&b1>b0+.005)at((t0+t1)/2,y+(b0+b1)/2,t1-t0,b1-b0,wt,wm)};
  let cur=B.tw0;for(const[t0,t1,u]of iv){band(cur,t0,Hc,H);band(Math.max(cur,t0),t1,Math.max(Hc,u.top),H);if(u.sill>Hc)band(Math.max(cur,t0),t1,Hc,u.sill);cur=Math.max(cur,t1)}
  band(cur,B.tw1,Hc,H)}
 // au-dessus d'un trou ou dans un mur, elle déborde un peu des deux faces pour rester visible
 const w=wt?Math.max(beamW(s),wt+.03):beamW(s),m=mat(sel?'#ff5b1f':P.metal?'#55606e':s.p==='bois'?'#a8743f':'#a19c92',{roughness:P.metal?.45:.85,metalness:P.metal?.5:0});
 // dans un mur : bande pleine sur les deux faces (on ne voit que ça d'un IPN encastré) ; seule : profil en I
 if(wt)at(L/2,top-h/2,L,h,wt+.04,m);
 else if(P.metal){const tf=Math.max(.008,h*.075);at(L/2,top-tf/2,L,tf,w,m);at(L/2,top-h+tf/2,L,tf,w,m);at(L/2,top-h/2,L,h-2*tf,Math.max(.006,w*.12),m)}
 else at(L/2,top-h/2,L,h,w,m)}
/** Sol d'une pièce de forme libre : dalle de 16 cm découpée au contour. */
function floorPoly(r,y,m){const P=rpts(r),sh=new THREE.Shape();P.forEach(([x,z],i)=>i?sh.lineTo(x,z):sh.moveTo(x,z));sh.closePath();
 const g=new THREE.ExtrudeGeometry(sh,{depth:.16,bevelEnabled:false});g.rotateX(Math.PI/2);const o=new THREE.Mesh(g,m);o.position.y=y;o.receiveShadow=true;o.userData.room=r.id;G3.grp.add(o)}
/** Finitions d'une pièce : sol texturé sur son contour net, parement sur la face intérieure de ses murs (découpé aux baies). */
function finRoom(r,y,H,ops,floor,ceil){const P=netPts(r);if(P.length<3)return;
 // plafond : à la hauteur sous plafond en chaque point (rampants, dessous de toit, plafond plat posé sous les rampants)
 const C0=finNow(r,'pla'),fc=ceil&&(finMat('pla',C0.k,C0.t)||(S.walk&&finMat('pla','peinture','blanc')));
 const cap=+r.plafH>0?+r.plafH:99,hz=(x,z)=>Math.min(cap,ceilAt(r,x,z));
 if(fc){const pos=[],uv=[],xs=P.map(p=>p[0]),zs=P.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
  const flat=!r.plaf&&!underRoof(r),st=flat?1e9:.25,RG=underRoof(r)?roofGeomC():null,RW=[];
  // fenêtres de toit au-dessus de la pièce : trémie dans le plafond, ébrasement plâtré, cadre intérieur blanc, vitrage (ciel)
  if(RG)for(const w of roofWins()){const B=rwBasis(RG,w);if(!B||!inRoom(r,B.o.x,B.o.z))continue;const{u,v,n}=B,I=B.P.map(p=>p.clone().addScaledVector(n,-.02)),F=I.map(p=>[p.x,p.z]);
   F.sg=Math.sign(F.reduce((a,p,i)=>{const q=F[(i+1)%4];return a+p[0]*q[1]-q[0]*p[1]},0))||1;RW.push(F);
   const RV=mat('#ecebe6',{side:THREE.DoubleSide,roughness:.95}),WF=mat(colHex(rwColIn(w)),{roughness:/^(bois|chene)$/.test(rwColIn(w))?.7:.5}),SKY=new THREE.MeshBasicMaterial({color:0xd6ebf8,side:THREE.DoubleSide});
   for(let e=0;e<4;e++){const a=I[e],b=I[(e+1)%4],ya=y+hz(a.x,a.z)-.005,yb=y+hz(b.x,b.z)-.005;if(a.y-ya<.005&&b.y-yb<.005)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([a.x,ya,a.z,b.x,yb,b.z,b.x,b.y,b.z,a.x,ya,a.z,b.x,b.y,b.z,a.x,a.y,a.z],3));g.computeVertexNormals();const m=new THREE.Mesh(g,RV);m.receiveShadow=true;m.userData.room=r.id;G3.grp.add(m)}
   const W=B.W,H=B.H,fw=.07,c=I.reduce((a,p)=>a.add(p),new THREE.Vector3()).multiplyScalar(.25),q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(u,v,n)),bx=(du,dv,dn,su,sv,sn,m)=>{const o=new THREE.Mesh(geo('box1',()=>new THREE.BoxGeometry(1,1,1)),m);o.quaternion.copy(q);o.scale.set(su,sv,sn);o.position.copy(c).addScaledVector(u,du).addScaledVector(v,dv).addScaledVector(n,dn);o.receiveShadow=true;G3.grp.add(o)};
   bx(-(W-fw)/2,0,-.055,fw,H,.07,WF);bx((W-fw)/2,0,-.055,fw,H,.07,WF);bx(0,-(H-fw)/2,-.055,W,fw,.07,WF);bx(0,(H-fw)/2,-.055,W,fw,.07,WF);
   bx(0,(H/2-fw-.03),-.1,Math.min(.5,W*.45),.035,.03,WF);// barre de manœuvre en haut de l'ouvrant
   if(w.shut==='store')bx(0,H/2-fw-.075,-.075,W-2*fw-.01,.05,.05,mat(colHex(w.colV||'1015'),{roughness:.9}));// store intérieur enroulé
   const s=new THREE.Mesh(geo('plane1',()=>new THREE.PlaneGeometry(1,1)),SKY);s.quaternion.copy(q);s.scale.set(W-2*fw,H-2*fw,1);s.position.copy(c).addScaledVector(n,-.035);G3.grp.add(s)}
  const tri=(A,B,Cc)=>{const n=(B[2]-A[2])*(Cc[0]-A[0])-(B[0]-A[0])*(Cc[2]-A[2]);for(const q of n>0?[A,Cc,B]:[A,B,Cc]){pos.push(q[0],q[1],q[2]);uv.push(q[0]/fc.W,q[2]/fc.H)}};
  // découpe du contour par une cellule [a0, a1] × [b0, b1] (Sutherland-Hodgman)
  const clip=(Q,f)=>{const o=[];for(let i=0;i<Q.length;i++){const a=Q[i],b=Q[(i+1)%Q.length],fa=f(a),fb=f(b);if(fa>=0)o.push(a);if((fa>=0)!==(fb>=0)){const t=fa/(fa-fb);o.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}}return o};
  for(let a0=x0;a0<x1-1e-6;a0+=st)for(let b0=z0;b0<z1-1e-6;b0+=st){const a1=Math.min(x1,a0+st),b1=Math.min(z1,b0+st);let Q=P;
   for(const f of[p=>p[0]-a0,p=>a1-p[0],p=>p[1]-b0,p=>b1-p[1]]){Q=clip(Q,f);if(Q.length<3)break}if(Q.length<3)continue;
   // trémies des fenêtres de toit : la cellule moins chaque ouverture (polygones convexes)
   let parts=[Q];for(const F of RW){const nx=[];for(const q of parts){let rest=q;for(let e=0;e<F.length&&rest.length>2;e++){const a=F[e],b=F[(e+1)%F.length],g=p=>((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))*F.sg;const out=clip(rest,p=>-g(p));if(out.length>2)nx.push(out);rest=clip(rest,g)}}parts=nx}
   for(const q of parts){const T=THREE.ShapeUtils.triangulateShape(q.map(p=>new THREE.Vector2(p[0],p[1])),[]),V=q.map(p=>[p[0],y+hz(p[0],p[1])-.005,p[1]]);for(const[i,j,k]of T)tri(V[i],V[j],V[k])}}
  if(pos.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();const o=new THREE.Mesh(g,fc.m);o.receiveShadow=true;o.castShadow=true;o.userData.room=r.id;G3.grp.add(o)}}
 const S0=finNow(r,'sol'),fs=floor&&(finMat('sol',S0.k,S0.t)||(S.walk&&finMat('sol','beton','')));
 if(fs){const sh=new THREE.Shape();P.forEach(([x,z],i)=>i?sh.lineTo(x,-z):sh.moveTo(x,-z));sh.closePath();const g=new THREE.ShapeGeometry(sh);g.rotateX(-Math.PI/2);const uv=g.getAttribute('uv');for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/fs.W,uv.getY(i)/fs.H);
  const o=new THREE.Mesh(g,fs.m);o.position.y=y+.004;o.receiveShadow=true;o.userData.room=r.id;G3.grp.add(o)}
 const M0=finNow(r,'mur'),fw=finMat('mur',M0.k,M0.t)||(S.walk&&finMat('mur','peinture',''));if(!fw)return;
 const pos=[],uv=[],inP=(x,z)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const[a,b]=P[i],[e,f]=P[j];if((b>z)!==(f>z)&&x<(e-a)*(z-b)/(f-b)+a)c=!c}return c};
 for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.02)continue;const u=[(b[0]-a[0])/L,(b[1]-a[1])/L];let n=[-u[1],u[0]];
  const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;if(!inP(mx+n[0]*.03,mz+n[1]*.03))n=[-n[0],-n[1]];
  const A=[a[0]+n[0]*.004,a[1]+n[1]*.004],ax=Math.abs(u[1])<1e-6?'h':Math.abs(u[0])<1e-6?'v':null,line=ax==='h'?a[1]:a[0];
  // baies du côté : intervalles le long du côté (t de 0 à L), allège et linteau gardés
  const iv=ax?ops.filter(o=>o.dir===ax&&Math.abs((ax==='h'?o.y:o.x)-line)<.2).map(o=>{const c=((ax==='h'?o.x-a[0]:o.y-a[1]))*(ax==='h'?u[0]:u[1]),s0=+o.sill||0;return{s:Math.max(0,c-o.w/2),e:Math.min(L,c+o.w/2),b:s0,top:s0+(+o.h||2),d:Math.min(.5,Math.abs((ax==='h'?o.y:o.x)-line))}}).filter(v=>v.e-v.s>.05).sort((p,q)=>p.s-q.s):[];
  // quadrilatère orienté vers N (le revêtement n'est rendu que de face : son envers ne fait plus de liseré sur les arêtes)
  const quad=(V,UV,N)=>{const e1=[V[1][0]-V[0][0],V[1][1]-V[0][1],V[1][2]-V[0][2]],e2=[V[2][0]-V[0][0],V[2][1]-V[0][1],V[2][2]-V[0][2]],c=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],ord=c[0]*N[0]+c[1]*N[1]+c[2]*N[2]<0?[0,2,1,0,3,2]:[0,1,2,0,2,3];
   for(const k of ord){pos.push(V[k][0],V[k][1],V[k][2]);uv.push(UV[k][0],UV[k][1])}},NW=[n[0],0,n[1]];
  const U=t=>ax==='h'?A[0]+u[0]*t:ax==='v'?A[1]+u[1]*t:t,q=(t0,t1,h0,h1)=>{if(t1-t0<.005||h1-h0<.005)return;const p0=[A[0]+u[0]*t0,A[1]+u[1]*t0],p1=[A[0]+u[0]*t1,A[1]+u[1]*t1],V=[[p0,h0,t0],[p1,h0,t1],[p1,h1,t1],[p0,h1,t0]];
   quad(V.map(([p,h])=>[p[0],y+h,p[1]]),V.map(([,h,t])=>[U(t)/fw.W,h/fw.H]),NW)},
   // jusqu'au plafond (rampants, pignons) quand il est dessiné, sinon jusqu'en haut du mur
   tp=t=>fc?hz(a[0]+u[0]*t,a[1]+u[1]*t):H,
   qT=(t0,t1,h0)=>{if(t1-t0<.005)return;const n=fc?Math.max(1,Math.ceil((t1-t0)/.25)):1;for(let k=0;k<n;k++){const s0=t0+(t1-t0)*k/n,s1=t0+(t1-t0)*(k+1)/n,e0=tp(s0),e1=tp(s1);if(Math.max(e0,e1)-h0<.005)continue;
    const p0=[A[0]+u[0]*s0,A[1]+u[1]*s0],p1=[A[0]+u[0]*s1,A[1]+u[1]*s1],V=[[p0,h0,s0],[p1,h0,s1],[p1,Math.max(h0,e1),s1],[p0,Math.max(h0,e0),s0]];
    quad(V.map(([p,h])=>[p[0],y+h,p[1]]),V.map(([,h,t])=>[U(t)/fw.W,h/fw.H]),NW)}};
  // retours sur le pourtour des baies, du revêtement jusqu'à l'axe de la baie (tableaux enduits comme le mur) : sinon, vu de biais, on aperçoit par cette fente
  // le dos du revêtement ou l'arête du mur (traits clairs ou sombres le long des tableaux et sous les linteaux)
  const rt=(t0,t1,h0,h1,d,N)=>{const B0=[a[0]-n[0]*Math.max(.002,d),a[1]-n[1]*Math.max(.002,d)],A2=[a[0]+n[0]*.006,a[1]+n[1]*.006],P=(t,o)=>[(o?A2:B0)[0]+u[0]*t,(o?A2:B0)[1]+u[1]*t],V=t0===t1?[[P(t0,0),h0],[P(t0,1),h0],[P(t0,1),h1],[P(t0,0),h1]]:[[P(t0,0),h0],[P(t1,0),h0],[P(t1,1),h0],[P(t0,1),h0]];
   const dp=p=>(p[0]-a[0])*n[0]+(p[1]-a[1])*n[1],tq=p=>(p[0]-a[0])*u[0]+(p[1]-a[1])*u[1];
   quad(V.map(([p,h])=>[p[0],y+h,p[1]]),V.map(([p,h])=>t0===t1?[dp(p)/fw.W,h/fw.H]:[tq(p)/fw.W,dp(p)/fw.H]),N)};
  let cur=0;for(const v of iv){if(v.s>cur)qT(cur,v.s,0);const st=Math.max(cur,v.s);if(v.e>st){q(st,v.e,0,Math.min(H,v.b));qT(st,v.e,Math.min(H,v.top))}cur=Math.max(cur,v.e);
   const b0=Math.min(H,v.b),t0=Math.min(H,v.top);if(v.s>.001)rt(v.s,v.s,b0,t0,v.d,[u[0],0,u[1]]);if(v.e<L-.001)rt(v.e,v.e,b0,t0,v.d,[-u[0],0,-u[1]]);if(t0<H-.005)rt(v.s,v.e,t0,t0,v.d,[0,-1,0]);if(b0>.005)rt(v.s,v.e,b0,b0,v.d,[0,1,0])}qT(cur,L,0)}
 if(!pos.length)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 if(!fw.mF){fw.mF=fw.m.clone();fw.mF.side=THREE.FrontSide}
 const o=new THREE.Mesh(g,fw.mF);o.receiveShadow=true;o.userData.room=r.id;G3.grp.add(o)}
/** Pan de mur (ou garde-corps) le long d'un côté quelconque, posé à l'intérieur de la pièce. */
function slab(sd,t,h,y0,yc,m,rid){if(!UBOX){UBOX=new THREE.BoxGeometry(1,1,1);UBOX.userData.keep=1}const ux=(sd.b[0]-sd.a[0])/sd.L,uy=(sd.b[1]-sd.a[1])/sd.L;
 DUM.rotation.set(0,-Math.atan2(uy,ux),0);DUM.scale.set(sd.L,h,t);DUM.position.set((sd.a[0]+sd.b[0])/2+sd.n[0]*t/2,yc,(sd.a[1]+sd.b[1])/2+sd.n[1]*t/2);ibAdd(UBOX,m,null,rid||null,true)}
/** Toiture (roof.ts) : pans à la couleur de la couverture, pignons et acrotères comme les murs, fenêtres de toit. */
/** Texture de couverture dessinée (canvas) : rangs d'ardoises ou de tuiles selon la forme, joints du zinc, nervures du bac acier…
   Renvoie { m (matériau), W, H (taille d'un motif en mètres) }. */
const RTX={};
export function roofTex(k,col){const key=k+col;if(RTX[key])return RTX[key];
 const fam=/^ard/.test(k)?'ard':/^tuilep/.test(k)?'plate':k==='tcanal'?'canal':/^t/.test(k)?'meca':k;
 const D={ard:[.25,.16,4,6],plate:[k==='tuilepg'?.22:.17,k==='tuilepg'?.14:.1,5,8],canal:[.2,.38,5,3],meca:[.22,.34,5,3],zinc:[.5,1,2,1],bac:[.25,1,4,1],chaume:[1,1,1,1],vegetal:[1,1,1,1],membrane:[1,1,1,1]}[fam]||[1,1,1,1];
 const [cw,rh,nc,nr]=D,W=cw*nc,H=rh*nr;
 // couverture calculée pixel par pixel avec son relief (forme des tuiles, recouvrements, tons variés)
 const P=fam==='ard'||fam==='plate'?TX.ecailles(col,fam==='plate',cw,rh,W,H):fam==='canal'||fam==='meca'?TX.ondes(col,fam==='canal',cw,rh,W,H):fam==='zinc'||fam==='bac'?TX.metal(col,fam==='zinc',cw,W,H):fam==='chaume'?TX.chaume(col,W,H):fam==='vegetal'?TX.vegetal(col,W,H):TX.membrane(col,W,H);
 return RTX[key]={m:TX.texMat(P,fam==='membrane'?.5:3,{roughness:fam==='zinc'||fam==='bac'?.45:.88,metalness:fam==='zinc'?.25:fam==='bac'?.15:0}),W,H}}
/** Cylindre posé entre deux points (gouttière, faîtage). */
function cyl(a,b,r,m){const v=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),L=v.length();if(L<.05)return;const o=new THREE.Mesh(geo('cyl12',()=>new THREE.CylinderGeometry(1,1,1,12)),m);o.scale.set(r,L,r);o.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());o.castShadow=true;G3.grp.add(o)}
function roof3(G){G3.rdg=new Set();const cm=mat(matCol(roofMat(),roofTei()),{side:THREE.DoubleSide}),wm=mat('#efe7da',{side:THREE.DoubleSide}),em=mat('#2c3038',{side:THREE.DoubleSide}),gm=mat('#33414f',{roughness:.25,metalness:.2}),fm=mat('#e8e4dc');
 for(const f of G.faces){const pos=[];for(let i=1;i<f.P.length-1;i++)for(const p of[f.P[0],f.P[i],f.P[i+1]])pos.push(p[0],p[2],p[1]);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();let pm=null;
  if(f.k==='pan'&&f.U&&f.D&&f.e0){const tx=roofTex(f.mk||roofMat(),f.col||matCol(roofMat(),roofTei())),sl=Math.sqrt(1+(f.t||0)**2),uv=[];for(let i=0;i<pos.length;i+=3){const dx=pos[i]-f.e0[0],dy=pos[i+2]-f.e0[1];uv.push((dx*f.U[0]+dy*f.U[1])/tx.W,(dx*f.D[0]+dy*f.D[1])*sl/tx.H)}g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));pm=tx.m;
   // gouttière le long de l'égout, faîtage en haut (pente seulement)
   if(f.t>.05){const vv=f.P.map(p=>(p[0]-f.e0[0])*f.D[0]+(p[1]-f.e0[1])*f.D[1]),lo=Math.min(...vv),hi=Math.max(...vv),E=f.P.filter((p,i)=>vv[i]<lo+.01),R=f.P.filter((p,i)=>vv[i]>hi-.01),srt=L=>L.slice().sort((a,b)=>((a[0]-b[0])*f.U[0]+(a[1]-b[1])*f.U[1])),zg=mat('#9aa1a6',{roughness:.35,metalness:.4});
    if(E.length>1){const e=srt(E),a=e[0],b=e[e.length-1];cyl([a[0]-f.D[0]*.06,a[2]-.07,a[1]-f.D[1]*.06],[b[0]-f.D[0]*.06,b[2]-.07,b[1]-f.D[1]*.06],.06,zg)}
    if(R.length>1){const r=srt(R),a=r[0],b=r[r.length-1],k=[a,b].map(p=>p.map(v=>Math.round(v*100)).join()).sort().join('|');G3.rdg=G3.rdg||new Set();if(!G3.rdg.has(k)){G3.rdg.add(k);cyl([a[0],a[2]+.02,a[1]],[b[0],b[2]+.02,b[1]],.075,mat('#'+new THREE.Color(f.col||matCol(roofMat(),roofTei())).multiplyScalar(.8).getHexString(),{roughness:.85}))}}}}
  // pignons et murs sous le toit : même finition que les façades
  if(f.k!=='pan'&&f.k!=='edge'){const F=facNow(),tx=facTex(F.k,F.t),nr=g.getAttribute('normal'),uv=[];for(let i=0;i<pos.length;i+=3){const ax=Math.abs(nr.getX(i/3))>Math.abs(nr.getZ(i/3));uv.push((ax?pos[i+2]:pos[i])/tx.W,pos[i+1]/tx.H)}g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));pm=tx.m}
  const o=new THREE.Mesh(g,pm||(f.k==='pan'?(f.col?mat(f.col,{side:THREE.DoubleSide}):cm):f.k==='edge'?em:wm));o.castShadow=true;o.receiveShadow=true;G3.grp.add(o);
  if(f.k==='pan'){const lp=[];f.P.forEach((p,i)=>{const q=f.P[(i+1)%f.P.length];lp.push(p[0],p[2]+.01,p[1],q[0],q[2]+.01,q[1])});const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(lp,3));G3.grp.add(new THREE.LineSegments(lg,G3.rl||(G3.rl=new THREE.LineBasicMaterial({color:0x1b1e24}))))}}
 // fenêtres de toit : raccord d'étanchéité, cadre en saillie (profilés alu gris), vitrage en retrait avec son ouvrant
 for(const w of roofWins()){const B=rwBasis(G,w);if(!B)continue;const{o,u,v,n,W,H}=B;
  const ob=(du,dv,dn,su,sv,sn,m,sh=true)=>{const b=new THREE.Mesh(geo('box1',()=>new THREE.BoxGeometry(1,1,1)),m);b.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u,v,n));b.scale.set(su,sv,sn);b.position.copy(o).addScaledVector(u,du).addScaledVector(v,dv).addScaledVector(n,dn);b.castShadow=sh;b.receiveShadow=true;G3.grp.add(b)};
  const ce=colHex(rwColOut(w)),AL=mat(ce,{roughness:.45,metalness:.35}),RC=mat('#'+new THREE.Color(ce).multiplyScalar(1.12).getHexString(),{roughness:.55,metalness:.3}),VI=mat('#41596c',{roughness:.05,metalness:.6}),f=.075,d=.1;
  // raccord (plus large en bas : bavette)
  ob(0,-.03,.018,W+.16,H+.22,.025,RC);
  // dormant + ouvrant : quatre profilés, le haut un peu plus épais (capot)
  ob(-(W-f)/2,0,d/2,f,H,d,AL);ob((W-f)/2,0,d/2,f,H,d,AL);ob(0,-(H-f)/2,d/2,W,f,d,AL);ob(0,(H-f*1.3)/2,d/2+.008,W+.02,f*1.3,d+.016,AL);
  // vitrage en retrait et parclose de l'ouvrant
  ob(0,0,d*.62,W-2*f,H-2*f,.012,VI,false);
  const g=.022;ob(-(W/2-f-g/2),0,d*.7,g,H-2*f,.018,AL);ob(W/2-f-g/2,0,d*.7,g,H-2*f,.018,AL);ob(0,-(H/2-f-g/2),d*.7,W-2*f,g,.018,AL);ob(0,H/2-f-g/2,d*.7,W-2*f,g,.018,AL);
  // volet roulant / store pare-soleil extérieur : coffre en haut de la fenêtre
  if(w.shut==='roulant'||w.shut==='pare'){const VM=mat(colHex(w.colV||rwColOut(w)),{roughness:.5,metalness:.3}),ch=w.shut==='roulant'?.15:.08;ob(0,H/2+ch/2-.01,d/2+.02,W+.04,ch,d+.05,VM);ob(-(W/2+.012),0,d*.72,.02,H,.03,VM);ob(W/2+.012,0,d*.72,.02,H,.03,VM)}}}
/** Repère d'une fenêtre de toit (coordonnées 3D) : centre sur la couverture, u en travers, v dans la pente (vers le haut), n normale. */
export function rwBasis(G,w){const c=winCorners(G,w);if(!c)return null;const P=c.map(p=>new THREE.Vector3(p[0],p[2],p[1])),o=P.reduce((a,p)=>a.add(p),new THREE.Vector3()).multiplyScalar(.25);
 const u=P[1].clone().sub(P[0]),v=P[3].clone().sub(P[0]),W=u.length(),H=v.length();u.normalize();v.normalize();const n=u.clone().cross(v).normalize();if(n.y<0){n.negate();u.negate()}
 o.addScaledVector(n,-.02);return{o,u,v,n,W,H,P}}
/** Peau de façade : quadrilatères sur la face extérieure, découpés aux ouvertures comme le mur (wallRun). */
function skinRun(SK,dir,line,a0,a1,H,y,pl,ops){
 const iv=ops.filter(o=>o.dir===dir&&Math.abs((dir==='h'?o.y:o.x)-line)<.2).map(o=>{const c=dir==='h'?o.x:o.y,b=+o.sill||0;return{s:Math.max(a0,c-o.w/2),e:Math.min(a1,c+o.w/2),b,top:b+(+o.h||2)}}).filter(v=>v.e-v.s>.05).sort((p,q)=>p.s-q.s);
 const q=(s,e,b0,b1)=>{if(e-s<.01||b1-b0<.01)return;SK.push({dir,pl,s,e,y0:y+b0,y1:y+b1})};
 let cur=a0;for(const v of iv){if(v.s>cur)q(cur,v.s,0,H);const st=Math.max(cur,v.s);if(v.e>st){q(st,v.e,0,Math.min(H,v.b));q(st,v.e,Math.min(H,v.top),H)}cur=Math.max(cur,v.e)}
 q(cur,a1,0,H)}
function skinMesh(SK){const F=facNow(),tx=facTex(F.k,F.t),pos=[],uv=[];
 for(const r of SK){const P=r.dir==='h'?[[r.s,r.y0,r.pl],[r.e,r.y0,r.pl],[r.e,r.y1,r.pl],[r.s,r.y1,r.pl]]:[[r.pl,r.y0,r.s],[r.pl,r.y0,r.e],[r.pl,r.y1,r.e],[r.pl,r.y1,r.s]],U=[[r.s,r.y0],[r.e,r.y0],[r.e,r.y1],[r.s,r.y1]];
  for(const i of[0,1,2,0,2,3]){pos.push(...P[i]);uv.push(U[i][0]/tx.W,U[i][1]/tx.H)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 const o=new THREE.Mesh(g,tx.m);o.receiveShadow=true;G3.grp.add(o)}
let roofInit=false;
/** Reconstruit la maquette ; le toit y est vérifié une seule fois (roofOnce). */
export function build3(fit){return roofOnce(()=>buildAll(fit))}
function buildAll(fit){
 // Première 3D sans toiture dessinée : toit masqué, on voit les pièces (audit passe 2, N20) ; le bouton Toit le remet
 if(!roofInit){roofInit=true;if(!roofDrawn()&&S.roof){S.roof=false;queueMicrotask(()=>import('./tools').then(m=>m.toolsUI()))}}
 if(!G3.r||S.mode!=='3d')return;
 stop3();const was=SEEN3,pos=G3.cam.position.clone(),tgt=G3.ctl.target.clone();
 IB.clear();while(G3.grp.children.length){const c=G3.grp.children.pop();c.traverse(o=>{if(o.isInstancedMesh)o.dispose();else if(o.geometry&&!o.geometry.userData.keep)o.geometry.dispose()})}
 shadows3();
 const E=elevs(),L=levels(),V=visLevels();if(!Object.keys(C.rooms).length&&!Object.keys(C.walls||{}).length){render3();return}
 // vue éclatée : avec tous les niveaux (ou plusieurs), les étages s'écartent ; sur un seul niveau, elle montre les détails
 const top=V[V.length-1],det=S.detail&&!N3()&&v3set().length>0,stack=S.explode&&v3set().length!==1,gap=stack?3.4:0;
 const xr=N3(),tr={transparent:true,opacity:.07,depthWrite:false},capM=mat('#2f3239',xr?tr:{}),wallM=mat('#f2ede4',xr?tr:{}),sel=S.sel,Y={},HH={};
 const bb={x0:1e9,z0:1e9,x1:-1e9,z1:-1e9,y0:1e9,y1:-1e9};
 V.forEach((l,i)=>{const y=E[l.id]+i*gap,cut=!xr&&(S.explode||(v3set().length&&l.id===top.id)),H=cut?1.05:(!S.explode&&!v3set().length?atticH(l)??(+l.h||2.5):(+l.h||2.5)),HF=+l.h||2.5,ghost=det&&cut?[1,2,3,4,5,6].map(()=>mat('#e9e2d6',{transparent:true,opacity:.3,depthWrite:false})):null;Y[l.id]=y;HH[l.id]=+l.h||2.5;
  const TW=wallsOf(l.id),covered=sd=>TW.some(w=>segDist(sd.a,w.a,w.b)<.03&&segDist(sd.b,w.a,w.b)<.03);
  for(const r of roomsOf(l.id)){const cx=r.x+r.w/2,cz=r.y+r.d/2,t=.12,PY=isPoly(r),fm=xr?mat(r.id===sel?'#ff5b1f':'#c9c2b4',{transparent:true,opacity:r.id===sel?.5:.3,depthWrite:false}):S.walk?mat('#8f8c87',{roughness:.9}):mat(r.id===sel?'#ff5b1f':roomColor(r));// visite : dalle neutre (pas de couleur de pièce aux seuils)
   if(PY)floorPoly(r,y,fm);else box(r.w,.16,r.d,fm,cx,y-.08,cz,r.id);
   if(!xr&&S.color!=='type'&&!S.walk)roomMark(r,y);
   if(!xr&&(S.color!=='type'||S.walk)&&r.type!=='exterieur')finRoom(r,y,H,opens(l.id),r.id!==sel||!!S.walk,!cut);
   if(r.type!=='exterieur'){const wm=[wallM,wallM,cut?capM:wallM,wallM,wallM,wallM],OP=opens(l.id);
   }
   else{const gm=mat('#ffffff',{transparent:true,opacity:.4});for(const sd of rsides(r))slab(sd,.06,.9,y,y+.45,gm,r.id)}
   for(const[px,pz]of rpts(r)){bb.x0=Math.min(bb.x0,px);bb.z0=Math.min(bb.z0,pz);bb.x1=Math.max(bb.x1,px);bb.z1=Math.max(bb.z1,pz)}bb.y0=Math.min(bb.y0,y);bb.y1=Math.max(bb.y1,y+H)}
  // murs dans leur épaisseur réelle (thick.ts) : façades vers l'extérieur, murs intérieurs centrés
  {const WM=wallModel(l.id),wmA=[wallM,wallM,cut?capM:wallM,wallM,wallM,wallM],OPl=opens(l.id);
   // les façades montent jusqu'au niveau du dessus : l'épaisseur du plancher est habillée (sinon une bande claire et le bord des sols entre deux étages)
   const nl=V[i+1],ext=nl&&!cut&&!xr?Math.max(0,Math.min(.3,E[nl.id]+(i+1)*gap-(y+H))):0;
   const SK=[],put3=(a,b,u,t,c,q,rid,fac)=>{// c : décalage du milieu du mur le long de la normale extérieure ; q : points d'emprise
    const m=[u[1],-u[0]],ax=Math.abs(u[1])<1e-6?'h':Math.abs(u[0])<1e-6?'v':null;
    if(ax){const k=ax==='h'?0:1,vs=q.map(p=>p[k]),a0=Math.min(...vs),a1=Math.max(...vs),line=ax==='h'?a[1]:a[0],off=line+(ax==='h'?m[1]:m[0])*c;
     const HX=fac?H+ext:H;wallRun(ax,line,a0,a1,HX,y,off,wmA,rid,OPl,0,t);if(fac&&!xr)skinRun(SK,ax,line,a0,a1,HX,y,off+(ax==='h'?m[1]:m[0])*(t/2+.006),OPl);if(ghost)wallRun(ax,line,a0,a1,HF,y,off,ghost,rid,OPl,H,t)}
    else{const A=[a[0]+m[0]*c,a[1]+m[1]*c],B=[b[0]+m[0]*c,b[1]+m[1]*c],sd={a:A,b:B,L:Math.hypot(B[0]-A[0],B[1]-A[1]),n:[0,0]};if(sd.L<.01)return;const HX=fac?H+ext:H;slab(sd,t,HX,y,y+HX/2,wmA,rid);if(ghost)slab(sd,t,HF-H,y,y+H+(HF-H)/2,ghost,rid)}};
   for(const s of WM.fac)if(!s.w)put3(s.a,s.b,s.u,s.o1-s.o0,(s.o0+s.o1)/2,s.q,s.rid,1);
   if(SK.length)skinMesh(SK);
   for(const s of WM.inner){const e=s.t/2;put3(s.a,s.b,s.u,s.t,0,[[s.a[0]-s.u[0]*e,s.a[1]-s.u[1]*e],[s.b[0]+s.u[0]*e,s.b[1]+s.u[1]*e]],s.rid)}
   for(const p of WM.outer){bb.x0=Math.min(bb.x0,p[0]);bb.z0=Math.min(bb.z0,p[1]);bb.x1=Math.max(bb.x1,p[0]);bb.z1=Math.max(bb.z1,p[1])}}
  walls3(l.id,y,H,cut,xr,tr,capM,wallM,bb);if(ghost)walls3(l.id,y,HF,false,xr,tr,capM,ghost[0],bb,H);
  // vue simple d'un niveau coupé : ni ouvertures ni structure ; vue détaillée : tout, à pleine hauteur
  const simple=cut&&v3set().length&&!det;
  if(!xr)for(const it of itemsOf(l.id))isStair(it)?stairs3(it,y):simple?0:struct3(it,y,det?HF:H,HF,wallM,det);
  if(!xr&&!simple)for(const o of opens(l.id))if(roomsOf(l.id).some(r=>r.type!=='exterieur'&&onWall(o,r))||wallUnder(o)){const ob=opBand(o);opMesh(ob?ob.o:o,y,det?HF:H,det,ob)}
 });
 if(N3())toolsUI();G3.segs=[];{const F=foc3(),Fe=F&&(F.k==='circ'||F.k==='edev')?F:F?{k:'none'}:null,Fp=F&&(F.k==='pt'||F.k==='pdev')?F:F?{k:'none',ids:new Set()}:null;if(S.n3.e)elec3(Y,HH,Fe);if(S.n3.p)plomb3(Y,HH,Fp)}
 ibFlush();
 if(bb.x0>bb.x1){render3();return}
 const g=L.find(l=>l.ground);
 G3.dl.castShadow=!xr;
 // pas de gazon si un niveau enterré est affiché : il le cacherait
 if(!stack&&!xr&&g&&V.includes(g)&&!(v3set().length&&V.some(l=>l.o<g.o))){const pl=new THREE.Mesh(new THREE.CircleGeometry(Math.max(bb.x1-bb.x0,bb.z1-bb.z0)*.95+2,64),mat('#86b06a'));pl.rotation.x=-Math.PI/2;pl.position.set((bb.x0+bb.x1)/2,-.17,(bb.z0+bb.z1)/2);pl.receiveShadow=true;G3.grp.add(pl)}
 if(!v3set().length&&!S.explode&&S.roof&&!xr&&top){const G=roofGeom();if(G){roof3(G);bb.y1=Math.max(bb.y1,G.top)}}
 const cx=(bb.x0+bb.x1)/2,cz=(bb.z0+bb.z1)/2,cy=(bb.y0+bb.y1)/2;
 G3.dl.target.position.set(cx,0,cz);G3.dl.position.set(cx-14,26,cz+18);
 // cadre des ombres serré sur la maison vue depuis le soleil (son ombre au sol tombe dans la même projection) :
 // plus de pixels d'ombre par mètre, donc plus de crénelage sous les appuis et les volets
 {const L=G3.dl,o=new THREE.OrthographicCamera();o.position.copy(L.position);o.lookAt(L.target.position);o.updateMatrixWorld();const M=o.matrixWorld.clone().invert();
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z0=1e9,z1=-1e9;
  for(const x of[bb.x0,bb.x1])for(const y of[Math.min(0,bb.y0),bb.y1])for(const z of[bb.z0,bb.z1]){const v=new THREE.Vector3(x,y,z).applyMatrix4(M);x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);y0=Math.min(y0,v.y);y1=Math.max(y1,v.y);z0=Math.min(z0,v.z);z1=Math.max(z1,v.z)}
  const c=L.shadow.camera,m=.6;Object.assign(c,{left:x0-m,right:x1+m,top:y1+m,bottom:y0-m,near:Math.max(.1,-z1-2),far:-z0+2});c.updateProjectionMatrix()}
 if(fit||!G3.fitted){const el3=$('#three'),Hs=el3.clientHeight||600,Ws=el3.clientWidth||800;
    G3.ctl.target.set(cx,cy,cz);const az=-Math.PI/4,el=.6,D=60;G3.cam.position.set(cx+D*Math.cos(el)*Math.sin(az),cy+D*Math.sin(el),cz+D*Math.cos(el)*Math.cos(az));G3.cam.lookAt(cx,cy,cz);G3.cam.updateMatrixWorld();
  // cadrage : on projette les 8 coins de la maison dans l'axe de la caméra, pour remplir la vue quelle que soit sa forme
  const M=G3.cam.matrixWorldInverse,c0=new THREE.Vector3(cx,cy,cz).applyMatrix4(M);let hx=0,hy=0;
  for(const x of[bb.x0,bb.x1])for(const y of[bb.y0,bb.y1])for(const z of[bb.z0,bb.z1]){const v=new THREE.Vector3(x,y,z).applyMatrix4(M);hx=Math.max(hx,Math.abs(v.x-c0.x));hy=Math.max(hy,Math.abs(v.y-c0.y))}
  const ui=Hs/Math.max(200,Hs-Math.min(170,Hs*.22));G3.s=Math.max(hy,hx*Hs/Ws,2)*1.1*ui;size3();
  // perspective : la maison (rayon R autour du centre) tient dans le champ ; on recule d'autant
  const Rr=Math.hypot(bb.x1-bb.x0,bb.y1-bb.y0,bb.z1-bb.z0)/2,Dp=G3.s/TAN+Rr*.5,dv=G3.cam.position.clone().sub(G3.ctl.target).normalize();
  G3.cam.position.copy(G3.ctl.target).add(dv.multiplyScalar(Dp));G3.ctl.minDistance=Math.max(2,Dp*.12);G3.ctl.maxDistance=Dp*3;G3.cam.updateProjectionMatrix();G3.ctl.update();G3.fitted=1}
 // étages écartés ou réunis, autres niveaux affichés : la vue s'y rend en douceur (audit passe 4, Q55)
 if(!G3.hold&&!S.walk){const ids=V.map(l=>l.id).join();SEEN3={ids,gap,xr,ex:S.explode};
  if(fit&&was&&!calm()&&(was.ids!==ids||was.gap!==gap||was.ex!==S.explode)){play3(G3,{pos,tgt},V.map(l=>Y[l.id]),was.ids===ids&&!xr&&!was.xr?was.gap-gap:0,render3,shadows3);return}}
 render3();
}
let SEEN3=null;// dernière vue d'ensemble affichée
/** Vue de dessus : caméra à la verticale, nord en haut comme sur le plan (pas de perspective : un carré reste carré). */
export function render3(){if(!G3.r||S.mode!=='3d'||G3.hold)return;faceMarks();markShadows();G3.r.render(G3.sc,G3.cam);labels3();REST.f?.()}
/** Prévenu après chaque image : la visite se prépare quand la 3D ne bouge plus (walk.ts). G3.hold : construire sans dessiner. */
export const REST={f:null};
/** Les ombres seront recalculées à la prochaine image. */
export function shadows3(){if(G3.r)G3.r.shadowMap.needsUpdate=true}
/** Les panneaux et fanions tournent avec la caméra, donc leur ombre aussi : elle est remise à jour une fois, quand la vue s'arrête. */
let markT=0;
function markShadows(){clearTimeout(markT);const M=G3.marks||[];
 if(G3.r.shadowMap.needsUpdate||G3.r.shadowMap.autoUpdate){for(const g of M)g.userData.sh=g.rotation.y;return}
 if(M.some(g=>Math.abs(g.rotation.y-g.userData.sh)>1e-4))markT=setTimeout(()=>{shadows3();render3()},180)}
export function labels3(){
 const bx=$('#labels');if(S.mode!=='3d'||!G3.r||S.walk){bx.innerHTML='';return}
 const E=elevs(),V=visLevels(),W=bx.clientWidth,H=bx.clientHeight;let show=[];
 const det=S.detail&&!N3()&&v3set().length>0,stack=S.explode&&v3set().length!==1;
 if(N3())show=V;else if(det)show=V;else if(stack){const sl=S.sel&&C.rooms[S.sel]?C.levels[C.rooms[S.sel].lvl]:null;show=sl?[sl]:[]}else if(v3set().length)show=[V[V.length-1]];
 let o='';const gap=stack?3.4:0,cand=[];
 V.forEach((l,i)=>{if(!show.includes(l))return;for(const r of roomsOf(l.id)){if(area(r)<1.5&&r.id!==S.sel)continue;
  const mk=!N3()&&S.color!=='type'&&MARK[roomCat(r)],lp=rlabel(r),v=new THREE.Vector3(lp[0],E[l.id]+i*gap+(mk?Math.max(.55,Math.min(1.1,rroom(r)*1.1))*1.05+.3:.3),lp[1]).project(G3.cam);const x=(v.x+1)/2*W,y=(1-v.y)/2*H;if(x<0||y<0||x>W||y>H)continue;
  cand.push({r,x,y,pr:(r.id===S.sel?1e6:0)+area(r)})}});
 const placed=[],small=W<520;cand.sort((a,b)=>b.pr-a.pr);
 for(const c of cand){const st=small||N3()?'':roomWork(c.r),bw=Math.max(c.r.n.length*7.6,st.length*6.6)+22,bh=small||N3()?26:40,bx={x0:c.x-bw/2,x1:c.x+bw/2,y0:c.y-bh/2,y1:c.y+bh/2};
  if(c.r.id!==S.sel&&placed.some(p=>p.x0<bx.x1+4&&bx.x0<p.x1+4&&p.y0<bx.y1+3&&bx.y0<p.y1+3))continue;placed.push(bx);
  o+=`<button class="lab${c.r.id===S.sel?' on':''}" data-lab="${esc(c.r.id)}" style="left:${c.x}px;top:${c.y}px"><b>${esc(c.r.n)}</b>${esc(st)}</button>`}
 bx.innerHTML=o;bx.classList.toggle('ghost',N3());
}
export function selectRoom(id){if(!C.rooms[id])return;S.sel=id;S.selO=null;S.v={k:'room',id};if(S.mode==='plan'&&C.rooms[id].lvl!==S.lvl){S.lvl=C.rooms[id].lvl;toolsUI()}
 if(S.mode==='3d')build3();else drawPlan();sheet();$('#sheet').scrollTop=0}

export function init(){
$('#labels').addEventListener('click',e=>{const b=e.target.closest('[data-lab]');if(b)selectRoom(b.dataset.lab)});
}
