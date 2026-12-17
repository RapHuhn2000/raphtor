// Raphtor-Add-On "Screenshot": Bereich waehlen, beschriften, kopieren oder speichern (wie Lightshot)
var W = window, D = document;
if (W.top === W && !W.__raphtorShot) {
  W.__raphtorShot = true;
  var COLORS = ['#ff3b3b', '#ffd23b', '#3bd16f', '#3b8bff', '#ffffff', '#111111'];
  var S = null; // laufende Sitzung

  var rect = function (a, b) { return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) }; };

  function drawAnn(c, a, k) { // k = Skalierung (Bildpunkte pro CSS-Pixel), Koordinaten relativ zum Bildschirm
    c.save(); c.strokeStyle = c.fillStyle = a.color; c.lineWidth = 3 * k; c.lineCap = c.lineJoin = 'round';
    if (a.t === 'pen') { c.beginPath(); a.pts.forEach(function (p, i) { if (i) c.lineTo(p.x * k, p.y * k); else c.moveTo(p.x * k, p.y * k); }); c.stroke(); }
    else if (a.t === 'rect') { var r = rect(a.a, a.b); c.strokeRect(r.x * k, r.y * k, r.w * k, r.h * k); }
    else if (a.t === 'arrow') {
      var x1 = a.a.x * k, y1 = a.a.y * k, x2 = a.b.x * k, y2 = a.b.y * k, an = Math.atan2(y2 - y1, x2 - x1), h = 16 * k;
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - h * Math.cos(an - 0.45), y2 - h * Math.sin(an - 0.45)); c.lineTo(x2 - h * Math.cos(an + 0.45), y2 - h * Math.sin(an + 0.45)); c.closePath(); c.fill();
    } else if (a.t === 'text') { c.font = 'bold ' + 20 * k + 'px "Segoe UI",sans-serif'; c.textBaseline = 'top'; c.fillText(a.text, a.a.x * k, a.a.y * k); }
    c.restore();
  }

  function start() {
    if (S) return;
    S = { busy: true };
    raphtor.capture.page().then(function (r) {
      var img = new Image();
      img.onload = function () { S = null; open(img); };
      img.onerror = function () { S = null; };
      img.src = r.url;
    }).catch(function () { S = null; });
  }

  function open(img) {
    var vw = W.innerWidth, vh = W.innerHeight, k = img.naturalWidth / vw;
    var host = D.createElement('div'); host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647';
    var sh = host.attachShadow({ mode: 'closed' });
    sh.innerHTML = '<style>:host{all:initial}canvas{position:fixed;left:0;top:0;cursor:crosshair}'
      + '.bar{position:fixed;display:none;gap:4px;align-items:center;padding:6px 8px;border-radius:12px;background:#1b1830;border:1px solid rgba(255,255,255,.18);box-shadow:0 6px 24px rgba(0,0,0,.55);font:13px "Segoe UI",system-ui,sans-serif;color:#ececf4;user-select:none}'
      + '.bar button{all:unset;cursor:pointer;padding:6px 10px;border-radius:8px;font:13px "Segoe UI",system-ui,sans-serif;color:#ececf4}.bar button:hover{background:rgba(255,255,255,.12)}.bar button.on{background:#7c5cff}'
      + '.bar .go{background:#7c5cff;font-weight:600}.sep{width:1px;height:20px;background:rgba(255,255,255,.18);margin:0 4px}'
      + '.cols{display:flex;gap:6px;align-items:center}.col{display:block;flex:none;width:18px;height:18px;border-radius:50%;cursor:pointer;border:2px solid transparent}.col.on{border-color:#fff}'
      + '.hint{position:fixed;left:50%;top:18px;transform:translateX(-50%);padding:8px 16px;border-radius:10px;background:rgba(24,22,36,.92);color:#fff;font:14px "Segoe UI",system-ui,sans-serif;pointer-events:none}'
      + '.msg{position:fixed;left:50%;bottom:30px;transform:translateX(-50%);padding:9px 18px;border-radius:10px;background:#1b1830;color:#fff;font:600 14px "Segoe UI",system-ui,sans-serif;display:none}'
      + 'input{position:fixed;display:none;font:bold 20px "Segoe UI",sans-serif;background:rgba(0,0,0,.35);border:1px dashed #fff;outline:0;padding:0 2px;min-width:120px}</style>'
      + '<canvas></canvas><div class="hint">Bereich aufziehen · Esc bricht ab</div><div class="msg"></div><input>'
      + '<div class="bar"><button data-t="pen">Stift</button><button data-t="arrow">Pfeil</button><button data-t="rect">Rahmen</button><button data-t="text">Text</button><span class="sep"></span><span class="cols"></span><span class="sep"></span>'
      + '<button data-a="undo">Zurück</button><button data-a="save">Speichern</button><button class="go" data-a="copy">Kopieren</button><button data-a="close">✕</button></div>';
    var cv = sh.querySelector('canvas'), ctx = cv.getContext('2d'), bar = sh.querySelector('.bar'), hint = sh.querySelector('.hint'), msg = sh.querySelector('.msg'), inp = sh.querySelector('input'), colsEl = sh.querySelector('.cols');
    cv.width = vw; cv.height = vh;
    var st = { sel: null, tool: 'rect', color: COLORS[0], anns: [], cur: null, drag: null, state: 'pick' };
    COLORS.forEach(function (c, i) { var b = D.createElement('span'); b.className = 'col' + (i ? '' : ' on'); b.style.background = c; b.onclick = function () { st.color = c; colsEl.querySelectorAll('.col').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); }; colsEl.appendChild(b); });

    function render() {
      ctx.clearRect(0, 0, vw, vh); ctx.drawImage(img, 0, 0, vw, vh);
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, vw, vh);
      var s = st.sel; if (!s || s.w < 1 || s.h < 1) return;
      ctx.save(); ctx.beginPath(); ctx.rect(s.x, s.y, s.w, s.h); ctx.clip(); ctx.drawImage(img, 0, 0, vw, vh);
      st.anns.concat(st.cur ? [st.cur] : []).forEach(function (a) { drawAnn(ctx, a, 1); }); ctx.restore();
      ctx.strokeStyle = '#7c5cff'; ctx.lineWidth = 1.5; ctx.strokeRect(s.x + 0.5, s.y + 0.5, s.w, s.h);
      ctx.fillStyle = '#7c5cff'; ctx.font = '12px sans-serif'; var t = Math.round(s.w * k) + ' × ' + Math.round(s.h * k); ctx.fillText(t, s.x, s.y > 18 ? s.y - 6 : s.y + s.h + 14);
    }
    function placeBar() {
      var s = st.sel; bar.style.display = 'flex'; var bw = bar.offsetWidth, bh = bar.offsetHeight;
      var x = Math.max(8, Math.min(vw - bw - 8, s.x + s.w - bw)), y = s.y + s.h + 10; if (y + bh > vh - 8) y = Math.max(8, s.y - bh - 10); if (y < 8) y = s.y + 10;
      bar.style.left = x + 'px'; bar.style.top = y + 'px';
      bar.querySelectorAll('[data-t]').forEach(function (b) { b.classList.toggle('on', b.dataset.t === st.tool); });
    }
    function out() {
      var s = st.sel, c = D.createElement('canvas'); c.width = Math.round(s.w * k); c.height = Math.round(s.h * k); var x = c.getContext('2d');
      x.drawImage(img, s.x * k, s.y * k, s.w * k, s.h * k, 0, 0, c.width, c.height);
      x.save(); x.translate(-s.x * k, -s.y * k); st.anns.forEach(function (a) { drawAnn(x, a, k); }); x.restore(); return c;
    }
    function say(t) { msg.textContent = t; msg.style.display = 'block'; setTimeout(function () { msg.style.display = 'none'; }, 1800); }
    function close() { W.removeEventListener('keydown', onKey, true); W.removeEventListener('wheel', stop, true); host.remove(); S = null; }
    function copy() { raphtor.clipboard.image(out().toDataURL('image/png')).then(function () { say('In die Zwischenablage kopiert'); setTimeout(close, 700); }).catch(function () { say('Kopieren hat nicht geklappt'); }); }
    function save() {
      out().toBlob(function (b) {
        var a = D.createElement('a'), d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
        a.href = URL.createObjectURL(b); a.download = 'Screenshot ' + d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + '.' + p(d.getMinutes()) + '.' + p(d.getSeconds()) + '.png';
        sh.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 20000); say('Wird gespeichert …'); setTimeout(close, 900);
      }, 'image/png');
    }
    function commitText() { var v = inp.value.trim(); if (v && inp._at) { st.anns.push({ t: 'text', a: inp._at, text: v, color: st.color }); } inp.style.display = 'none'; inp.value = ''; inp._at = null; render(); }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (inp.style.display === 'block') { inp.style.display = 'none'; inp.value = ''; inp._at = null; } else close(); return; }
      if (inp.style.display === 'block') { if (e.key === 'Enter') { e.preventDefault(); commitText(); } e.stopPropagation(); return; }
      if (st.state !== 'edit') return;
      if ((e.ctrlKey && e.key.toLowerCase() === 'c') || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); copy(); }
      else if (e.ctrlKey && e.key.toLowerCase() === 's') { e.preventDefault(); e.stopPropagation(); save(); }
      else if (e.ctrlKey && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); st.anns.pop(); render(); }
    }
    var stop = function (e) { e.preventDefault(); e.stopPropagation(); };
    W.addEventListener('keydown', onKey, true); W.addEventListener('wheel', stop, { capture: true, passive: false });

    var pt = function (e) { return { x: Math.max(0, Math.min(vw, e.clientX)), y: Math.max(0, Math.min(vh, e.clientY)) }; };
    var inSel = function (p) { var s = st.sel; return s && p.x >= s.x && p.x <= s.x + s.w && p.y >= s.y && p.y <= s.y + s.h; };
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); close(); });
    cv.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return; e.preventDefault(); var p = pt(e);
      if (inp.style.display === 'block') commitText();
      if (st.state === 'pick' || (st.state === 'edit' && !inSel(p))) { st.state = 'pick'; st.anns = []; bar.style.display = 'none'; hint.style.display = 'none'; st.drag = { a: p }; st.sel = { x: p.x, y: p.y, w: 0, h: 0 }; cv.setPointerCapture(e.pointerId); return; }
      if (st.tool === 'text') { inp._at = p; inp.style.left = p.x + 'px'; inp.style.top = p.y + 'px'; inp.style.color = st.color; inp.style.display = 'block'; setTimeout(function () { inp.focus(); }, 0); return; }
      st.cur = st.tool === 'pen' ? { t: 'pen', pts: [p], color: st.color } : { t: st.tool, a: p, b: p, color: st.color }; cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', function (e) {
      var p = pt(e);
      if (st.drag) { st.sel = rect(st.drag.a, p); render(); return; }
      if (st.cur) { if (st.cur.t === 'pen') st.cur.pts.push(p); else st.cur.b = p; render(); }
    });
    cv.addEventListener('pointerup', function (e) {
      if (st.drag) { st.drag = null; if (st.sel.w < 6 || st.sel.h < 6) { st.sel = null; st.state = 'pick'; hint.style.display = 'block'; render(); return; } st.state = 'edit'; render(); placeBar(); return; }
      if (st.cur) { var a = st.cur; st.cur = null; var tiny = a.t === 'pen' ? a.pts.length < 2 : Math.abs(a.a.x - a.b.x) + Math.abs(a.a.y - a.b.y) < 4; if (!tiny) st.anns.push(a); render(); }
    });
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.t) { st.tool = b.dataset.t; placeBar(); }
      else if (b.dataset.a === 'copy') copy(); else if (b.dataset.a === 'save') save(); else if (b.dataset.a === 'close') close(); else if (b.dataset.a === 'undo') { st.anns.pop(); render(); }
    });
    S = { host: host };
    render(); (D.documentElement || D).appendChild(host);
  }

  W.addEventListener('keydown', function (e) {
    if (S) return;
    if ((e.altKey && e.shiftKey && e.code === 'KeyS') || e.code === 'PrintScreen') { e.preventDefault(); e.stopPropagation(); start(); }
  }, true);
}
