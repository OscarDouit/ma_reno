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
/** Repère de la vue maison : il suit uniquement les tâches du planning liées à la pièce (todo, doing, done ; ok = aucune tâche). */
export function roomCat(r){const s=roomInfo(r.id).s;return s==='none'?'ok':s}
/** Avancement des travaux de la pièce, en mots (étiquettes de la vue maison). */
export const roomWork=r=>RSL[roomInfo(r.id).s];
export function roomState(r){const i=roomInfo(r.id);return i.s!=='none'?RSL[i.s]:COND[r.cond]||''}
export const area=r=>(+r.w||0)*(+r.d||0);
export const span=()=>{const T=tasks();if(!T.length)return[TODAY-30*DAY,TODAY+30*DAY];return[Math.min(...T.map(t=>pd(t.d)),TODAY),Math.max(...T.map(end),TODAY+DAY)]};

export function init(){}

/** Géométrie commune de l'escalier (plan et vue maison) : volée droite dans le sens de la plus grande longueur,
 *  largeur de passage 1 m au plus, marches d'environ 19 cm de haut. ax : la volée monte selon x. */
export function stairGeo(r,lh=2.5){const ax=r.w>=r.d,L=ax?r.w:r.d,Wd=ax?r.d:r.w,fw=Math.min(Wd*.8,1),n=Math.max(6,Math.round(lh/.19));return{ax,L,Wd,fw,n,td:L/n}}
