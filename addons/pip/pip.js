// Raphtor-Add-On "Bild in Bild": laeuft isoliert in Webseiten. Ein Knopf am Video (oder Alt+P) oeffnet das Video im kleinen
// eigenen kleinen Fenster (immer im Vordergrund) mit Leiste: Pause, +-10 s, Vor/Zurueck, Spulen, Lautstaerke, Schliessen.
// Die Leiste blendet sich aus, wenn die Maus nicht im Fenster ist. Beim Schliessen wird das Video pausiert.
var W = window, D = document;
if (!W.__raphtorPip) {
  W.__raphtorPip = true;
  var host = null, btn = null, hideTimer = 0, target = null, active = null;
  var BTN_STYLE = 'all:initial;position:fixed;z-index:2147483647;display:none;cursor:pointer;font:600 13px "Segoe UI",sans-serif;color:#fff;background:rgba(20,18,36,.88);border:1px solid rgba(160,140,255,.7);border-radius:8px;padding:6px 10px;box-shadow:0 2px 10px rgba(0,0,0,.5);user-select:none';

  function videos() { return Array.prototype.slice.call(D.querySelectorAll('video')); }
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
    btn = D.createElement('div'); btn.style.cssText = 'all:initial;position:fixed;z-index:2147483647;display:none;gap:6px;font:600 13px "Segoe UI",sans-serif';
    var mk = function (text, title, mode) {
      var b = D.createElement('div'); b.textContent = text; b.title = title; b.style.cssText = BTN_STYLE.replace('position:fixed;', '').replace('display:none;', '').replace(/z-index:\d+;/, '');
      b.addEventListener('mousedown', function (e) { e.preventDefault(); e.stopPropagation(); }, true);
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (target) toggle(target, mode); hideButton(); }, true);
      btn.appendChild(b);
    };
    mk('⧉ Bild in Bild', 'Bild in Bild, flüssig (Alt+P)', 'native');
    mk('▭ Mit Leiste', 'Eigenes Fenster mit Leiste und Lautstärke (Alt+Umschalt+P)', 'bar');
    btn.addEventListener('mouseenter', function () { clearTimeout(hideTimer); });
    sh.appendChild(btn); D.documentElement.appendChild(host);
  }
  function hideButton() { if (btn) btn.style.display = 'none'; }
  function showButton(v) {
    if (pop && pop.win && pop.win.closed) closePop(false);
    if (D.pictureInPictureElement || pop) return;
    ensureButton(); target = v;
    var r = v.getBoundingClientRect();
    btn.style.display = 'flex';
    btn.style.left = Math.max(4, Math.min(innerWidth - 280, r.right - 280)) + 'px';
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
    if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'p' || e.key === 'P')) {
      e.preventDefault(); e.stopPropagation();
      if (pop && pop.win && pop.win.closed) closePop(false);
      if (pop || D.pictureInPictureElement) { toggle(null); return; }
      var v = bestVideo(); if (v) toggle(v, e.shiftKey ? 'bar' : 'native');
    } else if (e.altKey && !e.ctrlKey && !e.shiftKey && !e.metaKey && D.pictureInPictureElement && !pop) {
      // Lautstaerke im kleinen Browser-Fenster per Tastatur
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

  // Kein Knopf auf Vorschau-Kacheln (z. B. YouTube-Startseite) und nur auf echten Video-Seiten
  var PREVIEW = 'ytd-video-preview,ytd-rich-item-renderer,ytd-thumbnail,ytd-grid-video-renderer,ytd-compact-video-renderer,ytd-playlist-video-renderer,ytd-rich-grid-media,#inline-player,[class*="preview"],[class*="Preview"],[class*="thumbnail"]';
  function allowed(v) {
    try {
      if (/(^|\.)youtube\.com$/.test(location.hostname) && !/^\/(watch|shorts|live|embed)/.test(location.pathname)) return false;
      if (v.closest(PREVIEW)) return false;
    } catch (e) {}
    return true;
  }

  // Eigenes Fenster: das Bild wird lokal (WebRTC) ins kleine Fenster uebertragen, die Leiste dort steuert das Video
  var pop = null;
  function stateOf(v) { return { t: 'state', paused: v.paused, muted: pop ? pop.om : v.muted, vol: pop ? pop.ov : v.volume, cur: v.currentTime, dur: v.duration, title: D.title }; }
  function closePop(pause) {
    if (!pop) return; var p = pop; pop = null;
    clearInterval(p.timer); W.removeEventListener('message', p.onMsg);
    try { p.pc && p.pc.close(); } catch (e) {}
    try { if (p.win && !p.win.closed) p.win.close(); } catch (e) {}
    try { p.v.removeEventListener('volumechange', p.enf); p.v.pause(); p.v.muted = p.om; p.v.volume = p.ov; } catch (e) {}
    try { p.v.style.removeProperty('visibility'); if (p.vis) p.v.style.setProperty('visibility', p.vis, p.visPrio); } catch (e) {}
    if (!pause) { /* Video lief schon nicht mehr oder soll weiterlaufen */ }
    clearHandlers();
  }
  // Zurueck zur Quelle: den Tab mit dem Video wieder nach vorne holen (Tab mit gleicher Adresse, falls mehrere: nicht der gerade aktive)
  function toOrigin() {
    try {
      raphtor.tabs.list().then(function (list) {
        var here = location.href.split('#')[0];
        var same = list.filter(function (t) { return String(t.url).split('#')[0] === here; });
        var t = same[0]; if (!t) return;
        if (!t.active) raphtor.tabs.activate(t.id).catch(function () {});
      }).catch(function () {});
    } catch (e) {}
  }
  // Uebertragung an die Fenstergroesse anpassen: kleines Fenster = weniger Pixel = weniger Rechenlast, dafuer fluessig
  function encode(p) {
    if (!p.pc) return;
    var w = Math.max(640, Math.min(1920, (p.size && p.size.w) || 640)), vw = p.v.videoWidth || 1280;
    var scale = Math.max(1, vw / w), px = (vw / scale) * ((p.v.videoHeight || 720) / scale);
    p.pc.getSenders().forEach(function (sn) {
      if (!sn.track || sn.track.kind !== 'video') return;
      try {
        var pr = sn.getParameters(); if (!pr.encodings || !pr.encodings.length) pr.encodings = [{}];
        pr.encodings[0].scaleResolutionDownBy = scale;
        pr.encodings[0].maxBitrate = Math.round(Math.max(1200000, Math.min(8000000, px * 5)));
        pr.degradationPreference = 'maintain-framerate';
        sn.setParameters(pr).catch(function () {});
      } catch (er) {}
    });
  }
  function openPop(v) {
    var stream = null;
    try { stream = (v.captureStream || v.mozCaptureStream).call(v); } catch (e) {}
    var win = null;
    var ratio = (v.videoWidth && v.videoHeight) ? Math.max(0.5, Math.min(2.4, v.videoWidth / v.videoHeight)) : 16 / 9;
    var ww = ratio >= 1 ? 480 : Math.round(300 * ratio * 1.2), wh = Math.round(ww / ratio);
    try { win = W.open('raphtor-addon://pip/player.html', 'raphtorPip' + Date.now(), 'raphtor-popup,width=' + ww + ',height=' + wh + ',ratio=' + ratio.toFixed(4)); } catch (e) {}
    if (!stream || !win) { if (win) try { win.close(); } catch (e) {} return false; }
    // Der Ton kommt gemeinsam mit dem Bild aus dem kleinen Fenster (dadurch bleiben beide synchron); die Seite wird stumm gestellt
    var p = pop = { v: v, win: win, pc: null, timer: 0, onMsg: null, om: v.muted, ov: v.volume, vis: v.style.getPropertyValue('visibility'), visPrio: v.style.getPropertyPriority('visibility') };
    // Grosses Bild ausblenden, solange das kleine Fenster laeuft
    v.style.setProperty('visibility', 'hidden', 'important');
    v.muted = true;
    p.enf = function () { if (!v.muted) v.muted = true; };   // Seite darf sich nicht wieder laut stellen (sonst doppelter Ton)
    v.addEventListener('volumechange', p.enf);
    var post = function (m) { try { win.postMessage(m, '*'); } catch (e) {} };
    p.onMsg = function (e) {
      if (e.source !== win) return;
      var m = e.data || {};
      if (m.t === 'hello' && !p.pc) {
        var pc = p.pc = new RTCPeerConnection({ iceServers: [] });
        stream.getTracks().forEach(function (t) { pc.addTrack(t, stream); });
        pc.onicecandidate = function (ev) { if (ev.candidate) post({ t: 'ice', c: ev.candidate.toJSON() }); };
        // Schonend uebertragen: kleines Fenster braucht kein Full-HD, das spart Rechenleistung und haelt die Seite fluessig
        pc.getSenders().forEach(function (sn) {
          if (sn.track && sn.track.kind === 'video') { try { sn.track.contentHint = 'motion'; } catch (er) {} }
        });
        // Hardware-freundlicher Codec zuerst (H.264), das ruckelt weniger als reine Software-Kodierung
        try {
          var caps = RTCRtpSender.getCapabilities('video'), pref = caps.codecs.filter(function (c) { return /h264/i.test(c.mimeType); }).concat(caps.codecs.filter(function (c) { return !/h264/i.test(c.mimeType); }));
          pc.getTransceivers().forEach(function (tr) { if (tr.sender.track && tr.sender.track.kind === 'video' && tr.setCodecPreferences) tr.setCodecPreferences(pref); });
        } catch (er) {}
        pc.createOffer().then(function (o) { return pc.setLocalDescription(o).then(function () {
          pc.getSenders().forEach(function (sn) {
            if (!sn.track || sn.track.kind !== 'video') return;
          });
          encode(p);
          post({ t: 'offer', sdp: o.sdp });
        }); }).catch(function () {});
      } else if (m.t === 'answer' && p.pc) { p.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }).catch(function () {}); }
      else if (m.t === 'size') { p.size = { w: Number(m.w) || 640, h: Number(m.h) || 360 }; encode(p); }
      else if (m.t === 'ice' && p.pc && m.c) { p.pc.addIceCandidate(m.c).catch(function () {}); }
      else if (m.t === 'cmd') {
        var x = m.x;
        switch (m.a) {
          case 'play': v.play().catch(function () {}); break;
          case 'pause': v.pause(); break;
          case 'jump': jump(v, Number(x) / 10); break;
          case 'seek': try { v.currentTime = Math.max(0, Number(x) || 0); } catch (er) {} break;
          case 'audio': p.ov = Math.max(0, Math.min(1, Number(x && x.vol) || 0)); p.om = !!(x && x.muted); break;
          case 'next': { var b = pageButton('.ytp-next-button'); if (b) b.click(); else jump(v, 1); break; }
          case 'prev': { var c = pageButton('.ytp-prev-button'); if (c) c.click(); else jump(v, -1); break; }
          case 'close': closePop(true); toOrigin(); break;
        }
      }
    };
    W.addEventListener('message', p.onMsg);
    p.timer = setInterval(function () {
      if (!p.win || p.win.closed) { closePop(true); return; }   // Fenster geschlossen: Video pausieren
      if (D.hidden && v.paused === p.lastPaused && !p.force) return;
      p.lastPaused = v.paused; post(stateOf(v));
    }, 400);
    return true;
  }

  function toggle(v, mode) {
    if (pop && pop.win && pop.win.closed) closePop(false);   // Fenster ist schon weg (z. B. ueber das X): aufraeumen, damit man neu oeffnen kann
    if (pop) { closePop(true); return; }
    if (D.pictureInPictureElement) { D.exitPictureInPicture().catch(function () {}); return; }
    if (mode === 'bar' && openPop(v)) return;
    // Standard: Bild-in-Bild-Fenster des Browsers (laeuft am fluessigsten, Bild und Ton kommen direkt vom Video)
    try {
      v.disablePictureInPicture = false; v.removeAttribute('disablepictureinpicture');
      v.requestPictureInPicture().then(function () {
        active = v; setHandlers(v);
        v.addEventListener('leavepictureinpicture', function () { active = null; try { v.pause(); } catch (e) {} clearHandlers(); toOrigin(); }, { once: true });
      }).catch(function (e) { console.debug('[Bild in Bild]', e && e.message); });
    } catch (e) { console.debug('[Bild in Bild]', e && e.message); }
  }
}
