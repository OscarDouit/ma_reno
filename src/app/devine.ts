/* Lot deviné d'après l'intitulé d'une tâche (audit passe 4, Q39). Calcul seul.
   Le travail cité en premier l'emporte : « Dépose du carrelage » est une démolition, « Carrelage de la cuisine » un sol. */

const NET = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/’/g, '\'').toLowerCase();
/** À égalité de place, la première ligne l'emporte : « plancher chauffant » est un chauffage. */
const MOTS: [string, RegExp][] = [
  ['chauf', /\b(chauffages?|chauffants?|plancher chauffant|chaudieres?|radiateurs?|pompe a chaleur|pac|poeles?|clim\w*|insert|cheminee)\b/],
  ['plomb', /\b(plomb\w*|sanitaires?|robinet\w*|douches?|baignoires?|lavabos?|vasques?|eviers?|chauffe-eau|ballon|evacuations?|tuyau\w*|siphons?)\b/],
  ['elec', /\b(electri\w*|tableau|prises?|interrupteurs?|eclairages?|luminaires?|cablages?|vmc|domotique|spots?)\b/],
  ['demol', /\b(demol\w*|depos\w*|abatt\w*|cass\w*|arrach\w*|gravats|benne|debarras\w*|ipn|murs? porteurs?)\b/],
  ['toit', /\b(toit\w*|couvertures?|tuiles?|ardoises?|charpentes?|gouttieres?|zinguerie|velux)\b/],
  ['menu', /\b(menuiseries?|fenetres?|portes?|portes?-fenetres?|baies?|volets?|vitrages?|portails?|placards?)\b/],
  ['iso', /\b(isol\w*|placo\w*|platr\w*|cloisons?|doublages?|laine|bandes|faux[- ]plafonds?)\b/],
  ['sol', /\b(sols?|parquets?|carrel\w*|faiences?|lino\w*|moquettes?|stratifies?|escaliers?|ragreages?|chapes?|planchers?|plinthes?)\b/],
  ['peint', /\b(peint\w*|peindre|repeindre|papiers? peints?|enduits?|tapisserie|lasures?|vernis)\b/],
];
/** Une pièce ne dit le travail que si rien d'autre ne le dit : « Salle de bain », mais « Peinture de la salle de bain ». */
const PIECES: [string, RegExp][] = [['plomb', /\b(salles? de bains?|salles? d'eau|sdb|wc|toilettes)\b/]];

/** Lot de l'intitulé, ou « autre » s'il ne dit rien de connu. */
export function devinerLot(titre: string): string {
  const s = NET(titre);
  for (const L of [MOTS, PIECES]) {
    let lot = '', place = Infinity;
    for (const [k, re] of L) { const i = s.search(re); if (i >= 0 && i < place) { lot = k; place = i; } }
    if (lot) return lot;
  }
  return 'autre';
}
