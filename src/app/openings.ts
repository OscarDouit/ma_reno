// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { back, pl } from './panels';
import { commit, put, toast } from './save';
import { box, mat } from './scene3d';
import { $, C, S, esc, lvlName, r3, roomsOf, toU, uid, unit, ust } from './state';
import { V } from './vars';
import { WT, wallUnder } from './walls';

// ouverture : {id,lvl,kind,dir:'h'|'v',x,y (milieu, sur la ligne du mur),w,h,sill,hinge:0|1,side:1|-1,cond,notes}
export const OK={porte:{n:'Porte',w:.83,h:2.04,s:0,door:1},double:{n:'Porte double',w:1.4,h:2.04,s:0,door:1},entree:{n:'Porte d\'entrée',w:.9,h:2.15,s:0,door:1},
 fenetre:{n:'Fenêtre',w:1,h:1.15,s:.95},pf:{n:'Porte-fenêtre',w:1.4,h:2.15,s:0},garage:{n:'Porte de garage',w:2.4,h:2,s:0}};
export const opens=lid=>Object.values(C.openings).filter(o=>o.lvl===lid);
// mur le plus proche d'un point : bords des pièces (hors terrasses)
export function nearWall(p,w,lid=S.lvl,thr){thr=thr||Math.max(.35,18*V.vbP[2]/Math.max(1,$('#stage').clientWidth));let best=null;
 for(const r of roomsOf(lid)){if(r.type==='exterieur')continue;
  for(const[dir,line,a0,a1]of[['h',r.y,r.x,r.x+r.w],['h',r.y+r.d,r.x,r.x+r.w],['v',r.x,r.y,r.y+r.d],['v',r.x+r.w,r.y,r.y+r.d]]){
   const al=dir==='h'?p.x:p.y,pe=dir==='h'?p.y:p.x;if(al<a0-.05||al>a1+.05)continue;const dd=Math.abs(pe-line);
   if(dd<thr&&(!best||dd<best.dd))best={dd,dir,line,a0,a1,al,side:pe<line?-1:1}}}
 // murs tracés trait par trait (seulement les horizontaux et verticaux)
 for(const w of Object.values(C.walls||{}).filter(x=>x.lvl===lid)){const h=Math.abs(w.a[1]-w.b[1])<.002,v=Math.abs(w.a[0]-w.b[0])<.002;if(!h&&!v)continue;
  const dir=h?'h':'v',line=h?w.a[1]:w.a[0],a0=Math.min(h?w.a[0]:w.a[1],h?w.b[0]:w.b[1]),a1=Math.max(h?w.a[0]:w.a[1],h?w.b[0]:w.b[1]);
  const al=dir==='h'?p.x:p.y,pe=dir==='h'?p.y:p.x;if(al<a0-.05||al>a1+.05)continue;const dd=Math.abs(pe-line);
  if(dd<thr&&(!best||dd<best.dd-.01))best={dd,dir,line,a0,a1,al,side:pe<line?-1:1}}
 if(!best)return null;const{dir,line,a0,a1}=best;
 // au centimètre, compté depuis le début du mur : les distances aux angles tombent juste
 const c=a1-a0>=w?Math.min(a1-w/2,Math.max(a0+w/2,a0+Math.round((best.al-w/2-a0)*100)/100+w/2)):(a0+a1)/2;
 return{dir,x:r3(dir==='h'?c:line),y:r3(dir==='h'?line:c),side:best.side}}
export function onWall(o,r){if(o.lvl!==r.lvl)return false;const c=o.dir==='h'?o.x:o.y,ln=o.dir==='h'?o.y:o.x;
 return o.dir==='h'?(Math.abs(ln-r.y)<.2||Math.abs(ln-r.y-r.d)<.2)&&c>r.x-.01&&c<r.x+r.w+.01:(Math.abs(ln-r.x)<.2||Math.abs(ln-r.x-r.w)<.2)&&c>r.y-.01&&c<r.y+r.d+.01}
export const roomOpens=r=>opens(r.lvl).filter(o=>onWall(o,r));
export function opSummary(list){const n={};for(const o of list){const k=OK[o.kind]?.door?'porte':o.kind==='fenetre'?'fenêtre':o.kind==='pf'?'porte-fenêtre':'porte de garage';n[k]=(n[k]||0)+1}
 const t=Object.entries(n).map(([k,v])=>pl(v,k)).join(', ');const rv=list.filter(o=>o.cond==='renover').length;return t?t+(rv?` · ${rv} à remplacer`:''):''}
export function opWhere(o){const rs=roomsOf(o.lvl).filter(r=>r.type!=='exterieur'&&onWall(o,r)).map(r=>r.n);const w=!rs.length&&wallUnder(o);return rs.length>1?'Entre '+rs.join(' et '):rs.length?'Mur extérieur · '+rs[0]:w?(WT[w.k]||WT.cloison).n:'Hors des murs'}
export function opSvg(o,u,T,mode){// mode : '', 'on', 'ghost'
 const h=o.dir==='h',P=(t,n)=>h?[o.x+t,o.y+n]:[o.x+n,o.y+t],w=+o.w||.8,s=o.side||1,k=OK[o.kind]||OK.porte;
 const col=mode==='on'?'var(--acc)':mode==='ghost'?'var(--acc)':'#16171b',sw=1.4*u,op=mode==='ghost'?' opacity=".7"':'';
 const R=(t0,t1,n0,n1,f,st,extra='')=>{const a=P(t0,n0),b=P(t1,n1);return`<rect x="${Math.min(a[0],b[0])}" y="${Math.min(a[1],b[1])}" width="${Math.abs(b[0]-a[0])}" height="${Math.abs(b[1]-a[1])}" fill="${f}" stroke="${st}" stroke-width="${sw}"${extra}/>`};
 const Lp=(t0,n0,t1,n1,wd=sw,da='')=>{const a=P(t0,n0),b=P(t1,n1);return`<path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" stroke="${col}" stroke-width="${wd}"${da?` stroke-dasharray="${da}"`:''} fill="none"/>`};
 const leaf=(th,len,dirT,wd)=>{// charnière en th, ouverture vers +dirT le long du mur
  const H0=P(th,0),tip=P(th,s*len),end=P(th+dirT*len,0),a1=Math.atan2(tip[1]-H0[1],tip[0]-H0[0]),a2=Math.atan2(end[1]-H0[1],end[0]-H0[0]),sw2=((a2-a1+4*Math.PI)%(2*Math.PI))<Math.PI?1:0;
  return Lp(th,0,th,s*len,wd)+`<path d="M${tip[0]} ${tip[1]}A${len} ${len} 0 0 ${sw2} ${end[0]} ${end[1]}" fill="none" stroke="${col}" stroke-width="${u}" stroke-dasharray="${4*u} ${3*u}"/>`};
 let g=R(-w/2,w/2,-T/2-u,T/2+u,'var(--paper)','none');
 if(k.door){g+=R(-w/2-1.5*u,-w/2+1.5*u,-T/2,T/2,col,'none')+R(w/2-1.5*u,w/2+1.5*u,-T/2,T/2,col,'none');
  if(o.kind==='double')g+=leaf(-w/2,w/2,1,2*u)+leaf(w/2,w/2,-1,2*u);
  else{const hg=o.hinge?w/2:-w/2;g+=leaf(hg,w,o.hinge?-1:1,o.kind==='entree'?3.5*u:2*u)}}
 else if(o.kind==='garage')g+=R(-w/2,w/2,-T/2,T/2,'none',col)+Lp(-w/2,s*T,w/2,s*T,2*u,`${6*u} ${4*u}`);
 else{g+=R(-w/2,w/2,-T/2,T/2,'var(--paper)',col)+Lp(-w/2,0,w/2,0,sw);
  if(o.kind==='pf')g+=leaf(-w/2,w/2,1,1.6*u)+leaf(w/2,w/2,-1,1.6*u)}
 const hit=R(-w/2-4*u,w/2+4*u,-Math.max(T,14*u),Math.max(T,14*u),'transparent','none');
 return`<g${mode==='ghost'?' pointer-events="none"':` data-open="${esc(o.id)}" style="cursor:${S.tool==='select'?'move':'inherit'}"`}${op}>${hit}${g}</g>`}
export function placeOpen(p){const kind=S.tool==='door'?S.lastDoor:S.lastWin,K=OK[kind],nw=nearWall(p,K.w);
 if(!nw){toast('Touchez un mur pour y placer l\'ouverture',false);return}
 const id=uid('o');S.selO=id;S.sel=null;S.v={k:'open',id};
 commit(K.n+' ajoutée',()=>put('openings',{id,lvl:S.lvl,kind,dir:nw.dir,x:nw.x,y:nw.y,w:K.w,h:K.h,sill:K.s,hinge:0,side:nw.side,cond:'renover',notes:''}))}
// repères « gauche / droite » : vus depuis l'intérieur de la pièce, face au mur
export function opGeo(o,rid){const rs=roomsOf(o.lvl).filter(r=>r.type!=='exterieur'&&onWall(o,r));if(!rs.length)return null;
 const h=o.dir==='h',side=o.side||1;
 const ctr=r=>h?r.y+r.d/2:r.x+r.w/2,ln=h?o.y:o.x;
 const r=rs.find(x=>x.id===rid)||rs.find(x=>Math.sign(ctr(x)-ln)===side)||rs[0];
 const fr=h?(Math.abs(o.y-r.y)<.2?[0,-1]:[0,1]):(Math.abs(o.x-r.x)<.2?[-1,0]:[1,0]),left=[fr[1],-fr[0]],sg=-(h?left[0]:left[1]);
 const a0=h?r.x:r.y,a1=h?r.x+r.w:r.y+r.d,c=h?o.x:o.y,w=+o.w||.8;
 const dL=r3(sg>0?(c-w/2)-a0:a1-(c+w/2)),dR=r3(sg>0?a1-(c+w/2):(c-w/2)-a0);
 return{r,rooms:rs,a0,a1,c,w,sg,dL,dR,other:rs.find(x=>x.id!==r.id)}}
export function setDist(o,g,which,v){const w=g.w;let c;
 if(which==='l')c=g.sg>0?g.a0+v+w/2:g.a1-v-w/2;else c=g.sg>0?g.a1-v-w/2:g.a0+v+w/2;
 c=r3(c);return o.dir==='h'?{...o,x:c}:{...o,y:c}}
// poussant gauche : en poussant la porte, les paumelles sont à gauche
export const pushLeft=o=>{const s=o.side||1,hg=o.hinge?1:-1;return o.dir==='h'?hg*s>0:-hg*s>0};
export function vOpen(o){const K=OK[o.kind]||OK.porte,win=!K.door&&o.kind!=='garage',G=opGeo(o,S.oview);
 return`${back('Plan')}<p class="kick">${esc(lvlName(o.lvl))} · ${esc(opWhere(o))}</p><h2>${esc(K.n)}</h2>
 <div class="rt" style="margin-top:14px">${Object.entries(OK).map(([k,x])=>`<button data-okind="${k}" aria-pressed="${k===o.kind}">${esc(x.n)}</button>`).join('')}</div>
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
 ${K.door||o.kind==='pf'||o.kind==='garage'?(()=>{const rs=G?G.rooms:[],ln=o.dir==='h'?o.y:o.x,ctr=r=>o.dir==='h'?r.y+r.d/2:r.x+r.w/2,
   to=s=>{const r=rs.find(x=>Math.sign(ctr(x)-ln)===s);return r?r.n:rs.length?'l\'extérieur':(s>0?'un côté':'l\'autre côté')};
   return`<p class="note" style="margin:18px 0 0;font-weight:600;color:var(--ink)">Sens d'ouverture</p>
   <div class="rt" style="margin-top:8px">${[1,-1].map(s=>`<button data-oside="${s}" aria-pressed="${(o.side||1)===s}">S'ouvre vers ${esc(to(s))}</button>`).join('')}</div>
   ${o.kind==='porte'||o.kind==='entree'?`<div class="rt" style="margin-top:6px"><button data-opush="l" aria-pressed="${pushLeft(o)}">Poussant gauche</button><button data-opush="r" aria-pressed="${!pushLeft(o)}">Poussant droit</button></div><p class="note" style="margin-top:6px">Poussant gauche : en poussant la porte, ses gonds sont à votre gauche.</p>`:''}`})():''}
 <div class="fg"><label>État<select class="f" data-of="cond">${Object.entries({renover:'À remplacer',rafraichir:'À reprendre',bon:'Bon état'}).map(([k,v])=>`<option value="${k}"${k===o.cond?' selected':''}>${v}</option>`).join('')}</select></label><span></span>
 <label class="full">Notes<textarea class="f" data-of="notes" placeholder="${win?'Simple vitrage bois, volets battants, à motoriser…':'Porte isoplane, serrure 3 points, à décaler…'}">${esc(o.notes||'')}</textarea></label></div>
 <div class="row2" style="margin-top:12px"><button class="b s" data-odup="${esc(o.id)}">Dupliquer</button></div>
 <button class="del" data-odel="${esc(o.id)}">Supprimer ${K.door?'cette porte':'cette ouverture'}</button>
 <p class="note">Glissez l'ouverture le long des murs pour la déplacer ; les flèches la décalent de 1 cm (Maj : 10 cm).</p>`}
// 3D : mur découpé autour des ouvertures
export function wallRun(dir,line,a0,a1,H,y,off,wm,rid,ops){const t=.12;
 const iv=ops.filter(o=>o.dir===dir&&Math.abs((dir==='h'?o.y:o.x)-line)<.2).map(o=>{const c=dir==='h'?o.x:o.y,b=+o.sill||0;return{s:Math.max(a0,c-o.w/2),e:Math.min(a1,c+o.w/2),b,top:b+(+o.h||2)}}).filter(v=>v.e-v.s>.05).sort((p,q)=>p.s-q.s);
 const seg=(s,e,b0,b1)=>{if(e-s<.01||b1-b0<.01)return;const m=(s+e)/2,yc=y+(b0+b1)/2;dir==='h'?box(e-s,b1-b0,t,wm,m,yc,off,rid):box(t,b1-b0,e-s,wm,off,yc,m,rid)};
 let cur=a0;for(const v of iv){if(v.s>cur)seg(cur,v.s,0,H);const s=Math.max(cur,v.s);if(v.e>s){seg(s,v.e,0,Math.min(H,v.b));seg(s,v.e,Math.min(H,v.top),H)}cur=Math.max(cur,v.e)}
 seg(cur,a1,0,H)}
export function opMesh(o,y,H){const b=+o.sill||0,top=Math.min(H,b+(+o.h||2));if(top-b<.02)return;const w=+o.w||.8,h=o.dir==='h',k=o.kind;
 const m=k==='entree'?mat('#7a4b2e'):k==='garage'?mat('#c3c7cd'):k==='fenetre'||k==='pf'?mat(o.id===S.selO?'#ff5b1f':'#8fd0f2',{transparent:true,opacity:.5,roughness:.15}):null;if(!m)return;
 const th=k==='entree'||k==='garage'?.06:.03,yc=y+(b+top)/2;h?box(w-.04,top-b,th,m,o.x,yc,o.y):box(th,top-b,w-.04,m,o.x,yc,o.y);
 if(k==='fenetre'||k==='pf'){const fm=mat('#ffffff');h?box(.05,top-b,.07,fm,o.x,yc,o.y):box(.07,top-b,.05,fm,o.x,yc,o.y)}}

export function init(){}
