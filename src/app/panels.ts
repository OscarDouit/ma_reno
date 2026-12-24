// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { blocLiens, blocSuite } from './decalage';
import { mode } from '../account/session';
import { facBlock } from './facade';
import { vRoofEd } from './roofui';
import { prechargerDossier, vDossier, vPrint } from './dossier-vue';
import { vBoard, vWfCfg, tickets, isDone, stepOf, steps, typeOf } from './wf';
import { vSite } from './site';
import { qtyBlock, vQty } from './qty';
import { budgetBlocks, restNote, retained, taskBlocks } from './pay';
import { chiffree, moe, roT, voit } from './droits';
import { secret, vMontants } from './montants-artisan';
import { agendaTache } from './planning-export';
import { blocConfier } from './confier';
import { netPts, shellOf, thick } from './thick';
/** Dimensions entre murs d'une pièce rectangulaire (murs communs déduits), ou '' si elles égalent les cotes tracées. */
const inDim=r=>{if(isPoly(r)||r.type==='exterieur')return'';const P=netPts(r),X=P.map(p=>p[0]),Y=P.map(p=>p[1]),w=Math.max(...X)-Math.min(...X),d=Math.max(...Y)-Math.min(...Y);return Math.abs(w-r.w)<.005&&Math.abs(d-r.d)<.005?'':`${fmtN(w)} × ${mm(d)}`};
import { shellBelow } from './shell';
import { CMB, PLAF, houseSurf, hsp, lowH, roofOut, roomSurf } from './surfaces';
import { atticH, isAttic, underRoof } from './roof';
import { finBlock } from './finish';
/** Pièce d'un niveau supérieur au-dessus du centre de la pièce r (rampants sous un étage = sans doute une erreur). */
const roomAbove=r=>{const L=levels(),i=L.findIndex(l=>l.id===r.lvl),[x,y]=rlabel(r);for(const l of L.slice(i+1))for(const q of roomsOf(l.id))if(q.type!=='exterieur'&&inRoom(q,x,y))return q;return null};
const atticHt=r=>r.lo!=null&&r.lo!==''?+r.lo:(atticH(C.levels[r.lvl])??.8);
import { checkAll } from './rules';
import { vCalque } from './calque';
import { area, roomInfo, roomState, span } from './derive';
import { vCirc, vDev, vElec, vMat, vTab } from './elec';
import { scrub } from './frise';
import { OK, opSummary, roomOpens, vOpen, wallSide as wallOf } from './openings';
import { wallChoices } from './kbroom';
import { structName } from './struct';
import { drawPlan } from './plan';
import { DC, NET, PL, vPMat, vPdev, vPlomb } from './plomb';
import { PH_R, inState, phRow, pillL } from './phase';
export { pl };
import { COND, DAY, DPE, LOTS, STL, TODAY, TYPES } from './ref';
import { G3, build3, init3, size3, vNet3 } from './scene3d';
import { $, C, S, UNITS, end, esc, eur, fd, fmtN, isPoly, inRoom, levels, lvlName, m2, meta, mm, pd, rlabel, roomsOf, setUnit, tasks, toU, unit, ust } from './state';
import { IC, toolsUI } from './tools';
import { toast, histUi } from './save';
import { loaderHtml } from './loader';
import { seen, stepsBlock } from './steps';
import { afterPhoneSheet, measReview, phoneSheet, sortieComplete } from './phone';
import { vBudgetWide, vPlanningWide, widePage, planTitle } from './wide';
import { projLine, vFirst } from './first';
import { overlaps, snapOut } from './overlap';
import { champTip, tip, vGloss } from './gloss';
import { V } from './vars';
import { vWall, vSide } from './walls';
import { vAnnot } from './guides';
import { multiBar, vMulti } from './select';
import { vItem } from './items';
import { mergeable } from './rooms';
import { isSup } from './suppose';
import { drafts, mark, refocus } from './focus';
import { depButton, depForm } from './depense';
import { lateTxt } from './etat';
import { liste } from './liste';
import { pl } from './typo';

export const roomsTxt=t=>(t.rooms||[]).length?(t.rooms.map(r=>C.rooms[r]?.n).filter(Boolean).join(', ')||'Pièce supprimée'):'Toute la maison';
export const row=(t,track)=>{const d=pd(t.d),L=LOTS[t.lot]||LOTS.autre;return`<div class="tk"><button class="tkb" data-task="${esc(t.id)}"><span class="dt"><b>${new Date(d).getDate()}</b>${fd(d,{month:'short'})}</span><span class="tx"><b>${esc(t.t)}</b><small><span class="sw" style="--c:${L.c}"></span>${L.n} · ${esc(roomsTxt(t))}${lateTxt(t)?` · <span class="gst late">${lateTxt(t)}</span>`:''}</small></span></button><button class="st ${esc(t.st)}" data-cyc="${esc(t.id)}" aria-label="${esc(t.t)} : ${(STL[t.st]||'').toLowerCase()}. Changer l'état">${STL[t.st]||''}</button></div>${V.justDone===t.id?restNote(t):''}${track||''}`};
/** Bloc « Vérification » de la fiche du plan : éléments posés contre les règles (rouge) ou à compléter (orange). */
function checkBlock(){const A=checkAll();if(!A.length)return`<h3>Vérification</h3><p class="note chk-ok">Aucun élément mal placé : portes, fenêtres et poutres respectent les règles de pose.</p>`;
 const ne=A.filter(c=>c.k==='err').length,nw=A.length-ne,nm=c=>c.ref.k==='open'?(OK[C.openings[c.ref.id]?.kind]?.n||'Ouverture'):structName(C.items[c.ref.id]);
 return`<h3>Vérification</h3><p class="note">${ne?pl(ne,'élément')+' à déplacer ou changer':''}${ne&&nw?' · ':''}${nw?pl(nw,'point')+' à compléter':''}. Touchez une ligne pour y aller.</p>
 <div class="chk">${A.sort((a,b)=>(a.k==='err'?0:1)-(b.k==='err'?0:1)).map(c=>`<button data-chk="${c.ref.k}:${esc(c.ref.id)}" class="${c.k}"><i aria-hidden="true">!</i><span><b>${esc(nm(c))}</b> <small>${esc(lvlName(c.lvl))}</small><br>${esc(c.msg)}</span></button>`).join('')}</div>`}
/** Fil d'Ariane cliquable : « Planning › Démolition des cloisons ». Le premier maillon ramène en arrière. */
export const crumb=(up,here)=>`<nav class="crumb" aria-label="Fil d'Ariane"><button data-back>${up}</button><span aria-hidden="true">›</span><span aria-current="page">${here}</span></nav>`;
export const back=lbl=>`<button class="back" data-back><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>${lbl}</button>`;
export const totals=()=>({tb:tasks().reduce((a,t)=>a+(+t.b||0),0),ts:tasks().reduce((a,t)=>a+(+t.s||0),0)});
export const opt=(o,v)=>Object.entries(o).map(([k,x])=>`<option value="${k}"${k===v?' selected':''}>${esc(x.n||x)}</option>`).join('');
export const banner=()=>mode&&mode.kind==='sample'?'<p class="banner exb"><span>'+(S.phone?'<b>Exemple</b> · rien n\'est gardé':'<b>Maison d\'exemple</b> · essayez tout : rien n\'est gardé.')+'</span><a class="b s p" href="/">Créer ma maison</a></p>':S.art?'<p class="banner">Accès artisan : vous mettez à jour l\'avancement des tâches et notez vos dépenses. Vous voyez les montants des tâches qui vous sont confiées.</p>':moe()?'<p class="banner">Accès maître d\'œuvre : vous modifiez tout le planning ; le plan et les montants restent en lecture.'+(S.phone?' Les dates se changent sur tablette ou ordinateur.':'')+'</p>':S.ro?'<p class="banner">Lecture seule : vous pouvez consulter la maison mais pas la modifier.</p>':S.local?'<p class="banner">Aperçu : les modifications ne sont pas enregistrées ici.</p>':S.slow?'<p class="banner">Connexion lente : les données affichées ne sont peut-être pas à jour.</p>':'';

export function vStart(){return`<p class="kick">Bienvenue</p><h2>Vos premiers pas</h2>
 <p class="lead">Dessinez la maison pièce par pièce, voyez-la en 3D, puis notez vos travaux : le planning et le budget se remplissent tout seuls.</p>
 ${stepsBlock(true).replace('<h3>Vos premiers pas</h3>','<h3>Votre parcours</h3>')}
 <p class="note">Façades, vérification, réglages des niveaux et unités apparaissent dès qu'il y a une pièce.</p>
 <p class="note">${mode&&mode.kind==='house'?'Tout ce que vous saisissez est enregistré en ligne, et visible par les personnes avec qui vous partagez cette maison.':"Tout ce que vous saisissez est enregistré dans ce navigateur, sur cet appareil seulement : personne d'autre ne le voit."}</p>`}
/** Choix de l'unité des longueurs (personnel, gardé sur cet appareil). */
export const unitPick=()=>`<div class="unitp"><span>Unité des longueurs</span><div class="rt" role="group" aria-label="Unité des longueurs">${Object.entries(UNITS).map(([k,u])=>`<button data-unit="${k}" aria-pressed="${unit()===k}" title="${u.n}">${k}</button>`).join('')}</div></div>`;
export function vPlanHome(){
 const L=levels(),M=meta(),cl=C.levels[S.lvl],rs=roomsOf(S.lvl),below=cl?L[L.indexOf(cl)-1]:null,ro=S.ro;
 const lt=rs.filter(r=>r.type!=='exterieur').reduce((a,r)=>a+area(r),0),sh=cl?shellOf(cl.id):[];
 const guided=!!stepsBlock()&&!Object.keys(C.rooms).length;
 const act=(attrs,ic,c,t,d,cls='')=>`<button class="act${cls}" ${attrs} style="--c:${c}"><i aria-hidden="true">${ic}</i><span><b>${t}</b><small>${d}</small></span></button>`;
 const start=cl&&!rs.length&&!ro&&!guided?`<h3>${guided?'Autres façons de commencer':'Pour commencer'}</h3><div class="acts">
  ${sh.length?(isAttic(cl)?act('data-shroom',HI.room,'#ff5b1f','Créer les combles','Une pièce « Combles » dans les façades, avec son plancher',' p'):act('data-shroom',HI.room,'#ff5b1f','Une seule pièce','Tout l\'intérieur des façades, à recouper avec des cloisons',' p')):''}
  ${!sh.length&&shellBelow(cl.id).length?act('data-shbelow',HI.fac,'#ff5b1f','Façades du dessous','Les murs extérieurs, prêts à remplir',' p'):''}
  ${below&&roomsOf(below.id).length?act('data-copybelow',HI.copy,'#3b6fd8','Copier les pièces','Celles de « '+esc(below.n)+' », à modifier'):''}
  ${guided?'':act('data-picktool="draw"',HI.room,'#15803d','Tracer une pièce','Glissez sur la grille : le séjour, par exemple',sh.length?'':' p')}
  ${act('data-picktool="wall"',HI.wall,'#7b52d6','Tracer des cloisons','Les pièces se créent toutes seules')}
  ${!sh.length?`<details class="act actd" style="--c:#d08a00"><summary><i aria-hidden="true">${HI.rect}</i><span><b>Façades sur mesure</b><small>Un rectangle aux cotes intérieures</small></span></summary>
   <div class="fg"><label>Largeur${uin('id="sh-w" min="0"',toU(8))}</label><label>Profondeur${uin('id="sh-d" min="0"',toU(6))}</label></div><button class="b s p" data-shrect>Poser les façades</button></details>`:''}
 </div>`:'';
 const none=!Object.keys(C.rooms).length;
 const fs=stepsBlock();
 return`<p class="kick">Plan · ${esc(M.name)}</p>
 <div class="lvh"><span class="lvb" aria-hidden="true">${HI.lvl}</span><div><h2>${esc(cl?cl.n:'Plan')}</h2><p>${rs.length?`${pl(rs.length,'pièce')} · ${m2(lt)}`:'Niveau vide'}${sh.length?' · <em>façades fixes</em>':''}</p></div></div>
 ${measReview()}
 ${fs}
 ${start}
 ${rs.length?`${liste(rs.map(r=>`<button data-room="${esc(r.id)}" style="--c:${(TYPES[r.type]||TYPES.autre).c}"><b>${esc(r.n)}</b><small>${esc((TYPES[r.type]||TYPES.autre).n)} · ${m2(area(r))}</small></button>`),'rooms')}
 ${!ro?`<div class="acts acts2" style="margin-top:10px">${act('data-picktool="draw"',HI.room,'#15803d','Tracer une pièce','')}${act('data-dimroom',HI.rect,'#0f766e','Pièce par dimensions','Au clavier · touche A')}${act('data-picktool="wall"',HI.wall,'#7b52d6','Tracer une cloison','')}</div>`:''}`:''}
 ${cl&&!ro&&sh.length?`<div class="facn"><span>${HI.fac}</span><div><b>Façades fixes</b> : supprimer ou redessiner les pièces ne les déplace pas.${rs.length?'<br><button class="lnk" data-shclear>Les faire suivre aux pièces</button>':''}</div></div>`:''}
 <h3>La maison</h3>
 <div class="acts">${act('data-go="fiche"',HI.home,'#3b6fd8','Fiche de la maison',pl(L.length,'niveau')+', '+pl(Object.keys(C.rooms).length,'pièce'))}${act('data-calque',HI.img,'#0e8f8f',cl&&cl.bg?'Plan de fond':'Importer un plan','Une photo ou un PDF à décalquer')}${act('data-gopdf',HI.pdf,'#d8322a','Plans en PDF','Cotés, à l\'échelle, prêts à imprimer',' wide')}</div>
 ${none?'':facBlock()}
 ${none?'':surfHome()}
 ${none?'':checkBlock()}
 ${cl&&!none?`<details class="add lset"><summary>Réglages de « ${esc(cl.n)} » et unité</summary>${unitPick()}<div class="fg" style="margin:10px 0"><label>Épaisseur des façades (${unit()})<input class="f" type="number" step="${ust()}" min="${toU(.05)}" max="${toU(1.2)}" inputmode="decimal" data-lf="ext" data-id="${esc(cl.id)}" value="${toU(thick(cl).ext)}"${S.ro?' disabled':''}></label><label>Murs intérieurs (${unit()})<input class="f" type="number" step="${ust()}" min="${toU(.03)}" max="${toU(.6)}" inputmode="decimal" data-lf="int" data-id="${esc(cl.id)}" value="${toU(thick(cl).int)}"${S.ro?' disabled':''}></label></div><p class="note">Les façades partent vers l'extérieur depuis le bord des pièces : dessinez vos pièces avec leurs cotes intérieures, mesurées au mètre. Surfaces et cotes du PDF sont prises aux faces des murs.</p></details>`:''}
 <h3>Niveaux</h3>
 ${L.slice().reverse().map(l=>`<div class="lv"><label><span class="note" style="margin:0 0 2px;display:block">${l.ground?'Niveau du sol':'Nom'}</span><input class="f" data-lf="n" data-id="${esc(l.id)}" value="${esc(l.n)}" aria-label="Nom du niveau"></label><label><span class="note" style="margin:0 0 2px;display:block">Hauteur (${unit()})</span><input class="f" type="number" step="${ust()}" min="${toU(1.5)}" max="${toU(6)}" data-lf="h" data-id="${esc(l.id)}" value="${toU(l.h)}"></label><div style="display:flex;gap:6px;align-self:end"><button class="ic" data-lvlgo="${esc(l.id)}" aria-label="Afficher ${esc(l.n)}" title="Afficher"${l.id===S.lvl?' style="border-color:var(--ink)"':''}><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M7 4l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>${L.length>1&&!S.ro?`<button class="ic" data-lvldel="${esc(l.id)}" aria-label="Supprimer ${esc(l.n)}" title="Supprimer"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4h10M6 4V2h4v2M4.5 4l.8 10h5.4l.8-10" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>`:''}</div></div>`).join('')}
 ${S.confirm?.k==='lvl'&&C.levels[S.confirm.id]?`<p class="banner" style="margin-top:8px">Supprimer « ${esc(lvlName(S.confirm.id))} » et ses ${pl(roomsOf(S.confirm.id).length,'pièce')} ? <button class="b s" data-lvldel2="${esc(S.confirm.id)}" style="margin-left:6px;border-color:var(--acc);color:var(--acc-t)">Supprimer</button></p>`:''}
 <div class="row2" style="margin-top:8px"><button class="b s" data-addup>Ajouter un étage</button><button class="b s" data-adddown>Ajouter un sous-sol</button></div>
 <button class="lnk" data-go="gloss" style="margin-top:14px">Les mots du bâtiment expliqués</button>
 <details class="add keys"><summary>Raccourcis clavier et souris</summary><dl>
  <dt>A</dt><dd>Ajouter une pièce par ses dimensions</dd><dt>Molette</dt><dd>Zoomer sous le curseur</dd><dt>Clic molette, Espace + glisser, H</dt><dd>Se déplacer (main)</dd>
  <dt>Maj + molette</dt><dd>Défiler horizontalement</dd><dt>Pavé tactile</dt><dd>Deux doigts pour se déplacer, pincer pour zoomer</dd>
  <dt>+ / − &nbsp;·&nbsp; Ctrl + / Ctrl −</dt><dd>Zoomer / dézoomer</dd><dt>Origine, Maj+1, Ctrl+0</dt><dd>Voir tout le niveau</dd>
  <dt>Flèches</dt><dd>Déplacer la vue, ou la pièce, l'ouverture ou l'équipement choisi de 1 cm (Maj : 10 cm)</dd>
  <dt>V &nbsp;·&nbsp; R &nbsp;·&nbsp; H</dt><dd>Sélection · Tracer une pièce · Main</dd><dt>M</dt><dd>Tracer un mur : tapez une longueur en cm puis Entrée pour un trait exact ; touchez à nouveau le dernier point ou Échap pour finir</dd><dt>D &nbsp;·&nbsp; F</dt><dd>Poser une porte · une fenêtre</dd><dt>G &nbsp;·&nbsp; I</dt><dd>Poser un escalier · une poutre ou un poteau</dd><dt>T &nbsp;·&nbsp; K</dt><dd>Mètre (mesurer) · Poser une cote</dd><dt>R</dt><dd>Avec un élément choisi : le faire pivoter</dd><dt>E &nbsp;·&nbsp; O</dt><dd>Calque électricité · plomberie</dd>
  <dt>Ctrl+D &nbsp;·&nbsp; Suppr</dt><dd>Dupliquer · Supprimer la pièce</dd><dt>Ctrl+Z &nbsp;·&nbsp; Échap</dt><dd>Annuler · Quitter l'outil</dd></dl></details>`;
}
const HI={
 fac:'<svg width="20" height="20" viewBox="0 0 20 20"><path d="M3 4h14v12H3z" fill="none" stroke="currentColor" stroke-width="3"/></svg>',
 copy:'<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="6" y="6" width="11" height="11" rx="2"/><path d="M3 13V4a1 1 0 0 1 1-1h9"/></svg>',
 room:'<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="14" height="14" rx="1.5" stroke-dasharray="3 2"/><path d="M10 7v6M7 10h6"/></svg>',
 wall:'<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 3h14v14H3zM10 3v8h7"/></svg>',
 rect:'<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="6" width="12" height="10"/><path d="M4 3h12M4 2v2M16 2v2"/></svg>',
 img:'<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="14" height="12" rx="2"/><path d="M3 13l4-4 3 3 2-2 5 5"/></svg>',
 home:'<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 9l7-6 7 6v8H3z"/><path d="M8 17v-5h4v5"/></svg>',
 pdf:'<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 2h7l4 4v12H5z"/><path d="M12 2v4h4M8 11h5M8 14h5"/></svg>',
 lvl:'<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M11 3l8 4-8 4-8-4z"/><path d="M3 11l8 4 8-4M3 15l8 4 8-4"/></svg>'};
/** Champ numérique avec son unité dans le champ. */
const uin=(attrs,v)=>`<span class="uin"><input class="f" type="number" inputmode="decimal" step="${ust()}" ${attrs} value="${v}"${S.ro?' disabled':''}><i>${unit()}</i></span>`;
export const COND_C={bon:'#15803d',rafraichir:'#b45309',renover:'#d8322a'};
function surfBlock(r){if(r.type==='exterieur')return'';const S0=roomSurf(r),ro=S.ro?' disabled':'',num=(k,v,mn,mx)=>uin(`min="${toU(mn)}" max="${toU(mx)}" data-rf="${k}"`,toU(v)),f2=x=>x.toFixed(2).replace('.',',');
 const ur=underRoof(r),out=ur?roofOut(r):0,cmbSel=r.type==='combles'?`<label class="full">Combles<select class="f" data-rf="cmb"${ro}>${Object.entries(CMB).map(([k,v])=>`<option value="${k}"${k===(r.cmb||'non')?' selected':''}>${esc(v)}</option>`).join('')}</select></label>`:'';
 return`<h3>Hauteur et surfaces</h3>
 ${ur?`<div class="facts f2"><div>Sous la toiture<b>${f2(lowH(r))} à ${f2(hsp(r))} m</b></div><div>Plafond plat${+r.plafH>0?'':tip('rampant')}<b>${+r.plafH>0?'à '+f2(+r.plafH)+' m':'non, rampants'}</b></div></div>
 ${out>.05?`<p class="note warn">${m2(out)} de cette pièce dépassent de la toiture : agrandissez un toit ou réduisez la pièce.</p>`:''}
 <div class="fg" style="margin-top:10px"><label>Hauteur du muret${num('lo',C.levels[r.lvl]?atticHt(r):.8,0,3)}</label><label>Plafond plat à${uin(`min="${toU(1)}" max="${toU(8)}" data-rf="plafH" placeholder="aucun"`,+r.plafH>0?toU(+r.plafH):'')}</label><span></span>${cmbSel}</div>
 <p class="note">Hauteurs calculées d'après le plan de toiture : modifiez la pente ou la base du toit pour les changer.</p>`:`<div class="fg">${r.plaf?champTip('faitage',`<label>Hauteur au faîtage${num('hsp',hsp(r),1,8)}</label>`):`<label>Hauteur sous plafond${num('hsp',hsp(r),1,8)}</label>`}
  <label>Plafond<select class="f" data-rf="plaf"${ro}>${Object.entries(PLAF).map(([k,v])=>`<option value="${k}"${k===(r.plaf||'')?' selected':''}>${esc(v)}</option>`).join('')}</select></label>
  ${r.plaf?champTip('rampant',`<label>Hauteur au pied du rampant${num('lo',lowH(r),0,8)}</label>`)+'<span></span>':''}
  ${r.plaf&&roomAbove(r)?`<p class="note" style="grid-column:1/-1;color:#b3261e">« ${esc(roomAbove(r).n)} » est juste au-dessus : des rampants ici sont inhabituels. Choisissez « Plat » si c'est une erreur.</p>`:''}
  ${cmbSel}</div>`}
 <div class="facts f3" style="margin-top:12px"><div>Surface nette<b>${m2(S0.net)}</b></div><div>Habitable<b>${m2(S0.hab)}</b></div><div>De plancher<b>${m2(S0.sdp)}</b></div></div>
 <p class="note">${[S0.why,S0.whyP,S0.low>.05?`${m2(S0.low)} sous 1,80 m de hauteur, non comptés`:''].filter(Boolean).map(esc).join(' · ')||'Toute la surface compte.'}</p>`}
function surfHome(){const H=houseSurf();if(!H.net)return'';
 return`<h3>Surfaces</h3><div class="facts f3"><div>Habitable${tip('habitable')}<b>${m2(H.hab)}</b></div><div>De plancher${tip('plancher')}<b>${m2(H.sdp)}</b></div><div>Nette au sol${tip('nette')}<b>${m2(H.net)}</b></div></div>
 <table class="stab"><thead><tr><th>Niveau</th><th>Habitable</th><th>Plancher</th></tr></thead><tbody>${H.L.slice().reverse().filter(x=>x.net).map(x=>`<tr><td>${esc(x.l.n)}</td><td>${m2(x.hab)}</td><td>${m2(x.sdp)}</td></tr>`).join('')}</tbody></table>
 <p class="note">Habitable : faces intérieures des murs, sans escaliers, ni parties de moins de 1,80 m, ni sous-sols, caves, garages, combles non aménagés. De plancher (permis) : depuis l'intérieur des façades, cloisons comprises, sans trémies, garages, combles non aménageables ni parties de 1,80 m ou moins. Calcul indicatif, réglable pièce par pièce (hauteur, rampants).</p>`}
/** « Que prévoyez-vous ? » : statut (phase) et état actuel fusionnés en une seule question (constats 5 et 9). */
export const RPLAN=[['rien','Rien','Elle reste telle quelle'],['rafraichir','Rafraîchir','Peinture, sols'],['renover','Rénover','Gros travaux'],['neuf','Créer','Extension, nouvelle pièce'],['demol','Démolir','Elle disparaît']];
export const planOf=r=>r.ph==='neuf'?'neuf':r.ph==='demol'?'demol':r.cond==='bon'?'rien':r.cond==='rafraichir'?'rafraichir':'renover';
export const planSet=k=>k==='neuf'||k==='demol'?{ph:k}:{ph:'garde',cond:k==='rien'?'bon':k};
/** Portes et fenêtres de la pièce : à choisir sans souris, ou à ajouter par leurs cotes (audit passe 4, Q24). */
function roomOpenList(r){if(r.type==='exterieur')return'';const L=roomOpens(r),W=wallChoices(r);
 const mur=o=>{const s=wallOf(o,r);return s?(W.find(w=>w.dir===s.dir&&w.line===s.line&&w.a0===s.a0)?.n||'').split(' (')[0]:''};
 return`<h3 class="roph">Portes et fenêtres</h3>${L.length?`<div class="rops">${L.map(o=>`<button data-chk="open:${esc(o.id)}"><b>${esc((OK[o.kind]||OK.porte).n)}</b> <small>${[mur(o),mm(+o.w||.8)].filter(Boolean).join(' · ')}</small></button>`).join('')}</div>`:'<p class="note" style="margin:4px 0 0">Aucune pour l\'instant.</p>'}${S.ro||S.phone?'':'<div class="row2" style="margin-top:8px"><button class="b s" data-kbpose="door">Porte par dimensions</button><button class="b s" data-kbpose="win">Fenêtre par dimensions</button></div>'}`}
export function vRoomPlan(r){const pv=planOf(r);
 return`${back('Plan')}<p class="kick">${esc(lvlName(r.lvl))} · ${m2(area(r))}${tip('murs')}${inDim(r)?` · ${inDim(r)} entre murs`:''}</p>
 <input class="tt" id="r-n" data-rf="n" value="${esc(r.n)}" aria-label="Nom de la pièce">
 ${(()=>{if(r.okOver||S.ro)return'';const ov=overlaps(r);if(!ov.length)return'';const n=[...new Set(ov.map(z=>z.o.n))].join(', '),f=snapOut(r);return`<div class="banner ovwarn" role="alert"><b>Chevauche ${esc(n)}</b> : la surface et le dossier comptent deux fois la zone commune.<div class="row2" style="margin-top:8px">${f?`<button class="b s p" data-ovfix="${esc(r.id)}">Coller contre ${esc(ov[0].o.n)}</button>`:''}<button class="b s" data-ovkeep="${esc(r.id)}">C'est voulu (mezzanine…)</button></div></div>`})()}
 <div class="pills">${pillL('Type','fset',Object.entries(TYPES).map(([k,t])=>['rf:type:'+k,esc(t.n),t.c]),'rf:type:'+r.type)}</div>
 ${isPoly(r)?`<p class="note" style="margin:14px 0 0">Pièce de forme libre (${m2(area(r))}). Faites-la glisser pour la déplacer.</p><button class="b s" style="margin-top:8px" data-rrect="${esc(r.id)}">Redevenir un rectangle</button>`:`
 <div class="dimr"><label>Largeur${uin(`min="${toU(.5)}" data-rf="w" aria-label="Largeur"`,toU(r.w))}</label><span class="dimx" aria-hidden="true">×</span><label>Profondeur${uin(`min="${toU(.5)}" data-rf="d" aria-label="Profondeur"`,toU(r.d))}</label><span class="dimeq">= <b>${m2(area(r))}</b></span></div>`}
 <h3 class="rplh">Que prévoyez-vous dans cette pièce ?</h3>
 <div class="rplan" role="group" aria-label="Que prévoyez-vous dans cette pièce ?">${RPLAN.map(([k,t,d])=>`<button data-rplan="${k}" aria-pressed="${pv===k&&!isSup(r)}"${S.ro?' disabled':''}><b>${t}${pv===k&&isSup(r)?' <em class="supt">supposé</em>':''}</b><small>${d}</small></button>`).join('')}</div>
 ${isSup(r)?`<p class="note supn">Pas encore de réponse. En attendant, l'estimation suppose « ${RPLAN.find(x=>x[0]===pv)[1]} » : touchez votre choix, ou celui-ci pour le confirmer.</p>`:''}
 <p class="note" style="margin:6px 0 0">Sert au budget, au planning et au dossier de mairie. « Créer » et « Démolir » se voient dans « Après travaux ».</p>
 <div class="row2" style="margin-top:14px">${S.ro?'':'<button class="b s" data-picktool="door" aria-label="Ajouter une porte ou une fenêtre">+ Porte ou fenêtre</button>'}<button class="b s" data-go="maison">Voir en 3D</button></div>
 ${roomOpenList(r)}
 ${(r.meas||[]).length?`<h3 style="font-size:16px">Mesures relevées sur le chantier</h3><ul class="mhist">${r.meas.map(m=>`<li>${m.k==='w'?'Largeur':'Profondeur'} : ${(+m.plan).toFixed(2).replace('.',',')} → <b>${(+m.v).toFixed(2).replace('.',',')} m</b> <em>· ${m.st==='ok'?'appliquée':m.st==='ign'?'ignorée':'à revoir'} · ${new Date(m.at).toLocaleDateString('fr-FR',{day:'numeric',month:'short'})}${m.by?' · '+esc(m.by):''}</em></li>`).join('')}</ul>`:''}
 <details class="add rmore"${S.rmore?' open':''}><summary>Plus de détails (position, hauteur, surfaces, quantités…)</summary>
 <details class="dpos"><summary>Position précise sur le plan</summary><p class="note" style="margin:6px 0 0">Distance du coin haut-gauche de la pièce à l'origine du plan. Le plus simple reste de la faire glisser sur le plan.</p>
  <div class="fg" style="margin-top:8px"><label>Depuis la gauche (X)${uin('data-rf="x"',toU(r.x))}</label><label>Depuis le haut (Y)${uin('data-rf="y"',toU(r.y))}</label></div></details>
 ${surfBlock(r)}
 ${qtyBlock(r)}
 ${r.type!=='exterieur'?finBlock(r):''}
 <div class="fg"><label class="full">Sol actuel<input class="f" data-rf="floor" value="${esc(r.floor||'')}" placeholder="Parquet, carrelage, moquette…"></label>
 <label class="full">Notes<textarea class="f" data-rf="notes" placeholder="Fissures, humidité, ce qu'il faut garder…">${esc(r.notes||'')}</textarea></label></div>
 ${S.ro?'':(()=>{const M=mergeable(r);return M.length?`<p class="note" style="margin:16px 0 0;font-weight:600;color:var(--ink)">Fusionner avec une pièce voisine</p><p class="note" style="margin:2px 0 0">Les deux ne font plus qu'une, quelle que soit la forme ; « ${esc(r.n)} » garde son nom.</p><div class="mrg">${M.map(o=>`<button class="b s" data-rmerge="${esc(o.id)}">${esc(o.n||'Pièce')}</button>`).join('')}</div>`:''})()}
 <p class="note" style="margin:16px 0 0;font-weight:600;color:var(--ink)">Accoler une nouvelle pièce</p>
 <div class="adj"><button class="b s" data-adj="w" aria-label="Accoler à gauche">←</button><button class="b s" data-adj="n" aria-label="Accoler au-dessus">↑</button><button class="b s" data-adj="s" aria-label="Accoler en dessous">↓</button><button class="b s" data-adj="e" aria-label="Accoler à droite">→</button></div>
 <div class="row2" style="margin-top:12px"><button class="b s" data-dup="${esc(r.id)}">Dupliquer</button></div>${r.type!=='exterieur'?`<button class="b s" style="margin-top:8px;width:100%" data-walk="${esc(r.id)}">Visiter en 3D à hauteur d'yeux</button>`:''}
 </details>
 <button class="del" data-rdel="${esc(r.id)}">Supprimer cette pièce</button>`;
}
export function vFiche(){const M=meta();
 return`${back('Plan')}<p class="kick">Fiche de la maison</p>
 <input class="tt" data-mf="name" value="${esc(M.name)}" aria-label="Nom de la maison">
 <div class="fg">
  <label>Année de construction<input class="f" type="number" data-mf="year" value="${esc(M.year)}" placeholder="1920"></label>
  <label>Chauffage actuel<input class="f" data-mf="heat" value="${esc(M.heat)}" placeholder="Chaudière fioul…"></label>
  <label>DPE actuel<select class="f" data-mf="dpe"><option value="">Inconnu</option>${DPE.map(x=>`<option${x===M.dpe?' selected':''}>${x}</option>`).join('')}</select></label>
  <label>DPE visé<select class="f" data-mf="dpeGoal"><option value="">À définir</option>${DPE.map(x=>`<option${x===M.dpeGoal?' selected':''}>${x}</option>`).join('')}</select></label>
  <label class="full">Assainissement<input class="f" data-mf="sewer" value="${esc(M.sewer)}" placeholder="Tout-à-l'égout, fosse septique…"></label>
  <label class="full">Notes<textarea class="f" data-mf="notes" placeholder="Diagnostics, servitudes, points d'attention…">${esc(M.notes)}</textarea></label>
 </div>
 <h3>Repartir de zéro</h3><p class="note" style="margin-top:0">Efface tous les niveaux, pièces, tâches et le budget, pour tout le monde.</p>
 ${S.confirm?.k==='wipe'?'<button class="b" data-wipe2 style="border-color:var(--acc);color:var(--acc-t)">Oui, tout effacer</button>':'<button class="del" data-wipe style="margin-top:4px">Effacer toute la maison</button>'}`}
export function vHome(){
 const by=(a,b)=>pd(a.d)-pd(b.d),T=tasks(),doing=T.filter(t=>t.st==='doing').sort(by),next=T.filter(t=>t.st==='todo').sort(by),{tb,ts}=totals(),n=next[0],M=meta();
 return`<p class="kick">${fd(TODAY,{weekday:'long',day:'numeric',month:'long'})}</p>
 <h2>${doing.length?pl(doing.length,'tâche')+' en cours':T.length?'Aucune tâche en cours':esc(M.name)}</h2>
 ${n?`<p class="lead">Ensuite : <b>${esc(n.t.toLowerCase())}</b>, à partir du ${fd(pd(n.d),{day:'numeric',month:'long'})}.</p>`:T.length?'':'<p class="lead">Touchez une pièce de la maison pour lui ajouter des travaux. Faites glisser pour tourner autour de la maison.</p>'}
 ${M.year||M.dpe?`<div class="facts">${M.year?`<div>Construite en<b>${esc(M.year)}</b></div>`:''}${M.dpe?`<div>DPE<b>${esc(M.dpe)}${M.dpeGoal?' → '+esc(M.dpeGoal):''}</b></div>`:''}</div>`:''}
 ${T.length&&(!S.art||tb||ts)?`<button class="big" data-go="budget"><span>${S.art?'Vos montants : payé à ce jour':'Payé à ce jour'}</span><b>${eur(ts)}</b><div class="prog"><i style="width:${tb?Math.min(100,ts/tb*100):0}%"></i></div><span style="display:block;margin-top:8px">sur ${eur(tb)} ${S.art?'prévus pour vos tâches':'de travaux prévus'}</span></button>`:''}
 ${doing.length?`<h3>En ce moment</h3>${liste(doing.map(t=>row(t)))}`:''}
 ${next.length?`<h3>À venir</h3>${liste(next.slice(0,3).map(t=>row(t)))}<button class="back" data-go="planning" style="margin-top:4px">Tout le planning →</button>`:''}
 ${levels().slice().reverse().map(l=>{const rs=roomsOf(l.id);return rs.length?`<h3>${esc(l.n)}</h3>${liste(rs.map(r=>{const i=roomInfo(r.id);return`<button data-room="${esc(r.id)}" aria-label="${esc(r.n)} ${esc(roomState(r))}, ${esc(l.n)}"><b>${esc(r.n)}</b><small>${esc(roomState(r))}</small>${i.n?`<div class="prog"><i style="width:${i.p*100}%"></i></div>`:''}</button>`}),'rooms')}`:''}).join('')}
 ${S.phone?'':'<button class="b p w" data-new>Nouvelle tâche</button>'}`}
export function vRoom3(r){const i=roomInfo(r.id),ts=tasks().filter(t=>(t.rooms||[]).includes(r.id)).sort((a,b)=>pd(a.d)-pd(b.d)),dn=ts.filter(t=>t.st==='done').length;
 return`${back('Toute la maison')}<p class="kick">${esc(lvlName(r.lvl))} · ${esc((TYPES[r.type]||TYPES.autre).n)}</p><h2>${esc(r.n)}</h2>
 <p class="lead">${esc(roomState(r))}${i.n?` · ${dn} sur ${pl(i.n,'tâche')} ${dn>1?'terminées':'terminée'}`:''}</p>
 ${i.n?`<div class="prog"><i style="width:${i.p*100}%"></i></div>`:''}
 <div class="facts"><div>Surface${tip('murs')}<b>${m2(area(r))}</b></div><div>Dimensions<b>${isPoly(r)?'Forme libre':inDim(r)?`${inDim(r)}`:`${fmtN(r.w)} × ${mm(r.d)}`}</b>${inDim(r)?`<small>entre murs · tracée ${fmtN(r.w)} × ${mm(r.d)}</small>`:''}</div><div>Hauteur sous plafond<b>${mm(+C.levels[r.lvl]?.h||2.5)}</b></div>${i.n?`<div>Prévu<b>${esc((RPLAN.find(x=>x[0]===planOf(r))||[0,'—'])[1])}${isSup(r)?' (supposé)':''}</b></div>`:''}${roomOpens(r).length?`<div style="grid-column:1/-1">Portes et fenêtres<b>${esc(opSummary(roomOpens(r)))}</b></div>`:''}${r.floor?`<div>Sol actuel<b>${esc(r.floor)}</b></div>`:''}</div>
 ${r.notes?`<p style="margin:12px 0 0">${esc(r.notes)}</p>`:''}
 <h3>Travaux</h3>${liste(ts.map(t=>row(t)))||'<p class="note">Aucune tâche pour cette pièce.</p>'}
 ${S.phone?'':`<div class="row2"><button class="b p" data-new="${esc(r.id)}" aria-label="Ajouter une tâche dans cette pièce">Ajouter une tâche</button><button class="b" data-editplan="${esc(r.id)}">Modifier sur le plan</button></div>`}
 ${r.type!=='exterieur'&&!(S.walk&&S.walk.rid===r.id)?`<button class="b" style="margin-top:8px;width:100%" data-walk="${esc(r.id)}">Visiter cette pièce à hauteur d'yeux</button>`:''}`}
export function vTask(id){const t=C.tasks[id];if(!t)return vHome();const f=S.v.from,
 lbl=f?.k==='room'?C.rooms[f.id]?.n||'Retour':f?.k==='planning'?'Planning':f?.k==='budget'?'Budget':'Maison 3D';
 const byL=levels().map(l=>({l,rs:roomsOf(l.id)})).filter(x=>x.rs.length);
 return`${crumb(esc(lbl),esc(t.t||'Tâche'))}<p class="kick">${(LOTS[t.lot]||LOTS.autre).n}</p>
 <textarea class="tt" id="e-t" data-f="t" rows="1" aria-label="Intitulé de la tâche"${roT()?' disabled':''}>${esc(t.t)}</textarea>
 <div class="seg3">${['todo','doing','done'].map(s=>`<button class="${s}" data-st="${s}" aria-pressed="${t.st===s}"${roT()&&!S.art?' disabled':''}>${STL[s]}</button>`).join('')}</div>
 ${restNote(t)}
 ${S.art?`<p class="note">Vous pouvez changer l'état de la tâche${voit(t)?' et noter un paiement fait':''}. Dates, durée, ${voit(t)?'budget, ':''}artisan et pièces sont fixés par le propriétaire.</p>`:moe()?'<p class="note">Vous modifiez la tâche, ses dates et ses liens. Budget, devis et paiements restent au propriétaire.</p>':''}
 <div class="fg">
  <label>Début<input class="f" type="date" data-f="d" value="${esc(t.d)}"></label>
  <label>Durée (semaines)<input class="f" type="number" data-f="w" min="1" max="104" value="${esc(t.w)}"></label>
${voit(t)?`  <label>Budget prévu (€)<input class="f" type="number" data-f="b" min="0" step="any" value="${esc(t.b)}"${retained(t)?' disabled title="Fixé par le devis retenu"':''}></label>\n`:''}${(t.pay||[]).length||!voit(t)?'':`  <label>Déjà payé (€)<input class="f" type="number" data-f="s" min="0" step="any" value="${esc(t.s)}"></label>\n`}  ${champTip('lot',`<label>Corps de métier<select class="f" data-f="lot">${opt(LOTS,t.lot)}</select></label>`)}
  <label>Artisan<input class="f" data-f="a" value="${esc(t.a)}"></label>
 </div>
 ${blocConfier(t)}
 ${blocSuite(t.id)}${blocLiens(t)}
 ${(t.pics||[]).length?`<h3 style="font-size:16px">Photos du chantier (${t.pics.length})</h3><div class="ppics">${t.pics.map(p=>`<button class="ppic" data-mphoto="${esc(p.id)}" aria-label="Ouvrir la photo"><img alt="" data-blob="${esc(p.id)}"></button>`).join('')}</div><p class="note">Prises depuis le téléphone.</p>`:''}
 ${voit(t)?taskBlocks(t):agendaTache(t)+secret()}
 <h3 style="font-size:16px">Pièces concernées</h3>
 ${byL.map(({l,rs})=>`<p class="note" style="margin:10px 0 6px">${esc(l.n)}</p><div class="rt">${rs.map(r=>`<button data-rt="${esc(r.id)}" aria-pressed="${(t.rooms||[]).includes(r.id)}" aria-label="${esc(r.n)}, ${esc(l.n)}">${esc(r.n)}</button>`).join('')}</div>`).join('')||'<p class="note">Tracez des pièces sur le plan pour les rattacher.</p>'}
 <p class="note">Fin prévue le ${fd(end(t),{day:'numeric',month:'long',year:'numeric'})}. Chaque changement est enregistré tout de suite.</p>
 <button class="del" data-del="${esc(t.id)}"${moe()&&chiffree(t)?' disabled title="Seul le propriétaire peut supprimer une tâche chiffrée ou confiée"':''}>Supprimer cette tâche</button>`}
const boardBtn=()=>{const T=tickets(),d=T.filter(isDone).length,b=T.filter(x=>x.blk).length,K=tasks(),kd=K.filter(x=>x.st==='done').length,kc=K.filter(x=>x.st==='doing').length;
 return`${K.length?`<div class="big" role="group" aria-label="Avancement des tâches"><span>Avancement des travaux</span><b>${kd} tâche${kd>1?'s':''} terminée${kd>1?'s':''} sur ${K.length}</b><div class="prog two" aria-hidden="true"><i style="width:${kd/K.length*100}%"></i><i class="c" style="width:${kc/K.length*100}%"></i></div><small class="progl"><span><i class="d"></i>${kd} terminée${kd>1?'s':''}</span><span><i class="c"></i>${kc} en cours</span><span><i class="t"></i>${K.length-kd-kc} à venir</span></small></div>`:''}
 <button class="lnkrow" data-goboard><span><b>Suivi des poses</b><small>portes, fenêtres, murs, poutres${b?` · <em class="bad">${b} bloqué${b>1?'s':''}</em>`:''}</small></span><b>${!T.length?'—':d||T.some(x=>stepOf(x).id!==steps(typeOf(x))[0].id)?`${d} / ${T.length} posés`:`${T.length} à suivre`}</b><i aria-hidden="true">›</i></button>`};
export function vPlanning(){const T=tasks().sort((x,y)=>pd(x.d)-pd(y.d));
 if(!T.length)return`<p class="kick">Planning</p><h2>Aucune tâche pour l'instant</h2><p class="lead">Ajoutez les travaux prévus : ils se placent sur la frise et dans les pièces.</p><button class="b p w" data-new>Nouvelle tâche</button>${boardBtn()}`;
 const[a,b]=span(),pc=t=>(t-a)/(b-a)*100,last=Math.max(...T.map(end)),wk=Math.max(0,Math.ceil((last-TODAY)/(7*DAY)));
 let o=`<p class="kick">Du ${fd(Math.min(...T.map(t=>pd(t.d))),{day:'numeric',month:'long'})} au ${fd(last,{day:'numeric',month:'long',year:'numeric'})}</p><h2>${planTitle(T)}</h2>
 <p class="lead">Faites glisser la frise sous la maison pour la voir à une date donnée.</p>${boardBtn()}`;let m='';
 for(const t of T){const k=fd(pd(t.d),{month:'long',year:'numeric'});if(k!==m){m=k;o+=`<h3>${k[0].toUpperCase()+k.slice(1)}</h3>`}
  o+=row(t,`<div class="trk" aria-hidden="true"><i style="--c:${(LOTS[t.lot]||LOTS.autre).c};left:${pc(pd(t.d))}%;width:${Math.max(1.5,pc(end(t))-pc(pd(t.d)))}%"></i><em style="left:${pc(TODAY)}%"></em></div>`)}
 return o+'<button class="b p w" data-new>Nouvelle tâche</button>'}
export function vBudget(){const M=meta(),{tb,ts}=totals(),mg=Math.round(tb*(+M.marge||0)/100),left=(+M.env||0)-tb-mg,base=Math.max(+M.env||0,tb+mg,1),w=v=>Math.max(0,v/base*100);
 const lots=Object.keys(LOTS).map(k=>{const t=tasks().filter(x=>(x.lot||'autre')===k);return{k,b:t.reduce((a,x)=>a+(+x.b||0),0),s:t.reduce((a,x)=>a+(+x.s||0),0)}}).filter(l=>l.b).sort((x,y)=>y.b-x.b),mx=Math.max(1,...lots.map(l=>l.b));
 const groups={};(M.devis||[]).forEach((d,i)=>{(groups[d.g]=groups[d.g]||[]).push({...d,i})});
 return`<p class="kick">Budget</p><h2>${!+M.env?'Fixez votre enveloppe':left>=0?`${eur(left)} encore libres`:`${eur(-left)} de dépassement`}</h2>
 <p class="lead">${eur(ts)} déjà payés, ${eur(tb-ts)} restent à payer, et ${eur(mg)} gardés pour les imprévus.</p>
 ${Object.keys(C.rooms).length?'<button class="b w" data-goqty>Estimer d\'après les quantités du plan</button>':''}
 <div class="stack"><i style="width:${w(ts)}%;background:var(--ink)"></i><i style="width:${w(tb-ts)}%;background:color-mix(in srgb,var(--ink) 30%,transparent)"></i><i style="width:${w(mg)}%;background:repeating-linear-gradient(-45deg,var(--tape) 0 6px,#ffe9a0 6px 12px)"></i></div>
 <div class="leg"><span style="--c:var(--ink)">Payé</span><span style="--c:color-mix(in srgb,var(--ink) 30%,transparent)">Reste à payer</span><span style="--c:var(--tape)">Imprévus</span><span style="--c:var(--rule)">Libre</span></div>
 <div class="fg"><label>Enveloppe totale (€)<input class="f" type="number" step="any" min="0" data-mf="env" value="${esc(M.env)}"></label><label>Imprévus (%)<input class="f" type="number" min="0" max="50" data-mf="marge" value="${esc(M.marge)}"></label></div>
 ${lots.length?`<h3>Par corps de métier</h3>${lots.map(l=>`<div class="lr" style="--c:${LOTS[l.k].c}"><span>${LOTS[l.k].n}</span><span class="v">${eur(l.b)} <small>· ${eur(l.s)} payés</small></span><div class="bar" style="width:${l.b/mx*100}%"><i style="width:${l.b?Math.min(100,l.s/l.b*100):0}%"></i></div></div>`).join('')}`:''}
 ${depForm()||depButton('b p w')}
 ${budgetBlocks()}
 <h3>Aides attendues</h3>${(M.aides||[]).map(a=>`<div class="lr"><span>${esc(a.n)}<br><small>${esc(a.s)}</small></span><span class="v">${eur(a.m)}</span></div>`).join('')||'<p class="note">Aucune aide saisie.</p>'}
 <details class="add"><summary>Ajouter une aide</summary><div class="fg"><label class="full">Nom<input class="f" id="ai-n" placeholder="MaPrimeRénov'"></label><label>Montant (€)<input class="f" id="ai-m" type="number" min="0" step="any"></label><label>Où en est-elle<input class="f" id="ai-s" placeholder="À demander"></label></div><button class="b s" data-aiadd style="margin-top:10px">Ajouter</button></details>
 <p class="note">Montants d'aides indicatifs : vos droits dépendent de vos revenus et des travaux, à vérifier sur france-renov.gouv.fr.</p>`}

function drawSheet(){
 const sc=$('#sc');if(!S.ready){sc.innerHTML='<div class="skel" aria-hidden="true"><i style="width:30%"></i><i class="skt" style="width:70%"></i><i style="width:85%"></i><i style="width:60%"></i><i class="skb"></i><i class="skb"></i></div>';return}
 prechargerDossier();
 const v=S.v;let h;const WP=widePage(v);$('#app').classList.toggle('dos',v.k==='dossier'||WP);$('#app').classList.toggle('wide',WP);
 {const ph=phoneSheet(v);if(ph!=null){sc.innerHTML=banner()+ph;$('#bname').textContent=meta().name||'Ma maison';afterPhoneSheet();return}}
 if(!levels().length&&v.k!=='planning'&&v.k!=='budget')h=vStart();
 else if(v.k==='first')h=back('Retour')+vFirst();
 else if(v.k==='task')h=vTask(v.id);
 else if(v.k==='planning')h=WP?vPlanningWide(boardBtn):vPlanning();
 else if(v.k==='board')h=crumb('Planning','Suivi des poses')+vBoard();
 else if(v.k==='wfcfg')h=(v.from&&v.from.k==='board'?crumb('Suivi des poses','Étapes du suivi'):back('Retour'))+vWfCfg();
 else if(S.art&&(v.k==='budget'||v.k==='qty'))h=vMontants(WP);
 else if(v.k==='budget')h=WP?vBudgetWide():vBudget();
 else if(v.k==='qty')h=crumb('Budget','Quantités et estimation')+vQty();
 else if(v.k==='fiche')h=vFiche();
 else if(v.k==='gloss')h=back('Retour')+vGloss();
 else if(v.k==='dossier'){const ro=S.ro;if(S.phone)S.ro=true;h=vDossier();S.ro=ro}
 else if(S.mode==='plan'&&S.roofEd&&!NET()&&['home','roof','room'].includes(v.k))h=vRoofEd();
 else if(v.k==='calque'&&S.mode==='plan')h=vCalque();
 else if(v.k==='print'&&S.mode==='plan')h=vPrint();
 else if(v.k==='site'&&S.mode==='plan')h=back('Plans en PDF')+vSite();
 else if(v.k==='open'&&S.mode==='plan'&&C.openings[v.id])h=vOpen(C.openings[v.id]);
 else if(v.k==='wall'&&S.mode==='plan'&&C.walls[v.id])h=vWall(C.walls[v.id]);
 else if(v.k==='side'&&S.mode==='plan')h=vSide(v);
 else if(v.k==='annot'&&S.mode==='plan')h=vAnnot(v)||vPlanHome();
 else if(v.k==='multi'&&S.mode==='plan')h=vMulti()||vPlanHome();
 else if(v.k==='item'&&S.mode==='plan'&&C.items&&C.items[v.id])h=vItem(C.items[v.id]);
 else if(v.k==='net3'&&S.mode==='3d')h=vNet3(v.t);
 else if((S.mode==='plan'||v.k==='dev')&&PL()){h=v.k==='dev'&&C.plomb[v.id]?vPdev(C.plomb[v.id]):v.k==='mat'?vPMat():vPlomb()}
 else if((S.mode==='plan'||v.k==='dev'||v.k==='circ')&&S.layer==='elec'){h=v.k==='dev'&&C.elec[v.id]?vDev(C.elec[v.id]):v.k==='circ'&&C.circuits[v.id]?vCirc(C.circuits[v.id]):v.k==='tab'?vTab():v.k==='mat'?vMat():(v.k==='room'||v.k==='home'||v.k==='dev'||v.k==='circ')?vElec():null;if(!h)h=vElec()}
 else if(v.k==='room'&&C.rooms[v.id])h=S.mode==='plan'?vRoomPlan(C.rooms[v.id]):vRoom3(C.rooms[v.id]);
 else h=S.mode==='plan'?vPlanHome():vHome();
 sc.innerHTML=sortieComplete()+banner()+multiBar()+h;
 if(S.ro)for(const e of sc.querySelectorAll(RO_OFF))if(!(moe()&&e.matches(MOE_OK)))e.disabled=true;
 // onglet allumé : la section d'où l'on vient reste active pour ses vues filles (tâche, suivi, paiements…)
 const cur=v.k==='board'?'planning':v.k==='planning'||v.k==='budget'||v.k==='dossier'?v.k:v.k==='qty'?'budget':PLAN_EL.has(v.k)||!S.sec?(S.mode==='plan'?'plan':'maison'):S.sec;
 document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.go===cur));
 $('#bname').textContent=meta().name||'Ma maison';
 afterPhoneSheet();
}
/** Lecture seule : ce que la base refuserait est grisé, pas seulement ignoré (audit passe 4, Q43). L'artisan garde l'état des tâches. */
/** Ce que le maître d'œuvre modifie : le planning, sans les montants. */
const MOE_OK='[data-f]:not([data-f=b],[data-f=s]),[data-rt],[data-del],[data-new]';
const RO_OFF='[data-f],[data-rf],[data-mf],[data-lf],[data-of],[data-df],[data-cf],[data-pf],[data-wf],[data-rt],[data-del],[data-rdel],[data-dup],[data-new],[data-wipe],[data-addup],[data-adddown],[data-adj]';
/* Redessiner le panneau sans gêner la saisie (audit passe 4, Q6) :
   - jamais pendant la frappe, ni entre l'appui et le relâchement (le clic serait perdu) ;
   - après un champ validé, on attend que le focus soit arrivé au champ suivant, puis on le lui rend après le dessin ;
   - champ simplement occupé, sans frappe : on redessine (un changement de l'autre personne se voit) et on rend le focus ;
   - liste déroulante ouverte : on attend le choix, qui serait perdu ;
   - champ atteint à la souris ou au doigt : on attend qu'il soit quitté, pour ne pas déplacer le curseur ni fermer le clavier. */
V.sheetDirty=false;V.sheetPress=false;
V.chg=false;V.force=false;V.typing=null;V.ptr=false;V.added=null;
let VK='';const vkey=()=>JSON.stringify([S.v,S.mode,S.layer]);
const isField=a=>!!a&&$('#sheet').contains(a)&&a.matches('input,textarea,select');
const hold=()=>{const a=document.activeElement;return !!document.querySelector('.pk.open,body>.pmenu')||isField(a)&&(V.typing===a||V.ptr||matchMedia('(pointer:coarse)').matches)};
function settle(){V.chg=false;if(!V.sheetDirty||V.sheetPress||!V.force&&hold())return;sheet()}
export function sheet(){
 const same=VK===vkey(),a=document.activeElement;
 if(V.chg||same&&V.typing&&V.typing===a){V.sheetDirty=true;V.force=V.chg;return}
 V.sheetDirty=V.force=false;
 const sc=$('#sc'),k=mark(sc,a),keep=same&&S.v.k!=='dossier'?drafts(sc,V.added):null;V.added=null;
 drawSheet();VK=vkey();if(keep)keep();refocus(sc,k,same);
}
export function safeSheet(){if(V.chg||V.sheetPress||hold()){V.sheetDirty=true;return}sheet()}

/** Date tapée au clavier : chaque chiffre la change. On ne l'enregistre qu'à la sortie du champ (ou avec Entrée). */
let DK=null,DP=false; // champ date en cours de frappe, et s'il a changé
function sendDate(){const el=DK,p=DP;DK=null;DP=false;if(!el||!p)return;const y=+el.value.slice(0,el.value.indexOf('-'));V.typing=null;
 if(el.validity.badInput||el.value&&(y<1900||y>2100)){el.value=el.defaultValue;toast('Date incomplète ou impossible : la date précédente est gardée',false);return}
 if(el.value!==el.defaultValue)el.dispatchEvent(new Event('change',{bubbles:true}))}
function initTyping(){
 const inS=e=>e.target.closest&&e.target.closest('#sheet');
 document.addEventListener('pointerdown',()=>{V.ptr=true},true);
 document.addEventListener('input',e=>{if(inS(e)&&isField(e.target)){V.typing=e.target;V.added=null}},true);
 document.addEventListener('click',e=>{const b=inS(e)&&e.target.closest('[data-tdvadd],[data-aiadd],[data-dvadd]');if(b)V.added=b},true);
 document.addEventListener('change',e=>{if(!inS(e))return;const el=e.target;
  if(el.type==='date'){if(DK===el){DP=true;e.stopImmediatePropagation();return}setTimeout(()=>{el.defaultValue=el.value},0)}
  if(V.typing===el)V.typing=null;// focus en train de partir vers un autre champ : dessiner maintenant le perdrait ; sinon (Entrée, case, liste), rien n'empêche de dessiner
  if(!document.activeElement||document.activeElement===document.body)V.chg=true;setTimeout(settle,0)},true);
 document.addEventListener('keydown',e=>{V.ptr=false;if(!inS(e))return;const el=e.target;
  if(e.key==='Enter'&&el.matches('input,textarea.tt')){if(DK===el)sendDate();
   // Entrée valide et quitte le champ : la place dans la page est gardée. Sur le plan, le focus va au libellé, pour que les raccourcis d'une touche marchent encore.
   if(!S.phone){const k=mark($('#sc'),el);setTimeout(()=>{if(document.activeElement&&document.activeElement!==document.body)return;refocus($('#sc'),k);const a=document.activeElement;
    if(S.mode==='plan'&&!widePage()&&isField(a)){const l=a.closest('label')||a.parentElement;l.tabIndex=-1;l.focus({preventScroll:true})}},1)}}
  else if(el.type==='date'&&!['Tab','Escape','Enter'].includes(e.key)&&!el.disabled)DK=V.typing=el},true);
 // liste refermée ou champ quitté : le dessin en attente peut se faire
 document.addEventListener('focusin',()=>{if(V.sheetDirty)setTimeout(settle,0)});
 document.addEventListener('focusout',e=>{if(DK&&e.target===DK)sendDate();if(V.typing===e.target)V.typing=null},true);
 addEventListener('pagehide',sendDate);document.addEventListener('visibilitychange',()=>{if(document.hidden)sendDate()});
}

export function emptyUI(){const e=$('#empty');
 if(!S.ready){e.hidden=false;e.innerHTML=loaderHtml('Chargement de votre maison…');return}
 if(!levels().length){e.hidden=false;e.innerHTML=S.phone?'<div><h2>Pas encore de plan</h2><p>Le plan se dessine sur tablette ou ordinateur : c\'est plus précis. Ici, vous suivez le chantier.</p><a class="b" href="?m=exemple">Visiter la maison d\'exemple</a></div>':S.ro?'<div><h2>Maison vide</h2><p>Rien n\'a encore été dessiné.</p></div>':`<div class="how"><h2>Comment voulez-vous commencer ?</h2><p>Vous pourrez changer d'avis à tout moment.</p>${projLine()}
  <div class="howc">
   <div class="rec"><span class="tag">Recommandé</span><span aria-hidden="true">${HI.room}</span><h3>Dessiner pièce par pièce</h3><p>Glissez sur la grille pour chaque pièce. Les murs se créent tout seuls.</p><button class="b p" data-start>Commencer le dessin</button><button class="lnk howk" data-start data-dimafter>ou entrer les dimensions au clavier</button></div>
   <div><span aria-hidden="true">${HI.img}</span><h3>Partir d'un plan existant</h3><p>Photo ou PDF du plan (notaire, agence, architecte) à décalquer.</p><button class="b" data-startcal>Importer un plan</button></div>
   <div><span aria-hidden="true">${HI.home}</span><h3>Voir d'abord un exemple</h3><p>Une maison de 1920 en rénovation, à explorer sans risque.</p><button class="b" data-sample>Ouvrir l'exemple</button></div>
  </div></div>`;return}
 if(S.mode==='3d'&&!Object.keys(C.rooms).length){e.hidden=false;e.innerHTML='<div><h2>Pas encore de pièces</h2><p>Tracez vos pièces sur le plan pour voir la maison en 3D.</p><button class="b p" data-go="plan">Aller au plan</button></div>';return}
 if(S.mode==='3d'&&G3.net){e.hidden=false;e.innerHTML='<div><h2>La 3D n\'a pas pu se charger</h2><p>Vérifiez votre connexion, puis réessayez. Vos données sont intactes : le plan, le planning et le budget fonctionnent normalement.</p><button class="b p" data-re3>Réessayer</button> <button class="b" data-go="plan">Aller au plan</button></div>';return}
 if(S.mode==='3d'&&!G3.ok){e.hidden=false;e.innerHTML='<div><h2>La 3D ne peut pas s\'afficher</h2><p>Ce navigateur ne permet pas la 3D ici. Le plan, le planning et le budget fonctionnent normalement.</p><button class="b" data-go="plan">Aller au plan</button></div>';return}
 e.hidden=true;
}
/** b3 : true = recadrer la vue 3D, 'skip' = ne pas reconstruire la 3D (l'appelant s'en charge). */
/** Vues d'un élément du plan ou de la maison : elles allument Plan ou Maison, pas la section d'origine. */
const PLAN_EL=new Set(['home','room','wall','open','dev','circ','item','annot','multi','side','calque','mat','tab','net3','elev','roof','fac']);
export function renderAll(b3?){
 if(V.freshT&&!(S.v.k==='task'&&S.v.id===V.freshT.id)){const f=V.freshT,t=C.tasks[f.id];V.freshT=null;if(t&&JSON.stringify(t)===f.snap){import('./save').then(m=>m.commit('Tâche vide retirée',()=>m.del('tasks',f.id))).catch(()=>{})}}
 histUi();if(S.mode==='3d'&&Object.keys(C.rooms).length)seen('d3');
 if(S.ready&&levels().length&&!C.levels[S.lvl]){const L=levels();S.lvl=(L.find(l=>l.ground)||L[0]).id}
 if(S.sel&&!C.rooms[S.sel]){S.sel=null;if(S.v.k==='room')S.v={k:'home'}}
 if(S.selD&&!C[DC()][S.selD]){S.selD=null;if(S.v.k==='dev')S.v={k:'home'}}if(S.circFocus&&!C.circuits[S.circFocus])S.circFocus=null;
 if(S.selO&&!C.openings[S.selO]){S.selO=null;if(S.v.k==='open')S.v={k:'home'}}if(S.v.k==='open'&&(S.mode!=='plan'||!C.openings[S.v.id]))S.v={k:'home'};
 $('#stage').classList.toggle('d3',S.mode==='3d');
 $('#plan').style.display=S.mode==='plan'?'block':'none';$('#three').hidden=S.mode!=='3d';
 emptyUI();toolsUI();scrub();
 if(S.mode==='plan'){$('#labels').innerHTML='';drawPlan()}else{init3();size3();if(b3!=='skip')build3(b3===true)}
 safeSheet();
}

export function init(){
document.addEventListener('click',e=>{const b=e.target.closest('[data-unit]');if(!b)return;setUnit(b.dataset.unit);renderAll();toast(`Longueurs en ${UNITS[unit()].n.toLowerCase()}`,false)});
// ne pas reconstruire le panneau entre l'appui et le relâchement : le clic serait perdu
$('#sheet').addEventListener('pointerdown',()=>{V.sheetPress=true},true);
addEventListener('pointerup',()=>{if(!V.sheetPress)return;setTimeout(()=>{V.sheetPress=false;if(document.querySelector('.pk.open,body>.pmenu'))return;settle()},0)},true);
addEventListener('pointercancel',()=>{V.sheetPress=false},true);
$('#sheet').addEventListener('focusout',()=>setTimeout(settle,0));
initTyping();
}
// titre de tâche sur plusieurs lignes : hauteur ajustée au texte (navigateurs sans field-sizing)
const fitTt=el=>{if(!CSS.supports?.('field-sizing','content')){el.style.height='auto';el.style.height=el.scrollHeight+'px'}};
document.addEventListener('input',e=>{if(e.target.matches?.('textarea.tt'))fitTt(e.target)});
new MutationObserver(()=>document.querySelectorAll('textarea.tt').forEach(fitTt)).observe(document.getElementById('sheet')||document.body,{childList:true});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches?.('textarea.tt')){e.preventDefault();e.target.blur()}});
