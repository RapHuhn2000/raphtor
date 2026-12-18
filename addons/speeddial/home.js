(function () {
  'use strict';
  var grid = document.getElementById('grid'); if (!grid || !window.raphtor) return;
  var home = document.createElement('section'); home.id = 'home'; home.innerHTML = "<div id=\"hbar\" hidden><span id=\"arrhint\">Ziehe die Kästen auf das Schachbrett: Sie rasten im Feld ein und bleiben dort. Ecke unten rechts: Größe ändern. A− / A+: Größe der Kacheln im Kasten. Über deinen Kacheln ist kein Platz.</span><button id=\"arrange\" type=\"button\">✓ Fertig</button><button id=\"hreset\" type=\"button\">Zurücksetzen</button></div><div id=\"board\">\n        <section class=\"card\" id=\"c-ha\"><h2>Zuhause</h2><div id=\"ha\" class=\"tiles ha\"></div><p id=\"hamsg\" class=\"muted\"></p></section>\n    <section class=\"card\" id=\"c-weather\"><h2>Wetter</h2><div id=\"weather\"></div></section>\n    <section class=\"card\" id=\"c-events\"><h2>Nächste Termine</h2><div id=\"events\"></div></section>\n    <section class=\"card\" id=\"c-servers\"><h2>Geräte im Heimnetz</h2><div id=\"servers\"></div></section>\n    <section class=\"card\" id=\"c-pihole\"><h2>Pi-hole</h2><div id=\"pihole\" class=\"tiles ph\"></div><p id=\"phmsg\" class=\"muted\"></p></section>\n    <section class=\"card\" id=\"c-claude\" hidden><div class=\"cbar\"><button type=\"button\" id=\"claudebtn\" title=\"Verbindet Raphtor mit Claude und öffnet Claude\">✨ Claude öffnen und verbinden</button><button type=\"button\" id=\"claudecont\" title=\"Letzte Claude-Sitzung fortsetzen\">↻</button></div><div id=\"claudemsg\" role=\"status\"></div></section>\n  </div>";
  grid.parentNode.insertBefore(home, grid);
  // Schachbrett: freie Ebene ueber der Seite, die Kaesten stehen auf Feldern (Spalte von der Mitte aus, Reihe von oben)
  var layer = document.createElement('div'); layer.id = 'free'; document.body.appendChild(layer);
  ['ha', 'weather', 'events', 'servers', 'pihole', 'claude'].forEach(function (k) { var c = document.getElementById('c-' + k); if (c) { c.dataset.k = k; layer.appendChild(c); } });
  var oldBoard = document.getElementById('board'); if (oldBoard) oldBoard.remove();
  var holder = document.createElement('div'); holder.innerHTML = "<dialog id=\"dlg\" class=\"homedlg\"><div class=\"dlg-in\">\n    <div class=\"hrow\"><h1>Zuhause einrichten</h1><span class=\"hsp\"></span><button id=\"hclose\" type=\"button\">Fertig</button></div>\n    <p class=\"muted\">Klapp die Teile auf, die du nutzen willst. Alles wird sofort gespeichert und nur auf diesem Computer abgelegt.</p>\n\n    <details id=\"s-ha\"><summary>🏠 Home Assistant</summary>\n      <div class=\"box\">\n        <p class=\"muted\">So verbindest du Home Assistant: 1) Öffne Home Assistant, klick unten links auf deinen Namen. 2) Reiter „Sicherheit“, ganz unten „Langlebige Zugriffstoken“, „Token erstellen“. 3) Das Token hier einfügen. Als Adresse nimmst du im Heimnetz zum Beispiel http://homeassistant.local:8123 oder die IP-Adresse. Für unterwegs trägst du deine Nabu-Casa-Adresse ein (https://…ui.nabu.casa, steht in Home Assistant unter Einstellungen, Home Assistant Cloud). Das Token ist dasselbe.</p>\n        <label>Adresse <input id=\"hurl\" placeholder=\"http://homeassistant.local:8123 oder https://xxxx.ui.nabu.casa\" autocomplete=\"off\"></label>\n        <label>Token <input id=\"htok\" type=\"password\" placeholder=\"langes Zugriffstoken\" autocomplete=\"off\"></label>\n        <div class=\"hrow\"><button id=\"htest\" type=\"button\" class=\"primary\">Verbindung testen</button><span id=\"hres\" class=\"muted\"></span></div>\n        <h3>Geräte auf der Startseite</h3>\n        <div class=\"hrow\"><button id=\"hload\" type=\"button\">Geräte aus Home Assistant laden</button><input id=\"hfilter\" placeholder=\"filtern …\" autocomplete=\"off\"><span id=\"hcount\" class=\"muted\"></span></div>\n        <div id=\"hlist\" class=\"pick\"></div>\n        <p class=\"muted sm\">Es gibt Lichter, Schalter, Szenen, Skripte, Rollläden, Ventilatoren und Sensoren. Schlösser und Alarmanlagen sind bewusst nicht dabei.</p>\n        <div class=\"hrow\"><label class=\"grow\">Oder Entity-ID eintippen <input id=\"hman\" placeholder=\"light.wohnzimmer\" autocomplete=\"off\"></label><button id=\"hadd\" type=\"button\">Hinzufügen</button></div>\n        <div id=\"hchosen\" class=\"chips\"></div>\n      </div>\n    </details>\n\n    <details id=\"s-weather\"><summary>🌤 Wetter</summary>\n      <div class=\"box\">\n        <div class=\"hrow\"><label class=\"grow\">Ort <input id=\"wq\" placeholder=\"z. B. Dresden\" autocomplete=\"off\"></label><button id=\"wsearch\" type=\"button\" class=\"primary\">Suchen</button></div>\n        <div id=\"wres\" class=\"pick\"></div><p id=\"wcur\" class=\"muted\"></p>\n        <p class=\"muted sm\">Das Wetter kommt von open-meteo.com. Dorthin geht nur der Ortsname bzw. die Koordinaten.</p>\n      </div>\n    </details>\n\n    <details id=\"s-events\"><summary>📅 Termine</summary>\n      <div class=\"box\">\n        <div class=\"hrow\"><label class=\"grow\">Titel <input id=\"et\" maxlength=\"60\" placeholder=\"Zahnarzt\" autocomplete=\"off\"></label><label>Wann <input id=\"ed\" type=\"datetime-local\"></label><button id=\"eadd\" type=\"button\" class=\"primary\">Hinzufügen</button></div>\n        <div id=\"elist\" class=\"chips\"></div>\n        <h3>Kalender aus Home Assistant</h3>\n        <div class=\"hrow\"><button id=\"cload\" type=\"button\">Kalender laden</button></div><div id=\"clist\" class=\"pick\"></div>\n        <p class=\"muted sm\">Wiederkehrende Termine am besten über einen Home-Assistant-Kalender eintragen, der rechnet sie richtig aus.</p>\n      </div>\n    </details>\n\n    <details id=\"s-servers\"><summary>🖥 Geräte im Heimnetz</summary>\n      <div class=\"box\">\n        <p class=\"muted\">Zeigt, ob ein Gerät oder Dienst gerade antwortet (grün) oder nicht (rot), samt Antwortzeit. Geprüft wird eine Webadresse, zum Beispiel dein Router, Pi-hole, NAS oder Server.</p>\n        <div class=\"hrow\"><label class=\"grow\">Name <input id=\"sn\" maxlength=\"30\" placeholder=\"Pi-hole\" autocomplete=\"off\"></label><label class=\"grow\">Adresse <input id=\"su\" placeholder=\"http://192.168.1.2\" autocomplete=\"off\"></label><button id=\"sadd\" type=\"button\" class=\"primary\">Hinzufügen</button></div>\n        <div id=\"slist\" class=\"chips\"></div>\n      </div>\n    </details>\n\n    \n    <details id=\"s-pihole\"><summary>🛡 Pi-hole</summary>\n      <div class=\"box\">\n        <p class=\"muted\">Zeigt Werte deines Pi-holes als Kacheln auf der Startseite. Du legst selbst fest, welche Kacheln es gibt, wie sie heißen und aussehen. Das Passwort wird nur auf diesem Computer in diesem Add-on gespeichert und nur an deinen Pi-hole im Heimnetz geschickt.</p>\n        <label>Adresse <input id=\"phurl\" placeholder=\"http://192.168.1.2 oder http://pi.hole\" autocomplete=\"off\"></label>\n        <label>Passwort (leer lassen, wenn keins gesetzt ist) <input id=\"phpw\" type=\"password\" autocomplete=\"off\"></label>\n        <div class=\"hrow\"><button id=\"phtest\" type=\"button\" class=\"primary\">Verbindung testen</button><button id=\"phstd\" type=\"button\">Standard-Kacheln hinzufügen</button><span id=\"phres\" class=\"muted\"></span></div>\n        <label class=\"chk\"><input type=\"checkbox\" id=\"phfullchk\"> Komplettübersicht im Kasten zeigen (Verlauf der letzten 24 Stunden und Top-Listen)</label>\n        <h3>Kachel erstellen oder ändern</h3>\n        <div class=\"hrow\"><label class=\"grow\">Name <input id=\"phn\" maxlength=\"24\" placeholder=\"Geblockt\" autocomplete=\"off\"></label><label>Symbol <input id=\"phi\" maxlength=\"4\" placeholder=\"🛑\" style=\"width:64px\" autocomplete=\"off\"></label><label>Farbe <input id=\"phc\" type=\"color\" value=\"#7c5cff\"></label></div>\n        <label>Was soll die Kachel zeigen? <select id=\"phs\"><option value=\"total\">Anfragen heute</option><option value=\"blocked\">Geblockte Anfragen</option><option value=\"pct\">Anteil geblockt (%)</option><option value=\"listed\">Domains auf der Blockliste</option><option value=\"clients\">Aktive Geräte</option><option value=\"toggle\">Blocker pausieren / aktivieren (Schalter)</option><option value=\"custom\">Eigener Wert aus der Pi-hole-Schnittstelle …</option></select></label>\n        <div id=\"phcust\" hidden>\n          <div class=\"hrow\"><label class=\"grow\">Pfad <input id=\"phpath\" placeholder=\"/api/stats/summary\" autocomplete=\"off\"></label><label class=\"grow\">Wert darin <input id=\"phj\" placeholder=\"queries.unique_domains\" autocomplete=\"off\"></label><label>Einheit <input id=\"phu\" maxlength=\"8\" style=\"width:70px\" autocomplete=\"off\"></label></div>\n          <p class=\"muted sm\">Für Fortgeschrittene: Es wird nur gelesen (GET). Mit dem Punkt gehst du in die Antwort hinein, zum Beispiel queries.total beim Pfad /api/stats/summary (Pi-hole 6).</p>\n        </div>\n        <div class=\"hrow\"><button id=\"phsave\" type=\"button\" class=\"primary\">Kachel hinzufügen</button><button id=\"phnew\" type=\"button\">Neu</button></div>\n        <div id=\"phlist\"></div>\n      </div>\n    </details>\n\n    <details id=\"s-show\"><summary>👁 Was angezeigt wird</summary>\n      <div class=\"box\">\n        <label class=\"chk\"><input type=\"checkbox\" data-show=\"ha\"> Zuhause</label>\n        <label class=\"chk\"><input type=\"checkbox\" data-show=\"weather\"> Wetter</label><label class=\"chk\"><input type=\"checkbox\" data-show=\"events\"> Termine</label><label class=\"chk\"><input type=\"checkbox\" data-show=\"servers\"> Geräte im Heimnetz</label><label class=\"chk\"><input type=\"checkbox\" data-show=\"pihole\"> Pi-hole</label>\n      </div>\n    </details>\n  </div></dialog>"; document.body.appendChild(holder.firstChild);
  var $ = function (id) { return document.getElementById(id); };
  var DEF = { ha: { url: '', token: '' }, items: [], cals: [], weather: null, servers: [], events: [], pos: {}, size: {}, tsz: {}, pihole: { url: '', pw: '', tiles: [], full: false }, show: { ha: true, weather: true, events: true, servers: true, pihole: true } };
  var cfg = JSON.parse(JSON.stringify(DEF)), states = null, saveT = 0;
  var DOM_ICON = { light: '💡', switch: '🔌', scene: '🎬', script: '▶️', input_boolean: '🔘', cover: '🪟', fan: '🌀', automation: '⚙️', button: '🔔', input_button: '🔔', sensor: '📊', binary_sensor: '◉', climate: '🌡️', calendar: '📅' };
  var ACT = { light: 'homeassistant/toggle', switch: 'homeassistant/toggle', input_boolean: 'homeassistant/toggle', fan: 'homeassistant/toggle', automation: 'homeassistant/toggle', cover: 'cover/toggle', scene: 'scene/turn_on', script: 'script/turn_on', button: 'button/press', input_button: 'input_button/press' };
  var PICKABLE = Object.keys(DOM_ICON).filter(function (d) { return d !== 'calendar'; });
  var clean = function (e) { return String((e && e.message) || e || 'Unbekannter Fehler').replace(/^Error invoking remote method '[^']*': /, '').replace(/^Error: /, ''); };
  var el = function (tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  var lastStored = '';
  async function load() { try { var c = await raphtor.storage.get('home'); lastStored = JSON.stringify(c); if (c) { cfg = Object.assign(JSON.parse(JSON.stringify(DEF)), c); cfg.ha = Object.assign({}, DEF.ha, c.ha || {}); cfg.show = Object.assign({}, DEF.show, c.show || {}); cfg.pihole = Object.assign({}, DEF.pihole, c.pihole || {}); if (!Array.isArray(cfg.pihole.tiles)) cfg.pihole.tiles = []; if (!cfg.pos || typeof cfg.pos !== 'object') cfg.pos = {}; if (!cfg.size || typeof cfg.size !== 'object') cfg.size = {}; if (!cfg.tsz || typeof cfg.tsz !== 'object') cfg.tsz = {}; } } catch (e) { /* Standard */ } }
  function save() { clearTimeout(saveT); saveT = setTimeout(function () { lastStored = JSON.stringify(cfg); raphtor.storage.set('home', cfg).catch(function () {}); }, 200); }
  // Aenderungen von aussen (z. B. durch die Claude-Verbindung) uebernehmen, solange nichts bearbeitet wird
  async function syncCfg() { try { if ($('dlg').open || arranging() || document.hidden) return; var c = await raphtor.storage.get('home'); if (c && JSON.stringify(c) !== lastStored) { await load(); applyShow(); } } catch (e) { /* naechstes Mal */ } }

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

  // ---------- Pi-hole: eigene Kacheln (nur Lesen, ausser dem Blocker-Schalter)
  var PHS = { total: ['Anfragen heute', '📨'], blocked: ['Geblockt', '🛑'], pct: ['Anteil geblockt', '📊'], listed: ['Blockliste', '📋'], clients: ['Aktive Geräte', '💻'], toggle: ['Blocker', '🛡'], custom: ['Eigener Wert', '🔧'] };
  var PH = { sid: '', ver: 0, blocking: null, stats: null }, phTiles = {}, phNf = new Intl.NumberFormat('de-DE');
  function phBase() { var u = String(cfg.pihole.url || '').trim().replace(/\/+$/, '').replace(/\/admin$/i, ''); if (!u) return ''; if (!/^https?:\/\//i.test(u)) u = 'http://' + u; return u; }
  async function phReq(path, o) {
    o = o || {}; var h = {}; if (PH.ver === 6 && PH.sid) h.sid = PH.sid; if (o.json) h['Content-Type'] = 'application/json';
    var r = await raphtor.lan.fetch(phBase() + path, { method: o.method || 'GET', headers: h, body: o.json ? JSON.stringify(o.json) : undefined });
    var j = null; try { j = JSON.parse(r.text); } catch (e) { /* kein JSON */ } return { status: r.status, json: j };
  }
  var phFail = 0, phFailMsg = '', phTooMany = function (r) { return r.status === 429 || !!(r.json && r.json.error && /seats|rate/i.test(String(r.json.error.key || r.json.error.message || ''))); };
  async function phLogin() {
    PH.ver = 0; PH.sid = '';
    // gemerkte Sitzung (auch von anderen Tabs) weiterverwenden: der Pi-hole hat nur wenige Sitzungsplaetze
    try { var c = await raphtor.storage.get('phsess'); if (c && c.sid && c.url === phBase() && Date.now() - c.t < 270000) { PH.ver = 6; PH.sid = c.sid; var v = await phReq('/api/auth'); if (v.json && v.json.session && v.json.session.valid) { raphtor.storage.set('phsess', { sid: c.sid, url: c.url, t: Date.now() }).catch(function () {}); return; } PH.ver = 0; PH.sid = ''; } } catch (e) { PH.ver = 0; PH.sid = ''; }
    if (Date.now() - phFail < 60000 && phFailMsg) throw new Error(phFailMsg);
    var r = await phReq('/api/auth', { method: 'POST', json: { password: cfg.pihole.pw || '' } });
    if (phTooMany(r)) { phFail = Date.now(); phFailMsg = 'Der Pi-hole hat gerade alle Sitzungsplätze belegt oder zu viele Anmeldeversuche erhalten. Warte etwa 5 Minuten (alte Sitzungen laufen ab) oder starte den Pi-hole neu.'; throw new Error(phFailMsg); }
    if (r.json && r.json.session) { PH.ver = 6; if (!r.json.session.valid) throw new Error('Das Pi-hole-Passwort stimmt nicht.'); PH.sid = r.json.session.sid || ''; phFail = 0; raphtor.storage.set('phsess', { sid: PH.sid, url: phBase(), t: Date.now() }).catch(function () {}); return; }
    if (r.status === 401 || r.status === 403) { PH.ver = 6; throw new Error('Das Pi-hole-Passwort stimmt nicht.'); }
    PH.ver = 5; var t = await phReq('/admin/api.php?summaryRaw'); if (!t.json || t.json.dns_queries_today === undefined) throw new Error('Das ist kein Pi-hole oder die Adresse stimmt nicht.');
  }
  async function phStats() {
    if (!PH.ver) await phLogin();
    if (PH.ver === 6) {
      var s = await phReq('/api/stats/summary'); if (s.status === 401) { await phLogin(); s = await phReq('/api/stats/summary'); }
      if (!s.json || !s.json.queries) throw new Error('Unerwartete Antwort vom Pi-hole.');
      var b = await phReq('/api/dns/blocking'), q = s.json.queries;
      return { total: q.total, blocked: q.blocked, pct: q.percent_blocked, listed: (s.json.gravity || {}).domains_being_blocked, clients: (s.json.clients || {}).active, blocking: !!(b.json && b.json.blocking === 'enabled') };
    }
    var a = await phReq('/admin/api.php?summaryRaw'); if (!a.json) throw new Error('Keine Antwort vom Pi-hole.');
    return { total: a.json.dns_queries_today, blocked: a.json.ads_blocked_today, pct: a.json.ads_percentage_today, listed: a.json.domains_being_blocked, clients: a.json.unique_clients, blocking: a.json.status === 'enabled' };
  }
  function phErr(e) {
    var m = clean(e); if (/Heimnetz/.test(m)) return 'Diese Adresse liegt nicht im Heimnetz. Erlaubt sind nur Geräte wie 192.168.x.x oder pi.hole.';
    if (/nicht gefunden/.test(m)) return 'Die Pi-hole-Adresse wurde nicht gefunden.'; if (/fetch failed|Zeitüberschreitung|timeout|aborted/i.test(m)) return 'Keine Verbindung zum Pi-hole. (Bei https mit eigenem Zertifikat bitte http:// nutzen.)'; return m;
  }
  function phFmt(v, unit) { if (v == null || v === '') return '–'; if (typeof v === 'number') v = (Math.abs(v) >= 100 ? phNf.format(Math.round(v)) : phNf.format(Math.round(v * 10) / 10)); else if (typeof v === 'object') return '–'; return String(v).slice(0, 24) + (unit ? ' ' + unit : ''); }
  function jget(o, path) { String(path || '').split('.').filter(Boolean).forEach(function (k) { o = o == null ? undefined : o[k]; }); return o; }
  function renderPihole() {
    var box = $('pihole'); box.textContent = ''; phTiles = {};
    var shown = cfg.show.pihole !== false && (cfg.pihole.tiles.length > 0 || cfg.pihole.full) && !!phBase(); $('c-pihole').hidden = !shown; renderPhFull(); if (!shown) return;
    cfg.pihole.tiles.forEach(function (t) {
      var b = el('button', 'htile'); b.type = 'button'; b.dataset.k = t.id; b.title = t.name; if (t.color) b.style.setProperty('--tc', t.color);
      b.appendChild(el('span', 'ic', t.icon || (PHS[t.src] || ['', '•'])[1])); b.appendChild(el('span', 'nm', t.name)); var st = el('span', 'st', '…'); b.appendChild(st);
      if (t.src !== 'toggle') b.classList.add('sensor');
      b.addEventListener('click', async function () {
        if (arranging() || t.src !== 'toggle') return; b.classList.add('bad');
        try { if (PH.ver === 6) await phReq('/api/dns/blocking', { method: 'POST', json: PH.blocking ? { blocking: false, timer: 300 } : { blocking: true } }); else await phReq(PH.blocking ? '/admin/api.php?disable=300&auth=' + encodeURIComponent(cfg.pihole.pw || '') : '/admin/api.php?enable&auth=' + encodeURIComponent(cfg.pihole.pw || '')); setTimeout(refreshPihole, 500); } catch (e) { $('phmsg').textContent = phErr(e); b.classList.remove('bad'); }
      });
      box.appendChild(b); phTiles[t.id] = { b: b, st: st };
    });
    refreshPihole();
  }
  // Komplettuebersicht: Verlauf der letzten 24 Stunden und Top-Listen, waechst mit der Groesse des Kastens
  var phFull = null;
  function renderPhFull() {
    var on = cfg.pihole.full && !!phBase() && cfg.show.pihole !== false, box = $('phfull');
    if (!on) { if (box) box.hidden = true; return; }
    if (!box) { box = el('div'); box.id = 'phfull'; box.innerHTML = '<canvas id="phcv"></canvas><div class="phl"><div><h3>Häufig geblockt</h3><div id="pl-b"></div></div><div><h3>Häufig angefragt</h3><div id="pl-p"></div></div><div><h3>Aktivste Geräte</h3><div id="pl-c"></div></div></div>'; $('c-pihole').insertBefore(box, $('phmsg')); }
    box.hidden = false; drawPhFull();
  }
  function phList(id, rows, color) {
    var e = $(id); if (!e) return; e.textContent = ''; if (!rows || !rows.length) { e.appendChild(el('div', 'muted sm', 'Keine Daten (ggf. fehlt das Passwort).')); return; }
    var max = Math.max.apply(null, rows.map(function (x) { return x[1]; })) || 1;
    rows.slice(0, 10).forEach(function (x) { var d = el('div', 'phi'), n = el('span', 'nm', x[0]); n.title = x[0]; var c = el('span', 'ct', phNf.format(x[1])), b = el('div', 'bar'), i = el('i'); i.style.width = Math.round(x[1] / max * 100) + '%'; i.style.background = color; b.appendChild(i); d.append(n, c, b); e.appendChild(d); });
  }
  function drawPhFull() {
    var cv = $('phcv'); if (!cv || !phFull) { if (cv) { var c0 = cv.getContext('2d'); c0.clearRect(0, 0, cv.width, cv.height); } return; }
    var rr = cv.getBoundingClientRect(), dpr = devicePixelRatio || 1; if (!rr.width) return; cv.width = rr.width * dpr; cv.height = rr.height * dpr;
    var c = cv.getContext('2d'); c.scale(dpr, dpr); var Wd = rr.width, H = rr.height, hist = phFull.hist || []; c.clearRect(0, 0, Wd, H);
    if (!hist.length) { c.fillStyle = '#9a96b8'; c.font = '12px sans-serif'; c.fillText('Noch keine Daten', 8, 18); return; }
    var max = Math.max.apply(null, hist.map(function (x) { return x.total; })) || 1, bw = Wd / hist.length;
    hist.forEach(function (x, i) { var h1 = (x.total - x.blocked) / max * (H - 6), h2 = x.blocked / max * (H - 6); c.fillStyle = '#7c5cff'; c.fillRect(i * bw + 0.5, H - h1, Math.max(1, bw - 1), h1); c.fillStyle = '#ffb454'; c.fillRect(i * bw + 0.5, H - h1 - h2, Math.max(1, bw - 1), h2); });
  }
  async function loadPhFull() {
    if (!PH.ver) await phLogin(); var out = { topB: [], topP: [], topC: [], hist: [] };
    if (PH.ver === 6) {
      var a = await phReq('/api/stats/top_domains?blocked=true&count=10'), b = await phReq('/api/stats/top_domains?count=10'), cc = await phReq('/api/stats/top_clients?count=10'), h = await phReq('/api/history');
      out.topB = ((a.json || {}).domains || []).map(function (d) { return [d.domain, d.count]; }); out.topP = ((b.json || {}).domains || []).map(function (d) { return [d.domain, d.count]; });
      out.topC = ((cc.json || {}).clients || []).map(function (x) { return [x.name || x.ip, x.count]; }); out.hist = ((h.json || {}).history || []).map(function (x) { return { total: x.total, blocked: x.blocked }; });
    } else {
      var tk = encodeURIComponent(cfg.pihole.pw || ''), it = await phReq('/admin/api.php?topItems=10&auth=' + tk), ot = await phReq('/admin/api.php?overTimeData10mins'), ti = it.json || {}, dom = ot.json ? ot.json.domains_over_time || {} : {}, ads = ot.json ? ot.json.ads_over_time || {} : {};
      out.topB = Object.keys(ti.top_ads || {}).map(function (k) { return [k, ti.top_ads[k]]; }); out.topP = Object.keys(ti.top_queries || {}).map(function (k) { return [k, ti.top_queries[k]]; });
      out.hist = Object.keys(dom).sort(function (x, y) { return x - y; }).map(function (k) { return { total: dom[k] + (ads[k] || 0), blocked: ads[k] || 0 }; });
    }
    return out;
  }
  var phBusy = false;
  async function refreshPihole() {
    if (phBusy || document.hidden || !phBase() || !(cfg.pihole.tiles.length || cfg.pihole.full)) return; phBusy = true; var msg = '';
    if (cfg.pihole.full) { try { phFull = await loadPhFull(); renderPhFull(); phList('pl-b', phFull.topB, '#ffb454'); phList('pl-p', phFull.topP, '#7c5cff'); phList('pl-c', phFull.topC, '#4ad0a0'); drawPhFull(); } catch (e) { msg = phErr(e); PH.ver = 0; } }
    try {
      var need = cfg.pihole.tiles.some(function (t) { return t.src !== 'custom'; }); PH.stats = null;
      if (need) { try { PH.stats = await phStats(); PH.blocking = PH.stats.blocking; } catch (e) { msg = phErr(e); PH.ver = 0; } }
      await Promise.all(cfg.pihole.tiles.map(async function (t) {
        var x = phTiles[t.id]; if (!x) return; var v = null;
        if (t.src === 'custom') {
          try { if (!PH.ver && !PH.stats) { try { await phLogin(); } catch (e) { /* ohne Anmeldung versuchen */ } } var rr = await phReq(String(t.path || '/')); if (rr.status === 401 && PH.ver === 6) { await phLogin(); rr = await phReq(String(t.path || '/')); } if (rr.status >= 400) throw new Error('Fehler ' + rr.status); v = phFmt(jget(rr.json, t.jpath), t.unit); x.b.classList.remove('bad'); } catch (e) { v = '?'; x.b.classList.add('bad'); msg = msg || ('„' + t.name + '“: ' + phErr(e)); }
          x.st.textContent = v; return;
        }
        if (!PH.stats) { x.st.textContent = '?'; x.b.classList.add('bad'); return; }
        x.b.classList.remove('bad');
        if (t.src === 'toggle') { x.st.textContent = PH.stats.blocking ? 'aktiv' : 'pausiert'; x.b.classList.toggle('on', PH.stats.blocking); }
        else x.st.textContent = t.src === 'pct' ? (Math.round((PH.stats.pct || 0) * 10) / 10).toString().replace('.', ',') + ' %' : phFmt(PH.stats[t.src]);
      }));
    } catch (e) { msg = phErr(e); }
    $('phmsg').textContent = msg; phBusy = false;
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
    
    $('phurl').value = cfg.pihole.url; $('phpw').value = cfg.pihole.pw; $('phfullchk').checked = !!cfg.pihole.full;
    var pl = $('phlist'); pl.textContent = ''; cfg.pihole.tiles.forEach(function (t, i) { var row = el('div', 'phrow'); row.appendChild(el('span', 'ic', t.icon || (PHS[t.src] || ['', '•'])[1])); row.appendChild(el('span', 'grow', t.name + ' · ' + (PHS[t.src] || ['?'])[0])); var e1 = el('button', '', 'Ändern'); e1.type = 'button'; e1.addEventListener('click', function () { phEdit(i); }); var e2 = el('button', '', '×'); e2.type = 'button'; e2.title = 'Entfernen'; e2.addEventListener('click', function () { cfg.pihole.tiles.splice(i, 1); save(); renderSetup(); renderPihole(); layout(); }); row.append(e1, e2); pl.appendChild(row); });
    document.querySelectorAll('input[data-show]').forEach(function (c) { c.checked = cfg.show[c.dataset.show] !== false; });
  }
  var phEditing = -1;
  function phEdit(i) { var t = i >= 0 ? cfg.pihole.tiles[i] : null; phEditing = i; $('phn').value = t ? t.name : ''; $('phi').value = t ? (t.icon || '') : ''; $('phc').value = t && t.color ? t.color : '#7c5cff'; $('phs').value = t ? t.src : 'total'; $('phpath').value = t ? (t.path || '') : ''; $('phj').value = t ? (t.jpath || '') : ''; $('phu').value = t ? (t.unit || '') : ''; $('phcust').hidden = $('phs').value !== 'custom'; $('phsave').textContent = t ? 'Änderung speichern' : 'Kachel hinzufügen'; $('phn').focus(); }
  function pickList(box, items, isSel, onPick) { box.textContent = ''; items.forEach(function (x) { var r = el('div', 'it' + (isSel(x) ? ' sel' : '')); r.appendChild(el('span', '', x.label)); r.appendChild(el('span', 'id', x.id)); r.addEventListener('click', function () { onPick(x); r.classList.toggle('sel', isSel(x)); }); box.appendChild(r); }); }
  async function loadStates() { if (!states) states = await ha('/api/states'); return states; }
  function haPickItems() { var f = $('hfilter').value.trim().toLowerCase(); var list = (states || []).filter(function (s) { return PICKABLE.indexOf(s.entity_id.split('.')[0]) >= 0; }).map(function (s) { return { id: s.entity_id, label: (DOM_ICON[s.entity_id.split('.')[0]] || '') + ' ' + ((s.attributes && s.attributes.friendly_name) || s.entity_id) }; }).filter(function (x) { return !f || (x.label + x.id).toLowerCase().indexOf(f) >= 0; }); list.sort(function (a, b) { return a.label.localeCompare(b.label, 'de'); }); return list.slice(0, 300); }
  function toggleItem(x) { var i = cfg.items.findIndex(function (it) { return it.id === x.id; }); if (i >= 0) cfg.items.splice(i, 1); else if (cfg.items.length < 40) cfg.items.push({ id: x.id, name: x.label.replace(/^\S+\s/, '') }); save(); renderSetup(); renderHa(); }

  function bind() {
    $('hset').addEventListener('click', function () { $('setdlg').close(); renderSetup(); $('dlg').showModal(); }); $('harr').addEventListener('click', function () { $('setdlg').close(); setArrange(true); }); $('hreset').addEventListener('click', function () { cfg.pos = {}; cfg.size = {}; cfg.tsz = {}; save(); layout(); }); $('hclose').addEventListener('click', function () { $('dlg').close(); });
    document.querySelectorAll('#wmenu input[data-w]').forEach(function (i) { i.addEventListener('change', function () { var k = i.dataset.w; if (i.checked) { cfg.show[k] = true; save(); if (!isSet(k)) { $('setdlg').close(); renderSetup(); openSetup(SEC[k]); return; } } else { cfg.show[k] = false; save(); } applyShow(); renderSetup(); }); });
    $('phurl').addEventListener('input', function () { cfg.pihole.url = $('phurl').value; PH.ver = 0; save(); }); $('phpw').addEventListener('input', function () { cfg.pihole.pw = $('phpw').value; PH.ver = 0; save(); });
    $('phtest').addEventListener('click', async function () { $('phres').textContent = 'Prüfe …'; PH.ver = 0; try { var st = await phStats(); $('phres').textContent = 'Verbunden: Pi-hole ' + PH.ver + ', ' + phNf.format(st.total || 0) + ' Anfragen heute.'; } catch (e) { $('phres').textContent = phErr(e); } });
    $('phnew').addEventListener('click', function () { phEdit(-1); });
    $('phfullchk').addEventListener('change', function () { cfg.pihole.full = $('phfullchk').checked; cfg.show.pihole = true; save(); renderPihole(); layout(); });
    $('phs').addEventListener('change', function () { $('phcust').hidden = $('phs').value !== 'custom'; if ($('phs').value !== 'custom' && !$('phn').value) $('phn').value = PHS[$('phs').value][0]; });
    $('phsave').addEventListener('click', function () {
      var src = $('phs').value, name = $('phn').value.trim() || PHS[src][0], path = $('phpath').value.trim();
      if (src === 'custom' && !/^\/[\w\-./?=&%:,]*$/.test(path)) { $('phres').textContent = 'Der Pfad muss mit / beginnen, zum Beispiel /api/stats/summary.'; return; }
      var t = { id: phEditing >= 0 ? cfg.pihole.tiles[phEditing].id : 'p' + Date.now().toString(36), name: name.slice(0, 24), icon: $('phi').value.trim().slice(0, 4), color: $('phc').value, src: src };
      if (src === 'custom') { t.path = path.slice(0, 200); t.jpath = $('phj').value.trim().slice(0, 120); t.unit = $('phu').value.trim().slice(0, 8); }
      if (phEditing >= 0) cfg.pihole.tiles[phEditing] = t; else if (cfg.pihole.tiles.length < 24) cfg.pihole.tiles.push(t);
      cfg.show.pihole = true; save(); phEdit(-1); renderSetup(); renderPihole(); layout(); $('phres').textContent = 'Gespeichert.';
    });
    $('phstd').addEventListener('click', function () { ['total', 'blocked', 'pct', 'toggle'].forEach(function (k) { if (!cfg.pihole.tiles.some(function (t) { return t.src === k; })) cfg.pihole.tiles.push({ id: 'p' + k, name: PHS[k][0], icon: '', color: '', src: k }); }); cfg.show.pihole = true; save(); renderSetup(); renderPihole(); layout(); });
    // Neben jedem Widget im Menue: Zahnrad, das die Einstellungen dieses Widgets oeffnet (auch wenn es schon eingerichtet ist)
    document.querySelectorAll('#wmenu input[data-w]').forEach(function (i) {
      var lab = i.closest('label'), k = i.dataset.w, b = el('button', 'wset', '⚙'); b.type = 'button'; b.title = 'Einstellungen öffnen';
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); $('setdlg').close(); renderSetup(); openSetup(SEC[k]); }); lab.appendChild(b);
    });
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
  var KEYS = ['ha', 'weather', 'events', 'servers', 'pihole', 'claude'];
  var SEC = { ha: 's-ha', weather: 's-weather', events: 's-events', servers: 's-servers', pihole: 's-pihole' };
  function isSet(k) { return k === 'ha' ? cfg.items.length > 0 : k === 'weather' ? !!cfg.weather : k === 'events' ? (cfg.events.length > 0 || (cfg.cals || []).length > 0) : k === 'pihole' ? ((cfg.pihole.tiles.length > 0 || cfg.pihole.full) && !!cfg.pihole.url) : cfg.servers.length > 0; }
  function syncMenu() { document.querySelectorAll('#wmenu input[data-w]').forEach(function (i) { var k = i.dataset.w, ok = isSet(k); i.checked = ok && cfg.show[k] !== false; i.parentNode.querySelector('em').textContent = ok ? '' : 'noch nicht eingerichtet'; }); }
  // ---------- Schachbrett
  var CELL = 40, WIDTH = { ha: 14, weather: 11, events: 11, servers: 9, pihole: 12, claude: 8 }, hold = null;
  var W = function () { return document.documentElement.clientWidth || 1; };
  var pageRect = function (e) { var r = e.getBoundingClientRect(); return { l: r.left + scrollX, t: r.top + scrollY, r: r.right + scrollX, b: r.bottom + scrollY }; };
  function union(list) { var u = null; list.forEach(function (e) { if (!e || e.hidden || !e.offsetParent && e.tagName !== 'BODY') return; var q = pageRect(e); if (q.r - q.l <= 0) return; u = u ? { l: Math.min(u.l, q.l), t: Math.min(u.t, q.t), r: Math.max(u.r, q.r), b: Math.max(u.b, q.b) } : q; }); return u; }
  // Bereiche, auf denen kein Kasten stehen darf: Gruppen-Leiste, Uhr, Suche, Kacheln, Seitenpunkte
  function blocks() {
    var out = [], g = $('groups'), tiles = Array.prototype.slice.call(document.querySelectorAll('#grid .tile')), pg = $('pages');
    [union(Array.prototype.slice.call(g.children)), union([$('gear')]), union([$('clock')]), union([$('search')]), union(tiles.concat(pg ? [pg] : []))].forEach(function (u) { if (u) out.push(u); });
    return out;
  }
  var hit = function (a, b) { return a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t; };
  function sizeOf(k) { var c = $('c-' + k), sv = cfg.size[k] || [], cw = Math.max(5, Math.min(34, sv[0] || WIDTH[k] || 10)), mr = sv[1] || 0; return { cw: cw, w: cw * CELL - 8, mr: mr, rows: Math.max(1, mr, Math.ceil(((c ? c.offsetHeight : 80) + 8) / CELL)) }; }
  function rectAt(k, col, row, sz) { var l = W() / 2 + col * CELL; return { l: l, t: row * CELL, r: l + sz.w, b: row * CELL + sz.rows * CELL - 8 }; }
  function clampCol(col, sz) { var max = Math.floor(W() / 2 / CELL) - sz.cw, min = -Math.floor(W() / 2 / CELL); return Math.max(min, Math.min(Math.max(min, max), col)); }
  function placedRects(except) { var o = []; KEYS.forEach(function (k) { if (k === except) return; var c = $('c-' + k); if (!c || c.hidden || !c.offsetParent) return; var q = pageRect(c); o.push(q); }); return o; }
  function isFree(k, col, row, sz) { var q = rectAt(k, col, row, sz), pad = 6, bq = { l: q.l - pad, t: q.t - pad, r: q.r + pad, b: q.b + pad }; return !blocks().concat(placedRects(k)).some(function (x) { return hit(bq, x); }); }
  function nearestFree(k, col, row, sz) {
    col = clampCol(col, sz); row = Math.max(0, row); if (isFree(k, col, row, sz)) return [col, row];
    var cand = []; for (var dx = -30; dx <= 30; dx++) for (var dy = -30; dy <= 30; dy++) cand.push([dx, dy]);
    cand.sort(function (p, q) { return (p[0] * p[0] + p[1] * p[1]) - (q[0] * q[0] + q[1] * q[1]); });
    for (var i = 0; i < cand.length; i++) { var c2 = clampCol(col + cand[i][0], sz), r2 = row + cand[i][1]; if (r2 >= 0 && isFree(k, c2, r2, sz)) return [c2, r2]; }
    return null;
  }
  // Kaesten ohne gespeicherten Platz stehen der Reihe nach unter den Kacheln
  function layout() {
    var vis = KEYS.filter(function (k) { var c = $('c-' + k); return c && !c.hidden; }), bl = blocks(), bottom = 0;
    bl.forEach(function (u) { bottom = Math.max(bottom, u.b); });
    var row0 = Math.ceil(bottom / CELL) + 1, cur = { col: 0, row: row0, rowH: 0 }, span = Math.floor(W() / CELL) - 2, free = vis.filter(function (k) { return !cfg.pos[k]; }), total = 0;
    free.forEach(function (k) { total += sizeOf(k).cw + 1; });
    cur.col = -Math.floor(Math.min(total, span) / 2);
    var left = cur.col, maxBottom = 0;
    vis.forEach(function (k) {
      var c = $('c-' + k), sz = sizeOf(k), col, row;
      c.style.width = sz.w + 'px'; c.style.minHeight = sz.mr ? (sz.mr * CELL - 8) + 'px' : ''; var ts = cfg.tsz[k] == null ? 1 : cfg.tsz[k]; c.classList.remove('ts0', 'ts1', 'ts2'); c.classList.add('ts' + Math.max(0, Math.min(2, ts)));
      if (cfg.pos[k]) { col = clampCol(cfg.pos[k][0], sz); row = Math.max(0, cfg.pos[k][1]); }
      else { if (cur.col + sz.cw - left > span && cur.col > left) { cur.col = left; cur.row += cur.rowH + 1; cur.rowH = 0; } col = clampCol(cur.col, sz); row = cur.row; cur.col += sz.cw + 1; cur.rowH = Math.max(cur.rowH, sz.rows); }
      c.style.left = Math.round(W() / 2 + col * CELL) + 'px'; c.style.top = row * CELL + 'px'; maxBottom = Math.max(maxBottom, row * CELL + sz.rows * CELL);
    });
    document.body.style.minHeight = Math.max(innerHeight, maxBottom + 90) + 'px';
    drawBoard(bl); if (cfg.pihole.full) drawPhFull();
  }
  function drawBoard(bl) {
    if (!arranging()) { layer.style.height = '0'; Array.prototype.slice.call(layer.querySelectorAll('.blk')).forEach(function (e) { e.remove(); }); return; }
    layer.style.height = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) + 'px';
    layer.style.setProperty('--ox', Math.round((W() / 2) % (CELL * 2)) + 'px');
    Array.prototype.slice.call(layer.querySelectorAll('.blk')).forEach(function (e) { e.remove(); });
    (bl || blocks()).forEach(function (u) { var d = el('div', 'blk'); d.style.cssText = 'left:' + u.l + 'px;top:' + u.t + 'px;width:' + (u.r - u.l) + 'px;height:' + (u.b - u.t) + 'px'; layer.insertBefore(d, layer.firstChild); });
  }
  var layT = 0; function relayout() { cancelAnimationFrame(layT); layT = requestAnimationFrame(layout); }
  function setArrange(on) {
    if (on) { // aktuelle Plaetze festschreiben, damit sich beim Speichern nichts mehr verschiebt
      KEYS.forEach(function (k) { var c = $('c-' + k); if (!c || c.hidden || cfg.pos[k]) return; var q = pageRect(c), sz = sizeOf(k); cfg.pos[k] = [Math.round((q.l - W() / 2) / CELL), Math.round(q.t / CELL)]; });
      save();
    }
    document.body.classList.toggle('arrange', on); $('hbar').hidden = !on;
    document.querySelectorAll('#ha .htile, .srv, #pihole .htile').forEach(function (t) { t.draggable = on; });
    layout();
  }
  function initSort() {
    KEYS.forEach(function (k) {
      var c = $('c-' + k); if (!c) return; var h = el('span', 'rsz'); h.title = 'Größe ändern'; c.appendChild(h);
      if (k === 'ha' || k === 'pihole') { var tb = el('span', 'tbar'); [['A−', -1], ['A+', 1]].forEach(function (d) { var b = el('button', '', d[0]); b.type = 'button'; b.title = 'Kacheln ' + (d[1] < 0 ? 'kleiner' : 'größer'); b.addEventListener('click', function (e) { e.stopPropagation(); var cur = cfg.tsz[k] == null ? 1 : cfg.tsz[k]; cfg.tsz[k] = Math.max(0, Math.min(2, cur + d[1])); save(); layout(); }); tb.appendChild(b); }); c.appendChild(tb); }
    });
    sortable($('ha'), '.htile', { done: function (ids) { cfg.items = reorder(cfg.items, ids, function (x) { return x.id; }); save(); renderHa(); setArrange(true); } });
    sortable($('servers'), '.srv', { vertical: true, done: function (ids) { cfg.servers = ids.map(function (i) { return cfg.servers[+i]; }).filter(Boolean).concat(cfg.servers.filter(function (s, i) { return ids.indexOf(String(i)) < 0; })); save(); renderServers(); setArrange(true); } });
    // Kaesten auf dem Schachbrett verschieben: der Kasten folgt der Maus, beim Loslassen rastet er im naechsten freien Feld ein
    document.addEventListener('pointerdown', function (e) {
      if (!arranging() || e.button !== 0 || e.target.closest('.htile, .srv, button, a, input')) return;
      var c = e.target.closest('.card'); if (!c || !layer.contains(c)) return; e.preventDefault();
      if (e.target.closest('.rsz')) { // Groesse aendern: Breite in Feldern, Hoehe mindestens in Reihen
        var kk = c.dataset.k, s0 = sizeOf(kk), q0 = pageRect(c), col0 = Math.round((q0.l - W() / 2) / CELL), row0 = Math.round(q0.t / CELL), x0 = e.clientX, y0 = e.clientY, want = [s0.cw, s0.mr], h0 = c.offsetHeight, w0 = c.offsetWidth, gh = el('div', 'snap'); layer.appendChild(gh); c.setPointerCapture(e.pointerId); c.classList.add('drag');
        var mv2 = function (ev) { var cw = Math.max(5, Math.min(34, Math.round((w0 + (ev.clientX - x0) + 8) / CELL))), mr = Math.max(0, Math.round((h0 + (ev.clientY - y0) + 8) / CELL)); if (mr * CELL - 8 < 40) mr = 0; want = [cw, mr]; cfg.size[kk] = want.slice(); c.style.width = (cw * CELL - 8) + 'px'; c.style.minHeight = mr ? (mr * CELL - 8) + 'px' : ''; var sz2 = sizeOf(kk), qq = rectAt(kk, col0, row0, sz2); gh.style.cssText = 'left:' + qq.l + 'px;top:' + qq.t + 'px;width:' + (qq.r - qq.l) + 'px;height:' + (qq.b - qq.t) + 'px'; gh.classList.toggle('bad', !isFree(kk, col0, row0, sz2)); };
        var up2 = function (ev) {
          c.removeEventListener('pointermove', mv2); c.removeEventListener('pointerup', up2); c.removeEventListener('pointercancel', up2); c.classList.remove('drag'); gh.remove();
          var okSz = ev.type === 'pointerup' ? want : [s0.cw, s0.mr]; cfg.size[kk] = okSz.slice(); c.style.width = (okSz[0] * CELL - 8) + 'px'; c.style.minHeight = okSz[1] ? (okSz[1] * CELL - 8) + 'px' : '';
          // zu gross, sodass es auf Kacheln oder andere Kaesten stossen wuerde: so weit verkleinern, bis es passt
          var tries = 0; while (tries++ < 40 && !isFree(kk, col0, row0, sizeOf(kk))) { var cur = cfg.size[kk]; if (cur[1] > (s0.mr || 0)) cfg.size[kk] = [cur[0], Math.max(s0.mr || 0, cur[1] - 1)]; else if (cur[0] > s0.cw) cfg.size[kk] = [cur[0] - 1, cur[1]]; else break; c.style.width = (cfg.size[kk][0] * CELL - 8) + 'px'; c.style.minHeight = cfg.size[kk][1] ? (cfg.size[kk][1] * CELL - 8) + 'px' : ''; }
          if (cfg.size[kk][0] === (WIDTH[kk] || 10) && !cfg.size[kk][1]) delete cfg.size[kk];
          save(); layout();
        };
        c.addEventListener('pointermove', mv2); c.addEventListener('pointerup', up2); c.addEventListener('pointercancel', up2); return;
      }
      var k = c.dataset.k, sz = sizeOf(k), r0 = pageRect(c), sx = e.clientX, sy = e.clientY, ghost = el('div', 'snap'); layer.appendChild(ghost);
      c.setPointerCapture(e.pointerId); c.classList.add('drag');
      var tgt = null;
      function calc(ev) { var l = r0.l + (ev.clientX - sx), t = r0.t + (ev.clientY - sy); c.style.left = l + 'px'; c.style.top = t + 'px'; var col = Math.round((l - W() / 2) / CELL), row = Math.round(t / CELL); col = clampCol(col, sz); row = Math.max(0, row); var ok = isFree(k, col, row, sz); tgt = [col, row]; var q = rectAt(k, col, row, sz); ghost.style.cssText = 'left:' + q.l + 'px;top:' + q.t + 'px;width:' + (q.r - q.l) + 'px;height:' + (q.b - q.t) + 'px'; ghost.classList.toggle('bad', !ok); }
      function up(ev) {
        c.removeEventListener('pointermove', calc); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up); c.classList.remove('drag'); ghost.remove();
        if (ev.type === 'pointerup' && tgt) { var f = nearestFree(k, tgt[0], tgt[1], sz); if (f) { cfg.pos[k] = f; save(); } }
        layout();
      }
      c.addEventListener('pointermove', calc); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    });
    window.addEventListener('resize', relayout);
    if (window.ResizeObserver) { var ro = new ResizeObserver(relayout); KEYS.forEach(function (k) { var c = $('c-' + k); if (c) ro.observe(c); }); var g = $('grid'); if (g) ro.observe(g); }
    $('arrange').addEventListener('click', function () { setArrange(false); });
  }
  // ---------- Knopf: Claude öffnen und verbinden
  function syncClaude() { var on = !!cfg.claudeBtn; $('c-claude').hidden = !on; $('claudeon').checked = on; $('claudeon').parentNode.querySelector('em').textContent = ''; }
  async function claudeGo(mode) {
    var m = $('claudemsg'); m.textContent = 'Einen Moment …'; $('claudebtn').disabled = true; $('claudecont').disabled = true;
    try {
      var r = await raphtor.claude.connect(mode);
      m.textContent = r.ok ? (r.opened ? '✓ Verbunden. Claude öffnet sich.' : '✓ Verbunden. Öffne jetzt Claude Code.') : (r.message || 'Das hat nicht geklappt.');
    } catch (e) {
      // ältere Raphtor-Version oder Add-On „Claude-Verbindung“ fehlt: dessen Seite öffnen, dort ist derselbe Knopf
      m.textContent = 'Die Claude-Verbindung wird geöffnet …'; setTimeout(function () { location.href = 'raphtor-addon://claude/'; }, 500);
    }
    $('claudebtn').disabled = false; $('claudecont').disabled = false; clearTimeout(claudeT); claudeT = setTimeout(function () { m.textContent = ''; }, 9000);
  }
  var claudeT = 0;
  $('claudeon').addEventListener('change', function () { cfg.claudeBtn = $('claudeon').checked; save(); syncClaude(); });
  $('claudebtn').addEventListener('click', function () { claudeGo('new'); }); $('claudecont').addEventListener('click', function () { claudeGo('continue'); });
  function applyShow() { syncClaude(); syncMenu(); renderHa(); renderWeather(); renderEvents(); renderServers(); renderPihole(); layout(); }

  (async function () {
    await load(); bind(); initSort(); applyShow(); window.__homeLayout = layout;
    setInterval(refreshHa, 15000); setInterval(refreshPihole, 15000); setInterval(syncCfg, 4000); setInterval(checkServers, 45000); setInterval(renderEvents, 300000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { refreshHa(); refreshPihole(); checkServers(); } });
  })();
})();
