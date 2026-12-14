// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).
import { caps } from './calque';
import { VIEWS } from './nav';
import { renderAll } from './panels';
import { drawPlan } from './plan';
import { connect } from './save';
import { $, S } from './state';

export const h0=location.hash.slice(1);
export const roP=new ResizeObserver(()=>{if(S.mode==='plan')drawPlan()});

export function init(){
if(VIEWS[h0]){S.mode=VIEWS[h0].mode;S.v={k:VIEWS[h0].v}}
renderAll();
connect();
caps();
roP.observe($('#stage'));
}
