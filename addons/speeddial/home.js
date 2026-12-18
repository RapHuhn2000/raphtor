(function () {
  'use strict';
  var grid = document.getElementById('grid'); if (!grid || !window.raphtor) return;
  var home = document.createElement('section'); home.id = 'home'; home.innerHTML = "<div id=\"hbar\" hidden><span id=\"arrhint\">Ziehe einen Kasten in eine Zone (ganz links, links, rechts, ganz rechts, oben, unten) oder frei irgendwohin.</span><button id=\"arrange\" type=\"button\">✓ Fertig</button><button id=\"hreset\" type=\"button\">Zurücksetzen</button></div><div id=\"board\">\n        <section class=\"card\" id=\"c-ha\"><h2>Zuhause</h2><div id=\"ha\" class=\"tiles ha\"></div><p id=\"hamsg\" class=\"muted\"></p></section>\n    <section class=\"card\" id=\"c-weather\"><h2>Wetter</h2><div id=\"weather\"></div></section>\n    <section class=\"card\" id=\"c-events\"><h2>Nächste Termine</h2><div id=\"events\"></div></section>\n    <section class=\"card\" id=\"c-servers\"><h2>Geräte im Heimnetz</h2><div id=\"servers\"></div></section>\n  </div>";
  grid.parentNode.insertBefore(home, grid);
  // Andockstellen: oben, links, rechts, unten (die Kacheln stehen in der Mitte)
  var DOCKS = {}, par = grid.parentNode, mid = document.createElement('div'), center = document.createElement('div');
  mid.id = 'mid'; center.id = 'center';
  [['top', 'Oben'], ['edgel', 'Ganz links'], ['left', 'Links neben den Kacheln'], ['right', 'Rechts neben den Kacheln'], ['edger', 'Ganz rechts'], ['bottom', 'Unten']].forEach(function (d) { var e = document.createElement('div'); e.className = 'dock ' + d[0]; e.dataset.label = d[1]; e.dataset.dock = d[0]; DOCKS[d[0]] = e; });
  var sideL = document.createElement('div'), sideR = document.createElement('div'); sideL.id = 'side-l'; sideR.id = 'side-r';
  par.insertBefore(DOCKS.top, grid); par.insertBefore(mid, grid); center.appendChild(grid); sideL.appendChild(DOCKS.edgel); sideL.appendChild(DOCKS.left); sideR.appendChild(DOCKS.right); sideR.appendChild(DOCKS.edger); mid.appendChild(sideL); mid.appendChild(center); mid.appendChild(sideR); par.insertBefore(DOCKS.bottom, mid.nextSibling);
  ['ha', 'weather', 'events', 'servers'].forEach(function (k) { DOCKS.bottom.appendChild(document.getElementById('c-' + k)); });
  var oldBoard = document.getElementById('board'); if (oldBoard) oldBoard.remove();
  var holder = document.createElement('div'); holder.innerHTML = "<dialog id=\"dlg\" class=\"homedlg\"><div class=\"dlg-in\">\n    <div class=\"hrow\"><h1>Zuhause einrichten</h1><span class=\"hsp\"></span><button id=\"hclose\" type=\"button\">Fertig</button></div>\n    <p class=\"muted\">Klapp die Teile auf, die du nutzen willst. Alles wird sofort gespeichert und nur auf diesem Computer abgelegt.</p>\n\n    <details id=\"s-ha\"><summary>🏠 Home Assistant</summary>\n      <div class=\"box\">\n        <p class=\"muted\">So verbindest du Home Assistant: 1) Öffne Home Assistant, klick unten links auf deinen Namen. 2) Reiter „Sicherheit“, ganz unten „Langlebige Zugriffstoken“, „Token erstellen“. 3) Das Token hier einfügen. Als Adresse nimmst du im Heimnetz zum Beispiel http://homeassistant.local:8123 oder die IP-Adresse. Für unterwegs trägst du deine Nabu-Casa-Adresse ein (https://…ui.nabu.casa, steht in Home Assistant unter Einstellungen, Home Assistant Cloud). Das Token ist dasselbe.</p>\n        <label>Adresse <input id=\"hurl\" placeholder=\"http://homeassistant.local:8123 oder https://xxxx.ui.nabu.casa\" autocomplete=\"off\"></label>\n        <label>Token <input id=\"htok\" type=\"password\" placeholder=\"langes Zugriffstoken\" autocomplete=\"off\"></label>\n        <div class=\"hrow\"><button id=\"htest\" type=\"button\" class=\"primary\">Verbindung testen</button><span id=\"hres\" class=\"muted\"></span></div>\n        <h3>Geräte auf der Startseite</h3>\n        <div class=\"hrow\"><button id=\"hload\" type=\"button\">Geräte aus Home Assistant laden</button><input id=\"hfilter\" placeholder=\"filtern …\" autocomplete=\"off\"><span id=\"hcount\" class=\"muted\"></span></div>\n        <div id=\"hlist\" class=\"pick\"></div>\n        <p class=\"muted sm\">Es gibt Lichter, Schalter, Szenen, Skripte, Rollläden, Ventilatoren und Sensoren. Schlösser und Alarmanlagen sind bewusst nicht dabei.</p>\n        <div class=\"hrow\"><label class=\"grow\">Oder Entity-ID eintippen <input id=\"hman\" placeholder=\"light.wohnzimmer\" autocomplete=\"off\"></label><button id=\"hadd\" type=\"button\">Hinzufügen</button></div>\n        <div id=\"hchosen\" class=\"chips\"></div>\n      </div>\n    </details>\n\n    <details id=\"s-weather\"><summary>🌤 Wetter</summary>\n      <div class=\"box\">\n        <div class=\"hrow\"><label class=\"grow\">Ort <input id=\"wq\" placeholder=\"z. B. Dresden\" autocomplete=\"off\"></label><button id=\"wsearch\" type=\"button\" class=\"primary\">Suchen</button></div>\n        <div id=\"wres\" class=\"pick\"></div><p id=\"wcur\" class=\"muted\"></p>\n        <p class=\"muted sm\">Das Wetter kommt von open-meteo.com. Dorthin geht nur der Ortsname bzw. die Koordinaten.</p>\n      </div>\n    </details>\n\n    <details id=\"s-events\"><summary>📅 Termine</summary>\n      <div class=\"box\">\n        <div class=\"hrow\"><label class=\"grow\">Titel <input id=\"et\" maxlength=\"60\" placeholder=\"Zahnarzt\" autocomplete=\"off\"></label><label>Wann <input id=\"ed\" type=\"datetime-local\"></label><button id=\"eadd\" type=\"button\" class=\"primary\">Hinzufügen</button></div>\n        <div id=\"elist\" class=\"chips\"></div>\n        <h3>Kalender aus Home Assistant</h3>\n        <div class=\"hrow\"><button id=\"cload\" type=\"button\">Kalender laden</button></div><div id=\"clist\" class=\"pick\"></div>\n        <p class=\"muted sm\">Wiederkehrende Termine am besten über einen Home-Assistant-Kalender eintragen, der rechnet sie richtig aus.</p>\n      </div>\n    </details>\n\n    <details id=\"s-servers\"><summary>🖥 Geräte im Heimnetz</summary>\n      <div class=\"box\">\n        <p class=\"muted\">Zeigt, ob ein Gerät oder Dienst gerade antwortet (grün) oder nicht (rot), samt Antwortzeit. Geprüft wird eine Webadresse, zum Beispiel dein Router, Pi-hole, NAS oder Server.</p>\n        <div class=\"hrow\"><label class=\"grow\">Name <input id=\"sn\" maxlength=\"30\" placeholder=\"Pi-hole\" autocomplete=\"off\"></label><label class=\"grow\">Adresse <input id=\"su\" placeholder=\"http://192.168.1.2\" autocomplete=\"off\"></label><button id=\"sadd\" type=\"button\" class=\"primary\">Hinzufügen</button></div>\n        <div id=\"slist\" class=\"chips\"></div>\n      </div>\n    </details>\n\n    \n    <details id=\"s-show\"><summary>👁 Was angezeigt wird</summary>\n      <div class=\"box\">\n        <label class=\"chk\"><input type=\"checkbox\" data-show=\"ha\"> Zuhause</label>\n        <label class=\"chk\"><input type=\"checkbox\" data-show=\"weather\"> Wetter</label><label class=\"chk\"><input type=\"checkbox\" data-show=\"events\"> Termine</label><label class=\"chk\"><input type=\"checkbox\" data-show=\"servers\"> Geräte im Heimnetz</label>\n      </div>\n    </details>\n  </div></dialog>"; document.body.appendChild(holder.firstChild);
  var $ = function (id) { return document.getElementById(id); };
  var DEF = { ha: { url: '', token: '' }, items: [], cals: [], weather: null, servers: [], events: [], order: ['ha', 'weather', 'events', 'servers'], dock: {}, off: {}, show: { ha: true, weather: true, events: true, servers: true } };
  var cfg = JSON.parse(JSON.stringify(DEF)), states = null, saveT = 0;
  var DOM_ICON = { light: '💡', switch: '🔌', scene: '🎬', script: '▶️', input_boolean: '🔘', cover: '🪟', fan: '🌀', automation: '⚙️', button: '🔔', input_button: '🔔', sensor: '📊', binary_sensor: '◉', climate: '🌡️', calendar: '📅' };
  var ACT = { light: 'homeassistant/toggle', switch: 'homeassistant/toggle', input_boolean: 'homeassistant/toggle', fan: 'homeassistant/toggle', automation: 'homeassistant/toggle', cover: 'cover/toggle', scene: 'scene/turn_on', script: 'script/turn_on', button: 'button/press', input_button: 'input_button/press' };
  var PICKABLE = Object.keys(DOM_ICON).filter(function (d) { return d !== 'calendar'; });
  var clean = function (e) { return String((e && e.message) || e || 'Unbekannter Fehler').replace(/^Error invoking remote method '[^']*': /, '').replace(/^Error: /, ''); };
  var el = function (tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  var lastStored = '';
  async function load() { try { var c = await raphtor.storage.get('home'); lastStored = JSON.stringify(c); if (c) { cfg = Object.assign(JSON.parse(JSON.stringify(DEF)), c); cfg.ha = Object.assign({}, DEF.ha, c.ha || {}); cfg.show = Object.assign({}, DEF.show, c.show || {}); } } catch (e) { /* Standard */ } }
  function save() { clearTimeout(saveT); saveT = setTimeout(function () { lastStored = JSON.stringify(cfg); raphtor.storage.set('home', cfg).catch(function () {}); }, 200); }
  // Aenderungen von aussen (z. B. durch die Claude-Verbindung) uebernehmen, solange nichts bearbeitet wird
  async function syncCfg() { try { if ($('dlg').open || arranging() || document.hidden) return; var c = await raphtor.storage.get('home'); if (c && JSON.stringify(c) !== lastStored) { await load(); applyOrder(); applyShow(); } } catch (e) { /* naechstes Mal */ } }

  // ---------- Home Assistant
  function base() { var u = (cfg.ha.url || '').trim().replace(/\/+$/, ''); if (!u) return ''; if (!/^https?:\/\//i.test(u)) u = 'http://' + u; return u; }
  async function ha(path, opts) {
    var b = base(); if (!b || !cfg.ha.token) throw new Error('Home Assistant ist noch nicht eingerichtet.');
    var o = Object.assign({ headers: { Authorization: 'Bearer ' + cfg.ha.token, 'Content-Type': 'application/json' } }, opts || {});
    var ext = /^https:\/\//i.test(b) && !/^(https:\/\/)(localhost|[\d.]+|\[[\da-f:]+\])(:|\/|$)/i.test(b) && !/\.local(:|\/|$)/i.test(b);
    var r; try { r = await (ext ? raphtor.net.fetch(b + path, o) : raphtor.lan.fetch(b + path, o)); } catch (e) { var m = clean(e); if (/nicht erlaubt/.test(m) && ext) throw new Error('Diese Adresse ist nicht freigegeben. Erlaubt sind Adressen im Heimnetz sowie *.ui.nabu.casa und *.duckdns.org.'); if (/fetch failed|Failed to fetch/i.test(m)) throw new Error(ext ? 'Keine Verbindung zu dieser Adresse. Stimmt sie, und ist der Fernzugriff in Home Assistant an?' : 'Keine Verbindung. Läuft Home Assistant, und stimmt die Adresse samt Port?'); throw e; }
    if (r.status === 401) throw new Error('Das Token stimmt nicht oder ist abgelaufen.');
    if (r.status === 404) throw new Error('Nicht gefunden (404).');
    if (r.status >= 400) throw new Error('Home Assistant meldet Fehler ' + r.status + '.');
    return r.text ? JSON.parse(r.text) : null;
  }
  var arranging = function () { return document.body.classList.contains('arrange'); };
  var tiles = {};
  function stateText(s) { var u = s.attributes && s.attributes.unit_of_measurement; var v = s.state; if (v === 'unavailable') return 'nicht erreichbar'; if (v === 'on') return 'an'; if (v === 'off') return 'aus'; if (v === 'open') return 'offen'; if (v === 'closed') return 'zu'; if (v === 'unknown') return '–'; return u ? v + ' ' + u : v; }
  function renderHa() {
    var box = $('ha'); box.textContent = ''; tiles = {};
    $('c-ha').hidden = cfg.show.ha === false;
    if (!cfg.items.length) { $('c-ha').hidden = true; $('hamsg').textContent = ''; return; }
    cfg.items.forEach(function (it) {
      var dom = it.id.split('.')[0], t = el('button', 'htile'); t.type = 'button'; t.title = it.id; t.dataset.k = it.id;
      t.appendChild(el('span', 'ic', DOM_ICON[dom] || '•')); t.appendChild(el('span', 'nm', it.name)); var st = el('span', 'st', '…'); t.appendChild(st);
      if (!ACT[dom]) t.classList.add('sensor');
      t.addEventListener('click', function () { if (arranging() || !ACT[dom]) return; var p = ACT[dom].split('/'); t.classList.add('bad'); ha('/api/services/' + p[0] + '/' + p[1], { method: 'POST', body: JSON.stringify({ entity_id: it.id }) }).then(function () { setTimeout(refreshHa, 600); }, function (e) { $('hamsg').textContent = clean(e); }).then(function () { t.classList.remove('bad'); }); });
      box.appendChild(t); tiles[it.id] = { t: t, st: st };
    });
    refreshHa();
  }
  async function refreshHa() {
    if (!cfg.items.length || document.hidden || !base() || !cfg.ha.token) return;
    var failed = '';
    await Promise.all(cfg.items.map(function (it) {
      return ha('/api/states/' + encodeURIComponent(it.id)).then(function (s) { var x = tiles[it.id]; if (!x) return; x.st.textContent = stateText(s); x.t.classList.toggle('on', s.state === 'on' || s.state === 'open'); x.t.classList.remove('bad'); }, function (e) { var x = tiles[it.id]; if (x) { x.st.textContent = '?'; x.t.classList.add('bad'); } failed = clean(e); });
    }));
    $('hamsg').textContent = failed;
  }

  // ---------- Wetter
  var WC = [[0, '☀️', 'Klar'], [2, '🌤', 'Heiter'], [3, '☁️', 'Bewölkt'], [48, '🌫', 'Nebel'], [57, '🌦', 'Nieselregen'], [67, '🌧', 'Regen'], [77, '❄️', 'Schnee'], [82, '🌧', 'Schauer'], [86, '🌨', 'Schneeschauer'], [99, '⛈', 'Gewitter']];
  var wc = function (c) { for (var i = 0; i < WC.length; i++) if (c <= WC[i][0]) return WC[i]; return WC[2]; };
  async function renderWeather() {
    var box = $('weather'); $('c-weather').hidden = cfg.show.weather === false; box.textContent = '';
    if (!cfg.weather) { $('c-weather').hidden = true; return; }
    var w = cfg.weather, data = null;
    try { var cache = await raphtor.storage.get('wcache'); if (cache && cache.k === w.lat + ',' + w.lon && Date.now() - cache.t < 900000) data = cache.d; } catch (e) { /* neu laden */ }
    if (!data) {
      try {
        var r = await raphtor.net.fetch('https://api.open-meteo.com/v1/forecast?latitude=' + encodeURIComponent(w.lat) + '&longitude=' + encodeURIComponent(w.lon) + '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=4');
        data = JSON.parse(r.text); raphtor.storage.set('wcache', { k: w.lat + ',' + w.lon, t: Date.now(), d: data }).catch(function () {});
      } catch (e) { box.appendChild(el('div', 'hint', 'Das Wetter lässt sich gerade nicht laden: ' + clean(e))); return; }
    }
    var c = data.current, cw = wc(c.weather_code), now = el('div', 'wnow');
    now.appendChild(el('div', 'big', cw[1])); var tx = el('div'); tx.appendChild(el('div', 't', Math.round(c.temperature_2m) + ' °C')); tx.appendChild(el('div', 'muted', cw[2] + ' · gefühlt ' + Math.round(c.apparent_temperature) + ' °C · Wind ' + Math.round(c.wind_speed_10m) + ' km/h')); tx.appendChild(el('div', 'muted small', w.name)); now.appendChild(tx); box.appendChild(now);
    var days = el('div', 'wdays'); for (var i = 1; i < 4; i++) { var d = new Date(data.daily.time[i] + 'T12:00'), x = wc(data.daily.weather_code[i]), cell = el('div', 'wd'); cell.appendChild(el('div', '', d.toLocaleDateString('de-DE', { weekday: 'short' }))); cell.appendChild(el('b', '', x[1])); cell.appendChild(el('div', '', Math.round(data.daily.temperature_2m_max[i]) + '° / ' + Math.round(data.daily.temperature_2m_min[i]) + '°')); days.appendChild(cell); }
    box.appendChild(days);
  }

  // ---------- Termine
  var DAYN = function (d) { var t = new Date(); t.setHours(0, 0, 0, 0); var n = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - t) / 86400000); return n === 0 ? 'Heute' : n === 1 ? 'Morgen' : d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' }); };
  async function renderEvents() {
    var box = $('events'); box.textContent = ''; $('c-events').hidden = cfg.show.events === false || !(cfg.events.length || (cfg.cals || []).length);
    var list = [], now = Date.now(), end = new Date(now + 7 * 86400000);
    cfg.events.forEach(function (e) { var t = new Date(e.ts).getTime(); if (t >= now - 3600000) list.push({ t: t, title: e.title, time: true }); });
    var err = '';
    await Promise.all((cfg.cals || []).map(function (id) { return ha('/api/calendars/' + encodeURIComponent(id) + '?start=' + encodeURIComponent(new Date(now).toISOString()) + '&end=' + encodeURIComponent(end.toISOString())).then(function (arr) { (arr || []).forEach(function (ev) { var s = ev.start && (ev.start.dateTime || ev.start.date); if (!s) return; list.push({ t: new Date(ev.start.dateTime ? s : s + 'T00:00').getTime(), title: ev.summary || '(ohne Titel)', time: !!ev.start.dateTime }); }); }, function (e) { err = clean(e); }); }));
    list.sort(function (a, b) { return a.t - b.t; });
    if (!list.length) { box.appendChild(el('div', 'hint', err || 'Keine Termine in den nächsten Tagen.')); return; }
    list.slice(0, 6).forEach(function (e) { var d = new Date(e.t), r = el('div', 'ev'); r.appendChild(el('span', 'w', DAYN(d) + (e.time ? ' · ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : ''))); r.appendChild(el('span', 'ti', e.title)); box.appendChild(r); });
    if (err) box.appendChild(el('div', 'hint', err));
  }

  // ---------- Geraete im Heimnetz
  function normUrl(u) { u = String(u || '').trim(); return /^https?:\/\//i.test(u) ? u : 'http://' + u; }
  var srvDots = {};
  function renderServers() {
    var box = $('servers'); $('c-servers').hidden = cfg.show.servers === false || !cfg.servers.length; box.textContent = ''; srvDots = {};
    if (!cfg.servers.length) return;
    cfg.servers.forEach(function (s, i) { var r = el('div', 'srv'), dot = el('span', 'dot'), ms = el('span', 'ms', '…'); r.dataset.k = String(i); r.appendChild(dot); r.appendChild(el('span', 'n', s.name)); r.appendChild(ms); box.appendChild(r); srvDots[i] = { dot: dot, ms: ms }; });
    checkServers();
  }
  function checkServers() {
    if (document.hidden) return;
    cfg.servers.forEach(function (s, i) { var t = Date.now(), x = srvDots[i]; if (!x) return; raphtor.lan.fetch(normUrl(s.url)).then(function () { x.dot.className = 'dot ok'; x.ms.textContent = (Date.now() - t) + ' ms'; }, function (e) { x.dot.className = 'dot no'; x.ms.textContent = /Heimnetz/.test(clean(e)) ? 'nur Heimnetz' : 'keine Antwort'; }); });
  }

  // ---------- Einrichten
  function openSetup(id) { $('dlg').showModal(); document.querySelectorAll('#dlg details').forEach(function (d) { d.open = d.id === id; }); }
  function chip(text, onDel) { var c = el('span', 'chip'); c.appendChild(el('span', '', text)); var b = el('button', '', '×'); b.type = 'button'; b.title = 'Entfernen'; b.addEventListener('click', onDel); c.appendChild(b); return c; }
  function renderSetup() {
    $('hurl').value = cfg.ha.url; $('htok').value = cfg.ha.token;
    var ch = $('hchosen'); ch.textContent = ''; cfg.items.forEach(function (it, i) { ch.appendChild(chip((DOM_ICON[it.id.split('.')[0]] || '') + ' ' + it.name, function () { cfg.items.splice(i, 1); save(); renderSetup(); renderHa(); })); });
    $('hcount').textContent = cfg.items.length ? cfg.items.length + ' ausgewählt' : '';
    $('wcur').textContent = cfg.weather ? 'Aktueller Ort: ' + cfg.weather.name : 'Noch kein Ort gewählt.';
    var el2 = $('elist'); el2.textContent = ''; cfg.events.forEach(function (e, i) { el2.appendChild(chip(new Date(e.ts).toLocaleString('de-DE', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' · ' + e.title, function () { cfg.events.splice(i, 1); save(); renderSetup(); renderEvents(); })); });
    var sl = $('slist'); sl.textContent = ''; cfg.servers.forEach(function (s, i) { sl.appendChild(chip(s.name + ' (' + s.url + ')', function () { cfg.servers.splice(i, 1); save(); renderSetup(); renderServers(); })); });
    
    document.querySelectorAll('input[data-show]').forEach(function (c) { c.checked = cfg.show[c.dataset.show] !== false; });
  }
  function pickList(box, items, isSel, onPick) { box.textContent = ''; items.forEach(function (x) { var r = el('div', 'it' + (isSel(x) ? ' sel' : '')); r.appendChild(el('span', '', x.label)); r.appendChild(el('span', 'id', x.id)); r.addEventListener('click', function () { onPick(x); r.classList.toggle('sel', isSel(x)); }); box.appendChild(r); }); }
  async function loadStates() { if (!states) states = await ha('/api/states'); return states; }
  function haPickItems() { var f = $('hfilter').value.trim().toLowerCase(); var list = (states || []).filter(function (s) { return PICKABLE.indexOf(s.entity_id.split('.')[0]) >= 0; }).map(function (s) { return { id: s.entity_id, label: (DOM_ICON[s.entity_id.split('.')[0]] || '') + ' ' + ((s.attributes && s.attributes.friendly_name) || s.entity_id) }; }).filter(function (x) { return !f || (x.label + x.id).toLowerCase().indexOf(f) >= 0; }); list.sort(function (a, b) { return a.label.localeCompare(b.label, 'de'); }); return list.slice(0, 300); }
  function toggleItem(x) { var i = cfg.items.findIndex(function (it) { return it.id === x.id; }); if (i >= 0) cfg.items.splice(i, 1); else if (cfg.items.length < 40) cfg.items.push({ id: x.id, name: x.label.replace(/^\S+\s/, '') }); save(); renderSetup(); renderHa(); }

  function bind() {
    $('hset').addEventListener('click', function () { $('setdlg').close(); renderSetup(); $('dlg').showModal(); }); $('harr').addEventListener('click', function () { $('setdlg').close(); setArrange(true); }); $('hreset').addEventListener('click', function () { cfg.off = {}; cfg.dock = {}; cfg.order = KEYS.slice(); save(); applyOrder(); applyOffsets(); }); $('hclose').addEventListener('click', function () { $('dlg').close(); });
    document.querySelectorAll('#wmenu input[data-w]').forEach(function (i) { i.addEventListener('change', function () { var k = i.dataset.w; if (i.checked) { cfg.show[k] = true; save(); if (!isSet(k)) { $('setdlg').close(); renderSetup(); openSetup(SEC[k]); return; } } else { cfg.show[k] = false; save(); } applyShow(); renderSetup(); }); });
    $('gear').addEventListener('click', syncMenu); $('dlg').addEventListener('close', applyShow);
    $('hurl').addEventListener('input', function () { cfg.ha.url = $('hurl').value; states = null; save(); }); $('htok').addEventListener('input', function () { cfg.ha.token = $('htok').value.trim(); states = null; save(); });
    $('htest').addEventListener('click', async function () { $('hres').textContent = 'Prüfe …'; try { var r = await ha('/api/'); $('hres').textContent = 'Verbunden: ' + ((r && r.message) || 'ok'); renderHa(); renderEvents(); } catch (e) { $('hres').textContent = clean(e); } });
    $('hload').addEventListener('click', async function () { $('hcount').textContent = 'Lade …'; try { states = null; await loadStates(); pickList($('hlist'), haPickItems(), function (x) { return cfg.items.some(function (it) { return it.id === x.id; }); }, toggleItem); renderSetup(); } catch (e) { $('hcount').textContent = clean(e) + ' (Du kannst die Entity-ID auch unten eintippen.)'; } });
    $('hfilter').addEventListener('input', function () { if (states) pickList($('hlist'), haPickItems(), function (x) { return cfg.items.some(function (it) { return it.id === x.id; }); }, toggleItem); });
    $('hadd').addEventListener('click', function () { var id = $('hman').value.trim().toLowerCase(); if (!/^[a-z_]+\.[a-z0-9_]+$/.test(id) || PICKABLE.indexOf(id.split('.')[0]) < 0) { $('hcount').textContent = 'Das ist keine passende Entity-ID (zum Beispiel light.wohnzimmer).'; return; } if (!cfg.items.some(function (it) { return it.id === id; })) cfg.items.push({ id: id, name: id.split('.')[1].replace(/_/g, ' ') }); $('hman').value = ''; save(); renderSetup(); renderHa(); });
    $('wsearch').addEventListener('click', async function () {
      var q = $('wq').value.trim(); if (!q) return; $('wcur').textContent = 'Suche …';
      try { var r = JSON.parse((await raphtor.net.fetch('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(q) + '&count=6&language=de&format=json')).text); var res = (r.results || []).map(function (x) { return { id: x.latitude.toFixed(2) + ', ' + x.longitude.toFixed(2), label: x.name + (x.admin1 ? ', ' + x.admin1 : '') + (x.country ? ' (' + x.country + ')' : ''), lat: x.latitude, lon: x.longitude, name: x.name + (x.admin1 ? ', ' + x.admin1 : '') }; });
        $('wcur').textContent = res.length ? 'Wähle deinen Ort:' : 'Nichts gefunden.'; pickList($('wres'), res, function () { return false; }, function (x) { cfg.weather = { name: x.name, lat: +x.lat.toFixed(3), lon: +x.lon.toFixed(3) }; save(); $('wres').textContent = ''; renderSetup(); renderWeather(); }); } catch (e) { $('wcur').textContent = 'Suche hat nicht geklappt: ' + clean(e); }
    });
    $('wq').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('wsearch').click(); });
    $('eadd').addEventListener('click', function () { var t = $('et').value.trim(), d = $('ed').value; if (!t || !d) return; cfg.events.push({ title: t.slice(0, 60), ts: new Date(d).toISOString() }); cfg.events = cfg.events.filter(function (e) { return new Date(e.ts).getTime() > Date.now() - 86400000; }).sort(function (a, b) { return new Date(a.ts) - new Date(b.ts); }).slice(0, 60); $('et').value = ''; save(); renderSetup(); renderEvents(); });
    $('cload').addEventListener('click', async function () { try { await loadStates(); var cals = states.filter(function (s) { return s.entity_id.indexOf('calendar.') === 0; }).map(function (s) { return { id: s.entity_id, label: '📅 ' + ((s.attributes && s.attributes.friendly_name) || s.entity_id) }; }); pickList($('clist'), cals, function (x) { return cfg.cals.indexOf(x.id) >= 0; }, function (x) { var i = cfg.cals.indexOf(x.id); if (i >= 0) cfg.cals.splice(i, 1); else cfg.cals.push(x.id); save(); renderEvents(); }); if (!cals.length) $('clist').textContent = ''; } catch (e) { $('hres').textContent = clean(e); } });
    $('sadd').addEventListener('click', function () { var n = $('sn').value.trim(), u = $('su').value.trim(); if (!n || !u || cfg.servers.length >= 20) return; cfg.servers.push({ name: n.slice(0, 30), url: normUrl(u) }); $('sn').value = ''; $('su').value = ''; save(); renderSetup(); renderServers(); });
    document.querySelectorAll('input[data-show]').forEach(function (c) { c.addEventListener('change', function () { cfg.show[c.dataset.show] = c.checked; save(); applyShow(); }); });
  }
  // Verschieben: Kacheln, Geraete und ganze Kaesten per Ziehen umordnen (nur im Anordnen-Modus), gespeichert in diesem Add-On
  function sortable(box, sel, o) {
    var dragEl = null;
    box.addEventListener('dragstart', function (e) {
      var t = e.target.closest ? e.target.closest(sel) : null; if (!t || t.parentNode !== box) return;
      if (o.skipInner && e.target.closest(o.skipInner) !== null && e.target.closest(o.skipInner) !== t) return;
      if (!arranging()) { e.preventDefault(); return; }
      dragEl = t; t.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', 'x'); } catch (x) { /* egal */ }
    });
    box.addEventListener('dragover', function (e) {
      if (!dragEl) return; e.preventDefault(); var t = e.target.closest(sel); if (!t || t === dragEl || t.parentNode !== box) return;
      var r = t.getBoundingClientRect(), after = o.vertical ? (e.clientY - r.top) > r.height / 2 : (e.clientX - r.left) > r.width / 2;
      var ref = after ? t.nextSibling : t; if (ref !== dragEl) box.insertBefore(dragEl, ref);
    });
    box.addEventListener('drop', function (e) { if (dragEl) e.preventDefault(); });
    box.addEventListener('dragend', function () {
      if (!dragEl) return; dragEl.classList.remove('drag'); dragEl = null;
      var ids = Array.prototype.filter.call(box.children, function (c) { return c.matches(sel); }).map(function (c) { return c.dataset.k; }); o.done(ids);
    });
  }
  function reorder(arr, ids, key) { var m = {}; arr.forEach(function (x) { m[key(x)] = x; }); var out = []; ids.forEach(function (id) { if (m[id]) { out.push(m[id]); delete m[id]; } }); arr.forEach(function (x) { if (m[key(x)]) out.push(x); }); return out; }
  var KEYS = ['ha', 'weather', 'events', 'servers'];
  function orderList() { var seen = {}; return (cfg.order || []).concat(KEYS).filter(function (k) { return KEYS.indexOf(k) >= 0 && !seen[k] && (seen[k] = true); }); }
  function dockOf(k) { var d = cfg.dock && cfg.dock[k]; return DOCKS[d] ? d : 'bottom'; }
  function applyOrder() { orderList().forEach(function (k) { var c = $('c-' + k); if (c) { c.dataset.k = k; DOCKS[dockOf(k)].appendChild(c); } }); }
  function dockAt(x, y) { for (var n in DOCKS) { var r = DOCKS[n].getBoundingClientRect(); if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return n; } return ''; }
  function dropInto(k, name, x, y) {
    var ord = orderList().filter(function (z) { return z !== k; }), before = null;
    Array.prototype.some.call(DOCKS[name].children, function (e) { if (e.dataset.k === k) return false; var r = e.getBoundingClientRect(); if (y < r.bottom && (name !== 'top' && name !== 'bottom' || x < (r.left + r.right) / 2)) { before = e.dataset.k; return true; } return false; });
    cfg.dock = cfg.dock || {}; cfg.dock[k] = name; if (cfg.off) delete cfg.off[k];
    if (before) ord.splice(ord.indexOf(before), 0, k); else { var last = null; ord.forEach(function (z) { if (dockOf(z) === name) last = z; }); if (last) ord.splice(ord.indexOf(last) + 1, 0, k); else ord.push(k); }
    cfg.order = ord; save(); applyOrder(); applyOffsets();
  }
  var SEC = { ha: 's-ha', weather: 's-weather', events: 's-events', servers: 's-servers' };
  function isSet(k) { return k === 'ha' ? cfg.items.length > 0 : k === 'weather' ? !!cfg.weather : k === 'events' ? (cfg.events.length > 0 || (cfg.cals || []).length > 0) : cfg.servers.length > 0; }
  function syncMenu() { document.querySelectorAll('#wmenu input[data-w]').forEach(function (i) { var k = i.dataset.w, ok = isSet(k); i.checked = ok && cfg.show[k] !== false; i.parentNode.querySelector('em').textContent = ok ? '' : 'noch nicht eingerichtet'; }); }
  function applyOffsets() { var w = document.documentElement.clientWidth || 1; ['ha', 'weather', 'events', 'servers'].forEach(function (k) { var c = $('c-' + k), o = cfg.off && cfg.off[k]; if (c) c.style.transform = o ? 'translate(' + Math.round(o[0] * w) + 'px,' + Math.round(o[1]) + 'px)' : ''; }); }
  function setArrange(on) {
    document.body.classList.toggle('arrange', on); $('hbar').hidden = !on;
    document.querySelectorAll('#ha .htile, .srv').forEach(function (t) { t.draggable = on; });
  }
  function initSort() {
    sortable($('ha'), '.htile', { done: function (ids) { cfg.items = reorder(cfg.items, ids, function (x) { return x.id; }); save(); renderHa(); setArrange(true); } });
    sortable($('servers'), '.srv', { vertical: true, done: function (ids) { cfg.servers = ids.map(function (i) { return cfg.servers[+i]; }).filter(Boolean).concat(cfg.servers.filter(function (s, i) { return ids.indexOf(String(i)) < 0; })); save(); renderServers(); setArrange(true); } });
    // Kaesten frei verschieben: per Zeiger ziehen, Versatz (Bruchteil der Breite / Pixel) wird gemerkt
    document.addEventListener('pointerdown', function (e) {
      if (!arranging() || e.button !== 0 || e.target.closest('.htile, .srv, button, a, input')) return;
      var c = e.target.closest('.card'); if (!c) return; e.preventDefault();
      var k = c.dataset.k, o = (cfg.off && cfg.off[k]) || [0, 0], w = document.documentElement.clientWidth || 1, sx = e.clientX, sy = e.clientY;
      c.setPointerCapture(e.pointerId); c.classList.add('drag'); c.style.zIndex = 5;
      function mv(ev) { cfg.off = cfg.off || {}; cfg.off[k] = [o[0] + (ev.clientX - sx) / w, o[1] + (ev.clientY - sy)]; applyOffsets(); var h = dockAt(ev.clientX, ev.clientY); for (var n in DOCKS) DOCKS[n].classList.toggle('hot', n === h && n !== dockOf(k)); }
      function up(ev) { c.removeEventListener('pointermove', mv); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up); c.classList.remove('drag'); c.style.zIndex = ''; var h = ev && ev.type === 'pointerup' ? dockAt(ev.clientX, ev.clientY) : ''; for (var n in DOCKS) DOCKS[n].classList.remove('hot'); if (h && h !== dockOf(k)) dropInto(k, h, ev.clientX, ev.clientY); else save(); }
      c.addEventListener('pointermove', mv); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    });
    window.addEventListener('resize', applyOffsets);
    $('arrange').addEventListener('click', function () { setArrange(false); });
  }
  function applyShow() { applyOffsets(); syncMenu(); renderHa(); renderWeather(); renderEvents(); renderServers(); }

  (async function () {
    await load(); bind(); initSort(); applyOrder(); applyShow();
    setInterval(refreshHa, 15000); setInterval(syncCfg, 4000); setInterval(checkServers, 45000); setInterval(renderEvents, 300000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { refreshHa(); checkServers(); } });
  })();
})();
