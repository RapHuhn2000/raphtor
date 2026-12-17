// Raphtor-Add-On "Sensor-Wand": Messwert-Kacheln aus seriellen Zeilen oder JSON-Adressen im Heimnetz
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var tiles = [], live = {}, editing = null, port = null, reader = null, readTask = null, closing = false, timers = {}, partial = '';
  var HIST = 80, COOLDOWN = 5 * 60 * 1000;

  function uid() { return 't' + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36); }
  async function saveTiles() { try { await raphtor.storage.set('tiles', tiles); } catch (e) {} }

  // ---- Wert aus Text / JSON ziehen ----
  var NUM = /-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi;
  function fromPath(obj, path) { var cur = obj; String(path).split('.').filter(Boolean).forEach(function (p) { cur = cur == null ? undefined : cur[p]; }); return cur; }
  function numFrom(text, key) {
    text = String(text); key = String(key || '').trim();
    if (text.trim()[0] === '{' && key) { try { var v = parseFloat(fromPath(JSON.parse(text), key)); if (isFinite(v)) return v; } catch (e) {} }
    var m = /^#(\d+)$/.exec(key);
    if (m) { var all = text.match(NUM); var x = all && parseFloat(all[+m[1] - 1]); return isFinite(x) ? x : null; }
    if (key) { var re = new RegExp(key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[:=]?\\s*(-?\\d+(?:\\.\\d+)?(?:e[-+]?\\d+)?)', 'i'), r = re.exec(text); return r ? parseFloat(r[1]) : null; }
    var f = text.match(NUM); return f ? parseFloat(f[0]) : null;
  }

  // ---- Werte setzen, Alarm ----
  function setValue(t, v) {
    var l = live[t.id] = live[t.id] || { hist: [], min: null, max: null, t: 0, last: 0 };
    l.v = v; l.t = Date.now(); l.hist.push(v); if (l.hist.length > HIST) l.hist.shift();
    l.min = l.min === null ? v : Math.min(l.min, v); l.max = l.max === null ? v : Math.max(l.max, v);
    var alarm = (t.min !== '' && t.min != null && v < +t.min) || (t.max !== '' && t.max != null && v > +t.max);
    if (alarm && !l.alarm && Date.now() - l.last > COOLDOWN) { l.last = Date.now(); try { raphtor.notify('Sensor-Alarm: ' + t.name, v.toFixed(t.dec) + ' ' + (t.unit || '')); } catch (e) {} }
    l.alarm = alarm; draw(t);
  }

  // ---- Anzeige ----
  function draw(t) {
    var el = document.querySelector('[data-id="' + t.id + '"]'); if (!el) return;
    var l = live[t.id] || {}, dec = Math.max(0, Math.min(4, +t.dec || 0));
    el.classList.toggle('alarm', !!l.alarm); el.classList.toggle('stale', !!l.t && Date.now() - l.t > (t.src === 'web' ? (t.interval || 10) * 3000 : 60000));
    el.querySelector('.v').firstChild.nodeValue = l.v === undefined ? '–' : l.v.toFixed(dec).replace('.', ',');
    el.querySelector('.meta .a').textContent = l.min === null || l.min === undefined ? '' : 'min ' + l.min.toFixed(dec) + ' · max ' + l.max.toFixed(dec);
    el.querySelector('.meta .b').textContent = l.t ? 'vor ' + Math.max(0, Math.round((Date.now() - l.t) / 1000)) + ' s' : 'wartet …';
    var cv = el.querySelector('canvas'), r = cv.getBoundingClientRect(), dpr = devicePixelRatio || 1; cv.width = r.width * dpr; cv.height = r.height * dpr;
    var c = cv.getContext('2d'); c.scale(dpr, dpr); c.clearRect(0, 0, r.width, r.height);
    if (!l.hist || l.hist.length < 2) return;
    var mn = Math.min.apply(null, l.hist), mx = Math.max.apply(null, l.hist); if (mn === mx) { mn -= 1; mx += 1; }
    c.strokeStyle = l.alarm ? '#ff6b8a' : '#7c5cff'; c.lineWidth = 1.8; c.beginPath();
    l.hist.forEach(function (v, i) { var x = i / (HIST - 1) * r.width, y = r.height - 3 - (v - mn) / (mx - mn) * (r.height - 6); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke();
  }
  function build() {
    var g = $('grid'); g.textContent = ''; $('hint').hidden = tiles.length > 0;
    tiles.forEach(function (t) {
      var d = document.createElement('div'); d.className = 't'; d.setAttribute('data-id', t.id);
      var nm = document.createElement('div'); nm.className = 'nm'; var s = document.createElement('span'); s.textContent = t.name; var b = document.createElement('button'); b.type = 'button'; b.textContent = '⚙'; b.title = 'Bearbeiten'; b.addEventListener('click', function () { openDlg(t); }); nm.appendChild(s); nm.appendChild(b);
      var v = document.createElement('div'); v.className = 'v'; v.appendChild(document.createTextNode('–')); var u = document.createElement('small'); u.textContent = t.unit || ''; v.appendChild(u);
      var cv = document.createElement('canvas'); var meta = document.createElement('div'); meta.className = 'meta'; meta.innerHTML = '<span class="a"></span><span class="b"></span>';
      d.appendChild(nm); d.appendChild(v); d.appendChild(cv); d.appendChild(meta); g.appendChild(d); draw(t);
    });
    startWeb();
  }

  // ---- Web-Quellen im Heimnetz ----
  function startWeb() {
    Object.keys(timers).forEach(function (k) { clearInterval(timers[k]); }); timers = {};
    tiles.filter(function (t) { return t.src === 'web' && t.url; }).forEach(function (t) {
      var poll = async function () {
        try { var r = await raphtor.lan.fetch(t.url); var v = numFrom(r.text, t.path); if (v !== null && isFinite(v)) setValue(t, v); } catch (e) { var l = live[t.id]; if (l) draw(t); }
      };
      poll(); timers[t.id] = setInterval(poll, Math.max(2, +t.interval || 10) * 1000);
    });
  }
  setInterval(function () { tiles.forEach(draw); }, 5000);

  // ---- Serielle Zeilen ----
  function onLine(line) { tiles.forEach(function (t) { if (t.src === 'serial') { var v = numFrom(line, t.key); if (v !== null && isFinite(v)) setValue(t, v); } }); }
  var dec = new TextDecoder();
  function onData(u8) { partial += dec.decode(u8, { stream: true }); var p = partial.split('\n'); partial = p.pop(); p.forEach(function (l) { onLine(l.replace(/\r$/, '')); }); if (partial.length > 4000) partial = ''; }
  async function readLoop() {
    try {
      while (port && port.readable && !closing) {
        reader = port.readable.getReader();
        try { for (;;) { var r = await reader.read(); if (r.done) break; if (r.value && r.value.length) onData(r.value); } } finally { try { reader.releaseLock(); } catch (e) {} reader = null; }
      }
    } catch (e) {}
    if (!closing && port) await disconnect('Gerät getrennt');
  }
  async function disconnect(text) {
    var p = port; port = null; closing = true;
    try { if (reader) await reader.cancel(); } catch (e) {} try { if (readTask) await readTask; } catch (e) {} try { if (p) await p.close(); } catch (e) {}
    reader = null; readTask = null; closing = false; $('conn').textContent = 'Gerät verbinden'; $('state').textContent = 'Seriell: ' + (text || 'aus'); $('state').className = 'chip';
  }
  async function connect() {
    if (port) { await disconnect(); return; }
    var p; try { p = await navigator.serial.requestPort(); } catch (e) { return; }
    var baud = Math.max(50, Math.min(4000000, parseInt($('baud').value, 10) || 115200));
    try { await p.open({ baudRate: baud, bufferSize: 65536 }); } catch (e) { $('state').textContent = 'Seriell: Öffnen fehlgeschlagen'; return; }
    port = p; closing = false; partial = ''; $('conn').textContent = 'Trennen'; $('state').textContent = 'Seriell: verbunden · ' + baud; $('state').className = 'chip on';
    readTask = readLoop();
  }
  $('conn').addEventListener('click', connect);
  if (navigator.serial) navigator.serial.addEventListener('disconnect', function (e) { if (port && e.target === port) disconnect('Gerät abgezogen'); });
  else $('conn').disabled = true;

  // ---- Bearbeiten ----
  function srcUi() { var w = $('f-src').value === 'web'; $('l-web').hidden = !w; $('l-key').hidden = w; }
  $('f-src').addEventListener('change', srcUi);
  function openDlg(t) {
    editing = t || null; $('ferr').textContent = ''; $('dt').textContent = t ? 'Kachel bearbeiten' : 'Neue Kachel'; $('f-del').hidden = !t;
    var o = t || { name: '', unit: '', dec: 1, src: 'serial', key: '', url: '', path: '', interval: 10, min: '', max: '' };
    $('f-name').value = o.name; $('f-unit').value = o.unit || ''; $('f-dec').value = o.dec; $('f-src').value = o.src; $('f-key').value = o.key || ''; $('f-url').value = o.url || ''; $('f-path').value = o.path || ''; $('f-int').value = o.interval || 10; $('f-min').value = o.min === null ? '' : o.min; $('f-max').value = o.max === null ? '' : o.max;
    srcUi(); $('dlg').showModal();
  }
  $('add').addEventListener('click', function () { openDlg(null); });
  $('f-cancel').addEventListener('click', function () { $('dlg').close(); });
  $('f-del').addEventListener('click', function () { if (!editing) return; tiles = tiles.filter(function (x) { return x.id !== editing.id; }); delete live[editing.id]; saveTiles(); build(); $('dlg').close(); });
  $('form').addEventListener('submit', function (e) {
    e.preventDefault();
    var src = $('f-src').value, url = $('f-url').value.trim();
    if (src === 'web' && !/^https?:\/\//i.test(url)) { $('ferr').textContent = 'Die Adresse muss mit http:// oder https:// beginnen.'; return; }
    var o = { id: editing ? editing.id : uid(), name: $('f-name').value.trim(), unit: $('f-unit').value.trim(), dec: Math.max(0, Math.min(4, parseInt($('f-dec').value, 10) || 0)), src: src, key: $('f-key').value.trim(), url: url, path: $('f-path').value.trim(), interval: Math.max(2, parseInt($('f-int').value, 10) || 10), min: $('f-min').value === '' ? '' : +$('f-min').value, max: $('f-max').value === '' ? '' : +$('f-max').value };
    if (editing) tiles = tiles.map(function (x) { return x.id === o.id ? o : x; }); else tiles.push(o);
    saveTiles(); build(); $('dlg').close();
  });

  (async function init() { try { tiles = (await raphtor.storage.get('tiles')) || []; } catch (e) { tiles = []; } build(); })();
})();
