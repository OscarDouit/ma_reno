// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { initPhone } from './phone';
import { accueillir, canRename, initHeader, renameInline } from './hmenu';
import { caps } from './calque';
import { VIEWS, go } from './nav';
import { renderAll } from './panels';
import { drawPlan, ficheVue } from './plan';
import { bandeau } from './steps';
import { toolsUI } from './tools';
import { connect, put } from './save';
import { $, C, DEFMETA, S, levels, meta } from './state';
import { ready, ROLES } from '../account/session';
import { accountMenu, accountsEnabled } from '../account/gate';
import { morceaux } from './adresse';

export const h0=morceaux(location.hash)?.[0];
// Taille de la zone du plan changée (ou zone de nouveau visible) : on redessine et on recalcule le repli de la barre d'outils (audit passe 2, N3).
let roW=-1;export const roP=new ResizeObserver(()=>{if(S.mode!=='plan')return;drawPlan();const w=$('#stage').clientWidth;if(w!==roW){roW=w;toolsUI()}});

export function init(){
if(VIEWS[h0]){S.mode=VIEWS[h0].mode;S.v={k:VIEWS[h0].v};S.sec=h0}
initPhone();
renderAll();
$('#brand').onclick=()=>{if(S.phone){const h=$('#homeb');if(h.hidden)accountMenu();else h.click()}else if(!levels().length&&canRename())renameInline();else go('fiche')};initHeader();
$('#homeb').hidden=!accountsEnabled;
ready.then(m=>{setTimeout(()=>{$('#brand').title=S.phone?'Compte et maison':'Fiche de la maison';$('#brand').classList.toggle('ren',canRename());accueillir()});if(m.kind==='house'){DEFMETA.name=m.name;S.art=m.role==='artisan';S.ro=m.role==='lecteur'||m.role==='maitre_oeuvre'||S.art;const w=$('#who');w.textContent=ROLES[m.role].n;w.hidden=m.role==='proprietaire';}
 // téléphone sans compte : la maison est écrite dès son ouverture, pour ne pas disparaître au rechargement (audit passe 3, P14)
 if(m.kind==='house')import('./nouveau').then(n=>n.suivre()).catch(()=>{});
 connect().then(()=>{if(m.kind==='local'&&S.phone)setTimeout(()=>{if(!C.meta)put('meta',{...meta(),id:'house'})},1500)})});
caps();
roP.observe($('#stage'));new ResizeObserver(()=>{ficheVue();bandeau()}).observe($('#sheet'));
}
