import qrcode from 'qrcode-generator';

/** Code QR d'un lien, en SVG. Module chargé seulement quand on affiche un code (audit passe 4, Q48). */
export function qrSvg(txt: string): string {
  const q = qrcode(0, 'M'); q.addData(txt); q.make();
  return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
}
