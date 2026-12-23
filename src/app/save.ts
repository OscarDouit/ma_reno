// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { platform } from '../platform/platform';
import { renderAll, safeSheet } from './panels';
import { $, C, S } from './state';
import { V } from './vars';
import { mode } from '../account/session';
import { acted } from './hint';

V.DB=null;export const pend=new Map();V.flushing=false;
export function wq(path,data){if(S.local||!V.DB)return;pend.delete(path);pend.set(path,{data});svState(navigator.onLine===false&&mode&&mode.kind==='house'?'offline':'saving');if(!V.flushing)flush()}
/** Pastille d'enregistrement à côté du nom de la maison : où sont les données, et si tout est bien enregistré. */
const where=()=>mode&&mode.kind==='house'?'en ligne':'sur cet appareil';
const isEx=()=>mode&&mode.kind==='sample';
export function svState(st){const b=document.getElementById('svst');if(!b)return;
 if(S.ro){b.hidden=true;return}b.hidden=false;
 if(S.local&&!V.DB)st='off';b.dataset.st=st;b.toggleAttribute('data-ex',!!isEx());
 if(st==='ok'&&pend.size)st=V.flushing?'saving':'err';
 if((st==='ok'||pend.size)&&navigator.onLine===false&&mode&&mode.kind==='house')st='offline';b.dataset.st=st;const n=pend.size;
 const t=isEx()?{saving:'Exemple · rien n\'est gardé',ok:'Exemple · rien n\'est gardé',err:'Exemple · rien n\'est gardé',off:'Exemple',offline:'Exemple'}[st]:{saving:'Enregistrement…',ok:'Enregistré '+where(),err:'Non enregistré · réessayer',off:'Non enregistré',offline:'Hors ligne'+(n?' · '+n+' modification'+(n>1?'s':'')+' en attente':'')}[st];
 document.getElementById('svtxt').textContent=t;
 b.title=isEx()?"Maison d'exemple : essayez tout librement. Rien n'est gardé, et l'exemple repart de zéro à chaque visite.":st==='off'?"Aperçu hors ligne : les modifications ne sont pas gardées."
  :st==='offline'?"Pas de connexion internet. Vos modifications sont gardées sur cet appareil et partiront en ligne dès le retour de la connexion : ne fermez pas cet onglet d'ici là."
  :mode&&mode.kind==='house'?'Votre maison est enregistrée en ligne : vous la retrouvez sur tous vos appareils, et les personnes avec qui vous la partagez la voient.'
  :"Votre maison est enregistrée dans ce navigateur, sur cet appareil seulement. Elle n'est pas en ligne et personne d'autre ne la voit. Effacer les données du navigateur l'effacerait.";
 b.setAttribute('aria-label',t+'. '+b.title)}
const tell=(e,m)=>{if(!e.told)toast(m,false);e.told=true};
/** Envoie la file d'attente. Une modification n'en sort qu'une fois enregistrée, ou refusée par les droits : après toute
    autre erreur elle y reste, et la pastille propose de réessayer (audit passe 4, Q3). */
export async function flush(){if(V.flushing)return;V.flushing=true;let bad=false;const tried=new Set();
 for(;;){const it=[...pend].find(([,e])=>!tried.has(e));if(!it)break;const[path,e]=it,drop=()=>{if(pend.get(path)===e)pend.delete(path)};
  try{e.data===null?await V.DB.doc(path).delete():await V.DB.doc(path).set(e.data);drop()}
  catch(x){const c=x&&x.code;
   if(c==='unavailable'){if(navigator.onLine===false)svState('offline');await new Promise(r=>setTimeout(r,600+Math.random()*600));continue}
   if(c==='invalid_argument'){drop();
    if(mode&&mode.kind==='house'&&mode.role==='artisan')toast('En tant qu\'artisan, vous ne pouvez modifier que le planning',false);
    else{S.ro=true;toast("Vous n'avez pas les droits pour modifier cette maison",false);safeSheet()}
    continue}
   bad=true;tried.add(e);
   if(c==='session_expired'){tell(e,'Votre session a expiré : reconnectez-vous');break}
   tell(e,c==='walls_missing'?(path.startsWith('items/')?'Mise à jour de la base nécessaire pour les escaliers (migration 0005)':'Mise à jour de la base nécessaire pour les murs (migration 0003)')
    :c==='quota_exceeded'?'Espace de stockage plein : supprimez des éléments':"Une modification n'a pas pu être enregistrée")}}
 V.flushing=false;svState(bad?'err':'ok')}
V.ops=null;export const hist=[];
export const clone=o=>o?JSON.parse(JSON.stringify(o)):null;
// Artisan : seules les tâches s'écrivent (comme les règles Supabase, audit passe 2, N11)
const canW=col=>!S.ro||S.art&&col==='tasks';
export function put(col,o){if(!canW(col))return;const before=col==='meta'?C.meta:C[col][o.id];V.ops&&V.ops.push({col,id:o.id,before:clone(before)});
 if(col==='meta'){C.meta=o;wq('meta/house',o)}else{C[col][o.id]=o;wq(col+'/'+o.id,o)}}
export function del(col,id){if(!canW(col))return;const before=C[col][id];if(!before)return;V.ops&&V.ops.push({col,id,before:clone(before)});delete C[col][id];wq(col+'/'+id,null)}
export const redoSt=[];
export function commit(msg,fn){V.ops=[];fn();const did=V.ops.length;if(did){hist.push(V.ops);if(hist.length>80)hist.shift();redoSt.length=0}V.ops=null;renderAll();if(msg)toast(msg);if(did)acted()}
/** Rejoue une liste d'opérations à l'envers et rend l'opération inverse (pour Rétablir / Annuler). */
function revert(o){const inv=[];for(const op of o.slice().reverse()){
 const cur=op.col==='meta'?C.meta:C[op.col][op.id];inv.push({col:op.col,id:op.id,before:clone(cur)});
 if(op.col==='meta'){C.meta=op.before;wq('meta/house',op.before)}
 else if(op.before){C[op.col][op.id]=op.before;wq(op.col+'/'+op.id,op.before)}else{delete C[op.col][op.id];wq(op.col+'/'+op.id,null)}}
 return inv.reverse()}
function after(){if(S.v.k==='task'&&!C.tasks[S.v.id])S.v={k:'home'};renderAll();$('#toast').classList.remove('on')}
export function undo(){const o=hist.pop();if(!o)return;redoSt.push(revert(o));after()}
export function redo(){const o=redoSt.pop();if(!o)return;hist.push(revert(o));after()}
/** Boutons Annuler / Rétablir de l'en-tête (appelé à chaque rendu). */
export function histUi(){const h=document.getElementById('hist');if(!h)return;h.hidden=!!S.ro&&!S.art||!S.ready;
 document.getElementById('hundo').disabled=!hist.length;document.getElementById('hredo').disabled=!redoSt.length}
V.tt=undefined;const TOAST_MS=9000;
/** Message d'action : 9 s, en pause tant que la souris ou le clavier est dessus. */
export function toast(m,u=true){$('#tmsg').textContent=m;$('#undo').hidden=!u;$('#toast').classList.add('on');V.tAt=Date.now();placeToast();armToast()}
/** Place le message au-dessus de la barre d'outils (et de toute sous-barre ouverte), centré sur la zone de travail ;
    sur les pages pleine largeur, en bas à droite (audit passe 2, N6). Téléphone et tablette en portrait : règles CSS. */
export function placeToast(){const t=$('#toast');if(!t.classList.contains('on'))return;t.style.left=t.style.bottom=t.style.right=t.style.top=t.style.maxWidth='';t.classList.remove('wtoast');
 if(S.phone||innerWidth<861)return;const st=$('#stage').getBoundingClientRect();
 if(!st.width||document.querySelector('.app.wide')){t.classList.add('wtoast');return}
 // zone de plan étroite (< 600 px) : le message passe en haut, sous les barres, pour ne pas couvrir la pièce tracée (audit passe 3, P16)
 if(st.width<600){let y=st.top+12;for(const e of document.querySelectorAll('#tools .tz-top,#tools .pleg')){const r=e.getBoundingClientRect();if(r.height&&r.bottom<st.top+st.height*.4)y=Math.max(y,r.bottom)}
  t.style.maxWidth=Math.min(440,st.width-32)+'px';t.style.left=(st.left+st.width/2)+'px';t.style.top=Math.round(y+10)+'px';t.style.bottom='auto';return}
 let top=st.bottom-14;for(const e of document.querySelectorAll('#tools .tz-dock .grp,#tools .tz-okp,#tools .scrub,#tools .okp,#hint>*')){const r=e.getBoundingClientRect();if(r.width&&r.height&&r.top>st.top+st.height*.4&&getComputedStyle(e).visibility!=='hidden')top=Math.min(top,r.top)}
 t.style.maxWidth=Math.min(440,st.width-32)+'px';t.style.left=(st.left+st.width/2)+'px';t.style.bottom=Math.round(innerHeight-top+10)+'px'}
function armToast(){clearTimeout(V.tt);V.tt=setTimeout(()=>{const t=$('#toast');if(t.matches(':hover,:focus-within'))return armToast();t.classList.remove('on')},TOAST_MS)}

V.pendingSnap=null,V.rq=0;
export function schedule(){if(V.rq)return;V.rq=requestAnimationFrame(()=>{V.rq=0;renderAll()})}
export async function connect(){
 let tm;const timeout=new Promise(r=>tm=setTimeout(()=>r('timeout'),12000));
 let db=null;try{db=await Promise.race([platform.use('db'),timeout])}catch(e){db=null}
 clearTimeout(tm);
 if(!db||db==='timeout'){S.local=true;S.ready=true;renderAll();svState('off');return}
 V.DB=db;svState('ok');const got={levels:0,rooms:0,tasks:0,openings:0,elec:0,circuits:0,plomb:0,walls:0,items:0,meta:0};
 const warn=setTimeout(()=>{if(!S.ready){S.ready=true;S.slow=true;renderAll()}},10000);
 const done=k=>{got[k]=1;if(!S.ready&&Object.values(got).every(Boolean)){S.ready=true;clearTimeout(warn);if(mode&&mode.kind==='sample'&&!Object.keys(C.levels).length){import('./nav').then(n=>{n.loadSample();hist.length=0;$('#toast').classList.remove('on');renderAll()})}renderAll();svState('ok')}else if(S.ready)schedule()};
 for(const k of['levels','rooms','tasks','openings','elec','circuits','plomb','walls','items'])V.DB.collection(k).onSnapshot(s=>{
  if(V.drag&&k==='rooms'){V.pendingSnap=s;return}
  C[k]={};for(const d of s.docs){const o=d.data();if(o)C[k][d.id]={...o,id:d.id}}
  if(!s.metadata.fromCache){S.slow=false;done(k)}else if(S.ready)schedule()},()=>{S.slow=true;done(k)});
 V.DB.doc('meta/house').onSnapshot(s=>{C.meta=s.exists?{...s.data()}:null;if(!s.metadata.fromCache)done('meta');else if(S.ready)schedule()},()=>done('meta'));
}

export function init(){
$('#undo').onclick=undo;$('#hundo').onclick=undo;$('#hredo').onclick=redo;
$('#svst').onclick=e=>{e.stopPropagation();svPop()};
addEventListener('online',()=>{if(pend.size)flush();svState('ok')});addEventListener('offline',()=>svState('offline'));
document.addEventListener('click',e=>{const p=document.getElementById('svpop');if(p&&!e.target.closest('#svpop'))p.remove()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const p=document.getElementById('svpop');if(p){e.preventDefault();e.stopPropagation();p.remove();$('#svst').focus()}}},true);
}

/** Fenêtre de la pastille : où sont les données, réessayer, télécharger une copie, se connecter. */
function svPop(){let p=document.getElementById('svpop');if(p){p.remove();return}
 const b=$('#svst'),st=b.dataset.st,loc=mode&&mode.kind==='local';
 p=document.createElement('div');p.id='svpop';p.className='svpop';p.setAttribute('role','dialog');p.setAttribute('aria-label','Enregistrement');
 // Le focus quitte la fenêtre : elle se ferme (audit passe 2, N19)
 p.addEventListener('focusout',e=>{const t=e.relatedTarget;if(t&&!p.contains(t)&&t.id!=='svst')p.remove()});
 p.innerHTML=`<p><b>${b.querySelector('#svtxt').textContent}</b></p><p>${b.title}</p>
 ${st==='err'?'<button class="b s p w" data-svretry>Réessayer maintenant</button>':''}
 ${isEx()?'<a class="b s p w" href="/">Créer ma maison</a>':`<button class="b s w" data-svdl>Télécharger une copie</button><p class="note">Un fichier avec le plan, les travaux et le budget (sans les photos), à garder en lieu sûr.${loc?' Il se rouvre depuis « Mes maisons › Nouvelle maison ».':''}</p>`}
 ${loc?'<button class="b s w" data-svacc>J\'ai un compte</button>':''}`;
 document.body.append(p);const r=b.getBoundingClientRect();p.style.top=(r.bottom+8)+'px';p.style.left=Math.max(8,Math.min(r.left,innerWidth-p.offsetWidth-8))+'px';
 p.querySelector('[data-svretry]')?.addEventListener('click',()=>{for(const e of pend.values())e.told=false;svState('saving');flush();p.remove()});
 p.querySelector('[data-svdl]')?.addEventListener('click',downloadCopy);
 p.querySelector('[data-svacc]')?.addEventListener('click',()=>{localStorage.removeItem('mareno.local');location.assign('/')});
 p.querySelector('button,a')?.focus()}
export function downloadCopy(){const name=(C.meta&&C.meta.name)||'Ma maison',data={};
 for(const k of['levels','rooms','tasks','openings','elec','circuits','plomb','walls','items'])data[k]=Object.values(C[k]);if(C.meta)data.meta=[{...C.meta,id:'house'}];
 const blob=new Blob([JSON.stringify({app:'ma-reno',v:1,name,saved:new Date().toISOString(),data},null,1)],{type:'application/json'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`${name.replace(/[\\/:*?"<>|]/g,'')} - copie Ma Reno ${new Date().toISOString().slice(0,10)}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
