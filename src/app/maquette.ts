// @ts-nocheck
/* Maquette 3D : murs, sols, toiture, ouvertures, réseaux et repères, construits d'après la maison.
   Sorti de scene3d.ts (audit passe 4, Q48) pour n'être téléchargé qu'avec three.js, dans le même morceau (trois-lib.ts) :
   ne pas l'importer ailleurs, sinon la 3D revient dans le démarrage. scene3d.ts garde la vue : caméra, gestes, étiquettes. */
import * as THREE from 'three';
import { roomCat, roomLate, roomInfo } from './derive';
import { isStair, itemsOf, stairOf, stairsOf } from './items';
import { PROF, beamW, beamWall } from './struct';
import { EK, cdevs, circs, devs, tab, ucol } from './elec';
import { colHex, onWall, opens } from './openings';
import { opMesh } from './ouvertures-3d';
import { volume } from './murs-3d';
import { pl } from './panels';
import { calm } from './plan';
import { PK, ROT, pBack, pCalc, pNear, pdevs, plive } from './plomb';
import { $, C, S, elevs, inRoom, isPoly, levels, rlabel, roomsOf, rpts, rroom, rsides } from './state';
import { netPts, opBand, wallModel } from './thick';
import { finMat, finNow, finColor } from './finish';
import { ceilAt } from './plafond';
import { facNow, facTex } from './facade';
import { toolsUI } from './tools';
import { corps, wallUnder } from './walls';
import { V } from './vars';
import { play3, stop3 } from './move3';
import * as TX from './tex';
import { couvrir, rives, faitage, cuit, repere, reflet, TUILE } from './couverture';
export { echantillonReel, fermerAtelier } from './couverture';
import { pan, relief, vider } from './toit-relief';
/** Prépare le motif d'une couverture, pour la visite. */
export const motifToit=(k,col)=>{if(TUILE[k])cuit(k,col)};
export { relief, rythme } from './toit-relief';
import { duRendu, oublier } from './rendu-3d';
export { oublier };
import { objet, poser, verser, fil } from './objets-3d';
import { basPan, contourMaison } from './toit-contour';
import { underRoof, roofGeomC, rwColIn, rwColOut } from './roof';
import { atticH, baseZ, matCol, porteur, roofGeom, roofMat, roofTei, roofWins, winCorners } from './roof';
import { CND, FOV, G3, MAT, N3, PCOL, cTopo, foc3, render3, shadows3, size3, v3set, visLevels, repere3, viser3, MARK, markFace } from './scene3d';

const TAN=Math.tan(FOV*Math.PI/360);
export function mat(c,o={}){const k=c+JSON.stringify(o);return MAT[k]||(MAT[k]=new THREE.MeshStandardMaterial({color:c,roughness:.92,metalness:0,...o}))}
const IB=new Map(),DUM=new THREE.Object3D();
// Murs, sols, marches : une boîte unité partagée, instanciée par matériau (voir ibFlush).
let UBOX=null;
/** Boîte tournée autour de la verticale (ry en radians), instanciée comme box(). */
export function rbox(w,h,d,m,x,y,z,ry){if(!UBOX){UBOX=new THREE.BoxGeometry(1,1,1);UBOX.userData.keep=1}
 DUM.rotation.set(0,ry,0);DUM.scale.set(Math.max(.005,w),Math.max(.005,h),Math.max(.005,d));DUM.position.set(x,y,z);ibAdd(UBOX,m,null,null,true);DUM.rotation.set(0,0,0)}
export { G3 };
/** Boîte inclinée (rx, rz) : lames de persienne, écharpes de volet. */
export function biais(w,h,d,m,x,y,z,rx,rz){if(!UBOX){UBOX=new THREE.BoxGeometry(1,1,1);UBOX.userData.keep=1}DUM.rotation.set(rx,0,rz);DUM.scale.set(w,h,d);DUM.position.set(x,y,z);ibAdd(UBOX,m,null,null,true);DUM.rotation.set(0,0,0)}
export function box(w,h,d,m,x,y,z,room){if(!UBOX){UBOX=new THREE.BoxGeometry(1,1,1);UBOX.userData.keep=1}
 DUM.rotation.set(0,0,0);DUM.scale.set(Math.max(.01,w),Math.max(.01,h),Math.max(.01,d));DUM.position.set(x,y,z);ibAdd(UBOX,m,null,room||null,true)}
/** Murs d'un niveau, d'un seul volume (murs-3d.ts). wallM : matériau ; capM : dessus de la coupe ; peau : façades avec leur finition. */
function murs3(lid,y,H,o,wallM,capM,peau){const{V,T,S:SE}=volume(lid,H,{...o,seul:wallM.transparent}),F=facNow(),tx=peau?facTex(F.k,F.t):null,L=new Map();
 const go=(m,P,U,rid)=>{let g=L.get(m);if(!g)L.set(m,g={pos:[],uv:[],R:[]});for(let i=1;i<P.length-1;i++){for(const k of[0,i,i+1]){g.pos.push(...P[k]);g.uv.push(...U[k])}g.R.push(rid)}};
 for(const{a,b,z0,z1,fac,rid}of V){const sk=fac&&tx,W=sk?tx.W:1,h=sk?tx.H:1,l=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l;
  // motif calé sur la maison (x ou z), pour qu'il continue d'un mur à l'autre ; le long du mur s'il est en biais
  const at=p=>(Math.abs(uz)<1e-6?p[0]:Math.abs(ux)<1e-6?p[1]:p[0]*ux+p[1]*uz)/W,Q=[[b,z0],[a,z0],[a,z1],[b,z1]];
  go(sk?tx.m:wallM,Q.map(([p,z])=>[p[0],y+z,p[1]]),Q.map(([p,z])=>[at(p),(y+z)/h]),rid)}
 for(const{q,z,up,rid}of T){const Q=up?q.slice().reverse():q;go(up?capM:wallM,Q.map(p=>[p[0],y+z,p[1]]),Q,rid)}
 // sol dans l'épaisseur des murs, sous les portes et les passages : sinon on voit le terrain entre deux pièces
 if(peau){const m=mat('#8f8c87',{roughness:.9}),h=y-.004,b=y-.16;for(const q of SE){go(m,q.slice().reverse().map(p=>[p[0],h,p[1]]),q,null);q.forEach((p,i)=>{const n=q[(i+1)%q.length],Q=[[n,b],[p,b],[p,h],[n,h]];go(m,Q.map(([p,z])=>[p[0],z,p[1]]),Q.map(([p,z])=>[p[0],z]),null)})}}
 for(const[m,{pos,uv,R}]of L){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  const w=new THREE.Mesh(g,m);w.castShadow=!m.transparent;w.receiveShadow=true;w.userData.tri=R;w.userData.murs=1;G3.grp.add(w)}}

const DIM={transparent:true,opacity:.07,depthWrite:false};
let UG=null;export function ug(){if(!UG){UG={c:new THREE.CylinderGeometry(1,1,1,14),s:new THREE.SphereGeometry(1,12,8)};UG.c.userData.keep=1;UG.s.userData.keep=1;
 const cv=document.createElement('canvas');cv.width=64;cv.height=4;const x=cv.getContext('2d');for(let i=0;i<4;i++){x.fillStyle=i%2?'#f2d024':'#2e9d3a';x.fillRect(i*16,0,16,4)}
 UG.gy=new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(cv),roughness:.5})}return UG}
const cmat=k=>k==='T'?ug().gy:mat(CND[k][1],{roughness:.5});
function m3(geo,m,x,y,z,par){const g=new THREE.Mesh(geo,m);g.position.set(x,y,z);g.castShadow=true;g.receiveShadow=true;(par||G3.grp).add(g);return g}
// découpe un tracé en tronçons d'équerre (x, puis z, puis y)
function axPts(P){const o=[P[0].slice()];for(let i=1;i<P.length;i++){let a=o[o.length-1];for(const k of[0,2,1]){if(Math.abs(a[k]-P[i][k])<.004)continue;a=a.slice();a[k]=P[i][k];o.push(a)}}return o}
const axOf=(a,b)=>Math.abs(a[0]-b[0])>.001?0:Math.abs(a[2]-b[2])>.001?2:1;
// Performances : les tronçons (câbles, tuyaux, coudes) d'un même matériau sont regroupés
// en un seul objet instancié (InstancedMesh) : quelques appels de dessin au lieu de milliers d'objets.
function ibAdd(geo,m,net,room,sh){const k=geo.uuid+(Array.isArray(m)?m.map(x=>x.uuid).join():m.uuid);let b=IB.get(k);if(!b){b={geo,m,mx:[],nets:[],rooms:[],sh:!!sh};IB.set(k,b)}DUM.updateMatrix();b.mx.push(DUM.matrix.clone());b.nets.push(net||null);b.rooms.push(room||null)}
function ibFlush(){for(const b of IB.values()){const im=new THREE.InstancedMesh(b.geo,b.m,b.mx.length);b.mx.forEach((x,i)=>im.setMatrixAt(i,x));im.instanceMatrix.needsUpdate=true;im.computeBoundingSphere();im.userData.nets=b.nets;im.userData.rooms=b.rooms;im.receiveShadow=b.sh;im.castShadow=b.sh&&!(!Array.isArray(b.m)&&b.m.transparent);/* vitrages, garde-corps vitrés : le soleil passe */G3.grp.add(im)}IB.clear()}
function rod(a,b,r,m,net){const k=axOf(a,b),L=Math.abs(a[k]-b[k]);if(L<.002)return;DUM.rotation.set(k===2?Math.PI/2:0,0,k===0?Math.PI/2:0);DUM.scale.set(r,L,r);
 DUM.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);ibAdd(ug().c,m,net)}
function knot(p,r,m){DUM.rotation.set(0,0,0);DUM.scale.setScalar(r);DUM.position.set(p[0],p[1],p[2]);ibAdd(ug().s,m,null)}
function tube(P,r,m,net){const Q=axPts(P);for(let i=1;i<Q.length;i++){rod(Q[i-1],Q[i],r,m,net);if(net)G3.segs.push({a:Q[i-1],b:Q[i],net})}for(let i=1;i<Q.length-1;i++)knot(Q[i],r,m)}
// câble électrique : gaine à la couleur du circuit ; conducteurs visibles quand le circuit est sélectionné ou « Phase / neutre / terre » activé
function cable(P,cd,col,foc,dim,net){const Q=axPts(P);
 if(dim){tube(Q,.02,mat(col,DIM),net);return}
 if(!cd||(!foc&&!S.pnt)){tube(Q,cd?.024:.016,mat(cd?col:'#7f8c8d',{roughness:.6}),net);return}
 const n=cd.length,rr=foc?.022:.013,cr=foc?.011:.0065;
 for(let i=1;i<Q.length;i++){const a=Q[i-1],b=Q[i],k=axOf(a,b),pp=[0,1,2].filter(x=>x!==k);
  cd.forEach((c,j)=>{const an=2*Math.PI*j/n+.5,o=[0,0,0];o[pp[0]]=Math.cos(an)*rr;o[pp[1]]=Math.sin(an)*rr;
   const A=[a[0]+o[0],a[1]+o[1],a[2]+o[2]],B=[b[0]+o[0],b[1]+o[1],b[2]+o[2]];rod(A,B,cr,cmat(c));if(i<Q.length-1)knot(B,cr,cmat(c))})}
 tube(Q,rr+cr+.007,mat(col,{transparent:true,opacity:foc?.16:.3,depthWrite:false}),net)}
const NRM={n:[0,1],s:[0,-1],w:[1,0],e:[-1,0]};
function tagDev(o,ud){o.traverse(x=>{x.userData.dev=ud})}
/** Appareil électrique : son vrai volume, instancié par matière ; un liseré à la couleur du circuit ; une boîte invisible reçoit le clic. */
const OBJ=new Map(),POSE={plaque:0,four:0,lv:0,ll:0,sl:0,cong:0,pac:0};
function appareil(d,K,y0,H,m,liser,ud){const v=NRM[d.wd]||[0,1],ry=Math.atan2(v[0],v[1]),y=K.ceil?y0+H:y0+(POSE[d.kind]??(+d.h||(K.g==='tab'?1.2:0))),q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),ry),M4=new THREE.Matrix4().compose(new THREE.Vector3(d.x,y,d.y),q,new THREE.Vector3(1,1,1));
 // le chauffe-eau du circuit électrique et le ballon de la plomberie sont le même appareil : un seul dessin s'ils se touchent
 const deja=d.kind==='ce'&&S.n3.p&&pdevs().some(p=>p.kind==='ballon'&&p.lvl===d.lvl&&Math.hypot(p.x-d.x,p.y-d.y)<1);if(!deja)poser(OBJ,d.kind,H,M4,{m});const o=objet(d.kind,0,0,H),b=new THREE.Box3();for(const c of o.children){c.geometry.computeBoundingBox();b.union(c.geometry.boundingBox)}const s=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3());
 const h=new THREE.Mesh(geo('box1',()=>new THREE.BoxGeometry(1,1,1)),mat('#000'));h.visible=false;h.scale.set(Math.max(.12,s.x),Math.max(.12,s.y),Math.max(.06,s.z));h.position.copy(c.applyMatrix4(M4));h.rotation.y=ry;h.userData.dev=ud;G3.grp.add(h);
 if(liser&&!K.ceil&&s.x<.2&&!m){const e=.006,l=new THREE.Vector3(0,0,.002).applyMatrix4(M4);rbox(s.x+2*e,s.y+2*e,.004,mat(liser,{roughness:.6}),l.x,l.y,l.z,ry)}
 if(liser&&K.ceil&&!m){const r=new THREE.Mesh(geo('lis',()=>new THREE.CylinderGeometry(1,1,.003,32)),mat(liser,{roughness:.6}));const e=(d.kind==='dcl'?.05:s.x/2)+.007;r.scale.set(e,1,e);r.position.set(d.x,y-.0015,d.y);G3.grp.add(r)}
 return h}
function elec3(Y,HH,F){const T=tab(),E=elevs(),fc=F&&F.k==='circ'?F.id:null;
 const devOn=d=>!F||(fc&&(d.circ===fc||(T&&d.id===T.id)))||F.dev===d.id;
 for(const d of devs()){if(Y[d.lvl]===undefined)continue;const K=EK[d.kind]||EK.prise,y0=Y[d.lvl],c=C.circuits[d.circ],on=F&&F.dev===d.id,dm=!devOn(d);
  const col=on?'#ff5b1f':d.st==='supprimer'?'#9aa3ad':K.f==='secu'?'#16171b':ucol(c),ud={c:'elec',id:d.id},op=dm?DIM:d.st==='supprimer'||d.st==='deplacer'?{transparent:true,opacity:.45}:{};let g;
  g=appareil(d,K,y0,HH[d.lvl],on?mat('#ff5b1f',{roughness:.4}):dm?mat('#9aa3ad',DIM):op.transparent?mat('#b9bec5',op):null,K.f==='secu'?null:col,ud)}
 verser(OBJ,G3.grp);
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
const HC={wc:.18,wcs:.9,lavabo:.55,vasque2:.55,douche:1.05,baignoire:.6,bidet:.2,evier:.55,lv:.3,ll:.3,ballon:.15,nourrice:.4,compteur:.5,robext:.6};
function fix3(d,y0,H,par,dm){const K=PK[d.kind],sel=d.id===S.selD&&S.layer==='plomb'&&S.v.k==='dev',op=dm?DIM:d.st==='supprimer'||d.st==='deplacer'?{transparent:true,opacity:.45}:{},
  M0=sel?mat('#ff5b1f',{roughness:.35}):dm?mat('#9aa3ad',DIM):op.transparent?mat('#b9bec5',op):null,ob=objet(d.kind,K.w,K.dp,H);if(!ob)return;ob.position.z=-K.dp/2;if(M0)ob.traverse(o=>{if(o.isMesh)o.material=M0});par.add(ob)}
function plomb3(Y,HH,F){const L=plive(),yOf=(s,h)=>Y[s.lvl]!==undefined?Y[s.lvl]+h:null;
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
/* Repères en volume : géométries partagées (gardées entre deux reconstructions), textures SVG pour la face du panneau et le drapeau. */
const GEO={},MKT={};
const geo=(k,f)=>{if(!GEO[k]){GEO[k]=f();GEO[k].userData.keep=1}return GEO[k]};
function svgMat(k,svg,o={},brut){if(MKT[k])return MKT[k];const t=new THREE.TextureLoader().load('data:image/svg+xml,'+encodeURIComponent(svg),()=>{shadows3();render3()});
 if(!brut)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return MKT[k]=new THREE.MeshStandardMaterial({map:t,alphaTest:.4,roughness:.6,...o})}
function mk(g,m,x,y,z,grp){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;grp.add(o);return o}
/** Jeton d'avancement : un disque sur pied, tourné vers vous. Une couleur, un sens. */
function jeton(g,k,p,late){const D={todo:'#ffffff',doing:'#16171b',done:'#1f8a4c',late:'#c62828'}[k],h=new THREE.Group(),R=.3;h.position.y=.78;h.rotation.x=-.42;g.add(h);
 const dq=mk(geo('jD',()=>new THREE.CylinderGeometry(R,R,.05,48).rotateX(Math.PI/2)),mat(D,{roughness:.5}),0,0,0,h);dq.castShadow=false;
 mk(geo('jF',()=>new THREE.CircleGeometry(R-.004,48)),svgMat('j'+k+Math.round(p*10),markFace(k,p,512),{alphaTest:0,roughness:.55},1),0,0,.0262,h).castShadow=false;
 if(late){const q=[.215,.215];mk(geo('jL',()=>new THREE.CylinderGeometry(.125,.125,.05,36).rotateX(Math.PI/2)),mat('#ffffff',{roughness:.5}),...q,.02,h).castShadow=false;mk(geo('jM',()=>new THREE.CircleGeometry(.108,36)),svgMat('jlate',markFace('late',0,256),{alphaTest:0,roughness:.55},1),...q,.0462,h).castShadow=false}
 mk(geo('jP',()=>new THREE.CylinderGeometry(.014,.014,.52,12)),mat('#3a3d43',{roughness:.5}),0,.26,-.03,g);mk(geo('jB',()=>new THREE.CylinderGeometry(.11,.12,.022,32)),mat('#3a3d43',{roughness:.6}),0,.011,-.03,g)}
function roomMark(r,y){const k=roomCat(r);if(!MARK[k])return;const g=new THREE.Group(),s=Math.max(.55,Math.min(1.1,rroom(r)*1.1));
 jeton(g,k,roomInfo(r.id).p,roomLate(r));g.scale.setScalar(s);let[px,pz]=rlabel(r);
 // le repère évite les escaliers posés dans la pièce
 const st=stairsOf(r.lvl).map(stairOf),free=(x,z)=>!st.some(q=>x>q.x0-.2&&x<q.x1+.2&&z>q.y0-.2&&z<q.y1+.2);
 if(!free(px,pz)){const c=[[.5,.25],[.5,.75],[.25,.5],[.75,.5],[.25,.25],[.75,.25],[.25,.75],[.75,.75],[.12,.12],[.88,.12],[.12,.88],[.88,.88]].map(([a,b])=>[r.x+a*r.w,r.y+b*r.d]).find(([x,z])=>free(x,z)&&inRoom(r,x,z));if(c){[px,pz]=c;g.scale.multiplyScalar(.8)}}
 g.position.set(px,y+.002,pz);(G3.marks||(G3.marks=[])).push(g);G3.grp.add(g)}
/** Escalier (élément) en volume : marches fines sans contremarche posées sur deux limons, jusqu'au sol du niveau du dessus. */
function stairs3(s,y){const g=stairOf(s),wood=boisVu('#b98a5c'),lim=boisVu('#8a6440'),gg=nez(),ry=-g.rot*Math.PI/180,len=Math.hypot(g.L,g.H),ang=Math.atan2(g.H,g.L);
 const P=(u,v,h,l,e,w,m,geom,rz=0)=>{const o=new THREE.Mesh(geom||geo('ubx',()=>new THREE.BoxGeometry(1,1,1)),m),[x,z]=g.P(u,v);o.scale.set(l,e,w);o.position.set(x,y+h,z);o.rotation.order='YXZ';o.rotation.y=ry;o.rotation.z=rz;o.castShadow=o.receiveShadow=true;G3.grp.add(o);return o};
 for(let k=0;k<g.n;k++){P((k+.5)*g.td-.012,0,(k+1)*g.sh-.02,g.td+.036,.04,g.fw-.05,wood,gg);P(k*g.td+.012,0,(k+.5)*g.sh-.02,.02,g.sh-.04,g.fw-.06,mat('#eeebe3',{roughness:.7}))}
 // limons à la française, de part et d'autre
 for(const sd of[-1,1])P(g.L/2,sd*(g.fw/2-.012),g.H/2+.02,len+.06,.27,.034,lim,geo('limon',()=>{const b=new THREE.BoxGeometry(1,1,1),u=b.attributes.uv;for(let i=0;i<u.count;i++){const a=u.getX(i),v=u.getY(i);u.setXY(i,v*.5,a*3)}return b}),ang);
 // garde-corps côté libre : poteaux, main courante, balustres
 const H0=.9,cote=1,v=cote*(g.fw/2-.012);P(.02,v,.52,.075,1.04,.075,lim);P(g.L-.02,v,g.H+.4,.075,1.1,.075,lim);P(g.L/2,v,g.H/2+H0+.06,len,.045,.06,lim,geo('mainc',()=>{const c=new THREE.CylinderGeometry(.5,.5,1,14);c.rotateZ(Math.PI/2);return c}),ang);
 const nb=Math.floor(g.L/.12);for(let k=1;k<nb;k++){const u=k*g.L/nb,h=u/g.L*g.H;P(u,v,h+.14+(H0-.1)/2,.02,H0-.12,.02,mat('#2a2c30',{roughness:.5}),geo('bal',()=>new THREE.CylinderGeometry(.5,.5,1,10)))}
}
/** Marche : bord avant arrondi. */
const nez=()=>geo('nez',()=>{const s=new THREE.Shape();s.moveTo(.5,-.5);s.lineTo(.5,.5);s.lineTo(-.44,.5);s.quadraticCurveTo(-.5,.5,-.5,0);s.quadraticCurveTo(-.5,-.5,-.44,-.5);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:1,bevelEnabled:false,curveSegments:5});g.translate(0,0,-.5);const p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)*.5+p.getY(i)*.1+.5,p.getZ(i)*.9);return g});
const BV={};const boisVu=c=>BV[c]||(BV[c]=new THREE.MeshStandardMaterial({color:c,map:fil(),roughness:.6}));
let BTN=null;const betonVu=()=>{if(BTN)return BTN;const P=TX.uni('#a8a49c','beton');return BTN=TX.texMat(P,.5,{roughness:.95})};
/** Profilé acier : I ou H avec ses congés, extrudé le long de x (longueur 1). */
const profile=(h,b,he)=>geo('pr'+[h,b,he],()=>{const tf=he?h*.075:h*.055+.0015,tw=he?h*.045:h*.035+.0015,r=h*.05,H=h/2,B=b/2,W=tw/2,s=new THREE.Shape();s.moveTo(-B,-H);s.lineTo(B,-H);s.lineTo(B,-H+tf);s.lineTo(W+r,-H+tf);s.quadraticCurveTo(W,-H+tf,W,-H+tf+r);s.lineTo(W,H-tf-r);s.quadraticCurveTo(W,H-tf,W+r,H-tf);s.lineTo(B,H-tf);s.lineTo(B,H);s.lineTo(-B,H);s.lineTo(-B,H-tf);s.lineTo(-W-r,H-tf);s.quadraticCurveTo(-W,H-tf,-W,H-tf-r);s.lineTo(-W,-H+tf+r);s.quadraticCurveTo(-W,-H+tf,-W-r,-H+tf);s.lineTo(-B,-H+tf);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:1,bevelEnabled:false,curveSegments:4});g.translate(0,0,-.5);g.rotateY(Math.PI/2);return g});
/** Pièce de bois équarrie : arêtes abattues (longueur 1 selon x). */
const equarri=(h,b)=>geo('eq'+[h,b],()=>{const c=.012,H=h/2,B=b/2,s=new THREE.Shape([[-B+c,-H],[B-c,-H],[B,-H+c],[B,H-c],[B-c,H],[-B+c,H],[-B,H-c],[-B,-H+c]].map(p=>new THREE.Vector2(...p))),g=new THREE.ExtrudeGeometry(s,{depth:1,bevelEnabled:false});g.translate(0,0,-.5);g.rotateY(Math.PI/2);const p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,(p.getY(i)+p.getZ(i))/.9+.5,p.getX(i)*1.1);return g});
/** Poutre ou poteau. Une poutre posée sur une ouverture se place juste au-dessus d'elle (elle reprend le mur au-dessus du trou),
    sinon sous le plafond. Hc : hauteur de coupe (niveau seul). Le mur qui porte la poutre est alors montré en entier (plein, avec
    son trou) : on voit la poutre dans son mur plutôt qu'en l'air. */
function struct3(s,y,Hc,H,wallM,det){const gg=geo('ubx',()=>new THREE.BoxGeometry(1,1,1)),sel=S.v.k==='item'&&S.v.id===s.id,cut=Hc<H-.01;
 const part=(m,l,h,w,x,yy,z,ry)=>{if(h<=.001||l<=.001)return;const o=new THREE.Mesh(gg,m);o.scale.set(l,h,w);o.position.set(x,yy,z);o.rotation.y=ry||0;o.castShadow=!m.transparent;o.receiveShadow=!m.transparent;G3.grp.add(o)};
 if(s.kind==='poteau'){const c=+s.c||.2,m=sel?mat('#ff5b1f'):s.p==='bois'?boisVu('#a87846'):s.p==='beton'?betonVu():s.p==='brique'?facTex('brique','rouge').m:mat('#4a5563',{roughness:.5,metalness:.35}),up=(g,l,x,yy,z,ry=0)=>{const o=new THREE.Mesh(g,m);o.scale.set(l,1,1);o.rotation.set(0,ry,Math.PI/2);o.position.set(x,yy,z);o.castShadow=o.receiveShadow=true;G3.grp.add(o)};
  if(!s.p||s.p==='acier'){up(profile(c,c,1),H,s.x,y+H/2,s.y);part(m,c+.1,.015,c+.1,s.x,y+.0075,s.y);part(m,c+.06,.012,c+.06,s.x,y+H-.006,s.y);for(const a of[-1,1])for(const b of[-1,1])part(mat('#aab0b5',{roughness:.4,metalness:.5}),.022,.014,.022,s.x+a*(c/2+.022),y+.022,s.y+b*(c/2+.022))}
  else if(s.p==='bois'){up(equarri(c,c),H-.06,s.x,y+H/2+.03,s.y);part(mat('#8d8a84'),c+.08,.06,c+.08,s.x,y+.03,s.y)}
  else{const o=new THREE.Mesh(geo('pot'+s.p+c+H,()=>{const b=new THREE.BoxGeometry(c,H,c),u=b.attributes.uv,W=s.p==='brique'?1.32:2,h=s.p==='brique'?.78:2;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*c/W+Math.floor(i/4)*.083,u.getY(i)*H/h);return b}),m);o.position.set(s.x,y+H/2,s.y);o.castShadow=o.receiveShadow=true;G3.grp.add(o);if(s.p==='brique'){part(mat('#c9c0ae'),c+.06,.07,c+.06,s.x,y+.035,s.y);part(mat('#c9c0ae'),c+.06,.07,c+.06,s.x,y+H-.035,s.y)}}return}
 const B=beamWall(s);if(!B)return;const{L,ux,uy,wt,under}=B,P=PROF[s.p]||PROF.IPN,h=(+s.sz||200)/1000,ry=-Math.atan2(uy,ux);
 const at=(t,yy,l,hh,w,m)=>part(m,l,hh,w,s.a[0]+ux*t,yy,s.a[1]+uy*t,ry);
 const lint=under.length?Math.max(...under.map(u=>u.top)):0,bot=Math.min(H-h,lint?lint-.004:H-h),top=y+bot+h;// 4 mm sous le dessus de la baie : pas de scintillement avec la sous-face du mur
 // mur coupé dans cette vue : sa partie haute (au-dessus de la coupe) est montrée en transparence, percée de ses ouvertures
 if(cut&&wt&&!det){const iv=B.ops.map(u=>[Math.max(B.tw0,u.t0),Math.min(B.tw1,u.t1),u]).filter(v=>v[1]>v[0]).sort((p,q)=>p[0]-q[0]),wm=mat('#e9e2d6',{transparent:true,opacity:.35,depthWrite:false});
  const band=(t0,t1,b0,b1)=>{if(t1-t0>.005&&b1>b0+.005)at((t0+t1)/2,y+(b0+b1)/2,t1-t0,b1-b0,wt,wm)};
  let cur=B.tw0;for(const[t0,t1,u]of iv){band(cur,t0,Hc,H);band(Math.max(cur,t0),t1,Math.max(Hc,u.top),H);if(u.sill>Hc)band(Math.max(cur,t0),t1,Hc,u.sill);cur=Math.max(cur,t1)}
  band(cur,B.tw1,Hc,H)}
 // au-dessus d'un trou ou dans un mur, elle déborde un peu des deux faces pour rester visible
 const w=wt?Math.max(beamW(s),wt+.03):beamW(s),m=sel?mat('#ff5b1f'):P.metal?mat('#55606e',{roughness:.45,metalness:.4}):s.p==='bois'?boisVu('#a87846'):betonVu(),long=g=>{const o=new THREE.Mesh(g,m);o.scale.set(L,1,1);o.position.set(s.a[0]+ux*L/2,top-h/2,s.a[1]+uy*L/2);o.rotation.y=ry;o.castShadow=o.receiveShadow=true;G3.grp.add(o)};
 // dans un mur : bande pleine sur les deux faces (on ne voit que ça d'un IPN encastré) ; seule : profil en I
 if(wt)at(L/2,top-h/2,L,h,wt+.04,m);
 else if(P.metal)long(profile(h,w,s.p==='HEB'));else if(s.p==='bois')long(equarri(h,w));
 else at(L/2,top-h/2,L,h,w,m)}
/** Sol d'une pièce de forme libre : dalle de 16 cm découpée au contour. */
function floorPoly(r,y,m){const P=rpts(r),sh=new THREE.Shape();P.forEach(([x,z],i)=>i?sh.lineTo(x,z):sh.moveTo(x,z));sh.closePath();
 const g=new THREE.ExtrudeGeometry(sh,{depth:.16,bevelEnabled:false});g.rotateX(Math.PI/2);const o=new THREE.Mesh(g,m);o.position.y=y;o.receiveShadow=true;o.userData.room=r.id;G3.grp.add(o)}
/** Finitions d'une pièce : sol texturé sur son contour net, parement sur la face intérieure de ses murs (découpé aux baies). */
/** Solives apparentes : de vraies pièces de bois de 7 × 16 cm, tous les 40 cm, dans le sens de la plus petite portée. */
function solives3(P,r,h,col){const xs=P.map(p=>p[0]),zs=P.map(p=>p[1]),a=Math.max(...xs)-Math.min(...xs)>=Math.max(...zs)-Math.min(...zs)?0:1,b=1-a,lo=Math.min(...P.map(p=>p[a])),hi=Math.max(...P.map(p=>p[a])),n=Math.max(1,Math.round((hi-lo)/.4)),m=boisVu(col);
 for(let i=0;i<n;i++){const t=lo+(i+.5)*(hi-lo)/n,X=[];P.forEach((p,j)=>{const q=P[(j+1)%P.length];if((p[a]>t)!==(q[a]>t))X.push(p[b]+(q[b]-p[b])*(t-p[a])/(q[a]-p[a]))});X.sort((x,y)=>x-y);
  for(let k=0;k+1<X.length;k+=2){const L=X[k+1]-X[k],c=(X[k]+X[k+1])/2,o=new THREE.Mesh(equarri(.16,.07),m);o.scale.set(L,1,1);if(a===0){o.rotation.y=Math.PI/2;o.position.set(t,h-.085,c)}else o.position.set(c,h-.085,t);o.castShadow=o.receiveShadow=true;o.userData.room=r.id;G3.grp.add(o)}}}
function finRoom(r,y,H,ops,floor,ceil){const P=netPts(r);if(P.length<3)return;
 // plafond : à la hauteur sous plafond en chaque point (rampants, dessous de toit, plafond plat posé sous les rampants)
 const C0=finNow(r,'pla'),solv=C0.k==='solives'&&!r.plaf&&!underRoof(r),fc=ceil&&(finMat('pla',solv?'peinture':C0.k,solv?'blanc':C0.t)||(S.walk&&finMat('pla','peinture','blanc')));
 const cap=+r.plafH>0?+r.plafH:99,hz=(x,z)=>Math.min(cap,ceilAt(r,x,z));
 if(fc&&solv)solives3(P,r,y+hz(P[0][0],P[0][1]),finColor('pla','solives',C0.t));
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
  const iv=ax?ops.filter(o=>o.dir===ax&&Math.abs((ax==='h'?o.y:o.x)-line)<Math.max(.2,(opBand(o)?.T||0)+.01)).map(o=>{const c=((ax==='h'?o.x-a[0]:o.y-a[1]))*(ax==='h'?u[0]:u[1]),s0=+o.sill||0;return{s:Math.max(0,c-o.w/2),e:Math.min(L,c+o.w/2),b:s0,top:s0+(+o.h||2),d:Math.min(.5,Math.abs((ax==='h'?o.y:o.x)-line))}}).filter(v=>v.e-v.s>.05).sort((p,q)=>p.s-q.s):[];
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
/** Garde-corps : poteaux, lisse basse, main courante, barreaudage vertical (11 cm entre barreaux au plus). */
let DL=null;function dalles3(){if(!DL){const P=TX.carreaux('#c9c3b6',{sx:.6,sy:.6,j:.006,joint:'#9c968a',nx:4,ny:4,stone:true});DL={m:TX.texMat(P,1.4,{roughness:.95}),W:P.W,H:P.H}}return DL}
function gardeCorps(sd,y,rid){const m=mat('#3a3e43',{roughness:.45,metalness:.25}),ux=(sd.b[0]-sd.a[0])/sd.L,uy=(sd.b[1]-sd.a[1])/sd.L,ry=-Math.atan2(uy,ux),n=Math.max(1,Math.ceil(sd.L/1.3)),k=Math.ceil(sd.L/.12),pt=(t,h,l,e,w)=>rbox(l,e,w,m,sd.a[0]+ux*t+sd.n[0]*.04,y+h,sd.a[1]+uy*t+sd.n[1]*.04,ry);
 pt(sd.L/2,1.0,sd.L,.04,.06);pt(sd.L/2,.1,sd.L,.03,.03);pt(sd.L/2,.9,sd.L,.025,.03);for(let i=0;i<=n;i++){const t=.025+(sd.L-.05)*i/n;pt(t,.5,.045,1,.045);pt(t,.006,.1,.012,.1)}for(let i=1;i<k;i++)pt(i*sd.L/k,.5,.014,.8,.014)}
function slab(sd,t,h,y0,yc,m,rid){if(!UBOX){UBOX=new THREE.BoxGeometry(1,1,1);UBOX.userData.keep=1}const ux=(sd.b[0]-sd.a[0])/sd.L,uy=(sd.b[1]-sd.a[1])/sd.L;
 DUM.rotation.set(0,-Math.atan2(uy,ux),0);DUM.scale.set(sd.L,h,t);DUM.position.set((sd.a[0]+sd.b[0])/2+sd.n[0]*t/2,yc,(sd.a[1]+sd.b[1])/2+sd.n[1]*t/2);ibAdd(UBOX,m,null,rid||null,true)}
/** Toiture (roof.ts) : pans à la couleur de la couverture, pignons et acrotères comme les murs, fenêtres de toit. */
/** Toit qui suit la maison et passe sous le haut des murs : ce qui dépasse au-dessus de ses deux pans est coupé. */
function sousToit3(G){if(!G.suit||G.parts.length>1||G.zb>=baseZ(G.parts[0].s)-.005&&!G.plus.some(p=>p.bas<p.z-.005))return;
 const h=G.ridge-G.th-.01,P=[1,-1].map(s=>new THREE.Plane(new THREE.Vector3(G.along?0:s*G.t,-1,G.along?s*G.t:0),h-s*G.bm*G.t).normalize()),bas=Math.min(G.zb,...G.plus.map(p=>p.bas)),k=[G.along,h,G.bm,G.t].join(),C=G3.cl?.k===k?G3.cl.m:(G3.cl={k,m:new Map()}).m,B=new THREE.Box3(),
  c=m=>{let o=C.get(m);if(!o){o=m.clone();o.clippingPlanes=P;o.clipShadows=true;o.side=THREE.DoubleSide;C.set(m,o)}return o};
 G3.r.localClippingEnabled=true;
 G3.grp.updateMatrixWorld(true);G3.grp.traverse(o=>{if(o.material&&B.setFromObject(o).max.y>bas-.05)o.material=Array.isArray(o.material)?o.material.map(c):c(o.material)})}
/** Triangles d'une face plane, creux compris : ses sommets, trois par trois. */
function triangles(P){if(P.length<5)return P.slice(2).flatMap((p,i)=>[P[0],P[i+1],p]);
 const n=[0,0,0];P.forEach((a,i)=>{const b=P[(i+1)%P.length];for(let k=0;k<3;k++){const u=(k+1)%3,v=(k+2)%3;n[k]+=a[u]*b[v]-b[u]*a[v]}});const m=n.map(Math.abs),k=m.indexOf(Math.max(...m)),u=(k+1)%3,v=(k+2)%3;
 return THREE.ShapeUtils.triangulateShape(P.map(p=>new THREE.Vector2(p[u],p[v])),[]).flat().map(i=>P[i])}
/** Gouttière demi-ronde en zinc, ouverte vers le haut. */
function gouttiere(a,b){const v=new THREE.Vector3(b[0]-a[0],0,b[2]-a[2]),L=v.length();if(L<.05)return;const o=new THREE.Mesh(geo('gout',()=>new THREE.CylinderGeometry(1,1,1,14,1,true,0,Math.PI).rotateZ(Math.PI/2).rotateX(Math.PI/2)),duRendu('gout',()=>new THREE.MeshStandardMaterial({color:'#a9afb3',roughness:.6,metalness:.12,side:THREE.DoubleSide,envMap:reflet(),envMapIntensity:.2})));o.scale.set(L,.068,.068);o.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);o.rotation.y=-Math.atan2(v.z,v.x);o.castShadow=true;G3.grp.add(o)}
/** Combles plus étroits que l'étage du dessous : les façades montent quand même jusqu'au toit, sinon il flotte au-dessus d'elles. */
function sousPente(G){const o=[],L=levels(),E=elevs();for(const p of G.parts){const l=porteur(p.s,L);if(!l)continue;const z0=E[l.id]+(+l.h||2.5),z1=Math.min(baseZ(p.s),p.G.zb),A=L.slice(L.indexOf(l)+1).find(m=>atticH(m)!=null);if(!A||z1-z0<.02)continue;
  const W=wallModel(A.id).outer,pres=(x,y)=>W.some((a,i)=>{const b=W[(i+1)%W.length],d=[b[0]-a[0],b[1]-a[1]],n=d[0]*d[0]+d[1]*d[1]||1,t=Math.max(0,Math.min(1,((x-a[0])*d[0]+(y-a[1])*d[1])/n));return Math.hypot(a[0]+d[0]*t-x,a[1]+d[1]*t-y)<.05});
  for(const P of contourMaison(l.id,p.s))P.forEach((a,i)=>{const b=P[(i+1)%P.length],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.25)),q=k=>[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n];
   for(let k=0,d=null;k<=n;k++){const vide=k<n&&!pres(...q(k+.5));if(vide&&d==null)d=k;if(!vide&&d!=null){const u=q(d),v=q(k);o.push({k:'wall',P:[[...u,z0],[...v,z0],[...v,z1],[...u,z1]],r:p.r});d=null}}})}return o}
function roof3(G){G3.rdg=new Set();
 // arêtier : côté en pente que deux pans se partagent, tous deux plus bas de part et d'autre
 const PN=G.faces.filter(f=>f.k==='pan'&&f.D&&f.e0),cot=new Map();for(const f of PN)f.P.forEach((p,i)=>{const k=[p,f.P[(i+1)%f.P.length]].map(p=>p.map(v=>Math.round(v*100)).join()).sort().join('|');cot.set(k,[...cot.get(k)||[],f])});
 const haut=(f,x,y)=>f.e0[2]+((x-f.e0[0])*f.D[0]+(y-f.e0[1])*f.D[1])*f.t,arete=(f,a,b,k)=>{if(Math.abs(a[2]-b[2])<.05)return false;const o=(cot.get(k)||[]).find(q=>q!==f);if(!o)return false;const c=o.P.reduce((s,p)=>[s[0]+p[0]/o.P.length,s[1]+p[1]/o.P.length],[0,0]);return haut(f,...c)>haut(o,...c)};
 const cm=mat(matCol(roofMat(),roofTei()),{side:THREE.DoubleSide}),wm=mat('#efe7da',{side:THREE.DoubleSide}),em=mat('#8b6f52',{side:THREE.DoubleSide,roughness:.8}),gm=mat('#33414f',{roughness:.25,metalness:.2}),fm=mat('#e8e4dc');
 for(const f of[...G.faces,...sousPente(G)]){const pos=[];for(const p of triangles(f.P))pos.push(p[0],p[2],p[1]);
  // pan tourné vers le ciel : sinon il se fait de l'ombre à lui-même (stries)
  if(f.k==='pan')for(let i=0;i<pos.length;i+=9){const a=pos.slice(i,i+9),ny=(a[5]-a[2])*(a[6]-a[0])-(a[3]-a[0])*(a[8]-a[2]);if(ny<0)pos.splice(i,9,...a.slice(0,3),...a.slice(6,9),...a.slice(3,6))}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();let pm=null;
  let vol=null;
  if(f.k==='pan'&&f.U&&f.D&&f.e0){const mk=f.mk||roofMat(),col=f.col||matCol(roofMat(),roofTei()),R=repere(f),sb=mat('#'+new THREE.Color(col).multiplyScalar(mk==='membrane'?1:.4).getHexString(),{side:THREE.DoubleSide,roughness:.95}),
    coins=roofWins().map(w=>winCorners(G,w)).filter(Boolean).map(c=>c.map(p=>[p[0],p[2],p[1]])).filter(c=>Math.abs(new THREE.Vector3(...c[0]).sub(R.O).dot(R.Z))<.3);
   rives(G3.grp,f,mk,col);
   // tuiles, ardoises, métal : motif à plat de loin, en volume de près (toit-relief.ts) ; chaume, végétal, panneaux : toujours en volume
   if(TUILE[mk]){const tx=cuit(mk,col),uv=[],v=new THREE.Vector3();for(let i=0;i<pos.length;i+=3){v.set(pos[i],pos[i+1],pos[i+2]).sub(R.O);uv.push(v.dot(R.X)/tx.W,v.dot(R.Y)/tx.H)}g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));pm=tx.m;
    vol=o=>pan(o,sb,JSON.stringify([f.P,f.e0,f.D,f.t,mk,col,coins]),gr=>couvrir(gr,f,mk,col,coins))}
   else{pm=sb;couvrir(G3.grp,f,mk,col,coins)}
   if(f.t>.05){const hi=Math.max(...f.P.map(p=>p[2]));
    for(const[a,b]of basPan(f))gouttiere([a[0]-f.D[0]*.09,a[2]-.07,a[1]-f.D[1]*.09],[b[0]-f.D[0]*.09,b[2]-.07,b[1]-f.D[1]*.09]);
    for(const[a,b]of f.P.map((p,i)=>[p,f.P[(i+1)%f.P.length]])){const k=[a,b].map(p=>p.map(v=>Math.round(v*100)).join()).sort().join('|');if(G3.rdg.has(k))continue;
     const ar=arete(f,a,b,k);if(Math.min(a[2],b[2])>hi-.01||ar){G3.rdg.add(k);faitage(G3.grp,[a[0],a[2]+.01,a[1]],[b[0],b[2]+.01,b[1]],mk,col,f.t,ar)}}}}
  // pignons et murs sous le toit : même finition que les façades
  if(f.k!=='pan'&&f.k!=='edge'){const F=facNow(),tx=facTex(F.k,F.t),nr=g.getAttribute('normal'),uv=[];for(let i=0;i<pos.length;i+=3){const ax=Math.abs(nr.getX(i/3))>Math.abs(nr.getZ(i/3));uv.push((ax?pos[i+2]:pos[i])/tx.W,pos[i+1]/tx.H)}g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));pm=tx.m}
  const o=new THREE.Mesh(g,pm||(f.k==='pan'?(f.col?mat(f.col,{side:THREE.DoubleSide}):cm):f.k==='edge'?em:wm));o.castShadow=true;o.receiveShadow=true;G3.grp.add(o);vol?.(o)}
 // fenêtres de toit : raccord d'étanchéité, cadre en saillie (profilés alu gris), vitrage en retrait avec son ouvrant
 for(const w of roofWins()){const B=rwBasis(G,w);if(!B)continue;const{o,u,v,n,W,H}=B;
  const ob=(du,dv,dn,su,sv,sn,m,sh=true)=>{const b=new THREE.Mesh(geo('box1',()=>new THREE.BoxGeometry(1,1,1)),m);b.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u,v,n));b.scale.set(su,sv,sn);b.position.copy(o).addScaledVector(u,du).addScaledVector(v,dv).addScaledVector(n,dn);b.castShadow=sh;b.receiveShadow=true;G3.grp.add(b)};
  const ce=colHex(rwColOut(w)),AL=mat(ce,{roughness:.45,metalness:.35}),RC=mat('#'+new THREE.Color(ce).multiplyScalar(1.12).getHexString(),{roughness:.55,metalness:.3}),VI=duRendu('vtoit',()=>new THREE.MeshStandardMaterial({color:'#3b4f5e',roughness:.06,metalness:.4,envMap:reflet(),envMapIntensity:.7})),f=.075,d=.1;
  // raccord (plus large en bas : bavette)
  ob(0,-.03,.018,W+.4,H+.42,.025,RC);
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
let SEEN3=null;// dernière vue d'ensemble affichée
/** Vide la scène et reconstruit la maquette ; appelée par build3 (scene3d.ts). */
let HB=null;function herbe(){if(HB)return HB;const P=TX.vegetal('#7fa35f',3,3),x=P.c.getContext('2d');x.globalAlpha=.62;x.fillStyle='#c3d4ab';x.fillRect(0,0,9999,9999);HB=TX.texMat({c:P.c},0,{roughness:1});HB.map.repeat.set(7,7);return HB}
export function construire(fit){
 stop3();const was=SEEN3,pos=G3.cam.position.clone(),tgt=G3.ctl.target.clone();
 IB.clear();G3.toit=null;while(G3.grp.children.length){const c=G3.grp.children.pop();c.parent=null;if(!c.userData.garde)vider(c)}
 shadows3();
 const E=elevs(),L=levels(),V=visLevels();if(!Object.keys(C.rooms).length&&!Object.keys(C.walls||{}).length){render3();return}
 // vue éclatée : avec tous les niveaux (ou plusieurs), les étages s'écartent ; sur un seul niveau, elle montre les détails
 const top=V[V.length-1],det=S.detail&&!N3()&&v3set().length>0,stack=S.explode&&v3set().length!==1,gap=stack?3.4:0;
 const xr=N3(),tr={transparent:true,opacity:.07,depthWrite:false},capM=mat('#2f3239',xr?tr:{}),wallM=mat('#f2ede4',xr?tr:{}),sel=S.sel,Y={},HH={};
 const bb={x0:1e9,z0:1e9,x1:-1e9,z1:-1e9,y0:1e9,y1:-1e9};
 V.forEach((l,i)=>{const y=E[l.id]+i*gap,cut=!xr&&(S.explode||(v3set().length&&l.id===top.id)),H=cut?1.05:(!S.explode&&!v3set().length?atticH(l)??(+l.h||2.5):(+l.h||2.5)),HF=+l.h||2.5,ghost=det&&cut?mat('#e9e2d6',{transparent:true,opacity:.3,depthWrite:false}):null;Y[l.id]=y;HH[l.id]=+l.h||2.5;
  for(const r of roomsOf(l.id)){const cx=r.x+r.w/2,cz=r.y+r.d/2,PY=isPoly(r),fm=xr?mat(r.id===sel?'#ff5b1f':'#c9c2b4',{transparent:true,opacity:r.id===sel?.5:.3,depthWrite:false}):S.walk?mat('#8f8c87',{roughness:.9}):mat(r.id===sel?'#ff5b1f':r.type==='exterieur'?'#b9c79f':'#d3cec4');// visite : dalle neutre (pas de couleur de pièce aux seuils)
   if(PY)floorPoly(r,y,fm);else box(r.w,.16,r.d,fm,cx,y-.08,cz,r.id);
   if(!xr&&S.color!=='type'&&!S.walk)roomMark(r,y);
   if(!xr&&(S.color!=='type'||S.walk||!S.phone)&&r.type!=='exterieur')finRoom(r,y,H,opens(l.id),r.id!==sel||!!S.walk,!cut);
   if(r.type==='exterieur'){if(!xr){const D=dalles3(),sh=new THREE.Shape();rpts(r).forEach(([x,z],i)=>i?sh.lineTo(x,-z):sh.moveTo(x,-z));const g=new THREE.ShapeGeometry(sh);g.rotateX(-Math.PI/2);const uv=g.getAttribute('uv');for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/D.W,uv.getY(i)/D.H);const o=new THREE.Mesh(g,r.id===sel?mat('#ff5b1f'):D.m);o.position.y=y+.004;o.receiveShadow=true;o.userData.room=r.id;G3.grp.add(o)}
     // pas de garde-corps là où la terrasse touche la maison
     // au ras du sol, une terrasse reste ouverte : garde-corps seulement s'il y a un étage dessous
     if(E[l.id]>1){const IN=roomsOf(l.id).filter(q=>q.type!=='exterieur');for(const sd of rsides(r)){const mx=(sd.a[0]+sd.b[0])/2-sd.n[0]*.4,mz=(sd.a[1]+sd.b[1])/2-sd.n[1]*.4;if(!IN.some(q=>inRoom(q,mx,mz)))gardeCorps(sd,y,r.id)}}}
   for(const[px,pz]of rpts(r)){bb.x0=Math.min(bb.x0,px);bb.z0=Math.min(bb.z0,pz);bb.x1=Math.max(bb.x1,px);bb.z1=Math.max(bb.z1,pz)}bb.y0=Math.min(bb.y0,y);bb.y1=Math.max(bb.y1,y+H)}
  // murs d'un seul tenant, dans leur épaisseur réelle : les mêmes que sur le plan
  {const WM=wallModel(l.id);
   // les façades montent jusqu'au niveau du dessus : l'épaisseur du plancher est habillée (sinon une bande claire et le bord des sols entre deux étages)
   const nl=V[i+1],ext=nl&&!cut&&!xr?Math.max(0,Math.min(.3,E[nl.id]+(i+1)*gap-(y+H))):0;
   murs3(l.id,y,H,{HF:H+ext},wallM,cut?capM:wallM,!xr);if(ghost)murs3(l.id,y,HF,{h0:H},ghost,ghost,false);
   // niveau quitté sur le plan : un liseré en bas et en haut de ses façades (audit passe 5, NO11)
   if(l.id===repere3())for(const s of WM.fac){const c=s.o1+.05,mx=s.u[1]*c,mz=-s.u[0]*c,a=[s.a[0]+mx-s.u[0]*c,s.a[1]+mz-s.u[1]*c],b=[s.b[0]+mx+s.u[0]*c,s.b[1]+mz+s.u[1]*c],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(L>.01)for(const h of[y+.06,y+H-.06])slab({a,b,L,n:[0,0]},.1,.12,0,h,mat('#ff5b1f'),s.rid)}
   for(const p of[...WM.outer,...corps(l.id).filter(o=>o.w).flatMap(o=>[o.w.a,o.w.b])]){bb.x0=Math.min(bb.x0,p[0]);bb.z0=Math.min(bb.z0,p[1]);bb.x1=Math.max(bb.x1,p[0]);bb.z1=Math.max(bb.z1,p[1]);bb.y0=Math.min(bb.y0,y);bb.y1=Math.max(bb.y1,y+H)}}
  // vue simple d'un niveau coupé : ni ouvertures ni structure ; vue détaillée : tout, à pleine hauteur
  const simple=cut&&v3set().length&&!det;
  if(!xr)for(const it of itemsOf(l.id))isStair(it)?stairs3(it,y):simple?0:struct3(it,y,det?HF:H,HF,wallM,det);
  if(!xr&&!simple)for(const o of opens(l.id))if(roomsOf(l.id).some(r=>r.type!=='exterieur'&&onWall(o,r))||wallUnder(o)){const ob=opBand(o);opMesh(ob?ob.o:o,y,det?HF:H,det,ob)}
 });
 if(N3())toolsUI();G3.segs=[];{const F=foc3(),Fe=F&&(F.k==='circ'||F.k==='edev')?F:F?{k:'none'}:null,Fp=F&&(F.k==='pt'||F.k==='pdev')?F:F?{k:'none',ids:new Set()}:null;if(S.n3.e)elec3(Y,HH,Fe);if(S.n3.p)plomb3(Y,HH,Fp)}
 ibFlush();
 const G=!v3set().length&&!S.explode&&S.roof&&!xr&&top?roofGeom():null;if(G)sousToit3(G);
 if(bb.x0>bb.x1){render3();return}
 const g=L.find(l=>l.ground);
 G3.dl.castShadow=!xr;
 // pas de gazon si un niveau enterré est affiché : il le cacherait
 if(!stack&&!xr&&g&&V.includes(g)&&!(v3set().length&&V.some(l=>l.o<g.o))){const pl=new THREE.Mesh(new THREE.CircleGeometry(Math.max(bb.x1-bb.x0,bb.z1-bb.z0)*.95+2,64),herbe());pl.rotation.x=-Math.PI/2;pl.position.set((bb.x0+bb.x1)/2,-.17,(bb.z0+bb.z1)/2);pl.receiveShadow=true;G3.grp.add(pl)}
 if(G){roof3(G);bb.y1=Math.max(bb.y1,G.top)}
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
  G3.cam.position.copy(G3.ctl.target).add(dv.multiplyScalar(Dp));G3.ctl.minDistance=Math.max(2,Dp*.12);G3.ctl.maxDistance=Dp*3;G3.cam.updateProjectionMatrix();G3.ctl.update();G3.fitted=1;viser3(bb,Y,HH)}
 // étages écartés ou réunis, autres niveaux affichés : la vue s'y rend en douceur (audit passe 4, Q55)
 if(!G3.hold&&!S.walk){const ids=V.map(l=>l.id).join();SEEN3={ids,gap,xr,ex:S.explode};
  if(fit&&was&&!calm()&&(was.ids!==ids||was.gap!==gap||was.ex!==S.explode)){play3(G3,{pos,tgt},V.map(l=>Y[l.id]),was.ids===ids&&!xr&&!was.xr?was.gap-gap:0,render3,shadows3);return}}
 relief();render3();
}
