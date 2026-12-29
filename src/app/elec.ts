// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { pillL } from './phase';
import { area } from './derive';
import { back, pl } from './panels';
import { commit, put, toast } from './save';
import { cTopo, dCond, vCond } from './scene3d';
import { C, S, elevs, esc, inRoom, levels, lvlName, m2, meta, nearSide, r3, rlabel, roomsOf, snap, toU, uid, unit, ust } from './state';
import { V } from './vars';

// Repères NF C 15-100 (logement), simplifiés : à faire valider par un électricien.
// appareil : {id,lvl,kind,x,y,h,wd (mur : n|s|e|w|''),circ,st:'neuf'|'garder'|'deplacer'|'supprimer',pw,notes}
// circuit  : {id,n,type,sec,A,grp (n° d'interrupteur différentiel),lvl}
export const EF={prise:'Prises',light:'Éclairage',cmd:'Commandes',app:'Équipements',heat:'Chauffage & eau',com:'Communication',secu:'Sécurité & tableau'};
export const EK={
 prise:{n:'Prise 16 A',f:'prise',ct:'prises',h:.3,wall:1,g:'dots'},
 prisePT:{n:'Prise plan de travail',f:'prise',ct:'prises',h:1.1,wall:1,g:'dots',pt:1},
 priseExt:{n:'Prise extérieure étanche',f:'prise',ct:'prises',h:.3,wall:1,g:'dots'},
 dcl:{n:'Point lumineux (DCL)',f:'light',ct:'eclairage',ceil:1,g:'x'},
 applique:{n:'Applique murale',f:'light',ct:'eclairage',h:1.8,wall:1,g:'x'},
 spot:{n:'Spot encastré',f:'light',ct:'eclairage',ceil:1,g:'spot'},
 inter:{n:'Interrupteur simple',f:'cmd',ct:'eclairage',h:1.1,wall:1,g:'sw1',np:1},
 vv:{n:'Va-et-vient',f:'cmd',ct:'eclairage',h:1.1,wall:1,g:'sw2',np:1},
 pouss:{n:'Bouton poussoir (télérupteur)',f:'cmd',ct:'eclairage',h:1.1,wall:1,g:'push',np:1},
 plaque:{n:'Plaque de cuisson 32 A',f:'app',ct:'cuisson',h:.12,wall:1,lab:'32'},
 four:{n:'Four',f:'app',ct:'spe',h:.3,wall:1,lab:'F'},
 lv:{n:'Lave-vaisselle',f:'app',ct:'spe',h:.3,wall:1,lab:'LV'},
 ll:{n:'Lave-linge',f:'app',ct:'spe',h:.3,wall:1,lab:'LL',typeA:1},
 sl:{n:'Sèche-linge',f:'app',ct:'spe',h:.3,wall:1,lab:'SL'},
 cong:{n:'Congélateur',f:'app',ct:'spe',h:.3,wall:1,lab:'CG'},
 radiateur:{n:'Radiateur électrique',f:'heat',ct:'chauffage',h:.15,wall:1,g:'rad',pw:1500},
 seche:{n:'Sèche-serviettes',f:'heat',ct:'chauffage',h:.6,wall:1,g:'rad',pw:750},
 ce:{n:'Chauffe-eau',f:'heat',ct:'ce',h:1.5,wall:1,lab:'CE',pw:2400},
 pac:{n:'Pompe à chaleur',f:'heat',ct:'pac',h:.3,wall:1,lab:'PAC',pw:3500},
 vmc:{n:'VMC',f:'heat',ct:'vmc',ceil:1,lab:'V'},
 volet:{n:'Volet roulant',f:'app',ct:'volets',h:2.2,wall:1,lab:'VR'},
 ve:{n:'Prise véhicule électrique',f:'app',ct:'ve',h:1,wall:1,lab:'VE'},
 rj45:{n:'Prise RJ45',f:'com',ct:'com',h:.3,wall:1,lab:'RJ'},
 tv:{n:'Prise TV',f:'com',ct:'com',h:.3,wall:1,lab:'TV'},
 daaf:{n:'Détecteur de fumée',f:'secu',ct:'',ceil:1,lab:'D'},
 tableau:{n:'Tableau électrique',f:'secu',ct:'',h:1.2,wall:1,g:'tab'}};
// types de circuits : section (mm²), disjoncteur (A), points maximum
export const CT={eclairage:{n:'Éclairage',sec:1.5,A:16,max:8},prises:{n:'Prises',sec:2.5,A:20,max:12},spe:{n:'Spécialisé',sec:2.5,A:20,max:1},
 cuisson:{n:'Cuisson',sec:6,A:32,max:1,typeA:1},chauffage:{n:'Chauffage',sec:1.5,A:16,max:99},ce:{n:'Chauffe-eau',sec:2.5,A:20,max:1},
 pac:{n:'Pompe à chaleur',sec:2.5,A:20,max:1},volets:{n:'Volets roulants',sec:1.5,A:16,max:99},vmc:{n:'VMC',sec:1.5,A:2,max:1},
 ve:{n:'Véhicule électrique',sec:2.5,A:20,max:1},com:{n:'Communication',sec:0,A:0,max:99}};
export const SECS=[1.5,2.5,4,6,10],AMAX={1.5:16,2.5:20,4:25,6:32,10:40},AMPS=[2,10,16,20,25,32,40],GAINE={1.5:16,2.5:20,4:20,6:25,10:32};
export const PAL=['#e4572e','#2e86de','#17a589','#a55eea','#f39c12','#c0392b','#16a085','#8e44ad','#d35400','#2c3e50','#27ae60','#e84393','#0097a7','#7f8c8d'];
export const EST={neuf:'À créer',garder:'Existant, conservé',deplacer:'Existant, à déplacer',supprimer:'Existant, à supprimer'};
export const devs=lid=>Object.values(C.elec).filter(d=>!lid||d.lvl===lid);
export const circs=()=>Object.values(C.circuits).sort((a,b)=>(a.o||0)-(b.o||0)||String(a.n).localeCompare(b.n));
export const live=d=>d.st!=='supprimer';
export const cdevs=c=>devs().filter(d=>d.circ===c.id&&live(d));
/** En 3D, les circuits sont colorés par usage (4 couleurs) plutôt qu'un par un. */
export const USE={light:['Éclairage','#e3a400'],prise:['Prises','#2f6fd6'],spe:['Gros équipements','#d6402b'],autre:['Autres','#8a8f98']};
export const cuse=c=>!c?'autre':c.type==='eclairage'?'light':c.type==='prises'?'prise':['spe','cuisson','ce','pac','ve','chauffage'].includes(c.type)?'spe':'autre';
export const ucol=c=>c?USE[cuse(c)][1]:'#8d8f96';
export const ccol=c=>c?PAL[(circs().indexOf(c)%PAL.length+PAL.length)%PAL.length]:'#8d8f96';
export const fr=v=>String(v).replace('.',',');
export function roomAt(lid,x,y){return roomsOf(lid).filter(r=>inRoom(r,x,y,.02)).sort((a,b)=>area(a)-area(b))[0]||null}
export function cMax(c){if(c.type==='prises')return c.kitchen?6:(+c.sec>=2.5?12:8);return(CT[c.type]||{}).max||99}
export const isPoint=d=>!(EK[d.kind]||{}).np;
export function cPts(c){return cdevs(c).filter(isPoint).length}
export function cPow(c){return cdevs(c).reduce((a,d)=>a+(+d.pw||0),0)}
// ---------- triphasé : alimentation 400 V, circuits triphasés et répartition des circuits sur trois phases ----------
export const tri=()=>meta().elecPh==='tri';
/** Types de circuits qui peuvent être triphasés (gros appareils). */
export const TRI_OK=['pac','ve','cuisson','ce','chauffage','spe'];
export const isTri=c=>!!(c&&tri()&&c.tri&&TRI_OK.includes(c.type));
/** Puissance retenue pour répartir les phases : celle des appareils, sinon un repère par type de circuit. */
const PDEF={eclairage:400,prises:1500,spe:2000,cuisson:6000,volets:300,vmc:50,ve:3700,ce:2400,pac:3500,chauffage:1500};
export const cLoad=c=>cPow(c)||PDEF[c.type]||1000;
/** Phase de chaque circuit monophasé : celle choisie, sinon la moins chargée (les plus gros d'abord). */
export function phaseMap(keep=true){const cs=circs().filter(c=>c.type!=='com'&&cdevs(c).length),L=[0,0,0],M={};
 for(const c of cs)if(isTri(c))for(let i=0;i<3;i++)L[i]+=cLoad(c)/3;
 const mono=cs.filter(c=>!isTri(c));
 if(keep)for(const c of mono)if(+c.ph>=1&&+c.ph<=3){M[c.id]=+c.ph;L[+c.ph-1]+=cLoad(c)}
 for(const c of mono.filter(c=>!M[c.id]).sort((a,b)=>cLoad(b)-cLoad(a))){const i=L.indexOf(Math.min(...L));M[c.id]=i+1;L[i]+=cLoad(c)}
 return{M,L}}
/** Écart entre la phase la plus chargée et la moyenne, en %. */
export const phaseGap=L=>{const m=(L[0]+L[1]+L[2])/3;return m?Math.round((Math.max(...L)-m)/m*100):0};
// chauffage : section et calibre selon la puissance (230 V)
export function heatSpec(w){return w<=2250?{sec:1.5,A:10}:w<=3500?{sec:1.5,A:16}:w<=4500?{sec:2.5,A:20}:w<=5750?{sec:4,A:25}:{sec:6,A:32}}
export function suggest(c){const t=CT[c.type]||CT.prises;if(isTri(c)){const w=cPow(c)||PDEF[c.type]||0,ib=w/(Math.sqrt(3)*400),A=[16,20,25,32,40].find(a=>a>=ib)||40,sec=SECS.find(s=>(AMAX[s]||0)>=A)||10;
  // cuisson en triphasé : 5G2,5 sous 20 A au moins (NF C 15-100)
  return c.type==='cuisson'&&A<20?{sec:2.5,A:20}:{sec,A}}if(c.type==='chauffage')return heatSpec(cPow(c));if(c.type==='ce'||c.type==='pac'){const w=cPow(c);return w>3500?(w>4500?{sec:6,A:32}:{sec:4,A:25}):{sec:2.5,A:20}}
 if(c.type==='prises'&&c.kitchen)return{sec:2.5,A:20};return{sec:t.sec,A:t.A}}
// longueur de câble estimée : chaînage au plus proche voisin depuis le tableau, en parcours d'équerre, + descentes
export function tab(){return devs().find(d=>d.kind==='tableau'&&live(d))||null}
export function cRun(c){const T=tab(),E=elevs(),ds=cdevs(c);if(!ds.length)return{len:0,far:0};
 const byL={};for(const d of ds)(byL[d.lvl]=byL[d.lvl]||[]).push(d);let len=0,far=0;
 for(const lid in byL){let cur=T&&T.lvl===lid?{x:T.x,y:T.y}:null,base=0;
  if(T&&T.lvl!==lid){base=Math.abs((E[lid]||0)-(E[T.lvl]||0))+1;cur=null}
  const rest=byL[lid].slice(),hL=+(C.levels[lid]||{}).h||2.5;let acc=base;
  if(!cur&&T){cur={x:T.x,y:T.y}}if(!cur)cur={x:rest[0].x,y:rest[0].y};
  len+=base;
  while(rest.length){let bi=0,bd=1e9;rest.forEach((d,i)=>{const dd=Math.abs(d.x-cur.x)+Math.abs(d.y-cur.y);if(dd<bd){bd=dd;bi=i}});
   const d=rest.splice(bi,1)[0],drop=(EK[d.kind]||{}).ceil?.3:Math.max(.3,hL-(+d.h||0));acc+=bd+drop;len+=bd+drop*2;far=Math.max(far,acc);cur=d}}
 return{len:Math.ceil(len*1.15),far:far*1.1}}
export function cIb(c){const ds=cdevs(c);if(isTri(c)){const w=cPow(c);return w?w/(Math.sqrt(3)*400):(+c.A||16)}if(c.type==='eclairage')return Math.min(+c.A||16,ds.filter(isPoint).length*.5+.5);if(c.type==='prises')return(+c.A||16)/2;
 const w=cPow(c);return w?w/230:(+c.A||16)}
export function cDrop(c){if(!+c.sec)return 0;const{far}=cRun(c);return isTri(c)?Math.sqrt(3)*.0225*far*cIb(c)/+c.sec/400*100:2*.0225*far*cIb(c)/+c.sec/230*100}
/** Câble : 3 conducteurs en monophasé (phase, neutre, terre), 5 en triphasé (3 phases, neutre, terre). */
export const cCable=c=>`${isTri(c)?'5G':'3G'}${fr(c.sec)}`;
export function cWarn(c){const w=[],n=cPts(c),mx=cMax(c),t=CT[c.type];if(!t||c.type==='com')return w;
 if(c.tri&&!tri()&&TRI_OK.includes(c.type))w.push('Circuit prévu en triphasé, mais la maison est alimentée en monophasé (tableau électrique)');
 if(n>mx)w.push(`${n} points pour ${mx} maximum : créez un second circuit`);
 if(+c.A>(AMAX[+c.sec]||0))w.push(`Disjoncteur ${c.A} A trop fort pour du ${fr(c.sec)} mm² (max ${AMAX[+c.sec]} A)`);
 const sg=suggest(c);if(+c.sec<sg.sec)w.push(`Section recommandée : ${fr(sg.sec)} mm² (${sg.A} A)`);
 if(c.type==='prises'&&+c.sec===1.5&&+c.A>16)w.push('Prises en 1,5 mm² : disjoncteur 16 A maximum');
 const dr=cDrop(c),lim=c.type==='eclairage'?3:5;if(dr>lim)w.push(`Chute de tension estimée ${fr(dr.toFixed(1))} % (max ${lim} %) : augmentez la section`);
 if((t.typeA||cdevs(c).some(d=>(EK[d.kind]||{}).typeA))&&grpType(c.grp)!=='A')w.push('Doit être protégé par un interrupteur différentiel de type A');
 return w}
// interrupteurs différentiels 30 mA
export function grpCount(){const s=Object.values(C.rooms).filter(r=>r.type!=='exterieur').reduce((a,r)=>a+area(r),0),n=circs().filter(c=>c.type!=='com').length;
 return Math.max(s<=35?1:s<=100?2:3,Math.ceil(n/8),...circs().map(c=>+c.grp||1))}
export const grpType=g=>(meta().idTypes||{})[g]||(+g===1?'A':'AC');
export function autoGroups(){const cs=circs().filter(c=>c.type!=='com'),hab=Object.values(C.rooms).filter(r=>r.type!=='exterieur').reduce((a,r)=>a+area(r),0);
 const G=Math.max(hab<=35?1:hab<=100?2:3,Math.ceil(cs.length/8),1),need=c=>CT[c.type]?.typeA||cdevs(c).some(d=>(EK[d.kind]||{}).typeA);
 const cnt={};for(let g=1;g<=G;g++)cnt[g]=0;const out=[];
 for(const c of cs.filter(need)){out.push([c,1]);cnt[1]++}
 let g=G>1?2:1;for(const c of cs.filter(c=>!need(c))){let t=0;while(cnt[g]>=8&&t<G){g=g%G+1;t++}out.push([c,g]);cnt[g]++;g=g%G+1}
 return out}
// minimum par pièce
export function roomNeeds(r){const a=area(r),t=r.type;let P=0,L=1,R=0,ex={};
 if(t==='sejour'){P=Math.max(5,Math.min(7,Math.ceil(a/4)));R=2}
 else if(t==='chambre'||t==='bureau'){P=3;R=1}
 else if(t==='cuisine'){P=a>4?6:3;ex.pt=a>4?4:0;ex.plaque=1;ex.spe=2}
 else if(t==='sdb'){P=1}else if(t==='entree'){P=a>4?1:0}else if(t==='garage'||t==='cave'||t==='buanderie'){P=1}
 else if(t==='combles'){P=a>=9?3:1}else if(t==='exterieur'){L=0}
 return{P,L,R,...ex}}
export function roomCheck(r){const ds=devs(r.lvl).filter(d=>live(d)&&roomAt(r.lvl,d.x,d.y)?.id===r.id),k=x=>ds.filter(d=>x.includes(d.kind)).length,N=roomNeeds(r),m=[];
 const P=k(['prise','prisePT']),L=k(['dcl','applique','spot']),R=k(['rj45']),pt=k(['prisePT']);
 if(P<N.P)m.push(pl(N.P-P,'prise'));if(N.pt&&pt<N.pt)m.push(`${N.pt-pt} au plan de travail`);if(L<N.L)m.push('1 point lumineux');if(R<N.R)m.push(pl(N.R-R,'prise RJ45','prises RJ45'));
 if(N.plaque&&!k(['plaque']))m.push('le circuit plaque de cuisson');if(N.spe&&k(['four','lv','ll','sl','cong'])<N.spe)m.push(pl(N.spe-k(['four','lv','ll','sl','cong']),'circuit spécialisé','circuits spécialisés'));
 if(L&&!k(['inter','vv','pouss'])&&r.type!=='exterieur')m.push('une commande d\'éclairage');
 return{ok:!m.length,m,P,L,R}}
export function houseChecks(){const w=[],D=devs().filter(live);
 if(!D.length)return w;
 if(!D.some(d=>d.kind==='tableau'))w.push('Placez le tableau électrique : les longueurs de câble sont calculées depuis lui.');
 if(!D.some(d=>d.kind==='daaf'))w.push('Un détecteur de fumée est obligatoire (un par niveau conseillé).');
 const sp=circs().filter(c=>c.type==='spe'&&cdevs(c).length).length;if(sp<3)w.push(`${pl(sp,'circuit spécialisé','circuits spécialisés')} : 3 minimum (lave-linge, lave-vaisselle, four…).`);
 if(!circs().some(c=>c.type==='cuisson'&&cdevs(c).length))w.push('Pas de circuit cuisson 32 A (plaque) : obligatoire.');
 return w}
export function wallSnap(p,lid){const r=roomAt(lid,p.x,p.y);if(!r)return null;const sd=nearSide(r,p);if(!sd)return null;
 const off=.12,al=sd.dir==='h'?p.x:p.y,v=sd.a1-sd.a0<2*off?(sd.a0+sd.a1)/2:Math.min(sd.a1-off,Math.max(sd.a0+off,al)),pe=r3(sd.line+sd.n*off);
 return sd.dir==='h'?{x:snap(v),y:pe,wd:sd.c}:{x:pe,y:snap(v),wd:sd.c}}
export function devPos(kind,p,lid){const K=EK[kind];if(K.wall){const s=wallSnap(p,lid);if(s)return s}
 const r=roomAt(lid,p.x,p.y);if(K.ceil&&r){const[cx,cy]=rlabel(r);if(Math.hypot(p.x-cx,p.y-cy)<.45)return{x:r3(cx),y:r3(cy),wd:''}};return{x:snap(p.x),y:snap(p.y),wd:''}}
export function lvlShort(lid){const n=lvlName(lid);return n==='Rez-de-chaussée'?'RDC':n}
V.CSEQ=0;export function newCircuit(type,lid,name,extra={}){const id=uid('c'),t=CT[type],sameT=circs().filter(c=>c.type===type&&c.lvl===lid&&!!c.kitchen===!!extra.kitchen).length;
 const c={id,type,lvl:lid,n:name||`${t.n} ${lvlShort(lid)}${sameT?' '+(sameT+1):''}`,sec:t.sec,A:t.A,grp:t.typeA?1:Math.min(grpCount(),2),o:(Date.now()%1e9)*100+(++V.CSEQ%100),...extra};
 if(type==='com'){c.sec=0;c.A=0;c.grp=0}put('circuits',c);return c}
// rattache un appareil au bon circuit (en créer un si besoin)
export function autoCirc(d){const K=EK[d.kind];if(!K||!K.ct||!live(d))return'';const r=roomAt(d.lvl,d.x,d.y),kit=K.f==='prise'&&r&&r.type==='cuisine';
 if(['spe','cuisson','ce','pac','ve','vmc'].includes(K.ct))return newCircuit(K.ct,d.lvl,K.n+(r&&K.ct==='spe'?'':'')).id;
 if(K.ct==='chauffage'){const ex=circs().find(c=>c.type==='chauffage'&&c.lvl===d.lvl&&cPow(c)+(+d.pw||0)<=3500);if(ex)return ex.id;return newCircuit('chauffage',d.lvl).id}
 const ok=circs().filter(c=>c.type===K.ct&&(K.ct==='com'||c.lvl===d.lvl)&&!!c.kitchen===!!kit&&(isPoint(d)?cPts(c)<cMax(c):true));
 if(ok.length)return ok.sort((a,b)=>(b.lvl===d.lvl)-(a.lvl===d.lvl))[0].id;
 if(K.ct==='com')return newCircuit('com',d.lvl,'Communication').id;
 return newCircuit(K.ct,d.lvl,kit?'Prises cuisine':'',kit?{kitchen:1}:{}).id}
export function placeDev(p){const kind=S.devKind,K=EK[kind];if(!K)return;const lid=S.lvl,pos=devPos(kind,p,lid);
 if(!roomAt(lid,pos.x,pos.y)&&kind!=='priseExt'&&kind!=='ve'){toast('Placez l\'équipement dans une pièce',false);return}
 if(kind==='tableau'&&tab()){toast('Il y a déjà un tableau : déplacez-le',false);return}
 const id=uid('e');S.selD=id;S.v={k:'dev',id};
 commit('Ajouté : '+K.n,()=>{const d={id,lvl:lid,kind,x:pos.x,y:pos.y,wd:pos.wd,h:K.ceil?0:K.h,st:'neuf',pw:K.pw||0,notes:'',circ:''};d.circ=autoCirc(d);put('elec',d)})}
export function devSvg(d,u,on){const K=EK[d.kind]||EK.prise,c=C.circuits[d.circ],col=d.st==='supprimer'?'#9aa3ad':K.f==='secu'?'#16171b':ccol(c),r=9*u,x=d.x,y=d.y,fo=S.circFocus&&d.circ!==S.circFocus?' opacity=".25"':'';
 let g='';if(d.wd&&r<.12){const v={n:[0,-1],s:[0,1],w:[-1,0],e:[1,0]}[d.wd];g+=`<path d="M${x+v[0]*r} ${y+v[1]*r}L${x+v[0]*.12} ${y+v[1]*.12}" stroke="${col}" stroke-width="${2*u}"/>`}
 const fill=d.st==='garder'?'#eef0f2':'#fff',da=d.st==='deplacer'||d.st==='supprimer'?` stroke-dasharray="${3*u} ${2*u}"`:'';
 if(K.g==='tab')g+=`<rect x="${x-r*1.3}" y="${y-r*.9}" width="${r*2.6}" height="${r*1.8}" rx="${2*u}" fill="#16171b"/><path d="M${x+r*.15} ${y-r*.6}l${-r*.5} ${r*.7}h${r*.45}l${-r*.25} ${r*.55}l${r*.65} ${-r*.8}h${-r*.45}z" fill="#ffd23f"/>`;
 else{g+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${col}" stroke-width="${2.2*u}"${da}/>`;const k=K.g,s=r*.55;
  if(k==='dots')g+=`<circle cx="${x-r*.32}" cy="${y}" r="${1.6*u}" fill="#16171b"/><circle cx="${x+r*.32}" cy="${y}" r="${1.6*u}" fill="#16171b"/>`+(K.pt?`<path d="M${x-s} ${y+r*.5}h${2*s}" stroke="#16171b" stroke-width="${1.4*u}"/>`:'');
  else if(k==='x')g+=`<path d="M${x-s} ${y-s}L${x+s} ${y+s}M${x+s} ${y-s}L${x-s} ${y+s}" stroke="#16171b" stroke-width="${1.6*u}"/>`;
  else if(k==='spot')g+=`<circle cx="${x}" cy="${y}" r="${3*u}" fill="#16171b"/>`;
  else if(k==='sw1')g+=`<circle cx="${x}" cy="${y}" r="${2*u}" fill="#16171b"/><path d="M${x} ${y}L${x+s} ${y-s}l${2.5*u} ${2.5*u}" fill="none" stroke="#16171b" stroke-width="${1.5*u}"/>`;
  else if(k==='sw2')g+=`<circle cx="${x}" cy="${y}" r="${2*u}" fill="#16171b"/><path d="M${x} ${y}L${x+s} ${y-s}l${2.5*u} ${2.5*u}M${x} ${y}L${x-s} ${y+s}l${-2.5*u} ${-2.5*u}" fill="none" stroke="#16171b" stroke-width="${1.5*u}"/>`;
  else if(k==='push')g+=`<circle cx="${x}" cy="${y}" r="${3.5*u}" fill="none" stroke="#16171b" stroke-width="${1.5*u}"/><circle cx="${x}" cy="${y}" r="${1.5*u}" fill="#16171b"/>`;
  else if(k==='rad')g+=`<path d="M${x-s} ${y}q${s/4} ${-s} ${s/2} 0t${s/2} 0t${s/2} 0t${s/2} 0" fill="none" stroke="#16171b" stroke-width="${1.5*u}"/>`;
  else g+=`<text x="${x}" y="${y+r*.36}" text-anchor="middle" font-size="${(K.lab||'').length>2?r*.72:r}" font-weight="800" fill="${K.f==='secu'?'#c0392b':'#16171b'}">${K.lab||''}</text>`;
  if(d.st==='supprimer')g+=`<path d="M${x-r} ${y-r}L${x+r} ${y+r}" stroke="#c0392b" stroke-width="${2*u}"/>`}
 if(on)g=`<circle cx="${x}" cy="${y}" r="${r*1.65}" fill="none" stroke="var(--acc)" stroke-width="${2.5*u}"/>`+g;
 return`<g data-dev="${esc(d.id)}" style="cursor:${S.tool==='select'?'move':'inherit'}"${fo}><circle cx="${x}" cy="${y}" r="${r*1.6}" fill="transparent"/>${g}</g>`}
export function wiresSvg(lid,u){if(!S.wires)return'';let o='';const hl=S.circFocus||(S.v.k==='circ'?S.v.id:null);
 for(const c of circs()){if(!cdevs(c).length)continue;const tp=cTopo(c),col=ccol(c),dim=hl&&hl!==c.id,op=dim?(S.circFocus?.12:.3):.85,w=(hl===c.id?3.2:1.8)*u;let pa='',pn='';
  for(const l of tp.L){if(l.a.lvl!==lid||l.b.lvl!==lid)continue;const q=`M${l.a.x} ${l.a.y}L${l.b.x} ${l.a.y}L${l.b.x} ${l.b.y}`;if(l.k==='nav')pn+=q;else pa+=q}
  if(pa)o+=`<path d="${pa}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round" opacity="${op}"${c.type==='com'?` stroke-dasharray="${5*u} ${4*u}"`:''} pointer-events="none"/>`;
  if(pn)o+=`<path d="${pn}" fill="none" stroke="${col}" stroke-width="${w}" stroke-dasharray="${2*u} ${3*u}" opacity="${op}" pointer-events="none"/>`;
  for(const b of tp.B)if(b.lvl===lid){const z=8*u;o+=`<rect x="${b.x-z/2}" y="${b.y-z/2}" width="${z}" height="${z}" rx="${1.5*u}" fill="#fff" stroke="${col}" stroke-width="${1.8*u}" opacity="${dim?op:1}" pointer-events="none"/><path d="M${b.x-z/2} ${b.y-z/2}L${b.x+z/2} ${b.y+z/2}" stroke="${col}" stroke-width="${1.2*u}" opacity="${dim?op:1}" pointer-events="none"/>`}}
 return o}
// ---------- vues ----------
export const ckIc='<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 7.5 5.5 11 12 3" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
export function vElec(){const tete=S.v.k==='reseau'?back('Électricité')+'<h2>Circuits et vérifications</h2>':'';return tete+corpsElec()}
function corpsElec(){const L=levels(),cl=C.levels[S.lvl],rs=roomsOf(S.lvl).filter(r=>r.type!=='exterieur'),cs=circs(),hw=houseChecks(),G=grpCount();
 const pal=Object.entries(EF).map(([f,fn])=>`<p class="note" style="margin:12px 0 6px;font-weight:700;color:var(--ink)">${fn}</p><div class="pal">${Object.entries(EK).filter(([,k])=>k.f===f).map(([k,K])=>`<button data-devk="${k}" aria-pressed="${S.tool==='dev'&&S.devKind===k}"><svg viewBox="-12 -12 24 24" width="26" height="26" aria-hidden="true">${devSvg({id:'_',kind:k,x:0,y:0,st:'neuf',wd:''},1,false).replace(/data-dev="[^"]*"/,'')}</svg><span>${esc(K.n)}</span></button>`).join('')}</div>`).join('');
 // le plan suffit : ce volet ne s'ouvre que par « Circuits et vérifications » ; sous le plan, sur une petite fenêtre, il reste entier
 const seul=S.v.k==='reseau';
 return`<div class="${seul?'res':'etr'}">${seul?'':`<p class="kick">Réseau électrique · ${esc(cl?cl.n:'')}</p><h2>Électricité</h2>
 <p class="lead">Choisissez un équipement puis touchez le plan : prises et interrupteurs se calent contre le mur, les points lumineux au centre de la pièce. Chaque équipement rejoint automatiquement un circuit conforme.</p>
 ${S.ro?'':pal}`}
 <div class="row2" style="margin-top:20px"><button class="b" data-etab>Tableau électrique</button><button class="b" data-emat>Liste de matériel</button></div>
 <label class="ck2"><input type="checkbox" data-wires${S.wires?' checked':''}> Afficher le tracé des circuits</label>
 ${hw.length?`<div class="warnb">${hw.map(x=>`<p>${esc(x)}</p>`).join('')}</div>`:''}
 <h3>Pièces de ce niveau</h3>${rs.length?rs.map(r=>{const k=roomCheck(r);return`<button class="chk" data-room="${esc(r.id)}"><span class="ok${k.ok?'':' no'}">${k.ok?ckIc:'!'}</span><span><b>${esc(r.n)}</b><small>${k.ok?'Conforme'+([k.P?pl(k.P,'prise'):'',k.L?pl(k.L,'point')+' lumineux':''].filter(Boolean).map((x,i)=>(i?', ':' : ')+x).join('')):'Manque '+esc(k.m.join(', '))}</small></span></button>`}).join(''):'<p class="note">Aucune pièce sur ce niveau.</p>'}
 <h3>Circuits</h3>${cs.length?cs.map(c=>{const w=cWarn(c),n=cdevs(c).length;return`<button class="crow" data-circ="${esc(c.id)}"><i style="--c:${ccol(c)}"></i><span><b>${esc(c.n)}</b><small>${c.type==='com'?pl(n,'prise'):`${isTri(c)?'Triphasé · ':''}${fr(c.sec)} mm² · ${c.A} A · ${CT[c.type]?.max<99?`${cPts(c)}/${cMax(c)} points`:pl(n,'équipement')} · ${cRun(c).len} m`}</small></span>${w.length?'<em>!</em>':''}</button>`}).join(''):'<p class="note">Les circuits apparaissent quand vous placez des équipements.</p>'}
 <p class="note">Repères simplifiés de la norme NF C 15-100 pour un logement. Faites valider votre installation par un électricien ; en rénovation complète, l'attestation Consuel est obligatoire pour la remise sous tension.</p></div>`}
export function vDev(d){const K=EK[d.kind]||EK.prise,r=roomAt(d.lvl,d.x,d.y),c=C.circuits[d.circ],cs=circs().filter(x=>K.ct&&(x.type===K.ct||(K.f==='prise'&&x.type==='prises')));
 return`${back('Électricité')}<p class="kick">${esc(lvlName(d.lvl))}${r?' · '+esc(r.n):''}</p><h2>${esc(K.n)}</h2>
 <div class="pills">${pillL('État','dst',Object.entries(EST),d.st||'neuf')}</div>
 ${K.ct?`<div class="fg"><label class="full">Circuit<select class="f" data-df="circ">${cs.map(x=>`<option value="${esc(x.id)}"${x.id===d.circ?' selected':''}>${esc(x.n)} · ${x.type==='com'?'courant faible':`${fr(x.sec)} mm² ${x.A} A`}</option>`).join('')}<option value="_new">+ Nouveau circuit</option>${d.circ?'':'<option value="" selected>Aucun</option>'}</select></label></div>
 ${c?`<button class="crow" data-circ="${esc(c.id)}" style="margin-top:8px"><i style="--c:${ccol(c)}"></i><span><b>${esc(c.n)}</b><small>${c.type==='com'?'Courant faible':`${fr(c.sec)} mm² · disjoncteur ${c.A} A · ${CT[c.type]?.max<99?`${cPts(c)}/${cMax(c)} points`:''}`}</small></span></button>`:''}`:''}
 <div class="fg f4">${K.ceil?'':`<label>Hauteur<span class="uin"><input class="f" type="number" step="${ust()}" min="0" inputmode="decimal" data-df="h" value="${toU(d.h)}"><i>${unit()}</i></span></label>`}
  ${K.pw?`<label>Puissance (W)<input class="f" type="number" step="50" min="0" inputmode="numeric" data-df="pw" value="${d.pw||0}"></label>`:''}</div>
 ${hNote(d,K)}
 ${c?vCond(dCond(d),c.sec,K,d):''}
 <div class="fg"><label class="full">Notes<textarea class="f" data-df="notes" placeholder="Modèle, gamme, commandé par…">${esc(d.notes||'')}</textarea></label></div>
 <div class="row2" style="margin-top:12px"><button class="b s" data-ddup="${esc(d.id)}">Dupliquer</button></div>
 <button class="del" data-ddel="${esc(d.id)}">Supprimer du plan</button>`}
export function hNote(d,K){const h=+d.h;if(K.ceil)return'';
 if(K.f==='prise'&&h<.05)return'<p class="note" style="color:var(--acc-t)">Une prise doit être à 5 cm du sol au moins (bas de l\'axe).</p>';
 if(d.kind==='plaque'&&h<.12)return'<p class="note" style="color:var(--acc-t)">Sortie 32 A : 12 cm du sol au moins.</p>';
 if(K.f==='cmd'&&(h<.9||h>1.3))return'<p class="note" style="color:var(--acc-t)">Commandes conseillées entre 0,90 et 1,30 m (accessibilité).</p>';
 return''}
export function vCirc(c){const ds=cdevs(c),w=cWarn(c),run=cRun(c),sg=suggest(c),G=grpCount(),dr=cDrop(c);
 const cnt={};for(const d of ds)cnt[d.kind]=(cnt[d.kind]||0)+1;
 return`${back('Électricité')}<p class="kick">Circuit · ${esc(CT[c.type]?.n||'')}</p>
 <input class="tt" data-cf="n" value="${esc(c.n)}" aria-label="Nom du circuit" style="border-bottom-color:${ccol(c)}">
 ${c.type==='com'?'<p class="lead">Courant faible : câble catégorie 6 (grade 3 TV) en étoile depuis le coffret de communication.</p>':`
 <div class="fg"><label>Type<select class="f" data-cf="type">${Object.entries(CT).filter(([k])=>k!=='com').map(([k,x])=>`<option value="${k}"${k===c.type?' selected':''}>${x.n}</option>`).join('')}</select></label>
  <label>Section<select class="f" data-cf="sec">${SECS.map(s=>`<option value="${s}"${s===+c.sec?' selected':''}>${fr(s)} mm²</option>`).join('')}</select></label>
  <label>Disjoncteur<select class="f" data-cf="A">${AMPS.map(a=>`<option value="${a}"${a===+c.A?' selected':''}>${a} A</option>`).join('')}</select></label>
  <label>Différentiel<select class="f" data-cf="grp">${Array.from({length:G},(_,i)=>i+1).map(g=>`<option value="${g}"${g===+c.grp?' selected':''}>ID ${g} · type ${grpType(g)}</option>`).join('')}</select></label>
  ${tri()&&!isTri(c)?`<label>Phase<select class="f" data-cf="ph"><option value="0"${+c.ph?'':' selected'}>Automatique (L${phaseMap().M[c.id]||1})</option>${[1,2,3].map(i=>`<option value="${i}"${+c.ph===i?' selected':''}>L${i}</option>`).join('')}</select></label>`:''}</div>
 ${tri()&&TRI_OK.includes(c.type)?`<label class="ck2"><input type="checkbox" data-cf="tri"${c.tri?' checked':''}> Circuit triphasé (400 V, câble 5 conducteurs, disjoncteur tétrapolaire)</label>`:''}
 ${(+c.sec!==sg.sec||+c.A!==sg.A)?`<button class="b s" data-csug style="margin-top:10px">Appliquer la recommandation : ${fr(sg.sec)} mm² · ${sg.A} A</button>`:''}
 <div class="facts"><div>Points<b>${CT[c.type]?.max<99?`${cPts(c)} / ${cMax(c)}`:ds.length}</b></div><div>Câble estimé<b>${run.len} m</b></div><div>Câble<b>${c.sec?cCable(c):'—'}${c.type==='eclairage'?`<small style="display:block;font-weight:500;color:var(--mute)">${pl(cTopo(c).B.length,'boîte')} de dérivation</small>`:''}</b></div><div>Chute de tension<b>${fr(dr.toFixed(1))} %</b></div>${cPow(c)?`<div>Puissance<b>${cPow(c)} W</b></div>`:''}</div>`}
 ${w.length?`<div class="warnb">${w.map(x=>`<p>${esc(x)}</p>`).join('')}</div>`:c.type==='com'?'':`<p class="okb">${ckIc} Circuit conforme aux repères de la norme.</p>`}
 <h3>Équipements</h3>${ds.length?Object.entries(cnt).map(([k,n])=>`<p style="margin:4px 0">${n} × ${esc(EK[k]?.n||k)}</p>`).join(''):'<p class="note">Aucun équipement.</p>'}
 <div class="row2" style="margin-top:12px"><button class="b s" data-cfocus="${esc(c.id)}" aria-pressed="${S.circFocus===c.id}">${S.circFocus===c.id?'Afficher tous les circuits':'Isoler sur le plan'}</button></div>
 ${S.confirm?.k==='circ'?`<p class="banner" style="margin-top:14px">Supprimer ce circuit ? Ses ${pl(ds.length,'équipement')} resteront sur le plan, sans circuit. <button class="b s" data-cdel2="${esc(c.id)}" style="margin-left:6px;border-color:var(--acc);color:var(--acc-t)">Supprimer</button></p>`:`<button class="del" data-cdel>Supprimer le circuit</button>`}
 <p class="note">Longueur estimée depuis le tableau en suivant les murs, descentes comprises, +15 %. Chute de tension calculée au point le plus éloigné.</p>`}
export function vTab(){const cs=circs().filter(c=>c.type!=='com'&&cdevs(c).length),G=grpCount(),rows=[],T3=tri(),PH=T3?phaseMap():null;let mod=0;
 // en triphasé, les appareils tétrapolaires (différentiel et disjoncteur d'un circuit triphasé) prennent 4 modules au lieu de 2
 for(let g=1;g<=G;g++){const gc=cs.filter(c=>(+c.grp||1)===g),t3=gc.some(isTri);mod+=(t3?4:2)+gc.reduce((a,c)=>a+(isTri(c)?3:1),0);rows.push({g,gc})}
 const un=cs.filter(c=>(+c.grp||1)>G),need=Math.ceil(mod*1.2),rang=Math.ceil(need/13);
 const warn=[];for(const r of rows){if(r.gc.length>8)warn.push(`ID ${r.g} : ${r.gc.length} circuits pour 8 maximum.`);if(r.gc.some(c=>CT[c.type]?.typeA||cdevs(c).some(d=>EK[d.kind]?.typeA))&&grpType(r.g)!=='A')warn.push(`ID ${r.g} protège la cuisson ou le lave-linge : il doit être de type A.`)}
 const s=Object.values(C.rooms).filter(r=>r.type!=='exterieur').reduce((a,r)=>a+area(r),0);
 return`${back('Électricité')}<p class="kick">Tableau · ${m2(s)} habitables</p><h2>Tableau électrique</h2>
 <div class="fg"><label class="full">Alimentation<select class="f" data-eph${S.ro?' disabled':''}><option value="mono"${T3?'':' selected'}>Monophasé 230 V (cas le plus courant)</option><option value="tri"${T3?' selected':''}>Triphasé 400 V</option></select></label></div>
 <p class="lead">${pl(cs.length,'circuit')}${T3&&cs.some(isTri)?` dont ${pl(cs.filter(isTri).length,'triphasé')}`:''} sur ${pl(G,'interrupteur')} différentiel${G>1?'s':''} 30 mA, ${mod} modules : prévoyez ${pl(rang,'rangée')} de 13 modules (20 % de réserve).</p>
 <div class="tabl">${rows.map(r=>`<div class="trow"><div class="mod id" data-idt="${r.g}" title="Changer le type"><b>ID ${r.g}</b><span>40 A · 30 mA</span><em>type ${grpType(r.g)}</em></div>${r.gc.map(c=>`<button class="mod" data-circ="${esc(c.id)}" style="--c:${ccol(c)}"><b>${c.A} A</b><span>${esc(c.n)}</span><em>${fr(c.sec)}${T3?` · ${isTri(c)?'3~':'L'+PH.M[c.id]}`:''}</em></button>`).join('')}${r.gc.length?'':'<span class="note" style="align-self:center;margin:0 10px">vide</span>'}</div>`).join('')}</div>
 <p class="note">Touchez un différentiel pour basculer entre type A et AC. Type A obligatoire pour plaque de cuisson et lave-linge, et conseillé partout.</p>
 ${warn.length?`<div class="warnb">${warn.map(x=>`<p>${esc(x)}</p>`).join('')}</div>`:''}
 ${S.ro?'':'<button class="b w" data-eauto>Répartir automatiquement les circuits</button>'}
 ${T3?(()=>{const L=PH.L,mx=Math.max(...L,1),gap=phaseGap(L);return`<h3>Répartition sur les phases</h3>${L.map((v,i)=>`<div class="lr"><span>Phase L${i+1}</span><span class="v">${fr((v/1000).toFixed(1))} kW</span><div class="bar" style="width:${v/mx*100}%"><i style="width:100%"></i></div></div>`).join('')}
 ${gap>25?`<div class="warnb"><p>Phases déséquilibrées : la plus chargée dépasse la moyenne de ${gap} %. Répartissez les gros circuits sur des phases différentes.</p></div>`:`<p class="okb">${ckIc} Phases équilibrées (écart de ${gap} %).</p>`}
 ${S.ro?'':'<button class="b s" data-ephbal>Équilibrer les phases automatiquement</button>'}
 <p class="note">Puissances d'après les équipements posés, sinon un repère par type de circuit. Les circuits triphasés (pompe à chaleur, borne de recharge, plaque…) se répartissent d'eux-mêmes sur les trois phases et passent par un différentiel et un disjoncteur tétrapolaires. Abonnement triphasé courant : 12 à 36 kVA.</p>`})():''}
 <p class="note">Nombre de différentiels selon la surface : 1 jusqu'à 35 m², 2 jusqu'à 100 m², 3 au-delà, et 8 circuits au plus par différentiel. Le disjoncteur de branchement (AGCP) est fourni par le gestionnaire du réseau.</p>`}
export function vMat(){const cs=circs(),bySec={},br={},D=devs().filter(d=>live(d)&&d.st!=='garder');let com=0;
 for(const c of cs){const L=cRun(c).len;if(!cdevs(c).length)continue;if(c.type==='com'){com+=L;continue}const t3=isTri(c),kk=(t3?'5G':'3G')+c.sec;bySec[kk]=(bySec[kk]||0)+L;const k=(t3?'tétrapolaires ':'')+c.A+' A';br[k]=(br[k]||0)+1}
 const cnt={};for(const d of D)cnt[d.kind]=(cnt[d.kind]||0)+1;const G=grpCount(),boxes=D.filter(d=>!EK[d.kind]?.ceil&&d.kind!=='tableau').length,dcl=D.filter(d=>['dcl','applique'].includes(d.kind)).length;
 const line=(a,b)=>`<div class="lr"><span>${a}</span><span class="v">${b}</span></div>`;
 let jb=0,nav=0;const E3=elevs();for(const c of cs){if(c.type!=='eclairage'||!cdevs(c).length)continue;const tp=cTopo(c);jb+=tp.B.length;for(const l of tp.L)if(l.cd&&l.cd.includes('N1'))nav+=2*(Math.abs(l.a.x-l.b.x)+Math.abs(l.a.y-l.b.y)+Math.abs((E3[l.a.lvl]||0)-(E3[l.b.lvl]||0))+(l.k==='drop'?1.5:0))}
 return`${back('Électricité')}<p class="kick">Électricité</p><h2>Liste de matériel</h2><p class="lead">Quantités estimées d'après le plan, pour demander des devis ou préparer vos achats.</p>
 <h3>Câbles et gaines</h3>${Object.keys(bySec).sort((a,b)=>parseFloat(a.slice(2))-parseFloat(b.slice(2))||a.localeCompare(b)).map(k=>{const s=+k.slice(2),t3=k[0]==='5';return line(`Câble ${k[0]}G${fr(s)} (ou fils H07V-U ${fr(s)} mm² sous gaine${t3?', 3 phases + neutre + terre':''})`,`${bySec[k]} m`)+line(`Gaine ICTA Ø${t3?Math.max(25,GAINE[s]||20):GAINE[s]||20}`,`${bySec[k]} m`)}).join('')||'<p class="note">Aucun circuit.</p>'}
 ${com?line('Câble RJ45 catégorie 6',`${com} m`):''}
 <h3>Tableau</h3>${line('Interrupteurs différentiels 40 A 30 mA'+(cs.some(c=>isTri(c)&&cdevs(c).length)?' (tétrapolaire pour ceux qui protègent un circuit triphasé)':''),`${G}`)}${Object.entries(br).sort(([a],[b])=>parseInt(a.replace(/\D+/,''))-parseInt(b.replace(/\D+/,''))||a.localeCompare(b)).map(([k,n])=>line('Disjoncteurs '+k,n)).join('')}
 <h3>Appareillage</h3>${Object.entries(cnt).map(([k,n])=>line(esc(EK[k]?.n||k),n)).join('')||'<p class="note">Aucun équipement.</p>'}
 ${line("Boîtes d'encastrement",boxes)}${jb?line('Boîtes de dérivation (plafond, éclairage)',jb):''}${nav?line('Fil H07V-U 1,5 mm² pour navettes (violet / noir)',`${Math.ceil(nav*1.15)} m`):''}${dcl?line('Douilles DCL (fiche + couvercle)',dcl):''}
 <p class="note">Les existants conservés ne sont pas comptés. Longueurs majorées de 15 % ; ajoutez les chutes et le passage réel des câbles.</p>`}

export function init(){}
