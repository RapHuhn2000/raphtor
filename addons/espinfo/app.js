// Raphtor-Add-On "ESP-Helfer": erkennt per ROM-Bootloader (SLIP-Protokoll) Chip und MAC eines ESP am seriellen Port
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var CHIPS = { 0xfff0c101: 'ESP8266', 0x00f01d83: 'ESP32', 0x000007c6: 'ESP32-S2', 0x00000009: 'ESP32-S3', 0x6921506f: 'ESP32-C3', 0x1b31506f: 'ESP32-C3', 0x4881506f: 'ESP32-C3', 0x4361606f: 'ESP32-C3', 0x6f51306f: 'ESP32-C2', 0x7c41a06f: 'ESP32-C2', 0x2ce0806f: 'ESP32-C6', 0xd7b73e80: 'ESP32-H2' };
  var MAC_BASE = { 'ESP32': 0x3ff5a004, 'ESP32-S2': 0x3f41a044, 'ESP32-S3': 0x60007044, 'ESP32-C3': 0x60008844, 'ESP32-C6': 0x600b0844, 'ESP32-H2': 0x600b0844 };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  // ---- SLIP ----
  function slipEncode(b) { var o = [0xC0]; for (var i = 0; i < b.length; i++) { if (b[i] === 0xC0) o.push(0xDB, 0xDC); else if (b[i] === 0xDB) o.push(0xDB, 0xDD); else o.push(b[i]); } o.push(0xC0); return new Uint8Array(o); }
  function slipDecode(raw) { var o = [], esc = false; for (var i = 0; i < raw.length; i++) { var c = raw[i]; if (esc) { o.push(c === 0xDC ? 0xC0 : c === 0xDD ? 0xDB : c); esc = false; } else if (c === 0xDB) esc = true; else o.push(c); } return new Uint8Array(o); }
  function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
  function packet(op, data) { var d = data || []; return slipEncode([0x00, op, d.length & 255, d.length >> 8].concat(u32(0), d)); }

  // ---- Port: Lesen in einen Puffer, Rahmen herausloesen ----
  var port = null, reader = null, buf = [], waiters = [], readTask = null, stopping = false;
  function pushBytes(u8) { for (var i = 0; i < u8.length; i++) buf.push(u8[i]); var w = waiters; waiters = []; w.forEach(function (f) { f(); }); }
  function takeFrame() {
    var s = buf.indexOf(0xC0); if (s < 0) { buf.length = 0; return null; }
    if (s > 0) buf.splice(0, s);
    var e = buf.indexOf(0xC0, 1); if (e < 0) return null;
    var raw = buf.splice(0, e + 1); raw.shift(); raw.pop();
    return raw.length ? slipDecode(raw) : takeFrame();
  }
  async function readFrame(ms) {
    var end = Date.now() + ms;
    for (;;) {
      var f = takeFrame(); if (f) return f;
      var left = end - Date.now(); if (left <= 0) return null;
      await new Promise(function (res) { var t = setTimeout(res, left); waiters.push(function () { clearTimeout(t); res(); }); });
    }
  }
  async function loop() {
    try { while (port && port.readable && !stopping) { reader = port.readable.getReader(); try { for (;;) { var r = await reader.read(); if (r.done) break; if (r.value) pushBytes(r.value); } } finally { try { reader.releaseLock(); } catch (e) {} reader = null; } } } catch (e) {}
  }
  async function write(u8) { var w = port.writable.getWriter(); try { await w.write(u8); } finally { w.releaseLock(); } }
  async function command(op, data, ms) {
    await write(packet(op, data)); var end = Date.now() + (ms || 1000);
    for (;;) {
      var f = await readFrame(Math.max(1, end - Date.now())); if (!f) return null;
      if (f.length >= 8 && f[0] === 0x01 && f[1] === op) return { val: (f[4] | (f[5] << 8) | (f[6] << 16) | (f[7] << 24)) >>> 0, data: f.subarray(8) };
    }
  }
  var SYNC = [0x07, 0x07, 0x12, 0x20].concat(new Array(32).fill(0x55));
  async function sync() {
    for (var i = 0; i < 8; i++) {
      var r = await command(0x08, SYNC, 120); if (r) { for (var k = 0; k < 8; k++) await readFrame(30); buf.length = 0; return true; }
    }
    return false;
  }
  function readReg(a) { return command(0x0A, u32(a), 1500).then(function (r) { if (!r) throw new Error('Keine Antwort beim Lesen eines Registers'); return r.val; }); }

  // ---- Reset-Folgen ----
  async function sig(d, r) { await port.setSignals({ dataTerminalReady: d, requestToSend: r }); }
  async function resetClassic() { await sig(false, true); await sleep(100); await sig(true, false); await sleep(50); await sig(false, false); }
  async function resetUsbJtag() { await sig(false, false); await sleep(100); await sig(true, false); await sleep(100); await sig(true, true); await sig(false, true); await sleep(100); await sig(false, false); }
  async function resetRun() { try { await sig(false, true); await sleep(100); await sig(false, false); } catch (e) {} }

  function hex(n, w) { var s = (n >>> 0).toString(16); while (s.length < w) s = '0' + s; return s; }
  async function readMac(chip) {
    if (chip === 'ESP8266') {
      var m0 = await readReg(0x3ff00050), m1 = await readReg(0x3ff00054), m3 = await readReg(0x3ff0005c), oui;
      if (m3) oui = [(m3 >>> 16) & 255, (m3 >>> 8) & 255, m3 & 255]; else if (((m1 >>> 16) & 255) === 0) oui = [0x18, 0xfe, 0x34]; else oui = [0xac, 0xd0, 0x74];
      return oui.concat([(m1 >>> 8) & 255, m1 & 255, (m0 >>> 24) & 255]);
    }
    var base = MAC_BASE[chip]; if (!base) return null;
    var a = await readReg(base), b = await readReg(base + 4);
    return [(b >>> 8) & 255, b & 255, (a >>> 24) & 255, (a >>> 16) & 255, (a >>> 8) & 255, a & 255];
  }
  var macStr = function (m) { return m.map(function (x) { return hex(x, 2); }).join(':').toUpperCase(); };

  async function closePort() {
    var p = port; port = null; stopping = true;
    try { if (reader) await reader.cancel(); } catch (e) {} try { if (readTask) await readTask; } catch (e) {} try { if (p) await p.close(); } catch (e) {}
    reader = null; readTask = null; stopping = false; buf.length = 0;
  }
  function msg(t) { $('log').textContent = t || ''; }

  async function detect() {
    msg(''); $('res').hidden = true; $('detect').disabled = true;
    try {
      var p; try { p = await navigator.serial.requestPort(); } catch (e) { return; }
      try { await p.open({ baudRate: parseInt($('baud').value, 10) || 115200, bufferSize: 4096 }); } catch (e) { msg('Der Port lässt sich nicht öffnen. Hat ihn ein anderes Programm oder eine andere Seite offen?'); return; }
      port = p; stopping = false; buf.length = 0; readTask = loop();
      msg('Versetze den Chip in den Programmiermodus …');
      var ok = false;
      try { await resetClassic(); ok = await sync(); if (!ok) { await resetUsbJtag(); ok = await sync(); } } catch (e) { msg('Der Port erlaubt kein Schalten von DTR/RTS (' + (e.message || e) + ').'); return; }
      if (!ok) { msg('Kein ESP hat geantwortet.\nTipp: BOOT-Taste (GPIO0) gedrückt halten, kurz EN/Reset drücken, dann noch einmal erkennen. Prüf auch das USB-Kabel (es muss Daten übertragen) und die Baudrate.'); return; }
      var magic = await readReg(0x40001000), chip = CHIPS[magic] || ('Unbekannter Chip'), mac = null;
      try { mac = await readMac(chip); } catch (e) {}
      msg(''); show({ chip: chip, magic: magic, mac: mac ? macStr(mac) : '' });
      await resetRun();
    } catch (e) { msg('Fehler: ' + (e.message || e)); }
    finally { await closePort(); $('detect').disabled = false; }
  }

  // ---- Geraete merken ----
  var devs = {}, cur = null;
  async function saveDevs() { try { await raphtor.storage.set('devices', devs); } catch (e) {} }
  function show(d) {
    cur = d; $('res').hidden = false; $('chip').textContent = d.chip; $('mac').textContent = d.mac || 'nicht gelesen'; $('magic').textContent = '0x' + hex(d.magic, 8);
    var known = d.mac && devs[d.mac]; $('name').value = known ? known.name || '' : ''; $('fw').value = known ? known.fw || '' : ''; $('saved').textContent = known ? 'Schon bekannt – zuletzt gesehen ' + new Date(known.seen).toLocaleString('de-DE') : '';
    if (d.mac) { devs[d.mac] = Object.assign(devs[d.mac] || { name: '', fw: '', count: 0 }, { chip: d.chip, seen: Date.now(), count: ((devs[d.mac] || {}).count || 0) + 1 }); saveDevs(); renderDevs(); }
  }
  $('save').addEventListener('click', function () {
    if (!cur || !cur.mac) { $('saved').textContent = 'Ohne MAC-Adresse kann ich das Gerät nicht merken.'; return; }
    var e = devs[cur.mac] = devs[cur.mac] || { count: 1 }; e.chip = cur.chip; e.name = $('name').value.trim(); e.fw = $('fw').value.trim(); e.seen = Date.now(); saveDevs(); renderDevs(); $('saved').textContent = 'Gemerkt.';
  });
  function renderDevs() {
    var el = $('devs'); el.textContent = ''; var keys = Object.keys(devs).sort(function (a, b) { return devs[b].seen - devs[a].seen; }); $('nodev').hidden = keys.length > 0;
    keys.forEach(function (k) {
      var d = devs[k], r = document.createElement('div'); r.className = 'dev';
      var b = document.createElement('b'); b.textContent = (d.name || 'Ohne Namen') + ' · ' + d.chip;
      var s = document.createElement('small'); s.textContent = k + (d.fw ? ' · ' + d.fw : '') + ' · ' + d.count + '× gesehen, zuletzt ' + new Date(d.seen).toLocaleDateString('de-DE');
      var x = document.createElement('button'); x.type = 'button'; x.textContent = 'Entfernen'; x.addEventListener('click', function () { delete devs[k]; saveDevs(); renderDevs(); });
      r.appendChild(b); r.appendChild(s); r.appendChild(x); el.appendChild(r);
    });
  }
  $('detect').addEventListener('click', detect);
  $('open').addEventListener('click', function () { var u = $('flasher').value.trim(); if (!/^https?:\/\//i.test(u)) { msg('Bitte eine Adresse mit https:// angeben.'); return; } raphtor.storage.set('flasher', u).catch(function () {}); raphtor.openTab(u); });
  if (!navigator.serial) { $('detect').disabled = true; msg('Dieser Browser kann keine seriellen Anschlüsse nutzen.'); }
  (async function init() { try { devs = (await raphtor.storage.get('devices')) || {}; var f = await raphtor.storage.get('flasher'); if (f) $('flasher').value = f; } catch (e) {} renderDevs(); })();
})();
