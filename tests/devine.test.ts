import { describe, expect, it } from 'vitest';
import { devinerLot } from '../src/app/devine';

// Audit passe 4, Q39 : le lot est deviné d'après l'intitulé.
describe('lot deviné', () => {
  it.each([
    // les seize tâches de la maison d'exemple
    ['Démolition des cloisons et dépose des sols', 'demol'], ['Réfection de la toiture', 'toit'], ['Fenêtres double vitrage RDC', 'menu'],
    ['Remplacement du tableau électrique', 'elec'], ['Électricité RDC (mise aux normes)', 'elec'], ['Plomberie cuisine, WC et chaufferie', 'plomb'],
    ['Isolation des murs RDC', 'iso'], ['Pompe à chaleur et radiateurs', 'chauf'], ['Électricité étage', 'elec'], ['Salle de bain complète', 'plomb'],
    ['Isolation des rampants', 'iso'], ['Placo et bandes', 'iso'], ['Rénovation de l\'escalier', 'sol'], ['Parquet chêne', 'sol'],
    ['Carrelage cuisine, entrée et salle de bain', 'sol'], ['Peinture de toute la maison', 'peint'],
    // le travail avant la pièce, et le premier travail cité
    ['Peinture de la salle de bain', 'peint'], ['Dépose du carrelage', 'demol'], ['Plancher chauffant', 'chauf'], ['PEINTURE', 'peint'], ['Refaire le tableau', 'elec'],
    // rien de connu
    ['', 'autre'], ['Ménage de fin de chantier', 'autre'], ['Consoler les voisins', 'autre'],
  ])('« %s » : %s', (t, lot) => expect(devinerLot(t)).toBe(lot));
});
