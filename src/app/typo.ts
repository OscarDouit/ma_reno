/* Règles d'écriture communes à l'application et aux e-mails (audit passe 4, Q72 et Q73). Calcul seul : rien ne touche la page ici. */

/** Espace insécable : la ponctuation ne tombe jamais seule à la ligne. */
export const INS = '\u00a0';

/** Typographie française d'un texte affiché : espace insécable avant « : ; ? ! » et à l'intérieur des guillemets.
    Pas pour une valeur saisie, un fichier tableur ni un nom de fichier. */
export const fr = (t: string): string => t.replace(/ +(?=[:;?!»])/g, INS).replace(/« +/g, '«' + INS);

/** La même chose dans du HTML (e-mails), sans toucher aux balises. */
export const frHtml = (h: string): string => h.replace(/<[^>]*>|[^<]+/g, (x) => (x[0] === '<' ? x : fr(x)));

/** « 1 pièce », « 3 pièces », « 2 niveaux ». p : le pluriel, quand un s final ne suffit pas. */
export const pl = (n: number, s: string, p?: string): string => `${n} ${n > 1 ? p ?? s + (/(eau|yau)$/.test(s) ? 'x' : 's') : s}`;
