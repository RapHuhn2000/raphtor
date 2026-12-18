// Raphtor-Add-On "Pi-hole-Armaturenbrett": liest die Statistik deines Pi-holes (Version 6 und 5) ueber das Heimnetz
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var cfg = null, sid = '', ver = 0, timer = 0, blocking = null, busy = false;
  var nf = new Intl.NumberFormat('de-DE');

  function normUrl(u) {
    u = String(u || '').trim().replace(/\/+$/, '').replace(/\/admin$/i, '');
    if (!u) return ''; if (!/^https?:\/\//i.test(u)) u = 'http://' + u; return u;
  }
  async function req(path, o) {
    o = o || {}; var h = {};
    if (ver === 6 && sid) h.sid = sid;
    if (o.json) h['Content-Type'] = 'application/json';
    var r = await raphtor.lan.fetch(cfg.url + path, { method: o.method || 'GET', headers: h, body: o.json ? JSON.stringify(o.json) : undefined });
    var j = null; try { j = JSON.parse(r.text); } catch (e) {}
    return { status: r.status, json: j, text: r.text };
  }
  // Pi-hole 6: Anmelden, die Sitzungs-ID kommt im Kopf mit. Pi-hole 5: Token in der Adresse.
  var lastFail = 0, lastMsg = '';
  async function login() {
    // gemerkte Sitzung weiterverwenden: der Pi-hole hat nur wenige Sitzungsplaetze, jede neue Anmeldung belegt einen
    try { var c = await raphtor.storage.get('sess'); if (c && c.sid && c.url === cfg.url && Date.now() - c.t < 270000) { var v = await req0('/api/auth', { sid: c.sid }); if (v.json && v.json.session && v.json.session.valid) { ver = 6; sid = c.sid; raphtor.storage.set('sess', { sid: sid, url: cfg.url, t: Date.now() }).catch(function () {}); return; } } } catch (e) { /* neu anmelden */ }
    if (Date.now() - lastFail < 60000 && lastMsg) throw new Error(lastMsg);
    var r = await req0('/api/auth', { method: 'POST', json: { password: cfg.pw || '' } });
    if (tooMany(r)) { lastFail = Date.now(); lastMsg = 'Der Pi-hole hat gerade alle Sitzungsplätze belegt oder zu viele Anmeldeversuche erhalten. Warte etwa 5 Minuten (alte Sitzungen laufen ab) oder starte den Pi-hole neu.'; throw new Error(lastMsg); }
    if (r.json && r.json.session) {
      ver = 6;
      if (!r.json.session.valid) throw new Error('Das Passwort stimmt nicht.');
      sid = r.json.session.sid || ''; lastFail = 0; raphtor.storage.set('sess', { sid: sid, url: cfg.url, t: Date.now() }).catch(function () {}); return;
    }
    if (r.status === 401 || r.status === 403) { ver = 6; throw new Error('Das Passwort stimmt nicht.'); }
    ver = 5; sid = '';
    var t = await req0('/admin/api.php?summaryRaw');
    if (!t.json || t.json.dns_queries_today === undefined) throw new Error('Das ist kein Pi-hole oder die Adresse stimmt nicht.');
  }
  async function req0(path, o) {
    o = o || {}; var h = {}; if (o.json) h['Content-Type'] = 'application/json'; if (o.sid) h.sid = o.sid;
    var r = await raphtor.lan.fetch(cfg.url + path, { method: o.method || 'GET', headers: h, body: o.json ? JSON.stringify(o.json) : undefined });
    var j = null; try { j = JSON.parse(r.text); } catch (e) {} return { status: r.status, json: j };
  }
  var tooMany = function (r) { return r.status === 429 || !!(r.json && r.json.error && /seats|rate/i.test(String(r.json.error.key || r.json.error.message || ''))); };
  var tok = function () { return encodeURIComponent(cfg.pw || ''); };

  async function load() {
    if (ver === 6) {
      var s = await req('/api/stats/summary');
      if (s.status === 401) { await login(); s = await req('/api/stats/summary'); }
      if (!s.json || !s.json.queries) throw new Error('Unerwartete Antwort vom Pi-hole.');
      var tb = await req('/api/stats/top_domains?blocked=true&count=10'), tp = await req('/api/stats/top_domains?count=10'), tc = await req('/api/stats/top_clients?count=10'), hs = await req('/api/history'), bl = await req('/api/dns/blocking');
      blocking = bl.json && bl.json.blocking === 'enabled';
      var q = s.json.queries;
      return {
        total: q.total, blocked: q.blocked, pct: q.percent_blocked, listed: (s.json.gravity || {}).domains_being_blocked, clients: (s.json.clients || {}).active,
        topB: ((tb.json || {}).domains || []).map(function (d) { return [d.domain, d.count]; }), topP: ((tp.json || {}).domains || []).map(function (d) { return [d.domain, d.count]; }),
        topC: ((tc.json || {}).clients || []).map(function (c) { return [c.name || c.ip, c.count]; }),
        hist: ((hs.json || {}).history || []).map(function (x) { return { total: x.total, blocked: x.blocked }; })
      };
    }
    var a = await req0('/admin/api.php?summaryRaw'); if (!a.json) throw new Error('Keine Antwort vom Pi-hole.');
    var items = await req0('/admin/api.php?topItems=10&auth=' + tok()), ot = await req0('/admin/api.php?overTimeData10mins');
    blocking = a.json.status === 'enabled';
    var ti = items.json || {}, dom = ot.json ? ot.json.domains_over_time || {} : {}, ads = ot.json ? ot.json.ads_over_time || {} : {};
    var keys = Object.keys(dom).sort(function (x, y) { return x - y; });
    return {
      total: a.json.dns_queries_today, blocked: a.json.ads_blocked_today, pct: a.json.ads_percentage_today, listed: a.json.domains_being_blocked, clients: a.json.unique_clients,
      topB: Object.keys(ti.top_ads || {}).map(function (k) { return [k, ti.top_ads[k]]; }), topP: Object.keys(ti.top_queries || {}).map(function (k) { return [k, ti.top_queries[k]]; }), topC: [],
      hist: keys.map(function (k) { return { total: dom[k] + (ads[k] || 0), blocked: ads[k] || 0 }; })
    };
  }

  function tile(l, v, warn) { var d = document.createElement('div'); d.className = 'tile' + (warn ? ' warn' : ''); var s = document.createElement('small'); s.textContent = l; var b = document.createElement('b'); b.textContent = v; d.appendChild(s); d.appendChild(b); $('tiles').appendChild(d); }
  function list(id, rows, color) {
    var el = $(id); el.textContent = ''; if (!rows.length) { var p = document.createElement('p'); p.className = 'muted'; p.textContent = 'Keine Daten (ggf. fehlt das Passwort).'; el.appendChild(p); return; }
    var max = Math.max.apply(null, rows.map(function (r) { return r[1]; })) || 1;
    rows.forEach(function (r) {
      var d = document.createElement('div'); d.className = 'item'; var n = document.createElement('span'); n.className = 'nm'; n.textContent = r[0]; n.title = r[0];
      var c = document.createElement('span'); c.className = 'ct'; c.textContent = nf.format(r[1]); var b = document.createElement('div'); b.className = 'bar'; var i = document.createElement('i'); i.style.width = Math.round(r[1] / max * 100) + '%'; i.style.setProperty('--c', color); b.appendChild(i);
      d.appendChild(n); d.appendChild(c); d.appendChild(b); el.appendChild(d);
    });
  }
  function chart(hist) {
    var cv = $('cv'), r = cv.getBoundingClientRect(), dpr = devicePixelRatio || 1; cv.width = r.width * dpr; cv.height = r.height * dpr;
    var c = cv.getContext('2d'); c.scale(dpr, dpr); var W = r.width, H = r.height; c.clearRect(0, 0, W, H);
    if (!hist.length) { c.fillStyle = '#6f6b8c'; c.font = '12px sans-serif'; c.fillText('Noch keine Daten', 10, 20); return; }
    var max = Math.max.apply(null, hist.map(function (x) { return x.total; })) || 1, bw = W / hist.length;
    hist.forEach(function (x, i) {
      var h1 = (x.total - x.blocked) / max * (H - 8), h2 = x.blocked / max * (H - 8);
      c.fillStyle = '#7c5cff'; c.fillRect(i * bw + 0.5, H - h1, Math.max(1, bw - 1), h1);
      c.fillStyle = '#ffb454'; c.fillRect(i * bw + 0.5, H - h1 - h2, Math.max(1, bw - 1), h2);
    });
  }
  function render(d) {
    $('tiles').textContent = '';
    tile('Anfragen', nf.format(d.total || 0)); tile('Geblockt', nf.format(d.blocked || 0), true); tile('Anteil geblockt', (Math.round((d.pct || 0) * 10) / 10).toString().replace('.', ',') + ' %');
    tile('Domains auf der Blockliste', nf.format(d.listed || 0)); tile('Aktive Geräte', nf.format(d.clients || 0));
    list('topb', d.topB, '#ffb454'); list('topp', d.topP, '#7c5cff'); list('topc', d.topC, '#4ad0a0'); chart(d.hist);
    var chip = $('chip'); chip.textContent = blocking ? 'Blocker aktiv' : 'Blocker pausiert'; chip.className = 'chip ' + (blocking ? 'on' : 'off');
    $('toggle').hidden = false; $('toggle').textContent = blocking ? 'Blocker 5 Min. pausieren' : 'Blocker wieder aktivieren';
    $('upd').textContent = 'Stand: ' + new Date().toLocaleTimeString('de-DE') + ' · aktualisiert sich alle 10 Sekunden · Pi-hole ' + ver;
  }
  function showErr(m) { $('err').textContent = m; }
  function errText(e) {
    var m = String(e && e.message || e);
    if (/Heimnetz/.test(m)) return 'Diese Adresse liegt nicht im Heimnetz. Erlaubt sind nur Geräte wie 192.168.x.x oder pi.hole.';
    if (/nicht gefunden/.test(m)) return 'Die Adresse wurde nicht gefunden. Stimmt sie, und läuft der Pi-hole?';
    if (/fetch failed|Zeitüberschreitung|timeout|aborted/i.test(m)) return 'Keine Verbindung zum Pi-hole. (Bei https mit eigenem Zertifikat bitte http:// nutzen.)';
    return m;
  }
  async function refresh() {
    if (busy || !cfg) return; busy = true;
    try { var d = await load(); $('setup').hidden = true; $('dash').hidden = false; render(d); showErr(''); }
    catch (e) { $('dash').hidden = true; $('setup').hidden = false; showErr(errText(e)); $('chip').textContent = 'Keine Verbindung'; $('chip').className = 'chip off'; $('toggle').hidden = true; }
    busy = false;
  }
  function startLoop() { clearInterval(timer); timer = setInterval(refresh, 10000); }
  async function connect(c) {
    cfg = c; ver = 0; sid = ''; showErr('');
    try { await login(); } catch (e) { showErr(errText(e)); $('setup').hidden = false; $('dash').hidden = true; return; }
    if ($('remember').checked) { try { await raphtor.storage.set('cfg', cfg); } catch (e) {} } else { try { await raphtor.storage.remove('cfg'); } catch (e) {} }
    await refresh(); startLoop();
  }
  $('save').addEventListener('click', function () { var u = normUrl($('url').value); if (!u) { showErr('Bitte eine Adresse eingeben.'); return; } connect({ url: u, pw: $('pw').value }); });
  $('gear').addEventListener('click', function () { $('setup').hidden = !$('setup').hidden; });
  $('toggle').addEventListener('click', async function () {
    $('toggle').disabled = true;
    try {
      if (ver === 6) await req('/api/dns/blocking', { method: 'POST', json: blocking ? { blocking: false, timer: 300 } : { blocking: true } });
      else await req0(blocking ? '/admin/api.php?disable=300&auth=' + tok() : '/admin/api.php?enable&auth=' + tok());
    } catch (e) { showErr(errText(e)); }
    $('toggle').disabled = false; refresh();
  });
  window.addEventListener('resize', function () { if (!$('dash').hidden) refresh(); });
  (async function init() {
    var c = null; try { c = await raphtor.storage.get('cfg'); } catch (e) {}
    if (c && c.url) { $('url').value = c.url; $('pw').value = c.pw || ''; await connect(c); } else { $('setup').hidden = false; }
  })();
})();
