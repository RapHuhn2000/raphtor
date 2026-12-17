// Raphtor-Add-On "Serieller Monitor": Konsole fuer COM-Ports (Web Serial). Der Browser fragt bei "Verbinden" nach dem Geraet.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var MAX = 5000, PLOT_MAX = 600, COLORS = ['#7c5cff', '#4ad0a0', '#ffb454', '#ff6b8a', '#5cc8ff', '#c78bff', '#b6e35c', '#ff8f5c'];
  var port = null, reader = null, readTask = null, closing = false;
  var lines = [], partial = '', rx = 0, tx = 0, paused = false, hist = [], histPos = 0;
  var series = [], dtrOn = false, rtsOn = false, rafOut = 0;
  var out = $('out'), live = $('live');

  function save() { try { localStorage.setItem('serialPrefs', JSON.stringify({ baud: $('baud').value, bits: $('bits').value, parity: $('parity').value, stop: $('stop').value, flow: $('flow').checked, ts: $('ts').checked, auto: $('auto').checked, hex: $('hex').checked, eol: $('eol').value })); } catch (e) {} }
  (function load() {
    try {
      var p = JSON.parse(localStorage.getItem('serialPrefs') || '{}');
      ['baud', 'bits', 'parity', 'stop', 'eol'].forEach(function (k) { if (p[k] != null) $(k).value = p[k]; });
      ['flow', 'ts', 'auto', 'hex'].forEach(function (k) { if (typeof p[k] === 'boolean') $(k).checked = p[k]; });
    } catch (e) {}
  })();
  ['baud', 'bits', 'parity', 'stop', 'flow', 'ts', 'auto', 'hex', 'eol'].forEach(function (k) { $(k).addEventListener('change', save); });

  function setState(text, cls) { var s = $('state'); s.textContent = text; s.className = 'state' + (cls ? ' ' + cls : ''); }
  function updateCount() { $('count').textContent = port ? 'Empfangen: ' + rx + ' Byte · Gesendet: ' + tx + ' Byte' : ''; }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function stamp(t) { var d = new Date(t); return two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds()) + '.' + ('00' + d.getMilliseconds()).slice(-3); }
  function passes(l) { var f = $('filter').value.trim().toLowerCase(); return !f || l.s.toLowerCase().indexOf(f) >= 0; }

  function lineEl(l) {
    var d = document.createElement('div'); d.className = 'ln ' + l.k;
    if ($('ts').checked) { var t = document.createElement('span'); t.className = 'ts'; t.textContent = stamp(l.t); d.appendChild(t); }
    d.appendChild(document.createTextNode(l.s)); return d;
  }
  function scrollDown() { if (!$('auto').checked || rafOut) return; rafOut = requestAnimationFrame(function () { rafOut = 0; out.scrollTop = out.scrollHeight; }); }
  function addLine(s, k, noPlot) {
    var l = { t: Date.now(), s: s, k: k || 'rx' };
    lines.push(l); if (lines.length > MAX) lines.shift();
    if (l.k === 'rx' && !noPlot) feedPlot(s);
    if (paused || !passes(l)) return;
    out.insertBefore(lineEl(l), live);
    while (out.childElementCount > MAX + 1) out.removeChild(out.firstChild);
    scrollDown();
  }
  function rerender() {
    while (out.firstChild !== live) out.removeChild(out.firstChild);
    var frag = document.createDocumentFragment();
    lines.forEach(function (l) { if (passes(l)) frag.appendChild(lineEl(l)); });
    out.insertBefore(frag, live); scrollDown();
  }
  function showLive() { live.textContent = partial; if (partial) scrollDown(); }

  // ---- Daten empfangen ----
  var dec = new TextDecoder('utf-8', { fatal: false });
  function hexLines(u8) {
    for (var i = 0; i < u8.length; i += 16) {
      var row = u8.subarray(i, i + 16), h = [], a = '';
      for (var j = 0; j < 16; j++) { if (j < row.length) { h.push(('0' + row[j].toString(16)).slice(-2)); a += row[j] >= 32 && row[j] < 127 ? String.fromCharCode(row[j]) : '.'; } else h.push('  '); }
      addLine(h.join(' ') + '  ' + a, 'rx', true);
    }
  }
  function onData(u8) {
    rx += u8.length; updateCount();
    if ($('hex').checked) { hexLines(u8); return; }
    partial += dec.decode(u8, { stream: true });
    var parts = partial.split('\n'); partial = parts.pop();
    parts.forEach(function (p) { addLine(p.replace(/\r$/, ''), 'rx'); });
    if (partial.length > 4000) { addLine(partial, 'rx'); partial = ''; }
    showLive();
  }
  async function readLoop() {
    try {
      while (port && port.readable && !closing) {
        reader = port.readable.getReader();
        try {
          for (;;) { var r = await reader.read(); if (r.done) break; if (r.value && r.value.length) onData(r.value); }
        } finally { try { reader.releaseLock(); } catch (e) {} reader = null; }
      }
    } catch (e) { if (!closing) addLine('Verbindung unterbrochen: ' + (e.message || e), 'sys'); }
    if (!closing && port) { await cleanup('Verbindung getrennt', 'err'); }
  }

  // ---- Verbinden / Trennen ----
  function setUi(on) {
    $('connect').textContent = on ? 'Trennen' : 'Verbinden';
    $('connect').classList.toggle('primary', !on);
    ['msg', 'sendbtn', 'dtr', 'rts', 'reset'].forEach(function (id) { $(id).disabled = !on; });
    ['baud', 'bits', 'parity', 'stop', 'flow'].forEach(function (id) { $(id).disabled = on; });
    if (!on) { dtrOn = rtsOn = false; $('dtr').classList.remove('active'); $('rts').classList.remove('active'); }
  }
  async function cleanup(text, cls) {
    var p = port; port = null; closing = true;
    try { if (reader) await reader.cancel(); } catch (e) {}
    try { if (readTask) await readTask; } catch (e) {}
    try { if (p) await p.close(); } catch (e) {}
    reader = null; readTask = null; closing = false;
    if (partial) { addLine(partial, 'rx'); partial = ''; showLive(); }
    setUi(false); setState(text || 'Nicht verbunden', cls || ''); updateCount();
  }
  async function connect() {
    if (!navigator.serial) { setState('Dieser Browser kann keine seriellen Anschlüsse nutzen', 'err'); return; }
    var p;
    try { p = await navigator.serial.requestPort(); }
    catch (e) { setState(e && e.name === 'NotFoundError' ? 'Abgebrochen' : 'Fehler: ' + (e.message || e), e && e.name === 'NotFoundError' ? '' : 'err'); return; }
    var baud = Math.max(50, Math.min(4000000, parseInt($('baud').value, 10) || 115200));
    try {
      await p.open({ baudRate: baud, dataBits: parseInt($('bits').value, 10), parity: $('parity').value, stopBits: parseInt($('stop').value, 10), flowControl: $('flow').checked ? 'hardware' : 'none', bufferSize: 65536 });
    } catch (e) {
      setState('Öffnen fehlgeschlagen' + (e && e.name === 'InvalidStateError' ? ': schon geöffnet' : ' (Port belegt oder Einstellungen falsch?)'), 'err'); addLine('Fehler beim Öffnen: ' + (e.message || e), 'sys'); return;
    }
    port = p; closing = false; dec = new TextDecoder('utf-8', { fatal: false }); partial = '';
    var info = {}; try { info = p.getInfo(); } catch (e) {}
    setUi(true); setState('Verbunden · ' + baud + ' Baud' + (info.usbVendorId ? ' · USB ' + info.usbVendorId.toString(16) + ':' + (info.usbProductId || 0).toString(16) : ''), 'on');
    addLine('— verbunden mit ' + baud + ' Baud —', 'sys'); updateCount();
    readTask = readLoop();
  }
  $('connect').addEventListener('click', function () { if (port) { addLine('— getrennt —', 'sys'); cleanup('Nicht verbunden'); } else connect(); });
  if (navigator.serial) navigator.serial.addEventListener('disconnect', function (e) { if (port && e.target === port) cleanup('Gerät abgezogen', 'err'); });

  // ---- Senden ----
  async function sendBytes(u8) {
    if (!port || !port.writable) return;
    var w = port.writable.getWriter();
    try { await w.write(u8); tx += u8.length; updateCount(); } finally { w.releaseLock(); }
  }
  function parseHex(s) {
    var t = s.replace(/0x/gi, '').replace(/[^0-9a-f]/gi, '');
    if (!t || t.length % 2) return null;
    var u = new Uint8Array(t.length / 2); for (var i = 0; i < u.length; i++) u[i] = parseInt(t.substr(i * 2, 2), 16); return u;
  }
  async function send() {
    var v = $('msg').value; if (!port) return;
    var data;
    if ($('hexsend').checked) { data = parseHex(v); if (!data) { setState('Hex-Eingabe ungültig (z. B. 41 42 0D 0A)', 'err'); return; } }
    else data = new TextEncoder().encode(v + $('eol').value);
    try { await sendBytes(data); } catch (e) { addLine('Senden fehlgeschlagen: ' + (e.message || e), 'sys'); return; }
    addLine('» ' + v, 'tx');
    if (v && hist[hist.length - 1] !== v) hist.push(v); if (hist.length > 100) hist.shift(); histPos = hist.length;
    $('msg').value = '';
  }
  $('sendbtn').addEventListener('click', send);
  $('msg').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); send(); }
    else if (e.key === 'ArrowUp' && hist.length) { e.preventDefault(); histPos = Math.max(0, histPos - 1); $('msg').value = hist[histPos]; }
    else if (e.key === 'ArrowDown' && hist.length) { e.preventDefault(); histPos = Math.min(hist.length, histPos + 1); $('msg').value = hist[histPos] || ''; }
  });

  // ---- Leitungen DTR/RTS, Reset ----
  async function signals() { try { await port.setSignals({ dataTerminalReady: dtrOn, requestToSend: rtsOn }); } catch (e) { addLine('Leitungen nicht schaltbar: ' + (e.message || e), 'sys'); } }
  $('dtr').addEventListener('click', function () { if (!port) return; dtrOn = !dtrOn; $('dtr').classList.toggle('active', dtrOn); signals(); });
  $('rts').addEventListener('click', function () { if (!port) return; rtsOn = !rtsOn; $('rts').classList.toggle('active', rtsOn); signals(); });
  $('reset').addEventListener('click', async function () {
    if (!port) return;
    try {
      await port.setSignals({ dataTerminalReady: false, requestToSend: true });
      await new Promise(function (r) { setTimeout(r, 120); });
      await port.setSignals({ dataTerminalReady: false, requestToSend: false });
      dtrOn = rtsOn = false; $('dtr').classList.remove('active'); $('rts').classList.remove('active'); addLine('— Reset gesendet —', 'sys');
    } catch (e) { addLine('Reset nicht möglich: ' + (e.message || e), 'sys'); }
  });

  // ---- Leiste ----
  $('filter').addEventListener('input', rerender);
  $('ts').addEventListener('change', rerender);
  $('pause').addEventListener('click', function () { paused = !paused; $('pause').classList.toggle('active', paused); $('pause').textContent = paused ? 'Weiter' : 'Pause'; if (!paused) rerender(); });
  $('clear').addEventListener('click', function () { lines = []; series = []; partial = ''; rx = 0; tx = 0; updateCount(); rerender(); showLive(); drawPlot(); });
  $('save').addEventListener('click', function () {
    var text = lines.map(function (l) { return stamp(l.t) + '  ' + l.s; }).join('\r\n');
    var d = new Date(), name = 'serial-' + d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()) + '-' + two(d.getHours()) + two(d.getMinutes()) + two(d.getSeconds()) + '.txt';
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  });

  // ---- Plotter: Zahlen in jeder Zeile werden zu Kurven (z. B. "23.5,40" oder "temp:23.5 hum:40") ----
  var NUM = /-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi;
  function feedPlot(s) {
    var m = s.match(NUM); if (!m) return;
    m.slice(0, 8).forEach(function (x, i) { var v = parseFloat(x); if (!isFinite(v)) return; (series[i] = series[i] || []).push(v); if (series[i].length > PLOT_MAX) series[i].shift(); });
  }
  function drawPlot() {
    var cv = $('cv'); if ($('plotwrap').hidden) return;
    var r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    cv.width = Math.max(10, r.width * dpr); cv.height = Math.max(10, r.height * dpr);
    var c = cv.getContext('2d'); c.scale(dpr, dpr); var W = r.width, H = r.height;
    c.fillStyle = '#0c0c11'; c.fillRect(0, 0, W, H);
    var min = Infinity, max = -Infinity; series.forEach(function (s) { s.forEach(function (v) { if (v < min) min = v; if (v > max) max = v; }); });
    if (!isFinite(min)) { c.fillStyle = '#6f6b8c'; c.font = '12px sans-serif'; c.fillText('Warte auf Zahlen im Datenstrom …', 14, 24); $('legend').textContent = ''; return; }
    if (min === max) { min -= 1; max += 1; } var pad = (max - min) * 0.08; min -= pad; max += pad;
    var L = 46, B = 8, T = 8, gw = W - L - 8, gh = H - T - B;
    c.strokeStyle = 'rgba(255,255,255,.08)'; c.fillStyle = '#8c88a8'; c.font = '11px sans-serif'; c.lineWidth = 1;
    for (var g = 0; g <= 4; g++) { var y = T + gh * g / 4; c.beginPath(); c.moveTo(L, y); c.lineTo(W - 8, y); c.stroke(); c.fillText((max - (max - min) * g / 4).toFixed(Math.abs(max) < 10 ? 2 : 0), 4, y + 4); }
    series.forEach(function (s, i) {
      c.strokeStyle = COLORS[i % COLORS.length]; c.lineWidth = 1.6; c.beginPath();
      s.forEach(function (v, j) { var yy = T + gh * (1 - (v - min) / (max - min)), x = L + gw - (s.length - 1 - j) * gw / (PLOT_MAX - 1); if (j) c.lineTo(x, yy); else c.moveTo(x, yy); });
      c.stroke();
    });
    var lg = $('legend'); lg.textContent = '';
    series.forEach(function (s, i) { var sp = document.createElement('span'); sp.style.setProperty('--c', COLORS[i % COLORS.length]); sp.textContent = 'Wert ' + (i + 1) + ': ' + s[s.length - 1]; lg.appendChild(sp); });
  }
  $('plot').addEventListener('change', function () { $('plotwrap').hidden = !$('plot').checked; drawPlot(); });
  setInterval(drawPlot, 150); window.addEventListener('resize', drawPlot);

  if (!navigator.serial) { setState('Dieser Browser kann keine seriellen Anschlüsse nutzen', 'err'); $('connect').disabled = true; }
  updateCount();
})();
