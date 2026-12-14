// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { COND, DAY, RSL, TODAY, TYPES } from './ref';
import { S, end, pd, tasks } from './state';

export function stAt(t){if(S.at===TODAY)return t.st;const a=pd(t.d),b=end(t);return S.at>=b?'done':S.at>=a?'doing':'todo'}
export function roomInfo(id){const ts=tasks().filter(t=>(t.rooms||[]).includes(id));if(!ts.length)return{s:'none',p:0,n:0};
 const ss=ts.map(stAt),p=ss.reduce((a,s)=>a+(s==='done'?1:s==='doing'?.5:0),0)/ss.length;
 return{s:ss.every(s=>s==='done')?'done':ss.some(s=>s!=='todo')?'doing':'todo',p,n:ts.length}}
export function roomColor(r){const t=TYPES[r.type]||TYPES.autre;if(S.color==='type')return t.c;
 const i=roomInfo(r.id);if(i.s==='doing')return'#ffd23f';if(i.s==='done')return t.c;if(i.s==='todo')return r.cond==='bon'?'#d9d2c3':'#b8a486';
 return r.cond==='renover'?'#b8a486':r.cond==='rafraichir'?'#d9ccb1':t.c}
export function roomState(r){const i=roomInfo(r.id);return i.s!=='none'?RSL[i.s]:COND[r.cond]||''}
export const area=r=>(+r.w||0)*(+r.d||0);
export const span=()=>{const T=tasks();if(!T.length)return[TODAY-30*DAY,TODAY+30*DAY];return[Math.min(...T.map(t=>pd(t.d)),TODAY),Math.max(...T.map(end),TODAY+DAY)]};

export function init(){}
