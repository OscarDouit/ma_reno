// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { COND, DAY, RSL, TODAY, TYPES } from './ref';
import { S, end, pd, tasks } from './state';

export function stAt(t){if(S.at===TODAY)return t.st;const a=pd(t.d),b=end(t);return S.at>=b?'done':S.at>=a?'doing':'todo'}
export function roomInfo(id){const ts=tasks().filter(t=>(t.rooms||[]).includes(id));if(!ts.length)return{s:'none',p:0,n:0};
 const ss=ts.map(stAt),p=ss.reduce((a,s)=>a+(s==='done'?1:s==='doing'?.5:0),0)/ss.length;
 return{s:ss.every(s=>s==='done')?'done':ss.some(s=>s!=='todo')?'doing':'todo',p,n:ts.length}}
/** Sol des pièces : toujours la couleur du type ; l'état des travaux se lit au motif posé dessus (vue maison). */
export function roomColor(r){return(TYPES[r.type]||TYPES.autre).c}
/** État d'une pièce pour la vue maison : doing (en travaux), heavy (à rénover), light (à rafraîchir), done (terminée), ok (rien à faire). */
export function roomCat(r){const s=roomInfo(r.id).s;if(s==='doing'||s==='done')return s;
 // l'état de départ choisi dans la fiche l'emporte ; une pièce en bon état avec des travaux prévus a son propre repère
 return r.cond==='renover'?'heavy':r.cond==='rafraichir'?'light':s==='todo'?'plan':'ok'}
export function roomState(r){const i=roomInfo(r.id);return i.s!=='none'?RSL[i.s]:COND[r.cond]||''}
export const area=r=>(+r.w||0)*(+r.d||0);
export const span=()=>{const T=tasks();if(!T.length)return[TODAY-30*DAY,TODAY+30*DAY];return[Math.min(...T.map(t=>pd(t.d)),TODAY),Math.max(...T.map(end),TODAY+DAY)]};

export function init(){}
