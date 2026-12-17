// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { wfBlock, wfHist } from './wf';
import { PH_NOTE, PH_O, inState, newPh, opPh, wPh } from './phase';
import { back, pl } from './panels';
import { commit, put, toast } from './save';
import { box, mat } from './scene3d';
import { $, C, S, axSides, esc, lvlName, r3, roomsOf, toU, uid, unit, ust } from './state';
import { V } from './vars';
import { WT, wallUnder } from './walls';
import { onBearing } from './struct';
import { beamBtns, beamOverOf, issueBox, opAt, openRule, openWarn } from './rules';
import { guideCuts } from './guides';

// ouverture : {id,lvl,kind,dir:'h'|'v',x,y (milieu, sur la ligne du mur),w,h,sill,hinge:0|1,side:1|-1,cond,notes}
// Catalogue. t : outil qui la pose (porte / fenêtre) ; sym : dessin sur le plan ; cat : nom dans les résumés ;
// swing : on choisit le côté vers lequel elle s'ouvre ; hinge : on choisit gauche / droite ; door : porte à battant(s).
export const OK={
 porte:{n:'Porte',w:.83,h:2.04,s:0,t:'door',sym:'leaf1',cat:'porte',door:1,swing:1,hinge:1},
 double:{n:'Porte double',w:1.4,h:2.04,s:0,t:'door',sym:'leaf2',cat:'porte',door:1,swing:1},
 entree:{n:'Porte d\'entrée',w:.9,h:2.15,s:0,t:'door',sym:'leaf1',cat:'porte',door:1,swing:1,hinge:1,thick:1},
 coulissante:{n:'Porte coulissante',w:.83,h:2.04,s:0,t:'door',sym:'slide',cat:'porte',swing:1,hinge:1},
 galandage:{n:'Porte à galandage',w:.83,h:2.04,s:0,t:'door',sym:'pocket',cat:'porte',hinge:1},
 passage:{n:'Passage sans porte',w:.9,h:2.04,s:0,t:'door',sym:'none',cat:'passage'},
 garage:{n:'Porte de garage',w:2.4,h:2,s:0,t:'door',sym:'garage',cat:'porte de garage',swing:1},
 fenetre:{n:'Fenêtre 2 vantaux',w:1,h:1.15,s:.95,t:'win',sym:'win2',cat:'fenêtre',glass:1,ext:1},
 fen1:{n:'Fenêtre 1 vantail',w:.6,h:1.15,s:.95,t:'win',sym:'win1',cat:'fenêtre',glass:1,ext:1},
 pf:{n:'Porte-fenêtre',w:1.4,h:2.15,s:0,t:'win',sym:'win2',cat:'porte-fenêtre',glass:1,ext:1,swing:1},
 baie:{n:'Baie coulissante',w:2.4,h:2.15,s:0,t:'win',sym:'slidewin',cat:'baie vitrée',glass:1,ext:1},
 fixe:{n:'Châssis fixe',w:.6,h:1.15,s:.95,t:'win',sym:'fixed',cat:'fenêtre',glass:1,ext:1},
 oeil:{n:'Œil-de-bœuf',w:.6,h:.6,s:1.5,t:'win',sym:'round',cat:'fenêtre',glass:1,ext:1},
 soupirail:{n:'Soupirail',w:.6,h:.35,s:1.7,t:'win',sym:'high',cat:'soupirail',glass:1,ext:1},
 verriere:{n:'Verrière intérieure',w:1.5,h:1.1,s:1,t:'win',sym:'glass',cat:'verrière',glass:1}};
// caractéristiques (pour chiffrer le remplacement)
export const OMAT={'':'Non précisé',bois:'Bois',pvc:'PVC',alu:'Aluminium',acier:'Acier',mixte:'Bois-alu'};
export const OGLZ={'':'Non précisé',simple:'Simple vitrage',double:'Double vitrage',triple:'Triple vitrage'};
export const OSHUT={'':'Non précisé',aucun:'Aucun',battants:'Volets battants',roulants:'Volets roulants',persiennes:'Persiennes'};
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
export function opSvg(o,u,T,mode){// mode : '', 'on', 'ghost'
 const h=o.dir==='h',P=(t,n)=>h?[o.x+t,o.y+n]:[o.x+n,o.y+t],w=+o.w||.8,s=o.side||1,k=OK[o.kind]||OK.porte;
 const col=mode==='icon'?'currentColor':mode==='print'?'#000':mode==='on'?'var(--acc)':mode==='ghost'?'var(--acc)':'#16171b',PAP=mode==='icon'?'none':mode==='print'?'#fff':'var(--paper)',sw=1.4*u,op=mode==='ghost'?' opacity=".7"':'';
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
 return`<g${mode==='ghost'?' pointer-events="none"':` data-open="${esc(o.id)}" style="cursor:${S.tool==='select'?'move':'inherit'}"`}${op}>${hit}${g}</g>`}
/** Petit dessin du type d'ouverture (boutons de choix). */
export function opIcon(k){const K=OK[k]||OK.porte,w=K.sym==='garage'||K.sym==='slidewin'||K.sym==='glass'?1.15:.9,u=.06,T=.26,X=.8;
 const wall=(a,b)=>`<path d="M${a} 0H${b}" stroke="currentColor" stroke-width="${T}" opacity=".35"/>`;
 return`<svg class="oki" viewBox="${-X} -.3 ${2*X} 1.3" aria-hidden="true">${wall(-X,-w/2)}${wall(w/2,X)}<g fill="none">${opSvg({id:'_i',dir:'h',x:0,y:0,w,kind:k,side:1,hinge:K.sym==='slide'||K.sym==='pocket'?0:1},u,T,'icon')}</g></svg>`}
export function placeOpen(p){const kind=S.tool==='door'?S.lastDoor:S.lastWin,K=OK[kind],nw=nearWall(p,K.w);
 if(!nw){toast('Touchez un mur pour y placer l\'ouverture',false);return}
 const no=openRule({lvl:S.lvl,kind,dir:nw.dir,x:nw.x,y:nw.y});if(no){toast(no,false);return}
 const id=uid('o');S.selO=id;S.sel=null;S.v={k:'open',id};
 const ph=newPh(),wn=ph==='neuf'&&openWarn({lvl:S.lvl,kind,dir:nw.dir,x:nw.x,y:nw.y});
 commit(K.n+' ajoutée'+(wn?' · mur porteur : prévoir l\'IPN sur la porte et sa poche':''),()=>put('openings',{id,lvl:S.lvl,kind,dir:nw.dir,x:nw.x,y:nw.y,w:K.w,h:K.h,sill:K.s,hinge:0,side:nw.side,ph,notes:''}))}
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
 ${phBlock(o)}${wfBlock(o)}
 ${['door','win'].map(t=>`<p class="note" style="margin:14px 0 0;font-weight:600;color:var(--ink)">${t==='door'?'Portes':'Fenêtres et vitrages'}</p><div class="okg">${Object.entries(OK).filter(([,x])=>x.t===t).map(([k,x])=>`<button data-okind="${k}" aria-pressed="${k===o.kind}">${opIcon(k)}<span>${esc(x.n)}</span></button>`).join('')}</div>`).join('')}
 <div class="fg f4">
  <label>Largeur (${unit()})<input class="f" type="number" step="${ust()}" min="${toU(.3)}" inputmode="decimal" data-of="w" value="${toU(o.w)}"></label>
  <label>Hauteur (${unit()})<input class="f" type="number" step="${ust()}" min="${toU(.3)}" inputmode="decimal" data-of="h" value="${toU(o.h)}"></label>
  ${win?`<label>Allège (${unit()})<input class="f" type="number" step="${ust()}" min="0" inputmode="decimal" data-of="sill" value="${toU(o.sill||0)}"></label>`:''}
  ${G?'':`<label>Position (${unit()})<input class="f" type="number" step="${ust()}" inputmode="decimal" data-of="pos" value="${toU(o.dir==='h'?o.x:o.y)}"></label>`}
 </div>
 ${G?`<p class="note" style="margin:18px 0 0;font-weight:600;color:var(--ink)">Position sur le mur <span style="font-weight:400;color:var(--mute)">· vue depuis ${esc(G.r.n)}, face au mur</span></p>
 <div class="fg" style="margin-top:8px"><label>À gauche (${unit()})<input class="f" type="number" step="${ust()}" min="0" inputmode="decimal" data-of="dl" value="${toU(G.dL)}"></label><label>À droite (${unit()})<input class="f" type="number" step="${ust()}" min="0" inputmode="decimal" data-of="dr" value="${toU(G.dR)}"></label></div>
 ${G.other?`<div class="row2" style="margin-top:8px"><button class="b s" data-oview="${esc(G.other.id)}">Voir depuis ${esc(G.other.n)}</button></div>`:''}
 <div class="row2" style="margin-top:8px"><button class="b s" data-ocorner="l">⇤ Gauche</button><button class="b s" data-ocenter>Centrer</button><button class="b s" data-ocorner="r">Droite ⇥</button></div>`:''}
 ${K.swing||K.hinge?(()=>{const rs=G?G.rooms:[],
   to=s=>{const r=rs.find(x=>wallSide(o,x).n===s);return r?r.n:rs.length?'l\'extérieur':(s>0?'un côté':'l\'autre côté')};
   const sl=K.sym==='slide'||K.sym==='pocket';
   return`<p class="note" style="margin:18px 0 0;font-weight:600;color:var(--ink)">${sl?'Panneau':'Sens d\'ouverture'}</p>
   ${K.swing?`<div class="rt" style="margin-top:8px">${[1,-1].map(s=>`<button data-oside="${s}" aria-pressed="${(o.side||1)===s}">${sl?'Coulisse côté':'S\'ouvre vers'} ${esc(to(s))}</button>`).join('')}</div>`:''}
   ${sl?`<div class="rt" style="margin-top:6px"><button data-ohinge="0" aria-pressed="${!o.hinge}">Se range d'un côté</button><button data-ohinge="1" aria-pressed="${!!o.hinge}">De l'autre</button></div>`:''}
   ${K.door&&K.hinge?`<div class="rt" style="margin-top:6px"><button data-opush="l" aria-pressed="${pushLeft(o)}">Poussant gauche</button><button data-opush="r" aria-pressed="${!pushLeft(o)}">Poussant droit</button></div><p class="note" style="margin-top:6px">Poussant gauche : en poussant la porte, ses gonds sont à votre gauche.</p>`:''}`})():''}
 <div class="fg"><label>Menuiserie<select class="f" data-of="mat">${Object.entries(OMAT).map(([k,v])=>`<option value="${k}"${k===(o.mat||'')?' selected':''}>${v}</option>`).join('')}</select></label>
 ${K.glass?`<label>Vitrage<select class="f" data-of="glz">${Object.entries(OGLZ).map(([k,v])=>`<option value="${k}"${k===(o.glz||'')?' selected':''}>${v}</option>`).join('')}</select></label>`:'<span></span>'}
 ${K.ext?`<label>Volets<select class="f" data-of="shut">${Object.entries(OSHUT).map(([k,v])=>`<option value="${k}"${k===(o.shut||'')?' selected':''}>${v}</option>`).join('')}</select></label><span></span>`:''}</div>

 <div class="fg">
 <label class="full">Notes<textarea class="f" data-of="notes" placeholder="${win?'Simple vitrage bois, volets battants, à motoriser…':'Porte isoplane, serrure 3 points, à décaler…'}">${esc(o.notes||'')}</textarea></label></div>
 <div class="row2" style="margin-top:12px"><button class="b s" data-odup="${esc(o.id)}">Dupliquer</button>${(()=>{const bm=beamOverOf(o);const nm=bm&&(bm.p==='beton'?'le linteau':bm.p==='bois'?'la poutre':"l'IPN");return bm?`<button class="b s" data-iview="${esc(bm.id)}">Voir ${nm}</button>${S.ro?'':`<button class="b s" data-idel="${esc(bm.id)}">Supprimer ${nm}</button>`}`:''})()}</div>${!beamOverOf(o)&&opPh(o)==='neuf'&&(onBearing(o)||openWarn(o))&&!S.ro&&!issueBox('open',o.id).includes('data-ipnover')?beamBtns(o.id,'b s'):''}
 ${opPh(o)!=='neuf'&&!beamOverOf(o)?'':openWarn(o)?`<p class="note" style="color:var(--ink)"><b>Structure :</b> ${esc(openWarn(o))}</p>`:onBearing(o)?'<p class="note">Ouverture dans un mur porteur : il faut un linteau (porte, petite fenêtre) ou un IPN / une poutre (grande ouverture) au-dessus, dimensionné par un maçon ou un bureau d\'études.</p>':''}
 <button class="del" data-odel="${esc(o.id)}">Supprimer ${K.t==='door'&&K.sym!=='none'?'cette porte':'cette ouverture'}</button>
 <p class="note">Glissez l'ouverture le long des murs pour la déplacer ; les flèches la décalent de 1 cm (Maj : 10 cm).</p>${wfHist(o)}`}
// 3D : mur découpé autour des ouvertures
/** h0 : ne construire que la partie du mur au-dessus de h0 (haut de mur montré en transparence, vue détaillée). */
export function wallRun(dir,line,a0,a1,H,y,off,wm,rid,ops,h0=0,t=.12){
 const iv=ops.filter(o=>o.dir===dir&&Math.abs((dir==='h'?o.y:o.x)-line)<.2).map(o=>{const c=dir==='h'?o.x:o.y,b=+o.sill||0;return{s:Math.max(a0,c-o.w/2),e:Math.min(a1,c+o.w/2),b,top:b+(+o.h||2)}}).filter(v=>v.e-v.s>.05).sort((p,q)=>p.s-q.s);
 const seg=(s,e,b0,b1)=>{b0=Math.max(b0,h0);if(e-s<.01||b1-b0<.01)return;const m=(s+e)/2,yc=y+(b0+b1)/2;dir==='h'?box(e-s,b1-b0,t,wm,m,yc,off,rid):box(t,b1-b0,e-s,wm,off,yc,m,rid)};
 let cur=a0;for(const v of iv){if(v.s>cur)seg(cur,v.s,0,H);const s=Math.max(cur,v.s);if(v.e>s){seg(s,v.e,0,Math.min(H,v.b));seg(s,v.e,Math.min(H,v.top),H)}cur=Math.max(cur,v.e)}
 seg(cur,a1,0,H)}
/** det : vue détaillée, on montre aussi les battants des portes intérieures (ouverts, du côté où ils s'ouvrent). */
export function opMesh(o,y,H,det){const b=+o.sill||0,top=Math.min(H,b+(+o.h||2));if(top-b<.02)return;const w=+o.w||.8,h=o.dir==='h',k=o.kind,K=OK[k]||OK.porte;
 const sel=o.id===S.selO,glass=()=>mat(sel?'#ff5b1f':'#8fd0f2',{transparent:true,opacity:.5,roughness:.15}),yc=y+(b+top)/2;
 const pane=(m,th,ww=w-.04,hh=top-b,yy=yc,dt=0)=>h?box(ww,hh,th,m,o.x+dt,yy,o.y):box(th,hh,ww,m,o.x,yy,o.y+dt);
 const bar=(dt,m)=>h?box(.05,top-b,.07,m,o.x+dt,yc,o.y):box(.07,top-b,.05,m,o.x,yc,o.y+dt);
 if(k==='entree')pane(mat('#7a4b2e'),.06);
 else if(k==='garage')pane(mat('#c3c7cd'),.06);
 else if(k==='coulissante'){const hg=o.hinge?1:-1,n=(o.side||1)*.09;h?box(w,top-b,.03,mat('#d9cbb0'),o.x+hg*w*.5,yc,o.y+n):box(.03,top-b,w,mat('#d9cbb0'),o.x+n,yc,o.y+hg*w*.5)}
 else if(K.glass){pane(glass(),.03);const fm=mat(k==='verriere'?'#1d1f24':'#ffffff');
  if(k==='verriere'){const m=Math.max(1,Math.round(w/.35));for(let i=0;i<=m;i++)bar(-w/2+i*w/m,fm);pane(fm,.06,w,.04,b+y+.02);pane(fm,.06,w,.04,top+y-.02);pane(fm,.06,w,.035,yc)}
  else if(K.sym==='win2')bar(0,fm);
  else if(k==='baie'){bar(-.03,fm);bar(.03,fm)}}
 if(det&&(K.sym==='leaf1'&&k!=='entree'||K.sym==='leaf2')){const s=o.side||1,lm=mat(sel?'#ff5b1f':'#d9cbb0',{roughness:.7});
  const leaf=(at,len)=>h?box(.035,top-b,len,lm,o.x+at,yc,o.y+s*len/2):box(len,top-b,.035,lm,o.x+s*len/2,yc,o.y+at);
  if(K.sym==='leaf2'){leaf(-w/2+.02,w/2);leaf(w/2-.02,w/2)}else leaf((o.hinge?1:-1)*(w/2-.02),w-.04)}}

/** Statut de l'ouverture : existante (conservée, à reprendre, à remplacer, à supprimer) ou à créer. */
function phBlock(o){const ph=opPh(o),ro=S.ro?' disabled':'';
 return`<p class="note" style="margin:14px 0 6px;font-weight:600;color:var(--ink)">Statut</p><div class="rt phs">${Object.entries(PH_O).map(([k,n])=>`<button data-oph="${k}" class="ph-${k}" aria-pressed="${k===ph}"${ro}>${n}</button>`).join('')}</div>
 <p class="note" style="margin-top:6px">${PH_NOTE[ph]}${!o.ph&&o.exist==null?' (déduit de l\'ancien état : choisissez pour confirmer)':''}${ph==='neuf'&&opAt(o).ext?' En façade, une déclaration préalable en mairie est en général nécessaire.':''}</p>`}
export function init(){
 document.addEventListener('click',e=>{const b=e.target.closest('[data-oph]');if(!b||S.ro||S.v.k!=='open')return;const o=C.openings[S.v.id];if(!o)return;const v=b.dataset.oph;
  if(opPh(o)===v&&o.ph)return;const n={...o,ph:v};delete n.exist;commit('Ouverture : '+PH_O[v].toLowerCase(),()=>put('openings',n));
  if(!inState(v)){S.selO=null;S.v={k:'home'};toast(v==='neuf'?'Ouverture à créer : visible en mode Projet':'Ouverture à supprimer : visible en jaune en mode Projet',true)}
  import('./panels').then(m=>m.sheet());import('./plan').then(m=>m.drawPlan())});
}
