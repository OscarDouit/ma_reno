// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { area, roomCat, roomWork } from './derive';
import { EK, cdevs, devs, fr, live, roomAt, tab } from './elec';
import { back, emptyUI, pl, renderAll, sheet } from './panels';
import { calm, drawPlan } from './plan';
import { PK, pCalc, pNet, pipe, plive } from './plomb';
import { $, C, S, elevs, esc, levels, lvlName, r3, rlabel, roomsOf, rpts, rroom } from './state';
import { MQ, THREE, load3, pret3 } from './trois';
import { busy } from './loader';
import { toolsUI } from './tools';
import { V } from './vars';
import { play3, stop3 } from './move3';
import { roofOnce, roofDrawn } from './roof';

export const G3={ok:true,toit:null};
/** three.js n'est pas encore là : le chargement s'affiche sur la scène, puis la maison se construit (audit passe 4, Q48). */
let attend=false;
function attendre3(){if(attend||G3.net)return;attend=true;const L=load3().then(()=>true,()=>false);
 busy('Chargement de la 3D…',()=>L.then(ok=>{attend=false;G3.net=!ok;if(S.mode!=='3d')return;if(ok){init3();size3();build3(true)}emptyUI()}))}
export function init3(){
 if(G3.r||!G3.ok)return;
 if(!pret3()){attendre3();return}
 try{
  const el=$('#three');G3.r=new THREE.WebGLRenderer({antialias:true,alpha:true});G3.r.setPixelRatio(Math.min(2,devicePixelRatio||1));
  G3.r.shadowMap.enabled=true;G3.r.shadowMap.type=THREE.PCFSoftShadowMap;
  // ombres figées : recalculées seulement quand la maquette, la lumière ou un repère change (shadows3), pas à chaque image (audit passe 4, Q22)
  G3.r.shadowMap.autoUpdate=false;G3.r.shadowMap.needsUpdate=true;
  G3.r.domElement.addEventListener('webglcontextrestored',()=>{MQ.oublier(G3.r);build3()});
  // rendu identique au prototype (three r128) : couleurs non converties, intensités ×π
  THREE.ColorManagement.enabled=false;G3.r.outputColorSpace=THREE.LinearSRGBColorSpace;el.appendChild(G3.r.domElement);
  G3.sc=new THREE.Scene();G3.cam=new THREE.PerspectiveCamera(FOV,1,.1,3000);
  G3.sc.add(new THREE.HemisphereLight(0xf4f8ff,0x97886f,.7*Math.PI));
  const dl=new THREE.DirectionalLight(0xfff1dd,.68*Math.PI);dl.castShadow=true;{const mx=G3.r.capabilities.maxTextureSize||2048,n=Math.min(matchMedia('(pointer:coarse)').matches?2048:4096,mx);dl.shadow.mapSize.set(n,n)}dl.shadow.normalBias=.015;
  Object.assign(dl.shadow.camera,{left:-25,right:25,top:25,bottom:-25,near:1,far:120});dl.shadow.bias=-.0008;G3.sc.add(dl);G3.sc.add(dl.target);G3.dl=dl;
  G3.grp=new THREE.Group();G3.sc.add(G3.grp);
  G3.ctl=new THREE.OrbitControls(G3.cam,G3.r.domElement);G3.ctl.enableDamping=false;G3.ctl.minPolarAngle=.15;G3.ctl.maxPolarAngle=1.45;G3.ctl.screenSpacePanning=true;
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
export const FOV=28;
/** Outils de dessin de la maquette (maquette.ts, chargé avec three.js), pour openings.ts et walk.ts : à n'appeler qu'une fois la 3D prête. */
/** Matériaux déjà créés, par couleur et réglages. */
export const MAT={};
export const mat=(c,o)=>MQ.mat(c,o),box=(...a)=>MQ.box(...a),rbox=(...a)=>MQ.rbox(...a),rwBasis=(G,w)=>MQ.rwBasis(G,w);
export const roomOf=h=>h.object.userData.room||(h.object.userData.tri?.[h.faceIndex])||(h.object.userData.rooms&&h.instanceId!=null?h.object.userData.rooms[h.instanceId]:null);
/** Niveaux choisis en vue Maison : 'all' ou une liste d'identifiants (on en ajoute ou retire un par clic). */
export const v3set=()=>Array.isArray(S.view3)?S.view3.filter(id=>C.levels[id]):[];
export function visLevels(){const L=levels(),s=v3set();return s.length?L.filter(l=>s.includes(l.id)):L}
/** Niveau quitté sur le plan : la 3D garde toute la maison, l'entoure et se cadre dessus (audit passe 5, NO11).
    Pas pour le niveau de l'entrée, d'où l'on voit déjà la maison entière. */
let niv3=null;
export const repere3=()=>niv3&&S.view3==='all'&&!S.walk&&!N3()&&C.levels[niv3]&&levels().length>1?niv3:null;
/** Changement de vue (nav.ts) : le niveau suit, dans les deux sens. */
export function suivreNiveau(avant){if(avant===S.mode)return;
 if(S.mode==='3d'){niv3=C.levels[S.lvl]&&!C.levels[S.lvl].ground?S.lvl:null;return}
 const r=S.sel&&C.rooms[S.sel],s=v3set();if(r)S.lvl=r.lvl;else if(s.length===1)S.lvl=s[0]}
/** Rapproche la vue du niveau repéré ; Y et HH : hauteur du sol et des murs de chaque niveau affiché. */
export function viser3(bb,Y,HH){const id=repere3();if(!id)return;const P=roomsOf(id).filter(r=>r.type!=='exterieur').flatMap(rpts);if(!P.length)return;
 const xs=P.map(p=>p[0]),zs=P.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs),R=(a,b,c)=>Math.hypot(a,b,c)/2;
 const k=Math.max(.82,Math.min(1,R(x1-x0,HH[id],z1-z0)/R(bb.x1-bb.x0,bb.y1-bb.y0,bb.z1-bb.z0)*1.1)),d=G3.cam.position.clone().sub(G3.ctl.target).multiplyScalar(k);
 G3.ctl.target.set((x0+x1)/2,Y[id]+HH[id]/2,(z0+z1)/2);G3.cam.position.copy(G3.ctl.target).add(d);G3.ctl.update()}
/* ---------- réseaux en 3D (vue « rayons X ») ---------- */
export const N3=()=>S.n3.e||S.n3.p;
// conducteurs (couleurs NF C 15-100)
export const CND={P:['Phase','#b03a2e','rouge ou marron'],N:['Neutre','#1f6fd1','bleu clair'],T:['Terre','repeating-linear-gradient(90deg,#2e9d3a 0 6px,#f2d024 6px 12px)','vert/jaune'],R:['Retour lampe','#f39c12','orange'],N1:['Navette 1','#8e44ad','violet'],N2:['Navette 2','#2b2b2b','noir ou gris']};
// focus : le réseau mis en évidence (circuit, type de canalisation, appareil de plomberie)
export function foc3(){if(S.mode!=='3d')return null;const v=S.v;
 if(v.k==='circ'&&C.circuits[v.id])return{k:'circ',id:v.id};
 if(v.k==='dev'&&S.layer==='elec'&&C.elec[v.id]){const d=C.elec[v.id],ci=topoCirc(d);return ci&&C.circuits[ci]?{k:'circ',id:ci,dev:d.id}:{k:'edev',id:d.id,dev:d.id}}
 if(v.k==='dev'&&S.layer==='plomb'&&C.plomb[v.id]){const d=C.plomb[v.id],c=pCalc(d),ids=new Set([d.id]);for(const t of['ef','ec','ev'])if(c[t]&&c[t].src)ids.add(c[t].src.id);return{k:'pdev',id:d.id,ids,dev:d.id}}
 if(v.k==='net3')return{k:'pt',t:v.t};return null}
export const netOf=h=>h.object.userData.net||(h.object.userData.nets&&h.instanceId!=null?h.object.userData.nets[h.instanceId]:null);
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
export const PCOL={ef:'#2e86de',ec:'#e4572e',ev:'#8a6d3b'},PNAME={ef:'Eau froide',ec:'Eau chaude',ev:'Évacuations'};
// sélection d'un câble ou d'un tuyau : le plus proche du clic à l'écran
export function segAt(px,py,W,H){let best=11,hit=null;const pr=p=>{const v=new THREE.Vector3(p[0],p[1],p[2]).project(G3.cam);return[(v.x+1)/2*W,(1-v.y)/2*H,v.z]};
 for(const s of G3.segs||[]){const a=pr(s.a),b=pr(s.b),dx=b[0]-a[0],dy=b[1]-a[1],l2=dx*dx+dy*dy||1e-9,t=Math.max(0,Math.min(1,((px-a[0])*dx+(py-a[1])*dy)/l2)),d=Math.hypot(a[0]+t*dx-px,a[1]+t*dy-py);if(d<best){best=d;hit=s.net}}
 return hit}
export function vNet3(t){const L=plive().filter(d=>t==='ev'?PK[d.kind]?.ev:t==='ec'?(PK[d.kind]?.ec||d.ec)&&!PK[d.kind]?.src:PK[d.kind]?.ef),N=pNet();
 return`${back('Maison 3D')}<p class="kick">Plomberie · réseau</p><h2><i class="dot3" style="--c:${PCOL[t]}"></i>${PNAME[t]}</h2>
 <p class="lead">${t==='ev'?'Évacuations PVC vers les chutes, avec une pente de 1 à 3 cm par mètre.':t==='ec'?'Depuis le chauffe-eau, directement ou par la nourrice.':`Depuis l'arrivée d'eau : tuyau principal PER Ø${N.main}.`} Touchez le vide pour tout réafficher.</p>
 <h3>${pl(L.length,'équipement')}</h3>${L.map(d=>{const c=pCalc(d),x=c[t];return`<button class="crow" data-pdev3="${esc(d.id)}"><i style="--c:${PCOL[t]}"></i><span><b>${esc(PK[d.kind].n)}</b><small>${esc(lvlName(d.lvl))}${x?` · ${t==='ev'?`PVC Ø${x.dia}${x.len?' · '+x.len+' m':''}`:`${pipe(x.per)}${x.len?' · '+x.len+' m':''}`}`:''}</small></span></button>`}).join('')}`}
export function vCond(cd,sec,K,d){if(!cd)return'';const mt=cd.mate,mr=mt?roomAt(mt.lvl,mt.x,mt.y):null,mw=mt?`${mr?mr.n:'?'}${mt.lvl!==d.lvl?' ('+lvlName(mt.lvl)+')':''}`:'';return`<h3>Raccordement</h3><div class="conds">${cd.map(k=>`<div><i style="background:${CND[k][1]}"></i><span><b>${CND[k][0]}</b><small>Fil ${CND[k][2]} · ${fr(sec)} mm²</small></span></div>`).join('')}</div>
 ${mt?`<p class="note">Va-et-vient couplé avec celui de <b>${esc(mw)}</b> : deux navettes relient les deux interrupteurs en passant par les boîtes de dérivation. ${cd[0]==='P'?'Ce côté reçoit la phase.':'Ce côté renvoie le retour lampe vers les points lumineux.'}</p>`:K&&K.f==='cmd'?'<p class="note">L\'interrupteur coupe la phase : le retour lampe repart vers le point lumineux. Pas de neutre à l\'interrupteur.</p>':K&&K.f==='light'&&cd[0]==='R'?'<p class="note">La phase arrive commandée par l\'interrupteur (retour lampe) ; neutre et terre viennent directement du circuit.</p>':'<p class="note">Couleurs imposées : bleu clair pour le neutre, vert/jaune pour la terre ; la phase peut être de toute autre couleur.</p>'}`}
/* Repères d'état posés au milieu des pièces (mode « Couleurs des travaux ») : un jeton, avec une pastille rouge s'il y a une tâche en retard. */
const ICO={todo:'<rect x="35" y="40" width="58" height="52" rx="7"/><path d="M35 58H93M51 32V46M77 32V46"/>',doing:'<path d="M42 92 72 58" stroke-width="13"/><path d="M57 39 87 65" stroke-width="25" stroke-linecap="butt"/>',done:'<path d="M42 66 57 81 87 49"/>',late:'<path d="M64 38V70M64 86V87"/>'};
/** Face d'un jeton (128 × 128). p : part des travaux faite, de 0 à 1. */
export const markFace=(k,p=0,s=20)=>{const C=2*Math.PI*56,sg='fill="none" stroke-linecap="round" stroke-linejoin="round"';return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="${s}" height="${s}"><circle cx="64" cy="64" r="64" fill="${{todo:'#ffffff',doing:'#ffffff',done:'#1f8a4c',late:'#c62828'}[k]}"/>${k==='todo'?'<circle cx="64" cy="64" r="58" fill="none" stroke="#6b7078" stroke-width="11"/>':k==='doing'?`<circle cx="64" cy="64" r="56" fill="none" stroke="#dddddb" stroke-width="13"/><circle cx="64" cy="64" r="56" fill="none" stroke="#16171b" stroke-width="13" stroke-dasharray="${C*p} ${C}" transform="rotate(-90 64 64)"/>`:''}<g ${sg} stroke="${{todo:'#4b4f56',doing:'#16171b',done:'#fff',late:'#fff'}[k]}" stroke-width="${{todo:8,doing:9,done:13,late:14}[k]}">${ICO[k]}</g></svg>`};
export const MARK={todo:['Travaux à venir'],doing:['En travaux'],done:['Terminée'],late:['En retard']};
export const markSvg=k=>markFace(k,.5);
/** Les jetons se tournent vers la caméra (rotation autour de la verticale seulement). */
function faceMarks(){if(!G3.marks)return;const c=G3.cam.position;G3.marks=G3.marks.filter(g=>g.parent);for(const g of G3.marks){const p=new THREE.Vector3();g.getWorldPosition(p);g.rotation.y=Math.atan2(c.x-p.x,c.z-p.z)}}
let roofInit=false;
/** Reconstruit la maquette ; le toit y est vérifié une seule fois (roofOnce). */
export function build3(fit){return roofOnce(()=>{
 // Téléphone, première 3D sans toiture dessinée : toit masqué, on voit les pièces (audit passe 2, N20). Sur ordinateur, la maison
 // se montre entière, toit compris, et « Vue » le retire (refonte)
 if(!roofInit&&!G3.hold){roofInit=true;if(S.phone&&!roofDrawn()&&S.roof){S.roof=false;queueMicrotask(()=>import('./tools').then(m=>m.toolsUI()))}}
 if(!G3.r||S.mode!=='3d')return;
 MQ.construire(fit);nommer3()})}
/** Nom de la vue 3D pour un lecteur d'écran : ce qu'elle montre, et les touches (audit passe 4, Q68). */
const plu=(n,un,des)=>n+' '+(n>1?des:un);
function nommer3(){const cv=G3.r.domElement;if(cv.parentElement!==$('#three')||G3.hold&&!S.walk||S.walk?.prep)return;
 const L=visLevels(),R=L.flatMap(l=>roomsOf(l.id)).filter(r=>r.type!=='exterieur'),n=k=>R.filter(r=>roomCat(r)===k).length,d=n('doing'),t=n('todo'),r=S.walk&&C.rooms[S.walk.rid];
 cv.setAttribute('role','img');cv.tabIndex=0;
 cv.setAttribute('aria-label',r?`Visite de la maison en 3D : ${r.n}`:`Maison en 3D : ${plu(L.length,'niveau','niveaux')}, ${plu(R.length,'pièce','pièces')}${d?`, ${d} en travaux`:''}${t?`, ${d?t:plu(t,'pièce','pièces')} avec des travaux à venir`:''}${repere3()?`. ${lvlName(repere3())} mis en évidence`:''}`);
 cv.setAttribute('aria-description',r?'Flèches pour avancer et se décaler, plus et moins pour zoomer, Échap pour quitter la visite.':'Flèches pour tourner et incliner la vue, plus et moins pour zoomer, Origine pour voir toute la maison.')}
/** Tourne (da), incline (dp) et rapproche (z) la vue autour de la maison, dans les limites de la souris ; doux : avec une transition. */
export function turn3(da,dp,z,doux=true){if(!G3.r||S.walk||S.mode!=='3d')return;stop3();
 const c=G3.ctl,cam=G3.cam,pos=cam.position.clone(),tgt=c.target.clone(),s=new THREE.Spherical().setFromVector3(pos.clone().sub(tgt));
 s.theta+=da;s.phi=Math.max(c.minPolarAngle,Math.min(c.maxPolarAngle,s.phi+dp));s.radius=Math.max(c.minDistance,Math.min(c.maxDistance,s.radius*z));
 cam.position.setFromSpherical(s).add(tgt);G3.hold=true;try{c.update()}finally{G3.hold=false}
 if(doux&&!calm())play3(G3,{pos,tgt},[],0,render3,shadows3);else render3()}
/** Boutons de la vue (tools.ts) et touches : même effet. */
const V3D={left:[-Math.PI/6,0,1],right:[Math.PI/6,0,1],up:[0,-Math.PI/18,1],down:[0,Math.PI/18,1],in:[0,0,1/1.3],out:[0,0,1.3]};
export function view3(k,doux){if(k==='fit'){niv3=null;build3(true)}else turn3(...V3D[k],doux)}
const KEY3={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down','+':'in','=':'in','-':'out',Home:'fit'};
/** Vue de dessus : caméra à la verticale, nord en haut comme sur le plan (pas de perspective : un carré reste carré). */
export function render3(){if(!G3.r||S.mode!=='3d'||G3.hold)return;faceMarks();markShadows();G3.r.render(G3.sc,G3.cam);labels3();REST.f?.();
 // toit : relief léger ou complet, choisi quand la vue s'arrête (toit-relief.ts)
 clearTimeout(reliefT);if(G3.toit){MQ.rythme();reliefT=setTimeout(()=>{if(G3.r&&S.mode==='3d'&&MQ.relief()){shadows3();render3()}},200)}}
let reliefT=0;
/** Prévenu après chaque image : la visite se prépare quand la 3D ne bouge plus (walk.ts). G3.hold : construire sans dessiner. */
export const REST={f:null};
/** Les ombres seront recalculées à la prochaine image. */
export function shadows3(){if(G3.r)G3.r.shadowMap.needsUpdate=true}
/** Les jetons tournent avec la caméra, donc leur ombre aussi : elle est remise à jour une fois, quand la vue s'arrête. */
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
  const mk=!N3()&&S.color!=='type'&&MARK[roomCat(r)],lp=rlabel(r),v=new THREE.Vector3(lp[0],E[l.id]+i*gap+(mk?Math.max(.55,Math.min(1.1,rroom(r)*1.1))*1.12+.75:.3),lp[1]).project(G3.cam);const x=(v.x+1)/2*W,y=(1-v.y)/2*H;if(x<0||y<0||x>W||y>H)continue;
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
$('#three').addEventListener('keydown',e=>{const k=KEY3[e.key];if(!k||S.walk||e.ctrlKey||e.metaKey||e.altKey)return;e.preventDefault();e.stopPropagation();view3(k,!e.repeat)});
// un niveau choisi dans la 3D remplace celui du plan
$('#tools').addEventListener('click',e=>{if(e.target.closest('[data-v3]'))niv3=null},true);
$('#labels').addEventListener('click',e=>{const b=e.target.closest('[data-lab]');if(b)selectRoom(b.dataset.lab)});
const encore=()=>{if(!G3.net)return;G3.net=false;if(S.mode==='3d')renderAll(true)};
document.addEventListener('click',e=>{if(e.target.closest('[data-re3]'))encore()});addEventListener('online',encore);
}
