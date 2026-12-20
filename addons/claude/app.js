(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var st = null, shown = false, rulesTouched = false;
  var TOOLS = { freigegeben: 'Seite erlaubt', click_at: 'Klick auf Stelle', hover: 'Zeigen', drag: 'Ziehen', key: 'Taste', type_text: 'Text tippen', scroll_at: 'Scrollen', scroll_to: 'Hinscrollen', find: 'Suchen', form_input: 'Formular', get_page_text: 'Seitentext lesen', file_upload: 'Datei hochladen', read_console: 'Konsole lesen', read_network: 'Netzwerk lesen', javascript: 'Skript', resize_window: 'Fenstergröße', wait: 'Warten',  list_tabs: 'Tabs ansehen', open_tab: 'Tab öffnen', navigate: 'Adresse laden', read_page: 'Seite lesen', click: 'Klicken', type: 'Tippen', scroll: 'Scrollen', screenshot: 'Bildschirmfoto', close_tab: 'Tab schließen' };
  // Ein Befehl fuer PowerShell: alte Verbindung entfernen, neu eintragen (fuer alle Ordner) und Claude Code gleich starten
  function cmd() { return 'claude mcp remove raphtor 2>$null; claude mcp add --scope user --transport http raphtor ' + (st.url || 'http://127.0.0.1:47615/mcp') + ' --header "Authorization: Bearer ' + st.token + '"; claude'; }
  // Kurznamen werden als Satz in den Zusatzregeln gespeichert, damit Claude sie beim Start der Sitzung bekommt
  var AL = /Kurzname "([^"]+)" = (\S+) ;/g, HINT = ' Nennt der Nutzer einen Kurznamen, oeffne die zugehoerige Adresse selbst mit open_tab und erledige den Auftrag in der Oberflaeche, ohne nach der Adresse zu fragen.';
  function parseRules(r) { var al = [], m; AL.lastIndex = 0; while ((m = AL.exec(r || ''))) al.push({ name: m[1], url: m[2] }); return { al: al, free: (r || '').replace(AL, '').replace(HINT, '').replace(/\s+/g, ' ').trim() }; }
  function composeRules(free, al) { var s = (free || '').trim(); al.forEach(function (x) { s += ' Kurzname "' + x.name + '" = ' + x.url + ' ;'; }); if (al.length) s += HINT; return s.trim(); }
  function hostOfUrl(u) { try { return new URL(/^https?:\/\//i.test(u) ? u : 'http://' + u).hostname.toLowerCase(); } catch (e) { return ''; } }
  function mark(id, ok) { var s = $(id); s.className = 'step' + (ok ? ' done' : ''); s.querySelector('.num').textContent = ok ? '✓' : id.slice(1); }
  function render() {
    if (!st) return;
    var c = $('chip'); c.textContent = st.running ? 'Läuft · Port ' + st.port : (st.enabled ? 'Startet nicht' : 'Aus'); c.className = 'chip' + (st.running ? ' on' : '');
    $('toggle').textContent = st.enabled ? 'Ausschalten' : 'Einschalten'; $('toggle').className = st.enabled ? '' : 'primary'; $('priv').hidden = !st.private;
    $('url').textContent = st.url || '(aus)'; $('tok').textContent = shown ? st.token : '••••••••••••••••••••';
    $('show').textContent = shown ? 'Verbergen' : 'Anzeigen';
    var hs = $('hosts'); hs.textContent = ''; 
    st.hosts.forEach(function (h) {
      var al = parseRules(st.rules).al.filter(function (x) { return hostOfUrl(x.url) === h; })[0];
      var r = document.createElement('span'); r.className = 'chipx'; var s = document.createElement('span'); s.textContent = (al ? al.name + ' → ' : '') + h;
      var b = document.createElement('button'); b.type = 'button'; b.textContent = '×'; b.title = 'Entfernen'; b.addEventListener('click', function () { var p = parseRules(st.rules); push({ hosts: st.hosts.filter(function (x) { return x !== h; }), rules: composeRules(p.free, p.al.filter(function (x) { return hostOfUrl(x.url) !== h; })) }); });
      r.appendChild(s); r.appendChild(b); hs.appendChild(r);
    });
    $('brow').hidden = $('browhint').hidden = !st.browser; if (st.browser && document.activeElement !== $('browser')) $('browser').value = st.browser;
    var ok1 = st.running, ok2 = st.hosts.length > 0, ok3 = st.log.length > 0; 
    mark('s1', ok1); mark('s2', ok2); mark('s3', ok3);
    $('portwarn').hidden = !(st.running && st.port !== st.portSetting);
    $('connect').disabled = !!st.private;
    $('t3').textContent = ok3 ? '✓ Claude hat schon etwas getan. Alles verbunden.' : (ok1 ? 'Sobald Claude etwas tut, erscheint hier ein Haken.' : 'Zuerst Schritt 1.');
    $('logcount').textContent = st.log.length ? '(' + st.log.length + ')' : '';
    document.querySelectorAll('input[data-k]').forEach(function (c) { c.checked = st.allow[c.dataset.k]; });
    if (document.activeElement !== $('port')) $('port').value = st.portSetting;
    $('base').textContent = st.baseRules; if (document.activeElement !== $('rules') && !rulesTouched) $('rules').value = parseRules(st.rules).free;
    var lg = $('log'); lg.textContent = ''; $('nolog').hidden = st.log.length > 0;
    st.log.forEach(function (e) {
      var r = document.createElement('div'); r.className = 'l';
      var t = document.createElement('span'); t.textContent = new Date(e.t).toLocaleTimeString('de-DE'); var w = document.createElement('span'); w.textContent = TOOLS[e.tool] || e.tool; var h = document.createElement('span'); h.textContent = (e.host || '') + (e.extra ? ' · ' + e.extra : '');
      r.appendChild(t); r.appendChild(w); r.appendChild(h); lg.appendChild(r);
    });
  }
  var firstLoad = true;
  async function refresh() { try { st = await raphtor.claude.status(); firstLoad = false; render(); } catch (e) { $('cmsg').textContent = 'Keine Verbindung zum Browser.'; } }
  async function push(o) { try { st = await raphtor.claude.set(o); render(); } catch (e) { $('hmsg').textContent = 'Das hat nicht geklappt.'; } }
  $('toggle').addEventListener('click', function () { push({ enabled: !st.enabled }); });
  $('addhost').addEventListener('click', add); $('host').addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); }); $('alias').addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
  function add() {
    var v = $('host').value.trim(), name = $('alias').value.replace(/["\r\n;]/g, '').trim(); $('hmsg').textContent = ''; if (!v) return;
    var host = hostOfUrl(v); if (!host || host.indexOf('*') >= 0) { $('hmsg').textContent = 'Diese Adresse kann ich nicht freigeben (z. B. http://homeassistant.local:8123 oder 192.168.1.20, keine Sterne).'; return; }
    var url = /^https?:\/\//i.test(v) ? v.replace(/\/+$/, '') : 'http://' + v.replace(/\/+$/, ''); url = url.replace(/\s/g, '');
    var p = parseRules(st.rules), al = p.al.filter(function (x) { return hostOfUrl(x.url) !== host; });
    if (name) al.push({ name: name, url: url });
    var before = st.hosts.length;
    raphtor.claude.set({ hosts: st.hosts.indexOf(host) >= 0 ? st.hosts : st.hosts.concat([host]), rules: composeRules(p.free, al) }).then(function (s) { st = s; render(); var okk = s.hosts.indexOf(host) >= 0; if (okk) { $('host').value = ''; $('alias').value = ''; } else $('hmsg').textContent = 'Diese Adresse kann ich nicht freigeben.'; });
  }
  async function connect(mode) {
    $('cmsg').textContent = 'Einen Moment …'; $('connect').disabled = true; $('cont').disabled = true;
    try {
      var r = await raphtor.claude.connect(mode); st = await raphtor.claude.status(); render();
      $('cmsg').textContent = r.ok ? (r.opened ? '✓ Fertig. Claude öffnet sich. Sag dort einfach, was du willst.' : '✓ Verbindung eingetragen. Öffne jetzt Claude Code (neue Sitzung).') : (r.message || 'Das hat nicht geklappt.');
    } catch (e) { $('cmsg').textContent = 'Das hat nicht geklappt. Benutze den Befehl zum Einfügen.'; }
    $('connect').disabled = !!(st && st.private); $('cont').disabled = false;
  }
  $('connect').addEventListener('click', function () { connect('new'); }); $('cont').addEventListener('click', function () { connect('continue'); });
  $('browser').addEventListener('change', function () { push({ browser: $('browser').value }); });
  $('show').addEventListener('click', function () { shown = !shown; render(); });
  $('copycmd').addEventListener('click', async function () { try { await raphtor.clipboard.write(cmd()); $('cmsg').textContent = 'Kopiert. Öffne PowerShell, füge ein (Strg+V) und drück Enter. Claude Code startet danach von selbst.'; } catch (e) { $('cmsg').textContent = 'Kopieren hat nicht geklappt.'; } });
  $('newtok').addEventListener('click', async function () { try { st = await raphtor.claude.newToken(); render(); $('cmsg').textContent = 'Neuer Schlüssel. Der alte ist ungültig. Kopiere den Befehl in Schritt 3 neu und führe ihn noch einmal aus.'; } catch (e) { $('cmsg').textContent = 'Das hat nicht geklappt.'; } });
  document.querySelectorAll('input[data-k]').forEach(function (c) { c.addEventListener('change', function () { var o = {}; o[c.dataset.k] = c.checked; push({ allow: o }); }); });
  $('saveport').addEventListener('click', function () { var p = Number($('port').value); if (!(p >= 1024 && p <= 65535)) { $('cmsg').textContent = 'Der Port muss zwischen 1024 und 65535 liegen.'; return; } push({ port: p }); $('cmsg').textContent = 'Port geändert. Den Befehl für Claude Code musst du neu ausführen.'; });
  $('resetport').addEventListener('click', function () { push({ port: st.defaultPort }); });
  $('rules').addEventListener('input', function () { rulesTouched = true; $('rmsg').textContent = ''; });
  $('saverules').addEventListener('click', async function () { await push({ rules: composeRules($('rules').value, parseRules(st.rules).al) }); rulesTouched = false; $('rmsg').textContent = 'Gespeichert. Gilt für neue Verbindungen von Claude Code.'; });
  $('clearlog').addEventListener('click', function () { push({ clearLog: true }); });
  fetch('help.json').then(function (r) { return r.json(); }).then(function (j) {
    var b = $('guidebody'); var t = document.createElement('h4'); t.textContent = j.title; b.appendChild(t);
    j.sections.forEach(function (s) {
      if (s.h) { var h = document.createElement('h5'); h.textContent = s.h; b.appendChild(h); }
      if (s.p) { var p = document.createElement('p'); p.textContent = s.p; b.appendChild(p); }
      if (s.code) { var c = document.createElement('pre'); c.textContent = s.code; b.appendChild(c); }
    });
  }).catch(function () { $('guidebody').textContent = 'Die Anleitung konnte nicht geladen werden.'; });
  refresh(); setInterval(refresh, 3000);
})();
