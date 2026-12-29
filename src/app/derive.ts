// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { COND, DAY, RSL, TODAY, TYPES } from './ref';
import { S, end, pd, rArea, tasks } from './state';
import { netArea } from './thick';

export function stAt(t){if(S.at===TODAY)return t.st;const a=pd(t.d),b=end(t);return S.at>=b?'done':S.at>=a?'doing':'todo'}
export function roomInfo(id){const ts=tasks().filter(t=>(t.rooms||[]).includes(id));if(!ts.length)return{s:'none',p:0,n:0};
 const ss=ts.map(stAt),p=ss.reduce((a,s)=>a+(s==='done'?1:s==='doing'?.5:0),0)/ss.length;
 return{s:ss.every(s=>s==='done')?'done':ss.some(s=>s!=='todo')?'doing':'todo',p,n:ts.length}}
/** Sol des pièces : toujours la couleur du type ; l'état des travaux se lit au motif posé dessus (vue maison). */
export function roomColor(r){return(TYPES[r.type]||TYPES.autre).c}
/** Repère de la vue maison : il suit uniquement les tâches du planning liées à la pièce (todo, doing, done ; ok = aucune tâche). */
export function roomCat(r){const s=roomInfo(r.id).s;return s==='none'?'ok':s}
/** Tâches en retard à la date du jour ; une pièce les signale par une pastille, sans changer d'état. */
export const lateTasks=()=>S.at===TODAY?tasks().filter(t=>t.st!=='done'&&end(t)<TODAY):[];
export const roomLate=r=>lateTasks().some(t=>(t.rooms||[]).includes(r.id));
/** Avancement des travaux de la pièce, en mots (étiquettes de la vue maison). */
export const roomWork=r=>RSL[roomInfo(r.id).s]+(roomLate(r)?', en retard':'');
// Sans tâche, on reprend le choix du plan (« Que prévoyez-vous ? ») au lieu de l'ancien « état de départ » (audit passe 2, N12).
const PLANW={neuf:'À créer',demol:'À démolir',rien:'Pas de travaux',rafraichir:'À rafraîchir',renover:'À rénover'};
export function roomState(r){const i=roomInfo(r.id);if(i.s!=='none')return RSL[i.s];if(r.sup&&r.ph!=='neuf'&&r.ph!=='demol')return'Travaux à préciser';const k=r.ph==='neuf'?'neuf':r.ph==='demol'?'demol':r.cond==='bon'?'rien':r.cond==='rafraichir'?'rafraichir':'renover';return k==='rien'?PLANW.rien:PLANW[k]+' · aucune tâche encore'}
/** Surface nette : entre les faces intérieures des murs (voir thick.ts). */
export const area=r=>netArea(r);
export const span=()=>{const T=tasks();if(!T.length)return[TODAY-30*DAY,TODAY+30*DAY];return[Math.min(...T.map(t=>pd(t.d)),TODAY),Math.max(...T.map(end),TODAY+DAY)]};

export function init(){}

