// @ts-nocheck
// Module généré depuis le prototype mono-fichier (voir docs/ARCHITECTURE.md).

export const TYPES={sejour:{n:'Séjour',c:'#f2c57c'},cuisine:{n:'Cuisine',c:'#93d6b9'},chambre:{n:'Chambre',c:'#a9bdf0'},sdb:{n:'Salle de bain',c:'#86d0ea'},wc:{n:'WC',c:'#b4dfec'},
 entree:{n:'Entrée / couloir',c:'#ebc2b2'},escalier:{n:'Cage d\'escalier',c:'#d4b394'},bureau:{n:'Bureau',c:'#c6b3ef'},buanderie:{n:'Buanderie / chaufferie',c:'#cad5da'},
 cave:{n:'Cave',c:'#cbc2b4'},garage:{n:'Garage',c:'#bcbcbc'},combles:{n:'Combles',c:'#ebcf9f'},exterieur:{n:'Terrasse / véranda',c:'#c9dd9d'},autre:{n:'Autre',c:'#dcdcdc'}};
export const COND={renover:'À rénover',rafraichir:'À rafraîchir',bon:'Bon état'};
export const LOTS={demol:{n:'Démolition',c:'#9aa3ad'},toit:{n:'Toiture',c:'#7c8ce0'},menu:{n:'Menuiseries',c:'#d69a5e'},elec:{n:'Électricité',c:'#f2b600'},plomb:{n:'Plomberie',c:'#2fb3f0'},
 chauf:{n:'Chauffage',c:'#ff6352'},iso:{n:'Isolation & placo',c:'#ef84bb'},sol:{n:'Sols & escalier',c:'#7cc95a'},peint:{n:'Peinture',c:'#b97ce6'},autre:{n:'Autre',c:'#8d8f96'}};
export const DPE=['A','B','C','D','E','F','G'];
export const DAY=864e5,TODAY=(()=>{const d=new Date();d.setHours(0,0,0,0);return +d})();
export const STL={todo:'À faire',doing:'En cours',done:'Terminée'},NXT={todo:'doing',doing:'done',done:'todo'};
export const RSL={none:'Pas de travaux',todo:'Travaux à venir',doing:'En travaux',done:'Terminée'};
// pas d'accroche du plan : 1 cm (pièces, murs, ouvertures, appareils)
export const GRID=.01;

export function init(){}
