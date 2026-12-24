// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { neuve } from './thick';
import { newPh } from './phase';
import { getPdfjs } from '../platform/pdf';
import { assetLoad } from '../platform/platform';
import { assetSrc } from '../platform/platform';
import { platform } from '../platform/platform';
import { OK, nearWall, opens } from './openings';
import { back, pl, renderAll, safeSheet, sheet, vPlanHome } from './panels';
import { NET } from './plomb';
import { TYPES } from './ref';
import { commit, del, put, toast } from './save';
import { $, BLOBS, C, CAP, S, UNITS, esc, fmtN, fu, mm, r3, roomsOf, uid, unit } from './state';
import { newCond } from './suppose';
import { addLevel } from './tools';
import { mode } from '../account/session';
import { V } from './vars';

export async function caps(){
 if(!platform){CAP.done=true;return}
 const [a,sm]=await Promise.all([platform.use('assets').catch(()=>null),platform.use('sample').catch(()=>null)]);
 CAP.assets=a||null;
 if(sm){const lim=await sm.limits().catch(()=>null);if(lim&&lim.images)CAP.sample=sm}
 CAP.done=true;safeSheet()}
export function setLayer(l){S.layer=l;S.tool='select';S.sel=null;S.selO=null;S.selD=null;S.hov=null;S.circFocus=null;S.v={k:'home'};renderAll();$('#sheet').scrollTop=0}
export function openCalque(){if(NET())S.layer='archi';S.v={k:'calque'};S.sel=null;S.cal=[];if(S.tool!=='cal'&&S.tool!=='bg')S.tool='select';renderAll();$('#sheet').scrollTop=0;
 if(innerWidth<=860)$('#app').classList.remove('tall')}
export function loadScript(src){return new Promise((ok,ko)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>ko(new Error('script'));document.head.appendChild(s)})}
export async function pdfToPng(file){
 const lib=await getPdfjs();
 const pdf=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise,pg=await pdf.getPage(1),v1=pg.getViewport({scale:1});
 const k=Math.min(4,2400/Math.max(v1.width,v1.height)),vp=pg.getViewport({scale:k}),c=document.createElement('canvas');
 c.width=Math.round(vp.width);c.height=Math.round(vp.height);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
 await pg.render({canvasContext:x,viewport:vp}).promise;
 return{blob:await new Promise(r=>c.toBlob(r,'image/png')),pages:pdf.numPages}}
export function imgSize(url){return new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok({iw:i.naturalWidth,ih:i.naturalHeight,img:i});i.onerror=()=>ko(new Error('image'));i.src=url})}
export async function importBg(file){
 if(!file||S.ro)return;const lid=S.lvl,l=C.levels[lid];if(!l)return;
 const isPdf=file.type==='application/pdf'||/\.pdf$/i.test(file.name);
 if(!isPdf&&!/^image\//.test(file.type)){toast('Choisissez une image (JPG, PNG…) ou un PDF',false);return}
 S.bgBusy=isPdf?'Lecture du PDF…':'Préparation de l\'image…';sheet();
 let blob=file,note='';
 try{
  if(isPdf){const r=await pdfToPng(file);blob=r.blob;if(r.pages>1)note=`Seule la page 1 sur ${r.pages} a été importée.`}
  const tmp=URL.createObjectURL(blob);const{iw,ih}=await imgSize(tmp);
  let url=tmp,id=null;
  if(!S.local&&CAP.assets){S.bgBusy='Envoi du plan…';sheet();
   try{const a=await CAP.assets.upload(blob);id=a.id;url='/_blob/'+a.id;URL.revokeObjectURL(tmp)}
   catch(e){S.bgBusy='';sheet();toast(e&&e.code==='unsupported_type'?e.message:e&&e.code==='too_large'?'Ce fichier est trop lourd (32 Mo maximum). Essayez avec une photo ou une capture d\'écran du plan.':"Le plan n'est pas parti. Vérifiez votre connexion, puis importez-le à nouveau.",false);return}}
  BLOBS[lid]=blob;
  const L=C.levels[lid];if(!L){S.bgBusy='';return}
  const old=L.bg,rs=roomsOf(lid);let x=0,y=0,w=15;
  if(rs.length){x=Math.min(...rs.map(r=>r.x));y=Math.min(...rs.map(r=>r.y));w=Math.max(8,Math.max(...rs.map(r=>r.x+r.w))-x+2);x-=1;y-=1}
  S.bgBusy='';S.bgHide=false;S.tool='cal';S.cal=[];S.v={k:'calque'};
  commit(note||'Plan importé : réglez maintenant l\'échelle',()=>put('levels',{...L,bg:{id,url,iw,ih,x,y,w,op:.6,cal:false}}));
  if(old&&old.id&&old.id!==id&&CAP.assets)CAP.assets.delete(old.id).catch(()=>{});
 }catch(e){S.bgBusy='';sheet();toast(isPdf?"Ce PDF ne s'ouvre pas. Faites une capture d'écran du plan, puis importez l'image.":"Cette image ne s'ouvre pas. Essayez en JPG ou en PNG.",false)}}
export function applyCal(){const l=C.levels[S.lvl],b=l&&l.bg,i=$('#cal-d');if(!b||S.cal.length<2||!i)return;
 const real=fu(i.value),[p,q]=S.cal,meas=Math.hypot(q.x-p.x,q.y-p.y);
 if(!(real>0)){toast(`Indiquez la distance en ${UNITS[unit()].n.toLowerCase()}, par exemple ${fmtN(4.2)}`,false);i.focus();return}
 if(meas<1e-3){toast('Les deux points sont au même endroit : choisissez-en deux plus éloignés.',false);return}
 const f=real/meas,r2=v=>Math.round(v*1000)/1000;
 S.cal=[];S.tool='select';i.blur();V.sheetDirty=false;
 commit('Plan mis à l\'échelle',()=>put('levels',{...l,bg:{...b,w:r2(b.w*f),x:r2(p.x+(b.x-p.x)*f),y:r2(p.y+(b.y-p.y)*f),cal:true}}))}
export async function bgJpeg(b){
 const src=BLOBS[S.lvl]?URL.createObjectURL(BLOBS[S.lvl]):await assetLoad(b.url),{img}=await imgSize(src);
 const k=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');
 c.width=Math.round(img.naturalWidth*k);c.height=Math.round(img.naturalHeight*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);
 if(BLOBS[S.lvl])URL.revokeObjectURL(src);
 return{blob:await new Promise(r=>c.toBlob(r,'image/jpeg',.9)),W:c.width,H:c.height}}
export const OFF=['not_granted','sampling_disabled','not_declared','capability_disabled','capability_removed','images_unavailable'];
export async function detect(){
 const lid=S.lvl,l=C.levels[lid],b=l&&l.bg;if(!b||!CAP.sample||S.ro||(S.det&&S.det.run))return;
 const repl=!!($('#det-r')&&$('#det-r').checked);
 const ctl=new AbortController();S.det={run:true,lvl:lid,ctl,msg:'Lecture du plan… (cela peut prendre une minute)'};sheet();
 try{
  const{blob,W,H}=await bgJpeg(b);
  const prompt=`You are reading an architectural floor plan image: one level of a house that is about to be renovated. The image is ${W}×${H} pixels.
Identify every room or space enclosed by walls (including corridors, stairs, closets, garage, terrace/balcony if drawn).
Also identify the doors and windows drawn in the walls.
Reply with ONLY one JSON object, no other text:
{"widthMeters": number or null, "rooms": [{"name": string, "type": string, "x0": number, "y0": number, "x1": number, "y1": number}], "openings": [{"kind": string, "x0": number, "y0": number, "x1": number, "y1": number}]}
Rules:
- x0,y0,x1,y1 are the room's bounding rectangle as FRACTIONS of the image width (x) and height (y): 0 = left/top edge of the image, 1 = right/bottom edge. Measure at the inner face of the walls. Give 3 decimals.
- Approximate an L-shaped room by its main rectangle. Rooms that share a wall should share that edge coordinate.
- name: the room label written on the plan (keep it in French, e.g. "Séjour", "Chambre 2"); if none is written, a short French name.
- type: exactly one of sejour, cuisine, chambre, sdb, wc, entree, escalier, bureau, buanderie, cave, garage, combles, exterieur, autre.
- openings: one entry per door or window; x0,y0 and x1,y1 are the two ends of the opening ALONG its wall, as fractions like the rooms. kind: exactly one of porte (interior or single swing door), double (double door), entree (main entrance door), coulissante (sliding door), galandage (pocket door sliding into the wall), passage (opening without door), garage (garage door), fenetre (window), fen1 (narrow single-leaf window), pf (French window / glass door down to the floor), baie (wide sliding glass bay), fixe (fixed glazing), oeil (small round window), soupirail (basement vent window), verriere (interior glass partition).
- widthMeters: the real-world width in meters that the FULL image width represents, deduced from dimensions written on the plan (cotes) or room areas in m² combined with the room sizes; null if it cannot be deduced.
- Ignore furniture, the title block, legend, north arrow and anything outside the building.
Example: {"widthMeters": 14.2, "rooms": [{"name": "Séjour", "type": "sejour", "x0": 0.112, "y0": 0.204, "x1": 0.451, "y1": 0.598}], "openings": [{"kind": "fenetre", "x0": 0.2, "y0": 0.204, "x1": 0.28, "y1": 0.204}]}`;
  const res=await CAP.sample.json(prompt,{images:[blob],signal:ctl.signal,modelTier:'default'});
  const L=C.levels[lid];if(!L||!L.bg){S.det=null;safeSheet();return}
  const B=L.bg;let w=B.w,cal=B.cal;const wm=+(res&&res.widthMeters);
  if(!cal&&wm>2&&wm<300){w=Math.round(wm*1000)/1000;cal=true}
  const h=w*B.ih/B.iw,c01=v=>Math.min(1,Math.max(0,+v||0)),r5=v=>Math.round(v*20)/20;
  const raw=Array.isArray(res&&res.rooms)?res.rooms:[];const out=[];
  for(const q of raw.slice(0,60)){if(!q||typeof q!=='object')continue;
   const a=c01(Math.min(q.x0,q.x1)),bb=c01(Math.max(q.x0,q.x1)),c=c01(Math.min(q.y0,q.y1)),d=c01(Math.max(q.y0,q.y1));
   const x=r5(B.x+a*w),y=r5(B.y+c*h),rw=r5((bb-a)*w),rd=r5((d-c)*h);if(rw<.5||rd<.5)continue;
   const type=TYPES[q.type]?q.type:'autre',n=String(q.name||'').trim().slice(0,40)||TYPES[type].n.split(' /')[0];
   out.push({id:uid('r')+out.length,lvl:lid,n,type,x,y,w:rw,d:rd,...newCond(),notes:'',floor:''})}
  if(!out.length){S.det={lvl:lid,msg:"Aucune pièce n'a été reconnue. Essayez une image plus nette, recadrée sur ce seul niveau, ou tracez les pièces à la main sur le plan de fond."};safeSheet();return}
  const old=repl?roomsOf(lid).map(r=>r.id):[],oldO=repl?opens(lid).map(o=>o.id):[];
  const rawO=Array.isArray(res&&res.openings)?res.openings.slice(0,120):[];
  S.det={lvl:lid,ok:true,msg:`${pl(out.length,'pièce')} ajoutée${out.length>1?'s':''}${cal&&!B.cal?', échelle déduite des cotes du plan':''}. Vérifiez-les : les dimensions sont approximatives, ajustez-les à la main.`};
  S.tool='select';S.sel=null;
  commit(`${pl(out.length,'pièce')} détectée${out.length>1?'s':''}`,()=>{if(w!==B.w||cal!==B.cal)put('levels',{...L,bg:{...B,w,cal}});old.forEach(id=>del('rooms',id));oldO.forEach(id=>del('openings',id));out.forEach(r=>put('rooms',r));
   let no=0;for(const q of rawO){if(!q||typeof q!=='object'||!OK[q.kind])continue;const ax=B.x+c01(q.x0)*w,ay=B.y+c01(q.y0)*h,bx=B.x+c01(q.x1)*w,by=B.y+c01(q.y1)*h,len=r5(Math.hypot(bx-ax,by-ay));
    if(len<.4||len>6)continue;const K=OK[q.kind],nw=nearWall({x:(ax+bx)/2,y:(ay+by)/2},len,lid,.5);if(!nw)continue;
    put('openings',{id:uid('o')+no++,lvl:lid,kind:q.kind,dir:nw.dir,x:nw.x,y:nw.y,w:len,h:K.h,sill:K.s,hinge:0,side:nw.side,ph:'garde',notes:''})}
   S.det.msg=S.det.msg.replace(' ajoutée',`${no?` et ${pl(no,'ouverture')}`:''} ajoutée`)});
 }catch(e){const c=e&&e.code;
  if(c==='cancelled')S.det=null;
  else if(OFF.includes(c)){CAP.sample=null;S.det={lvl:lid,msg:"La détection automatique n'est pas disponible ici. Tracez les pièces à la main sur le plan de fond."}}
  else S.det={lvl:lid,msg:c==='rate_limited'?'Trop de demandes pour le moment : réessayez dans quelques minutes.':c==='image_rejected'?'Cette image a été refusée : essayez une autre version du plan.':c==='session_expired'?'Votre session a expiré : reconnectez-vous puis réessayez.':['invalid_json','empty_completion','refused'].includes(c)?"Aucune pièce n'a pu être repérée. Essayez une image plus nette ou recadrée sur ce niveau.":'La détection n\'a pas abouti. Votre plan est intact : réessayez dans un instant.'};
  safeSheet()}}
export function vCalque(){
 const l=C.levels[S.lvl];if(!l)return vPlanHome();const b=l.bg,busy=S.bgBusy;
 const canUp=!S.ro&&(S.local||CAP.assets),wait=!S.local&&!CAP.done;
 const file=lbl=>`<label class="b${b?' s':' p w'}"${b?'':' style="margin-top:20px"'}>${lbl}<input type="file" id="bgfile" accept="image/*,application/pdf" hidden></label>`;
 let h=`${back('Plan')}<p class="kick">Plan de fond · ${esc(l.n)}</p><h2>${b?'Votre plan de fond':'Partir d\'un plan existant'}</h2>`;
 if(!b){h+=`<p class="lead">Importez le plan de ce niveau (plan de l'agence, du notaire, du diagnostic Carrez, ou une simple photo bien droite). Il s'affiche sous la grille : vous le mettez à l'échelle, puis vous retracez les pièces dessus${CAP.sample?', ou vous laissez la détection automatique les repérer':''}.</p>`;
  // la détection demande un compte : le dire ici, sans la promettre à un compte où elle n'est pas active (audit passe 4, Q59)
  if(!S.ro&&!CAP.sample&&mode?.kind!=='house')h+='<p class="note" id="det-acc">Avec un compte, les pièces peuvent être repérées automatiquement.</p>';
  if(busy)h+=`<p class="ai"><span class="msg run">${esc(busy)}</span></p>`;
  else if(canUp)h+=file('Importer une image ou un PDF')+`<p class="note">JPG, PNG ou PDF (première page)${innerWidth>860?', à déposer aussi sur le plan avec la souris':''}. ${S.local?'Dans cet aperçu, le plan n\'est pas enregistré.':'Le fichier est enregistré avec la maison.'}</p>`;
  else if(wait)h+='<p class="note">Préparation de l\'import…</p>';
  else h+='<p class="banner" style="margin-top:16px">L\'import de plan est réservé aux personnes qui peuvent modifier cette maison.</p>';
  return h}
 const bh=b.w*b.ih/b.iw,two=S.tool==='cal'&&S.cal.length===2;
 h+=`<div class="calq"><span class="th" style="background-image:url('${esc(assetSrc(b.url))}')"></span><div><b>${b.cal?'À l\'échelle':'Échelle à régler'}</b><p class="note" style="margin:2px 0 0">${b.cal?`Le plan couvre ${mm(b.w)} × ${mm(bh)}.`:'Les dimensions ne sont pas encore justes.'}</p></div></div>`;
 if(busy)h+=`<p class="ai"><span class="msg run">${esc(busy)}</span></p>`;
 if(depot&&depot.lvl===S.lvl&&!S.ro)h+=`<div class="banner" role="alert" style="margin-top:14px"><p style="margin:0 0 8px">Remplacer le plan de ce niveau par « ${esc(depot.f.name)} » ? L'ancien fichier sera supprimé ; vos pièces restent.</p><button class="b s" data-depot="1">Remplacer</button> <button class="b s" data-depot="0">Garder l'actuel</button></div>`;
 if(!S.ro){
  h+=`<div class="step"><i class="${b.cal?'ok':''}">1</i><b>Mettre à l'échelle</b><p>${S.tool==='cal'?(two?'Quelle est la vraie distance entre les deux points ?':S.cal.length?'Touchez maintenant l\'autre extrémité.':'Touchez sur le plan les deux extrémités d\'une cote ou d\'un mur dont vous connaissez la longueur. Plus elle est longue, plus c\'est précis.'):'Deux points sur une longueur connue suffisent.'}</p>
   ${two?`<div class="calin"><input class="f" id="cal-d" inputmode="decimal" placeholder="Distance en ${unit()}, ex. ${fmtN(4.2)}" aria-label="Distance réelle en ${UNITS[unit()].n.toLowerCase()}"><button class="b p" data-calok>Valider</button></div>`:S.tool==='cal'?`<div><button class="b s" data-tool2="select">Annuler</button></div>`:`<div><button class="b s" data-tool2="cal">${b.cal?'Refaire la mise à l\'échelle':'Choisir deux points'}</button></div>`}</div>
  <div class="step"><i>2</i><b>Aligner</b><p>Faites glisser le plan pour le caler sur vos pièces existantes, et réglez son opacité.</p>
   <div><button class="b s" data-tool2="${S.tool==='bg'?'select':'bg'}" aria-pressed="${S.tool==='bg'}"${S.tool==='bg'?' style="background:var(--ink);color:var(--paper)"':''}>${S.tool==='bg'?'Terminer':'Déplacer le plan'}</button></div>
   <label class="range">Opacité<input type="range" min="0.15" max="1" step="0.05" value="${esc(b.op||.6)}" data-bgop aria-label="Opacité du plan"></label></div>
  <div class="step"><i>3</i><b>Tracer les pièces</b><p>Avec l'outil « Tracer une pièce », suivez les murs du plan.</p><div><button class="b s" data-tool2="draw">Tracer une pièce</button></div></div>`;
  if(CAP.sample){const d=S.det&&S.det.lvl===S.lvl?S.det:null,n=roomsOf(S.lvl).length;
   h+=`<div class="ai"><h3>Détection automatique</h3><p>Ma Réno envoie l'image du plan à une intelligence artificielle (Claude, d'Anthropic), qui repère les pièces, leurs noms, les portes et les fenêtres. Elles sont ensuite créées sur ce niveau. ${b.cal?'':'Si des cotes sont écrites sur le plan, il en déduit aussi l\'échelle. '}Le résultat est approximatif : vous ajustez ensuite.</p>
    ${n&&!(d&&d.run)?`<label class="ck2"><input type="checkbox" id="det-r"> Remplacer les ${pl(n,'pièce')} déjà tracée${n>1?'s':''}</label>`:''}
    ${d?`<p class="msg${d.run?' run':''}">${esc(d.msg)}</p>`:''}
    ${d&&d.run?'<button class="b s" data-detstop style="margin-top:10px">Arrêter</button>':`<button class="b p w" data-detect style="margin-top:12px">${d&&d.ok?'Relancer la détection':'Détecter les pièces'}</button>`}</div>`}
 }
 h+=`<div class="row2" style="margin-top:22px"><button class="b s" data-bghide>${S.bgHide?'Afficher le plan':'Masquer le plan'}</button>${S.ro||!(S.local||CAP.assets)?'':file('Remplacer')}</div>`;
 if(!S.ro)h+=S.confirm?.k==='bg'?`<p class="banner" style="margin-top:14px">Retirer le plan de ce niveau ? Le fichier sera supprimé ; vos pièces restent. <button class="b s" data-bgdel2 style="margin-left:6px;border-color:var(--acc);color:var(--acc-t)">Retirer</button></p>`:'<button class="del" data-bgdel>Retirer le plan</button>';
 return h}

export function newRoom(g){const id=uid('r'),n=roomsOf(S.lvl).length+1;S.sel=id;S.v={k:'room',id};S.tool='select';
 commit('Pièce créée',()=>put('rooms',{id,lvl:S.lvl,...neuve(S.lvl),n:'Pièce '+n,type:'autre',...newCond(),notes:'',floor:'',ph:newPh(),...g}));$('#sheet').scrollTop=0;
 setTimeout(()=>{const i=$('#r-n');if(i){i.focus();i.select()}},60)}

/* ---------- Plan déposé sur la page (audit passe 4, Q38) ---------- */
let depot=null;// fichier déposé sur un niveau qui a déjà un plan : on demande avant de remplacer
const canDrop=()=>S.mode==='plan'&&S.ready&&!S.ro&&!S.phone&&!S.bgBusy&&(S.local||!!CAP.assets);
const hasFile=e=>[...(e.dataTransfer?.types||[])].includes('Files');
function dropZone(on){let z=$('#dropz');if(on&&!z){z=document.createElement('div');z.id='dropz';z.innerHTML='<p><b>Déposez votre plan ici</b><br>Image ou PDF</p>';$('#stage').append(z)}else if(!on&&z)z.remove()}
function dropPlan(f){
 if(!C.levels[S.lvl])addLevel(1);
 if(C.levels[S.lvl]?.bg){depot={f,lvl:S.lvl};openCalque();$('[data-depot="1"]')?.focus();return}
 openCalque();importBg(f)}
export function init(){
 document.addEventListener('dragover',e=>{if(e.defaultPrevented||!hasFile(e)||e.target.matches?.('input[type=file]'))return;
  const on=canDrop()&&!!e.target.closest?.('#stage');e.preventDefault();e.dataTransfer.dropEffect=on?'copy':'none';dropZone(on)});
 document.addEventListener('dragleave',e=>{if(!e.relatedTarget)dropZone(false)});
 // un fichier lâché à côté n'ouvre pas une autre page à la place de la maison
 document.addEventListener('drop',e=>{dropZone(false);if(e.defaultPrevented||!hasFile(e)||e.target.matches?.('input[type=file]'))return;e.preventDefault();
  const f=e.dataTransfer.files[0];if(f&&canDrop()&&e.target.closest?.('#stage'))dropPlan(f)});
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-depot]');if(!b||!depot)return;const f=depot.f;depot=null;if(b.dataset.depot==='1')importBg(f);else sheet()});
}
