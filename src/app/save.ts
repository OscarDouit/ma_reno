// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { bas } from './zoom';
import { platform } from '../platform/platform';
import { renderAll, safeSheet } from './panels';
import { $, C, S, brut, esc, eur, mm, ranger, vue, vues } from './state';
import { V } from './vars';
import { mode } from '../account/session';
import { acted } from './hint';
import { held, reveal } from './plan';
import { fusion, same } from './fusion';
import * as idb from '../platform/idb';
import { pause, storedId } from '../platform/supabase';
import { epurer } from '../platform/montants';
import { moe } from './droits';
import { lienSortie } from '../account/sortie';

V.DB=null;export const pend=new Map();V.flushing=false;
/* ---------- file d'attente ----------
   Chaque modification d'une maison en ligne est gardée sur l'appareil, rangée par maison et par compte, jusqu'à son
   enregistrement en base ; elle repart à la prochaine ouverture (audit passe 4, Q2).
   data : à enregistrer (null = supprimer) · base : version de la base dont on est parti · at : marque de cette saisie
   late : l'envoi n'est pas immédiat, l'autre a pu écrire entre-temps : on fusionne avec la base avant d'envoyer. */
const online=()=>mode&&mode.kind==='house';
const qkey=path=>`attente/${mode.house}/${mode.email}/${path}`;
const SEEN={};// dernière version de la base affichée, par collection
const seen=path=>{const[c,i]=cut(path);return SEEN[c]&&SEEN[c][i]||null},cut=path=>{const i=path.indexOf('/');return[path.slice(0,i),path.slice(i+1)]};
const saw=(path,d)=>{const[c,i]=cut(path);SEEN[c]=SEEN[c]||{};if(d)SEEN[c][i]=d;else delete SEEN[c][i]};
const keep=(path,e)=>{if(online())idb.put('docs',qkey(path),{data:e.data,base:e.base,at:e.at}).catch(()=>{V.noKeep=true})};
const forget=(path,e)=>{if(online())idb.removeIf('docs',qkey(path),x=>x.at===e.at).catch(()=>{})};
async function restore(){const pre=qkey('');for(const[k,x]of await idb.entries('docs',pre).catch(()=>[])){const path=k.slice(pre.length);let e=x;
 // artisan : une modification gardée avant la migration 0011 peut contenir les montants des autres (audit passe 4, Q42)
 if(mode.role==='artisan'&&path.startsWith('tasks/')){e=epurer(x,storedId());if(!same(e,x))idb.put('docs',k,e).catch(()=>{})}
 pend.set(path,{...e,late:true,back:true})}}
/** Ma version posée sur celle de la base ; un élément supprimé par l'autre mais modifié ici est gardé. */
const rebase=(path,e,srv)=>!e.data||!srv?e.data:fusion(cut(path)[0],e.base,e.data,srv).data;
let fly=null;// envoi en cours : { path, d : ce qui part, srv : ce que l'autre a écrit pendant ce temps }
/** Collection reçue de la base, avec par-dessus ce qui attend encore d'être envoyé. */
function overlay(k,docs){SEEN[k]=docs;const out={};for(const i in docs)out[i]=clone(docs[i]);
 for(const[path,e]of pend){const[c,i]=cut(path);if(c!==k)continue;const srv=docs[i]||null;
  if(online()&&srv&&!same(srv,e.base)){
   // envoi en cours : on montre la fusion, mais c'est `send` qui tranchera, une fois l'ordre des deux écritures connu
   if(fly&&fly.path===path){if(!same(srv,fly.d))fly.srv=srv;out[i]=clone(rebase(path,e,srv));if(!out[i])delete out[i];continue}
   e.data=rebase(path,e,srv);e.base=srv}
  if(e.data)out[i]=clone(e.data);else delete out[i]}
 return out}
export function wq(path,data){if(S.local||!V.DB)return;const p=pend.get(path),e={data:clone(data),base:p?p.base:seen(path),late:!!(V.stale||p&&p.late),at:Date.now().toString(36)+Math.random().toString(36).slice(2,8)};
 pend.delete(path);pend.set(path,e);keep(path,e);svState('saving');flush()}
/** Montre ce qui vient d'être enregistré, si la fusion y a ajouté le travail de l'autre. */
function show(path,d){const[c,i]=cut(path);if(V.drag&&c==='rooms')return;
 if(c==='meta'){if(same(C.meta,d))return;C.meta=clone(d)}
 else{if(same(brut(C[c][i]),d))return;if(d)C[c][i]=vue(clone(d));else delete C[c][i]}
 schedule()}
/** Envoie une modification, puis la retire de la file si rien ne l'a changée entre-temps. */
async function send(path,e){const ref=V.DB.doc(path),out=()=>{if(pend.get(path)===e)pend.delete(path)};
 // reprise à l'ouverture : un autre onglet a pu s'en charger, ou garder plus récent
 if(e.back){const x=await idb.get('docs',qkey(path)).catch(()=>e);if(!x)return out();if(x.at!==e.at)Object.assign(e,x);e.back=false}
 if(e.late&&ref.read){const srv=await ref.read();e.data=rebase(path,e,srv);e.base=srv}
 const d=e.data,f=fly={path,d,srv:null};let cur=d,want=d;
 try{if(d)await ref.set(d);else await ref.delete();
  // l'autre a écrit pendant l'envoi : la base dit qui est passé en dernier, et garde la main sur un même champ
  if(d&&f.srv&&ref.read){let o;do{o=f.srv;f.srv=null;cur=await ref.read().catch(()=>o)||d}while(f.srv);
   const last=same(cur,d);want=fusion(cut(path)[0],e.base,d,last?o:cur,last?'mien':'autre').data}
 }finally{fly=null}
 saw(path,cur);const now=pend.get(path);
 if(now===e&&same(want,cur)){out();forget(path,e);if(e.late||cur!==d)show(path,cur)}
 else if(now){now.data=now===e?want:rebase(path,{base:d,data:now.data},want);now.base=cur;keep(path,now)}}
/** Pastille d'enregistrement à côté du nom de la maison : où sont les données, et si tout est bien enregistré. */
const where=()=>mode&&mode.kind==='house'?'en ligne':'sur cet appareil';
const isEx=()=>mode&&mode.kind==='sample';
export function svState(st){const b=document.getElementById('svst');if(!b)return;
 if(S.ro&&!S.art&&!moe()){b.hidden=true;return}b.hidden=false;
 if(S.local&&!V.DB)st='off';b.dataset.st=st;b.toggleAttribute('data-ex',!!isEx());
 if(st==='ok'&&V.stale)st='sync';
 if(st==='ok'&&pend.size)st=V.flushing?'saving':'err';
 if(online()&&(navigator.onLine===false||V.cut&&(pend.size||V.stale)&&(st==='saving'||st==='sync')))st='offline';b.dataset.st=st;const n=pend.size;
 const t=isEx()?{saving:'Exemple · rien n\'est gardé',ok:'Exemple · rien n\'est gardé',err:'Exemple · rien n\'est gardé',off:'Exemple',offline:'Exemple'}[st]:{sync:'Actualisation…',saving:'Enregistrement…',ok:'Enregistré '+where(),err:'Non enregistré · réessayer',off:'Non enregistré',offline:S.phone&&n?n+' en attente':'Hors ligne'+(n?' · '+n+' modification'+(n>1?'s':'')+' en attente':V.stale&&day()&&!S.phone?' · données du '+day():'')}[st];
 document.getElementById('svtxt').textContent=t;
 b.title=isEx()?"Maison d'exemple : essayez tout librement. Rien n'est gardé, et l'exemple repart de zéro à chaque visite.":st==='off'?"Aperçu : les modifications ne sont pas gardées."
  :st==='offline'?"Pas de connexion internet. "+(V.stale&&day()?'Vous voyez les données du '+day()+'. ':'')+(V.noKeep?"Vos modifications partiront en ligne dès le retour de la connexion. Cet appareil n'a pas pu les garder : ne fermez pas cette page d'ici là.":"Vos modifications sont gardées sur cet appareil, même si vous fermez cette page. Elles partiront en ligne au retour de la connexion, ou à la prochaine ouverture de cette maison.")
  :st==='sync'?"Vous voyez la copie gardée sur cet appareil"+(day()?', données du '+day():'')+". Les dernières modifications arrivent."
  :st==='err'&&online()?"Une modification n'est pas encore en ligne. Elle est gardée sur cet appareil : vous pouvez réessayer maintenant."
  :mode&&mode.kind==='house'?'Votre maison est enregistrée en ligne : vous la retrouvez sur tous vos appareils, et les personnes avec qui vous la partagez la voient.'
  :"Votre maison est enregistrée dans ce navigateur, sur cet appareil seulement. Elle n'est pas en ligne et personne d'autre ne la voit. Effacer les données du navigateur l'effacerait.";
 b.setAttribute('aria-label',t+'. '+b.title)}
// Copie de l'appareil (maison en ligne) : date de la dernière mise à jour reçue de la base.
const DK=()=>'mareno-maj-'+mode.house;
const dated=()=>{if(online()&&S.ready&&!V.stale)try{localStorage.setItem(DK(),new Date().toISOString())}catch(_){}};
const day=()=>{try{const d=online()&&localStorage.getItem(DK());return d?new Date(d).toLocaleString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):''}catch(_){return''}};
const tell=(e,m)=>{if(!e.told)toast(m,false);e.told=true};
/** Envoie la file d'attente. Une modification n'en sort qu'une fois enregistrée, ou refusée par les droits : après toute
    autre erreur elle y reste, et la pastille propose de réessayer (audit passe 4, Q3). */
export async function flush(){if(V.flushing)return;V.flushing=true;let bad=false,wait=600;const tried=new Set();
 for(;;){const it=[...pend].find(([,e])=>!tried.has(e));if(!it)break;const[path,e]=it,drop=()=>{if(pend.get(path)===e)pend.delete(path);forget(path,e)};
  try{await send(path,e);V.cut=false;wait=600}
  catch(x){const c=x&&x.code;e.late=true;
   // sans réseau : on attend son retour, de plus en plus longtemps entre deux essais
   if(c==='unavailable'){V.cut=wait>600||navigator.onLine===false;svState('saving');await pause(wait+Math.random()*wait);wait=Math.min(wait*2,15000);continue}
   if(c==='invalid_argument'){drop();
    if(mode&&mode.kind==='house'&&mode.role==='artisan')toast(/confiée/.test(x.message)?'Paiement non enregistré : cette tâche ne vous est pas confiée. Demandez au propriétaire de vous la confier.':/existe plus/.test(x.message)?'Cette tâche vient d\'être supprimée par une autre personne : votre changement n\'est pas gardé.':'Votre rôle permet de changer l\'avancement des tâches et de noter vos dépenses. Pour le reste, demandez au propriétaire.',false);
    else if(moe())toast(/chiffrée/.test(x.message)?'Seul le propriétaire peut supprimer une tâche chiffrée ou confiée. La tâche reste en place.':'Votre rôle permet de modifier le calendrier. Pour le plan et les montants, demandez au propriétaire.',false);
    else{S.ro=true;toast("Vous pouvez consulter cette maison, pas la modifier. Demandez au propriétaire de changer votre rôle.",false);safeSheet()}
    continue}
   bad=true;tried.add(e);console.warn('enregistrement',c||'',x&&x.message||'');
   if(c==='session_expired'){tell(e,'Votre session a expiré : reconnectez-vous. Vos modifications sont gardées sur cet appareil.');break}
   tell(e,c==='walls_missing'?(path.startsWith('items/')?'Les escaliers et les poutres ne peuvent pas être enregistrés en ligne pour le moment. Ils sont gardés sur cet appareil. Le problème vient de Ma Réno, pas de vous.':'Les murs ne peuvent pas être enregistrés en ligne pour le moment. Ils sont gardés sur cet appareil. Le problème vient de Ma Réno, pas de vous.')
    :c==='quota_exceeded'?'Cet élément contient trop d\'informations pour être enregistré. Raccourcissez ses notes ou retirez des pièces jointes.':"Votre dernière modification n'est pas encore en ligne. Elle est gardée sur cet appareil : touchez « Non enregistré », en haut, pour la renvoyer.")}}
 V.flushing=false;svState(bad?'err':'ok')}
V.ops=null;export const hist=[];
export const clone=o=>o?JSON.parse(JSON.stringify(o)):null;
// Artisan et maître d'œuvre : seules les tâches s'écrivent (comme les règles Supabase, audit passe 2, N11)
const canW=col=>!S.ro||(S.art||moe())&&col==='tasks';
export function put(col,o){if(!canW(col))return;const before=col==='meta'?C.meta:brut(C[col][o.id]);o=ranger(col,o,same);V.ops&&V.ops.push({col,id:o.id,before:clone(before),after:clone(o)});
 if(col==='meta'){C.meta=o;wq('meta/house',o)}else{C[col][o.id]=vue(o);wq(col+'/'+o.id,o)}}
export function del(col,id){if(!canW(col))return;const before=brut(C[col][id]);if(!before)return;V.ops&&V.ops.push({col,id,before:clone(before),after:null});delete C[col][id];wq(col+'/'+id,null)}
export const redoSt=[];
/** Enregistre une action, annulable d'un bloc. Chaque entrée d'historique garde son nom (audit passe 4, Q11).
    g : appuis rapprochés du même geste (flèches), réunis en une seule entrée · label : nom si l'action n'a pas de message
    say(avant, après) : message calculé sur l'ensemble du groupe. */
export function commit(msg,fn,{g=null,label='',say=null}={}){V.ops=[];fn();V.apres?.(V.ops);const o=V.ops,did=o.length;V.ops=null;
 if(did){let h=hist[hist.length-1];const now=Date.now();
  // (si l'autre a écrit entre deux appuis, on ouvre une autre entrée : annuler ne doit pas défaire son travail)
  if(g&&h&&h.g===g&&now-h.at<800&&o.every(x=>h.every(z=>z.col!==x.col||z.id!==x.id||same(z.after,x.before)))){for(const x of o){const y=h.find(z=>z.col===x.col&&z.id===x.id);if(y)y.after=x.after;else h.push(x)}}
  else{hist.push(h=o);if(hist.length>80)hist.shift();redoSt.length=0}
  h.g=g;h.at=now;if(say)msg=say(h[0].before,h[0].after);h.msg=msg||label;
  // revenu au point de départ : rien à annuler
  if(g&&h.every(x=>same(x.before,x.after))){hist.pop();msg=''}
  else if(!msg){V.unnamed=h;queueMicrotask(()=>V.unnamed=null)}
  // un ancien message ne propose plus d'annuler autre chose que ce qu'il dit
  if(!msg&&!$('#undo').hidden)hideToast()}
 renderAll();if(msg)toast(msg+(did&&online()&&(navigator.onLine===false||V.cut)?' · gardé sur cet appareil, envoi au retour du réseau':''),did>0);if(did)acted()}
/** Message d'un déplacement aux flèches : « Pièce déplacée de 30 cm ». */
export const moved=n=>(a,b)=>{const P=o=>o.a||[o.x,o.y],[x,y]=P(a),[u,v]=P(b);return`${n} de ${mm(Math.hypot(u-x,v-y))}`};
const KIND={rooms:['Pièce','e'],tasks:['Tâche','e'],openings:['Ouverture','e'],elec:['Équipement',''],plomb:['Équipement',''],circuits:['Circuit',''],walls:['Mur',''],items:['Élément',''],levels:['Niveau','']};
/** Nom d'une entrée d'historique : son message sans les précisions, sinon ce qu'elle a changé. */
const titleOf=h=>{if(h.msg)return h.msg.split(' · ')[0];const o=h[0],k=KIND[o.col];return k?`${k[0]} ${o.before?o.after?'modifié':'supprimé':'ajouté'}${k[1]}`:'Réglage modifié'};
/** Prépare l'annulation d'une liste d'opérations, sans rien écrire : seuls les champs que cette action a changés
    reprennent leur valeur d'avant, et le travail de l'autre reste (audit passe 4, Q4).
    conf : ce que l'autre a changé au même endroit depuis · gone : éléments que l'autre a supprimés. */
function plan(o,choix){const now=new Map(),inv=[],conf=[],gone=[],multi=online();
 for(const op of o.slice().reverse()){const path=op.col+'/'+op.id;
  const cur=now.has(path)?now.get(path):clone(op.col==='meta'?C.meta:brut(C[op.col][op.id])),was=op.before||null,mine=op.after||null;let to=was;
  if(multi&&!same(cur,mine)){
   if(was&&mine&&!cur){gone.push(mine);continue}
   if(was&&mine){const f=fusion(op.col,mine,was,cur,choix);to=f.data;for(const c of f.conflits)conf.push({...c,col:op.col,doc:cur})}
   else if(!same(cur,was)){conf.push({col:op.col,doc:cur||mine});if(choix==='autre')to=cur}}
  if(same(cur,to))continue;
  inv.push({col:op.col,id:op.id,before:cur,after:to});now.set(path,to)}
 return{now,inv:inv.reverse(),conf,gone}}
function step(from,to,choix){const o=from[from.length-1];if(!o)return;const p=plan(o,choix||'mien');
 if(p.conf.length&&!choix)return askUndo(p.conf,from===hist,c=>{if(from[from.length-1]===o)step(from,to,c)});
 from.pop();for(const[path,d]of p.now){const[c,i]=cut(path);if(c==='meta')C.meta=clone(d);else if(d)C[c][i]=vue(clone(d));else delete C[c][i];wq(path,d)}
 for(const L of[hist,redoSt])if(L.length)L[L.length-1].at=0;// la suite ne se regroupe pas avec ce qui précède
 const told=p.inv.length&&!p.gone.length;if(p.inv.length){p.inv.msg=titleOf(o);to.push(p.inv)}held(()=>after(told));reveal(p.inv.filter(x=>x.col==='rooms').map(x=>x.after));
 if(told)toast(`${from===hist?'Annulé':'Rétabli'} : ${p.inv.msg}`,from===hist?'redo':true);
 if(p.gone.length)toast(`« ${nameOf(p.gone[0])} » a été supprimé entre-temps par une autre personne : il n\'y a plus rien à annuler ici.`,false)}
const nameOf=d=>d&&(d.t||d.n||d.name)||'Cet élément';
const FIELD={tasks:{t:'le nom',b:'le budget prévu',s:'le montant payé',a:"l'artisan",d:'la date de début',w:'la durée',st:"l'état",pay:'les paiements',dv:'les devis',rooms:'les pièces',lot:'le corps de métier',notes:'les notes'},
 rooms:{x:'la forme ou la position',n:'le nom',type:'le type',notes:'les notes',cond:"l'état actuel"},openings:{x:'la position',w:'la largeur',h:'la hauteur',notes:'les notes'},meta:{name:'le nom',env:"l'enveloppe",marge:'la marge'}};
const say=(c,k,v)=>v==null||v===''?'vide':c==='tasks'&&(k==='b'||k==='s')||k==='env'?eur(v):typeof v==='number'&&c==='tasks'&&k==='w'?v+' semaine'+(v>1?'s':''):typeof v==='string'&&['t','n','a','name'].includes(k)?`« ${v} »`:null;
/** L'autre a changé la même chose depuis : on demande avant de défaire son changement. */
function askUndo(conf,und,go){document.getElementById('undoask')?.remove();const back=document.activeElement,k=conf[0],what=k.champ&&(FIELD[k.col]||{})[k.champ],a=k.champ&&say(k.col,k.champ,k.autre),b=k.champ&&say(k.col,k.champ,k.mien),n=conf.length-1;
 const p=document.createElement('div');p.id='undoask';p.className='undoask';p.setAttribute('role','dialog');p.setAttribute('aria-labelledby','ua-t');p.setAttribute('aria-describedby','ua-d');
 p.innerHTML=`<h3 id="ua-t">${und?'Annuler':'Rétablir'} malgré un changement plus récent ?</h3>
 <p id="ua-d">Quelqu’un a modifié ${what?`${esc(what)} de `:''}<b>« ${esc(nameOf(k.doc))} »</b> après vous.${a&&b?` Valeur actuelle : <b>${esc(a)}</b>. La vôtre remettrait : <b>${esc(b)}</b>.`:''}${n?` ${n} autre${n>1?'s':''} changement${n>1?'s':''} de sa part ${n>1?'sont aussi concernés':'est aussi concerné'}.`:''}</p>
 <div><button type="button" class="b p" data-undokeep>Garder son changement</button><button type="button" class="b" data-undoforce>${und?'Annuler':'Rétablir'} quand même</button></div>`;
 const close=()=>{p.remove();removeEventListener('keydown',key,true);back?.isConnected&&back.focus?.()};
 const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}
  else if((e.ctrlKey||e.metaKey)&&/^[yz]$/i.test(e.key)){e.preventDefault();e.stopPropagation()}};
 addEventListener('keydown',key,true);
 p.querySelector('[data-undokeep]').onclick=()=>{close();go('autre')};p.querySelector('[data-undoforce]').onclick=()=>{close();go('mien')};
 document.body.append(p);p.querySelector('[data-undokeep]').focus()}
function after(told){if(S.v.k==='task'&&!C.tasks[S.v.id])S.v={k:'home'};renderAll();if(!told)hideToast()}
export function undo(){step(hist,redoSt)}
export function redo(){step(redoSt,hist)}
/** Boutons Annuler / Rétablir de l'en-tête (appelé à chaque rendu). */
export function histUi(){const h=document.getElementById('hist');if(!h)return;h.hidden=!!S.ro&&!S.art&&!moe()||!S.ready;const a=document.activeElement;
 for(const[id,L,n,k]of[['hundo',hist,'Annuler','Ctrl+Z'],['hredo',redoSt,'Rétablir','Ctrl+Y']]){const b=document.getElementById(id),t=L.length?`${n} : ${titleOf(L[L.length-1])}`:n;b.disabled=!L.length;b.title=`${t} (${k})`;b.setAttribute('aria-label',t)}
 if(a&&h.contains(a)&&a.disabled)toHist()}
/** Le bouton qui avait le focus disparaît ou s'éteint : le focus passe à « Annuler » ou « Rétablir », sinon au plan. */
function toHist(){(h=>h||$('#plan'))(document.querySelector('#hist:not([hidden]) button:enabled')).focus({preventScroll:true})}
export function hideToast(){const had=$('#toast').contains(document.activeElement);$('#toast').classList.remove('on');if(had)toHist()}
V.tt=undefined;const TOAST_MS=9000;
/** Message d'action : 9 s, en pause tant que la souris ou le clavier est dessus.
    u : true = bouton « Annuler », 'redo' = bouton « Rétablir », false = aucun. Le bouton est lié à l'entrée d'historique du moment. */
export function toast(m,u:any=true){const b=$('#undo'),had=document.activeElement===b;if(u===true&&V.unnamed)V.unnamed.msg=m;
 V.tFor=u?(u==='redo'?redoSt:hist).at(-1):null;V.tRedo=u==='redo';$('#tmsg').textContent=m;b.textContent=V.tRedo?'Rétablir':'Annuler';b.hidden=!V.tFor;if(had&&b.hidden)toHist();$('#toast').classList.add('on');V.tAt=Date.now();placeToast();armToast()}
/** Place le message au-dessus de la barre d'outils (et de toute sous-barre ouverte), centré sur la zone de travail ;
    sur les pages pleine largeur, en bas à droite (audit passe 2, N6). Téléphone et tablette en portrait : règles CSS. */
export function placeToast(){const t=$('#toast');if(!t.classList.contains('on'))return;t.style.left=t.style.bottom=t.style.right=t.style.top=t.style.maxWidth='';t.classList.remove('wtoast');
 if(S.phone||innerWidth<861||bas())return;const st=$('#stage').getBoundingClientRect();
 if(!st.width||document.querySelector('.app.wide')){t.classList.add('wtoast');return}
 // zone de plan étroite (< 600 px) : le message passe en haut, sous les barres, pour ne pas couvrir la pièce tracée (audit passe 3, P16)
 if(st.width<600){let y=st.top+12;for(const e of document.querySelectorAll('#tools .tz-top,#tools .pleg')){const r=e.getBoundingClientRect();if(r.height&&r.bottom<st.top+st.height*.4)y=Math.max(y,r.bottom)}
  t.style.maxWidth=Math.min(440,st.width-32)+'px';t.style.left=(st.left+st.width/2)+'px';t.style.top=Math.round(y+10)+'px';t.style.bottom='auto';return}
 let top=st.bottom-14;for(const e of document.querySelectorAll('#tools .tz-dock .grp,#tools .tz-okp,#tools .scrub,#tools .okp,#hint>*')){const r=e.getBoundingClientRect();if(r.width&&r.height&&r.top>st.top+st.height*.4&&getComputedStyle(e).visibility!=='hidden')top=Math.min(top,r.top)}
 // toiture : à gauche de la vignette 3D
 const vi=document.querySelector('.t3:not(.t3mort,.t3g) #toit3,.t3g #plan'),W=vi?vi.getBoundingClientRect().left-st.left:st.width;
 t.style.maxWidth=Math.min(440,W-32)+'px';t.style.left=(st.left+W/2)+'px';t.style.bottom=Math.round(innerHeight-top+10)+'px'}
function armToast(){clearTimeout(V.tt);V.tt=setTimeout(()=>{const t=$('#toast');if(t.matches(':hover,:focus-within'))return armToast();t.classList.remove('on')},TOAST_MS)}

V.pendingSnap=null,V.rq=0;
export function schedule(){if(V.rq)return;V.rq=requestAnimationFrame(()=>{V.rq=0;renderAll()})}
export async function connect(){
 let tm;const timeout=new Promise(r=>tm=setTimeout(()=>r('timeout'),12000));
 let db=null;try{db=await Promise.race([platform.use('db'),timeout])}catch(e){db=null}
 clearTimeout(tm);
 if(!db||db==='timeout'){S.local=true;S.ready=true;renderAll();svState('off');return}
 V.DB=db;if(online())await restore();svState('ok');const got={levels:0,rooms:0,tasks:0,openings:0,elec:0,circuits:0,plomb:0,walls:0,items:0,meta:0};
 const warn=setTimeout(()=>{if(!S.ready){S.ready=true;S.slow=true;renderAll()}},10000);
 const have={},all=o=>Object.keys(got).every(k=>o[k]);
 // Copie complète sur l'appareil : on l'affiche tout de suite, avec sa date, puis la base l'actualise (audit passe 4, Q9)
 const copy=k=>{have[k]=1;if(S.ready){schedule();return}if(!all(have))return;
  S.ready=true;V.stale=true;clearTimeout(warn);renderAll();svState('ok');
  if(navigator.onLine===false&&day())toast('Hors ligne : vous voyez les données du '+day()+'. Vos modifications partiront au retour du réseau.',false)};
 // Lecture refusée ou session expirée : la copie reste affichée comme telle
 const fail=k=>{S.slow=true;if(have[k]&&S.ready)schedule();else done(k)};
 const done=(k,idem)=>{got[k]=1;if(V.stale&&all(got)){V.stale=false;V.cut=false;dated();svState('ok')}if(!S.ready&&Object.values(got).every(Boolean)){S.ready=true;clearTimeout(warn);if(mode&&mode.kind==='sample'&&!Object.keys(C.levels).length){import('./nav').then(n=>{n.loadSample();hist.length=0;$('#toast').classList.remove('on');renderAll()})}renderAll();dated();svState('ok')}else if(S.ready&&!idem)schedule()};
 for(const k of['levels','rooms','tasks','openings','elec','circuits','plomb','walls','items'])V.DB.collection(k).onSnapshot(s=>{
  const docs={};for(const d of s.docs){const o=d.data();if(o)docs[d.id]={...o,id:d.id}}
  const all=overlay(k,docs);
  if(V.drag&&k==='rooms'){V.pendingSnap={docs:Object.values(all).map(o=>({id:o.id,data:()=>o}))};return}
  const idem=S.ready&&Object.keys(all).length===Object.keys(C[k]).length&&Object.keys(all).every(i=>same(brut(C[k][i]),all[i]));C[k]=vues(k,all);
  // la connexion n'est plus lente quand tout est arrivé, pas dès la première réponse : une tâche demandée par un lien est encore attendue
  if(!s.metadata.fromCache){got[k]=1;if(Object.values(got).every(Boolean))S.slow=false;done(k,idem)}else copy(k)},()=>fail(k));
 V.DB.doc('meta/house').onSnapshot(s=>{const m=overlay('meta',s.exists?{house:{...s.data()}}:{}).house||null,idem=S.ready&&same(C.meta,m);C.meta=m;if(!s.metadata.fromCache)done('meta',idem);else copy('meta')},()=>fail('meta'));
 if(pend.size)flush();
}

export function init(){
$('#undo').onclick=()=>{const o=V.tFor;if(o&&V.tRedo&&redoSt.at(-1)===o)redo();else if(o&&!V.tRedo&&hist.at(-1)===o)undo();else hideToast()};$('#hundo').onclick=undo;$('#hredo').onclick=redo;
$('#svst').onclick=e=>{e.stopPropagation();svPop()};
addEventListener('online',()=>{V.cut=false;if(pend.size)flush();svState('ok')});addEventListener('offline',()=>{dated();svState('offline')});addEventListener('mareno-session',()=>{if(pend.size)flush()});
// date de la copie : dernier moment où la page était à jour
document.addEventListener('visibilitychange',()=>{if(document.hidden&&navigator.onLine!==false)dated()});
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
 ${isEx()?lienSortie('b s p w'):`<button class="b s w" data-svdl>Télécharger une copie</button><p class="note">Un fichier avec le plan, les travaux et le budget (sans les photos), à garder en lieu sûr.${loc?' Il se rouvre depuis « Mes maisons › Nouvelle maison ».':''}</p>`}
 ${loc?'<button class="b s w" data-svacc>J\'ai un compte</button>':''}`;
 document.body.append(p);const r=b.getBoundingClientRect();p.style.top=(r.bottom+8)+'px';p.style.left=Math.max(8,Math.min(r.left,innerWidth-p.offsetWidth-8))+'px';
 p.querySelector('[data-svretry]')?.addEventListener('click',()=>{for(const e of pend.values())e.told=false;svState('saving');flush();p.remove()});
 p.querySelector('[data-svdl]')?.addEventListener('click',downloadCopy);
 p.querySelector('[data-svacc]')?.addEventListener('click',()=>{localStorage.removeItem('mareno.local');location.assign('/')});
 p.querySelector('button,a')?.focus()}
export function downloadCopy(){const name=(C.meta&&C.meta.name)||'Ma maison',data={};
 for(const k of['levels','rooms','tasks','openings','elec','circuits','plomb','walls','items'])data[k]=Object.values(C[k]).map(brut);if(C.meta)data.meta=[{...C.meta,id:'house'}];
 const blob=new Blob([JSON.stringify({app:'ma-reno',v:1,name,saved:new Date().toISOString(),data},null,1)],{type:'application/json'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`${name.replace(/[\\/:*?"<>|]/g,'')} - copie Ma Reno ${new Date().toISOString().slice(0,10)}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
