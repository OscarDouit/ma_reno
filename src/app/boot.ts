// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { initPhone } from './phone';
import { canRename, initHeader, renameInline } from './hmenu';
import { caps } from './calque';
import { VIEWS } from './nav';
import { renderAll } from './panels';
import { drawPlan } from './plan';
import { toolsUI } from './tools';
import { connect, put } from './save';
import { $, C, DEFMETA, S, meta } from './state';
import { ready, ROLES } from '../account/session';
import { accountMenu, accountsEnabled } from '../account/gate';
import { adresse, morceaux } from './adresse';
import { suivreEtape } from './retour-dossier';

export const h0=morceaux(location.hash)?.[0];
// Taille de la zone du plan changée (ou zone de nouveau visible) : on redessine et on recalcule le repli de la barre d'outils (audit passe 2, N3).
let roW=-1;export const roP=new ResizeObserver(()=>{if(S.mode!=='plan')return;drawPlan();const w=$('#stage').clientWidth;if(w!==roW){roW=w;toolsUI()}});

export function init(){
if(VIEWS[h0]){S.mode=VIEWS[h0].mode;S.v={k:VIEWS[h0].v};S.sec=h0}
initPhone();
suivreEtape(adresse);
renderAll();
$('#brand').onclick=()=>{if(!S.phone&&canRename())renameInline();else accountMenu()};initHeader();
$('#homeb').hidden=!accountsEnabled;
ready.then(m=>{setTimeout(()=>{const b=$('#brand');b.classList.toggle('ren',!S.phone&&canRename());b.title=b.classList.contains('ren')?'Renommer la maison':'Compte et maison'});if(m.kind==='house'){DEFMETA.name=m.name;S.art=m.role==='artisan';S.ro=m.role==='lecteur'||m.role==='maitre_oeuvre'||S.art;const w=$('#who');w.textContent=ROLES[m.role].n;w.hidden=m.role==='proprietaire';const h=$('#hsh');if(h&&(m.role==='proprietaire'||m.role==='coproprietaire')&&!S.phone){h.hidden=false;h.onclick=()=>accountMenu()}}
 // téléphone sans compte : la maison est écrite dès son ouverture, pour ne pas disparaître au rechargement (audit passe 3, P14)
 if(m.kind==='house')import('./nouveau').then(n=>n.suivre()).catch(()=>{});
 connect().then(()=>{if(m.kind==='local'&&S.phone)setTimeout(()=>{if(!C.meta)put('meta',{...meta(),id:'house'})},1500)})});
caps();
roP.observe($('#stage'));
}
