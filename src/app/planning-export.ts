// @ts-nocheck
/* Sorties du planning (audit passe 4, Q40) : le PDF d'une page et l'ajout à l'agenda. Le PDF se charge au premier clic. */
import { C, S, eur, meta, tasks } from './state';
import { toast } from './save';
import { voit } from './droits';
import { echecPdf, garderOutils } from './outils-pdf';
import { ics, rdvPaiement, rdvTache } from './agenda';

const maison = () => meta().name || 'Ma maison';
const fichier = (s) => s.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 90);
function donner(L, nom) {
  const u = URL.createObjectURL(new Blob([ics(L, maison())], { type: 'text/calendar;charset=utf-8' })), l = document.createElement('a');
  l.href = u; l.download = fichier(nom) + '.ics'; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000);
  toast(`Fichier d'agenda téléchargé (${L.length > 1 ? L.length + ' dates' : '1 date'}). Ouvrez-le pour l'ajouter à votre agenda.`, false);
}
/** Paiements encore à faire et datés, parmi les montants que ce compte peut voir. */
const aPayer = () => tasks().filter(voit).flatMap((t) => (t.pay || []).filter((x) => !x.p && x.d).map((x) => rdvPaiement(t, x, eur(x.m), maison())));

/** Boutons en tête du planning. */
export const sortiesPlanning = () => '<button class="b s" data-planpdf>Calendrier en PDF</button><button class="b s" data-agenda="planning">Ajouter à mon agenda</button>';
/** Bouton de la fiche d'une tâche. */
export const agendaTache = (t) => (t.d ? '<div class="agt"><button class="b s" data-agenda="tache">Ajouter à mon agenda</button></div>' : '');
/** Bouton sous « Prochains paiements ». */
export const agendaPaiements = () => (aPayer().length ? '<button class="b s" data-agenda="paiements" style="margin:8px 0 4px">Ajouter ces échéances à mon agenda</button>' : '');

let enCours = false;
document.addEventListener('click', async (e) => {
  const b = e.target.closest?.('[data-planpdf],[data-agenda],[data-agendap]'); if (!b) return; const k = b.dataset.agenda;
  if (k === 'planning') {
    const L = tasks().filter((t) => t.d && t.st !== 'done');
    if (L.length) donner(L.map((t) => rdvTache(t, maison())), `${maison()} - calendrier`); else toast('Toutes les tâches sont terminées : rien à ajouter à l\'agenda.', false);
  } else if (k === 'paiements') donner(aPayer(), `${maison()} - paiements`);
  else if (k === 'tache') { const t = C.tasks[S.v.id]; if (t?.d) donner([rdvTache(t, maison())], t.t || 'Tâche'); }
  else if (b.dataset.agendap) {
    const t = C.tasks[S.v.id], x = (t?.pay || []).find((y) => y.id === b.dataset.agendap);
    if (x?.d && voit(t)) donner([rdvPaiement(t, x, eur(x.m), maison())], `${t.t || 'Tâche'} - ${x.n || 'Paiement'}`);
  } else if (!enCours) {
    enCours = true; toast('Préparation du PDF…', false);
    try {
      const [{ jsPDF }, { ecrirePlanning }] = await Promise.all([import('jspdf'), import('./planning-pdf')]), doc = ecrirePlanning(jsPDF, tasks(), maison());
      doc.save(fichier(`${maison()} - calendrier`) + '.pdf'); garderOutils(); toast('Calendrier téléchargé en PDF', false);
    } catch (x) { console.warn(x); toast(echecPdf(), false); } finally { enCours = false; }
  }
});
