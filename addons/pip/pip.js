// Raphtor-Add-On "Bild in Bild": laeuft isoliert in Webseiten. Ein Knopf am Video (oder Alt+P) oeffnet das Video im kleinen
// Bild-in-Bild-Fenster des Browsers. Dort gibt es Pause, Vor/Zurueck, Leiste zum Spulen und Schliessen.
// Beim Schliessen des kleinen Fensters wird das Video pausiert.
var W = window, D = document;
if (!W.__raphtorPip) {
  W.__raphtorPip = true;
  var host = null, btn = null, hideTimer = 0, target = null, active = null;
  var BTN_STYLE = 'all:initial;position:fixed;z-index:2147483647;display:none;cursor:pointer;font:600 13px "Segoe UI",sans-serif;color:#fff;background:rgba(20,18,36,.88);border:1px solid rgba(160,140,255,.7);border-radius:8px;padding:6px 10px;box-shadow:0 2px 10px rgba(0,0,0,.5);user-select:none';

  function videos() { return Array.prototype.slice.call(D.querySelectorAll('video')); }
  function big(v) { var r = v.getBoundingClientRect(); return r.width >= 200 && r.height >= 110 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth && (v.readyState > 0 || v.currentSrc || v.srcObject); }
  function videoAt(x, y) { return videos().find(function (v) { if (!big(v)) return false; var r = v.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }) || null; }
  function bestVideo() {
    var c = videos().filter(big);
    c.sort(function (a, b) { var pa = a.paused ? 0 : 1, pb = b.paused ? 0 : 1; if (pa !== pb) return pb - pa; var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return rb.width * rb.height - ra.width * ra.height; });
    return c[0] || null;
  }

  function ensureButton() {
    if (host) return;
    host = D.createElement('div'); host.style.cssText = 'all:initial';
    var sh = host.attachShadow({ mode: 'closed' });
    btn = D.createElement('div'); btn.textContent = '⧉ Bild in Bild'; btn.title = 'Bild in Bild (Alt+P)'; btn.style.cssText = BTN_STYLE;
    btn.addEventListener('mousedown', function (e) { e.preventDefault(); e.stopPropagation(); }, true);
    btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (target) toggle(target); hideButton(); }, true);
    btn.addEventListener('mouseenter', function () { clearTimeout(hideTimer); });
    sh.appendChild(btn); D.documentElement.appendChild(host);
  }
  function hideButton() { if (btn) btn.style.display = 'none'; }
  function showButton(v) {
    if (D.pictureInPictureElement) return;
    ensureButton(); target = v;
    var r = v.getBoundingClientRect();
    btn.style.display = 'block';
    btn.style.left = Math.max(4, Math.min(innerWidth - 130, r.right - 130)) + 'px';
    btn.style.top = Math.max(4, r.top + 12) + 'px';
    clearTimeout(hideTimer); hideTimer = setTimeout(hideButton, 2600);
  }
  var lastMove = 0;
  D.addEventListener('mousemove', function (e) {
    var t = Date.now(); if (t - lastMove < 120) return; lastMove = t;
    var v = videoAt(e.clientX, e.clientY);
    if (v) showButton(v);
  }, true);
  D.addEventListener('keydown', function (e) {
    if (e.altKey && !e.ctrlKey && !e.shiftKey && !e.metaKey && (e.key === 'p' || e.key === 'P')) {
      e.preventDefault(); e.stopPropagation();
      if (D.pictureInPictureElement) { D.exitPictureInPicture().catch(function () {}); return; }
      var v = bestVideo(); if (v) toggle(v);
    }
  }, true);

  // Naechstes / vorheriges Video der Seite (z. B. YouTube-Playlist); sonst 10 Sekunden springen
  function pageButton(sel) { var n = D.querySelector(sel); return n && n.offsetParent !== null && getComputedStyle(n).display !== 'none' ? n : null; }
  function jump(v, dir) { try { if (isFinite(v.duration)) v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + dir * 10)); } catch (e) {} }
  var ACTIONS = ['nexttrack', 'previoustrack', 'seekforward', 'seekbackward'];
  function setHandlers(v) {
    var ms = navigator.mediaSession; if (!ms) return;
    var set = function (n, f) { try { ms.setActionHandler(n, f); } catch (e) {} };
    set('nexttrack', function () { var b = pageButton('.ytp-next-button'); if (b) b.click(); else jump(v, 1); });
    set('previoustrack', function () { var b = pageButton('.ytp-prev-button'); if (b) b.click(); else jump(v, -1); });
    set('seekforward', function () { jump(v, 1); });
    set('seekbackward', function () { jump(v, -1); });
  }
  function clearHandlers() { var ms = navigator.mediaSession; if (!ms) return; ACTIONS.forEach(function (n) { try { ms.setActionHandler(n, null); } catch (e) {} }); }

  function toggle(v) {
    if (D.pictureInPictureElement) { D.exitPictureInPicture().catch(function () {}); return; }
    try {
      v.disablePictureInPicture = false;
      v.removeAttribute('disablepictureinpicture');
      v.requestPictureInPicture().then(function () {
        active = v; setHandlers(v);
        // Fenster geschlossen (X oder zurueck zum Tab): Video anhalten
        v.addEventListener('leavepictureinpicture', function () { active = null; try { v.pause(); } catch (e) {} clearHandlers(); }, { once: true });
        // Manche Seiten setzen ihre eigenen Handler nach: kurz danach erneut setzen
        setTimeout(function () { if (active === v) setHandlers(v); }, 1500);
      }).catch(function (e) { console.debug('[Bild in Bild]', e && e.message); });
    } catch (e) { console.debug('[Bild in Bild]', e && e.message); }
  }
}
