// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { pillL } from './phase';
import { EK, EST, ckIc, devPos, devSvg, devs, fr, live, roomAt } from './elec';
import { back } from './panels';
import { commit, put, toast } from './save';
import { C, S, elevs, esc, levels, lvlName, meta, nearSide, r3, snap, uid } from './state';

// Repères DTU 60.11 (simplifiés). appareil : {id,lvl,kind,x,y,wd,st,ec (eau chaude),slope (%),notes,vol}
// d : diamètre intérieur mini d'alimentation (mm) · ev : Ø évacuation PVC · q : débit de base (L/s)
export const PF={san:'Sanitaires',cui:'Cuisine & lavage',prod:'Arrivée, production & distribution',ext:'Extérieur'};
export const PK={
 wc:{n:'WC',f:'san',ef:1,ec:0,d:10,ev:100,q:.12,w:.38,dp:.68,sh:'wc'},
 wcs:{n:'WC suspendu (bâti)',f:'san',ef:1,ec:0,d:10,ev:100,q:.12,w:.5,dp:.55,sh:'wcs'},
 lavabo:{n:'Lavabo',f:'san',ef:1,ec:1,d:10,ev:32,q:.2,w:.6,dp:.48,sh:'lav'},
 vasque2:{n:'Double vasque',f:'san',ef:1,ec:1,d:12,ev:40,q:.4,w:1.2,dp:.5,sh:'lav2'},
 douche:{n:'Douche',f:'san',ef:1,ec:1,d:12,ev:40,q:.2,w:.9,dp:.9,sh:'dou'},
 baignoire:{n:'Baignoire',f:'san',ef:1,ec:1,d:13,ev:40,q:.33,w:1.7,dp:.75,sh:'bain'},
 bidet:{n:'Bidet',f:'san',ef:1,ec:1,d:10,ev:32,q:.2,w:.38,dp:.55,sh:'bid'},
 evier:{n:'Évier',f:'cui',ef:1,ec:1,d:12,ev:40,q:.2,w:1.2,dp:.6,sh:'evi'},
 lv:{n:'Lave-vaisselle',f:'cui',ef:1,ec:0,d:10,ev:40,q:.1,w:.6,dp:.6,sh:'box',lab:'LV'},
 ll:{n:'Lave-linge',f:'cui',ef:1,ec:0,d:10,ev:40,q:.2,w:.6,dp:.6,sh:'box',lab:'LL'},
 compteur:{n:'Arrivée d\'eau (compteur)',f:'prod',src:'ef',w:.3,dp:.2,sh:'tag',lab:'M'},
 ballon:{n:'Chauffe-eau / ballon',f:'prod',ef:1,src:'ec',d:13,w:.6,dp:.6,sh:'bal',vol:200},
 nourrice:{n:'Nourrice (collecteur)',f:'prod',hub:1,w:.5,dp:.16,sh:'nou'},
 chute:{n:'Chute d\'eaux usées Ø100',f:'prod',sink:1,w:.16,dp:.16,sh:'chu'},
 robext:{n:'Robinet extérieur',f:'ext',ef:1,ec:0,d:12,ev:0,q:.33,w:.2,dp:.12,sh:'tag',lab:'R'}};
// PER : diamètre extérieur → intérieur (mm)
export const PER=[[12,9.8],[16,12.4],[20,16.2],[25,20.4],[32,26.2]],CU={10:'10/12',12:'12/14',13:'14/16'};
// Matériau des tuyaux d'alimentation, choisi pour la maison : PER, multicouche ou cuivre. Les calculs se font en
// diamètres PER (extérieur) ; chaque matériau a sa correspondance à diamètre intérieur équivalent ou supérieur.
export const PMAT={per:'PER',mc:'Multicouche',cu:'Cuivre'};
const MC={12:'16×2',16:'16×2',20:'20×2',25:'26×3',32:'32×3'},CUP={12:'10/12',16:'12/14',20:'14/16',25:'20/22',32:'26/28'};
export const plMat=()=>PMAT[meta().plMat]?meta().plMat:'per';
/** Nom du tuyau pour un diamètre PER donné, dans le matériau choisi (ou celui demandé). */
export const pipe=(per,m=plMat())=>m==='mc'?`multicouche ${MC[per]||'16×2'}`:m==='cu'?`cuivre ${CUP[per]||'12/14'}`:`PER Ø${per}`;
/** Les deux autres matériaux, en équivalence. */
const pipeAlt=per=>Object.keys(PMAT).filter(m=>m!==plMat()).map(m=>pipe(per,m)).join(' · ');
export const perFor=dmm=>(PER.find(([,i])=>i>=dmm-.3)||PER[PER.length-1])[0];
export const pdevs=lid=>Object.values(C.plomb).filter(d=>!lid||d.lvl===lid);
export const plive=()=>pdevs().filter(live);
// position : l'appareil s'adosse au mur le plus proche, à l'échelle
export function pPos(kind,p,lid){const K=PK[kind],r=roomAt(lid,p.x,p.y);if(!r)return{x:snap(p.x),y:snap(p.y),wd:'n'};
 const sd=nearSide(r,p);if(!sd)return{x:snap(p.x),y:snap(p.y),wd:'n'};const c=sd.c,h=sd.dir==='h';
 const a0=sd.a0+K.w/2,a1=sd.a1-K.w/2;let al=snap(h?p.x:p.y);al=a1<a0?(a0+a1)/2:Math.min(a1,Math.max(a0,al));
 if(al-a0<.3&&al-a0>0)al=a0;if(a1-al<.3&&a1-al>0)al=a1;const off=K.dp/2+.02;
 const pe=sd.line+sd.n*off;
 return h?{x:r3(al),y:r3(pe),wd:c}:{x:r3(pe),y:r3(al),wd:c}}
export const ROT={n:0,e:90,s:180,w:270};
// point de raccordement : au milieu du dos de l'appareil
export function pBack(d){const K=PK[d.kind]||PK.lavabo,v={n:[0,-1],s:[0,1],w:[-1,0],e:[1,0]}[d.wd||'n'];return{x:d.x+v[0]*K.dp/2,y:d.y+v[1]*K.dp/2}}
export function pNear(d,pred){const E=elevs(),c=plive().filter(pred);if(!c.length)return null;
 return c.map(s=>({s,k:(s.lvl===d.lvl?0:100)+Math.abs(s.x-d.x)+Math.abs(s.y-d.y)})).sort((a,b)=>a.k-b.k)[0].s}
export const srcEF=d=>pNear(d,s=>PK[s.kind]?.hub)||pNear(d,s=>s.kind==='compteur');
export const srcEC=d=>pNear(d,s=>PK[s.kind]?.hub&&plive().some(b=>b.kind==='ballon'))||pNear(d,s=>s.kind==='ballon');
export const sinkOf=d=>pNear(d,s=>s.kind==='chute');
export function runLen(a,b){if(!a||!b)return 0;const E=elevs(),pa=PK[a.kind]?pBack(a):a,pb=PK[b.kind]?pBack(b):b;return Math.abs(pa.x-pb.x)+Math.abs(pa.y-pb.y)+Math.abs((E[a.lvl]||0)-(E[b.lvl]||0))}
export function pCalc(d){const K=PK[d.kind];if(!K)return{};const o={w:[]},hot=K.ec||d.ec;
 if(K.ef&&d.kind!=='ballon'||d.kind==='ballon'){const s=srcEF(d);o.ef={src:s,len:s?Math.ceil((runLen(s,d)+1)*1.1):0,per:perFor(K.d||10),cu:CU[K.d]||'12/14'};if(!s&&K.ef)o.w.push('Pas d\'arrivée d\'eau : placez le compteur ou une nourrice.')}
 if(hot&&!K.src){const s=srcEC(d);o.ec={src:s,len:s?Math.ceil((runLen(s,d)+1)*1.1):0,per:perFor(K.d||10),cu:CU[K.d]||'12/14'};
  if(!s)o.w.push('Pas d\'eau chaude : placez un chauffe-eau.');else{const b=pNear(d,x=>x.kind==='ballon'),L=b?(PK[s.kind]?.hub?runLen(b,s)+runLen(s,d):runLen(b,d)):o.ec.len,vol=L*Math.PI*Math.pow((PER.find(p=>p[0]===o.ec.per)||PER[1])[1]/2000,2)*1000;o.ec.dist=Math.round(L*10)/10;o.ec.vol=Math.round(vol*10)/10;
   if(L>8)o.w.push(`Eau chaude à ${fr(o.ec.dist)} m du ballon : ${fr(o.ec.vol)} L d'eau froide à tirer avant l'eau chaude. Rapprochez le ballon ou prévoyez un bouclage.`)}}
 if(K.ev){const s=sinkOf(d),sl=+d.slope||2;o.ev={src:s,dia:K.ev,slope:sl};
  if(!s)o.w.push('Pas de chute d\'évacuation : placez une chute d\'eaux usées.');
  else{const L=Math.abs(pBack(d).x-s.x)+Math.abs(pBack(d).y-s.y),drop=L*sl;o.ev.len=Math.ceil(L*1.1+.5);o.ev.drop=Math.round(drop);
   if(s.lvl!==d.lvl&&s.lvl)o.ev.other=lvlName(s.lvl);
   if(sl<1||sl>3)o.w.push('Pente d\'évacuation conseillée entre 1 et 3 cm par mètre.');
   if(K.ev===100&&L>1.5)o.w.push(`WC à ${fr(Math.round(L*10)/10)} m de la chute : rapprochez-le, ou prévoyez un broyeur (Ø32/40).`);
   else if(K.ev<100&&L>4)o.w.push(`Évacuation longue (${fr(Math.round(L*10)/10)} m, ${o.ev.drop} cm de dénivelé) : prévoyez un clapet aérateur ou une ventilation secondaire.`)}}
 return o}
export function pNet(){const F=plive().filter(d=>PK[d.kind]?.q),Q=F.reduce((a,d)=>a+PK[d.kind].q,0),n=F.length,y=n>1?Math.min(1,.8/Math.sqrt(n-1)):1,Qp=Q*y;
 const dint=Math.sqrt(4*Qp/1000/(Math.PI*2))*1000,main=perFor(Math.max(16,dint)),ef=F.filter(d=>PK[d.kind].ef).length+(plive().some(d=>d.kind==='ballon')?1:0),ec=plive().filter(d=>(PK[d.kind]?.ec||d.ec)&&!PK[d.kind]?.src).length;
 return{n,Q,Qp,main,ef,ec}}
export function pHouse(){const w=[],L=plive();if(!L.length)return w;
 if(!L.some(d=>d.kind==='compteur'))w.push('Placez l\'arrivée d\'eau (compteur) : les longueurs sont calculées depuis elle ou depuis la nourrice.');
 if(L.some(d=>PK[d.kind]?.ec||d.ec)&&!L.some(d=>d.kind==='ballon'))w.push('Des équipements demandent de l\'eau chaude : placez le chauffe-eau.');
 if(L.some(d=>PK[d.kind]?.ev)&&!L.some(d=>d.kind==='chute'))w.push('Placez au moins une chute d\'eaux usées pour les évacuations.');
 if(!L.some(d=>PK[d.kind]?.hub)&&L.filter(d=>PK[d.kind]?.q).length>3)w.push('Conseil : une nourrice (distribution en pieuvre) donne un tuyau par équipement, sans raccord caché dans les murs.');
 return w}
export function pShape(K,u,col){const w=K.w,d=K.dp,x0=-w/2,y0=-d/2,sw=1.6*u,S=`stroke="${col}" stroke-width="${sw}"`,F='fill="#fff"';
 switch(K.sh){
  case'wc':return`<rect x="${x0+.02}" y="${y0}" width="${w-.04}" height=".18" rx=".03" ${F} ${S}/><ellipse cx="0" cy="${y0+.18+(d-.18)/2}" rx="${w/2}" ry="${(d-.18)/2}" ${F} ${S}/><ellipse cx="0" cy="${y0+.2+(d-.18)/2}" rx="${w/2-.07}" ry="${(d-.18)/2-.08}" fill="none" ${S}/>`;
  case'wcs':return`<rect x="${x0}" y="${y0}" width="${w}" height=".12" fill="#eceef1" ${S}/><ellipse cx="0" cy="${y0+.12+(d-.12)/2}" rx=".18" ry="${(d-.12)/2}" ${F} ${S}/>`;
  case'lav':return`<rect x="${x0}" y="${y0}" width="${w}" height="${d}" rx=".05" ${F} ${S}/><ellipse cx="0" cy="${.03}" rx="${w/2-.08}" ry="${d/2-.08}" fill="none" ${S}/><circle cx="0" cy="${y0+.06}" r=".02" fill="${col}"/>`;
  case'lav2':return`<rect x="${x0}" y="${y0}" width="${w}" height="${d}" rx=".04" ${F} ${S}/>${[-w/4,w/4].map(c=>`<ellipse cx="${c}" cy=".03" rx="${w/4-.07}" ry="${d/2-.09}" fill="none" ${S}/><circle cx="${c}" cy="${y0+.06}" r=".02" fill="${col}"/>`).join('')}`;
  case'dou':return`<rect x="${x0}" y="${y0}" width="${w}" height="${d}" ${F} ${S}/><path d="M${x0} ${y0}L${-x0} ${-y0}M${-x0} ${y0}L${x0} ${-y0}" stroke="${col}" stroke-width="${u}" opacity=".5"/><circle cx="0" cy="0" r=".04" ${F} ${S}/>`;
  case'bain':return`<rect x="${x0}" y="${y0}" width="${w}" height="${d}" rx=".06" ${F} ${S}/><rect x="${x0+.07}" y="${y0+.07}" width="${w-.14}" height="${d-.14}" rx="${d/2-.1}" fill="none" ${S}/><circle cx="${x0+.22}" cy="0" r=".035" fill="none" ${S}/>`;
  case'bid':return`<ellipse cx="0" cy="${.02}" rx="${w/2}" ry="${d/2}" ${F} ${S}/><circle cx="0" cy="${y0+.1}" r=".02" fill="${col}"/>`;
  case'evi':return`<rect x="${x0}" y="${y0}" width="${w}" height="${d}" ${F} ${S}/><rect x="${x0+.06}" y="${y0+.08}" width="${w*.45}" height="${d-.16}" rx=".04" fill="none" ${S}/><path d="${Array.from({length:5},(_,i)=>`M${.08+i*.1} ${y0+.1}v${d-.2}`).join('')}" stroke="${col}" stroke-width="${u}" opacity=".5"/>`;
  case'box':return`<rect x="${x0}" y="${y0}" width="${w}" height="${d}" ${F} ${S}/><circle cx="0" cy="0" r="${w*.3}" fill="none" ${S}/><text x="0" y="${w*.08}" text-anchor="middle" font-size="${w*.22}" font-weight="800" fill="${col}">${K.lab}</text>`;
  case'bal':return`<circle cx="0" cy="0" r="${w/2}" fill="#fff4ee" stroke="#e4572e" stroke-width="${sw}"/><text x="0" y="${w*.08}" text-anchor="middle" font-size="${w*.22}" font-weight="800" fill="#e4572e">ECS</text>`;
  case'nou':return`<rect x="${x0}" y="${y0}" width="${w}" height="${d}" rx=".03" fill="#16171b"/>${Array.from({length:5},(_,i)=>`<circle cx="${x0+.07+i*(w-.14)/4}" cy="0" r=".025" fill="${i%2?'#e4572e':'#2e86de'}"/>`).join('')}`;
  case'chu':return`<circle cx="0" cy="0" r="${w/2}" fill="#8a6d3b" stroke="#16171b" stroke-width="${u}"/>`;
  default:return`<rect x="${x0}" y="${y0}" width="${w}" height="${d}" rx=".03" ${F} ${S}/><text x="0" y="${d*.25}" text-anchor="middle" font-size="${d*.75}" font-weight="800" fill="${col}">${K.lab||''}</text>`}}
export function pSvg(d,u,on){const K=PK[d.kind]||PK.lavabo,col=d.st==='supprimer'?'#9aa3ad':'#16171b',da=d.st==='deplacer'||d.st==='supprimer';
 let g=`<g transform="translate(${d.x} ${d.y}) rotate(${ROT[d.wd||'n']||0})"${da?' opacity=".6"':''}>${pShape(K,u,col)}`;
 if(d.st==='supprimer')g+=`<path d="M${-K.w/2} ${-K.dp/2}L${K.w/2} ${K.dp/2}" stroke="#c0392b" stroke-width="${2*u}"/>`;
 if(on)g+=`<rect x="${-K.w/2-.06}" y="${-K.dp/2-.06}" width="${K.w+.12}" height="${K.dp+.12}" fill="none" stroke="var(--acc)" stroke-width="${2.5*u}" rx=".05"/>`;
 g+='</g>';const mn=Math.max(K.w,K.dp,22*u);
 return`<g data-dev="${esc(d.id)}" style="cursor:${S.tool==='select'?'move':'inherit'}"><rect x="${d.x-mn/2}" y="${d.y-mn/2}" width="${mn}" height="${mn}" fill="transparent"/>${g}</g>`}
export function pipesSvg(lid,u){if(!S.wires)return'';let o='',lb='';const mk=new Set(),L=plive();
 const path=(a,b,dx,dy)=>`M${a.x+dx} ${a.y+dy}L${b.x+dx} ${a.y+dy}L${b.x+dx} ${b.y+dy}`;
 const riser=(s,col)=>{const k=s.id+col;if(s.lvl===lid||mk.has(k))return'';mk.add(k);return`<circle cx="${s.x}" cy="${s.y}" r="${6*u}" fill="var(--paper)" stroke="${col}" stroke-width="${2*u}" stroke-dasharray="${2*u} ${1.5*u}"/><text x="${s.x+9*u}" y="${s.y-6*u}" font-size="${10*u}" font-weight="700" fill="${col}">↕ ${esc(lvlName(s.lvl))}</text>`};
 for(const d of L.filter(x=>x.lvl===lid)){const K=PK[d.kind];if(!K||K.sink)continue;const c=pCalc(d),b=PK[d.kind].hub||K.src==='ef'?d:pBack(d);
  if(K.hub){const se=pNear(d,s=>s.kind==='compteur'),sc=pNear(d,s=>s.kind==='ballon');if(se){o+=`<path d="${path(se,d,0,0)}" fill="none" stroke="#2e86de" stroke-width="${3*u}"/>`+riser(se,'#2e86de')}if(sc){o+=`<path d="${path(sc,d,4*u,4*u)}" fill="none" stroke="#e4572e" stroke-width="${3*u}"/>`+riser(sc,'#e4572e')}continue}
  if(c.ev&&c.ev.src){const s=c.ev.src,bk=pBack(d),ns=d.wd==='n'||d.wd==='s'||!d.wd;o+=`<path d="${ns?`M${bk.x} ${bk.y}L${bk.x} ${s.y}L${s.x} ${s.y}`:path(bk,s,0,0)}" fill="none" stroke="#8a6d3b" stroke-width="${(K.ev>=100?5:3.2)*u}" stroke-linejoin="round" opacity=".75"/>`+riser(s,'#8a6d3b');
   lb+=`<text x="${bk.x}" y="${bk.y}" dy="${-7*u}" text-anchor="middle" font-size="${10*u}" font-weight="800" fill="#8a6d3b" stroke="var(--paper)" stroke-width="${3*u}" paint-order="stroke">Ø${K.ev}</text>`}
  if(c.ef&&c.ef.src){const s=c.ef.src;o+=`<path d="${path(s,b,-3*u,-3*u)}" fill="none" stroke="#2e86de" stroke-width="${2*u}" stroke-linejoin="round"/>`+riser(s,'#2e86de')}
  if(c.ec&&c.ec.src){const s=c.ec.src;o+=`<path d="${path(s,b,3*u,3*u)}" fill="none" stroke="#e4572e" stroke-width="${2*u}" stroke-linejoin="round"/>`+riser(s,'#e4572e')}}
 return`<g pointer-events="none">${o}${lb}</g>`}
export function placeP(p){const kind=S.pKind,K=PK[kind];if(!K)return;const lid=S.lvl,pos=pPos(kind,p,lid);
 if(!roomAt(lid,pos.x,pos.y)){toast('Placez l\'équipement dans une pièce',false);return}
 const id=uid('p');S.selD=id;S.v={k:'dev',id};
 commit('Ajouté : '+K.n,()=>put('plomb',{id,lvl:lid,kind,x:pos.x,y:pos.y,wd:pos.wd,st:'neuf',ec:0,slope:2,vol:K.vol||0,notes:''}))}
export function vPlomb(){const cl=C.levels[S.lvl],L=plive(),N=pNet(),hw=pHouse(),here=pdevs(S.lvl);
 const pal=Object.entries(PF).map(([f,fn])=>`<p class="note" style="margin:12px 0 6px;font-weight:700;color:var(--ink)">${fn}</p><div class="pal">${Object.entries(PK).filter(([,k])=>k.f===f).map(([k,K])=>{const sc=22/Math.max(K.w,K.dp,.3)/1.15;return`<button data-pk="${k}" aria-pressed="${S.tool==='dev'&&S.pKind===k}"><svg viewBox="-12 -12 24 24" width="26" height="26" aria-hidden="true"><g transform="scale(${sc})">${pShape(K,1/sc,'#16171b')}</g></svg><span>${esc(K.n)}</span></button>`}).join('')}</div>`).join('');
 const seul=S.v.k==='reseau';
 return`${seul?back('Plomberie')+'<h2>Débits, tuyaux et vérifications</h2>':''}<div class="${seul?'res':'etr'}">${seul?'':`<p class="kick">Plomberie · ${esc(cl?cl.n:'')}</p><h2>Plomberie</h2>
 <p class="lead">Choisissez un équipement puis touchez le plan : il s'adosse au mur, à l'échelle. Les arrivées d'eau froide (bleu), d'eau chaude (rouge) et les évacuations (brun) se tracent toutes seules.</p>
 ${S.ro?'':pal}`}
 <div class="fg" style="margin-top:20px"><label class="full">Tuyaux d'alimentation<select class="f" data-plmat${S.ro?' disabled':''}>${Object.entries(PMAT).map(([k,n])=>`<option value="${k}"${k===plMat()?' selected':''}>${n}${k==='per'?' (le plus courant en rénovation)':k==='mc'?' (rigide, raccords à sertir)':' (brasé, le plus durable)'}</option>`).join('')}</select></label></div>
 <div class="row2" style="margin-top:12px"><button class="b" data-pmat>Liste de matériel</button></div>
 <label class="ck2"><input type="checkbox" data-wires${S.wires?' checked':''}> Afficher les canalisations</label>
 ${hw.length?`<div class="warnb">${hw.map(x=>`<p>${esc(x)}</p>`).join('')}</div>`:''}
 ${N.n?`<div class="facts"><div>Équipements<b>${N.n}</b></div><div>Débit probable<b>${fr(N.Qp.toFixed(2))} L/s</b></div><div style="grid-column:1/-1">Alimentation générale<b>${pipe(N.main)}</b></div>${plive().some(d=>PK[d.kind]?.hub)?`<div style="grid-column:1/-1">Nourrices<b>${N.ef} départs d'eau froide · ${N.ec} d'eau chaude</b></div>`:''}</div>`:''}
 <h3>Équipements de ce niveau</h3>${here.length?here.map(d=>{const K=PK[d.kind]||{},c=pCalc(d);return`<button class="chk" data-pdev="${esc(d.id)}"><span class="ok${c.w&&c.w.length?' no':''}">${c.w&&c.w.length?'!':ckIc}</span><span><b>${esc(K.n||d.kind)}${roomAt(d.lvl,d.x,d.y)?' · '+esc(roomAt(d.lvl,d.x,d.y).n):''}</b><small>${esc(pSum(d,c))}</small></span></button>`}).join(''):'<p class="note">Aucun équipement sur ce niveau.</p>'}
 <p class="note">Repères simplifiés du DTU 60.11 (diamètres mini, pente 1 à 3 cm/m, débit probable avec coefficient de simultanéité). Faites valider par un plombier, notamment le raccordement à l'égout ou à l'assainissement individuel.</p></div>`}
export function pSum(d,c){const K=PK[d.kind]||{},a=[];if(K.sink)return'Collecte les eaux usées et vannes';if(K.hub)return'Distribution en pieuvre';if(K.src==='ef')return'Arrivée générale';
 if(c.ef)a.push(`Eau froide ${pipe(c.ef.per)}${c.ef.len?` · ${c.ef.len} m`:''}`);if(c.ec)a.push(`Eau chaude ${pipe(c.ec.per)}${c.ec.len?` · ${c.ec.len} m`:''}`);if(c.ev)a.push(`Évac. Ø${c.ev.dia}${c.ev.len?` · ${c.ev.len} m`:''}`);
 if(c.w&&c.w.length)a.push(c.w[0]);return a.join(' · ')}
export function vPdev(d){const K=PK[d.kind]||PK.lavabo,c=pCalc(d),r=roomAt(d.lvl,d.x,d.y);
 const L=(a,b)=>`<div class="lr"><span>${a}</span><span class="v">${b}</span></div>`;
 return`${back('Plomberie')}<p class="kick">${esc(lvlName(d.lvl))}${r?' · '+esc(r.n):''}</p><h2>${esc(K.n)}</h2>
 <div class="pills">${pillL('État','dst',Object.entries(EST),d.st||'neuf')}</div>
 ${K.ef&&!K.ec&&!K.src&&['lv','ll'].includes(d.kind)?`<label class="ck2"><input type="checkbox" data-pf="ec"${d.ec?' checked':''}> Raccordé aussi à l'eau chaude</label>`:''}
 ${c.ef?`<h3>Eau froide</h3>${L('Tuyau',`${pipe(c.ef.per)}<small style="display:block;color:var(--mute)">ou ${pipeAlt(c.ef.per)}</small>`)}${L('Diamètre intérieur mini',`${K.d||10} mm`)}${L('Depuis',c.ef.src?esc(PK[c.ef.src.kind].n)+(c.ef.src.lvl!==d.lvl?' ('+esc(lvlName(c.ef.src.lvl))+')':''):'—')}${c.ef.len?L('Longueur estimée',c.ef.len+' m'):''}`:''}
 ${c.ec?`<h3>Eau chaude</h3>${L('Tuyau',`${pipe(c.ec.per)}<small style="display:block;color:var(--mute)">ou ${pipeAlt(c.ec.per)}</small>`)}${c.ec.dist!=null?L('Distance au ballon',fr(c.ec.dist)+' m')+L('Eau à tirer avant le chaud',fr(c.ec.vol)+' L'):''}${c.ec.len?L('Longueur estimée',c.ec.len+' m'):''}`:''}
 ${c.ev?`<h3>Évacuation</h3>${L('Tuyau',`PVC Ø${c.ev.dia}${K.ev<100?' + siphon':''}`)}${c.ev.len?L('Longueur jusqu\'à la chute',c.ev.len+' m')+L('Dénivelé nécessaire',c.ev.drop+' cm'):''}
  <div class="fg"><label>Pente (cm/m)<input class="f" type="number" step="0.5" min="0.5" max="5" inputmode="decimal" data-pf="slope" value="${d.slope||2}"></label></div>`:''}
 ${d.kind==='ballon'?`<div class="fg"><label>Capacité (L)<input class="f" type="number" step="10" min="30" inputmode="numeric" data-pf="vol" value="${d.vol||200}"></label></div><p class="note">Repère : environ 50 L par personne, 200 L pour 3 à 4 personnes. Groupe de sécurité obligatoire, raccordé à l'évacuation.</p>`:''}
 ${c.w&&c.w.length?`<div class="warnb">${c.w.map(x=>`<p>${esc(x)}</p>`).join('')}</div>`:K.q||K.ev?`<p class="okb">${ckIc} Raccordement conforme aux repères.</p>`:''}
 <div class="fg"><label class="full">Notes<textarea class="f" data-pf="notes" placeholder="Modèle, mitigeur thermostatique, à garder…">${esc(d.notes||'')}</textarea></label></div>
 <div class="row2" style="margin-top:12px"><button class="b s" data-ddup="${esc(d.id)}">Dupliquer</button></div>
 <button class="del" data-ddel="${esc(d.id)}">Supprimer du plan</button>`}
export function vPMat(){const L=plive().filter(d=>d.st!=='garder'),per={ef:{},ec:{}},pvc={},cnt={};let stop=0,siph=0;
 for(const d of L){const K=PK[d.kind];if(!K)continue;cnt[d.kind]=(cnt[d.kind]||0)+1;const c=pCalc(d);
  if(c.ef&&c.ef.len){per.ef[c.ef.per]=(per.ef[c.ef.per]||0)+c.ef.len;stop++}if(c.ec&&c.ec.len){per.ec[c.ec.per]=(per.ec[c.ec.per]||0)+c.ec.len;stop++}
  if(c.ev&&c.ev.len){pvc[c.ev.dia]=(pvc[c.ev.dia]||0)+c.ev.len;if(K.ev<100)siph++}}
 const ch=L.filter(d=>d.kind==='chute');if(ch.length){const E=elevs(),Ls=levels();const H=Ls.length?(E[Ls[Ls.length-1].id]-E[Ls[0].id])+(+Ls[Ls.length-1].h||2.5)+1:3;pvc[100]=(pvc[100]||0)+Math.ceil(H)*ch.length}
 const N=pNet(),line=(a,b)=>`<div class="lr"><span>${a}</span><span class="v">${b}</span></div>`;
 return`${back('Plomberie')}<p class="kick">Plomberie</p><h2>Liste de matériel</h2><p class="lead">Quantités estimées d'après le plan, pour vos devis ou vos achats.</p>
 <h3>Alimentation</h3>${(()=>{const m=plMat(),u={};for(const t of['ef','ec'])for(const[k,v]of Object.entries(per[t])){const n=pipe(+k)+(m==='per'?(t==='ef'?' bleu':' rouge'):'');(u[n]=u[n]||{ef:0,ec:0})[t]+=v}
  return Object.entries(u).map(([n,q])=>m==='per'?line(`${n} (${q.ef?'eau froide':'eau chaude'})`,(q.ef+q.ec)+' m'):line(`${n[0].toUpperCase()+n.slice(1)}${q.ef&&q.ec?` (${q.ef} m froide, ${q.ec} m chaude)`:q.ef?' (eau froide)':' (eau chaude)'}`,(q.ef+q.ec)+' m')).join('')
   +(m==='mc'?line('Raccords à sertir (multicouche)','selon le tracé')+line('Isolant de tuyau (eau chaude)',Object.values(per.ec).reduce((a,b)=>a+b,0)+' m'):m==='cu'?line('Raccords à braser, brasure et décapant','selon le tracé')+line('Colliers de fixation','tous les 1 à 1,5 m'):'')})()}
 ${N.n?line(`Alimentation générale ${pipe(N.main)}`,'selon distance au compteur'):''}${L.some(d=>PK[d.kind]?.hub)?line('Nourrices',`${N.ef} départs d'eau froide · ${N.ec} d'eau chaude`):''}${stop?line("Robinets d'arrêt",stop):''}
 <h3>Évacuation</h3>${Object.entries(pvc).sort((a,b)=>a[0]-b[0]).map(([k,v])=>line(`PVC Ø${k}`,v+' m')).join('')||'<p class="note">Aucune évacuation.</p>'}${siph?line('Siphons',siph):''}${ch.length?line('Clapet aérateur ou ventilation primaire',ch.length):''}
 <h3>Équipements</h3>${Object.entries(cnt).map(([k,n])=>line(esc(PK[k].n),n)).join('')||'<p class="note">Aucun équipement.</p>'}
 ${line('Réducteur de pression (si plus de 3 bar)',1)}
 <p class="note">Existants conservés non comptés. Longueurs majorées de 10 % ; comptez les raccords et colliers selon le tracé réel.</p>`}
// calque réseau actif (électricité ou plomberie)
export const NET=()=>S.layer==='elec'||S.layer==='plomb',PL=()=>S.layer==='plomb',DC=()=>PL()?'plomb':'elec',DK=()=>PL()?PK:EK,dKind=()=>PL()?S.pKind:S.devKind;
export const dPos=(k,p,l)=>PL()?pPos(k,p,l):devPos(k,p,l),dSvg=(d,u,on)=>PL()?pSvg(d,u,on):devSvg(d,u,on),dList=l=>PL()?pdevs(l):devs(l);
export function dIcon(k){if(PL()){const K=PK[k],sc=22/Math.max(K.w,K.dp,.3)/1.15;return`<svg viewBox="-12 -12 24 24" width="20" height="20" aria-hidden="true"><g transform="scale(${sc})">${pShape(K,1/sc,'currentColor')}</g></svg>`}
 return`<svg viewBox="-12 -12 24 24" width="20" height="20" aria-hidden="true">${devSvg({id:'_',kind:k,x:0,y:0,st:'neuf',wd:''},1,false).replace(/data-dev="[^"]*"/,'')}</svg>`}

export function init(){}
