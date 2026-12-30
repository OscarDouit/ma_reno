// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { wfSvg } from './wf';
import { show } from './display';
import { newPh, phaseSvg } from './phase';
import { assetSrc } from '../platform/platform';
import { area } from './derive';
import { lodge, moveLodged } from './forme';
import { videsSvg } from './vides';
import { bodySvg, keepDims, netDims, solBox, solSvg, opBand, neuve, wallModel } from './thick';
import { iDragEnd, iDragMove, iDragStart, itemsSvg, placeItem, hoverItem, stairGhost } from './items';
import { structClick, structGhost, structHover } from './struct';
import { checkSvg, newClash, openRule, whyNot } from './rules';
import { placeDev, wiresSvg } from './elec';
import { OK, nearWall, wallReach, opGeo, opSvg, opens, placeOpen } from './openings';
import { renderAll, sheet } from './panels';
import { DC, NET, PL, dKind, dList, dPos, dSvg, pipesSvg, placeP } from './plomb';
import { TYPES } from './ref';
import { commit, hist, put, toast, undo } from './save';
import { $, C, S, esc, isPoly, levels, m2, mm, r3, rlabel, roomsOf, rpts, rroom, snap, toU, uid, unit, vue } from './state';
/** Forme d'une pièce en SVG (rectangle ou contour libre). */
export const shapeSvg=(r,at)=>isPoly(r)?`<polygon points="${rpts(r).map(p=>p.join(',')).join(' ')}" ${at}/>`:`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.d}" ${at}/>`;
import { toolsUI } from './tools';
import { clearHover, hover } from './survol';
import { roofEdSvg } from './roofui';
import { annotAt, coteDown, coteGhost, coteMove, dimsSvg, guideXY, guidesSvg, metreDown, metreGhost, metreMove } from './guides';
import { alignBox, alignSvg } from './align';
import { boxPick, emptyMulti, multiSvg, setMulti, toggleMulti } from './select';
import { bas } from './zoom';
import { V } from './vars';
import { askRoom } from './roomask';
import { measPrevSvg } from './measfx';
import { newCond } from './suppose';
import { followMap, followOpens, followTxt, putWalls } from './follow';
import { askOverlap, overlapSvg, overlaps, slideOut } from './overlap';
import { bleu, wallsOf, addWall, endChain, wDragEnd, wDragMove, wDragStart, wSnap, wallDefs, wallPreview, wallUnder, wallsSvg, sideAt, sideKey, sideSvg, sideDragMove, sideDragEnd, wallSide, gripStart } from './walls';
import { epaisSvg, etiquettesVisibles } from './releve';
import { placerNom } from './noms';

V.drag=null,V.vbP=[-2,-2,16,12];export const Z={k:1,cx:0,cy:0,free:false},PTR=new Map();V.pinch=null,V.space=false,V.overPlan=false;export const ZMIN=.25,ZMAX=40;
// calque : image de fond du niveau, positionnée en mètres
export function curBg(any){const l=C.levels[S.lvl],b=l&&l.bg;if(!b||!b.url||!(b.iw>0)||(S.bgHide&&!any))return null;
 const o={...b};if(V.drag&&V.drag.mode==='bg'){o.x=V.drag.r.x;o.y=V.drag.r.y}o.h=o.w*b.ih/b.iw;return o}
/** Pièce à cadrer sur téléphone (fiche de la pièce ou mesure en cours), sinon null. */
export const phoneFocus=()=>S.phone&&S.v.k==='proom'&&C.rooms[S.v.id]&&!isPoly(C.rooms[S.v.id])?C.rooms[S.v.id]:null;
/** Où le plan est dessiné : toute la scène, ou la vignette quand la toiture est vue en 3D (toit-3d.ts). */
const zone=()=>$($('#stage').matches('.t3g')?'#plan':'#stage');
/** Largeur que prend la fiche, posée sur le plan à droite, avec sa marge (refonte.css). 0 : elle ne le recouvre pas. */
const FICHE=352,largeurFiche=()=>$('#app').classList.contains('colonne')&&!$('#app').classList.contains('dos')&&innerWidth>860&&!bas()?FICHE:0;
/** La fiche s'ouvre, se ferme ou change d'élément. Le plan ne bouge que si elle cache ce qu'on vient de choisir, un court instant après,
    pour qu'un second clic tombe au même endroit ; il revient au milieu quand elle se ferme. Prendre un outil ne le déplace jamais. */
export function ficheVue(){
 const on=!!largeurFiche()&&$('#sheet').offsetWidth>0,id=on&&(S.sel||S.selO||S.selW||S.v.id)||'',neuf=!!V.ouverte!==on;if(!neuf&&V.ficheId===id)return;
 V.ouverte=on;V.ficheId=id;$('#app').classList.toggle('fiche',on);if(S.mode!=='plan'||S.phone||!S.ready)return;
 if(neuf&&innerWidth<1370)toolsUI();
 clearTimeout(V.ficheT);V.ficheT=setTimeout(degager,S.roofEd||!on?0:320)}
function degager(){
 if(V.drag||V.wc){V.ficheT=setTimeout(degager,150);return}if(S.mode!=='plan')return;
 if(!V.ouverte){if(V.degage){V.degage=false;if(!Z.free)drawPlan()}return}
 const id=V.ficheId&&CSS.escape(V.ficheId),e=id&&$('#plan').querySelector(`[data-room="${id}"],[data-open="${id}"],[data-wall="${id}"],[data-item="${id}"]`);if(!e||V.degage&&!Z.free)return;
 const a=e.getBoundingClientRect(),d=Math.min(a.right-$('#sheet').getBoundingClientRect().left+12,a.left-200);if(d<=0)return;
 if(Z.free){V.soft=true;Z.cx+=d*V.vbP[2]/Math.max(1,$('#stage').clientWidth)}else V.degage=true;drawPlan()}
V.ficheVue=ficheVue;
/* La fiche s'ouvre parfois sous le pointeur, quand l'élément choisi est à droite : l'appui commencé sur le plan, ou le second d'un double clic,
   ne doit jamais actionner le bouton qui vient d'apparaître dessous (« Supprimer », par exemple). */
let appui=null;const surFiche=e=>!!e.target.closest?.('#sheet');
addEventListener('pointerdown',e=>{const a=appui,double=a&&a.plan&&e.timeStamp-a.t<500&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<12;appui={plan:!surFiche(e)||!!double,x:e.clientX,y:e.clientY,t:e.timeStamp}},true);
for(const t of['mousedown','click'])addEventListener(t,e=>{if(e.detail&&appui?.plan&&surFiche(e)&&largeurFiche()){e.preventDefault();e.stopImmediatePropagation()}},true);
export function planVB(){
 const all=Object.values(C.rooms);let x0=0,y0=0,x1=12,y1=9;
 const bx=all.map(r=>[r.x,r.y,r.x+r.w,r.y+r.d]),B=S.roofEd&&!NET()?null:curBg();if(B)bx.push([B.x,B.y,B.x+B.w,B.y+B.h]);
 if(bx.length){x0=Math.min(...bx.map(b=>b[0]));y0=Math.min(...bx.map(b=>b[1]));x1=Math.max(...bx.map(b=>b[2]));y1=Math.max(...bx.map(b=>b[3]))}
 // Téléphone, fiche d'une pièce ouverte : on cadre cette pièce (zoom au plus 3×) au-dessus de la fiche (audit passe 2, N10)
 {const f=phoneFocus();if(f){const W0=x1-x0,H0=y1-y0,cx=f.x+f.w/2,cy=f.y+f.d/2,hw=Math.max(f.w,W0/3)/2,hh=Math.max(f.d,H0/3)/2;x0=cx-hw;x1=cx+hw;y0=cy-hh;y1=cy+hh}}
 const el=zone(),mini=el.id==='plan',col=mini?0:largeurFiche(),W=(el.clientWidth||1)-col,H=el.clientHeight||1,t3=S.roofEd&&!NET()&&!S.phone&&!$('#stage').matches('.t3mort')&&innerWidth>860;
 {const m=bas()?.6:1.5;x0-=m;x1+=m;y0-=m;y1+=m}const xa=x0;let w=Math.max(10,x1-x0),h=Math.max(8,y1-y0);
 // réserver la place des outils (haut) et de l'aide (bas)
 // (téléphone : seul le bouton du niveau est en haut, rien en bas ; audit passe 2, N10)
 // (fenêtre basse : les barres sont repliées ; audit passe 4, Q25)
 // (toiture : la vignette 3D en bas à droite ; plan réduit à la place de la vignette : toute sa surface)
 const xb=x1+(S.roofEd?1.4:0),cx=x0+w/2,top=(mini?4:S.phone?V.pmh?.[0]??56:bas()?(H<240?46:58):110)/H,bot=(mini?4:S.phone?V.pmh?.[1]??8:bas()?8:t3?Math.min(innerWidth<1180?300:240,H*.36):60)/H;h=h/(1-top-bot);y0-=h*top;
 // les deux images de la maison, à gauche : leur place est toujours gardée, pour que le plan ne bouge pas quand elles arrivent
 if(!S.phone&&!S.roofEd&&!bas()&&innerWidth>860){const g=(innerWidth<1180?164:200)/W;w/=1-g;x0-=w*g}
 const A=W/H;if(w/h<A){const n=h*A;x0-=(n-w)/2;w=n}else{const n=w/A;y0-=(n-h)/2;h=n}
 // la fiche se pose sur le plan : il est cadré pour tenir à côté d'elle, mais reste au milieu de l'écran ; il se décale seulement si elle le cachait
 if(col){const m=w/W,g=S.roofEd?0:innerWidth<1180?164:200;w+=col*m;x0=Math.min(cx-w/2,xb-Math.max(10,xb-xa)-g*m);if(S.roofEd||V.degage)x0+=Math.max(0,xb-(x0+w-FICHE*m))}
 // vue libre : elle garde son échelle quand la maison change d'emprise (Z.k se compte par rapport au cadrage d'ensemble)
 {const sz=W+'x'+H;if(Z.free&&!S.phone&&Z.fs===sz&&w!==Z.fw)Z.k*=w/Z.fw;Z.fs=sz;Z.fw=w}
 if(!Z.free&&V.hold&&!sameVB(V.hold,[x0,y0,w,h])){const c=V.hold;Z.free=true;Z.k=w/c[2];Z.cx=c[0]+c[2]/2;Z.cy=c[1]+c[3]/2}
 if(!Z.free){Z.k=1;Z.cx=x0+w/2;Z.cy=y0+h/2;return[x0,y0,w,h]}
 const w2=w/Z.k,h2=h/Z.k;return[Z.cx-w2/2,Z.cy-h2/2,w2,h2];
}
export function zoomAt(f,cx,cy){// cx,cy : point (m) qui reste fixe
 const[x0,y0,w,h]=V.vbP,k=Math.min(ZMAX,Math.max(ZMIN,Z.k*f));if(k===Z.k)return;Z.free=true;V.soft=cx==null;
 if(cx==null){cx=x0+w/2;cy=y0+h/2}const fx=(cx-x0)/w,fy=(cy-y0)/h,s=Z.k/k;
 Z.cx=cx+(.5-fx)*w*s;Z.cy=cy+(.5-fy)*h*s;Z.k=k;if(V.soft){drawPlan();toolsUI();return}
 reframe();/* la molette redessine les outils après une pause ; d'ici là, seul le pourcentage change */const z=$('#tools .zfit');if(z)z.textContent=Math.round(k*100)+'%'}
// aimantation : bords des autres pièces (niveau courant et dessous), sinon au centimètre
export function edges(skip){const L=levels(),cur=C.levels[S.lvl],b=L[L.indexOf(cur)-1],xs=[],ys=[];
 for(const r of [...roomsOf(S.lvl),...(b?roomsOf(b.id):[])])if(r.id!==skip){if(isPoly(r))for(const[x,y]of rpts(r)){xs.push(x);ys.push(y)}else{xs.push(r.x,r.x+r.w);ys.push(r.y,r.y+r.d)}}
 {const g=guideXY(S.lvl);xs.push(...g.xs);ys.push(...g.ys)}return{xs,ys}}
export function mag(v,list){const t=9*V.vbP[2]/Math.max(1,$('#stage').clientWidth);let best=null,bd=t;for(const c of list){const d=Math.abs(c-v);if(d<bd){bd=d;best=c}}return best}
/** Point posé dans l'épaisseur d'une façade, ou juste à côté : la nouvelle pièce part du bord de la pièce, pas du milieu du mur
    ni de son bord extérieur, qui donnerait un mur double (audit passe 6, T8). */
function inWall(p){const t=9*pu(),q={};
 for(const f of wallModel(S.lvl).fac){const h=Math.abs(f.u[1])<1e-6;if(!h&&Math.abs(f.u[0])>1e-6)continue;
  const a=(p.x-f.a[0])*f.u[0]+(p.y-f.a[1])*f.u[1],o=(p.x-f.a[0])*f.m[0]+(p.y-f.a[1])*f.m[1],L=Math.hypot(f.b[0]-f.a[0],f.b[1]-f.a[1]);
  if(a<-f.o1-t||a>L+f.o1+t||o<-t||o>f.o1+t)continue;if(h)q.y=r3(f.a[1]);else q.x=r3(f.a[0])}
 return q}
/** Coin d'une nouvelle pièce : bord du mur visé, sinon l'aimant des bords, sinon le centimètre ; pendant le tracé, des mesures rondes, de 5 en 5 cm. */
const corner=(p,E,d)=>{const q=inWall(p),f=(v,L,s)=>{const m=mag(v,L);return m!=null?r3(m):d?r3(s+Math.round((v-s)*20)/20):cs(v)};return[q.x??f(p.x,E.xs,d&&d.sx),q.y??f(p.y,E.ys,d&&d.sy)]};
const cs=v=>r3(Math.round(v*100)/100);
export const sx=(v,E)=>{const m=mag(v,E.xs);return m!=null?r3(m):cs(v)},sy=(v,E)=>{const m=mag(v,E.ys);return m!=null?r3(m):cs(v)};
export function snapMove(o,dx,dy,E){let x=o.x+dx,y=o.y+dy;
 const a=mag(x,E.xs),b=mag(x+o.w,E.xs);x=a!=null?a:b!=null?b-o.w:cs(x);
 const c=mag(y,E.ys),d=mag(y+o.d,E.ys);y=c!=null?c:d!=null?d-o.d:cs(y);return{x:r3(x),y:r3(y)}}
/** Un geste ne recadre jamais : pendant fn, la vue reste telle quelle, même si la maison change d'emprise
    (audit passe 2, N4, et passe 4, Q55). « Voir tout » revient au cadrage d'ensemble. */
export function held(fn){const p=V.hold,z=Z.free;V.hold=p||V.vbP.slice();try{return fn()}finally{V.hold=p;if(Z.free!==z&&S.mode==='plan')toolsUI()/* « Tout » devient le pourcentage */}}
/** Recadre si une de ces pièces a son centre hors de l'écran : rien ne change sans qu'on le voie. */
export function reveal(rs){const[x,y,W,h]=V.vbP,w=V.ouverte?W*(1-FICHE/Math.max(1,$('#stage').clientWidth)):W;if(S.mode==='plan'&&!S.phone&&rs.some(r=>r&&r.lvl===S.lvl&&(r.x+r.w/2<x||r.x+r.w/2>x+w||r.y+r.d/2<y||r.y+r.d/2>y+h)))fitPlan()}
/** La personne a demandé moins d'animations : tout changement de vue est immédiat. */
export const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const sameVB=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-6);
/** Passe en douceur d'un cadrage à l'autre. Le dessin est déjà le dessin final : seul le cadre bouge, image par image. */
function glide(a){const b=V.vbP.slice(),G=V.gl={a,b,t:0},svg=$('#plan');
 const step=t=>{if(V.gl!==G)return;G.t=G.t||t;const k=Math.min(1,(t-G.t)/220),e=1-(1-k)**3;if(k===1){V.gl=null;svg.setAttribute('viewBox',b.join(' '));return}
  svg.setAttribute('viewBox',a.map((v,i)=>v+(b[i]-v)*e).join(' '));requestAnimationFrame(step)};requestAnimationFrame(step)}
function endGlide(){if(!V.gl)return;$('#plan').setAttribute('viewBox',V.gl.b.join(' '));V.gl=null}
/** Cadre du dessin. Un nouveau cadrage d'ensemble, un zoom au bouton glissent ; un geste, la molette et un redimensionnement, non. */
function frame(svg,cur){const st=$('#stage'),sz=st.clientWidth+'x'+st.clientHeight,was=V.vbP,old=(svg.getAttribute('viewBox')||'').split(' ').map(Number);
 if(!V.drag||V.drag.mode==='pan')V.vbP=planVB();
 const had=V.fsz===sz,soft=V.soft;V.fsz=cur&&S.ready&&Object.keys(C.rooms).length?sz:'';V.soft=false;svg.setAttribute('viewBox',V.vbP.join(' '));if(sameVB(was,V.vbP))return;
 V.gl=null;if(had&&!V.drag&&!S.phone&&(soft||!Z.free)&&old.length===4&&!calm())glide(old)}
export function fitPlan(){Z.free=false;Z.k=1;drawPlan();toolsUI()}
export function panBy(dx,dy){Z.free=true;Z.cx+=dx;Z.cy+=dy;reframe()}
/** La vue bouge, le dessin non : seuls le cadre et le quadrillage changent (audit passe 4, Q47).
    Le plan est redessiné à la fin du geste ou après une courte pause. L'épaisseur des traits dépend de l'échelle :
    pendant un zoom, un plan vite dessiné l'est à chaque pas, un grand plan seulement quand l'échelle a trop changé. */
function reframe(){const st=$('#stage');if(!st.clientWidth||!st.clientHeight)return;const D=V.drawn;if(!D){drawPlan();return}
 const vb=planVB(),q=vb[2]/D.vb[2];
 if(Math.abs(q-1)>1e-9&&(D.ms<8||q>1.5||q<1/1.5)||Math.hypot(vb[0]+vb[2]/2-D.vb[0]-D.vb[2]/2,vb[1]+vb[3]/2-D.vb[1]-D.vb[3]/2)>vb[2]){drawPlan();return}
 V.gl=null;V.vbP=vb;V.redessiner=true;const svg=$('#plan'),g=svg.querySelector('[data-bg]');svg.setAttribute('viewBox',vb.join(' '));
 if(g)[vb[0],vb[1],vb[2],vb[3]].forEach((v,i)=>g.setAttribute(['x','y','width','height'][i],v));
 clearTimeout(V.late);V.late=setTimeout(()=>{if(V.redessiner&&S.mode==='plan'&&!V.pinch&&V.drag?.mode!=='pan')drawPlan()},120)}
/** Niveaux affichés en calque par-dessus le niveau qu'on modifie (vue Plan). */
export const pshow=()=>(S.planShow||[]).filter(id=>C.levels[id]&&id!==S.lvl);
const OVC=['#2f6fd6','#d6402b','#17a589','#a55eea','#e3a400'];
export const ovCol=id=>OVC[Math.max(0,levels().findIndex(l=>l.id===id))%OVC.length];
function overlaySvg(u){let o='';const EL=NET();
 for(const id of pshow()){const c=ovCol(id),f=Math.max(10*u,.22),fid='ovf'+id.replace(/\W/g,'');
  // tout le calque est teinté d'une seule couleur, pour ne pas le confondre avec le niveau qu'on modifie
  o+=`<filter id="${fid}" x="-.2" y="-.2" width="1.4" height="1.4" color-interpolation-filters="sRGB"><feFlood flood-color="${c}"/><feComposite in2="SourceGraphic" operator="in"/></filter><g pointer-events="none" filter="url(#${fid})" opacity=".55">`;
  for(const r of roomsOf(id)){o+=shapeSvg(r,`fill="${c}" fill-opacity=".05" stroke="${c}" stroke-width="${2.5*u}" stroke-opacity=".85"`);
   if(r.n)o+=`<text x="${rpts(r)[0][0]+4*u}" y="${rpts(r)[0][1]+f+3*u}" font-size="${f}" font-weight="700" fill="${c}" fill-opacity=".9">${esc(r.n)}</text>`}
  o+=wallsSvg(id,u,true);
  for(const q of opens(id))o+=`<g opacity=".45">${opSvg(q,u,Math.max(.1,5*u),'')}</g>`;
  if(EL)o+=`<g opacity=".4">${(PL()?pipesSvg:wiresSvg)(id,u)}${dList(id).map(q=>dSvg(q,u,false)).join('')}</g>`;
  o+='</g>'}
 return o.replace(/data-(room|dev|op|open|circ|pt|seg)="[^"]*"/g,'')}
/** Une cote : de t0 à t1 le long d'un mur horizontal (dir h) ou vertical, à la hauteur v, texte du côté inn. */
function coteSvg(dir,v,t0,t1,inn,u){if(t1-t0<.01)return'';const h=dir==='h',P=(t,n)=>h?[t,v+n]:[v+n,t],L=(p,q)=>`M${p.join(' ')}L${q.join(' ')}`,tk=8*u,[x,y]=P((t0+t1)/2,0);
 return`<path d="${L(P(t0,0),P(t1,0))+L(P(t0,-tk),P(t0,tk))+L(P(t1,-tk),P(t1,tk))}" stroke="var(--acc)" stroke-width="${1.3*u}" pointer-events="none"/><text data-ecart x="${x}" y="${y}" dy="${h?(inn>0?13*u:-5*u):4*u}" dx="${h?0:(inn>0?6*u:-6*u)}" text-anchor="${h?'middle':inn>0?'start':'end'}" font-size="${12*u}" font-weight="800" fill="var(--acc)" stroke="var(--paper)" stroke-width="${3*u}" paint-order="stroke" pointer-events="none">${mm(t1-t0)}</text>`}
/** Distances d'une ouverture aux deux murs qui l'encadrent : choisie, glissée, ou en aperçu sous la souris (audit passe 6, T10). */
function distSvg(oo,u,rid){const g=opGeo(oo,rid);if(!g)return'';
 const v=(oo.dir==='h'?oo.y:oo.x)+g.n*Math.max(.35,22*u,g.f+14*u);return coteSvg(oo.dir,v,g.a0,g.c-g.w/2,g.n,u)+coteSvg(oo.dir,v,g.c+g.w/2,g.a1,g.n,u)}
/** Aperçu de chaque outil, dans sa propre couche : le survol ne redessine qu'elle (audit passe 4, Q47). */
const GHOST={
 stair:u=>stairGhost(u),struct:u=>structGhost(u),wall:u=>wallPreview(u),metre:u=>metreGhost(u,V.vbP),cote:u=>coteGhost(u),
 dev:u=>S.hov&&S.tool==='dev'&&!V.drag?`<g opacity=".6" pointer-events="none">${dSvg({id:'_g',kind:dKind(),x:S.hov.x,y:S.hov.y,wd:S.hov.wd,st:'neuf'},u,false).replace(/data-dev="[^"]*"/,'')}</g>`:'',
 open:u=>{if(!(S.hov&&(S.tool==='door'||S.tool==='win')&&!V.drag))return'';const k=S.tool==='door'?S.lastDoor:S.lastWin,K=OK[k],gh={...S.hov,lvl:S.lvl,id:'_g',kind:k,w:K.w,h:K.h,sill:K.s,ph:newPh()};const no=whyNot(gh);return opSvg(gh,u,Math.max(.1,5*u),no?'no':'ghost')+(no?'':distSvg(gh,u))}};
const ghost=(k,u)=>`<g data-ghost="${k}">${GHOST[k](u)}</g>`;
/** Redessine l'aperçu de l'outil, et lui seul. */
export function drawGhost(){const u=pu();for(const g of $('#plan').querySelectorAll('[data-ghost]')){const h=GHOST[g.dataset.ghost](u);if(h||g.firstChild)g.innerHTML=h}}
export function drawPlan(){
 // Zone cachée (budget pleine largeur, onglet du téléphone) : rien à dessiner, l'observateur de taille redessinera (audit passe 2, N13).
 {const st=$('#stage');if(!st.clientWidth||!st.clientHeight)return}
 const t0=performance.now();clearTimeout(V.late);V.redessiner=false;
 // Nom du plan pour les lecteurs d'écran (audit passe 3, P5/P13)
 {const l=C.levels[S.lvl],n=l?roomsOf(l.id).filter(r=>r.type!=='exterieur').length:0;$('#plan').setAttribute('aria-label',l?`Plan : ${l.n}, ${n} pièce${n>1?'s':''}. ${{door:'Outil Porte. Entrée pour la poser par ses dimensions',win:'Outil Fenêtre. Entrée pour la poser par ses dimensions',wall:'Outil Mur. Entrée pour le tracer par ses dimensions',stair:'Outil Escalier. Entrée pour le poser par ses dimensions'}[S.tool]||'Touche A pour ajouter une pièce par ses dimensions'}`:'Plan')}
 const svg=$('#plan'),L=levels(),cur=C.levels[S.lvl];frame(svg,cur);V.drawn=null;
 const[x0,y0,w,h]=V.vbP,u=w/Math.max(1,zone().clientWidth);
 // changement de niveau : court fondu
 if(cur&&V.lvlSeen!==cur.id){if(V.lvlSeen&&C.levels[V.lvlSeen]&&!V.drag&&!calm())svg.animate([{opacity:.15},{opacity:1}],{duration:200,easing:'ease-out'});V.lvlSeen=cur.id}
 // pendant une transition, le quadrillage couvre aussi le cadre de départ
 const G=V.gl?V.gl.a:V.vbP,gx=Math.min(x0,G[0]),gy=Math.min(y0,G[1]),gw=Math.max(x0+w,G[0]+G[2])-gx,gh=Math.max(y0+h,G[1]+G[3])-gy;
 const ms=[.05,.1,.25,.5,1].find(m=>m/u>=10)||1,MJ=[1,5].find(m=>m/u>=30)||5,mn=ms<MJ?ms:MJ/5;
 let o=`<defs><pattern id="g1" x="0" y="0" width="${mn}" height="${mn}" patternUnits="userSpaceOnUse"><path d="M${mn} 0H0V${mn}" fill="none" stroke="var(--gl)" stroke-width="${u}"/></pattern>
 <pattern id="g2" x="0" y="0" width="${MJ}" height="${MJ}" patternUnits="userSpaceOnUse"><rect width="${MJ}" height="${MJ}" fill="url(#g1)"/><path d="M${MJ} 0H0V${MJ}" fill="none" stroke="var(--gl2)" stroke-width="${u*1.3}"/></pattern>
 <pattern id="hx" width="${12*u}" height="${12*u}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V${12*u}" stroke="#16171b" stroke-opacity=".14" stroke-width="${3*u}"/></pattern>${wallDefs(u)}</defs>
 <rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" fill="url(#g2)" data-bg="1"/>`;
 if(!cur){svg.innerHTML=o;return}
 if(S.roofEd&&!NET()){svg.innerHTML=o+roofEdSvg(u);return}
 const B=curBg();
 if(B){o+=`<image href="${esc(assetSrc(B.url))}" x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" preserveAspectRatio="none" opacity="${Math.min(1,Math.max(.1,+B.op||.55))}" pointer-events="none"/>`;
  if(S.tool==='bg')o+=`<rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" fill="none" stroke="var(--acc)" stroke-width="${3*u}" stroke-dasharray="${10*u} ${6*u}" pointer-events="none"/>`}
 const below=L[L.indexOf(cur)-1];
 const rs=roomsOf(cur.id).map(r=>V.drag&&V.drag.id===r.id?V.drag.r:V.drag&&V.drag.mode==='side'&&V.drag.rs&&V.drag.rs[r.id]||r);
 if(V.drag&&V.drag.mode==='new')rs.push(V.drag.r);
 if(V.ovPend&&V.ovPend.lvl===cur.id)rs.push(V.ovPend);
 V.noms=[];V.etq=[];V.bulles=[];const fs=Math.min(16*u,.45),wsD=wallsOf(cur.id).map(w=>V.drag&&V.drag.ws&&V.drag.ws[w.id]||w);
 for(const r of rs){const t=TYPES[r.type]||TYPES.autre,on=r.id===S.sel;
  o+=NET()?`<g pointer-events="none" opacity=".55">${solSvg(r,`fill="${show('couleurs')?t.c:'#ffffff'}" fill-opacity="${B?.25:show('couleurs')?.45:.9}"`,rs,wsD)}`:`<g data-room="${esc(r.id)}" style="cursor:${S.tool==='draw'||S.tool==='wall'?'crosshair':'move'}">${solSvg(r,`fill="${show('couleurs')?t.c:'#ffffff'}" fill-opacity="${B?.32:show('couleurs')?.75:.9}"`,rs,wsD)}`;
  if(r.type==='exterieur')o+=solSvg(r,'fill="url(#hx)"',rs,wsD);
  if(r.type==='exterieur')o+=solSvg(r,`fill="none" stroke="#16171b" stroke-width="${2*u}" stroke-dasharray="${6*u} ${4*u}"`,rs,wsD);
  const K=solBox(r,rs,wsD),[lx0,ly0]=rlabel(r),cx0=r3(lx0+K.x+K.w/2-r.x-r.w/2),cy0=r3(ly0+K.y+K.d/2-r.y-r.d/2),lw=isPoly(r)?rroom(r)*2:r.w,ld=isPoly(r)?rroom(r)*2:r.d;
  if(!show('noms')||(phoneFocus()&&r.id!==S.v.id)){}else if(r.n){const f=Math.max(9*u,Math.min(fs,lw/Math.max(4,r.n.length*.62),ld/3.2)),s2=m2(area(r))+(r.plaf?' · rampants':''),[lx,ly]=placerNom(r,K,cx0,cy0,Math.max(r.n.length*.64,s2.length*.45)*f,f,cur.id);
  o+=`<text x="${lx}" y="${ly-f*.15}" text-anchor="middle" font-size="${f}" font-weight="700" fill="#16171b" pointer-events="none">${esc(r.n)}</text><text x="${lx}" y="${ly+f*1.05}" text-anchor="middle" font-size="${f*.82}" fill="#16171b" fill-opacity=".7" pointer-events="none">${s2}</text>`}
  else if(r.w>0){const N=r.w>.3&&r.d>.3?netDims(r,rs):r;o+=`<text x="${r.x+r.w/2}" y="${r.y+r.d/2+5*u}" text-anchor="middle" font-size="${14*u}" font-weight="700" fill="var(--acc)" pointer-events="none">${mm(N.w)} × ${mm(N.d)}</text>`}
  o+='</g>';
 }
 // murs dans leur épaisseur réelle : façades vers l'extérieur, murs intérieurs centrés
 {o+=`<g pointer-events="none"${NET()?' opacity=".55"':''}>${bodySvg(cur.id,u,rs,wsD,undefined,undefined,undefined,V.drag&&V.drag.sh,NET()?null:bleu())}${NET()?wallsSvg(cur.id,u,true):''}</g>`}
 o+=overlaySvg(u);
 const T0=Math.max(.1,5*u),EL=NET();if(!EL)o+=wallsSvg(cur.id,u,false);if(!EL)o+=sideSvg(cur.id,u);o+=itemsSvg(cur.id,u,EL,'base');if(!EL)o+=ghost('stair',u);
 if(EL)o+='<g pointer-events="none">';for(const q of opens(cur.id)){const oo=V.drag&&V.drag.id===q.id?V.drag.r:V.drag&&V.drag.os&&V.drag.os[q.id]||q,wu=wallUnder(oo);const ob=opBand(oo);const md=oo.id!==S.selO?'':V.drag&&V.drag.mode==='omove'&&V.drag.moved&&omoveNo(V.drag)?'no':'on';o+=ob?opSvg(ob.o,u,ob.T,md):opSvg(oo,u,wu?Math.max(T0,(+wu.t||.07)+2*u):T0,md)}if(EL)o+='</g>';
 if(!EL&&show('travaux'))o+=phaseSvg(cur.id,u,q=>{const ob=opBand(q),wu=wallUnder(q);return ob?{c:ob.o,T:ob.T}:{c:q,T:Math.max(T0,(wu?+wu.t||.07:.1)+2*u)}});o+=show('structure')||EL?itemsSvg(cur.id,u,EL,'struct')+(EL?'':ghost('struct',u)):'';
 if(!EL&&show('anomalies'))o+=checkSvg(cur.id,u);
 if(!EL&&show('avancement'))o+=wfSvg(cur.id,u);
 if(EL){o+=(PL()?pipesSvg:wiresSvg)(cur.id,u);for(const q of dList(cur.id)){const dd=V.drag&&V.drag.id===q.id?V.drag.r:q;o+=dSvg(dd,u,dd.id===S.selD)}
  o+=ghost('dev',u)}
 {const so=S.selO&&C.openings[S.selO];if(!EL&&so&&so.lvl===cur.id&&S.tool==='select')o+=distSvg(V.drag&&V.drag.id===so.id?V.drag.r:so,u,S.oview)}
 // élément qu'on fait glisser : ses distances aux murs qui l'entourent, en direct
 if(V.drag&&V.entre)for(const q of V.entre.autourDuGeste(V.drag,cur.id))o+=coteSvg(q.dir,q.v,q.a0,q.a1,1,u);
 o+=ghost('open',u);
 o+=measPrevSvg(u);
 if(V.drag&&V.drag.mode==='new'&&!lodge({...V.drag.r,ph:newPh()}))o+=overlapSvg({...V.drag.r,ph:newPh()},u);if(V.ovPend&&V.ovPend.lvl===cur.id)o+=overlapSvg(V.ovPend,u);
 if(!EL&&!V.drag&&etiquettesVisibles())o+=epaisSvg(cur.id,u);
 const s=rs.find(r=>r.id===S.sel);
 if(s&&S.tool==='select'&&S.layer!=='elec'&&isPoly(s))o+=solSvg(s,`fill="none" stroke="var(--acc)" stroke-width="${3*u}" pointer-events="none"`,rs,wsD);
 if(s&&S.tool==='select'&&S.layer!=='elec'&&!isPoly(s)){const K=solBox(s,rs,wsD); // cadre et poignées sur le sol visible, entre les murs
  o+=`<rect x="${K.x}" y="${K.y}" width="${K.w}" height="${K.d}" fill="none" stroke="var(--acc)" stroke-width="${3*u}" pointer-events="none"/>`;
  const ft=13*u,N=s.type==='exterieur'?s:netDims(s,rs,wsD); // entre les murs (T2)
  o+=`<text x="${K.x+K.w/2}" y="${K.y-9*u}" text-anchor="middle" font-size="${ft}" font-weight="700" fill="var(--acc)" pointer-events="none">${mm(N.w)}</text><text transform="translate(${K.x-9*u} ${K.y+K.d/2}) rotate(-90)" text-anchor="middle" font-size="${ft}" font-weight="700" fill="var(--acc)" pointer-events="none">${mm(N.d)}</text>`;
  const hs=12*u,H=[['nw',K.x,K.y],['n',K.x+K.w/2,K.y],['ne',K.x+K.w,K.y],['e',K.x+K.w,K.y+K.d/2],['se',K.x+K.w,K.y+K.d],['s',K.x+K.w/2,K.y+K.d],['sw',K.x,K.y+K.d],['w',K.x,K.y+K.d/2]];
  const cu={nw:'nwse',se:'nwse',ne:'nesw',sw:'nesw',n:'ns',s:'ns',e:'ew',w:'ew'};
  if(!S.phone&&!S.ro)o+=H.map(([k,x,y])=>`<g data-h="${k}" style="cursor:${cu[k]}-resize"><circle cx="${x}" cy="${y}" r="${hs*1.7}" fill="transparent"/><rect x="${x-hs/2}" y="${y-hs/2}" width="${hs}" height="${hs}" fill="#fff" stroke="var(--acc)" stroke-width="${2.5*u}"/></g>`).join('');
 }
 if(S.tool==='cal'&&S.cal.length){const[a,b]=S.cal,r=7*u;
  if(b){const dx=b.x-a.x,dy=b.y-a.y,ln=Math.hypot(dx,dy);o+=`<path d="M${a.x} ${a.y}L${b.x} ${b.y}" stroke="var(--acc)" stroke-width="${3*u}" pointer-events="none"/>`;
   if(curBg(1)&&curBg(1).cal)o+=`<text x="${(a.x+b.x)/2}" y="${(a.y+b.y)/2-10*u}" text-anchor="middle" font-size="${14*u}" font-weight="800" fill="var(--acc)" stroke="var(--paper)" stroke-width="${4*u}" paint-order="stroke" pointer-events="none">${mm(ln)}</text>`}
  for(const q of S.cal)o+=`<circle cx="${q.x}" cy="${q.y}" r="${r}" fill="var(--paper)" stroke="var(--acc)" stroke-width="${3*u}" pointer-events="none"/><path d="M${q.x-r*2} ${q.y}h${r*4}M${q.x} ${q.y-r*2}v${r*4}" stroke="var(--acc)" stroke-width="${1.2*u}" pointer-events="none"/>`}
 if(!EL)o+=ghost('wall',u);
 if(!EL)o+=(show('reperes')?guidesSvg(cur.id,u,V.vbP)+ghost('metre',u):'')+(show('cotes')?dimsSvg(cur.id,u)+ghost('cote',u):'')+multiSvg(cur.id,u)+alignSvg(u,V.vbP);
 if(!EL&&!V.drag)o+=videsSvg(u);
 svg.innerHTML=o;
 wallsNote(cur.id);
 V.drawn={vb:V.vbP,ms:performance.now()-t0};
}
/** Murs impossibles à calculer (audit passe 4, Q1) : les pièces restent dessinées, on le dit et on propose d'annuler. */
function wallsNote(lid){let p=$('#wfail');if(V.drag)return;if(!wallModel(lid).failed){p?.remove();return}
 const can=hist.length>0&&!S.ro;if(p&&p.dataset.can===String(can))return;p?.remove();
 p=document.createElement('div');p.id='wfail';p.className='ovpop';p.dataset.can=can;p.setAttribute('role','alert');
 p.innerHTML=`<p><b>Les murs de ce niveau ne peuvent pas être calculés.</b> Vos pièces sont toujours là, dessinées sans épaisseur de mur. ${can?'La dernière modification est sans doute en cause.':S.ro?'':'Déplacez ou redimensionnez la dernière pièce modifiée pour les retrouver.'}</p>${can?'<div class="ovb"><button class="b p">Annuler la dernière modification</button></div>':''}`;
 const st=$('#stage').getBoundingClientRect();p.style.left=st.left+st.width/2+'px';p.style.top=st.top+70+'px';
 p.querySelector('button')?.addEventListener('click',()=>{undo();focusPlan()});$('#stage').append(p)}
/** Pièce déplacée sur une voisine : le geste est déjà enregistré ; la réponse le complète, dans la même annulation (audit passe 4, Q1). */
function askMoved(r,f){const h=hist[hist.length-1];
 askOverlap(r,q=>held(()=>{const c=C.rooms[r.id];if(!c)return;const n1={...c,x:q.x,y:q.y,w:q.w,d:q.d,...(q.okOver?{okOver:true}:{})},n=q.okOver||q.w!==r.w||q.d!==r.d?n1:keepDims(f.r0,n1);
   // les ouvertures repartent de leur place d'avant le geste : sur la voisine chevauchée, elles changeraient de mur
   const to={...f.all,...Object.fromEntries(followOpens(f.r0,n,f.all).ops.map(o=>[o.id,o]))};
   commit('',()=>{put('rooms',n);for(const o of Object.values(to)){const z=C.openings[o.id];if(z&&f.all[o.id]&&(z.x!==o.x||z.y!==o.y))put('openings',{...z,x:o.x,y:o.y})}});
   if(hist[hist.length-2]===h)h.push(...hist.pop())}),
  ()=>{if(hist[hist.length-1]===h)undo()},{fix:slideOut(r),later:true})}
/** Mètres par pixel écran. */
export const pu=()=>V.vbP[2]/Math.max(1,$('#stage').clientWidth);
export function pt(e){const svg=$('#plan'),p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const q=p.matrixTransform(svg.getScreenCTM().inverse());return{x:q.x,y:q.y}}
/** Pièces reçues de la base pendant un geste : appliquées quand il finit. */
function lateRooms(){if(!V.pendingSnap)return false;const s=V.pendingSnap;V.pendingSnap=null;C.rooms={};for(const x of s.docs){const o=x.data();if(o)C.rooms[x.id]=vue({...o,id:x.id})}return true}
/** Abandonne le geste en cours : rien n'est enregistré, la sélection et l'outil restent (audit passe 4, Q10 et Q13).
    `back` : une vue en cours de déplacement revient aussi à son départ. */
export function cancelDrag(back=true){const d=V.drag;if(!d)return false;V.drag=null;V.algn=null;
 if(d.mode==='pan'){if(back){Z.cx=d.z.cx;Z.cy=d.z.cy}$('#plan').style.cursor=V.space||S.tool==='pan'?'grab':''}
 if(d.mode==='wall'){endChain();V.whov=null;toolsUI()}
 lateRooms()?renderAll():drawPlan();return true}
/** Pourquoi l'ouverture glissée ne peut pas rester là, ou null. */
const omoveNo=d=>{const o=C.openings[d.id],n={...o,dir:d.r.dir,x:d.r.x,y:d.r.y};return openRule(n)||newClash(o,n)};
export function endDrag(){if(!V.drag)return;const d=V.drag;V.drag=null;V.algn=null;
 lateRooms();
 // doigt posé puis levé sans glisser : c'est un clic, au même endroit
 if(d.mode==='pan'&&d.touch){if(!d.moved){press({target:document.elementFromPoint(d.c.x,d.c.y)||$('#plan'),clientX:d.c.x,clientY:d.c.y,button:0,pointerType:'mouse',preventDefault(){}});endDrag()}else toolsUI();if(V.redessiner)drawPlan();return}
 if(d.mode==='bg'){const l=C.levels[S.lvl];if(l&&l.bg&&(d.r.x!==d.o.x||d.r.y!==d.o.y)){const x=Math.round(d.r.x*100)/100,y=Math.round(d.r.y*100)/100;commit('Plan de fond déplacé',()=>put('levels',{...l,bg:{...l.bg,x,y}}))}else drawPlan();return}
 if(d.mode==='wall'){if(d.moved&&V.wc&&V.whov){addWall(V.whov);endChain()}toolsUI();drawPlan();return}
 if(d.mode==='wend'||d.mode==='wmove'){wDragEnd(d);return}
 if(d.mode==='imove'){iDragEnd(d);return}
 if(d.mode==='side'){sideDragEnd(d);return}
 if(d.mode==='box'){if(!d.moved&&d.tog){toggleMulti(...d.tog);sheet();drawPlan();return}if(!d.moved){S.sel=null;S.selW=null;S.selO=null;S.multi=null;if(S.v.k!=='home'&&['room','wall','open','item','side','annot','multi'].includes(S.v.k)){S.v={k:'home'};sheet()}drawPlan();return}
  const M=boxPick(S.lvl,d.a,d.b);if(d.add&&S.multi&&S.v.k==='multi')for(const k of Object.keys(M))M[k]=[...new Set([...S.multi[k],...M[k]])];setMulti(M);sheet();drawPlan();return}
 if(d.mode==='omove'){const o=C.openings[d.id],no=o&&d.moved&&omoveNo(d);if(no){toast(no,false);drawPlan();return}if(o&&d.moved&&['x','y','dir','side'].some(k=>d.r[k]!==d.o[k]))commit('Ouverture déplacée',()=>put('openings',{...o,dir:d.r.dir,x:d.r.x,y:d.r.y,side:d.r.side}));else drawPlan();return}
 if(d.mode==='pan'){$('#plan').style.cursor=V.space||S.tool==='pan'?'grab':'';if(S.phone&&!d.moved){Z.free=false;S.sel=d.tap&&C.rooms[d.tap]?d.tap:null;S.v=S.sel?{k:'proom',id:S.sel}:{k:'home'};sheet();drawPlan();return}if(d.keep){drawPlan();toolsUI();return}
  // lecture seule : un clic montre la pièce ou l'ouverture, sans rien pouvoir changer
  if(d.lu&&!d.moved&&(d.tapO||d.tap)){S.selW=null;S.selO=d.tapO||null;S.sel=d.tapO?null:d.tap;S.v=d.tapO?{k:'open',id:d.tapO}:{k:'room',id:d.tap};sheet();drawPlan();return}
  if(!d.moved&&(S.sel||S.selD||S.selW||S.v.k==='item'||S.v.k==='side')){S.sel=null;S.selD=null;S.selW=null;S.v={k:'home'};sheet()}drawPlan();return}
 if(d.mode==='dmove'){const q=C[DC()][d.id];if(q&&d.moved&&(d.r.x!==d.o.x||d.r.y!==d.o.y))commit('Équipement déplacé',()=>put(DC(),{...q,x:d.r.x,y:d.r.y,wd:d.r.wd}));else drawPlan();return}
 if(d.mode==='new'){d.r.w=r3(d.r.w);d.r.d=r3(d.r.d);if(d.r.w>=.5&&d.r.d>=.5){
   const make=(r,host)=>{const n=roomsOf(S.lvl).length+1,id=uid('r');const R={...r,id,...neuve(S.lvl),n:'Pièce '+n,type:'autre',...newCond(),notes:'',floor:'',ph:newPh()};
    S.sel=id;S.v={k:'room',id};held(()=>commit('',()=>{put('rooms',R);if(host)put('rooms',host)}));askRoom(id,!d.doigt)};
   const r={...d.r,ph:newPh()};delete r.id;
   // tracée dans une pièce : elle s'y loge, la grande lui cède la place (T5)
   const lo=lodge({...r,id:'_new'});
   if(lo){const z={...lo.r};delete z.id;make(z,lo.host)}else if(overlaps({...r,id:'_new'}).length){V.ovPend={...r,id:'_new'};askOverlap({...r,id:'_new'},q=>{V.ovPend=null;const z={...q};delete z.id;make(z)},()=>{V.ovPend=null;drawPlan()});drawPlan()}else make(r)}else if(d.r.w<.05&&d.r.d<.05&&d.cible&&C.rooms[d.cible]){S.tool='select';S.sel=d.cible;S.v={k:'room',id:d.cible};toolsUI();sheet();drawPlan()/* un simple clic choisit la pièce (T9) */}else{drawPlan();if(d.r.w<.05&&d.r.d<.05)toast('Pour tracer une pièce, glissez d\'un angle à l\'autre. Entrée : taper ses dimensions',false);else toast(`Trop petit pour une pièce : glissez sur au moins ${toU(.5)} ${unit()} de chaque côté`,false)}}
 else{const ch=['x','y','w','d'].some(k=>d.r[k]!==d.o[k]),lo=ch&&C.rooms[d.id]&&moveLodged(C.rooms[d.id],{...C.rooms[d.id],x:d.r.x,y:d.r.y});
  if(lo){commit('Pièce déplacée',()=>{for(const q of lo.rooms)put('rooms',q);for(const o of lo.openings)put('openings',o)})}
  else if(ch&&C.rooms[d.id]){const r1={...C.rooms[d.id],x:d.r.x,y:d.r.y,w:d.r.w,d:d.r.d},r=ch&&d.r.w===d.o.w&&d.r.d===d.o.d?keepDims(C.rooms[d.id],r1):r1,ask=!r.okOver&&overlaps(r).length>0;{const n='Pièce déplacée',f=followOpens(C.rooms[d.id],r);if(ask)d.f={r0:C.rooms[d.id],all:{...C.openings}};commit(ask?'':n+followTxt(f),()=>{putWalls(C.rooms[d.id],r);put('rooms',r);f.ops.forEach(o=>put('openings',o))},{label:n})}if(ask)askMoved(r,d.f)}else renderAll()}}
/** Le doigt est-il sur l'élément déjà sélectionné (ou sur une de ses poignées) ? Même ordre de priorité que `press`. */
function isHeld(e,p){const t=e.target,on=(sel,k,id)=>{const x=t.closest(sel);return x&&x.dataset[k]===id};
 if(S.mpick)return false;if(t.closest('[data-h],[data-ih],[data-wh]'))return true;
 if(t.closest('[data-open]'))return S.v.k==='open'&&on('[data-open]','open',S.selO);
 if(NET())return S.v.k==='dev'&&on('[data-dev]','dev',S.selD);
 if(t.closest('[data-item]'))return S.v.k==='item'&&on('[data-item]','item',S.v.id);
 if(t.closest('[data-wall]'))return S.v.k==='wall'&&on('[data-wall]','wall',S.selW);
 if(annotAt(S.lvl,p,pu()))return false;
 const sd=sideAt(S.lvl,p,pu());if(sd)return S.v.k==='side'&&S.v.a+''===sd.a+''&&S.v.b+''===sd.b+'';
 return S.v.k==='room'&&on('[data-room]','room',S.sel)}
/** Petite dérive avant de vraiment glisser un élément : 10 px au doigt, 3 px à la souris pour une pièce. */
function jitter(e){const d=V.drag;if(!d||d.go||['new','wall','box'].includes(d.mode))return false;const m=e.pointerType!=='mouse'?10:d.mode==='move'?3:0;
 if(Math.hypot(e.clientX-V.down.x,e.clientY-V.down.y)<m)return true;d.go=true;return false}
export const pUp=e=>{PTR.delete(e.pointerId);if(V.pinch){if(PTR.size<2){V.pinch=null;if(V.redessiner)drawPlan()}if(!PTR.size)toolsUI();return}if(V.drag&&V.drag.mode==='pan'&&!V.drag.touch)endDrag();else held(endDrag)};

const TAP=['door','win','stair','dev','struct','metre','cote','cal'];
/** Appui sur le plan : choisit l'outil ou l'élément visé et prépare le geste (V.drag). */
function press(e){
 const p=pt(e);
 if(e.button===1||V.space||S.tool==='pan'){e.preventDefault();V.drag={mode:'pan',c:{x:e.clientX,y:e.clientY},z:{cx:Z.cx,cy:Z.cy},moved:false,keep:true};$('#plan').style.cursor='grabbing';try{$('#plan').setPointerCapture(e.pointerId)}catch(_){}return}
 if(e.button>1)return;
 if(S.ro||S.phone){const tr=e.target.closest('[data-room]'),lu=S.ro&&!S.phone&&S.tool==='select'&&!NET();V.drag={mode:'pan',c:{x:e.clientX,y:e.clientY},z:{cx:Z.cx,cy:Z.cy},moved:false,tap:tr?tr.dataset.room:null,lu,tapO:lu&&e.target.closest('[data-open]')?.dataset.open};try{$('#plan').setPointerCapture(e.pointerId)}catch(_){}return}
 // au doigt, seul ce qui est déjà sélectionné se glisse : ailleurs, on fait défiler, et un simple appui sélectionne (audit passe 4, Q13)
 // un outil qui pose dès l'appui attend que le doigt se lève : pincer pour zoomer ou faire défiler ne pose rien
 if(e.pointerType!=='mouse'&&(S.tool==='select'?!isHeld(e,p):TAP.includes(S.tool)||S.tool==='wall'&&V.wc)){V.drag={mode:'pan',c:{x:e.clientX,y:e.clientY},z:{cx:Z.cx,cy:Z.cy},moved:false,touch:true};try{$('#plan').setPointerCapture(e.pointerId)}catch(_){}return}
 const h=e.target.closest('[data-h]'),g=e.target.closest('[data-room]');let go=e.target.closest('[data-open]');
 // une poutre passe au-dessus des ouvertures : un 2e clic sur la poutre déjà sélectionnée prend l'ouverture dessous (et inversement)
 {const gi0=e.target.closest('[data-item]');if(S.tool==='select'&&!go&&gi0&&S.v.k==='item'&&S.v.id===gi0.dataset.item&&!e.target.closest('[data-ih]'))go=document.elementsFromPoint(e.clientX,e.clientY).map(x=>x.closest&&x.closest('[data-open]')).find(Boolean)||null}
 // Maj, Ctrl ou ⌘ + clic (au doigt : mode « Sélectionner plusieurs ») : ajouter ou retirer de la sélection
 if(S.tool==='select'&&!S.ro&&!NET()&&(e.shiftKey||e.ctrlKey||e.metaKey||S.mpick)&&!e.target.closest('[data-h],[data-ih],[data-wh]')){const t=e.target,a=go||t.closest('[data-open]'),it=t.closest('[data-item]'),wl=t.closest('[data-wall]'),rm=t.closest('[data-room]');
  const hit=a&&C.openings[a.dataset.open]?['openings',a.dataset.open]:it&&C.items[it.dataset.item]?['items',it.dataset.item]:wl&&C.walls[wl.dataset.wall]?['walls',wl.dataset.wall]:(sd=>sd?['sides',sideKey(sd)]:null)(!annotAt(S.lvl,p,pu())&&sideAt(S.lvl,p,pu()))||(rm&&C.rooms[rm.dataset.room]?['rooms',rm.dataset.room]:null);
  // sur une pièce, à la souris : glisser trace un cadre de sélection, un simple clic ajoute ou retire la pièce
  if(hit&&hit[0]==='rooms'&&e.pointerType==='mouse'){V.drag={mode:'box',a:p,b:p,c:{x:e.clientX,y:e.clientY},moved:false,add:true,tog:hit};try{$('#plan').setPointerCapture(e.pointerId)}catch(_){}return}
  if(hit){toggleMulti(...hit);sheet();drawPlan();return}}
 if(S.tool==='door'||S.tool==='win'){placeOpen(p);return}
 if(S.tool==='select'&&go&&!h&&C.openings[go.dataset.open]){const id=go.dataset.open;if(S.selO!==id||S.v.k!=='open'){if(S.selO!==id)S.oview=null;S.selO=id;S.sel=null;S.v={k:'open',id};sheet()}
  const o=C.openings[id];V.drag={mode:'omove',id,o:{...o},r:{...o},p};try{$('#plan').setPointerCapture(e.pointerId)}catch(_){}drawPlan();return}
 if(S.selO&&S.tool==='select'&&!h){S.selO=null;if(S.v.k==='open'&&!g)S.v={k:'home'}}
 if(NET()){const gd=e.target.closest('[data-dev]');
  if(S.tool==='dev'){PL()?placeP(p):placeDev(p);return}
  if(gd&&C[DC()][gd.dataset.dev]){const id=gd.dataset.dev;if(S.selD!==id||S.v.k!=='dev'){S.selD=id;S.v={k:'dev',id};sheet()}const q=C[DC()][id];V.drag={mode:'dmove',id,o:{...q},r:{...q},p}}
  else V.drag={mode:'pan',c:{x:e.clientX,y:e.clientY},z:{cx:Z.cx,cy:Z.cy},moved:false};
  try{$('#plan').setPointerCapture(e.pointerId)}catch(_){}drawPlan();return}
 if(S.tool==='wall'){const q=wSnap(p,pu(),V.wc&&V.wc.a,e.shiftKey);V.whov=q;
  if(!V.wc){V.wc={a:[q.x,q.y],s:[q.x,q.y],cap:q.cap,face:q.face};V.drag={mode:'wall',c:{x:e.clientX,y:e.clientY},moved:false};try{$('#plan').setPointerCapture(e.pointerId)}catch(_){}}
  else if(addWall(q))endChain();
  toolsUI();drawPlan();return}
 if(S.tool==='stair'){placeItem(p,pu());return}
 if(S.tool==='metre'){metreDown(p,pu(),e.shiftKey);toolsUI();drawPlan();return}
 if(S.tool==='cote'){coteDown(p,pu(),e.shiftKey);toolsUI();drawPlan();return}
 if(S.tool==='struct'){structClick(p,pu());renderAll();return}
 const gi=e.target.closest('[data-item]'),ih=e.target.closest('[data-ih]');
 if(S.tool==='select'&&ih&&gi&&C.items[gi.dataset.item]&&!S.ro){V.drag=iDragStart(gi.dataset.item,p,ih.dataset.ih);try{$('#plan').setPointerCapture(e.pointerId)}catch(_){}drawPlan();return}
 if(S.tool==='select'&&gi&&!h&&C.items[gi.dataset.item]){const id=gi.dataset.item;S.sel=null;S.selO=null;S.selW=null;if(S.v.k!=='item'||S.v.id!==id){S.v={k:'item',id};sheet()}
  V.drag=iDragStart(id,p);try{$('#plan').setPointerCapture(e.pointerId)}catch(_){}drawPlan();return}
 if(S.v.k==='item'&&S.tool==='select'&&g){S.v={k:'home'}}
 const gw=e.target.closest('[data-wall]'),wh=e.target.closest('[data-wh]');
 if(S.tool==='select'&&wh&&S.selW&&C.walls[S.selW]){V.drag=wDragStart(S.selW,wh.dataset.wh,p);try{$('#plan').setPointerCapture(e.pointerId)}catch(_){}drawPlan();return}
 if(S.tool==='select'&&gw&&!h&&C.walls[gw.dataset.wall]){const id=gw.dataset.wall;if(S.selW!==id||S.v.k!=='wall'){S.selW=id;S.sel=null;S.selO=null;S.v={k:'wall',id};sheet()}
  {const sd=wallSide(C.walls[id]);V.drag=sd&&!S.ro?{mode:'side',v:sd,p,off:0,c:{x:e.clientX,y:e.clientY}}:wDragStart(id,null,p)};try{$('#plan').setPointerCapture(e.pointerId)}catch(_){}drawPlan();return}
 if(S.selW&&S.tool==='select'){S.selW=null;if(S.v.k==='wall'){S.v={k:'home'};sheet()}}
 if(S.tool==='select'&&!h){const an=annotAt(S.lvl,p,pu());if(an){S.sel=null;S.selO=null;S.selW=null;S.v={k:'annot',lvl:S.lvl,...an};sheet();drawPlan();return}}
 if(S.tool==='select'&&!h){const sd=sideAt(S.lvl,p,pu());if(sd){S.sel=null;S.selO=null;S.selW=null;if(S.v.k!=='side'||S.v.a+''!==sd.a+''||S.v.b+''!==sd.b+''){S.v=sd;sheet()}if(!S.ro){V.drag={mode:'side',v:S.v,p,off:0,c:{x:e.clientX,y:e.clientY}};try{$('#plan').setPointerCapture(e.pointerId)}catch(_){}}drawPlan();return}}
 if(S.v.k==='side'){S.v={k:'home'};sheet()}
 if(S.tool==='cal'){S.cal=S.cal.length>=2?[p]:[...S.cal,p];drawPlan();sheet();if(S.cal.length===2)setTimeout(()=>{const i=$('#cal-d');if(i)i.focus()},60);return}
 if(S.tool==='bg'){const B=curBg();if(!B)return;V.drag={mode:'bg',id:'_bg',o:{x:B.x,y:B.y},r:{x:B.x,y:B.y},p}}
 else if(S.tool==='draw'){const[x,y]=corner(p,edges());V.drag={mode:'new',doigt:e.pointerType!=='mouse',cible:g&&g.dataset.room,id:'_new',sx:x,sy:y,r:{id:'_new',lvl:S.lvl,...neuve(S.lvl),n:'',type:'autre',x,y,w:0,d:0}}}
 else if(h&&S.sel&&C.rooms[S.sel]){V.drag={...gripStart(C.rooms[S.sel],h.dataset.h,p),c:{x:e.clientX,y:e.clientY}}}
 // glisser une pièce la déplace, choisie ou non, comme un mur ou une porte (audit passe 6, T9) ; le cadre de sélection part du vide, ou d'une pièce avec Maj ou « Plusieurs »
 else if(g){const id=g.dataset.room;if(S.sel!==id||S.v.k!=='room'){S.sel=id;S.v={k:'room',id};sheet()}const r=C.rooms[id];V.drag={mode:'move',id,o:{...r},r:{...r},p}}
 else if(S.tool==='select'&&e.pointerType==='mouse'&&!S.ro){V.drag={mode:'box',a:p,b:p,c:{x:e.clientX,y:e.clientY},moved:false,add:e.shiftKey}}
 else{V.drag={mode:'pan',c:{x:e.clientX,y:e.clientY},z:{cx:Z.cx,cy:Z.cy},moved:false}}
 if(V.drag&&V.drag.mode!=='pan'&&V.drag.mode!=='bg')V.drag.E=edges(V.drag.id);
 try{$('#plan').setPointerCapture(e.pointerId)}catch(_){}drawPlan();
}

/** Le focus est sur le plan : ses touches (flèches, Suppr, lettres…) n'agissent que dans ce cas (audit passe 4, Q14). */
export const onPlan=()=>document.activeElement===$('#plan');
export const focusPlan=()=>$('#plan').focus({preventScroll:true});

export function init(){
$('#plan').setAttribute('tabindex','0');
// le contour du plan ne sert qu'à qui se déplace avec Tab : ni à l'ouverture, ni après un clic ou un raccourci
addEventListener('keydown',e=>{if(e.key==='Tab')document.documentElement.classList.add('clavier')},true);addEventListener('pointerdown',()=>document.documentElement.classList.remove('clavier'),true);
for(const k of['pointerdown','wheel'])addEventListener(k,endGlide,{capture:true,passive:true});
// un outil choisi à la souris ou au doigt rend la main au plan ; au clavier, le focus reste sur le bouton
document.addEventListener('click',e=>{if(e.detail&&S.mode==='plan'&&e.target.closest?.('#tools :is([data-tool],[data-zoom],[data-layer],[data-lvl],[data-okpick],[data-wkind],[data-skind])'))focusPlan()},true);
$('#plan').addEventListener('pointerdown',e=>{
 if(!S.ready||!C.levels[S.lvl])return;
 PTR.set(e.pointerId,{x:e.clientX,y:e.clientY});V.down={x:e.clientX,y:e.clientY};
 if(PTR.size===2){// pincer pour zoomer : on abandonne le geste en cours
  cancelDrag(false);const[a,b]=[...PTR.values()];V.pinch={d:Math.hypot(a.x-b.x,a.y-b.y),k:Z.k,c:pt({clientX:(a.x+b.x)/2,clientY:(a.y+b.y)/2}),vb:V.vbP.slice(),mx:(a.x+b.x)/2,my:(a.y+b.y)/2};
  try{$('#plan').setPointerCapture(e.pointerId)}catch(_){}drawPlan();return}
 if(PTR.size>2)return;
 press(e)});
$('#plan').addEventListener('pointermove',e=>{
 if(PTR.has(e.pointerId))PTR.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(V.pinch&&PTR.size===2){const[a,b]=[...PTR.values()],d=Math.hypot(a.x-b.x,a.y-b.y),W=$('#stage').clientWidth||1;
  const k=Math.min(ZMAX,Math.max(ZMIN,V.pinch.k*d/Math.max(1,V.pinch.d)));Z.free=true;
  // le point pincé suit le centre des doigts
  const w=V.pinch.vb[2]*V.pinch.k/k,h=V.pinch.vb[3]*V.pinch.k/k,rc=$('#plan').getBoundingClientRect(),mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
  Z.k=k;Z.cx=V.pinch.c.x-((mx-rc.left)/rc.width-.5)*w;Z.cy=V.pinch.c.y-((my-rc.top)/rc.height-.5)*h;reframe();return}
 if(jitter(e))return;
 if(!V.drag&&S.tool==='dev'&&NET()&&S.ready&&C.levels[S.lvl]){S.hov=dPos(dKind(),pt(e),S.lvl);drawGhost();return}
 if(V.drag&&V.drag.mode==='dmove'){const p=pt(e);if(!V.drag.moved&&Math.hypot(p.x-V.drag.p.x,p.y-V.drag.p.y)<.04)return;V.drag.moved=true;const q=dPos(V.drag.o.kind,p,S.lvl);V.drag.r={...V.drag.r,...q};drawPlan();return}
 if(!V.drag&&(S.tool==='door'||S.tool==='win')&&S.ready&&C.levels[S.lvl]){const K=OK[S.tool==='door'?S.lastDoor:S.lastWin];S.hov=nearWall(pt(e),K.w,S.lvl,wallReach(pt(e)));drawGhost();return}
 if(S.tool==='wall'&&S.ready&&C.levels[S.lvl]&&!NET()&&(!V.drag||V.drag.mode==='wall')){const q=wSnap(pt(e),pu(),V.wc&&V.wc.a,e.shiftKey);
  if(V.drag&&!V.drag.moved&&Math.hypot(e.clientX-V.drag.c.x,e.clientY-V.drag.c.y)>8)V.drag.moved=true;
  if(!V.whov||q.x!==V.whov.x||q.y!==V.whov.y||q.k!==V.whov.k||q.n!==V.whov.n){V.whov=q;drawGhost()}return}
 if(V.drag&&(V.drag.mode==='wend'||V.drag.mode==='wmove')){wDragMove(V.drag,pt(e),pu(),e.shiftKey);drawPlan();return}
 if(V.drag&&V.drag.mode==='imove'){iDragMove(V.drag,pt(e),pu());drawPlan();return}
 if(!V.drag&&S.tool==='cote'&&!NET()&&S.ready&&C.levels[S.lvl]){coteMove(pt(e),pu(),e.shiftKey);drawGhost();return}
 if(V.drag&&V.drag.mode==='box'){if(!V.drag.moved&&Math.hypot(e.clientX-V.drag.c.x,e.clientY-V.drag.c.y)<5)return;V.drag.moved=true;V.drag.b=pt(e);drawPlan();return}
 if(!V.drag&&S.tool==='metre'&&!NET()&&S.ready&&C.levels[S.lvl]){metreMove(pt(e),pu(),e.shiftKey);drawGhost();return}
 if(!V.drag&&S.tool==='stair'&&!NET()&&S.ready&&C.levels[S.lvl]){hoverItem(pt(e),pu());drawGhost();return}
 if(!V.drag&&S.tool==='struct'&&!NET()&&S.ready&&C.levels[S.lvl]){structHover(pt(e),pu());drawGhost();return}
 if(!V.drag){hover(e,pt(e),pu());return}
 if(V.drag.mode==='side'){if(!V.drag.moved&&Math.hypot(e.clientX-V.drag.c.x,e.clientY-V.drag.c.y)<5)return;V.drag.moved=true;if(sideDragMove(V.drag,pt(e)))drawPlan();return}
 if(V.drag.mode==='omove'){const p=pt(e);if(!V.drag.moved&&Math.hypot(p.x-V.drag.p.x,p.y-V.drag.p.y)<.04)return;V.drag.moved=true;const nw=nearWall(p,+V.drag.o.w||.8);
  if(nw){let x=nw.x,y=nw.y;const hw=(+V.drag.o.w||.8)/2;
   // le long du mur, le centre ou un bord de l'ouverture s'aligne sur un repère ou un bout de cote
   if(nw.dir==='h'){const s=alignBox(S.lvl,x-hw,x+hw,y,y,12*pu(),'x');x=Math.round((x+s.dx)*1000)/1000}else{const s=alignBox(S.lvl,x,x,y-hw,y+hw,12*pu(),'y');y=Math.round((y+s.dy)*1000)/1000}
   V.drag.r={...V.drag.r,dir:nw.dir,x,y,side:nw.dir===V.drag.o.dir?V.drag.r.side:nw.side}}drawPlan();return}
 if(V.drag.mode==='pan'){const dx=e.clientX-V.drag.c.x,dy=e.clientY-V.drag.c.y;if(!V.drag.moved&&Math.hypot(dx,dy)<5)return;V.drag.moved=true;
  Z.free=true;const m=V.vbP[2]/Math.max(1,$('#plan').getBoundingClientRect().width);Z.cx=V.drag.z.cx-dx*m;Z.cy=V.drag.z.cy-dy*m;reframe();return}
 const p=pt(e),r=V.drag.r;
 if(V.drag.mode==='new'){const[x,y]=corner(p,V.drag.E,V.drag);r.x=Math.min(x,V.drag.sx);r.y=Math.min(y,V.drag.sy);r.w=Math.abs(x-V.drag.sx);r.d=Math.abs(y-V.drag.sy)}
 else if(V.drag.mode==='bg'){r.x=V.drag.o.x+(p.x-V.drag.p.x);r.y=V.drag.o.y+(p.y-V.drag.p.y)}
 else if(V.drag.mode==='move'){const q=snapMove(V.drag.o,p.x-V.drag.p.x,p.y-V.drag.p.y,V.drag.E);r.x=q.x;r.y=q.y}
 if(C.rooms[V.drag.id])V.drag.os=followMap(C.rooms[V.drag.id],{...C.rooms[V.drag.id],x:r.x,y:r.y,w:r.w,d:r.d});
 drawPlan()});
$('#plan').addEventListener('pointerup',pUp);
$('#plan').addEventListener('pointercancel',e=>{cancelDrag(false);pUp(e)});
// avant tout autre gestionnaire : pendant un geste, Échap (ou Ctrl+Z) y renonce, sans fermer la fiche ni quitter l'outil
addEventListener('keydown',e=>{if(!V.drag||!(e.key==='Escape'||(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'))return;e.preventDefault();e.stopImmediatePropagation();cancelDrag()},true);
$('#plan').addEventListener('pointerenter',()=>V.overPlan=true);
$('#plan').addEventListener('pointerleave',()=>{V.overPlan=false;clearHover();if(S.hov){S.hov=null;drawGhost()}if(V.whov&&!V.wc){V.whov=null;drawGhost()}});
$('#plan').addEventListener('contextmenu',e=>{if(S.tool==='wall'){e.preventDefault();if(endChain()){toolsUI();drawPlan()}}});
$('#plan').addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault()});
$('#plan').addEventListener('mousedown',e=>{if(e.button===1)e.preventDefault()});
$('#plan').addEventListener('wheel',e=>{if(!S.ready||!C.levels[S.lvl])return;e.preventDefault();
 const m=V.vbP[2]/Math.max(1,$('#plan').getBoundingClientRect().width),px=e.deltaMode===1?16:1;
 // Ctrl+molette ou pincement du pavé tactile : zoom ; Maj+molette : défilement horizontal ;
 // défilement à deux doigts (deltaX présent) : déplacement ; molette seule : zoom sous le curseur
 if(e.ctrlKey||e.metaKey){const p=pt(e);zoomAt(Math.exp(-Math.max(-50,Math.min(50,e.deltaY*px))*.02),p.x,p.y)}
 else if(e.shiftKey)panBy((e.deltaY||e.deltaX)*px*m,0);
 else if(e.deltaMode===0&&Math.abs(e.deltaX)>.5)panBy(e.deltaX*m,e.deltaY*m);
 else{const p=pt(e);zoomAt(Math.exp(-Math.max(-60,Math.min(60,e.deltaY*px))*.0025),p.x,p.y)}
 clearTimeout(Z.t);Z.t=setTimeout(toolsUI,150)},{passive:false});
$('#plan').addEventListener('dblclick',e=>{if(S.tool==='wall')return;/* recliquer au même point termine déjà la chaîne */if(e.target.closest('[data-room]')){const i=$('#r-n');if(i){i.focus();i.select()}}});
}
