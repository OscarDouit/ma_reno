// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { DAY, GRID, TODAY } from './ref';
import { bbox, inPoly, labelPt, orient, polyArea, rectPoly, roomFor, segDist, sides } from './geom';

export const C={levels:{},rooms:{},tasks:{},openings:{},elec:{},circuits:{},plomb:{},walls:{},items:{},meta:null};
export const DEFMETA={name:'Ma maison',year:'',dpe:'',dpeGoal:'',heat:'',sewer:'',notes:'',env:0,marge:10,devis:[],aides:[]};
export const S={mode:'plan',v:{k:'home'},lvl:null,sel:null,tool:'select',at:TODAY,view3:'all',explode:false,detail:false,color:'type',film:false,roof:true,ready:false,local:false,ro:false,art:false,bgHide:false,cal:[],det:null,bgBusy:'',selO:null,selW:null,wallKind:'cloison',hov:null,lastDoor:'porte',structKind:'ipn',lastWin:'fenetre',layer:'archi',devKind:'prise',selD:null,wires:true,circFocus:null,pKind:'lavabo',n3:{e:false,p:false}};
export const CAP={assets:null,sample:null,done:false};export const BLOBS={};
export const $=s=>document.querySelector(s);
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Centimes affichés quand il y en a, sous 1 000 € (ticket de magasin) ; au-delà, arrondi à l'euro (audit passe 2, N18)
const EUR0=new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:0}),EUR2=new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',minimumFractionDigits:2,maximumFractionDigits:2});
export const eur=n=>{const v=+n||0;return Math.abs(v)<1000&&Math.round(v*100)%100!==0?EUR2.format(v):EUR0.format(v)};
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
/** Mode du plan (existant / projet) : lu ici sans importer phase.ts (dépendance circulaire). */
const curPh=()=>S.phase||(()=>{try{return localStorage.getItem('mareno.phase')}catch(_){return null}})()||'existant';
/** Pièce visible dans le mode : en existant, pas ce qui est à créer ; en projet, pas ce qui est démoli. */
export const roomIn=(r,m=curPh())=>{const p=r.ph||'garde';return m==='existant'?p!=='neuf'&&!r.ne:p!=='demol'&&!(r.nul&&C.rooms[r.nul]&&C.rooms[r.nul].ph!=='demol')};
/* Ce qui ne change qu'après travaux est gardé à part, dans `ap` : la même pièce rend ses mesures d'avant ou d'après selon le mode du plan.
   Une pièce à démolir se lit avec ses mesures d'avant, et garde `ap` au cas où l'on y renonce.
   `ne` : née après travaux d'une pièce coupée en deux · `nul` : réunie après travaux à la pièce dont c'est l'identifiant. */
const BRUT=new WeakMap(),AP={rooms:['x','y','w','d','poly','rk','nu','dans','angles','hsp','lo','plaf','plafH','cmb','n','type'],levels:['shell'],
 openings:['x','y','w','h','dir','sill','kind','side','hinge'],walls:['a','b','t','cal','k'],items:['a','b','x','y','rot','w','l','c','p','sz','bw']};
/** Là aujourd'hui, et gardé après travaux ? */
const reste=(c,o)=>!['neuf','demol'].includes(o.ph||(c==='openings'?o.exist===false:c==='items'&&/^pou|^pot/.test(o.kind)&&(o.cond||'renover')==='renover')&&'neuf')&&!o.ne;
/** Ce qui est enregistré, avec `ap`. */
export const brut=o=>BRUT.get(o)||o;
export function vue(r){if(!r||!r.ap)return r;const v={...r};BRUT.set(v,r);
 for(const k in r.ap)Object.defineProperty(v,k,{enumerable:true,configurable:true,get:()=>(curPh()==='projet'&&r.ph!=='demol'?r.ap:r)[k]});return v}
export const vues=(c,l)=>{if(AP[c])for(const i in l)l[i]=vue(l[i]);return l};
/** Range un élément modifié : un changement fait avant travaux suit après, jamais l'inverse. */
export function ranger(c,o,memes){if(!AP[c])return o;const cur=C[c][o.id];if(!cur){if(o.ap||o.nul){o={...o};delete o.ap;delete o.nul}return o}
 const b=brut(cur),p=curPh()==='projet',ici=reste(c,o),ap={...b.ap},n={...o},nul=v=>v??null,demolie=c==='rooms'&&o.ph==='demol'&&!o.ne;delete n.ap;
 if(p&&(ici&&reste(c,b)||o.ph==='demol'))for(const k of AP[c]){if(k==='h'&&!(+b.h>0))continue;if(!(demolie&&b.ph==='demol')&&!memes(nul(o[k]),nul(cur[k])))ap[k]=nul(o[k]);if(b[k]===undefined)delete n[k];else n[k]=b[k]}
 else if(!p)for(const k in ap)if(/^[xywdab]$/.test(k)&&ap[k]!=null&&b[k]!=null&&n[k]!=null)ap[k]=Array.isArray(ap[k])?ap[k].map((v,i)=>r3(v+n[k][i]-b[k][i])):r3(ap[k]+n[k]-b[k]);
 for(const k in ap)if(!ici&&!demolie||memes(ap[k],nul(n[k])))delete ap[k];
 if(Object.keys(ap).length)n.ap=ap;return n}
export const roomsOf=id=>Object.values(C.rooms).filter(r=>r.lvl===id&&roomIn(r));
export const tasks=()=>Object.values(C.tasks);
export const lvlName=id=>C.levels[id]?.n||'';
export const end=t=>pd(t.d)+(+t.w||1)*7*DAY;
export function elevs(){const L=levels();let z=0;const e={};for(const l of L){e[l.id]=z;z+=(+l.h||2.5)+.2}
 const g=L.find(l=>l.ground)||L[0];const off=g?e[g.id]:0;for(const k in e)e[k]-=off;return e}

export function init(){}

/* ---------- forme des pièces ----------
   Une pièce est un rectangle (x, y, w, d) ou, si elle a été fusionnée ou fermée par des murs, un contour libre :
   poly = sommets relatifs au coin (x, y) ; x, y, w, d restent alors la boîte qui l'englobe. */
export const isPoly=r=>Array.isArray(r.poly)&&r.poly.length>2;
export const rpts=r=>isPoly(r)?r.poly.map(([a,b])=>[r3(r.x+a),r3(r.y+b)]):rectPoly(+r.x||0,+r.y||0,+r.w||0,+r.d||0);
export const inRoom=(r,x,y,t=0)=>isPoly(r)?inPoly(rpts(r),x,y,t):x>=r.x-t&&x<=r.x+r.w+t&&y>=r.y-t&&y<=r.y+r.d+t;
export const rsides=r=>sides(rpts(r));
export const rArea=r=>isPoly(r)?polyArea(rpts(r)):(+r.w||0)*(+r.d||0);
/** Point où écrire le nom de la pièce, et place disponible autour (rayon, m). */
export const rlabel=r=>isPoly(r)?labelPt(rpts(r)):[r.x+r.w/2,r.y+r.d/2];
export const rroom=r=>isPoly(r)?roomFor(rpts(r),rlabel(r)):Math.min(r.w,r.d)/2;
/** Côtés horizontaux et verticaux : {dir, line, a0, a1, n} (n : côté intérieur, +1 vers les x/y croissants). */
export const axSides=r=>rsides(r).filter(s=>s.h||s.v).map(s=>s.h?{dir:'h',line:s.a[1],a0:Math.min(s.a[0],s.b[0]),a1:Math.max(s.a[0],s.b[0]),n:s.n[1]>0?1:-1}:{dir:'v',line:s.a[0],a0:Math.min(s.a[1],s.b[1]),a1:Math.max(s.a[1],s.b[1]),n:s.n[0]>0?1:-1});
/** Côté (horizontal ou vertical) le plus proche d'un point, avec son orientation n/s/e/o vue de l'intérieur. */
export function nearSide(r,p){let b=null,bd=1e9;for(const s of axSides(r)){const d=segDist([p.x,p.y],s.dir==='h'?[s.a0,s.line]:[s.line,s.a0],s.dir==='h'?[s.a1,s.line]:[s.line,s.a1]);if(d<bd){bd=d;b=s}}
 return b&&{...b,c:b.dir==='h'?(b.n>0?'n':'s'):(b.n>0?'w':'e')}}
/** Pièce (x, y, w, d, poly) à partir d'un contour en coordonnées du plan ; poly vaut null si c'est un simple rectangle. */
export function fromPoly(P){P=orient(P);const b=bbox(P),on=(v,a,w)=>Math.abs(v-a)<.002||Math.abs(v-a-w)<.002,rect=P.length===4&&P.every(([x,y])=>on(x,b.x,b.w)&&on(y,b.y,b.d));
 return{x:r3(b.x),y:r3(b.y),w:r3(b.w),d:r3(b.d),poly:rect?null:P.map(([x,y])=>[r3(x-b.x),r3(y-b.y)])}}
