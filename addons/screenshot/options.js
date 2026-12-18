(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var DEFAULT = { alt: true, shift: true, code: 'KeyS', also: 'PrintScreen' };
  var MODS = { ControlLeft: 1, ControlRight: 1, ShiftLeft: 1, ShiftRight: 1, AltLeft: 1, AltRight: 1, MetaLeft: 1, MetaRight: 1 };
  var recording = false;
  var name = function (c) { return c.replace(/^Key/, '').replace(/^Digit/, '').replace('PrintScreen', 'Druck').replace('Arrow', 'Pfeil '); };
  var label = function (k) { return (k.ctrl ? 'Strg+' : '') + (k.alt ? 'Alt+' : '') + (k.shift ? 'Umschalt+' : '') + name(k.code); };
  function show(v) { $('cur').textContent = v ? label(v) : label(DEFAULT) + '  oder  Druck'; }
  async function init() { var v = null; try { v = await raphtor.storage.get('hotkey'); } catch (e) {} show(v && v.code ? v : null); }
  $('rec').addEventListener('click', function () { recording = true; $('cur').classList.add('rec'); $('cur').textContent = 'Drück jetzt die Kombination …'; $('note').textContent = 'Mit Strg, Alt oder Umschalt, oder eine Taste wie F8. Esc bricht ab.'; });
  $('reset').addEventListener('click', async function () { recording = false; $('cur').classList.remove('rec'); try { await raphtor.storage.remove('hotkey'); } catch (e) {} show(null); $('note').textContent = 'Standard wiederhergestellt.'; });
  window.addEventListener('keydown', async function (e) {
    if (!recording) return;
    e.preventDefault();
    if (e.key === 'Escape') { recording = false; $('cur').classList.remove('rec'); $('note').textContent = ''; init(); return; }
    if (MODS[e.code]) return;
    var fkey = /^F\d+$/.test(e.code) || e.code === 'PrintScreen';
    if (!fkey && !(e.ctrlKey || e.altKey || e.shiftKey)) { $('note').textContent = 'Bitte mit Strg, Alt oder Umschalt kombinieren, sonst kannst du auf Seiten nicht mehr normal tippen.'; return; }
    var k = { ctrl: e.ctrlKey, alt: e.altKey, shift: e.shiftKey, code: e.code };
    try { await raphtor.storage.set('hotkey', k); } catch (err) { $('note').textContent = 'Speichern hat nicht geklappt.'; return; }
    recording = false; $('cur').classList.remove('rec'); show(k); $('note').textContent = 'Gespeichert.';
  }, true);
  init();
})();
