(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var DEF = { level: 'normal', say: true, wave: true, dance: true, tip: true, time: true, tabs: true, sites: true, write: true, login: true, peek: true, anger: true, idle: true, drag: true, hat: 'auto', size: 'm', name: '', skip: [] };
  var NOTE = { ruhig: 'Alle paar Minuten ein kurzer Besuch.', normal: 'Etwa alle ein bis vier Minuten.', aktiv: 'Etwa jede Minute, ein lebhafter Begleiter.', wirbelwind: 'Alle paar Sekunden etwas los. Sehr lebhaft!' };
  var cfg = Object.assign({}, DEF), tm = 0;
  var st = document.createElement('style'); st.textContent = RD.css; document.head.appendChild(st);
  Object.keys(RD.names).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = RD.names[k]; $('hat').appendChild(o); });
  function look() { $('pv').innerHTML = '<div class="r">' + RD.svg(cfg.hat) + '</div>'; }
  function paint() {
    document.querySelectorAll('#level button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === cfg.level); }); $('levelnote').textContent = NOTE[cfg.level] || '';
    document.querySelectorAll('input[data-k]').forEach(function (c) { c.checked = cfg[c.dataset.k] !== false; });
    $('hat').value = cfg.hat; $('size').value = cfg.size; $('name').value = cfg.name || ''; $('skip').value = (cfg.skip || []).join('\n'); look();
  }
  function save() { clearTimeout(tm); tm = setTimeout(async function () { try { await raphtor.storage.set('cfg', cfg); $('saved').textContent = 'Gespeichert'; setTimeout(function () { $('saved').textContent = ''; }, 1500); } catch (e) { $('saved').textContent = 'Speichern hat nicht geklappt'; } }, 250); }
  document.querySelectorAll('#level button').forEach(function (b) { b.addEventListener('click', function () { cfg.level = b.dataset.v; paint(); save(); }); });
  document.querySelectorAll('input[data-k]').forEach(function (c) { c.addEventListener('change', function () { cfg[c.dataset.k] = c.checked; save(); }); });
  $('hat').addEventListener('change', function () { cfg.hat = $('hat').value; look(); save(); }); $('size').addEventListener('change', function () { cfg.size = $('size').value; save(); });
  $('name').addEventListener('input', function () { cfg.name = $('name').value.replace(/[<>]/g, '').trim().slice(0, 24); save(); });
  $('skip').addEventListener('input', function () { cfg.skip = $('skip').value.split(/\n+/).map(function (s) { return s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''); }).filter(Boolean).slice(0, 100); save(); });
  $('calls').addEventListener('click', async function (e) { var b = e.target.closest('button'); if (!b) return; try { await raphtor.storage.set('call', { k: b.dataset.c, t: Date.now() }); if (b.dataset.c === 'sleep') await raphtor.storage.set('sleep', true); if (b.dataset.c === 'wake') await raphtor.storage.set('sleep', false); $('saved').textContent = 'Gesendet – schau auf einem anderen Tab nach'; setTimeout(function () { $('saved').textContent = ''; }, 2500); } catch (x) { /* egal */ } });
  $('reset').addEventListener('click', function () { cfg = Object.assign({}, DEF); paint(); save(); });
  (async function () { try { var c = await raphtor.storage.get('cfg'); if (c) cfg = Object.assign({}, DEF, c); } catch (e) { /* Standard */ } paint(); })();
})();
