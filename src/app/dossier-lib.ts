/** Dossier de déclaration préalable et planches PDF : tout ce qui ne sert que dans ces deux vues, en un seul morceau
    chargé au premier besoin par dossier-vue.ts (audit passe 4, Q48). Les écouteurs se posent au chargement, une fois. */
import * as print from './print';
import * as dossier from './dossier';
import * as cerfa from './cerfa';
import * as insert from './insert';
import * as notice from './notice';
import * as derog from './derog';
import * as aspect from './aspect';
import * as terrain from './site-fiche';
import * as menuis from './menuis';
import * as photos from './photos';

for (const m of [print, dossier, cerfa, insert, notice, derog, aspect, terrain, menuis, photos]) m.init();
export const { vDossier, dpVerdict, dpNeed } = dossier;
export const { PV, photos: photosDossier, photoData, preparePhotos } = photos;
export const { vPrint, downloadMenuis } = print;
export const { vSite } = terrain;
