// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { span } from './derive';
import { DAY, TODAY } from './ref';
import { build3 } from './scene3d';
import { $, C, S, end, fd, pd, tasks } from './state';
import { V } from './vars';

let avant=null;
export function scrub(){const sc=$('#scrub');if(S.film&&S.mode!=='3d'){S.film=false;V.playing=0;S.at=TODAY;if(avant)[S.color,S.roof]=avant}sc.hidden=S.mode!=='3d'||!S.film||!tasks().length||!Object.keys(C.rooms).length;if(sc.hidden)return;
 const[a,b]=span(),r=$('#at');r.min=0;r.max=Math.round((b-a)/DAY);r.value=Math.round((S.at-a)/DAY);
 $('#atl').innerHTML=`${fd(S.at,{day:'numeric',month:'short',year:'numeric'})}<small>${S.at===TODAY?"aujourd'hui":S.at<TODAY?'retour en arrière':'projection'}</small>`;
 const q=tasks().filter(t=>pd(t.d)<=S.at&&S.at<end(t)).map(t=>t.t);$('#atl').title=q.join(', ');$('#atl small').textContent=(S.at===TODAY?"Aujourd'hui · ":'')+(q.length?q.join(', '):'Pas de travaux à cette date')}
/** « Voir le chantier avancer » : la barre des dates, avec les travaux de chaque pièce ; le toit se retire pour les voir. « Fermer » remet la vue d'avant. */
export function film(oui){if(!!S.film===oui)return;S.film=oui;V.playing=0;
 if(oui){avant=[S.color,S.roof];S.color='state';S.roof=false}else{S.at=TODAY;if(avant)[S.color,S.roof]=avant}
 import('./tools').then(m=>{m.toolsUI();scrub();if(S.mode==='3d')build3();if(oui)$('#at').focus({preventScroll:true});else document.querySelector('#tools [data-film]')?.focus({preventScroll:true})})}
export const dsnap=t=>{const d=new Date(t);d.setHours(0,0,0,0);return +d};
V.playing=0;

export function init(){
$('#at').addEventListener('input',e=>{const[a]=span();let t=dsnap(a+(+e.target.value)*DAY+DAY/2);if(Math.abs(t-TODAY)<3*DAY)t=TODAY;S.at=t;scrub();build3()});
$('#filmfin').onclick=()=>film(false);
$('#play').onclick=()=>{if(V.playing){V.playing=0;return}const[a,b]=span();V.playing=1;const t0=performance.now(),D=7000;
 const step=n=>{if(!V.playing){S.at=TODAY;scrub();build3();return}const k=Math.min(1,(n-t0)/D);S.at=dsnap(a+(b-a)*k);scrub();build3();
  if(k<1)requestAnimationFrame(step);else setTimeout(()=>{V.playing=0;S.at=TODAY;scrub();build3()},1400)};requestAnimationFrame(step)};
}
