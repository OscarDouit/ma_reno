// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { DAY, GRID, TODAY } from './ref';

export const C={levels:{},rooms:{},tasks:{},openings:{},elec:{},circuits:{},plomb:{},walls:{},items:{},meta:null};
export const DEFMETA={name:'Ma maison',year:'',dpe:'',dpeGoal:'',heat:'',sewer:'',notes:'',env:0,marge:10,devis:[],aides:[]};
export const S={mode:'plan',v:{k:'home'},lvl:null,sel:null,tool:'select',at:TODAY,view3:'all',explode:false,color:'state',roof:true,ready:false,local:false,ro:false,bgHide:false,cal:[],det:null,bgBusy:'',selO:null,selW:null,wallKind:'cloison',hov:null,lastDoor:'porte',lastWin:'fenetre',layer:'archi',devKind:'prise',selD:null,wires:true,circFocus:null,pKind:'lavabo',n3:{e:false,p:false}};
export const CAP={assets:null,sample:null,done:false};export const BLOBS={};
export const $=s=>document.querySelector(s);
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const eur=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(+n||0);
export const m2=n=>(Math.round(n*10)/10).toLocaleString('fr-FR')+' m²';
/** Unité des longueurs du plan, choisie par chacun sur son appareil (pas partagée avec la maison). */
export const UNITS={m:{k:1,dec:2,step:'0.01',n:'Mètres'},cm:{k:100,dec:1,step:'1',n:'Centimètres'},mm:{k:1000,dec:0,step:'1',n:'Millimètres'}};
let UN=(()=>{try{const u=localStorage.getItem('mareno-unit');return UNITS[u]?u:'cm'}catch(_){return'cm'}})();
export const unit=()=>UN;
export function setUnit(u){if(!UNITS[u])return;UN=u;try{localStorage.setItem('mareno-unit',u)}catch(_){}}
/** mètres -> nombre dans l'unité choisie (valeur des champs) */
export const toU=n=>{const U=UNITS[UN],p=10**U.dec;return Math.round((+n||0)*U.k*p)/p};
/** saisie dans l'unité choisie -> mètres (NaN si vide ou illisible) */
export const fromU=v=>{const x=parseFloat(String(v??'').replace(/\s/g,'').replace(',','.'));return isFinite(x)?Math.round(x/UNITS[UN].k*1000)/1000:NaN};
export const fu=v=>{const x=fromU(v);return isFinite(x)?x:0};
export const ust=()=>UNITS[UN].step;
/** nombre seul, formaté dans l'unité choisie */
export const fmtN=n=>toU(n).toLocaleString('fr-FR',{minimumFractionDigits:UN==='m'?2:0,maximumFractionDigits:UNITS[UN].dec});
/** longueur affichée dans l'unité choisie : « 2,37 m », « 237 cm », « 2 370 mm » */
export const mm=n=>fmtN(n)+'\u202f'+UN;
export const pd=s=>{const[y,m,d]=String(s).split('-').map(Number);return +new Date(y||2026,(m||1)-1,d||1)};
export const ymd=t=>{const d=new Date(t);return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
export const fd=(t,o={day:'numeric',month:'short'})=>new Date(t).toLocaleDateString('fr-FR',o);
export const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
export const r3=v=>Math.round(v*1000)/1000,snap=v=>r3(Math.round(v/GRID)*GRID);
export const meta=()=>({...DEFMETA,...(C.meta||{})});
export const levels=()=>Object.values(C.levels).sort((a,b)=>a.o-b.o);
export const roomsOf=id=>Object.values(C.rooms).filter(r=>r.lvl===id);
export const tasks=()=>Object.values(C.tasks);
export const lvlName=id=>C.levels[id]?.n||'';
export const end=t=>pd(t.d)+(+t.w||1)*7*DAY;
export function elevs(){const L=levels();let z=0;const e={};for(const l of L){e[l.id]=z;z+=(+l.h||2.5)+.2}
 const g=L.find(l=>l.ground)||L[0];const off=g?e[g.id]:0;for(const k in e)e[k]-=off;return e}

export function init(){}
