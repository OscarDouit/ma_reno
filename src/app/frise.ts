// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { span } from './derive';
import { DAY, TODAY } from './ref';
import { build3 } from './scene3d';
import { $, C, S, fd, tasks } from './state';
import { V } from './vars';

export function scrub(){const sc=$('#scrub');sc.hidden=S.mode!=='3d'||!tasks().length||!Object.keys(C.rooms).length;if(sc.hidden)return;
 const[a,b]=span(),r=$('#at');r.min=0;r.max=Math.round((b-a)/DAY);r.value=Math.round((S.at-a)/DAY);
 $('#atl').innerHTML=`${fd(S.at,{day:'numeric',month:'short',year:'numeric'})}<small>${S.at===TODAY?"aujourd'hui":S.at<TODAY?'retour en arrière':'projection'}</small>`}
export const dsnap=t=>{const d=new Date(t);d.setHours(0,0,0,0);return +d};
V.playing=0;

export function init(){
$('#at').addEventListener('input',e=>{const[a]=span();let t=dsnap(a+(+e.target.value)*DAY+DAY/2);if(Math.abs(t-TODAY)<3*DAY)t=TODAY;S.at=t;scrub();build3()});
$('#play').onclick=()=>{if(V.playing){V.playing=0;return}const[a,b]=span();V.playing=1;const t0=performance.now(),D=7000;
 const step=n=>{if(!V.playing){S.at=TODAY;scrub();build3();return}const k=Math.min(1,(n-t0)/D);S.at=dsnap(a+(b-a)*k);scrub();build3();
  if(k<1)requestAnimationFrame(step);else setTimeout(()=>{V.playing=0;S.at=TODAY;scrub();build3()},1400)};requestAnimationFrame(step)};
}
