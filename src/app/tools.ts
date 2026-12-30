// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { hintBox } from './hint';
import { kbHint } from './kbpose';
import { WK, precharger3 } from './trois';
import { exitRoof, roofBtn, roofDock, roofHint, roofOkp } from './roofui';
import { dispUI, show } from './display';
import { phase } from './phase';
import { openCalque, setLayer } from './calque';
import { EF, USE, cdevs, circs, cuse, devs, roomAt, ucol } from './elec';
import { OK, opens } from './openings';
import { pl, renderAll, sheet } from './panels';
import { Z, ZMIN, calm, drawPlan, fitPlan, focusPlan, ovCol, pshow, zoomAt } from './plan';
import { DK, NET, PF, PK, PL, dIcon, dKind, pdevs, plive } from './plomb';
import { commit, del, placeToast, put } from './save';
import { CND, MARK, N3, markSvg, PCOL, PNAME, build3, foc3, v3set, view3, visLevels } from './scene3d';
import { TYPES } from './ref';
import { roomCat, lateTasks } from './derive';
import { endChain, wallsOf } from './walls';
import { itemsOf } from './items';
import { SK } from './struct';
import { mark, refocus } from './focus';
const XI='<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 2l6 6M8 2 2 8" stroke="currentColor" stroke-width="1.8"/></svg>';
/** Barre de légende de la vue 3D : les usages sont des pastilles cliquables qui déplient la liste de leurs circuits (au-dessus de la barre). */
/* Légende des couleurs de pièces (vue maison) : types présents, ou états de travaux. */
function roomLeg(R,col=S.color){const n={},chip=(c,t,k)=>`<span class="lgr${k?' '+k:''}"><i style="--c:${c}"></i>${t}${n[t]>1?`<small>${n[t]}</small>`:''}</span>`;
 if(col==='type'){const ks=[];for(const r of R){const k=TYPES[r.type]?r.type:'autre';if(!(k in n)){n[k]=0;ks.push(k)}n[k]++}
  return`<div class="lgrs" role="group" aria-label="Couleurs des pièces">${ks.map(k=>{n[TYPES[k].n]=n[k];return chip(TYPES[k].c,TYPES[k].n)}).join('')}</div>`}
 const D={doing:['En travaux'],todo:['Travaux à venir'],done:['Terminée'],ok:['Pas de travaux planifiés']};
 for(const r of R){const c=roomCat(r);n[D[c][0]]=(n[D[c][0]]||0)+1}const lt=lateTasks().filter(t=>(t.rooms||[]).some(id=>R.some(r=>r.id===id))).length;
 return`<div class="lgrs" role="group" aria-label="État des pièces">${Object.entries(D).filter(([,d])=>n[d[0]]).map(([k,d])=>`<span class="lgr" title="${d[0]} : ${n[d[0]]}">${MARK[k]?`<span class="lgm">${markSvg(k)}</span>`:'<i class="pat ok"></i>'}<span class="lgt">${d[0]}</span>${n[d[0]]>1||S.phone?`<small>${n[d[0]]}</small>`:''}</span>`).join('')}${lt?`<span class="lgr"><span class="lgm">${markSvg('late')}</span><span class="lgt">${pl(lt,'tâche')} en retard</span></span>`:''}</div>`}
// téléphone : la liste des niveaux est repliée en « RDC ▾ » ; ailleurs, elle s'ouvre depuis son bouton, en haut du plan
const lvlC=()=>S.phone;
const ROT=s=>`<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10a6.5 6.5 0 1 0 2.4-5M6.8 1.6 6.2 5.2l3.6.7" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"${s<0?' transform="matrix(-1 0 0 1 20 0)"':''}/></svg>`;
function legend(){const F=foc3(),fc=F&&F.k==='circ'?F.id:null,cur=fc&&C.circuits[fc],o=[];
 if(S.n3.e){const CL=circs().filter(c=>c.type!=='com'&&cdevs(c).length);
  if(cur)o.push(`<button class="lgx" data-c3="" title="Revoir tous les circuits" style="--c:${ucol(cur)}"><i></i><span>${esc(cur.n||'Circuit')}</span>${XI}</button>`);
  for(const[k,u]of Object.entries(USE)){const cs=CL.filter(c=>cuse(c)===k);if(!cs.length)continue;const op=S.ugOpen===k,has=cur&&cuse(cur)===k;
   o.push(`<div class="lgw"><button class="lgc${has?' has':''}" data-ug="${k}" aria-expanded="${op}" style="--c:${u[1]}"><i></i>${u[0]}<small>${cs.length}</small></button>${op?`<div class="lgp" role="menu"><b>${u[0]}</b>${cs.map(c=>`<button data-c3="${esc(c.id)}" role="menuitem" aria-pressed="${c.id===fc}"><span>${esc(c.n||'Circuit')}</span><small>${pl(cdevs(c).length,'équipement')}</small></button>`).join('')}</div>`:''}</div>`)}}
 if(S.n3.p){const P=plive(),inNet=(d,t)=>t==='ev'?PK[d.kind]?.ev:t==='ec'?(PK[d.kind]?.ec||d.ec)&&!PK[d.kind]?.src:PK[d.kind]?.ef,
  pd=F&&F.k==='pdev'&&C.plomb[F.id],where=d=>{const r=roomAt(d.lvl,d.x,d.y);return r?r.n:lvlName(d.lvl)};
  if(F&&F.k==='pt')o.push(`<button class="lgx" data-p3="" title="Revoir toute la plomberie" style="--c:${PCOL[F.t]}"><i></i><span>${PNAME[F.t]}</span>${XI}</button>`);
  else if(pd)o.push(`<button class="lgx" data-p3="" title="Revoir toute la plomberie" style="--c:#2e86de"><i></i><span>${esc(PK[pd.kind]?.n||'Équipement')} · ${esc(where(pd))}</span>${XI}</button>`);
  for(const t of['ef','ec','ev']){const L=P.filter(d=>inNet(d,t));if(!L.length)continue;const k='p'+t,op=S.ugOpen===k,has=F&&F.k==='pt'&&F.t===t||pd&&inNet(pd,t);
   o.push(`<div class="lgw"><button class="lgc${has?' has':''}" data-ug="${k}" aria-expanded="${op}" style="--c:${PCOL[t]}"><i></i>${PNAME[t]}<small>${L.length}</small></button>${op?`<div class="lgp" role="menu"><b>${PNAME[t]}</b><button data-p3="net:${t}" role="menuitem" aria-pressed="${!!(F&&F.k==='pt'&&F.t===t)}"><span>Tout le réseau</span><small>${pl(L.length,'équipement')}</small></button>${L.map(d=>`<button data-p3="${esc(d.id)}" role="menuitem" aria-pressed="${!!(pd&&pd.id===d.id)}"><span>${esc(PK[d.kind]?.n||'Équipement')}</span><small>${esc(where(d))}</small></button>`).join('')}</div>`:''}</div>`)}}
 if(S.n3.e&&(S.pnt||cur))o.push(`<span class="lgs cnd">${Object.values(CND).map(c=>`<i style="--c:${c[1]}"></i>${c[0]}`).join('')}</span>`);
 if(!S.n3.e&&!S.n3.p&&(S.phone||S.color!=='type')){const R=visLevels().flatMap(l=>roomsOf(l.id));if(R.length)o.push(roomLeg(R))}
 return o.length?`<div class="tz-bot"><div class="lgb${legFull?' full':''}"${S.phone?` role="button" tabindex="0" aria-expanded="${legFull}" title="Toucher pour ${legFull?'replier':'afficher'} les libellés"`:''}>${o.join('')}</div></div>`:''}
// téléphone : la légende 3D se replie en pictos et nombres ; un toucher affiche les libellés (audit passe 2, N20)
let legFull=false;
document.addEventListener('click',e=>{if(!S.phone)return;const l=e.target.closest('.tz-bot .lgb');if(!l||e.target.closest('button'))return;legFull=!legFull;l.classList.toggle('full',legFull);l.setAttribute('aria-expanded',String(legFull))});
import { $, C, S, esc, levels, lvlName, roomsOf, tasks, uid, unit } from './state';
import { V } from './vars';
import { bas, replier } from './zoom';
import { menuPlan } from './menu';
import { choixVue } from './onglets';
import { film } from './frise';
import { etiquettesVisibles } from './releve';

export const IC={marche:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.200 4.500a1.800 1.800 0 1 0 3.600 0a1.800 1.800 0 1 0-3.600 0M12 7v7l-3 7M12 14l3.500 7M7.500 11.500 12 8l4.500 3"/></svg>',vue:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M2.5 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z"/><circle cx="12" cy="12" r="3"/></svg>',pass:'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M0 12h4M12 12h4" stroke="currentColor" stroke-width="3.5"/><path d="M4 10.7h8M4 13.3h8" stroke="currentColor" stroke-width="1.2" stroke-dasharray="1.8 1.4"/></svg>',niv:'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 2.5h12M2 13.5h12M8 4.5v7M6 6.3 8 4.5l2 1.8M6 9.7l2 1.8 2-1.8"/></svg>',multi:'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="1.5" y="1.5" width="8" height="8" rx="1" stroke-dasharray="2 1.5"/><rect x="6.5" y="6.5" width="8" height="8" rx="1"/></svg>',sel:'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2l10 5-4.5 1.5L7 13z" fill="currentColor"/></svg>',
 pan:'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1v14M1 8h14M8 1 6 3m2-2 2 2M8 15l-2-2m2 2 2-2M1 8l2-2M1 8l2 2m12-2-2-2m2 2-2 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
 door:'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 14h12M3 14V3.5M3 3.5A10.5 10.5 0 0 1 13.5 14" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
 dim:'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4v8M14 4v8M2 8h12" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M4.5 6.5l-2.5 1.5 2.5 1.5M11.5 6.5l2.5 1.5-2.5 1.5" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>',
 tape:'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="5" width="13" height="6" rx="1" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4 5v2.5M6.5 5v1.5M9 5v2.5M11.5 5v1.5" stroke="currentColor" stroke-width="1.3"/></svg>',
 beam:'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3.5h12M2 12.5h12M8 3.5v9" fill="none" stroke="currentColor" stroke-width="2"/></svg>',stair:'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 14.5h4v-4h4v-4h4v-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
 win:'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="5.5" width="13" height="5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M1.5 8h13" stroke="currentColor" stroke-width="1.2"/></svg>',
 drop:'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5C8 1.5 3 7 3 10a5 5 0 0 0 10 0c0-3-5-8.5-5-8.5z" fill="currentColor"/></svg>',
 bolt:'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 1 3 9h4.5L6 15l7-8.5H8.5z" fill="currentColor"/></svg>',
 calq:'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5 15 5 8 8.5 1 5z" fill="currentColor"/><path d="M1 8l7 3.5L15 8M1 11l7 3.5 7-3.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
 wall:'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 13.5V6h7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"/><circle cx="13" cy="6" r="2" fill="currentColor"/></svg>',
 draw:'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="3" width="12" height="10" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2"/><path d="M8 5v6M5 8h6" stroke="currentColor" stroke-width="2"/></svg>'};
/** Niveaux empilés comme une coupe de la maison : le plus haut en haut, le sol souligné. */
const short=n=>String(n).replace(/rez[- ]de[- ]chauss[ée]e/i,'RDC').replace(/sous[- ]sol/i,'S-sol').replace(/^[ée]tage\s*/i,'Ét. ').trim();
const lname=n=>`<span class="ln">${esc(n)}</span><span class="ls">${esc(short(n))}</span>`;
const compact=()=>matchMedia('(max-width:860px)').matches;
const PEN='<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 13.5l.7-3L11 2.7l2.3 2.3-7.8 7.8zM9.5 4.2l2.3 2.3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const TRASH='<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4h10M6 4V2h4v2M4.5 4l.8 10h5.4l.8-10" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
/** Ce que contient un niveau, en clair (« 3 pièces, 2 ouvertures »). */
function lvlContent(id){const n=[[roomsOf(id).length,'pièce'],[wallsOf(id).length,'mur'],[itemsOf(id).length,'élément'],[opens(id).length,'ouverture'],[devs(id).length+pdevs(id).length,'équipement']].filter(x=>x[0]);return n.map(x=>pl(x[0],x[1])).join(', ')}
/** Supprime un niveau et tout ce qu'il contient (annulable). Le sol passe au niveau le plus proche si besoin. */
export function delLevel(id){const l=C.levels[id],L=levels();if(!l||L.length<2)return;
 const rs=roomsOf(id),os=opens(id),es=devs(id),ps=pdevs(id),ws=wallsOf(id),its=itemsOf(id),rest=L.filter(x=>x.id!==id);
 const near=rest.slice().sort((a,b)=>Math.abs(a.o-l.o)-Math.abs(b.o-l.o)||b.o-a.o)[0];
 S.confirm=null;S.lvlAsk=null;S.lvlOpen=false;S.sel=null;S.selO=null;if(S.lvl===id)S.lvl=near.id;if(S.planShow)S.planShow=S.planShow.filter(x=>x!==id);if(Array.isArray(S.view3))S.view3=S.view3.filter(x=>x!==id);
 commit(`« ${l.n} » supprimé`,()=>{ps.forEach(x=>del('plomb',x.id));ws.forEach(x=>del('walls',x.id));its.forEach(x=>del('items',x.id));rs.forEach(r=>del('rooms',r.id));os.forEach(o=>del('openings',o.id));es.forEach(x=>del('elec',x.id));del('levels',id);
  if(l.ground&&!rest.some(x=>x.ground))put('levels',{...near,ground:true})})}
function lvlStack(items,canAdd){
 const L=levels(),cur=C.levels[S.lvl],ask=S.lvlAsk&&S.lvlAsk===S.lvl&&cur,what=cur?lvlContent(cur.id):'';
 const delb=canAdd&&cur&&L.length>1?(ask?`<div class="lvask" role="alert"><span>Supprimer « ${esc(cur.n)} »${what?` et ${esc(what)}`:''} ?${what?'':' Il est vide.'}</span><button class="b s dz" data-lvlrm="${esc(cur.id)}">Supprimer</button><button class="b s" data-lvlno>Garder</button></div>`:`<button class="dell" data-lvlask title="Supprimer le niveau « ${esc(cur.n)} »" aria-label="Supprimer le niveau « ${esc(cur.n)} »">${TRASH}<span class="ln">Supprimer</span></button>`):'';
 const acts=canAdd&&cur?`<div class="lvact"><button class="dell" data-lvlren title="Renommer le niveau « ${esc(cur.n)} » (double-clic sur le niveau)" aria-label="Renommer le niveau « ${esc(cur.n)} »">${PEN}<span class="ln">Renommer</span></button>${ask?'':delb}</div>${ask?delb:''}`:'';
 return`<div class="tz-lvl"${S.phone||bas()||S.lvlOpen?'':' hidden'}><div class="lvls${S.lvlOpen||bas()?' open':''}" role="group" aria-label="Niveaux">${canAdd?'<button class="addl" data-addlvl="1" title="Ajouter un étage au-dessus">+ Étage</button>':''}${items}${canAdd?'<button class="addl" data-addlvl="-1" title="Ajouter un sous-sol">+ Sous-sol</button>':''}${acts}${canAdd&&!S.phone?`<button class="dell" data-nivset title="Épaisseur des murs, hauteur des niveaux, unité">${IC.niv}<span class="ln">Murs et hauteurs</span></button>`:''}</div></div>`}
const CHEV='<svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** Le niveau affiché, en haut du plan et de la 3D : la liste des niveaux s'ouvre dessous. */
const lvlBtn=nom=>S.phone||bas()?'':`<div class="grp lvlg"><button data-lvlmenu aria-expanded="${!!S.lvlOpen}" title="Changer de niveau">${NIV}<span class="lbl" data-court="${esc(nom==='Toute la maison'?'Tout':short(nom))}">${esc(nom)}</span>${CHEV}</button></div>`;
const NIV='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 9 4.5-9 4.5-9-4.5ZM3 12l9 4.5 9-4.5M3 16.500 12 21l9-4.500"/></svg>';
/** Renommer un niveau directement dans la pile : Entrée ou clic ailleurs valide, Échap annule. */
function lvlRename(id){if(S.ro||!C.levels[id])return;S.lvlEdit=id;S.lvlAsk=null;S.lvlOpen=true;toolsUI()}
function lvlSave(inp,keep){if(inp.dataset.done)return;inp.dataset.done='1';const l=C.levels[inp.dataset.lvlname];S.lvlEdit=null;S.lvlOpen=false;
 const n=inp.value.trim().slice(0,40);if(!keep||!l||!n||n===l.n){toolsUI();return}
 commit('Niveau renommé',()=>put('levels',{...l,n}))}
/** Barre du bas : cinq outils, le reste dans « Autres » (refonte, étape 2). Leurs réglages sont dans la fiche, à droite. */
/** 3D : tout ce qui change ce qu'on voit, dans un seul menu « Vue ». */
function vue3(){const n=v3set().length,c=(a,on,ic,t,d)=>`<button ${a} role="menuitemcheckbox" aria-checked="${!!on}" aria-pressed="${!!on}">${ic}<span><b>${t}</b><small>${d}</small></span></button>`,N=N3(),op=S.tmenu==='vue3',
 I=(n!==1?c('data-ex',S.explode,IC.calq,'Étages écartés','Pour voir dans chaque niveau'):'')+(n&&!N?c('data-det',S.detail,IC.sel,'Détails','Murs transparents, portes et structure'):'')+(S.view3==='all'&&!S.explode&&!N?c('data-roof',S.roof,IC.stair,'Toit','Le montrer ou le retirer'):'')+(N?'':c('data-col',S.color!=='type',IC.dim,'Où sont les travaux','Un repère dans chaque pièce'))
  +c('data-n3="e"',S.n3.e,IC.bolt,'Électricité','Tableau, câbles et prises')+(S.n3.e?c('data-pnt',S.pnt,IC.bolt,'Conducteurs','Phase, neutre et terre'):'')+c('data-n3="p"',S.n3.p,IC.drop,'Plomberie','Arrivées et évacuations');
 return `<div class="grp"><div class="tmw tmw-vue"><button data-tmenu="vue3" aria-haspopup="true" aria-expanded="${op}">${IC.vue}<span class="lbl">Vue</span><svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2"/></svg></button><div class="tmenu tmvue" role="menu" aria-label="Vue"${op?'':' hidden'}>${I}</div></div></div>`}
/** Électricité, plomberie : les trois équipements les plus posés, les autres dans une liste, les circuits et les listes de matériel à la fin. */
function reseauDock(){const pl=PL(),K=DK(),att=pl?'data-pk':'data-devk',cours=pl?['evier','wc','douche']:['prise','inter','dcl'],nom={dcl:'Point lumineux',inter:'Interrupteur',prise:'Prise'},pose=S.tool==='dev'?dKind():'',
 sel=`<button class="gros" data-tool="select" title="Choisir un élément (V)" aria-pressed="${S.tool==='select'}"><i aria-hidden="true">${IC.sel}</i><span class="lbl">Choisir</span></button>`,
 g=k=>`<button class="gros" ${att}="${k}" aria-pressed="${pose===k}" title="Placer : ${esc(K[k].n)}"><i aria-hidden="true">${dIcon(k)}</i><span class="lbl">${nom[k]||esc(K[k].n)}</span></button>`,
 autre=pose&&!cours.includes(pose),
 L=Object.entries(pl?PF:EF).map(([f,n])=>[n,Object.keys(K).filter(k=>K[k].f===f&&!cours.includes(k))]).filter(x=>x[1].length),
 b=(a,ic,t,on)=>`<button ${a} role="menuitem"${on?' aria-pressed="true"':''}>${ic}<span><b>${t}</b></span></button>`,
 menu=(S.ro?'':L.map(([n,ks])=>`<p class="tmg">${n}</p>${ks.map(k=>b(`${att}="${k}"`,dIcon(k),esc(K[k].n),pose===k)).join('')}`).join(''))
  +`<p class="tmg">${pl?'Le réseau':'L\'installation'}</p>`+b('data-reseau',IC.dim,pl?'Débits, tuyaux et vérifications':'Circuits et vérifications')+(pl?'':b('data-etab',IC.bolt,'Tableau électrique et disjoncteurs'))+b(pl?'data-pmat':'data-emat',IC.tape,'Liste de matériel')+b('data-tool="pan"',IC.pan,'Déplacer le plan',S.tool==='pan');
 return `<div class="grp gros5 resd" role="group" aria-label="Outils">${sel}${S.ro?'':cours.map(g).join('')}
 <div class="tmw tmw-plus"><button class="gros" data-tmenu="plus" aria-expanded="${S.tmenu==='plus'}" aria-haspopup="true"${autre||S.tool==='pan'?' aria-pressed="true"':''}><i aria-hidden="true">${autre?dIcon(pose):S.tool==='pan'?IC.pan:POINTS}</i><span class="lbl">${autre?esc(K[pose].n.split(/ [(\/]/)[0]):S.tool==='pan'?'Déplacer':'Autres'}</span></button><div class="tmenu tmres" role="menu"${S.tmenu==='plus'?'':' hidden'}><div class="tmc">${menu}</div></div></div></div>`}
const POINTS='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg>';
function planDock(){const ro=S.ro,p=k=>`aria-pressed="${S.tool===k}"`,g=(k,l,t)=>`<button class="gros" data-tool="${k}" title="${t}" ${k==='door'?`aria-pressed="${S.tool==='door'}"`:p(k)}><i aria-hidden="true">${{select:IC.sel,draw:IC.draw,wall:IC.wall,door:IC.door,win:IC.win}[k]}</i><span class="lbl">${l}</span></button>`,
 b=(k,ic,l,t,x='')=>`<button data-tool="${k}" ${p(k)} role="menuitem">${ic}<span><b>${l}${x?` <kbd>${x}</kbd>`:''}</b><small>${t}</small></span></button>`,
 choix=['room','open','wall','side','item'].includes(S.v.k),pris={stair:['Escalier',IC.stair],struct:['Structure',IC.beam],metre:['Mètre',IC.tape],cote:['Cote',IC.dim],pan:['Déplacer',IC.pan]}[S.tool];
 const autres=(ro?'':b('stair',IC.stair,'Escalier','Il monte vers le niveau du dessus','G')+b('struct',IC.beam,'Poutre ou poteau','IPN, bois, béton','I'))
  +`<button data-calque role="menuitem" aria-pressed="${S.v.k==='calque'}">${IC.calq}<span><b>Importer un plan</b><small>Une photo ou un PDF à décalquer</small></span></button>`
  +b('metre',IC.tape,'Mètre','Mesurer une distance et poser un repère','T')+(ro?'':b('cote',IC.dim,'Cote','Écrire une longueur sur le plan','K')
  +`<button data-mpick role="menuitem"${choix?'':' disabled'}>${IC.multi}<span><b>Choisir plusieurs éléments</b><small>${choix?'Ajouter des éléments à la sélection':'Choisissez d\'abord un élément'}</small></span></button>`)
  +b('pan',IC.pan,'Déplacer le plan','Ou la barre d\'espace, en glissant','H');
 return `<div class="grp gros5" role="group" aria-label="Outils">${g('select','Choisir','Choisir un élément du plan (V)')}${ro?'':g('draw','Pièce','Tracer une pièce (R)')+g('wall','Mur','Tracer un mur, trait par trait (M)')+g('door','Porte','Poser une porte ou un passage (D)')+g('win','Fenêtre','Poser une fenêtre (F)')}
 <div class="tmw tmw-plus"><button class="gros" data-tmenu="plus" aria-expanded="${S.tmenu==='plus'}" aria-haspopup="true"${pris||S.v.k==='calque'?' aria-pressed="true"':''}><i aria-hidden="true">${pris?pris[1]:POINTS}</i><span class="lbl">${pris?pris[0]:'Autres'}</span></button><div class="tmenu" role="menu"${S.tmenu==='plus'?'':' hidden'}>${autres}</div></div></div>`}
/* Barre du haut trop large (plan ou 3D, 861–1180 px) : elle se replie par étapes, sans jamais défiler en cachette
   (audit passe 3, P6) : Affichage en icône, calques en icônes, « Après travaux » → « Après », libellés 3D raccourcis. */
function foldTop(t){const tp=t.querySelector('.tz-top');if(!tp||!tp.clientWidth)return;const end=()=>tp.lastElementChild?tp.lastElementChild.getBoundingClientRect().right:0,over=()=>end()>tp.getBoundingClientRect().right+2;
 if(!over()){keepDisp(t);return}
 const steps=[()=>tp.classList.add('tight'),()=>{const l=tp.querySelector('[data-court]');if(l){l.parentElement.setAttribute('aria-label',l.textContent);l.textContent=l.dataset.court}},()=>tp.querySelector('[data-disp]')?.classList.add('nolbl'),
  ()=>{const b=tp.querySelector('[data-phase=projet]');if(b)for(const x of[b,b.previousElementSibling]){x.setAttribute('aria-label',x.textContent);x.textContent=x.textContent.split(' ')[0]}},
  ()=>tp.classList.add('serre'),()=>tp.classList.add('deux')];
 for(const f of steps){f();if(!over())break}
 keepDisp(t)}
/** La liste des niveaux s'ouvre sous son bouton. */
function placeLvl(t){const l=t.querySelector('.tz-lvl:not([hidden])'),b=t.querySelector('[data-lvlmenu]');if(!l||!b)return;const T=t.getBoundingClientRect(),r=b.parentElement.getBoundingClientRect();l.style.left=Math.max(8,Math.min(r.left-T.left,T.width-l.offsetWidth-8))+'px';l.style.top=r.bottom-T.top+8+'px'}
/** Menu « Affichage » : décalé vers la gauche s'il sort de la zone du plan (audit passe 4, Q15). */
function keepDisp(t){const m=t.querySelector('.dispm');if(!m||compact())return;const d=m.getBoundingClientRect().right-(t.getBoundingClientRect().right-12);if(d>0)m.style.left=-d+'px'}
/** Choix posés au-dessus de la barre du bas (mur, porte, fenêtre, poutre, mètre) : resserrés au-delà de deux lignes ; l'aide se range au-dessus d'eux (audit passe 4, Q15). */
function stackOkp(t){const g=t.querySelector('.tz-okp>.grp');if(g&&g.offsetHeight>100)g.classList.add('serre');document.documentElement.style.setProperty('--okh',g&&g.offsetHeight?g.offsetHeight+16+'px':'0px')}
/** Barres du plan et de la 3D : redessinées en gardant le focus (audit passe 4, Q6). Les champs de longueur gèrent le leur. */
export function toolsUI(){const t=$('#tools'),a=document.activeElement,lv=a&&a.dataset&&a.dataset.lvlname,k=a&&!a.matches('input')?mark(t,a):null;
 drawTools();if(k&&!t.contains(document.activeElement))refocus(t,k);else if(lv&&!t.querySelector('.lvin')&&!t.contains(document.activeElement))t.querySelector(`[data-lvl="${lv}"]`)?.focus({preventScroll:true})}
function drawTools(){
 // Débutant (un seul niveau, moins de 3 pièces) : Toit, + Étage et + Sous-sol attendent la 3e pièce (audit passe 2, N14)
 const early=!S.ro&&levels().length<=1&&Object.values(C.rooms).filter(r=>r.type!=='exterieur').length<3;
 const L=levels(),t=$('#tools');let aide='';
 if(!L.length||!S.ready){t.innerHTML='';$('#hint').innerHTML='';return}
 if(!S.phone)precharger3();
 if(S.mode==='plan'){
  const EL=NET(),lay=S.roofEd&&!EL||!S.phone&&(bas()||innerWidth<861)?`<div class="grp phg" role="group" aria-label="Avant ou après travaux"><button data-phase="existant" aria-pressed="${phase()==='existant'}">Avant travaux</button><button data-phase="projet" aria-pressed="${phase()==='projet'}">Après travaux</button></div>`:'';
  const bare=!Object.keys(C.rooms).length&&!EL; // maison sans pièce : ni calques ni affichage (constat 6)
  t.innerHTML=`<div class="tz-top">${S.phone?'':choixVue('maison')}${lvlBtn(S.roofEd&&!EL?'Toit':lvlName(S.lvl))}${bare||S.roofEd&&!EL||S.phone?'':dispUI(!!EL)}${bare?'':lay}${EL?'<div class="grp"><button data-layer="archi">Revenir aux pièces</button></div>':''}</div>
  ${lvlStack((early?'':roofBtn())+(pshow().length?'<button class="addl solo" data-lvlsolo title="Masquer les niveaux affichés en transparence">Seul ce niveau</button>':'')+L.slice().reverse().map(l=>l.id===S.lvlEdit&&!S.ro?`<input class="lvin${l.ground?' gnd':''}" data-lvlname="${esc(l.id)}" value="${esc(l.n)}" maxlength="40" aria-label="Nouveau nom du niveau" enterkeyhint="done">`:`<div class="lvr${l.ground?' gnd':''}"><button data-lvl="${esc(l.id)}" aria-pressed="${l.id===S.lvl&&!S.roofEd}" class="${pshow().includes(l.id)?'ovl':''}" style="--oc:${ovCol(l.id)}" title="${esc(l.n)}">${lname(l.n)}</button>${l.id===S.lvl?'<span class="lvc"></span>':`<button class="lvc" data-lvov="${esc(l.id)}" aria-pressed="${pshow().includes(l.id)}" style="--oc:${ovCol(l.id)}" title="${pshow().includes(l.id)?'Masquer':'Afficher en transparence'} « ${esc(l.n)} »" aria-label="${pshow().includes(l.id)?'Masquer':'Afficher en transparence'} ${esc(l.n)}">${IC.calq}</button>`}</div>`).join(''),!S.ro&&!early)}
  <div class="tz-dock">${EL?reseauDock():planDock()}</div>
  <div class="tz-zoom"><div class="grp vert" role="group" aria-label="Zoom"><button data-zoom="1" aria-label="Zoomer" title="Zoomer (+)">+</button><button data-zoom="0" aria-label="Voir tout le niveau" title="Voir tout (Maj+1 ou Origine)" class="zfit">${Z.free?Math.round(Z.k*100)+'%':'Tout'}</button><button data-zoom="-1" aria-label="Dézoomer" title="Dézoomer (−)"${Z.k<=ZMIN?' disabled':''}>−</button></div></div>`;
  const hn={wall:V.wc?(compact()?`Touchez pour poser le point suivant, puis ajustez sa longueur (${unit()}) dans le champ affiché · touchez à nouveau le dernier point pour terminer`:`Touchez pour poser le point suivant, ou tapez une longueur en ${unit()} puis Entrée · touchez à nouveau le dernier point ou Échap pour terminer · Maj : angle libre`):'Touchez le point de départ du mur (ou glissez pour un seul trait). Les extrémités s\'accrochent aux murs et aux pièces.',struct:(SK[S.structKind]||SK.ipn).k==='poteau'?'Touchez le plan pour poser un poteau : il s\'accroche aux angles et aux murs.':V.sc?'Touchez le second appui de la poutre (Échap pour annuler).':'Touchez le premier appui de la poutre, puis le second : elle s\'accroche aux murs et aux angles.',stair:'Touchez le plan pour poser un escalier : il monte vers le niveau du dessus et se colle aux murs. Réglez ensuite son sens et sa longueur dans le menu.',draw:'Glissez pour tracer une pièce : elle se règle au centimètre et se colle aux murs voisins. Les pointillés montrent le niveau du dessous.',
   cal:S.cal.length===2?'Indiquez la distance réelle dans le panneau.':S.cal.length?'Touchez le second point.':'Touchez le début d\'une cote ou d\'un mur dont vous connaissez la longueur.',
   bg:'Glissez pour aligner le plan importé avec vos pièces.',
   dev:`Touchez le plan pour placer : ${esc(DK()[dKind()].n.toLowerCase())}.`,door:S.lastDoor==='passage'?'Touchez un mur pour y ouvrir un passage sans porte.':`Touchez un mur pour poser une ${esc(OK[S.lastDoor].n.toLowerCase())} ; elle s'ouvre du côté où vous touchez.`,win:`Touchez un mur pour poser une ${esc(OK[S.lastWin].n.toLowerCase())}.`,cote:V.ct?(V.ct.b?'Éloignez la ligne de cote puis touchez pour la poser (Échap pour annuler).':'Touchez le second point de la cote (Maj : angle libre).'):'Cote : touchez deux points (faces de murs, angles, tableaux…), puis la position de la ligne de cote.',metre:V.mt?(V.mt.u?'Éloignez-vous du mur : le repère reste parallèle. Touchez pour le poser, ou tapez la distance puis Entrée (Échap pour annuler).':'Touchez le second point, ou tapez la distance puis Entrée (Échap pour annuler).'):'Touchez deux points pour mesurer. En partant d\'un mur, vous tracez un repère parallèle.',pan:'Main : glissez pour vous déplacer dans le plan. V pour revenir à la sélection.'}[S.tool]||(etiquettesVisibles()&&S.tool==='select'?`Les petits chiffres sur les murs sont leurs épaisseurs, en ${unit()}. `:'')+(S.tool==='select'&&!compact()?'Glissez pour sélectionner dans un cadre (vers la droite : ce qui est dedans, vers la gauche : ce qu\'il touche). Espace ou clic molette pour vous déplacer, la molette pour zoomer.':'Glissez le fond pour vous déplacer, la molette pour zoomer.');
  // barre encore invisible (on revient d'une page pleine largeur) : on recalcule quand elle aura sa taille (audit passe 2, N3)
  {const dk=t.querySelector('.tz-dock');if(dk&&!dk.clientWidth&&!S.phone&&!bas()&&(V.tRetry||0)<20){V.tRetry=(V.tRetry||0)+1;requestAnimationFrame(()=>{if(S.mode==='plan')toolsUI()})}else V.tRetry=0}
  // barre du bas trop large : elle se resserre, chaque outil garde son nom
  {const dk=t.querySelector('.tz-dock');if(dk&&dk.scrollWidth>dk.clientWidth+2)dk.classList.add('tight')}
  // menu ouvert : placé à l'écran au-dessus de son bouton (la barre peut défiler sur petit écran)
  {const m=t.querySelector('.tmenu:not([hidden])');if(m){const r=m.parentElement.querySelector('[data-tmenu]').getBoundingClientRect(),st=$('#stage').getBoundingClientRect();
   m.style.position='fixed';m.style.right='auto';m.style.left='0px';m.style.top='0px';m.style.bottom='auto';const o=m.getBoundingClientRect(); // un ancêtre transformé décale le repère : on corrige
   const L=Math.max(st.left+8,Math.min(r.left,st.right-o.width-8)),T=Math.max(st.top+8,r.top-10-o.height);m.style.left=(L-o.left)+'px';m.style.top=(T-o.top)+'px'}}
  const inp=t.querySelector('.lvin');if(inp){inp.focus();inp.select()}
  $('#plan').style.cursor=V.space||S.tool==='pan'?'grab':S.tool==='wall'&&!EL?'crosshair':'';
  aide=hn+kbHint();$('#hint').innerHTML=hintBox(aide);
  if(S.roofEd&&!EL){const dk=t.querySelector('.tz-dock');if(dk){dk.classList.remove('tight');dk.innerHTML=S.phone||bas()||innerWidth<861?roofDock():'';if(dk.scrollWidth>dk.clientWidth+2){dk.classList.add('tight');for(const[q,n]of[['sec','+ Pan'],['win','+ Fenêtre']]){const b=dk.querySelector(`[data-radd=${q}]`);if(b){b.setAttribute('aria-label',b.textContent);b.textContent=n}}}}t.querySelectorAll('.tz-okp').forEach(x=>x.remove());{const ok=roofOkp();if(ok&&dk)dk.insertAdjacentHTML('beforebegin',ok)}$('#plan').style.cursor='';aide=roofHint();$('#hint').innerHTML=`<span>${aide}</span>`}
 }else{
  t.innerHTML=`${lvlStack(`<button data-v3="all" aria-pressed="${!v3set().length}" title="Afficher tous les niveaux" class="all"><span class="ln">Toute la maison</span><span class="ls">Tout</span></button>${L.slice().reverse().map(l=>`<button data-v3="${esc(l.id)}" aria-pressed="${v3set().includes(l.id)}"${l.ground?' class="gnd"':''} title="${esc(l.n)}">${lname(l.n)}</button>`).join('')}`,false)}
  ${legend()}<div class="tz-top">${S.phone?'':choixVue('maison')}${lvlBtn(v3set().length===1?lvlName(v3set()[0]):v3set().length?`${v3set().length} niveaux`:'Toute la maison')}${vue3()}</div>${N3()||S.film||!Object.keys(C.rooms).length?'':`<div class="tz-dock tz-3d"><button class="b p" data-walk="" title="Se promener dans la maison à hauteur d'yeux (pièce choisie, sinon la plus grande du rez-de-chaussée)">${IC.marche}Visiter</button>${tasks().length?'<button class="b" data-film="1">Voir le chantier avancer</button>':''}</div>`}`;
  // rotation et zoom sans souris ni doigt (audit passe 4, Q68) ; au téléphone, le doigt suffit et la place manque
  if(!S.phone&&Object.keys(C.rooms).length)t.insertAdjacentHTML('beforeend',`<div class="tz-zoom tz-v3"><div class="grp vert" role="group" aria-label="Tourner et zoomer la maison 3D"><button data-v3d="left" aria-label="Tourner la vue vers la gauche" title="Tourner vers la gauche (←)">${ROT(1)}</button><button data-v3d="right" aria-label="Tourner la vue vers la droite" title="Tourner vers la droite (→)">${ROT(-1)}</button><button data-v3d="in" aria-label="Zoomer" title="Zoomer (+)">+</button><button data-v3d="fit" aria-label="Voir toute la maison" title="Voir toute la maison (Origine)" class="zfit">Tout</button><button data-v3d="out" aria-label="Dézoomer" title="Dézoomer (−)">−</button></div></div>`);
  // les boutons de la vue restent au-dessus de la légende, même sur deux lignes
  {const z=t.querySelector('.tz-v3'),lg=t.querySelector('.lgb');if(z&&lg)z.style.bottom=t.getBoundingClientRect().bottom-lg.getBoundingClientRect().top+10+'px'}
  if(S.walk)t.innerHTML=WK.walkBar();
  $('#hint').innerHTML='';
  // la liste dépliée ne doit pas sortir de la vue : on la limite à la place au-dessus de la barre (elle défile au-delà)
  const lp=t.querySelector('.lgp');if(lp){const top=t.getBoundingClientRect().top,b=lp.parentElement.getBoundingClientRect().top;lp.style.maxHeight=Math.max(120,b-top-18)+'px'}
 }
 foldTop(t);placeLvl(t);stackOkp(t);replier(t,aide);menuPlan();
 placeToast();
}
export function addLevel(dir){const L=levels(),id=uid('l');let o,n,h=2.5,ground=false;
 if(!L.length){o=1;n='Rez-de-chaussée';h=2.6;ground=true}
 else if(dir>0){o=L[L.length-1].o+1;const g=L.find(x=>x.ground)||L[0],above=L.filter(l=>l.o>g.o).length;n=above?`Étage ${above+1}`:'Étage'}
 else{o=L[0].o-1;n='Sous-sol';h=2.2}
 S.lvl=id;S.sel=null;S.tool='draw';S.v={k:'home'};
 commit(L.length?'Niveau ajouté':'',()=>put('levels',{id,n,h,o,ground}))}

/** Prend un outil : le tracé en cours est abandonné, et l'élément choisi laisse la place au menu de l'outil.
    `pose` : « passage » pour le bouton Passage ; le bouton Porte revient à la dernière vraie porte. */
export function prendreOutil(t,pose=''){S.tmenu=null;V.mt=null;V.ct=null;V.mth=null;S.tool=t;S.cal=[];S.hov=null;endChain();V.whov=null;V.sc=null;V.shov=null;
 if(t==='door'){if(pose){if(S.lastDoor!==pose)V.porte=S.lastDoor;S.lastDoor=pose}else if(S.lastDoor==='passage')S.lastDoor=V.porte||'porte'}
 const v=S.v.k;
 if(t!=='select'&&S.selW)S.selW=null;if(t!=='select')S.selO=null;if(t==='draw')S.sel=null;
 if(v==='calque'||t!=='select'&&['wall','open','side'].includes(v)||t==='draw'&&v==='room'||!['select','pan'].includes(t)&&v==='item')S.v={k:'home'};
 if(S.v.k!==v)sheet();toolsUI();drawPlan()}
/** Ajoute ou retire un niveau affiché en calque dans le plan. */
function togOverlay(id){const s=pshow();S.planShow=s.includes(id)?s.filter(x=>x!==id):[...s,id];toolsUI();drawPlan()}
export function init(){
const T=$('#tools');
// la liste d'un usage se referme quand on touche ailleurs
/* Un menu ouvert se ferme dès l'appui. Sur un bouton des barres, on le cache sans rien redessiner : le bouton visé resterait sinon sans clic. */
const cacher=(q,b)=>{$('#tools').querySelector(q)?.setAttribute('hidden','');$('#tools').querySelector(b)?.setAttribute('aria-expanded','false')};
document.addEventListener('pointerdown',e=>{const ici=e.target.closest('#tools');if(S.tmenu&&!e.target.closest('.tmw')){S.tmenu=null;ici?cacher('.tmenu:not([hidden])','[data-tmenu]'):toolsUI()}if(S.ugOpen&&!e.target.closest('.lgw')){S.ugOpen=null;toolsUI()}if(S.lvlOpen&&!bas()&&!e.target.closest('.tz-lvl,[data-lvlmenu]')&&!S.lvlEdit){S.lvlOpen=false;ici?cacher('.tz-lvl','[data-lvlmenu]'):toolsUI()}},true);
// Échap ferme d'abord le menu ouvert, où que soit le focus
document.addEventListener('keydown',e=>{if(e.key!=='Escape'||!(S.lvlOpen&&!S.lvlEdit&&!bas()||S.dispOpen||S.tmenu))return;e.preventDefault();e.stopPropagation();const q=S.lvlOpen?'[data-lvlmenu]':S.dispOpen?'[data-disp]':'[data-tmenu]';S.lvlOpen=S.dispOpen=false;S.lvlAsk=S.tmenu=null;toolsUI();T.querySelector(q)?.focus({preventScroll:true})},true);
T.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.tmenu){e.preventDefault();S.tmenu=null;toolsUI();return}const i=e.target.closest('.lvin');if(!i)return;e.stopPropagation();if(e.key==='Enter'){e.preventDefault();lvlSave(i,true)}else if(e.key==='Escape'){e.preventDefault();lvlSave(i,false)}});
T.addEventListener('focusout',e=>{const i=e.target.closest&&e.target.closest('.lvin');if(i)lvlSave(i,true)});
$('#tools').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.tmenu){S.tmenu=S.tmenu===d.tmenu?null:d.tmenu;toolsUI();$('#tools').querySelector('.tmenu:not([hidden]) button')?.focus({preventScroll:true});return}
 if(d.lvlmenu!==undefined){S.lvlOpen=!S.lvlOpen;S.lvlAsk=null;S.dispOpen=false;toolsUI();return}
 if(d.calque!==undefined||d.devk||d.pk||['reseau','etab','emat','pmat','film','walk'].some(k=>d[k]!==undefined))S.tmenu=null;
 if(d.layer||d.roofed!==undefined)S.dispOpen=S.lvlOpen=false;
 if(d.lvov){togOverlay(d.lvov);return}
 if(d.lvl&&d.lvl!==S.lvl&&S.mode==='plan'&&(e.shiftKey||e.ctrlKey||e.metaKey)){togOverlay(d.lvl);return}
 // Double-clic (le niveau est redessiné entre les deux clics : on compare l'heure du clic précédent)
 if(d.lvl){const t=Date.now(),dbl=V.lvlClick&&V.lvlClick.id===d.lvl&&t-V.lvlClick.t<450;V.lvlClick={id:d.lvl,t};if(dbl&&!lvlC()){V.lvlClick=null;S.lvl=d.lvl;lvlRename(d.lvl);return}}
 if((d.lvl&&d.lvl===S.lvl||d.v3&&!S.lvlOpen)&&lvlC()){S.lvlOpen=!S.lvlOpen;toolsUI();return}
 if(d.ug){S.ugOpen=S.ugOpen===d.ug?null:d.ug;toolsUI();return}
 if(d.c3!==undefined){const F=foc3(),on=F&&F.k==='circ'&&F.id===d.c3;S.sel=null;S.selD=null;S.circFocus=null;S.ugOpen=null;
  if(!d.c3||on)S.v={k:'home'};else{S.layer='elec';S.v={k:'circ',id:d.c3}}
  build3();sheet();toolsUI();return}
 if(d.p3!==undefined){const F=foc3(),v=d.p3;S.sel=null;S.ugOpen=null;S.layer='plomb';
  if(!v||(v.startsWith('net:')&&F&&F.k==='pt'&&F.t===v.slice(4))||(F&&F.k==='pdev'&&F.id===v)){S.selD=null;S.v={k:'home'}}
  else if(v.startsWith('net:')){S.selD=null;S.v={k:'net3',t:v.slice(4)}}else{S.selD=v;S.v={k:'dev',id:v}}
  build3();sheet();toolsUI();return}
 if(S.ugOpen){S.ugOpen=null;toolsUI()}
 if(d.lvlren!==undefined){lvlRename(S.lvl);return}
 if(d.lvlask!==undefined){S.lvlAsk=S.lvl;toolsUI();return}
 if(d.lvlrm){delLevel(d.lvlrm);S.lvlOpen=false;return}
 if(d.lvlno!==undefined){S.lvlAsk=null;toolsUI();return}
 S.lvlAsk=null;
 if(d.lvl||d.addlvl!==undefined)S.lvlOpen=false;
 if(d.lvlsolo!==undefined){S.planShow=[];S.lvlOpen=false;toolsUI();drawPlan();return}
 // plan : un clic change de niveau (sans calque) ; Maj+clic ou appui long ajoute / retire un niveau en calque
 if(d.lvl&&d.lvl!==S.lvl)S.planShow=[];
 if(d.lvl){exitRoof();S.lvl=d.lvl;S.sel=null;S.selO=null;if(S.v.k==='item')S.v={k:'home'};endChain();if(S.selW){S.selW=null;if(S.v.k==='wall')S.v={k:'home'}}if(S.v.k==='open'||S.v.k==='side')S.v={k:'home'};S.cal=[];if(S.tool==='cal'||S.tool==='bg')S.tool='select';if(S.v.k==='room')S.v={k:'home'};renderAll()}
 else if(d.addlvl!==undefined)addLevel(+d.addlvl<0?-1:1);
 else if(d.calque!==undefined){openCalque()}
 else if(d.layer){setLayer(d.layer)}
 else if(d.zoom!==undefined){const z=+d.zoom;if(z===0)fitPlan();else zoomAt(z>0?1.6:1/1.6)}
 else if(d.tool)prendreOutil(d.tool);
 else if(d.passage!==undefined){prendreOutil('door','passage');if(e.detail)focusPlan()}
 else if(d.v3){// un clic sur un niveau n'affiche que lui ; les clics suivants en ajoutent ou en retirent
  let s=v3set();if(d.v3==='all')s=[];else if(!s.length)s=[d.v3];else if(s.includes(d.v3)){if(s.length>1)s=s.filter(x=>x!==d.v3)}else s=[...s,d.v3];
  S.view3=s.length?s:'all';toolsUI();build3(true)}
 else if(d.v3d)view3(d.v3d);
 else if(d.film){film(true);if(!calm())$('#play').click()}
 else if(d.ex!==undefined){S.explode=!S.explode;toolsUI();build3(true)}
 else if(d.det!==undefined){S.detail=!S.detail;toolsUI();build3()}
 else if(d.col!==undefined){S.color=S.color==='type'?'state':'type';toolsUI();build3()}
 else if(d.pnt!==undefined){S.pnt=!S.pnt;toolsUI();build3()}
 else if(d.n3){const was=N3();S.n3[d.n3]=!S.n3[d.n3];const fit=was!==N3();if(!was&&N3()){S.exPrev=S.explode;S.explode=true}else if(was&&!N3())S.explode=!!S.exPrev;if(!N3()&&['dev','circ','net3'].includes(S.v.k)){S.v={k:'home'};S.selD=null;sheet()}toolsUI();build3(fit)}
 else if(d.roof!==undefined){S.roof=!S.roof;toolsUI();build3()}
});
}
