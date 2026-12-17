'use strict';
// Raphtor-Logo: Punk-Raptor im Kreis (vereinfachte Fassung ohne Zaehne, damit er auch klein lesbar bleibt).
// logoSvg({ tile }) liefert ein statisches SVG (fuer Icons); die Startseiten tragen dieselbe Zeichnung mit Animation direkt im HTML.
const HEAD = 'M16 58 C18 44 32 36 50 38 L88 46 C100 48 112 52 114 58 C114 64 110 68 104 70 L64 78 C58 86 44 90 32 86 C20 82 14 70 16 58 Z';
const MOUTH = 'M113 61 C96 64 78 66 62 68 C57 68.5 54 66 52 62';
const SPIKES = ['26,46 24,18 38,40', '36,40 40,10 50,38', '48,38 58,8 62,40', '60,40 74,16 72,46'];

function logoSvg(o = {}) {
  const ring = o.ring || '#3E5641', tile = o.tile ? `<rect width="130" height="130" rx="28" fill="#1E1B18"/>` : '';
  const k = o.scale || 0.82, tx = (65 - 65 * k).toFixed(2), ty = (65 - 47 * k + (o.dy || 0)).toFixed(2);
  const w0 = o.inset ? `<g transform="translate(65 65) scale(${o.inset}) translate(-65 -65)">` : '', w1 = o.inset ? '</g>' : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 130" width="130" height="130">${tile}${w0}`
    + `<circle cx="65" cy="65" r="${o.tile ? 56 : 62}" fill="${ring}"/>`
    + `<g transform="translate(${tx},${ty}) scale(${k})">`
    + SPIKES.map((p) => `<polygon points="${p}" fill="#C8553D"/>`).join('')
    + `<path d="${HEAD}" fill="#F6EBD9"/><path d="${MOUTH}" fill="none" stroke="#5B3A29" stroke-width="3" stroke-linecap="round"/>`
    + `<circle cx="50" cy="52" r="10" fill="#E9A23B"/><ellipse cx="50" cy="52" rx="2.8" ry="8.5" fill="#5B3A29"/>`
    + `<path d="M38 44 Q50 35 63 44" fill="none" stroke="#5B3A29" stroke-width="3.5" stroke-linecap="round"/></g>${w1}</svg>`;
}
module.exports = { logoSvg, HEAD, MOUTH, SPIKES };
