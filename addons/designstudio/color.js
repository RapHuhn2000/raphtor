(function () {
  'use strict';
  function hex2rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function rgb2hex(r, g, b) { return '#' + [r, g, b].map(function (v) { return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'); }).join(''); }
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255; var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn;
    if (d) { s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
    return [h, s, l];
  }
  function hsl2hex(h, s, l) {
    h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
    var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2, r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
    return rgb2hex((r + m) * 255, (g + m) * 255, (b + m) * 255);
  }
  // Aus Grundfarbe und Akzent alle Oberflaechenfarben ableiten. lum 0..10: dunkler bis etwas heller (alles bleibt dunkel genug fuer weisse Schrift)
  function derive(base, accent, lum) {
    var hs = rgb2hsl.apply(null, hex2rgb(base)), h = hs[0], s = Math.min(0.55, Math.max(0.12, hs[1])), k = (lum == null ? 5 : lum) / 10, L = function (v) { return Math.min(0.34, v * (0.75 + k * 0.5)); };
    var ah = rgb2hsl.apply(null, hex2rgb(accent))[0];
    var v = { '--c-deep': hsl2hex(h, s * 0.8, L(0.055)), '--c-tab': hsl2hex(h, s * 0.8, L(0.085)), '--c-tabhover': hsl2hex(h, s * 0.8, L(0.115)), '--c-panel': hsl2hex(h, s * 0.75, L(0.15)),
      '--c-hover': hsl2hex(h, s * 0.7, L(0.2)), '--c-input': hsl2hex(h, s * 0.8, L(0.07)), '--c-menu': hsl2hex(h, s * 0.78, L(0.105)), '--c-line': hsl2hex(h, s * 0.6, L(0.235)),
      '--c-hover2': hsl2hex(h, s * 0.7, L(0.175)), '--c-hover3': hsl2hex(h, s * 0.65, L(0.225)), '--c-sel': hsl2hex(ah, Math.min(0.55, s + 0.15), Math.min(0.32, 0.2 + k * 0.08)) };
    return { vars: v, bg: [hsl2hex(h, Math.min(0.6, s + 0.1), L(0.26)), hsl2hex(h, s * 0.7, L(0.06))] };
  }
  // Hauptfarben eines Bildes grob bestimmen (Histogramm in 4-Bit-Eimern, kein Netzwerk, keine KI)
  function paletteOf(img) {
    var c = document.createElement('canvas'), n = 72; c.width = n; c.height = n; var x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, n, n); var d = x.getImageData(0, 0, n, n).data, bk = {};
    for (var i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 200) continue; var key = (d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4), b = bk[key] || (bk[key] = { n: 0, r: 0, g: 0, b: 0 }); b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2];
    }
    var list = Object.keys(bk).map(function (k) { var b = bk[k], r = b.r / b.n, g = b.g / b.n, bl = b.b / b.n, hs = rgb2hsl(r, g, bl); return { n: b.n, r: r, g: g, b: bl, h: hs[0], s: hs[1], l: hs[2] }; });
    if (!list.length) return null;
    var total = list.reduce(function (a, b) { return a + b.n; }, 0);
    // Grundfarbe: haeufigste Farbe mit etwas Farbe (Gewicht Haeufigkeit mal Saettigung); reines Grau nur, wenn es nichts anderes gibt
    var base = list.slice().sort(function (a, b) { return b.n * (0.25 + b.s) - a.n * (0.25 + a.s); })[0];
    // Akzent: kraeftige, mittelhelle Farbe, die nicht zu selten ist
    var cand = list.filter(function (p) { return p.s > 0.35 && p.l > 0.3 && p.l < 0.78 && p.n > total * 0.004; });
    var acc = (cand.length ? cand : list).slice().sort(function (a, b) { return b.s * (0.5 + Math.sqrt(b.n / total)) - a.s * (0.5 + Math.sqrt(a.n / total)); })[0];
    var avgL = list.reduce(function (a, p) { return a + p.l * p.n; }, 0) / total;
    return { base: rgb2hex(base.r, base.g, base.b), accent: hsl2hex(acc.h, Math.max(0.55, acc.s), Math.max(0.5, Math.min(0.66, acc.l))), lum: Math.round(Math.max(2, Math.min(8, 3 + avgL * 6))) };
  }
  window.DColor = { hex2rgb: hex2rgb, rgb2hex: rgb2hex, hsl2hex: hsl2hex, rgb2hsl: rgb2hsl, derive: derive, paletteOf: paletteOf };
})();
