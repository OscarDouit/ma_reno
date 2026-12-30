// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { isWide } from './wide';
import { defileur, enHaut, poignee } from './zoom';
import { hideSteps } from './steps';
import { mode } from '../account/session';
import { delOp, keepAsDemol, newPh } from './phase';
import { delAnnots } from './guides';
import { delMulti } from './select';
import { applyCal, detect, importBg, newRoom, openCalque, setLayer } from './calque';
import { CT, EK, autoCirc, autoGroups, cMax, cPts, cdevs, devPos, devs, circs, grpType, isPoint, newCircuit, phaseMap, suggest } from './elec';
import { OK, opGeo, opens, pushLeft, setDist, tailler } from './openings';
import { pl, renderAll, sheet } from './panels';
import { busy, navCur } from './loader';
import { drawPlan, fitPlan, held, onPlan, panBy, zoomAt } from './plan';
import { DC, NET, PK, PL, pPos, pdevs } from './plomb';
import { GRID, LOTS, NXT, TODAY, TYPES } from './ref';
import { clone, commit, del, moved, put, toast, undo, redo, wq } from './save';
import { moe } from './droits';
import { build3, selectRoom } from './scene3d';
import { $, BLOBS, C, CAP, DEFMETA, S, fu, fromU, eur, levels, meta, pd, r3, roomsOf, uid, ymd } from './state';
import { followOpens, followTxt, putFollow, putWalls } from './follow';
import { addLevel, delLevel, toolsUI } from './tools';
import { delWall, endChain } from './walls';
import { delItem, moveItem, rotItem, selItem } from './items';
import { delRoom } from './rooms';
import { facLoops, loopNear, putShell, shellBelow, shellRect, shellRooms } from './shell';
import { isAttic } from './roof';
import { base, moveLodged } from './forme';
import { fitNet, netDims, neuve, shellOf, solDroit } from './thick';
import { newClash, openRule, whyNot } from './rules';
import { ROOM_LEN, askLen, refuse } from './saisie';
import { V } from './vars';
import { restDue } from './pay';
import { changer } from './decalage';
import { repartirDuHaut, reprendre, reprendreOnglet } from './retour-bureau';
import { enToiture, exitRoof, roofFrom } from './roofui';
import { revenirAuDossier } from './retour-dossier';
import { ouvrirRaccourcis } from './raccourcis';
import { suivreNiveau } from './scene3d';
import { remonter } from './retour-bureau';
import { tacheDOu } from './relier';
import { PAGES_ENTIERES, section } from './adresse';
import { ongletDeVue, retenirVue, vueDe } from './onglets';
import { renommer } from './hmenu';
import { estTravaux, fermer, pageDe, saisir } from './travaux';

export const VIEWS={chantier:{mode:'plan',v:'chantier'},plan:{mode:'plan',v:'home'},maison:{mode:'3d',v:'home'},planning:{mode:'3d',v:'planning'},artisans:{mode:'3d',v:'artisans'},budget:{mode:'3d',v:'budget'},dossier:{mode:'plan',v:'dossier'}};
/** Retire une ouverture ; à démolir, sa fiche reste ouverte pour proposer la tâche. */
function oterOp(o){if(keepAsDemol(o)){S.selO=o.id;S.v={k:'open',id:o.id}}else{S.selO=null;S.v={k:'home'}}commit(...delOp(o))}
/** Hauteur rendue au retour sur un écran déjà lu (audit passe 5, NO10). Au téléphone, voir retour.ts. */
const rendre=()=>{if(S.phone)$('#sheet').scrollTop=0;else reprendre(S.v)};
/** Ouvre un onglet, là où on l'avait laissé. `encore` : c'est déjà l'onglet courant ; il revient à sa vue d'ensemble, en haut (audit passe 5, NO14). */
export function go(name,encore=false){
 S.confirm=null;enHaut();
 // Le message de l'écran précédent ne suit pas l'utilisateur dans un autre onglet (audit passe 2, N6).
 if(Date.now()-(V.tAt||0)>400)$('#toast').classList.remove('on');
 if(name==='gloss'){document.getElementById('tippop')?.remove();S.v={k:'gloss',from:S.v.k==='gloss'?S.v.from:{...S.v}};sheet();$('#sheet').scrollTop=0;return}
 if(name==='fiche'){exitRoof();S.mode='plan';S.sec='plan';S.layer='archi';S.v={k:'fiche'};renderAll();$('#sheet').scrollTop=0;return}
 exitRoof();if(encore){S.sel=S.selO=S.selW=S.selD=null;if(name==='plan')S.layer='archi'}
 const t=VIEWS[name]||VIEWS.plan,was=S.mode;S.sec=VIEWS[name]?name:'plan';retenirVue(S.sec);S.mode=estTravaux({k:name})?S.mode:t.mode;S.v={k:t.v};if(S.phone&&t.v!=='home')S.mode='plan';suivreNiveau(was);S.cal=[];S.tool='select';endChain();V.mt=V.ct=V.sc=null;S.lvlOpen=S.dispOpen=false;S.tmenu=null;
 if(t.v==='home'&&S.sel&&C.rooms[S.sel])S.v={k:'room',id:S.sel};
 if(S.phone)$('#sheet').scrollTop=0;else encore?repartirDuHaut(S.v):reprendreOnglet(S.v);
 if(was!==S.mode&&S.mode==='3d'){navCur(name);busy('Construction de la maison en 3D…',()=>{renderAll(true);if(S.phone)$('#sheet').scrollTop=0});return}
 renderAll()}
/** Onglet de l'en-tête : la vue où on l'avait laissé, avec les pièces plutôt qu'un réseau ; déjà ouvert, sa vue d'ensemble. */
export function ouvrirOnglet(o){const s=section();if(ongletDeVue(s)===o)go(s,true);else{if(o==='maison'){S.layer='archi';S.selD=null}go(vueDe(o))}}
/** Plans en PDF, d'où que l'on vienne et quel que soit le calque resté ouvert (audit passe 5, NO2). */
export function ouvrirPdf(){exitRoof();go('plan');S.v={k:'print'};sheet();$('#sheet').scrollTop=0}
export function backTo(){const v=S.v;S.confirm=null;
 if(enToiture()){const f=roofFrom();exitRoof();S.v={k:'home'};if(f==='dossier'){go('dossier');sheet();reprendre(S.v);revenirAuDossier()}else{renderAll();rendre()}return}
 if(v.k==='site'&&v.from?.k==='dossier'){S.v={k:'dossier'};renderAll();sheet();reprendre(S.v);revenirAuDossier();return}
 if(v.k==='site'){S.v={k:'print'};sheet();rendre();return}
 if(v.k==='board'){S.v={k:'planning'};sheet();rendre();return}
 if(v.k==='wfcfg'){S.v=v.from&&v.from.k!=='wfcfg'?v.from:{k:'planning'};sheet();rendre();return}
 if(v.k==='gloss'){S.v=v.from&&v.from.k!=='gloss'?v.from:{k:'home'};renderAll();rendre();return}
 if(v.k==='qty'){S.v=v.from&&v.from.k!=='qty'?v.from:{k:'home'};renderAll();rendre();return}
 if(NET()&&S.mode==='plan'){S.v={k:V.res&&v.k!=='reseau'?'reseau':'home'};S.selD=null;renderAll();rendre();return}
 if(S.mode==='3d'&&['dev','circ','net3'].includes(v.k)){S.v={k:'home'};S.selD=null;renderAll();rendre();return}
 if(v.k==='annot'||v.k==='multi'){S.v={k:'home'};S.multi=null;S.mpick=false;drawPlan();sheet();rendre();return}
 if(v.k==='wall'||v.k==='item'||v.k==='side'){S.v={k:'home'};S.selW=null;drawPlan();sheet();rendre();return}
 if(v.k==='open'){S.v={k:'home'};S.selO=null;drawPlan();sheet();rendre();return}
 if(v.k==='calque'){S.v={k:'home'};S.cal=[];if(S.tool==='cal'||S.tool==='bg')S.tool='select';renderAll();rendre();return}
 // pièce ouverte depuis une tâche : retour à la tâche, telle qu'on l'a laissée (audit passe 5, NO7)
 {const t=tacheDOu();if(t){if(!remonter(`|task|${t.id}`)){S.sel=null;S.sec='planning';S.v={k:'task',id:t.id,from:{k:'planning'}};renderAll();rendre()}return}}
 if(v.k==='artisan'&&!S.phone){S.v={k:'artisans'};reprendre(S.v);sheet();document.querySelector(`#sc [data-artisan="${CSS.escape(v.id)}"]`)?.focus({preventScroll:true});return}
 if(v.k==='task'&&!S.phone&&(!v.from||v.from.k==='task'))v.from={k:'chantier'};
 if(v.k==='task'&&v.from&&v.from.k!=='task'&&(v.from.k!=='room'||C.rooms[v.from.id])){S.v=v.from;
  // retour à l'écran d'origine : même hauteur, et le focus sur la tâche quittée (audit passe 4, Q17)
  if(!S.phone){reprendre(S.v);sheet();document.querySelector(`#sc [data-task="${CSS.escape(v.id)}"]`)?.focus({preventScroll:true});return}}
 else{S.v={k:'home'};if(v.k==='room'){S.sel=null;S.mode==='3d'?build3():drawPlan()}}
 sheet();rendre()}

/** Change l'état d'une tâche, et rien d'autre : finir un travail n'est pas le régler (audit passe 4, Q7). */
export function setSt(id,st){const t=C.tasks[id];if(!t||t.st===st)return;const r=st==='done'&&!S.ro?restDue(t):0;V.justDone=st==='done'?id:null;commit(r?`Tâche terminée · reste ${eur(r)} à régler`:'État mis à jour',()=>put('tasks',{...t,st}))}
export function loadSample(){
 const L=[['l0','Sous-sol',2.2,0,false],['l1','Rez-de-chaussée',2.6,1,true],['l2','Étage',2.5,2,false],['l3','Combles',2,3,false]];
 const R=[['r-cave','l0','Cave','cave',0,0,5,7.5,'renover'],['r-chauff','l0','Chaufferie','buanderie',5,0,4,7.5,'renover'],
  ['r-sejour','l1','Séjour','sejour',0,0,5,4.5,'renover'],['r-cuisine','l1','Cuisine','cuisine',5,0,4,3.5,'renover'],['r-entree','l1','Entrée','entree',5,3.5,1.75,4,'renover'],
  ['r-esc0','l1','Escalier','escalier',6.75,3.5,2.25,2,'rafraichir'],['r-wc','l1','WC','wc',6.75,5.5,2.25,2,'renover'],['r-bureau','l1','Bureau','bureau',0,4.5,5,3,'renover'],['r-terr','l1','Terrasse','exterieur',0,7.5,5,2.5,'rafraichir'],
  ['r-ch1','l2','Chambre 1','chambre',0,0,4.5,4,'renover'],['r-ch2','l2','Chambre 2','chambre',4.5,0,4.5,4,'renover'],['r-sdb','l2','Salle de bain','sdb',0,4,3.5,3.5,'renover'],
  ['r-palier','l2','Palier','entree',3.5,4,3.25,3.5,'rafraichir'],['r-esc1','l2','Escalier','escalier',6.75,4,2.25,1.5,'rafraichir'],['r-wc2','l2','WC','wc',6.75,5.5,2.25,2,'renover'],
  ['r-ch3','l3','Chambre sous combles','combles',1,1,7,5.5,'renover']];
 const T=[['Démolition des cloisons et dépose des sols','demol',['r-sejour','r-bureau'],'2026-09-07',3,4500,4500,'done','Nous-mêmes + benne'],
  ['Réfection de la toiture','toit',['r-ch3'],'2026-09-21',4,18000,18000,'done','Couverture Martin'],
  ['Fenêtres double vitrage RDC','menu',['r-sejour','r-cuisine','r-bureau'],'2026-10-19',2,6800,6800,'done','Menuiserie Bodin'],
  ['Remplacement du tableau électrique','elec',['r-entree'],'2026-11-02',1,2200,2200,'done','Élec Moreau'],
  ['Électricité RDC (mise aux normes)','elec',['r-sejour','r-cuisine','r-entree','r-bureau','r-wc'],'2026-11-09',4,6200,4100,'doing','Élec Moreau'],
  ['Plomberie cuisine, WC et chaufferie','plomb',['r-cuisine','r-wc','r-chauff'],'2026-11-23',3,4200,1800,'doing','Plomberie Garnier'],
  ['Isolation des murs RDC','iso',['r-sejour','r-bureau','r-cuisine'],'2026-12-07',4,7600,2000,'doing',"Isol'Habitat"],
  ['Pompe à chaleur et radiateurs','chauf',['r-chauff'],'2027-01-04',2,12500,0,'todo','Thermique Dubois'],
  ['Électricité étage','elec',['r-ch1','r-ch2','r-sdb','r-palier','r-wc2'],'2027-01-11',3,5400,0,'todo','Élec Moreau'],
  ['Salle de bain complète','plomb',['r-sdb'],'2027-01-25',4,11000,0,'todo','Plomberie Garnier'],
  ['Isolation des rampants','iso',['r-ch3'],'2027-02-01',2,5200,0,'todo',"Isol'Habitat"],
  ['Placo et bandes','iso',['r-sejour','r-bureau','r-entree'],'2027-02-15',4,6500,0,'todo',"Isol'Habitat"],
  ["Rénovation de l'escalier",'sol',['r-esc0','r-esc1'],'2027-03-08',1,2400,0,'todo','Nous-mêmes'],
  ['Parquet chêne','sol',['r-sejour','r-ch1','r-ch2','r-ch3'],'2027-03-15',3,7400,0,'todo','à choisir'],
  ['Carrelage cuisine, entrée et salle de bain','sol',['r-cuisine','r-entree','r-sdb','r-wc'],'2027-03-22',2,3900,0,'todo','à choisir'],
  ['Peinture de toute la maison','peint',['r-sejour','r-cuisine','r-entree','r-bureau','r-ch1','r-ch2','r-palier','r-sdb','r-ch3'],'2027-04-05',5,3500,0,'todo','Nous-mêmes']];
 const O=[['l1','fenetre','h',2.5,0,1,'bon',1.2],['l1','fenetre','h',7,0,1,'bon'],['l1','fenetre','v',0,2.25,1,'bon'],['l1','fenetre','v',0,6,1,'bon'],['l1','fenetre','v',9,6.5,-1,'renover',.6],
  ['l1','pf','h',2.5,7.5,-1,'renover',1.6],['l1','entree','h',5.9,7.5,-1,'renover'],['l1','porte','h',5.9,3.5,-1,'renover'],['l1','porte','v',5,5.2,-1,'renover'],['l1','porte','v',6.75,6.5,1,'renover'],['l1','porte','h',4.3,4.5,-1,'renover'],
  ['l2','fenetre','h',2.25,0,1,'renover'],['l2','fenetre','h',6.75,0,1,'renover'],['l2','fenetre','v',0,2,1,'renover'],['l2','fenetre','v',0,5.75,1,'renover',.8],
  ['l2','porte','h',4,4,-1,'rafraichir',.8],['l2','porte','h',5.6,4,-1,'rafraichir'],['l2','porte','v',3.5,6.5,-1,'rafraichir'],['l2','porte','v',6.75,6.8,1,'rafraichir'],
  ['l0','porte','v',5,3.75,1,'renover']];
 const E=[['l1','tableau',5.1,7],['l1','daaf',5.9,5],['l1','dcl',5.9,5.5],['l1','inter',6.65,7.2],['l1','prise',5.1,4],
  ['l1','prise',.1,1],['l1','prise',.1,3.5],['l1','prise',2,.1],['l1','prise',4.9,1.5],['l1','prise',3,4.4],['l1','prise',1,4.4],['l1','dcl',2.5,2.25],['l1','inter',4.9,4],['l1','rj45',.1,2],['l1','rj45',4.9,3],['l1','tv',.1,2.6],
  ['l1','prisePT',5.6,.1],['l1','prisePT',6.4,.1],['l1','prisePT',7.6,.1],['l1','prisePT',8.4,.1],['l1','prise',8.9,2],['l1','prise',5.1,2.5],['l1','plaque',8.9,1],['l1','four',8.9,2.7],['l1','lv',5.1,1.2],['l1','dcl',7,1.75],['l1','inter',6.2,3.4],
  ['l1','dcl',7.9,6.5],['l1','inter',6.85,6],['l1','dcl',7.9,4.5],['l1','vv',6.85,4],
  ['l1','prise',.1,5.5],['l1','prise',.1,7],['l1','prise',4,7.4],['l1','dcl',2.5,6],['l1','inter',4.9,5],['l1','rj45',.1,6.3],['l1','applique',2.5,7.4,'garder'],
  ['l0','ce',8.9,1],['l0','ll',8.9,3],['l0','dcl',7,3.75],['l0','inter',5.1,4.5],['l0','dcl',2.5,3.75],['l0','prise',4.9,6,'supprimer'],
  ['l2','prise',.1,1],['l2','prise',2,.1],['l2','prise',4.4,3],['l2','dcl',2.25,2],['l2','inter',3.6,3.9],['l2','rj45',.1,3],
  ['l2','prise',8.9,1],['l2','prise',6,.1],['l2','prise',4.6,2.5],['l2','dcl',6.75,2],['l2','inter',5,3.9],['l2','rj45',8.9,3],
  ['l2','prise',3.4,5],['l2','dcl',1.75,5.75],['l2','inter',3.4,6],['l2','seche',1.5,7.4],['l2','dcl',5.1,5.75],['l2','vv',3.6,5],['l2','daaf',5,6.2],['l2','dcl',7.9,6.5],['l2','inter',6.85,6.2]];
 const P=[['l0','compteur',5.1,6.8],['l0','nourrice',5.1,5.6],['l0','ballon',8.6,.5],['l0','ll',8.7,3],['l0','chute',8.85,7.3],['l0','evier',6.5,7.2,'supprimer'],
  ['l1','chute',8.85,7.3],['l1','wc',8.6,6.6],['l1','evier',7.6,.2],['l1','lv',6.4,.2],['l1','robext',.1,8.5],
  ['l2','chute',8.85,7.3],['l2','wc',8.6,6.6],['l2','baignoire',.2,7.3],['l2','vasque2',1.6,4.2],['l2','lavabo',8.7,6.1,'garder']];
 S.lvl='l1';S.sel=null;S.selO=null;
 commit("Maison d'exemple chargée",()=>{
  for(const[id,n,h,o,ground]of L)put('levels',{id,n,h,o,ground});
  for(const[id,lvl,n,type,x,y,w,d,cond]of R)put('rooms',{id,lvl,n,type,x,y,w,d,cond,notes:'',floor:'',...(id==='r-ch3'?{cmb:'amg',plaf:'2y',lo:.8,hsp:2.5}:{})});
  O.forEach(([lvl,kind,dir,x,y,side,cond,w],i)=>{const K=OK[kind];put('openings',{id:'o-ex'+i,lvl,kind,dir,x,y,w:w||K.w,h:K.h,sill:K.s,hinge:0,side,cond,notes:''})});
  E.forEach(([lvl,kind,x,y,st],i)=>{const K=EK[kind],q=devPos(kind,{x,y},lvl),dv={id:'e-ex'+i,lvl,kind,x:q.x,y:q.y,wd:q.wd,h:K.ceil?0:K.h,st:st||'neuf',pw:K.pw||0,notes:'',circ:''};dv.circ=autoCirc(dv);put('elec',dv)});
  autoGroups().forEach(([c,g])=>put('circuits',{...c,grp:g}));
  P.forEach(([lvl,kind,x,y,st],i)=>{const q=pPos(kind,{x,y},lvl);put('plomb',{id:'p-ex'+i,lvl,kind,x:q.x,y:q.y,wd:q.wd,st:st||'neuf',ec:0,slope:2,vol:PK[kind].vol||0,notes:''})});
  // après travaux : la cloison entre le séjour et le bureau tombe avec sa porte, une buanderie et une fenêtre se créent
  {const ph=S.phase;S.phase='projet';put('rooms',{...C.rooms['r-sejour'],d:7.5});put('rooms',{...C.rooms['r-bureau'],nul:'r-sejour'});S.phase=ph}
  put('walls',{id:'w-ex0',lvl:'l1',k:'cloison',a:[0,4.5],b:[5,4.5],t:.1,ph:'demol'});put('openings',{...C.openings['o-ex10'],ph:'demol',phA:'garde',avec:'w-ex0'});
  put('rooms',{id:'r-buand',lvl:'l1',rk:1,dr:1,fe:1,n:'Buanderie',type:'buanderie',x:6.75,y:7.5,w:2.25,d:2.4,cond:'renover',notes:'',floor:'',ph:'neuf'});
  for(const[id,kind,x,y,side,w]of[['o-ex20','porte',6.75,8.8,1,.83],['o-ex21','fenetre',9,1.75,-1,1]])put('openings',{id,lvl:'l1',kind,dir:'v',x,y,w,h:OK[kind].h,sill:OK[kind].s,hinge:0,side,ph:'neuf',notes:''});
  put('items',{id:'i-ex0',lvl:'l1',kind:'escalier',x:7.85,y:4.5,w:.9,l:2.1,rot:0});
  const DV={7:[['Thermique Dubois',12500,1],['Clim & Confort',14200,0],['Énergie Ouest',13100,0]],9:[['Plomberie Garnier',11000,1],['Bains Design',13800,0]],10:[["Isol'Habitat",5200,0],['Combles Conseil',4800,0]]};
  T.forEach(([t,lot,rooms,d,w,b,s,st,a],i)=>{const o={id:'t-ex'+i,t,lot,rooms,d,w,b,s,st,a};
   if(DV[i])o.dv=DV[i].map(([a2,m,ok],j)=>({id:'d-ex'+i+'-'+j,a:a2,m,d:'2026-08-'+String(20+j).padStart(2,'0'),v:'2027-02-28',ok}));
   // échéancier 30/40/30 ; les paiements faits couvrent ce qui était déjà payé
   if(b&&!/Nous-mêmes/.test(a)&&(s||DV[i]&&DV[i].some(x=>x[2]))){const st0=pd(d),ws=w*7*864e5,parts=[['Acompte à la signature (30 %)',.3,st0-14*864e5],['Paiement à mi-chantier (40 %)',.4,st0+ws/2],['Solde à la réception (30 %)',.3,st0+ws]];let cum=0;
    o.pay=parts.map(([n,f,t0],j)=>{const m=Math.round(b*f);cum+=m;const p=cum<=s+1||(j===0&&s>0)?1:0;return{id:'p-ex'+i+'-'+j,n,m,d:ymd(t0),p,pd:p?ymd(t0):''}});o.s=o.pay.filter(x=>x.p).reduce((x,y)=>x+y.m,0)}
   put('tasks',o)});
  put('meta',{...DEFMETA,id:'house',name:'Maison de 1920 (exemple)',year:'1920',dpe:'F',dpeGoal:'C',heat:'Chaudière fioul',sewer:"Tout-à-l'égout",env:130000,marge:10,
   aides:[{n:"MaPrimeRénov' (PAC + isolation)",m:9000,s:'Demande déposée'},{n:"Certificats d'économie d'énergie",m:2500,s:'À demander'}]})});
 if(S.phone){S.mode='plan';S.v={k:'chantier'};renderAll()}else if(V.venu)V.venu=false;else go('maison');
}

export function init(){
$('#grip').onclick=poignee;
addEventListener('keyup',e=>{if(e.code==='Space'&&V.space){V.space=false;if(!V.drag||V.drag.mode!=='pan')$('#plan').style.cursor=''}});
addEventListener('blur',()=>{V.space=false;$('#plan').style.cursor=''});
document.addEventListener('keydown',e=>{if(e.defaultPrevented)return;const inF=e.target.matches('input,select,textarea');
 if((e.ctrlKey||e.metaKey)&&!inF&&(e.key.toLowerCase()==='y'||(e.key.toLowerCase()==='z'&&e.shiftKey))){e.preventDefault();redo();return}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!inF){e.preventDefault();undo();return}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='p'&&S.mode==='plan'&&S.ready){e.preventDefault();ouvrirPdf();return}
 if(inF)return;
 if(e.key==='?'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!S.phone&&S.ready){e.preventDefault();ouvrirRaccourcis();return}
 if(V.drag&&e.key!=='Shift'&&e.code!=='Space')return;// geste en cours : il se termine d'abord (Échap y renonce, voir plan.ts)
 // Touches du plan : seulement si le plan a le focus (audit passe 4, Q14). Les lettres marchent aussi depuis le libellé
 // où le focus se pose après Entrée dans un champ : rien d'autre n'y attend de touche.
 const P=onPlan(),rest=document.activeElement===document.body,letters=P||document.activeElement?.matches('label[tabindex="-1"]');
 if(S.mode==='plan'&&S.ready&&C.levels[S.lvl]&&!e.altKey){const k=e.key,mod=e.ctrlKey||e.metaKey;
  if(e.code==='Space'&&!e.repeat&&(P||rest&&V.overPlan)){e.preventDefault();V.space=true;if(!V.drag)$('#plan').style.cursor='grab';return}
  if(e.code==='Space'&&V.space){e.preventDefault();return}
  if(P){
  if(mod&&(k==='='||k==='+')){e.preventDefault();zoomAt(1.4);return}
  if(mod&&k==='-'){e.preventDefault();zoomAt(1/1.4);return}
  if(mod&&k==='0'||k==='Home'||(e.shiftKey&&(e.code==='Digit1'))){e.preventDefault();fitPlan();return}
  if(mod&&k.toLowerCase()==='d'&&S.sel&&C.rooms[S.sel]&&!S.ro){e.preventDefault();const r=C.rooms[S.sel],id=uid('r');commit('Pièce dupliquée',()=>put('rooms',{...r,id,dans:null,...neuve(r.lvl),n:r.n+' (copie)',x:r3(r.x+.5),y:r3(r.y+.5),ph:newPh()}));selectRoom(id);return}
  if(!mod&&!e.shiftKey&&k.toLowerCase()==='r'&&!NET()&&selItem()&&!S.ro){rotItem(selItem());return}
  }
  if(letters&&!mod&&!e.shiftKey){let t={v:'select',r:'draw',p:'draw',m:'wall',h:'pan',d:'door',f:'win',g:'stair',i:'struct',t:'metre',k:'cote'}[k.toLowerCase()];if(NET()&&t&&!['select','pan'].includes(t))t=null;
   if(k.toLowerCase()==='e'){setLayer(S.layer==='elec'?'archi':'elec');return}
   if(k.toLowerCase()==='o'){setLayer(S.layer==='plomb'?'archi':'plomb');return}
   if(t&&!(S.ro&&t!=='select'&&t!=='pan'&&t!=='metre')){V.mt=null;V.ct=null;V.mth=null;S.tool=t;S.cal=[];S.hov=null;endChain();V.whov=null;V.sc=null;V.shov=null;if(t!=='select'&&S.selW){S.selW=null;if(S.v.k==='wall')S.v={k:'home'}}if(t!=='select'){S.selO=null;if(S.v.k==='open'||S.v.k==='side')S.v={k:'home'}}if(t==='draw'){S.sel=null;if(S.v.k==='room')S.v={k:'home'}}if(S.v.k==='calque'&&t!=='select')S.v={k:'home'};$('#plan').style.cursor=t==='pan'?'grab':'';renderAll();return}}
  const pv={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[k];
  if(P&&pv&&!((S.sel&&C.rooms[S.sel]||!NET()&&selItem()||S.selO&&C.openings[S.selO]||NET()&&S.selD&&C[DC()][S.selD])&&S.tool==='select'&&!S.ro)){e.preventDefault();const f=e.shiftKey?.4:.12;panBy(pv[0]*V.vbP[2]*f,pv[1]*V.vbP[3]*f);return}}
 if(e.key==='Escape'&&S.tool==='wall'&&endChain()){toolsUI();drawPlan();return}
 if(e.key==='Escape'&&S.tool==='metre'&&V.mt){V.mt=null;toolsUI();drawPlan();return}
 if(e.key==='Escape'&&S.tool==='cote'&&V.ct){V.ct=null;toolsUI();drawPlan();return}
 if(S.mode==='plan'&&!P&&e.key!=='Escape')return;
 if(S.mode==='plan'&&!S.ro&&(e.key==='Delete'||e.key==='Backspace')&&S.v.k==='multi'&&S.multi){e.preventDefault();delMulti();return}
 if(S.mode==='plan'&&!S.ro&&(e.key==='Delete'||e.key==='Backspace')&&S.v.k==='side'&&!(e.target.closest&&e.target.closest('input,textarea,select'))){const b=document.querySelector('[data-sidemerge],[data-sidefree]');if(b){e.preventDefault();b.click();return}}
 if(S.mode==='plan'&&!S.ro&&(e.key==='Delete'||e.key==='Backspace')&&S.v.k==='annot'){e.preventDefault();const v=S.v;S.v={k:'home'};delAnnots(v.lvl,v.g==='g'?[v.id]:[],v.g==='d'?[v.id]:[]);return}
 if(e.key==='Escape'&&enToiture()){backTo();return}// plan de toiture : rien de choisi, on en sort (audit passe 5, NO1)
 if(e.key==='Escape'&&(S.tool==='wall'||S.tool==='cal'||S.tool==='bg'||S.tool==='pan'||S.tool==='draw'||S.tool==='door'||S.tool==='win'||S.tool==='stair'||S.tool==='struct'||S.tool==='metre'||S.tool==='cote'||S.tool==='dev')){V.mth=null;V.ct=null;S.hov=null;V.sc=null;V.shov=null;V.whov=null;$('#plan').style.cursor='';S.tool='select';S.cal=[];renderAll();return}
 if(e.key==='Escape'&&(S.mpick||S.mback)){S.mpick=false;S.mback=null}
 // Échap remonte d'une sous-page, jamais d'une page de premier niveau (audit passe 3, P4)
 if(e.key==='Escape'&&estTravaux()){fermer();return}
 if(e.key==='Escape'&&S.v.k!=='home'&&!PAGES_ENTIERES.includes(S.v.k)){backTo();return}
 if(S.mode==='plan'&&NET()&&S.selD&&C[DC()][S.selD]&&!S.ro){const q=C[DC()][S.selD],col=DC();
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();S.selD=null;S.v={k:'home'};commit('Équipement supprimé',()=>del(col,q.id));return}
  const mv={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key],st=e.shiftKey?.1:GRID;if(mv){e.preventDefault();commit('',()=>put(col,{...q,x:r3(q.x+mv[0]*st),y:r3(q.y+mv[1]*st)}),{g:col+q.id,say:moved('Équipement déplacé')});return}}
 if(S.mode==='plan'&&!NET()&&S.selW&&C.walls[S.selW]&&!S.ro&&(e.key==='Delete'||e.key==='Backspace')){e.preventDefault();delWall(S.selW);return}
 if(S.mode==='plan'&&!NET()&&S.v.k==='side'&&!S.ro&&(e.key==='Delete'||e.key==='Backspace')&&!e.target.matches?.('input,select,textarea')){e.preventDefault();delWall(null,S.v);return}
 if(S.mode==='plan'&&!NET()&&selItem()&&!S.ro){const id=selItem();
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();delItem(id);return}
  const mv={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key],st=e.shiftKey?.1:.01;if(mv){e.preventDefault();moveItem(id,mv[0]*st,mv[1]*st);return}}
 if(S.mode==='plan'&&S.selO&&C.openings[S.selO]&&!S.ro){const o=C.openings[S.selO];
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();oterOp(o);return}
  const mv={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key],ok=o.dir==='h'?/Left|Right/.test(e.key):/Up|Down/.test(e.key);
  if(mv&&ok){e.preventDefault();const st=(e.shiftKey?.1:.01)*mv,g=opGeo(o,S.oview),n=o.dir==='h'?{...o,x:r3(o.x+st)}:{...o,y:r3(o.y+st)},c=o.dir==='h'?n.x:n.y,no=newClash(o,n)||(g&&g.dL>=0&&g.dR>=0&&(c-g.w/2<g.a0-.0005||c+g.w/2>g.a1+.0005)?'Elle est au bout du mur.':null);if(no){toast(no,false);return}commit('',()=>put('openings',n),{g:o.id,say:moved('Ouverture déplacée')});return}}
 if(S.mode==='plan'&&S.sel&&C.rooms[S.sel]&&!S.ro){
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();delRoom(S.sel)}
  const mv={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key],st=e.shiftKey?.1:.01;
  if(mv){e.preventDefault();const r=C.rooms[S.sel];held(()=>commit('',()=>{const n={...r,x:r3(r.x+mv[0]*st),y:r3(r.y+mv[1]*st)};const lo=moveLodged(r,n,.005);if(lo){for(const q of lo.rooms)put('rooms',q);for(const o of lo.openings)put('openings',o);return}putWalls(r,n);put('rooms',n);putFollow(r,n)},{g:r.id,say:moved('Pièce déplacée')}))}}
 if(S.mode==='plan'&&!e.ctrlKey&&!e.metaKey&&(e.key==='+'||e.key==='='))zoomAt(1.4);if(S.mode==='plan'&&!e.ctrlKey&&!e.metaKey&&e.key==='-')zoomAt(1/1.4)});
document.addEventListener('click',e=>{
 const g=e.target.closest('[data-go],[data-task],[data-cyc],[data-new],[data-back],[data-st],[data-rt],[data-dv],[data-del],[data-room],[data-start],[data-startcal],[data-stepshide],[data-sample],[data-addup],[data-adddown],[data-copybelow],[data-picktool],[data-shbelow],[data-shrect],[data-shclear],[data-shdel],[data-shroom],[data-shfreeze],[data-lvlgo],[data-lvldel],[data-lvldel2],[data-rdel],[data-dup],[data-editplan],[data-wipe],[data-wipe2],[data-dvadd],[data-aiadd],[data-calque],[data-tool2],[data-calok],[data-bghide],[data-bgdel],[data-bgdel2],[data-detect],[data-detstop],[data-adj],[data-okind],[data-oflip],[data-devk],[data-etab],[data-emat],[data-circ],[data-dst],[data-ddup],[data-ddel],[data-cfocus],[data-cdel],[data-cdel2],[data-csug],[data-idt],[data-eauto],[data-ephbal],[data-gotoelec],[data-pk],[data-pdev],[data-gotoplomb],[data-pmat],[data-reseau],[data-oside],[data-opush],[data-ohinge],[data-oview],[data-ocenter],[data-ocorner],[data-odel],[data-odup],[data-pdev3]');
 const o=e.target.closest('header nav [data-onglet]');if(o){ouvrirOnglet(o.dataset.onglet);return}
 if(!g||g.closest('#plan')||g.closest('#tools')&&g.dataset.go===undefined&&!g.closest('.resd'))return;const d=g.dataset;
 const ro=()=>{if(S.ro){toast('Lecture seule',false);return true}return false};
 if(d.go!==undefined)go(d.go,!!g.closest('.sous')&&g.getAttribute('aria-pressed')==='true');
 else if(d.room!==undefined)selectRoom(d.room);
 else if(d.task!==undefined){const la=estTravaux()&&pageDe();S.v={k:'task',id:d.task,from:la?S.v.from||{k:la}:{...S.v}};sheet();if(pageDe()!==la)$('#sheet').scrollTop=0}// la fiche s'ouvre à côté de la page, qui ne bouge pas
 else if(d.back!==undefined)backTo();
 else if(d.pdev3){S.layer='plomb';S.selD=d.pdev3;S.sel=null;S.v={k:'dev',id:d.pdev3};build3();sheet();$('#sheet').scrollTop=0}
 else if(d.pdev){S.selD=d.pdev;S.v={k:'dev',id:d.pdev};renderAll();$('#sheet').scrollTop=0}
 else if(d.reseau!==undefined){S.v={k:'reseau'};S.selD=null;renderAll();$('#sheet').scrollTop=0}
 else if(d.pmat!==undefined){S.v={k:'mat'};sheet();$('#sheet').scrollTop=0}
 else if(d.gotoplomb!==undefined){if(S.mode!=='plan')go('plan');setLayer('plomb')}
 else if(d.gotoelec!==undefined){if(S.mode!=='plan')go('plan');setLayer('elec')}
 else if(d.etab!==undefined){S.v={k:'tab'};sheet();$('#sheet').scrollTop=0}
 else if(d.emat!==undefined){S.v={k:'mat'};sheet();$('#sheet').scrollTop=0}
 else if(d.circ!==undefined){S.v={k:'circ',id:d.circ};S.confirm=null;const c=C.circuits[d.circ];const ds=c?cdevs(c):[];if(ds.length&&!ds.some(x=>x.lvl===S.lvl)){S.lvl=ds[0].lvl}renderAll();$('#sheet').scrollTop=0}
 else if(d.cfocus){S.circFocus=S.circFocus===d.cfocus?null:d.cfocus;renderAll()}
 else if(d.calque!==undefined)openCalque();
 else if(d.bghide!==undefined){S.bgHide=!S.bgHide;if(S.bgHide&&S.tool==='bg')S.tool='select';renderAll()}
 else if(d.detstop!==undefined){if(S.det&&S.det.ctl)S.det.ctl.abort()}
 else if(!(S.art&&(d.st||d.cyc!==undefined)||moe()&&(d.st||d.cyc!==undefined||d.new!==undefined||d.rt||d.del!==undefined))&&ro())return;
 else if(d.tool2){S.tool=d.tool2;S.cal=[];if(d.tool2!=='select')S.bgHide=false;if(d.tool2==='draw'){S.v={k:'home'};S.sel=null}renderAll();if(innerWidth<=860&&d.tool2!=='select')$('#app').classList.remove('tall')}
 else if(d.calok!==undefined)applyCal();
 else if(d.bgdel!==undefined){S.confirm={k:'bg'};sheet()}
 else if(d.bgdel2!==undefined){const l=C.levels[S.lvl];S.confirm=null;if(!l||!l.bg)return;const b=l.bg;delete BLOBS[S.lvl];S.tool='select';S.cal=[];
  const n={...l};delete n.bg;put('levels',n);renderAll();toast('Plan retiré',false);if(b.id&&CAP.assets)CAP.assets.delete(b.id).catch(()=>{})}
 else if(d.detect!==undefined)detect();
 else if(d.devk){S.devKind=d.devk;S.tool='dev';S.selD=null;S.v={k:'home'};renderAll();if(innerWidth<=860)$('#app').classList.remove('tall')}
 else if(d.pk){S.pKind=d.pk;S.tool='dev';S.selD=null;S.v={k:'home'};renderAll();if(innerWidth<=860)$('#app').classList.remove('tall')}
 else if(d.dst){const col=DC(),q=C[col][S.v.id];if(q)commit('Équipement modifié',()=>put(col,{...q,st:d.dst}))}
 else if(d.ddup&&PL()){const q=C.plomb[d.ddup];if(!q)return;const id=uid('p'),K=PK[q.kind],v={n:[1,0],s:[1,0],w:[0,1],e:[0,1]}[q.wd||'n'];S.selD=id;S.v={k:'dev',id};commit('Équipement dupliqué',()=>put('plomb',{...q,id,x:r3(q.x+v[0]*(K.w+.1)),y:r3(q.y+v[1]*(K.w+.1))}))}
 else if(d.ddup){const q=C.elec[d.ddup];if(!q)return;const id=uid('e'),v={n:[1,0],s:[1,0],w:[0,1],e:[0,1],'':[1,0]}[q.wd||''];S.selD=id;S.v={k:'dev',id};commit('Équipement dupliqué',()=>{const n={...q,id,x:r3(q.x+v[0]*.4),y:r3(q.y+v[1]*.4)};if(q.circ&&C.circuits[q.circ]&&isPoint(n)&&cPts(C.circuits[q.circ])>=cMax(C.circuits[q.circ]))n.circ=autoCirc(n);put('elec',n)})}
 else if(d.ddel){const id=d.ddel,col=DC();S.selD=null;S.v={k:'home'};commit('Équipement supprimé',()=>del(col,id))}
 else if(d.cdel!==undefined){S.confirm={k:'circ'};sheet()}
 else if(d.cdel2){const id=d.cdel2,ds=devs().filter(x=>x.circ===id);S.confirm=null;S.v={k:'home'};commit('Circuit supprimé',()=>{ds.forEach(x=>put('elec',{...x,circ:''}));del('circuits',id)})}
 else if(d.csug!==undefined){const c=C.circuits[S.v.id];if(!c)return;const sg=suggest(c);commit('Circuit mis à jour',()=>put('circuits',{...c,sec:sg.sec,A:sg.A}))}
 else if(d.idt){const M=meta(),T={...(M.idTypes||{})},g=d.idt;T[g]=grpType(g)==='A'?'AC':'A';commit('Différentiel modifié',()=>put('meta',{...M,id:'house',idTypes:T}))}
 else if(d.ephbal!==undefined){const{M}=phaseMap(false);commit('Phases équilibrées',()=>circs().forEach(c=>{if(M[c.id]&&+c.ph!==M[c.id])put('circuits',{...c,ph:M[c.id]})}))}
 else if(d.eauto!==undefined){const a=autoGroups();commit('Circuits répartis',()=>a.forEach(([c,g])=>{if(+c.grp!==g)put('circuits',{...c,grp:g})}))}
 else if(d.okind){const o=C.openings[S.v.id],K=OK[d.okind];if(!o||!K)return;const nk={...o,kind:d.okind,w:K.w,h:K.h,sill:K.s},no=openRule(nk)||newClash(o,nk);if(no){toast(no,false);return}if(K.t==='door')S.lastDoor=d.okind;else S.lastWin=d.okind;commit('Ouverture modifiée',()=>put('openings',{...o,kind:d.okind,w:K.w,h:K.h,sill:K.s}))}
 else if(d.oflip){const o=C.openings[S.v.id];if(!o)return;commit('Ouverture modifiée',()=>put('openings',d.oflip==='side'?{...o,side:-(o.side||1)}:{...o,hinge:o.hinge?0:1}))}
 else if(d.oview){S.oview=d.oview;sheet();drawPlan()}
 else if(d.oside){const o=C.openings[S.v.id];if(!o)return;const s2=+d.oside;if((o.side||1)===s2)return;const pl0=pushLeft(o);
  // garder le même sens poussant en changeant de côté
  let n={...o,side:s2};if(OK[o.kind]?.door&&OK[o.kind]?.hinge&&pushLeft(n)!==pl0)n.hinge=o.hinge?0:1;commit('Sens d\'ouverture modifié',()=>put('openings',n))}
 else if(d.ohinge!==undefined){const o=C.openings[S.v.id];if(!o||+!!o.hinge===+d.ohinge)return;commit('Ouverture modifiée',()=>put('openings',{...o,hinge:+d.ohinge}))}
 else if(d.opush){const o=C.openings[S.v.id];if(!o)return;if(pushLeft(o)===(d.opush==='l'))return;commit('Sens d\'ouverture modifié',()=>put('openings',{...o,hinge:o.hinge?0:1}))}
 else if(d.ocenter!==undefined||d.ocorner){const o=C.openings[S.v.id],g=o&&opGeo(o,S.oview);if(!g)return;
  const n=d.ocorner?setDist(o,g,d.ocorner,0):setDist(o,g,'l',r3((g.a1-g.a0-g.w)/2)),no=newClash(o,n);if(no){toast(no,false);return}commit('Ouverture déplacée',()=>put('openings',n))}
 else if(d.odel){const o=C.openings[d.odel];if(o)oterOp(o)}
 else if(d.odup){const o=C.openings[d.odup];if(!o)return;const id=uid('o'),off=(+o.w||.8)+.3,at=s=>o.dir==='h'?{...o,id,x:r3(o.x+s*off)}:{...o,id,y:r3(o.y+s*off)},g=opGeo(o,S.oview),fit=q=>{const c=o.dir==='h'?q.x:q.y,w=(+o.w||.8)/2-.005;return!g||c-w>=g.a0&&c+w<=g.a1},n=[1,-1].map(at).find(q=>fit(q)&&!whyNot(q)),no=n?null:openRule(at(1))||'Pas la place de la dupliquer sur ce mur : il manque de la longueur, ou une autre ouverture est à côté.';if(no){toast(no,false);return}S.selO=id;S.v={k:'open',id};commit('Ouverture dupliquée',()=>put('openings',n))}
 else if(d.adj){const r=C.rooms[S.v.id];if(!r)return;const W=3,D=3,id=uid('r'),n={e:{x:r.x+r.w,y:r.y,w:W,d:r.d},w:{x:r.x-W,y:r.y,w:W,d:r.d},s:{x:r.x,y:r.y+r.d,w:r.w,d:D},n:{x:r.x,y:r.y-D,w:r.w,d:D}}[d.adj];
  const h=/[ew]/.test(d.adj),v={lvl:r.lvl,type:'autre',id:'_new',...neuve(r.lvl)},g=fitNet(h?W:null,h?null:D,(a,b)=>({...v,x:d.adj==='w'?r3(n.x+W-a):r3(n.x),y:d.adj==='n'?r3(n.y+D-b):r3(n.y),w:h?a:r.w,d:h?r.d:b}));
  newRoom({x:g.x,y:g.y,w:r3(g.w),d:r3(g.d)})}
 else if(d.cyc!==undefined)setSt(d.cyc,NXT[C.tasks[d.cyc]?.st]||'todo');
 else if(d.new!==undefined)saisir('tache',{room:d.new||(S.v.k==='room'?S.v.id:''),t:d.titre||'',lot:d.lot||''});// rien n'est enregistré avant « Ajouter la tâche »
 else if(d.st)setSt(S.v.id,d.st);
 else if(d.rt){const y=g.getBoundingClientRect().top;commit('Pièces mises à jour',()=>{const t=C.tasks[S.v.id],rs=t.rooms||[];put('tasks',{...t,rooms:rs.includes(d.rt)?rs.filter(r=>r!==d.rt):[...rs,d.rt]})});
  // le petit plan du haut change de taille : le bouton touché reste sous le doigt
  setTimeout(()=>{const b=document.querySelector(`#sc [data-rt="${CSS.escape(d.rt)}"]`);if(b)defileur().scrollTop+=b.getBoundingClientRect().top-y},0)}
 else if(d.dv!==undefined){const M=meta(),i=+d.dv,dv=M.devis.map(x=>({...x}));const g0=dv[i].g,on=!dv[i].ok;dv.forEach((x,j)=>{if(x.g===g0)x.ok=j===i&&on?1:0});commit('Devis mis à jour',()=>put('meta',{...M,id:'house',devis:dv}))}
 else if(d.dvadd!==undefined){const G=$('#dv-g').value.trim(),A=$('#dv-a').value.trim(),Mo=+$('#dv-m').value||0;if(!G||!A){toast("Indiquez les travaux et l'artisan",false);return}const M=meta();commit('Devis ajouté',()=>put('meta',{...M,id:'house',devis:[...(M.devis||[]),{g:G,a:A,m:Mo,ok:0}]}))}
 else if(d.aiadd!==undefined){const N=$('#ai-n').value.trim();if(!N){toast("Indiquez le nom de l'aide",false);return}const M=meta();commit('Aide ajoutée',()=>put('meta',{...M,id:'house',aides:[...(M.aides||[]),{n:N,m:+$('#ai-m').value||0,s:$('#ai-s').value.trim()||'À demander'}]}))}
 else if(d.del!==undefined){const id=d.del;backTo();commit('Tâche supprimée',()=>del('tasks',id))}
 else if(d.start!==undefined){S.mode='plan';addLevel(1);
  // Clavier (audit passe 3, P5) : focus sur l'outil Pièce, ou fenêtre « par dimensions »
  setTimeout(()=>{if(g.hasAttribute('data-dimafter'))import('./kbroom').then(m=>m.openDim());else document.querySelector('#tools [data-tool=draw]')?.focus()},80)}
 else if(d.startcal!==undefined){S.mode='plan';addLevel(1);setTimeout(openCalque,80)}
 else if(d.stepshide!==undefined){hideSteps();renderAll()}
 else if(d.sample!==undefined){if(mode&&mode.kind==='sample')loadSample();else location.assign(location.pathname+'?m=exemple')} // l'exemple s'ouvre à part : la maison de l'utilisateur reste intacte
 else if(d.addup!==undefined)addLevel(1);
 else if(d.adddown!==undefined)addLevel(-1);
 else if(d.copybelow!==undefined){const L=levels(),i=L.indexOf(C.levels[S.lvl]),b=L[i-1];if(!b)return;const rs=roomsOf(b.id);if(!rs.length){toast("Le niveau du dessous n'a pas de pièces",false);return}
  S.tool='select';commit(`${pl(rs.length,'pièce')} copiée${rs.length>1?'s':''}`,()=>{if(!shellOf(S.lvl).length&&!roomsOf(S.lvl).length)putShell(S.lvl,shellBelow(S.lvl));rs.forEach(r=>put('rooms',{...r,dans:null,id:uid('r')+Math.random().toString(36).slice(2,5),lvl:S.lvl,notes:'',floor:'',ph:newPh()}))})}
 else if(d.picktool){const b=document.querySelector(`#tools [data-tool="${d.picktool}"]`);if(b)b.click()}
 else if(d.shbelow!==undefined){const sh=shellBelow(S.lvl);if(!sh.length){toast("Pas de façades à reprendre",false);return}const at=isAttic(C.levels[S.lvl]);commit(at?'Façades reprises · pièce « Combles » créée':'Façades reprises',()=>{putShell(S.lvl,sh);if(at&&!roomsOf(S.lvl).length)shellRooms(S.lvl,true)})}
 else if(d.shroom!==undefined){let n=0;commit('',()=>{n=shellRooms(S.lvl,isAttic(C.levels[S.lvl]))});toast(n?(n>1?n+' pièces créées':'Pièce créée'):'Il y a déjà une pièce dans les façades',!!n)}
 else if(d.shrect!==undefined){const w=fromU($('#sh-w').value),dd=fromU($('#sh-d').value);if(!(w>=1&&dd>=1)){toast('Indiquez la largeur et la profondeur intérieures',false);return}const at=isAttic(C.levels[S.lvl]);commit(at?'Façades ajoutées · pièce « Combles » créée':'Façades ajoutées',()=>{putShell(S.lvl,shellRect(r3(w),r3(dd)));if(at&&!roomsOf(S.lvl).length)shellRooms(S.lvl,true)})}
 else if(d.shdel!==undefined){const p=d.shdel.split(',').map(Number),k=loopNear(S.lvl,p);if(k<0)return;S.v={k:'home'};S.selW=null;S.sel=null;commit('Façades supprimées',()=>putShell(S.lvl,shellOf(S.lvl).filter((_,i)=>i!==k)))}
 else if(d.shclear!==undefined){commit("Façades recalculées d'après les pièces",()=>putShell(S.lvl,null))}
 else if(d.shfreeze!==undefined){const L=facLoops(S.lvl);if(L.length)commit('Façades figées',()=>putShell(S.lvl,L))}
 else if(d.lvlgo){S.lvl=d.lvlgo;S.sel=null;renderAll()}
 else if(d.lvldel){S.confirm={k:'lvl',id:d.lvldel};sheet()}
 else if(d.lvldel2){delLevel(d.lvldel2)}
 else if(d.rdel)delRoom(d.rdel)
 else if(d.dup){const r=C.rooms[d.dup],id=uid('r');commit('Pièce dupliquée',()=>put('rooms',{...r,id,dans:null,...neuve(r.lvl),n:r.n+' (copie)',x:r.x+.5,y:r.y+.5,ph:newPh()}));selectRoom(id)}
 else if(d.editplan){const r=C.rooms[d.editplan];if(!r)return;S.lvl=r.lvl;S.sel=r.id;S.tool='select';go('plan');S.v={k:'room',id:r.id};sheet()}
 else if(d.wipe!==undefined){S.confirm={k:'wipe'};sheet()}
 else if(d.wipe2!==undefined){S.confirm=null;S.v={k:'home'};S.sel=null;commit('Maison effacée',()=>{Object.keys(C.tasks).forEach(id=>del('tasks',id));Object.keys(C.openings).forEach(id=>del('openings',id));Object.keys(C.elec).forEach(id=>del('elec',id));Object.keys(C.circuits).forEach(id=>del('circuits',id));Object.keys(C.plomb).forEach(id=>del('plomb',id));Object.keys(C.walls).forEach(id=>del('walls',id));Object.keys(C.items||{}).forEach(id=>del('items',id));Object.keys(C.rooms).forEach(id=>del('rooms',id));Object.keys(C.levels).forEach(id=>del('levels',id));if(C.meta){V.ops.push({col:'meta',id:'house',before:clone(C.meta)});C.meta=null;wq('meta/house',null)}})}
});
document.addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.wires!==undefined){S.wires=e.target.checked;drawPlan()}});
document.addEventListener('input',e=>{const el=e.target;if(el.dataset&&el.dataset.bgop!==undefined){const l=C.levels[S.lvl];if(l&&l.bg){l.bg.op=+el.value;drawPlan()}}});
document.addEventListener('keydown',e=>{const t=e.target;if(e.key==='Enter'&&t.matches&&t.matches('input.f')&&(t.dataset.of||t.dataset.rf||t.dataset.lf||t.dataset.mf||t.dataset.f)){e.preventDefault();t.blur();return}
 if(e.key==='Enter'&&e.target.id==='cal-d'){e.preventDefault();applyCal()}
});
document.addEventListener('change',e=>{const el=e.target,d=el.dataset;if(!d||S.ro&&!(moe()&&S.v.k==='task'&&d.f&&d.f!=='b'&&d.f!=='s'))return;
 if(el.id==='bgfile'){const f=el.files&&el.files[0];el.value='';importBg(f);return}
 if(d.bgop!==undefined){const l=C.levels[S.lvl];if(l&&l.bg)put('levels',{...l,bg:{...l.bg,op:+el.value}});return}
 if(d.f&&S.v.k==='task'&&C.tasks[S.v.id]){const k=d.f;let v=el.value;if(['w','b','s'].includes(k))v=Math.max(k==='w'?1:0,+v||0);if(k==='t')v=v.trim()||'Sans titre';if(k==='d'&&!v){sheet();return}
  if(k==='d'||k==='w'){changer(S.v.id,{[k]:v},'Tâche modifiée');return}// propose de décaler la suite (audit passe 4, Q37)
  commit('Tâche modifiée',()=>put('tasks',{...C.tasks[S.v.id],[k]:v}))}
 else if(d.rf&&S.v.k==='room'&&C.rooms[S.v.id]){const k=d.rf,r=C.rooms[S.v.id];let v=el.value;if(ROOM_LEN[k]&&!(k==='plafH'&&!v.trim()&&!el.validity.badInput)){v=askLen(el,...ROOM_LEN[k]);if(v===null)return}if(k==='n')v=v.trim()||'Pièce';
  if(k==='surfR'){const n=parseFloat(v.replace(/\s/g,'').replace(',','.'));if(v.trim()&&!(n>0&&n<2000)){toast('Surface à noter en m², par exemple 14,5',false);sheet();return}v=v.trim()?n:null}
  if(k==='type'&&/^Pièce \d+$/.test(r.n))commit('Pièce modifiée',()=>put('rooms',{...r,type:v,n:TYPES[v].n.split(' /')[0]}));else if((k==='w'||k==='d')&&(base(r)||solDroit(r))&&r.type!=='exterieur'){if(Math.abs(v-netDims(r)[k])<5e-4)return;
   // la suite de la maison se décale, les mesures des voisines ne changent pas (audit passe 6, T1)
   if(V.pousser)V.pousser(r,k,v);else import('./push').then(m=>{const q=C.rooms[r.id];if(q)m.push(q,k,v)}).catch(()=>{toast('Mesure non enregistrée : vérifiez la connexion, puis retapez-la',false);sheet()})}else{const n={...r,[k]:v},f=followOpens(r,n);commit(k==='n'?'Nom changé':'Pièce modifiée'+followTxt(f),()=>{putWalls(r,n);put('rooms',n);f.ops.forEach(o=>put('openings',o))})}}
 else if(d.pf&&PL()&&S.v.k==='dev'&&C.plomb[S.v.id]){const q=C.plomb[S.v.id],k=d.pf;let v=el.type==='checkbox'?(el.checked?1:0):el.value;
  if(k==='slope')v=Math.min(5,Math.max(.5,+v||2));if(k==='vol')v=Math.max(0,Math.round(+v||0));commit('Équipement modifié',()=>put('plomb',{...q,[k]:v}))}
 else if(d.df&&S.layer==='elec'&&S.v.k==='dev'&&C.elec[S.v.id]){const q=C.elec[S.v.id],k=d.df;let v=el.value;
  if(k==='circ'){if(v==='_new'){commit('Circuit créé',()=>{const K=EK[q.kind],c=newCircuit(K.ct==='com'?'com':K.ct,q.lvl);put('elec',{...q,circ:c.id})});return}commit('Circuit modifié',()=>put('elec',{...q,circ:v}));return}
  if(k==='h')v=Math.max(0,fu(v));if(k==='pw')v=Math.max(0,Math.round(+v||0));commit('Équipement modifié',()=>put('elec',{...q,[k]:v}))}
 else if(d.plmat!==undefined){const M=meta();commit('Tuyaux : '+(el.options[el.selectedIndex]?.text||'').split(' (')[0],()=>put('meta',{...M,id:'house',plMat:el.value}))}
 else if(d.eph!==undefined){const M=meta();commit(el.value==='tri'?'Alimentation triphasée':'Alimentation monophasée',()=>put('meta',{...M,id:'house',elecPh:el.value}))}
 else if(d.cf&&S.v.k==='circ'&&C.circuits[S.v.id]){const c=C.circuits[S.v.id],k=d.cf;let v=el.value;if(k==='n')v=v.trim()||c.n;if(k==='sec'||k==='A'||k==='grp'||k==='ph')v=+v;if(k==='tri'){const t=el.checked?1:0,n={...c,tri:t};const sg=suggest({...n,tri:t});commit(t?'Circuit triphasé':'Circuit monophasé',()=>put('circuits',{...n,sec:sg.sec,A:sg.A}));return}
  if(k==='type'){const t=CT[v];commit('Circuit modifié',()=>put('circuits',{...c,type:v,sec:t.sec,A:t.A}));return}
  commit('Circuit modifié',()=>put('circuits',{...c,[k]:v}))}
 else if(d.of&&S.v.k==='open'&&C.openings[S.v.id]){const o=C.openings[S.v.id],k=d.of;let v=el.type==='checkbox'?el.checked:el.value;
  const g=opGeo(o,S.oview),L=g?r3(g.a1-g.a0):20;let q=null;
  if(k==='w'||k==='h'||k==='sill'){v=k==='w'?askLen(el,'Largeur',.3,Math.max(.3,L)):k==='h'?askLen(el,'Hauteur',.3,6):askLen(el,'Allège',0,6);if(v===null)return;q=tailler(o,k,v,g);
   const no=newClash(o,q);if(no){refuse(el,no);return}commit('Ouverture modifiée',()=>put('openings',q));return}
  if(k==='dl'||k==='dr'){if(!g)return;v=askLen(el,'Distance '+(o.dir==='h'?k==='dl'?'à gauche':'à droite':k==='dl'?'au-dessus':'en dessous'),0,Math.max(0,r3(L-g.w)));if(v===null)return;const n=setDist(o,g,k==='dl'?'l':'r',v),no=newClash(o,n);if(no){refuse(el,no);return}commit('Ouverture déplacée',()=>put('openings',n));return}
  if(k==='pos'){const n=askLen(el,'Position',-200,200);if(n===null)return;commit('Ouverture déplacée',()=>put('openings',o.dir==='h'?{...o,x:n}:{...o,y:n}));return}
  commit(k==='exist'?(v?'Ouverture existante : linteau en place':'Ouverture à créer'):'Ouverture modifiée',()=>put('openings',{...o,[k]:v}));if(k==='exist'){sheet();drawPlan()}}
 else if(d.mf==='name')renommer(el.value).then(ok=>{if(!ok)sheet()});
 else if(d.mf){const M=meta();let v=el.value;if(d.mf==='env'||d.mf==='marge')v=Math.max(0,parseFloat(v.replace(/[\s€%]/g,'').replace(',','.'))||0);commit('Fiche mise à jour',()=>put('meta',{...M,id:'house',[d.mf]:v}))}
 else if(d.lf&&C.levels[d.id]){const l=C.levels[d.id];let v=el.value;if(d.lf==='h'){v=askLen(el,'Hauteur du niveau',1.5,6);if(v===null)return}else if(d.lf==='ext'||d.lf==='int'){v=askLen(el,'Épaisseur',.03,d.lf==='ext'?1.2:.6);if(v===null)return}else v=v.trim()||l.n;commit('Niveau modifié',()=>put('levels',{...l,[d.lf]:v}))}
});
}
