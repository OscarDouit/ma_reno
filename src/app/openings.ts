// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { wfBlock, wfHist } from './wf';
import { PH_O, Q_O, inState, newPh, opPh, phRow, wPh } from './phase';
import { back } from './panels';
import { commit, put, toast } from './save';
import { netSide, opBand } from './thick';
import { $, C, S, axSides, esc, inRoom, lvlName, r3, roomsOf, uid } from './state';
import { V } from './vars';
import { WT, wallUnder } from './walls';
import { onBearing } from './struct';
import { beamOverOf, issueBox, opAt, openWarn, whyNot } from './rules';
import { guideCuts } from './guides';
import { tip } from './gloss';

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
export const opens=lid=>Object.values(C.openings).filter(o=>o.lvl===lid&&inState(opPh(o)));
// mur le plus proche d'un point : bords des pièces (hors terrasses)
/** Outils Porte et Fenêtre : dans une pièce, le mur le plus proche est toujours à portée ; dehors, il faut en être près. */
export const wallReach=p=>roomsOf(S.lvl).some(r=>r.type!=='exterieur'&&inRoom(r,p.x,p.y))?1e3:0;
// distance au mur tel qu'il est dessiné : nulle dans son épaisseur, un rien de plus loin de son trait pour départager
const epais=(lvl,dir,line,al,pe)=>{const h=dir==='h',d=Math.abs(pe-line),B=d<1.2&&opBand({lvl,dir,x:h?al:line,y:h?line:al});return B?Math.min(d,Math.max(0,Math.abs(pe-(h?B.o.y:B.o.x))-B.T/2)+d*.01):d};
export function nearWall(p,w,lid=S.lvl,thr){thr=thr||Math.max(.35,18*V.vbP[2]/Math.max(1,$('#stage').clientWidth));let best=null;
 for(const r of roomsOf(lid)){if(r.type==='exterieur')continue;
  for(const z of axSides(r)){const{dir,line}=z,{a0,a1}=netSide(r,z);
   const al=dir==='h'?p.x:p.y,pe=dir==='h'?p.y:p.x;if(al<a0-.05||al>a1+.05)continue;const dd=epais(lid,dir,line,al,pe);
   if(dd<thr&&(!best||dd<best.dd))best={dd,dir,line,a0,a1,al,side:pe<line?-1:1}}}
 // murs tracés trait par trait (seulement les horizontaux et verticaux)
 for(const w of Object.values(C.walls||{}).filter(x=>x.lvl===lid&&inState(wPh(x)))){const h=Math.abs(w.a[1]-w.b[1])<.002,v=Math.abs(w.a[0]-w.b[0])<.002;if(!h&&!v)continue;
  const dir=h?'h':'v',line=h?w.a[1]:w.a[0],a0=Math.min(h?w.a[0]:w.a[1],h?w.b[0]:w.b[1]),a1=Math.max(h?w.a[0]:w.a[1],h?w.b[0]:w.b[1]);
  const al=dir==='h'?p.x:p.y,pe=dir==='h'?p.y:p.x;if(al<a0-.05||al>a1+.05)continue;const dd=epais(lid,dir,line,al,pe);
  if(dd<thr&&(!best||dd<best.dd-.01))best={dd,dir,line,a0,a1,al,side:pe<line?-1:1,mur:1}}
 if(!best)return null;const{dir,line,a0,a1}=best;
 // au centimètre, compté depuis le début du mur : les distances aux angles tombent juste
 let c=a1-a0>=w?Math.min(a1-w/2,Math.max(a0+w/2,a0+Math.round((best.al-w/2-a0)*100)/100+w/2)):(a0+a1)/2;
 // repères (outil Mètre) : le milieu ou un bord de l'ouverture s'y accroche
 if(a1-a0>=w){const tol=10*V.vbP[2]/Math.max(1,$('#stage').clientWidth);let bc=null,bd=tol;for(const g of guideCuts(lid,dir,line))for(const k of[g,g-w/2,g+w/2]){const dd=Math.abs(k-best.al);if(dd<bd&&k>=a0+w/2-1e-6&&k<=a1-w/2+1e-6){bd=dd;bc=k}}if(bc!=null)c=bc;
  // mur tracé : au centimètre depuis le mur voisin, pas depuis le bout du trait
  else if(best.mur){const g=opGeo({lvl:lid,dir,x:dir==='h'?c:line,y:dir==='h'?line:c,w,side:best.side});if(g){const q=g.a0+Math.round((c-w/2-g.a0)*100)/100+w/2;if(q>=a0+w/2-1e-6&&q<=a1-w/2+1e-6)c=q}}}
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
 const jb=mode==='print'?.7*u:1.5*u,jt=T/2+(mode==='print'?.7*u:0); // au PDF, le tableau de la baie a le même trait que le contour des murs
 const jambs=()=>R(-w/2-jb,-w/2+jb,-jt,jt,col,'none')+R(w/2-jb,w/2+jb,-jt,jt,col,'none');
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
export function placeOpen(p){const kind=S.tool==='door'?S.lastDoor:S.lastWin,K=OK[kind],nw=nearWall(p,K.w,S.lvl,wallReach(p));
 if(!nw){toast('Touchez un mur pour y placer l\'ouverture',false);return}
 const no=whyNot({lvl:S.lvl,kind,dir:nw.dir,x:nw.x,y:nw.y,w:K.w,h:K.h,sill:K.s,ph:newPh()});if(no){toast(no,false);return}
 addOpen({kind,w:K.w,...nw})}
/** Pose l'ouverture et ouvre sa fiche (à la souris comme par dimensions). */
export function addOpen(nw){const kind=nw.kind,K=OK[kind],id=uid('o');S.selO=id;S.sel=null;S.v={k:'open',id};
 const ph=newPh(),wn=ph==='neuf'&&openWarn({lvl:S.lvl,kind,dir:nw.dir,x:nw.x,y:nw.y});
 commit(K.n+' ajoutée'+(wn?' · mur porteur : prévoir l\'IPN sur la porte et sa poche':''),()=>put('openings',{id,lvl:S.lvl,kind,dir:nw.dir,x:nw.x,y:nw.y,w:nw.w,h:K.h,sill:K.s,hinge:0,side:nw.side,ph,notes:''}))}
/** Ouverture à sa nouvelle largeur, hauteur ou allège ; plus large, elle glisse le long du mur pour y tenir (g : opGeo). */
export function tailler(o,k,v,g){const q={...o,[k]:v};if(k!=='w'||!g||v<=g.w)return q;
 const c=r3(Math.min(g.a1-v/2,Math.max(g.a0+v/2,g.c)));return o.dir==='h'?{...q,x:c}:{...q,y:c}}
// place d'une ouverture entre les murs voisins, mesurée côté pièce, ou de chaque côté d'un mur tracé seul
export function opGeo(o,rid){const rs=roomsOf(o.lvl).filter(r=>r.type!=='exterieur'&&onWall(o,r));
 const h=o.dir==='h',side=o.side||1;
 if(!rs.length){const V2=V.entre?V.entre.vues(o):[],q=V2.find(x=>'cote'+x.n===rid)||V2[0],z=V2.find(x=>x!==q);if(!q)return null;
  return{...marges(o,q.a0,q.a1,q.n),r:null,rooms:rs,m0:q.m0,m1:q.m1,f:q.f,other:z&&{id:'cote'+z.n}}}
 const r=rs.find(x=>x.id===rid)||rs.find(x=>wallSide(o,x).n===side)||rs[0],sd=wallSide(o,r);
 // un mur tracé qui bute contre celui-ci, dans la pièce, borne aussi la place
 let{a0,a1}=netSide(r,sd);const p=V.entre&&V.entre.portion(o,sd.n);if(p){if(p.m0&&p.a0>a0+.005)a0=p.a0;if(p.m1&&p.a1<a1-.005)a1=p.a1}
 return{...marges(o,a0,a1,sd.n),r,rooms:rs,f:p?p.f:0,other:rs.find(x=>x.id!==r.id)}}
// l et r : toujours la gauche et la droite de l'écran, ou le haut et le bas sur un mur vertical, quelle que soit la pièce
function marges(o,a0,a1,n){const c=o.dir==='h'?o.x:o.y,w=+o.w||.8;return{a0,a1,c,w,n,dL:r3(c-w/2-a0),dR:r3(a1-c-w/2)}}
export function setDist(o,g,which,v){const w=g.w;let c;
 if(which==='l')c=g.a0+v+w/2;else c=g.a1-v-w/2;
 c=r3(c);return o.dir==='h'?{...o,x:c}:{...o,y:c}}
// poussant gauche : en poussant la porte, les paumelles sont à gauche
export const pushLeft=o=>{const s=o.side||1,hg=o.hinge?1:-1;return o.dir==='h'?hg*s>0:-hg*s>0};
/** Volet de droite : ce qui est prévu, l'avancement, les notes. Les réglages de dessin sont dans le menu flottant (menu-plan.ts). */
export function vOpen(o){const K=OK[o.kind]||OK.porte,win=K.t==='win'&&K.s>0||K.sym==='glass'||+o.sill>0;
 return`${back('Plan')}<p class="kick">${esc(lvlName(o.lvl))} · ${esc(opWhere(o))}</p><h2>${esc(K.n)}</h2>${issueBox('open',o.id)}
 ${phBlock(o)}
 ${opPh(o)!=='neuf'&&!beamOverOf(o)?'':openWarn(o)?`<p class="note" style="color:var(--ink)"><b>Structure :</b> ${esc(openWarn(o))}</p>`:onBearing(o)?'<p class="note">Ouverture dans un mur porteur : il faut un linteau (porte, petite fenêtre) ou un IPN / une poutre (grande ouverture) au-dessus, dimensionné par un maçon ou un bureau d\'études.</p>':''}
 <div class="fg"><label class="full">Notes<textarea class="f" data-of="notes" placeholder="${K.bare?'Encadrement en pierre, linteau bois, barreaux…':win?'Simple vitrage bois, volets battants, à motoriser…':'Porte isoplane, serrure 3 points, à décaler…'}">${esc(o.notes||'')}</textarea></label></div>
 <p class="note">Glissez l'ouverture le long des murs pour la déplacer ; les flèches la décalent de 1 cm (Maj : 10 cm).</p>${wfHist(o)}`}
/** Statut de l'ouverture : existante (conservée, à reprendre, à remplacer, à supprimer) ou à créer. */
function phBlock(o){const ph=opPh(o);
 return phRow('oph',Q_O,ph,wfBlock(o),!o.ph&&o.exist==null?'Déduit d\'une ancienne réponse : choisissez pour confirmer':'')+(ph==='neuf'&&opAt(o).ext?'<p class="note" style="margin-top:6px">En façade, une déclaration préalable en mairie est en général nécessaire.</p>':'')}
export function init(){
 document.addEventListener('click',e=>{const b=e.target.closest('[data-oph]');if(!b||S.ro||S.v.k!=='open')return;const o=C.openings[S.v.id];if(!o)return;const v=b.dataset.oph;
  if(opPh(o)===v&&o.ph)return;const n={...o,ph:v};delete n.exist;commit((OK[o.kind]?.n||'Ouverture')+(v==='garde'?' : aucun changement':' '+PH_O[v].toLowerCase()),()=>put('openings',n));
  if(!inState(v)){S.selO=null;S.v={k:'home'};toast(v==='neuf'?'Porte ou fenêtre à créer. Elle s\'affiche dans « Après travaux ».':'Porte ou fenêtre à supprimer. Elle s\'affiche en jaune dans « Après travaux ».',true)}
  import('./panels').then(m=>m.sheet());import('./plan').then(m=>m.drawPlan())});
}
