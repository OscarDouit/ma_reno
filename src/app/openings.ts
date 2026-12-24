// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { wfBlock, wfHist } from './wf';
import { PH_O, Q_O, inState, newPh, opPh, phRow, pill, pillL, wPh } from './phase';
import { back, pl } from './panels';
import { commit, put, toast } from './save';
import { box, mat, rbox } from './scene3d';
import { netPts } from './thick';
import { inPoly } from './geom';
import { $, C, S, axSides, esc, lvlName, r3, roomsOf, toU, uid, unit, ust } from './state';
import { V } from './vars';
import { WT, wallUnder } from './walls';
import { onBearing } from './struct';
import { beamBtns, beamOverOf, issueBox, opAt, openWarn, whyNot } from './rules';
import { guideCuts } from './guides';
import { champTip, tip } from './gloss';

// ouverture : {id,lvl,kind,dir:'h'|'v',x,y (milieu, sur la ligne du mur),w,h,sill,hinge:0|1,side:1|-1,cond,notes}
// Catalogue. t : outil qui la pose (porte / fenêtre) ; sym : dessin sur le plan ; cat : nom dans les résumés ;
// swing : on choisit le côté vers lequel elle s'ouvre ; hinge : on choisit gauche / droite ; door : porte à battant(s).
export const OK={
 porte:{n:'Porte',w:.83,h:2.04,s:0,t:'door',sym:'leaf1',cat:'porte',door:1,swing:1,hinge:1},
 double:{n:'Porte double',w:1.4,h:2.04,s:0,t:'door',sym:'leaf2',cat:'porte',door:1,swing:1},
 entree:{n:'Porte d\'entrée',w:.9,h:2.15,s:0,t:'door',sym:'leaf1',cat:'porte',door:1,swing:1,hinge:1,thick:1},
 coulissante:{n:'Porte coulissante',w:.83,h:2.04,s:0,t:'door',sym:'slide',cat:'porte',swing:1,hinge:1},
 galandage:{n:'Porte à galandage',w:.83,h:2.04,s:0,t:'door',sym:'pocket',cat:'porte',hinge:1},
 passage:{n:'Passage sans porte',w:.9,h:2.04,s:0,t:'door',sym:'none',cat:'passage',bare:1},
 garage:{n:'Porte de garage',w:2.4,h:2,s:0,t:'door',sym:'garage',cat:'porte de garage',swing:1},
 fenetre:{n:'Fenêtre 2 vantaux',w:1,h:1.15,s:.95,t:'win',sym:'win2',cat:'fenêtre',glass:1,ext:1},
 fen1:{n:'Fenêtre 1 vantail',w:.6,h:1.15,s:.95,t:'win',sym:'win1',cat:'fenêtre',glass:1,ext:1},
 pf:{n:'Porte-fenêtre',w:1.4,h:2.15,s:0,t:'win',sym:'win2',cat:'porte-fenêtre',glass:1,ext:1,swing:1},
 baie:{n:'Baie coulissante',w:2.4,h:2.15,s:0,t:'win',sym:'slidewin',cat:'baie vitrée',glass:1,ext:1},
 fixe:{n:'Châssis fixe',w:.6,h:1.15,s:.95,t:'win',sym:'fixed',cat:'fenêtre',glass:1,ext:1},
 oeil:{n:'Œil-de-bœuf',w:.6,h:.6,s:1.5,t:'win',sym:'round',cat:'fenêtre',glass:1,ext:1},
 soupirail:{n:'Soupirail',w:.6,h:.35,s:1.7,t:'win',sym:'high',cat:'soupirail',glass:1,ext:1},
 verriere:{n:'Verrière intérieure',w:1.5,h:1.1,s:1,t:'win',sym:'glass',cat:'verrière',glass:1},
 // ancienne maison : baie ouverte, sans châssis ni vitre (grange, fenil, jour d'aération)
 trou:{n:'Ouverture sans fenêtre',w:.8,h:1,s:1,t:'win',sym:'none',cat:'ouverture',bare:1}};
// caractéristiques (pour chiffrer le remplacement)
export const OMAT={'':'Non précisé',bois:'Bois',pvc:'PVC',alu:'Aluminium',acier:'Acier',mixte:'Bois-alu'};
export const OGLZ={'':'Non précisé',simple:'Simple vitrage',double:'Double vitrage',triple:'Triple vitrage'};
export const OSHUT={'':'Non précisé',aucun:'Aucun',battants:'Volets battants',roulants:'Volets roulants',persiennes:'Persiennes'};
/** Teintes de menuiserie (RAL courants en secteur protégé) : [code, nom, couleur]. */
export const OCOL=[['9016','Blanc','#f1f0ea'],['9010','Blanc cassé','#efeadb'],['1015','Ivoire clair','#e6d6b5'],['7035','Gris clair','#c5c7c4'],['7016','Gris anthracite','#383e42'],['7022','Gris terre d\'ombre','#4b4d46'],
 ['6021','Vert pâle','#89ac76'],['6005','Vert mousse','#2f4538'],['5024','Bleu pastel','#5d9bba'],['5014','Bleu pigeon','#63789a'],['3004','Rouge pourpre','#6d2530'],['8017','Brun chocolat','#44322d'],['bois','Bois naturel (lasure)','#a8743f'],['chene','Chêne foncé','#6a4a2f']];
/** Teinte par défaut d'après le matériau (une porte d'entrée sans précision : bois). */
export const defCol=o=>o.mat==='bois'||(!o.mat&&o.kind==='entree')?'bois':o.mat==='alu'||o.mat==='acier'?'7016':'9016';
export const colHex=c=>(OCOL.find(x=>x[0]===c)||[])[2]||(/^#/.test(c||'')?c:'#d8d8d4');
export const opCol=o=>o.col||defCol(o);
export const shutCol=o=>o.colV||opCol(o);
const colPill=(lab,k,cur,none)=>pillL(lab,'fset',[['of:'+k+':',none],...OCOL.map(([c,n,h])=>['of:'+k+':'+c,n+(/^\d/.test(c)?' · RAL '+c:''),h])],'of:'+k+':'+(cur||''));
export const opens=lid=>Object.values(C.openings).filter(o=>o.lvl===lid&&inState(opPh(o)));
// mur le plus proche d'un point : bords des pièces (hors terrasses)
export function nearWall(p,w,lid=S.lvl,thr){thr=thr||Math.max(.35,18*V.vbP[2]/Math.max(1,$('#stage').clientWidth));let best=null;
 for(const r of roomsOf(lid)){if(r.type==='exterieur')continue;
  for(const{dir,line,a0,a1}of axSides(r)){
   const al=dir==='h'?p.x:p.y,pe=dir==='h'?p.y:p.x;if(al<a0-.05||al>a1+.05)continue;const dd=Math.abs(pe-line);
   if(dd<thr&&(!best||dd<best.dd))best={dd,dir,line,a0,a1,al,side:pe<line?-1:1}}}
 // murs tracés trait par trait (seulement les horizontaux et verticaux)
 for(const w of Object.values(C.walls||{}).filter(x=>x.lvl===lid&&inState(wPh(x)))){const h=Math.abs(w.a[1]-w.b[1])<.002,v=Math.abs(w.a[0]-w.b[0])<.002;if(!h&&!v)continue;
  const dir=h?'h':'v',line=h?w.a[1]:w.a[0],a0=Math.min(h?w.a[0]:w.a[1],h?w.b[0]:w.b[1]),a1=Math.max(h?w.a[0]:w.a[1],h?w.b[0]:w.b[1]);
  const al=dir==='h'?p.x:p.y,pe=dir==='h'?p.y:p.x;if(al<a0-.05||al>a1+.05)continue;const dd=Math.abs(pe-line);
  if(dd<thr&&(!best||dd<best.dd-.01))best={dd,dir,line,a0,a1,al,side:pe<line?-1:1}}
 if(!best)return null;const{dir,line,a0,a1}=best;
 // au centimètre, compté depuis le début du mur : les distances aux angles tombent juste
 let c=a1-a0>=w?Math.min(a1-w/2,Math.max(a0+w/2,a0+Math.round((best.al-w/2-a0)*100)/100+w/2)):(a0+a1)/2;
 // repères (outil Mètre) : le milieu ou un bord de l'ouverture s'y accroche
 if(a1-a0>=w){const tol=10*V.vbP[2]/Math.max(1,$('#stage').clientWidth);let bc=null,bd=tol;for(const g of guideCuts(lid,dir,line))for(const k of[g,g-w/2,g+w/2]){const dd=Math.abs(k-best.al);if(dd<bd&&k>=a0+w/2-1e-6&&k<=a1-w/2+1e-6){bd=dd;bc=k}}if(bc!=null)c=bc}
 return{dir,x:r3(dir==='h'?c:line),y:r3(dir==='h'?line:c),side:best.side}}
/** Côté de la pièce sur lequel est posée l'ouverture (le plus proche), ou null. */
export function wallSide(o,r){if(o.lvl!==r.lvl)return null;const c=o.dir==='h'?o.x:o.y,ln=o.dir==='h'?o.y:o.x;
 return axSides(r).filter(s=>s.dir===o.dir&&Math.abs(ln-s.line)<.2&&c>s.a0-.01&&c<s.a1+.01).sort((a,b)=>Math.abs(ln-a.line)-Math.abs(ln-b.line))[0]||null}
export const onWall=(o,r)=>!!wallSide(o,r);
export const roomOpens=r=>opens(r.lvl).filter(o=>onWall(o,r));
const PLU={'porte de garage':'portes de garage','porte-fenêtre':'portes-fenêtres','baie vitrée':'baies vitrées',soupirail:'soupiraux'},plu=(n,w)=>n+' '+(n>1?PLU[w]||w+'s':w);
export function opSummary(list){const n={};for(const o of list){const k=(OK[o.kind]||OK.porte).cat;n[k]=(n[k]||0)+1}
 const t=Object.entries(n).map(([k,v])=>plu(v,k)).join(', ');const rv=list.filter(o=>o.cond==='renover').length;return t?t+(rv?` · ${rv} à remplacer`:''):''}
export function opWhere(o){const rs=roomsOf(o.lvl).filter(r=>r.type!=='exterieur'&&onWall(o,r)).map(r=>r.n);const w=!rs.length&&wallUnder(o);return rs.length>1?'Entre '+rs.join(' et '):rs.length?'Mur extérieur · '+rs[0]:w?(WT[w.k]||WT.cloison).n:'Hors des murs'}
export function opSvg(o,u,T,mode){// mode : '', 'on', 'ghost', 'no' (place refusée)
 const h=o.dir==='h',P=(t,n)=>h?[o.x+t,o.y+n]:[o.x+n,o.y+t],w=+o.w||.8,s=o.side||1,k=OK[o.kind]||OK.porte;
 const col=mode==='icon'?'currentColor':mode==='print'?'#000':mode==='on'?'var(--acc)':mode==='ghost'?'var(--acc)':mode==='no'?'var(--bad)':'var(--ink)',PAP=mode==='icon'?'none':mode==='print'?'#fff':'var(--paper)',sw=1.4*u,gh=mode==='ghost'||o.id==='_g',op=gh?' opacity=".7"':'';
 const R=(t0,t1,n0,n1,f,st,extra='')=>{const a=P(t0,n0),b=P(t1,n1);return`<rect x="${Math.min(a[0],b[0])}" y="${Math.min(a[1],b[1])}" width="${Math.abs(b[0]-a[0])}" height="${Math.abs(b[1]-a[1])}" fill="${f}" stroke="${st}" stroke-width="${sw}"${extra}/>`};
 const Lp=(t0,n0,t1,n1,wd=sw,da='')=>{const a=P(t0,n0),b=P(t1,n1);return`<path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" stroke="${col}" stroke-width="${wd}"${da?` stroke-dasharray="${da}"`:''} fill="none"/>`};
 const leaf=(th,len,dirT,wd)=>{// charnière en th, ouverture vers +dirT le long du mur
  const H0=P(th,0),tip=P(th,s*len),end=P(th+dirT*len,0),a1=Math.atan2(tip[1]-H0[1],tip[0]-H0[0]),a2=Math.atan2(end[1]-H0[1],end[0]-H0[0]),sw2=((a2-a1+4*Math.PI)%(2*Math.PI))<Math.PI?1:0;
  return Lp(th,0,th,s*len,wd)+`<path d="M${tip[0]} ${tip[1]}A${len} ${len} 0 0 ${sw2} ${end[0]} ${end[1]}" fill="none" stroke="${col}" stroke-width="${u}" stroke-dasharray="${4*u} ${3*u}"/>`};
 let g=R(-w/2,w/2,-T/2-u,T/2+u,PAP,'none');
 const jambs=()=>R(-w/2-1.5*u,-w/2+1.5*u,-T/2,T/2,col,'none')+R(w/2-1.5*u,w/2+1.5*u,-T/2,T/2,col,'none');
 const frame=(f=PAP)=>R(-w/2,w/2,-T/2,T/2,f,col);
 const hg=o.hinge?1:-1; // côté des gonds / côté où le panneau se range
 switch(k.sym){
  case'leaf1':g+=jambs()+leaf(hg*w/2,w,-hg,k.thick?3.5*u:2*u);break;
  case'leaf2':g+=jambs()+leaf(-w/2,w/2,1,2*u)+leaf(w/2,w/2,-1,2*u);break;
  case'slide':{const n=s*(T/2+2.5*u),a=P(-hg*w/2,n);g+=jambs()+Lp(hg*w/2,n,hg*w/2+hg*w*.98,n,3*u)+Lp(-w/2,n,w/2,n,u,`${4*u} ${3*u}`)
   +`<path d="M${P(hg*w*.15,n+s*5*u).join(' ')}L${P(hg*w*.38,n+s*5*u).join(' ')}M${P(hg*w*.3,n+s*2*u).join(' ')}L${P(hg*w*.38,n+s*5*u).join(' ')}L${P(hg*w*.3,n+s*8*u).join(' ')}" fill="none" stroke="${col}" stroke-width="${u}"/>`;break}
  case'pocket':g+=jambs()+Lp(hg*w/2,0,hg*w/2+hg*w*.95,0,2.5*u,`${4*u} ${2.5*u}`)+Lp(-w/2,0,w/2,0,u,`${2*u} ${3*u}`);break;
  case'none':g+=jambs();break;
  case'garage':g+=frame('none')+Lp(-w/2,s*T,w/2,s*T,2*u,`${6*u} ${4*u}`);break;
  case'win1':g+=frame()+Lp(-w/2,0,w/2,0,sw);break;
  case'win2':g+=frame()+Lp(-w/2,0,w/2,0,sw)+Lp(0,-T/2,0,T/2,sw);if(o.kind==='pf')g+=leaf(-w/2,w/2,1,1.6*u)+leaf(w/2,w/2,-1,1.6*u);break;
  case'slidewin':g+=frame()+Lp(-w/2,-T/6,w*.06,-T/6,1.8*u)+Lp(-w*.06,T/6,w/2,T/6,1.8*u);break;
  case'fixed':g+=frame()+Lp(-w/2,-T/7,w/2,-T/7,sw)+Lp(-w/2,T/7,w/2,T/7,sw);break;
  case'round':{const c=P(0,0),r=Math.min(w/2,T/2+3*u);g+=frame()+`<circle cx="${c[0]}" cy="${c[1]}" r="${r}" fill="${PAP}" stroke="${col}" stroke-width="${sw}"/>`;break}
  case'high':g+=R(-w/2,w/2,-T/2,T/2,PAP,col,` stroke-dasharray="${3*u} ${2*u}"`)+Lp(-w/2,0,w/2,0,sw,`${3*u} ${2*u}`);break;
  case'glass':{g+=frame()+Lp(-w/2,0,w/2,0,sw);const m=Math.max(1,Math.round(w/.35));for(let i=1;i<m;i++)g+=Lp(-w/2+i*w/m,-T/2,-w/2+i*w/m,T/2,1.8*u);break}
  default:g+=frame()+Lp(-w/2,0,w/2,0,sw)}
 if(mode==='icon'||mode==='print')return g;
 const hit=R(-w/2-4*u,w/2+4*u,-Math.max(T,14*u),Math.max(T,14*u),'transparent','none');
 return`<g${gh?' pointer-events="none"':` data-open="${esc(o.id)}" style="cursor:${S.tool==='select'?'move':'inherit'}"`}${op}>${hit}${g}</g>`}
/** Petit dessin du type d'ouverture (boutons de choix). */
export function opIcon(k){const K=OK[k]||OK.porte,w=K.sym==='garage'||K.sym==='slidewin'||K.sym==='glass'?1.15:.9,u=.06,T=.26,X=.8;
 const wall=(a,b)=>`<path d="M${a} 0H${b}" stroke="currentColor" stroke-width="${T}" opacity=".35"/>`;
 return`<svg class="oki" viewBox="${-X} -.3 ${2*X} 1.3" aria-hidden="true">${wall(-X,-w/2)}${wall(w/2,X)}<g fill="none">${opSvg({id:'_i',dir:'h',x:0,y:0,w,kind:k,side:1,hinge:K.sym==='slide'||K.sym==='pocket'?0:1},u,T,'icon')}</g></svg>`}
export function placeOpen(p){const kind=S.tool==='door'?S.lastDoor:S.lastWin,K=OK[kind],nw=nearWall(p,K.w);
 if(!nw){toast('Touchez un mur pour y placer l\'ouverture',false);return}
 const no=whyNot({lvl:S.lvl,kind,dir:nw.dir,x:nw.x,y:nw.y,w:K.w,h:K.h,sill:K.s,ph:newPh()});if(no){toast(no,false);return}
 addOpen({kind,w:K.w,...nw})}
/** Pose l'ouverture et ouvre sa fiche (à la souris comme par dimensions). */
export function addOpen(nw){const kind=nw.kind,K=OK[kind],id=uid('o');S.selO=id;S.sel=null;S.v={k:'open',id};
 const ph=newPh(),wn=ph==='neuf'&&openWarn({lvl:S.lvl,kind,dir:nw.dir,x:nw.x,y:nw.y});
 commit(K.n+' ajoutée'+(wn?' · mur porteur : prévoir l\'IPN sur la porte et sa poche':''),()=>put('openings',{id,lvl:S.lvl,kind,dir:nw.dir,x:nw.x,y:nw.y,w:nw.w,h:K.h,sill:K.s,hinge:0,side:nw.side,ph,notes:''}))}
// repères « gauche / droite » : vus depuis l'intérieur de la pièce, face au mur
export function opGeo(o,rid){const rs=roomsOf(o.lvl).filter(r=>r.type!=='exterieur'&&onWall(o,r));if(!rs.length)return null;
 const h=o.dir==='h',side=o.side||1;
 const r=rs.find(x=>x.id===rid)||rs.find(x=>wallSide(o,x).n===side)||rs[0],sd=wallSide(o,r);
 const fr=h?[0,-sd.n]:[-sd.n,0],left=[fr[1],-fr[0]],sg=-(h?left[0]:left[1]);
 const a0=sd.a0,a1=sd.a1,c=h?o.x:o.y,w=+o.w||.8;
 const dL=r3(sg>0?(c-w/2)-a0:a1-(c+w/2)),dR=r3(sg>0?a1-(c+w/2):(c-w/2)-a0);
 return{r,rooms:rs,a0,a1,c,w,sg,dL,dR,other:rs.find(x=>x.id!==r.id)}}
export function setDist(o,g,which,v){const w=g.w;let c;
 if(which==='l')c=g.sg>0?g.a0+v+w/2:g.a1-v-w/2;else c=g.sg>0?g.a1-v-w/2:g.a0+v+w/2;
 c=r3(c);return o.dir==='h'?{...o,x:c}:{...o,y:c}}
// poussant gauche : en poussant la porte, les paumelles sont à gauche
export const pushLeft=o=>{const s=o.side||1,hg=o.hinge?1:-1;return o.dir==='h'?hg*s>0:-hg*s>0};
export function vOpen(o){const K=OK[o.kind]||OK.porte,win=K.t==='win'&&K.s>0||K.sym==='glass'||+o.sill>0,G=opGeo(o,S.oview);
 return`${back('Plan')}<p class="kick">${esc(lvlName(o.lvl))} · ${esc(opWhere(o))}</p><h2>${esc(K.n)}</h2>${issueBox('open',o.id)}
 ${phBlock(o)}
 <div class="pills okp"><span class="oki" aria-hidden="true">${opIcon(o.kind)}</span>${pillL('Type'+(o.kind==='galandage'?tip('galandage'):K.t==='win'?tip('vantail'):''),'okind',['door','win'].flatMap(t=>[{g:t==='door'?'Portes':'Fenêtres et vitrages'},...Object.entries(OK).filter(([,x])=>x.t===t).map(([k,x])=>[k,esc(x.n)])]),o.kind)}</div>
 <div class="fg f4">
  <label>Largeur<span class="uin"><input class="f" type="number" step="${ust()}" min="${toU(.3)}" inputmode="decimal" data-of="w" value="${toU(o.w)}"><i>${unit()}</i></span></label>
  <label>Hauteur<span class="uin"><input class="f" type="number" step="${ust()}" min="${toU(.3)}" inputmode="decimal" data-of="h" value="${toU(o.h)}"><i>${unit()}</i></span></label>
  ${win?champTip('allege',`<label>Allège<span class="uin"><input class="f" type="number" step="${ust()}" min="0" inputmode="decimal" data-of="sill" value="${toU(o.sill||0)}"><i>${unit()}</i></span></label>`):''}
  ${G?'':`<label>Position<span class="uin"><input class="f" type="number" step="${ust()}" inputmode="decimal" data-of="pos" value="${toU(o.dir==='h'?o.x:o.y)}"><i>${unit()}</i></span></label>`}
 </div>
 ${G?`<p class="note" style="margin:18px 0 0;font-weight:600;color:var(--ink)">Position sur le mur <span style="font-weight:400;color:var(--mute)">· vue depuis ${esc(G.r.n)}, face au mur</span></p>
 <div class="fg" style="margin-top:8px"><label>À gauche<span class="uin"><input class="f" type="number" step="${ust()}" min="0" inputmode="decimal" data-of="dl" value="${toU(G.dL)}"><i>${unit()}</i></span></label><label>À droite<span class="uin"><input class="f" type="number" step="${ust()}" min="0" inputmode="decimal" data-of="dr" value="${toU(G.dR)}"><i>${unit()}</i></span></label></div>
 <div class="pw" style="margin-top:8px;flex-wrap:wrap"><button class="pbtn" data-ocorner="l" title="Contre le mur de gauche" aria-label="Contre le mur de gauche">⇤</button><button class="pbtn" data-ocenter title="Centrer sur le mur" aria-label="Centrer sur le mur">↔</button><button class="pbtn" data-ocorner="r" title="Contre le mur de droite" aria-label="Contre le mur de droite">⇥</button>${G.other?`<button class="b s" style="margin:0 0 0 6px;flex:1" data-oview="${esc(G.other.id)}">Voir depuis ${esc(G.other.n)}</button>`:''}</div>`:''}
 ${K.swing||K.hinge?(()=>{const rs=G?G.rooms:[],
   to=s=>{const r=rs.find(x=>wallSide(o,x).n===s);return r?r.n:rs.length?'l\'extérieur':(s>0?'un côté':'l\'autre côté')};
   const sl=K.sym==='slide'||K.sym==='pocket';
   return`<div class="pills">${K.swing?pillL(sl?'Coulisse côté':'S\'ouvre vers','oside',[1,-1].map(s=>[String(s),esc(to(s))]),String(o.side||1)):''}
   ${sl?pillL('Se range','ohinge',[['0','D\'un côté'],['1','De l\'autre']],o.hinge?'1':'0'):''}
   ${K.door&&K.hinge?`<div class="pl" title="Poussant gauche : en poussant la porte, ses gonds sont à votre gauche."><span>Gonds</span>${pill('opush',[['l','Poussant gauche'],['r','Poussant droit']],pushLeft(o)?'l':'r')}</div>`:''}</div>`})():''}
 <div class="pills">${K.bare?'':pillL('Menuiserie'+tip('menuiserie'),'fset',Object.entries(OMAT).map(([k,v])=>['of:mat:'+k,v]),'of:mat:'+(o.mat||''))}
 ${K.glass?pillL('Vitrage','fset',Object.entries(OGLZ).map(([k,v])=>['of:glz:'+k,v]),'of:glz:'+(o.glz||'')):''}
 ${K.glass&&!['verriere','baie','oeil'].includes(o.kind)?pillL('Petits bois'+tip('petitsbois'),'fset',[['of:pb:0','Aucun'],['of:pb:1','1 traverse'],['of:pb:2','2 traverses'],['of:pb:3','3 traverses']],'of:pb:'+(+o.pb||0)):''}
 ${K.ext&&!K.bare?pillL('Volets','fset',Object.entries(OSHUT).map(([k,v])=>['of:shut:'+k,v]),'of:shut:'+(o.shut||'')):''}
 ${K.bare?'':colPill('Teinte','col',o.col,'Selon le matériau ('+(OCOL.find(x=>x[0]===defCol(o))||[])[1]+')')}
 ${K.ext&&['battants','persiennes','roulants'].includes(o.shut)?colPill('Teinte des volets','colV',o.colV,'Comme la menuiserie'):''}</div>

 <div class="fg">
 <label class="full">Notes<textarea class="f" data-of="notes" placeholder="${K.bare?'Encadrement en pierre, linteau bois, barreaux…':win?'Simple vitrage bois, volets battants, à motoriser…':'Porte isoplane, serrure 3 points, à décaler…'}">${esc(o.notes||'')}</textarea></label></div>
 <div class="row2" style="margin-top:12px"><button class="b s" data-odup="${esc(o.id)}">Dupliquer</button>${(()=>{const bm=beamOverOf(o);const nm=bm&&(bm.p==='beton'?'le linteau':bm.p==='bois'?'la poutre':"l'IPN");return bm?`<button class="b s" data-iview="${esc(bm.id)}">Voir ${nm}</button>${S.ro?'':`<button class="b s" data-idel="${esc(bm.id)}">Supprimer ${nm}</button>`}`:''})()}</div>${!beamOverOf(o)&&opPh(o)==='neuf'&&(onBearing(o)||openWarn(o))&&!S.ro&&!issueBox('open',o.id).includes('data-ipnover')?beamBtns(o.id,'b s'):''}
 ${opPh(o)!=='neuf'&&!beamOverOf(o)?'':openWarn(o)?`<p class="note" style="color:var(--ink)"><b>Structure :</b> ${esc(openWarn(o))}</p>`:onBearing(o)?'<p class="note">Ouverture dans un mur porteur : il faut un linteau (porte, petite fenêtre) ou un IPN / une poutre (grande ouverture) au-dessus, dimensionné par un maçon ou un bureau d\'études.</p>':''}
 <button class="del" data-odel="${esc(o.id)}">Supprimer ${K.cat==='passage'?'ce passage':K.bare?'cette ouverture':K.t==='door'?'cette porte':'cette fenêtre'}</button>
 <p class="note">Glissez l'ouverture le long des murs pour la déplacer ; les flèches la décalent de 1 cm (Maj : 10 cm).</p>${wfHist(o)}`}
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

/** Statut de l'ouverture : existante (conservée, à reprendre, à remplacer, à supprimer) ou à créer. */
function phBlock(o){const ph=opPh(o);
 return phRow('oph',Q_O,ph,wfBlock(o),!o.ph&&o.exist==null?'Déduit d\'une ancienne réponse : choisissez pour confirmer':'')+(ph==='neuf'&&opAt(o).ext?'<p class="note" style="margin-top:6px">En façade, une déclaration préalable en mairie est en général nécessaire.</p>':'')}
export function init(){
 document.addEventListener('click',e=>{const b=e.target.closest('[data-oph]');if(!b||S.ro||S.v.k!=='open')return;const o=C.openings[S.v.id];if(!o)return;const v=b.dataset.oph;
  if(opPh(o)===v&&o.ph)return;const n={...o,ph:v};delete n.exist;commit((OK[o.kind]?.n||'Ouverture')+(v==='garde'?' : aucun changement':' '+PH_O[v].toLowerCase()),()=>put('openings',n));
  if(!inState(v)){S.selO=null;S.v={k:'home'};toast(v==='neuf'?'Porte ou fenêtre à créer. Elle s\'affiche dans « Après travaux ».':'Porte ou fenêtre à supprimer. Elle s\'affiche en jaune dans « Après travaux ».',true)}
  import('./panels').then(m=>m.sheet());import('./plan').then(m=>m.drawPlan())});
}
