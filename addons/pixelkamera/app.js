// Raphtor-Add-On "Pixel-Kamera": Webcam-Bild als ASCII, Mosaik, Waermebild, Comic, Kanten, Matrix (alles lokal im Tab)
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var v = $('v'), cv = $('out'), ctx = cv.getContext('2d'), small = document.createElement('canvas'), sctx = small.getContext('2d', { willReadFrequently: true });
  var stream = null, raf = 0, last = 0, frames = 0, fpsT = 0;
  var RAMP = ' .\'`^",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$';
  var GREEN = ['#021', '#052', '#0a4', '#3f8', '#aff'];

  function lum(r, g, b) { return 0.299 * r + 0.587 * g + 0.114 * b; }
  function contrast(x, c) { x = (x - 128) * c + 128; return x < 0 ? 0 : x > 255 ? 255 : x; }

  function heat(t) { // 0..1 -> Waermebild-Farbe
    var stops = [[0, 0, 40], [60, 0, 140], [200, 20, 120], [255, 120, 0], [255, 230, 60], [255, 255, 255]], p = t * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(p)), f = p - i, a = stops[i], b = stops[i + 1];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    if (!stream || v.readyState < 2) return;
    var now = performance.now(); if (now - last < 33) return; last = now;
    var cols = +$('res').value, ar = v.videoHeight / v.videoWidth || 0.75, mode = $('mode').value, text = mode === 'ascii' || mode === 'asciic' || mode === 'matrix';
    var cw = text ? 0.55 : 1; // Zeichen sind hoeher als breit
    var rows = Math.max(8, Math.round(cols * ar * cw));
    if (small.width !== cols || small.height !== rows) { small.width = cols; small.height = rows; }
    sctx.save(); if ($('mirror').checked) { sctx.translate(cols, 0); sctx.scale(-1, 1); } sctx.drawImage(v, 0, 0, cols, rows); sctx.restore();
    var d = sctx.getImageData(0, 0, cols, rows).data, con = +$('con').value / 100;
    var cellW = Math.max(4, Math.floor(Math.min(innerWidth - 60, 1400) / cols)), cellH = text ? Math.round(cellW / 0.55) : cellW;
    var W = cols * cellW, H = rows * cellH; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (text) { ctx.font = 'bold ' + Math.round(cellH * 0.95) + 'px Consolas, monospace'; ctx.textBaseline = 'top'; }
    for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
      var i = (y * cols + x) * 4, r = contrast(d[i], con), g = contrast(d[i + 1], con), b = contrast(d[i + 2], con), l = lum(r, g, b) / 255, px = x * cellW, py = y * cellH;
      if (mode === 'ascii') { ctx.fillStyle = '#e8e8f0'; ctx.fillText(RAMP[Math.min(RAMP.length - 1, Math.floor(l * RAMP.length))], px, py); }
      else if (mode === 'asciic') { ctx.fillStyle = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')'; ctx.fillText(RAMP[Math.min(RAMP.length - 1, Math.floor(l * RAMP.length))], px, py); }
      else if (mode === 'matrix') { ctx.fillStyle = GREEN[Math.min(4, Math.floor(l * 5))]; ctx.fillText(RAMP[Math.min(RAMP.length - 1, Math.floor(l * RAMP.length))], px, py); }
      else if (mode === 'mosaic') { ctx.fillStyle = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')'; ctx.fillRect(px, py, cellW - 1, cellH - 1); }
      else if (mode === 'thermal') { var h = heat(l); ctx.fillStyle = 'rgb(' + (h[0] | 0) + ',' + (h[1] | 0) + ',' + (h[2] | 0) + ')'; ctx.fillRect(px, py, cellW, cellH); }
      else if (mode === 'comic') { var q = function (c) { return (Math.round(c / 255 * 3) / 3 * 255) | 0; }; ctx.fillStyle = 'rgb(' + q(r) + ',' + q(g) + ',' + q(b) + ')'; ctx.fillRect(px, py, cellW, cellH); }
      else if (mode === 'edge') {
        if (x > 0 && y > 0 && x < cols - 1 && y < rows - 1) {
          var L = function (xx, yy) { var j = (yy * cols + xx) * 4; return lum(d[j], d[j + 1], d[j + 2]); };
          var gx = -L(x - 1, y - 1) - 2 * L(x - 1, y) - L(x - 1, y + 1) + L(x + 1, y - 1) + 2 * L(x + 1, y) + L(x + 1, y + 1);
          var gy = -L(x - 1, y - 1) - 2 * L(x, y - 1) - L(x + 1, y - 1) + L(x - 1, y + 1) + 2 * L(x, y + 1) + L(x + 1, y + 1);
          var m = Math.min(255, Math.sqrt(gx * gx + gy * gy) * con); ctx.fillStyle = 'rgb(' + (m * 0.5 | 0) + ',' + (m * 0.8 | 0) + ',' + (m | 0) + ')'; ctx.fillRect(px, py, cellW, cellH);
        }
      }
    }
    frames++; if (now - fpsT > 1000) { $('info').textContent = frames + ' Bilder/s · ' + cols + '×' + rows; frames = 0; fpsT = now; }
  }

  async function start() {
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; $('start').textContent = 'Kamera starten'; $('snap').disabled = true; $('msg').hidden = false; $('msg').textContent = 'Kamera aus.'; return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    } catch (e) {
      $('msg').hidden = false; $('msg').textContent = e && e.name === 'NotAllowedError' ? 'Die Kamera wurde nicht erlaubt.' : e && e.name === 'NotFoundError' ? 'Es wurde keine Kamera gefunden.' : 'Die Kamera lässt sich nicht öffnen: ' + (e && e.message || e); return;
    }
    v.srcObject = stream; try { await v.play(); } catch (e) {}
    $('msg').hidden = true; $('start').textContent = 'Kamera stoppen'; $('snap').disabled = false;
  }
  $('start').addEventListener('click', start);
  $('snap').addEventListener('click', function () {
    var a = document.createElement('a'), d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    a.href = cv.toDataURL('image/png'); a.download = 'pixel-kamera-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()) + '.png';
    document.body.appendChild(a); a.click(); a.remove();
  });
  window.addEventListener('beforeunload', function () { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); });
  frame();
})();
