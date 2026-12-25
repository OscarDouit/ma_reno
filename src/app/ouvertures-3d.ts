// @ts-nocheck
/* Portes et fenêtres en 3D : le mur découpé autour d'elles, leurs menuiseries et leurs volets. Chargé avec la maquette, jamais au démarrage. */
import { inPoly } from './geom';
import { OK, colHex, opCol, shutCol } from './openings';
import { box, mat, rbox } from './scene3d';
import { S, roomsOf } from './state';
import { netPts } from './thick';

// 3D : mur découpé autour des ouvertures
/** h0 : ne construire que la partie du mur au-dessus de h0 (haut de mur montré en transparence, vue détaillée). */
export function wallRun(dir,line,a0,a1,H,y,off,wm,rid,ops,h0=0,t=.12){
 const iv=ops.filter(o=>o.dir===dir&&Math.abs((dir==='h'?o.y:o.x)-line)<.2).map(o=>{const c=dir==='h'?o.x:o.y,b=+o.sill||0;return{s:Math.max(a0,c-o.w/2),e:Math.min(a1,c+o.w/2),b,top:b+(+o.h||2)}}).filter(v=>v.e-v.s>.05).sort((p,q)=>p.s-q.s);
 const seg=(s,e,b0,b1)=>{b0=Math.max(b0,h0);if(e-s<.01||b1-b0<.01)return;const m=(s+e)/2,yc=y+(b0+b1)/2;dir==='h'?box(e-s,b1-b0,t,wm,m,yc,off,rid):box(t,b1-b0,e-s,wm,off,yc,m,rid)};
 let cur=a0;for(const v of iv){if(v.s>cur)seg(cur,v.s,0,H);const s=Math.max(cur,v.s);if(v.e>s){seg(s,v.e,0,Math.min(H,v.b));seg(s,v.e,Math.min(H,v.top),H)}cur=Math.max(cur,v.e)}
 seg(cur,a1,0,H)}
/** det : vue détaillée, on montre aussi les battants des portes intérieures (ouverts, du côté où ils s'ouvrent). */
/** Ouverture en 3D. ob (façade) : épaisseur T et normale n vers l'extérieur ; la menuiserie est posée en tableau, près du nu extérieur,
   avec appui, volets ouverts contre la façade, petits bois, panneaux de porte. Teintes : o.col (menuiserie), o.colV (volets). */
export function opMesh(o,y,H,det,ob){const b=+o.sill||0,top=Math.min(H,b+(+o.h||2));if(top-b<.02)return;const w=+o.w||.8,h=o.dir==='h',k=o.kind,K=OK[k]||OK.porte;
 const sel=o.id===S.selO,hh=top-b,yc=y+(b+top)/2,ext=!!ob&&!!ob.n,T=ob?ob.T:.1,nn=ext?(h?ob.n[1]:ob.n[0]):1;
 const fc=sel?'#ff5b1f':colHex(opCol(o)),FM=mat(fc,{roughness:/^(bois|chene)$/.test(opCol(o))?.75:.45}),VM=mat(sel?'#ff5b1f':colHex(shutCol(o)),{roughness:.7});
 const GL=mat('#9cc3d5',{transparent:true,opacity:.38,roughness:.06,metalness:.15}),DK=mat('#2a2c30',{roughness:.5}),ST=mat('#d9d2c2',{roughness:.95});
 // d : profondeur dans le mur, comptée depuis le milieu vers l'extérieur ; t : position le long du mur
 const B=(t,len,yy,ht,d,th,m)=>{const dd=d*nn;if(h)box(len,ht,th,m,o.x+t,yy,o.y+dd);else box(th,ht,len,m,o.x+dd,yy,o.y+t)};
 const fd=ext?T/2-Math.min(.1,T*.3):0,f=.055,fz=.07;
 const frame=(m,t0=-w/2,t1=w/2,bot=true)=>{const L=t1-t0,c=(t0+t1)/2;B(t0+f/2,f,yc,hh,fd,fz,m);B(t1-f/2,f,yc,hh,fd,fz,m);B(c,L,y+top-f/2,f,fd,fz,m);if(bot)B(c,L,y+b+f/2,f,fd,fz,m)};
 const glass=(t0,t1,y0,y1)=>B((t0+t1)/2,t1-t0,(y0+y1)/2,y1-y0,fd,.012,GL);
 if(k==='verriere'){const n=Math.max(1,Math.round(w/.35)),fm=mat('#1d1f24');glass(-w/2,w/2,y+b,y+top);for(let i=0;i<=n;i++)B(-w/2+i*w/n,.04,yc,hh,0,.05,fm);B(0,w,y+b+.02,.04,0,.05,fm);B(0,w,y+top-.02,.04,0,.05,fm);B(0,w,yc,.035,0,.05,fm);return}
 if(k==='coulissante'){const hg=o.hinge?1:-1,n=(o.side||1)*.09;B(hg*w*.5,w,yc,hh,n,.03,mat('#d9cbb0'));return}
 if(K.bare||k==='galandage'&&!ext)return;
 // appui de fenêtre côté extérieur
 if(ext&&b>.1&&K.glass){const d0=fd-fz/2,d1=T/2+.04;B(0,w+.08,y+b-.025,.05,(d0+d1)/2,d1-d0,ST)}
 if(K.glass){
  frame(FM);const n=k==='baie'||K.sym==='win2'?2:1,iw=w-2*f,lw=iw/n,y0=y+b+f,y1=y+top-f,sf=.045;
  for(let i=0;i<n;i++){const t0=-w/2+f+i*lw,t1=t0+lw,dz=k==='baie'?(i?.02:-.02):0;
   if(k!=='fixe'&&k!=='oeil'&&k!=='soupirail'){B(t0+sf/2,sf,yc,y1-y0,fd+dz,.06,FM);B(t1-sf/2,sf,yc,y1-y0,fd+dz,.06,FM);B((t0+t1)/2,lw,y0+sf/2+.02,sf+.04,fd+dz,.06,FM);B((t0+t1)/2,lw,y1-sf/2,sf,fd+dz,.06,FM)}
   glass(t0+sf,t1-sf,y0+sf,y1-sf);
   // petits bois : demandés (o.pb) ou par défaut sur le bois d'une fenêtre ancienne
   const pb=o.pb!=null?+o.pb:0;if(pb>0&&k!=='baie'){const rows=pb+1;for(let r=1;r<rows;r++)B((t0+t1)/2,lw-2*sf,y0+sf+(y1-y0-2*sf)*r/rows,.025,fd+.01,.03,FM);if(lw>.45)B((t0+t1)/2,.025,yc,y1-y0-2*sf,fd+.01,.03,FM)}}
  if(n===2&&k!=='baie')B(0,.03,yc,y1-y0,fd+.02,.075,FM);
  // volets
  if(ext&&(o.shut==='battants'||o.shut==='persiennes')){const nv=w<.7?1:2,vw=w/nv,vd=T/2+.025;
   for(let i=0;i<nv;i++){const s=nv===1?(o.hinge?1:-1):(i?1:-1),c=s*(w/2+vw/2+.02);B(c,vw,yc,hh,vd,.03,VM);
    if(o.shut==='persiennes'){const nl=Math.floor(hh/.07);for(let j=1;j<nl;j++)B(c,vw-.06,y+b+j*hh/nl,.012,vd+.018,.01,mat('#1b1c1f',{transparent:true,opacity:.35}))}
    else for(const fy of[.18,.5,.82])B(c,vw-.04,y+b+hh*fy,.09,vd+.02,.015,VM)}}
  if(ext&&o.shut==='roulants'){const vd=fd+fz/2+.03;B(0,w,y+top-.16,.32,vd-.01,.05,VM);B(-w/2+.02,.035,yc,hh,vd,.04,VM);B(w/2-.02,.035,yc,hh,vd,.04,VM)}
  return}
 // portes
 if(k==='garage'){frame(FM,-w/2,w/2,false);const pm=mat(fc,{roughness:.55});B(0,w-2*f,yc-f/2,hh-f,fd,.05,pm);for(let i=1;i<Math.round(hh/.5);i++)B(0,w-2*f,y+b+i*hh/Math.round(hh/.5),.015,fd+.027,.008,DK);return}
 if(k==='entree'||ext){frame(FM,-w/2,w/2,false);const pm=mat(fc,{roughness:.6}),iw=w-2*f,lv=K.sym==='leaf2'?2:1,lw=iw/lv;
  for(let i=0;i<lv;i++){const c=-w/2+f+lw*(i+.5);B(c,lw-.006,yc-f/2,hh-f,fd,.05,pm);
   // panneaux moulurés (haut vitré pour une porte d'entrée)
   const px=lw*.3,ph=(hh-f)*.36;B(c,lw-2*px*.5-.12,y+b+(hh-f)*.73,ph,fd+.028,.012,k==='entree'?GL:pm);B(c,lw-.24,y+b+(hh-f)*.27,ph,fd+.028,.012,pm);
   const hx=c+(lv===2?(i?-1:1):(o.hinge?-1:1))*(lw/2-.08);B(hx,.025,y+b+1.02,.14,fd+.045,.03,DK)}
  if(ext&&k==='entree')B(0,w+.06,y+b+.01,.03,T/2-.02,.18,ST);
  return}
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
