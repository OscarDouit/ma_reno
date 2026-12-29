// @ts-nocheck
/* Portes et fenêtres en 3D : leurs menuiseries et leurs volets. Chargé avec la maquette, jamais au démarrage. */
import { inPoly } from './geom';
import { OK, colHex, opCol, shutCol } from './openings';
import { box, mat, rbox } from './scene3d';
import { S, roomsOf } from './state';
import { netPts } from './thick';
import * as THREE from 'three';
import { reflet } from './couverture';
import { duRendu } from './rendu-3d';
import { vnoise, rng } from './tex';
import { biais } from './maquette';

/** Bois : fil vertical, veines et nœuds, dans la teinte choisie. */
const BOIS={};let FIL=null;
function bois(c){if(BOIS[c])return BOIS[c];if(!FIL){const cv=document.createElement('canvas');cv.width=256;cv.height=512;const x=cv.getContext('2d'),I=x.createImageData(256,512),R=rng(61),a=vnoise(26,3,R),b=vnoise(90,5,R),d=vnoise(5,4,R);for(let j=0;j<512;j++)for(let i=0;i<256;i++){const u=i/256,v=j/512,w=u+.05*d(u,v),g=255*(.68+.24*a(w,v)+.13*b(w,v)),o=(j*256+i)*4;I.data[o]=g;I.data[o+1]=g*.985;I.data[o+2]=g*.96;I.data[o+3]=255}x.putImageData(I,0,0);FIL=new THREE.CanvasTexture(cv);FIL.anisotropy=8}
 return BOIS[c]=new THREE.MeshStandardMaterial({color:new THREE.Color(c).multiplyScalar(1.12),map:FIL,roughness:.6})}
/** Vitre : elle reflète le ciel et laisse deviner la pièce. */
const vitre=()=>duRendu('vitre',()=>new THREE.MeshStandardMaterial({color:'#3d4f5c',transparent:true,opacity:.62,roughness:.04,metalness:.55,envMap:reflet(),envMapIntensity:1.5}));

/** det : vue détaillée, on montre aussi les battants des portes intérieures (ouverts, du côté où ils s'ouvrent). */
/** Ouverture en 3D. ob (façade) : épaisseur T et normale n vers l'extérieur ; la menuiserie est posée en tableau, près du nu extérieur,
   avec appui, volets ouverts contre la façade, petits bois, panneaux de porte. Teintes : o.col (menuiserie), o.colV (volets). */
export function opMesh(o,y,H,det,ob){const b=+o.sill||0,top=Math.min(H,b+(+o.h||2));if(top-b<.02)return;const w=+o.w||.8,h=o.dir==='h',k=o.kind,K=OK[k]||OK.porte;
 const sel=o.id===S.selO,hh=top-b,yc=y+(b+top)/2,ext=!!ob&&!!ob.n,T=ob?ob.T:.1,nn=ext?(h?ob.n[1]:ob.n[0]):1;
 const fc=sel?'#ff5b1f':colHex(opCol(o)),wd=/^(bois|chene)$/,FM=!sel&&wd.test(opCol(o))?bois(fc):mat(fc,{roughness:.42}),VM=!sel&&wd.test(shutCol(o))?bois(colHex(shutCol(o))):mat(sel?'#ff5b1f':colHex(shutCol(o)),{roughness:.62}),FER=mat('#1d1f22',{roughness:.55,metalness:.3}),INOX=mat('#c9cdd1',{roughness:.32,metalness:.6});INOX.envMap=reflet();INOX.envMapIntensity=.5;
 const GL=S.walk?mat('#9cc3d5',{transparent:true,opacity:.38,roughness:.06,metalness:.15}):vitre(),DK=mat('#2a2c30',{roughness:.5}),ST=mat('#d9d2c2',{roughness:.95});
 // d : profondeur dans le mur, comptée depuis le milieu vers l'extérieur ; t : position le long du mur
 const B=(t,len,yy,ht,d,th,m)=>{const dd=d*nn;if(h)box(len,ht,th,m,o.x+t,yy,o.y+dd);else box(th,ht,len,m,o.x+dd,yy,o.y+t)};
 // barre en biais dans le plan de la façade (écharpe d'un volet)
 const Bi=(t,len,yy,ht,d,th,m,an)=>{const dd=d*nn;h?biais(len,ht,th,m,o.x+t,yy,o.y+dd,0,an):biais(th,ht,len,m,o.x+dd,yy,o.y+t,-an,0)};
 const fd=ext?T/2-Math.min(.1,T*.3):0,f=.055,fz=.07;
 const frame=(m,t0=-w/2,t1=w/2,bot=true)=>{const L=t1-t0,c=(t0+t1)/2;B(t0+f/2,f,yc,hh,fd,fz,m);B(t1-f/2,f,yc,hh,fd,fz,m);B(c,L,y+top-f/2,f,fd,fz,m);if(bot)B(c,L,y+b+f/2,f,fd,fz,m)};
 const glass=(t0,t1,y0,y1)=>B((t0+t1)/2,t1-t0,(y0+y1)/2,y1-y0,fd,.012,GL);
 if(k==='verriere'){const n=Math.max(1,Math.round(w/.35)),fm=mat('#1d1f24');glass(-w/2,w/2,y+b,y+top);for(let i=0;i<=n;i++)B(-w/2+i*w/n,.04,yc,hh,0,.05,fm);B(0,w,y+b+.02,.04,0,.05,fm);B(0,w,y+top-.02,.04,0,.05,fm);B(0,w,yc,.035,0,.05,fm);return}
 if(k==='coulissante'){const hg=o.hinge?1:-1,n=(o.side||1)*.09;B(hg*w*.5,w,yc,hh,n,.03,mat('#d9cbb0'));return}
 if(K.bare||k==='galandage'&&!ext)return;
 // appui de fenêtre côté extérieur
 if(ext&&b>.1&&K.glass){const d0=fd-fz/2,d1=T/2+.04;B(0,w+.1,y+b-.03,.06,(d0+d1)/2+.01,d1-d0+.02,ST);B(0,w+.1,y+b+.004,.014,d0+.02,.05,ST);B(0,w+.04,y+b-.066,.012,T/2+.012,.02,DK)}
 if(K.glass){
  frame(FM);const n=k==='baie'||K.sym==='win2'?2:1,iw=w-2*f,lw=iw/n,y0=y+b+f,y1=y+top-f,sf=.045;
  for(let i=0;i<n;i++){const t0=-w/2+f+i*lw,t1=t0+lw,dz=k==='baie'?(i?.02:-.02):0;
   if(k!=='fixe'&&k!=='oeil'&&k!=='soupirail'){B(t0+sf/2,sf,yc,y1-y0,fd+dz,.06,FM);B(t1-sf/2,sf,yc,y1-y0,fd+dz,.06,FM);B((t0+t1)/2,lw,y0+sf/2+.02,sf+.04,fd+dz,.06,FM);B((t0+t1)/2,lw,y1-sf/2,sf,fd+dz,.06,FM)}
   glass(t0+sf,t1-sf,y0+sf,y1-sf);
   for(const q of[t0+sf+.006,t1-sf-.006])B(q,.012,yc,y1-y0-2*sf,fd+.018,.018,FM);for(const q of[y0+sf+.046,y1-sf-.006])B((t0+t1)/2,lw-2*sf,q,.012,fd+.018,.018,FM);
   if(k!=='baie'&&k!=='fixe')B((t0+t1)/2,lw-.01,y0+.05,.028,fd+.045,.035,FM);
   // petits bois : demandés (o.pb) ou par défaut sur le bois d'une fenêtre ancienne
   const pb=o.pb!=null?+o.pb:0;if(pb>0&&k!=='baie'){const rows=pb+1;for(let r=1;r<rows;r++)B((t0+t1)/2,lw-2*sf,y0+sf+(y1-y0-2*sf)*r/rows,.025,fd+.01,.03,FM);if(lw>.45)B((t0+t1)/2,.025,yc,y1-y0-2*sf,fd+.01,.03,FM)}}
  if(n===2&&k!=='baie'){B(0,.05,yc,y1-y0,fd+.03,.03,FM);B(0,.022,yc,y1-y0,fd+.048,.012,FM)}
  // volets
  if(ext&&(o.shut==='battants'||o.shut==='persiennes')){const nv=w<.7?1:2,vw=w/nv,vd=T/2+.025;
   for(let i=0;i<nv;i++){const s=nv===1?(o.hinge?1:-1):(i?1:-1),t0=w/2+.02,c=s*(t0+vw/2);
    if(o.shut==='persiennes'){for(const q of[.035,vw-.035])B(s*(t0+q),.07,yc,hh,vd,.034,VM);const mid=hh>1.6?[0,.5,1]:[0,1];for(const q of mid)B(c,vw,y+b+.045+q*(hh-.09),.09,vd,.034,VM);
     const nl=Math.floor((hh-.18)/.05);for(let j=0;j<nl;j++){const yy=y+b+.115+j*(hh-.23)/Math.max(1,nl-1);if(mid.includes(.5)&&Math.abs(yy-yc)<.06)continue;const q=nn*.62;h?biais(vw-.13,.05,.009,VM,o.x+c,yy,o.y+vd*nn,q,0):biais(.009,.05,vw-.13,VM,o.x+vd*nn,yy,o.y+c,0,-q)}}
    else{const np=Math.max(3,Math.round(vw/.115)),lp=vw/np;B(c,vw-.004,yc,hh-.004,vd-.008,.014,DK);for(let j=0;j<np;j++)B(s*(t0+(j+.5)*lp),lp-.007,yc,hh,vd,.028,VM);
     const e=.1,hb=hh>1.7?[.12,.5,.88]:[.17,.83];for(const q of hb)B(c,vw-.03,y+b+hh*q,e,vd+.026,.026,VM);
     for(let q=0;q<hb.length-1;q++){const y0=y+b+hh*hb[q]+e/2,y1=y+b+hh*hb[q+1]-e/2,H1=y1-y0,Lx=vw-.1,an=Math.atan2(H1-.06,Lx)*s;Bi(c,Math.hypot(Lx,H1-.06),(y0+y1)/2,.085,vd+.025,.024,VM,-an*(h?1:1))}
     for(const q of hb){B(s*(t0+vw*.32),vw*.64,y+b+hh*q,.032,vd+.042,.006,FER)}}
    // gonds, et arrêt en bas du volet
    for(const q of hh>1.7?[.12,.5,.88]:[.17,.83])B(s*(w/2+.012),.022,y+b+hh*q,.06,vd-.004,.03,FER);
    B(s*(t0+vw-.06),.02,y+b-.02,.07,vd+.022,.012,FER)}}
  if(ext&&o.shut==='roulants'){const vd=fd+Math.max(fz/2+.03,.085);B(0,w,y+top-.07,.14,vd-.005,.09,VM);
   // tablier plein devant la fenêtre, puis une lame bombée par rang
   B(0,w-.05,y+top-.235,.2,vd-.022,.008,DK);for(let j=0;j<4;j++)B(0,w-.05,y+top-.162-j*.045,.041,vd-.014,.012,VM);B(0,w-.05,y+top-.335,.022,vd-.014,.022,INOX);
   for(const s of[-1,1])B(s*(w/2-.02),.035,yc,hh,vd-.01,.06,VM)}
  return}
 // portes
 if(k==='garage'){frame(FM,-w/2,w/2,false);const pm=mat(fc,{roughness:.55}),nr=Math.max(3,Math.round(hh/.5)),ph=(hh-f)/nr,nc=Math.max(3,Math.round(w/.6)),pw=(w-2*f)/nc;B(0,w-2*f,yc-f/2,hh-f,fd-.012,.03,DK);
  for(let i=0;i<nr;i++){const yy=y+b+(i+.5)*ph;B(0,w-2*f,yy,ph-.009,fd,.04,pm);for(let j=0;j<nc;j++){const c=-w/2+f+(j+.5)*pw,q=pw-.12,e=ph-.13;for(const z of[-1,1]){B(c,q,yy+z*e/2,.014,fd+.024,.012,pm);B(c+z*q/2,.014,yy,e,fd+.024,.012,pm)}B(c,q-.07,yy,e-.07,fd+.022,.012,pm)}}
  B(0,.14,y+b+ph*1.5-.02,.03,fd+.05,.02,FER);return}
 if(k==='entree'||ext){frame(FM,-w/2,w/2,false);const iw=w-2*f,lv=K.sym==='leaf2'?2:1,lw=iw/lv,H0=hh-f,vit=k==='entree';
  for(let i=0;i<lv;i++){const c=-w/2+f+lw*(i+.5),m=.115,qw=lw-2*m,z0=y+b+.012,cd=[[.2,.34,0],[H0-.13-.86,.86,vit],[.62,H0-.13-.86-.1-.62,0]];
   // cadre : montants, traverses, plinthe
   B(c-lw/2+m/2,m-.004,z0+H0/2,H0-.016,fd,.05,FM);B(c+lw/2-m/2,m-.004,z0+H0/2,H0-.016,fd,.05,FM);B(c,qw,z0+.09,.18,fd,.05,FM);B(c,qw,z0+H0-.07,.12,fd,.05,FM);B(c,qw,z0+.57,.1,fd,.05,FM);B(c,qw,z0+H0-1.04,.1,fd,.05,FM);
   for(const[a,e,v]of cd){if(e<.05)continue;const yy=z0+a+e/2;if(v)B(c,qw,yy,e,fd-.004,.012,GL);else{B(c,qw,yy,e,fd-.012,.018,FM);B(c,qw-.09,yy,e-.09,fd+.004,.022,FM)}
    // moulure qui entoure le panneau ou la vitre
    for(const z of[-1,1]){B(c,qw,yy+z*(e/2-.011),.022,fd+.026,.02,FM);B(c+z*(qw/2-.011),.022,yy,e,fd+.026,.02,FM)}
    if(v){B(c,.024,yy,e,fd+.006,.024,FM);for(const z of[-1/6,1/6])B(c,qw,yy+z*e,.024,fd+.006,.024,FM)}}
   // plaque, béquille, serrure, paumelles, rejet d'eau
   const s=lv===2?(i?-1:1):(o.hinge?-1:1),hx=c+s*(lw/2-.058);if(lv===1||i===0){B(hx,.042,z0+1.02,.23,fd+.029,.008,INOX);B(hx,.02,z0+1.06,.02,fd+.05,.045,INOX);B(hx-s*.05,.12,z0+1.06,.02,fd+.072,.018,INOX);B(hx,.014,z0+.95,.026,fd+.034,.006,DK)}
   for(const q of[.2,H0/2,H0-.25])B(c-s*(lw/2+.004),.02,z0+q,.11,fd+.032,.022,INOX);B(c,lw-.03,z0+.045,.035,fd+.045,.045,FM)}
  // seuil en pierre
  B(0,w+.14,y+b-.012,.05,T/2+.03,.3,ST);return}
 // portes intérieures : huisserie sur toute l'épaisseur du mur, vantail ouvert jusqu'au mur, sur paumelles (panneaux moulurés des deux côtés, poignée)
 if(K.sym==='leaf1'||K.sym==='leaf2'){const s=o.side||1,lm=FM,pm=mat(fc,{roughness:.5}),hk=mat('#9a9ea4',{roughness:.3,metalness:.7}),tt=Math.max(.1,T)+.02,jw=.045,lt=.04,hl=top-b-.015,yl=y+b+hl/2;
  B(-w/2+jw/2,jw,yc,hh,0,tt,lm);B(w/2-jw/2,jw,yc,hh,0,tt,lm);B(0,w,y+top-jw/2,jw,0,tt,lm);
  // vantail ouvert au plus large : on le fait tourner depuis 90° jusqu'à toucher un mur (au plus ~178°, à plat contre son propre mur)
  const leaf=(at,len)=>{const H0=h?[o.x+at,o.y+s*tt/2]:[o.x+s*tt/2,o.y+at],sg=Math.sign(at)||1,dl=h?[-sg,0]:[0,-sg],nv=h?[0,s]:[s,0];
   const pr=[H0[0]+nv[0]*.3-dl[0]*.2,H0[1]+nv[1]*.3-dl[1]*.2],R=roomsOf(o.lvl).map(r=>netPts(r)).find(P=>P.length>2&&inPoly(P,pr[0],pr[1]));
   const frame_=ph=>{const c=Math.cos(ph),sn=Math.sin(ph),d=[dl[0]*c+nv[0]*sn,dl[1]*c+nv[1]*sn];let q=[-d[1],d[0]];if(q[0]*nv[0]+q[1]*nv[1]<-1e-6||(Math.abs(q[0]*nv[0]+q[1]*nv[1])<1e-6&&q[0]*dl[0]+q[1]*dl[1]>0))q=[-q[0],-q[1]];return{d,q}};
   const fits=ph=>{if(!R)return false;const{d,q}=frame_(ph);for(let k=1;k<=8;k++){const a=len*k/8;for(const b of[.004,lt+.012]){const x=H0[0]+d[0]*a+q[0]*b,z=H0[1]+d[1]*a+q[1]*b;if(!inPoly(R,x,z))return false}}return true};
   let ph=Math.PI/2;if(R)for(let g=92;g<=178;g+=2){const t=g*Math.PI/180;if(fits(t))ph=t;else break}
   const{d,q}=frame_(ph),ry=Math.atan2(-d[1],d[0]),C0=[H0[0]+q[0]*lt/2,H0[1]+q[1]*lt/2],put=(a,b,y0,sa,sy,sb,m)=>rbox(sa,sy,sb,m,C0[0]+d[0]*a+q[0]*b,y0,C0[1]+d[1]*a+q[1]*b,ry);
   put(len/2-.008,0,yl,len+.016,hl,lt,lm); // le chant côté paumelles entre un peu dans le montant : pas de liseré de jour
   for(const f of[-1,1]){for(const[py,pp]of[[.27,.36],[.71,.4]])put(len/2,f*(lt/2+.004),y+b+hl*py,len*.62,hl*pp*.86,.008,pm);
    put(len-.07,f*(lt/2+.03),y+b+1.02,.025,.025,.06,hk);put(len-.115,f*(lt/2+.035),y+b+1.02,.11,.022,.012,hk)}
   // paumelles : l'axe est au ras du montant (pas de jour entre montant et vantail), nœuds métalliques + lame sur le chant
   for(const hy of hl>1.6?[.18,hl/2,hl-.22]:[.18,hl-.22]){put(.003,-lt/2,y+b+hy,.02,.11,.02,hk);put(.006,0,y+b+hy,.012,.1,lt+.002,hk)}};
  const iw=w-2*jw;if(K.sym==='leaf2'){leaf(-w/2+jw,iw/2-.004);leaf(w/2-jw,iw/2-.004)}else leaf((o.hinge?1:-1)*(w/2-jw),iw-.006)}}
