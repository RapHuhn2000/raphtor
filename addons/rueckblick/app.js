// Raphtor-Add-On "Dein Jahr in Raphtor": wertet den Verlauf aus (alles lokal, nichts wird gesendet)
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var DAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'], GAP = 30 * 60 * 1000;
  function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  function fmtDate(t) { return new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' }); }
  function fmtDur(ms) { var m = Math.round(ms / 60000); return m >= 60 ? Math.floor(m / 60) + ' Std. ' + (m % 60) + ' Min.' : m + ' Min.'; }
  function tile(label, value, sub) { var d = document.createElement('div'); d.className = 'tile'; var s = document.createElement('small'); s.textContent = label; var b = document.createElement('b'); b.textContent = value; d.appendChild(s); d.appendChild(b); if (sub) { var x = document.createElement('small'); x.textContent = sub; d.appendChild(x); } $('tiles').appendChild(d); }

  // Surf-Typ nach der Tageszeit mit den meisten Besuchen
  function persona(hours, topHost) {
    var sum = function (a, b) { var s = 0; for (var h = a; h < b; h++) s += hours[h]; return s; };
    var slots = [
      { n: 'Nachteule', e: '🦉', t: 'Die meisten Seiten rufst du zwischen 22 und 5 Uhr auf, wenn alle schlafen.', v: sum(22, 24) + sum(0, 5) },
      { n: 'Frühaufsteher', e: '🐓', t: 'Schon früh am Morgen (5 bis 9 Uhr) bist du im Netz unterwegs.', v: sum(5, 9) },
      { n: 'Vormittags-Surfer', e: '☕', t: 'Zwischen 9 und 12 Uhr läuft bei dir am meisten.', v: sum(9, 12) },
      { n: 'Mittags-Raptor', e: '🍕', t: 'Die Mittagszeit (12 bis 15 Uhr) ist deine Hauptzeit.', v: sum(12, 15) },
      { n: 'Nachmittags-Entdecker', e: '🚀', t: 'Zwischen 15 und 19 Uhr bist du am aktivsten.', v: sum(15, 19) },
      { n: 'Abend-Dino', e: '🦖', t: 'Am Abend (19 bis 22 Uhr) holst du dir deine Seiten.', v: sum(19, 22) }
    ];
    slots.sort(function (a, b) { return b.v - a.v; }); var w = slots[0];
    return { n: w.n, e: w.e, t: w.t + (topHost ? ' Deine Nummer eins: ' + topHost + '.' : '') };
  }

  async function run() {
    var list = [];
    try { list = await raphtor.history.list(2000); } catch (e) { list = []; }
    list = (list || []).filter(function (h) { return h && h.t && h.url && /^https?:/i.test(h.url); });
    if (!list.length) { $('empty').hidden = false; return; }
    list.sort(function (a, b) { return a.t - b.t; });
    var first = list[0].t, last = list[list.length - 1].t;
    $('range').textContent = 'Aus den letzten ' + list.length + ' Einträgen: ' + fmtDate(first) + ' bis ' + fmtDate(last);

    var hosts = {}, hours = new Array(24).fill(0), days = new Array(7).fill(0), perDay = {};
    list.forEach(function (h) {
      var host = hostOf(h.url); if (host) hosts[host] = (hosts[host] || 0) + 1;
      var d = new Date(h.t); hours[d.getHours()]++; days[d.getDay()]++;
      var key = d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); perDay[key] = (perDay[key] || 0) + 1;
    });
    var sorted = Object.keys(hosts).map(function (k) { return [k, hosts[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
    var bestDayKey = Object.keys(perDay).sort(function (a, b) { return perDay[b] - perDay[a]; })[0];
    var bd = bestDayKey.split('-'), bestDay = new Date(+bd[0], +bd[1], +bd[2]);

    // Sitzungen: eine Pause von ueber 30 Minuten beginnt eine neue
    var sessions = [], cur = { s: list[0].t, e: list[0].t, n: 1 };
    for (var i = 1; i < list.length; i++) {
      if (list[i].t - cur.e > GAP) { sessions.push(cur); cur = { s: list[i].t, e: list[i].t, n: 1 }; } else { cur.e = list[i].t; cur.n++; }
    }
    sessions.push(cur);
    var longest = sessions.slice().sort(function (a, b) { return (b.e - b.s) - (a.e - a.s); })[0];

    var p = persona(hours, sorted[0] && sorted[0][0]);
    $('emoji').textContent = p.e; $('typ').textContent = p.n; $('typtext').textContent = p.t;

    tile('Besuche', String(list.length)); tile('Verschiedene Seiten', String(sorted.length));
    tile('Aktivster Tag', bestDay.toLocaleDateString('de-DE', { day: '2-digit', month: 'long' }), perDay[bestDayKey] + ' Besuche');
    tile('Längste Sitzung', fmtDur(longest.e - longest.s), longest.n + ' Seiten am ' + new Date(longest.s).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }));
    tile('Sitzungen', String(sessions.length), 'Pause über 30 Min. trennt');
    tile('Tage mit Aktivität', String(Object.keys(perDay).length));

    var max = sorted[0][1];
    sorted.slice(0, 10).forEach(function (s, i) {
      var r = document.createElement('div'); r.className = 'site';
      var n = document.createElement('span'); n.className = 'n'; n.textContent = (i + 1) + '.';
      var name = document.createElement('span'); name.className = 'name'; name.textContent = s[0];
      var c = document.createElement('span'); c.className = 'muted'; c.textContent = s[1] + '×';
      var bar = document.createElement('div'); bar.className = 'bar'; var f = document.createElement('i'); f.style.width = Math.round(s[1] / max * 100) + '%'; bar.appendChild(f);
      r.appendChild(n); r.appendChild(name); r.appendChild(c); r.appendChild(bar); $('top').appendChild(r);
    });
    var hm = Math.max.apply(null, hours); hours.forEach(function (v, h) { var b = document.createElement('i'); b.style.height = Math.max(2, Math.round(v / hm * 100)) + '%'; b.title = h + ' Uhr: ' + v + ' Besuche'; if (v === hm) b.className = 'hot'; $('hours').appendChild(b); });
    var order = [1, 2, 3, 4, 5, 6, 0], dm = Math.max.apply(null, days);
    order.forEach(function (d) { var b = document.createElement('i'); b.style.height = Math.max(2, Math.round(days[d] / dm * 100)) + '%'; b.title = DAYS[d] + ': ' + days[d] + ' Besuche'; if (days[d] === dm) b.className = 'hot'; $('days').appendChild(b); });
    var dl = document.createElement('div'); dl.className = 'dlabels'; order.forEach(function (d) { var s = document.createElement('span'); s.textContent = DAYS[d]; dl.appendChild(s); }); $('days').parentNode.appendChild(dl);
    $('content').hidden = false;
  }
  run();
})();
