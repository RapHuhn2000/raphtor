// Raphtor-Add-On "Bild in Bild": Knopf am Video (oder Alt+P) oeffnet das Video im flüssigen Bild-in-Bild-Fenster des Browsers
// (Bild und Ton kommen direkt vom Video). Unter dem Fenster klebt eine kleine Lautstaerke-Leiste, die nur bei Hover erscheint.
// Beim Schliessen wird das Video pausiert und der Tab mit dem Video kommt nach vorne.
var W = window, D = document;
if (!W.__raphtorPip) {
  W.__raphtorPip = true;
  var host = null, btn = null, hideTimer = 0, target = null, active = null, dock = null;
  var BTN_STYLE = 'all:initial;position:fixed;z-index:2147483647;display:none;cursor:pointer;font:600 13px "Segoe UI",sans-serif;color:#fff;background:rgba(20,18,36,.88);border:1px solid rgba(160,140,255,.7);border-radius:8px;padding:6px 10px;box-shadow:0 2px 10px rgba(0,0,0,.5);user-select:none';

  function videos() { return Array.prototype.slice.call(D.querySelectorAll('video')); }
  // Kein Knopf auf Vorschau-Kacheln (z. B. YouTube-Startseite) und nur auf echten Video-Seiten
  var PREVIEW = 'ytd-video-preview,ytd-rich-item-renderer,ytd-thumbnail,ytd-grid-video-renderer,ytd-compact-video-renderer,ytd-playlist-video-renderer,ytd-rich-grid-media,#inline-player,[class*="preview"],[class*="Preview"],[class*="thumbnail"]';
  function allowed(v) {
    try {
      if (/(^|\.)youtube\.com$/.test(location.hostname) && !/^\/(watch|shorts|live|embed)/.test(location.pathname)) return false;
      if (v.closest(PREVIEW)) return false;
    } catch (e) {}
    return true;
  }
  function big(v) { var r = v.getBoundingClientRect(); return r.width >= 200 && r.height >= 110 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth && (v.readyState > 0 || v.currentSrc || v.srcObject) && allowed(v); }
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
    } else if (e.altKey && !e.ctrlKey && !e.shiftKey && !e.metaKey && D.pictureInPictureElement) {
      var pv = D.pictureInPictureElement;
      if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); pv.muted = false; pv.volume = Math.min(1, Math.round((pv.volume + 0.05) * 20) / 20); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); pv.volume = Math.max(0, Math.round((pv.volume - 0.05) * 20) / 20); }
      else if (e.key === 'm' || e.key === 'M') { e.preventDefault(); e.stopPropagation(); pv.muted = !pv.muted; }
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

  // Zurueck zur Quelle: den Tab mit dem Video wieder nach vorne holen
  function toOrigin() {
    try {
      raphtor.tabs.list().then(function (list) {
        var here = location.href.split('#')[0];
        var t = list.filter(function (x) { return String(x.url).split('#')[0] === here; })[0];
        if (t && !t.active) raphtor.tabs.activate(t.id).catch(function () {});
      }).catch(function () {});
    } catch (e) {}
  }

  // Lautstaerke-Leiste unter dem Bild-in-Bild-Fenster (eigenes kleines Fenster, das der Browser an das Fenster haengt)
  function openDock(v) {
    closeDock();
    var win = null;
    try { win = W.open('raphtor-addon://pip/vol.html', 'raphtorDock' + Date.now(), 'raphtor-popup,dock=pip,width=300,height=40'); } catch (e) {}
    if (!win) return;
    var d = dock = { win: win, v: v, timer: 0, onMsg: null, onVol: null };
    var post = function () { try { win.postMessage({ t: 'state', vol: v.volume, muted: v.muted }, '*'); } catch (e) {} };
    d.onMsg = function (e) {
      if (e.source !== win) return; var m = e.data || {};
      if (m.t === 'hello') post();
      else if (m.t === 'vol') { v.muted = false; v.volume = Math.max(0, Math.min(1, Number(m.x) || 0)); if (v.volume === 0) v.muted = true; }
      else if (m.t === 'mute') { v.muted = !v.muted; if (!v.muted && v.volume === 0) v.volume = 0.5; }
    };
    d.onVol = post;
    W.addEventListener('message', d.onMsg); v.addEventListener('volumechange', d.onVol);
    d.timer = setInterval(function () { if (win.closed) closeDock(); }, 1000);
  }
  function closeDock() {
    if (!dock) return; var d = dock; dock = null;
    clearInterval(d.timer); W.removeEventListener('message', d.onMsg); try { d.v.removeEventListener('volumechange', d.onVol); } catch (e) {}
    try { if (d.win && !d.win.closed) d.win.close(); } catch (e) {}
  }

  // Gilt fuer jedes Bild in Bild (unser Knopf, Alt+P, der PiP-Knopf der Seite): Leiste oeffnen, Steuerung setzen
  function onEnter(v) {
    if (active === v && dock) return;
    active = v; setHandlers(v); openDock(v);
    // Manche Seiten setzen ihre eigenen Handler nach: kurz danach erneut setzen
    setTimeout(function () { if (active === v) setHandlers(v); }, 1500);
  }
  // Fenster geschlossen (X oder zurueck zum Tab): Video anhalten, Leiste weg, Tab nach vorne
  function onLeave(v) {
    if (active !== v) return;
    active = null; try { v.pause(); } catch (e) {} clearHandlers(); closeDock(); toOrigin();
  }
  D.addEventListener('enterpictureinpicture', function (e) { if (e.target && e.target.tagName === 'VIDEO') onEnter(e.target); }, true);
  D.addEventListener('leavepictureinpicture', function (e) { if (e.target && e.target.tagName === 'VIDEO') onLeave(e.target); }, true);
  if (D.pictureInPictureElement) onEnter(D.pictureInPictureElement);

  function toggle(v) {
    if (D.pictureInPictureElement) { D.exitPictureInPicture().catch(function () {}); return; }
    try {
      v.disablePictureInPicture = false; v.removeAttribute('disablepictureinpicture');
      v.requestPictureInPicture().catch(function (e) { console.debug('[Bild in Bild]', e && e.message); });
    } catch (e) { console.debug('[Bild in Bild]', e && e.message); }
  }
}
