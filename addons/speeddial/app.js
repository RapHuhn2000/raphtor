'use strict';
(function () {
  var KEY = 'sd';
  var THEMES = { violet: ['#3b2a7a', '#1a1530'], blue: ['#1d4a8a', '#0e1a2e'], green: ['#1f6a4f', '#0c1f1a'], sunset: ['#8a3a5a', '#1e1226'], black: ['#2a2a2a', '#050505'] };
  var COLORS = ['#e5484d', '#8d72ff', '#2f9e8f', '#d98a1f', '#3b82f6', '#c2478c', '#4f9d4f', '#5b6577'];
  var DEFAULT_TILES = [['YouTube', 'https://www.youtube.com'], ['Twitch', 'https://www.twitch.tv'], ['Reddit', 'https://www.reddit.com'], ['GitHub', 'https://github.com'], ['Wikipedia', 'https://de.wikipedia.org'], ['Steam', 'https://store.steampowered.com']];
  var EASE = 'cubic-bezier(.2,.8,.2,1)';
  var data = null, editing = null, editGroup = null;
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function norm(u) {
    u = String(u || '').trim(); if (!u) return '';
    if (/^https?:\/\//i.test(u)) return u;
    if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(u)) return ''; // keine javascript:-, file:- usw. Adressen
    return (/^(localhost|\d+\.\d+\.\d+\.\d+)/.test(u) ? 'http://' : 'https://') + u;
  }
  function hostName(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } }
  function makeTile(title, url, i) { return { id: uid(), title: String(title || hostName(url)).slice(0, 60), url: url, color: COLORS[i % COLORS.length], image: '' }; }

  // 128 = klein wie die eingebaute Startseite. Aus Version 1.0 (ohne v) wird nur "Gross" uebernommen
  function tileSize(o) {
    var s = Number(o.size);
    if (o.v !== 2) return s === 260 ? 260 : 128;
    return [128, 200, 260].indexOf(s) >= 0 ? s : 128;
  }

  // Nur bekannte Felder mit passenden Werten uebernehmen (auch beim Import)
  function clean(d) {
    var o = (d && d.opts) || {};
    var groups = (d && Array.isArray(d.groups) ? d.groups : []).map(function (g, gi) {
      return { id: String(g.id || uid()), name: String(g.name || 'Gruppe ' + (gi + 1)).slice(0, 30), tiles: (Array.isArray(g.tiles) ? g.tiles : []).map(function (t, i) {
        var url = norm(t.url); if (!url) return null;
        var image = String(t.image || ''); if (!/^(https?:|data:image\/)/i.test(image)) image = '';
        return { id: String(t.id || uid()), title: String(t.title || hostName(url)).slice(0, 60), url: url, color: /^#[0-9a-f]{6}$/i.test(t.color) ? t.color : COLORS[i % COLORS.length], image: image, icon: (typeof t.icon === 'string' && /^data:image\//i.test(t.icon) && t.icon.length <= 40000) ? t.icon : '', iconTry: Number(t.iconTry) > 0 ? Number(t.iconTry) : 0 };
      }).filter(Boolean) };
    });
    if (!groups.length) groups = [{ id: uid(), name: 'Start', tiles: [] }];
    var bgImage = String(o.bgImage || ''); if (!/^data:image\//i.test(bgImage)) bgImage = '';
    return { groups: groups, active: groups.some(function (g) { return g.id === d.active; }) ? d.active : groups[0].id,
      opts: { v: 2, size: tileSize(o), cols: Math.max(0, Math.min(12, Math.round(Number(o.cols)) || 0)), rows: Math.max(0, Math.min(10, Math.round(Number(o.rows)) || 0)), bg: THEMES[o.bg] || o.bg === 'image' ? o.bg : 'violet', bgImage: bgImage, search: o.search !== false, clock: o.clock !== false } };
  }
  function read() { try { var d = JSON.parse(localStorage.getItem(KEY)); return d ? clean(d) : null; } catch (e) { return null; } }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
    catch (e) { toast('Speicher voll: bitte kleinere oder weniger eigene Bilder verwenden.'); return false; }
  }
  var toastTimer = 0;
  function toast(text) { var t = $('toast'); t.textContent = text; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 4000); }
  function group() { return data.groups.filter(function (g) { return g.id === data.active; })[0] || data.groups[0]; }
  function commit() { save(); render(); }

  // ---------------------------------------------------------------- Darstellung
  document.addEventListener('raphtor-theme', function () { if (data && data.opts) applyOpts(); });
  function applyOpts() {
    var o = data.opts, r = document.documentElement.style, t = THEMES[o.bg] || THEMES.violet;
    var rt = window.raphtorTheme; // Standard (Violett): Design des Browsers uebernehmen
    if (rt && o.bg === 'violet') { t = rt.bg; r.setProperty('--accent', rt.accent); }
    r.setProperty('--c1', t[0]); r.setProperty('--c2', t[1]); r.setProperty('--size', o.size + 'px');
    var img = o.bg === 'image' && o.bgImage;
    document.body.classList.toggle('image', !!img);
    document.body.style.backgroundImage = img ? 'url("' + o.bgImage + '")' : '';
    var g = $('grid');
    g.classList.toggle('small', o.size === 128);
    var gap = o.size === 128 ? 18 : 22;
    g.style.gridTemplateColumns = o.cols ? 'repeat(' + o.cols + ', minmax(0, 1fr))' : '';
    g.style.width = o.cols ? 'min(' + (o.cols * o.size + (o.cols - 1) * gap) + 'px, 96vw)' : '';
    $('search').hidden = !o.search; $('clock').hidden = !o.clock;
  }

  // Gruppen-Reiter verschieben: gedrueckt halten (oder ziehen), dann an die neue Stelle schieben
  function sortGroup(b, nav) {
    var timer = 0, down = false, drag = false, pid = 0, sx = 0, lx = 0, ox = 0;
    function follow() { b.style.transform = 'translateX(' + (lx - sx - (b.offsetLeft - ox)) + 'px) scale(1.06)'; }
    function lift() { clearTimeout(timer); if (!down || drag) return; drag = true; ox = b.offsetLeft; b.classList.add('drag'); b.style.transition = 'none'; b.style.transform = 'scale(1.06)'; }
    function end() {
      clearTimeout(timer); down = false; if (!drag) return; drag = false; b._moved = true;
      b.classList.remove('drag'); b.style.transform = ''; b.style.transition = '';
      var order = Array.prototype.filter.call(nav.children, function (x) { return x.dataset.id; }).map(function (x) { return x.dataset.id; });
      var next = order.map(function (id) { return data.groups.filter(function (g) { return g.id === id; })[0]; }).filter(Boolean);
      if (next.length === data.groups.length) { data.groups = next; save(); }
    }
    b.addEventListener('pointerdown', function (e) { if (e.button !== 0) return; down = true; drag = false; b._moved = false; pid = e.pointerId; sx = lx = e.clientX; clearTimeout(timer); timer = setTimeout(lift, 300); });
    b.addEventListener('pointermove', function (e) {
      if (!down) return; lx = e.clientX;
      if (!drag) { if (Math.abs(lx - sx) < 8) return; lift(); }
      try { b.setPointerCapture(pid); } catch (x) { /* egal */ }
      var sibs = Array.prototype.filter.call(nav.children, function (x) { return x !== b && x.dataset.id; });
      var t = sibs.filter(function (x) { var r = x.getBoundingClientRect(); return lx >= r.left && lx <= r.right; })[0];
      if (t) {
        var before = sibs.map(function (x) { return x.getBoundingClientRect().left; });
        var forward = b.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING;
        nav.insertBefore(b, forward ? t.nextSibling : t);
        sibs.forEach(function (x, k) { var d = before[k] - x.getBoundingClientRect().left; if (d) { x.style.transition = 'none'; x.style.transform = 'translateX(' + d + 'px)'; } });
        nav.offsetWidth;
        sibs.forEach(function (x) { x.style.transition = 'transform .2s ' + EASE; x.style.transform = ''; });
      }
      follow();
    });
    b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
  }

  function renderGroups() {
    var nav = $('groups'); nav.textContent = '';
    data.groups.forEach(function (g) {
      var b = el('button', 'group' + (g.id === data.active ? ' active' : ''), g.name);
      b.type = 'button'; b.dataset.id = g.id;
      b.addEventListener('click', function () { if (b._moved) { b._moved = false; return; } data.active = g.id; commit(); });
      sortGroup(b, nav);
      b.addEventListener('contextmenu', function (e) {
        e.preventDefault();
        var items = [['Umbenennen', function () { openGroup(g); }]];
        if (data.groups.length > 1) items.push(['Gruppe samt Kacheln löschen', function () {
          data.groups = data.groups.filter(function (x) { return x !== g; });
          if (data.active === g.id) data.active = data.groups[0].id;
          commit();
        }]);
        menu(e.clientX, e.clientY, items);
      });
      nav.appendChild(b);
    });
    var add = el('button', 'addgroup', '+'); add.type = 'button'; add.title = 'Neue Gruppe';
    add.addEventListener('click', function () { openGroup(null); });
    nav.appendChild(add);
  }

  function render() {
    applyOpts(); renderGroups();
    var grid = $('grid'); grid.textContent = '';
    var all = group().tiles, pp = perPage(), pages = pp ? Math.max(1, Math.ceil((all.length + 1) / pp)) : 1, pg = Math.max(0, Math.min(pages - 1, pageMap[group().id] || 0));
    pageMap[group().id] = pg; pageStart = pp ? pg * pp : 0;
    (pp ? all.slice(pageStart, pageStart + pp) : all).forEach(function (t) {
      var a = el('a', 'tile'); a.href = t.url; a.title = t.url;
      var th = el('div', 'thumb');
      if (t.image) th.style.backgroundImage = 'url("' + t.image.replace(/"/g, '%22') + '")';
      else if (t.icon) { var fv = el('div', 'fav'), im = new Image(); im.draggable = false; im.src = t.icon; fv.appendChild(im); th.appendChild(fv); }
      else {
        var letter = el('span', '', (t.title || '?').charAt(0).toUpperCase()); th.appendChild(letter);
        try {
          siteIcon(th, t.url);
        } catch (e) { /* Buchstabe bleibt */ }
      }
      a.append(th, el('div', 'name', t.title));
      a.addEventListener('contextmenu', function (e) { e.preventDefault(); tileMenu(e.clientX, e.clientY, t); });
      sortTile(a, t);
      grid.appendChild(a);
    });
    if (!pp || all.length < pageStart + pp) {
      var add = el('div', 'tile add');
      add.append(el('div', 'thumb', '+'), el('div', 'name', 'Hinzufügen'));
      add.addEventListener('click', function () { openTile(null); });
      grid.appendChild(add);
    }
    renderPages(pages, pg);
  }
  // Kacheln pro Seite (breit x hoch); bei "Automatisch" zaehlt die Breite des Fensters
  var pageMap = {}, pageStart = 0;
  function perPage() {
    var o = data.opts; if (!o.rows) return 0; var c = o.cols;
    if (!c) { var gap = o.size === 128 ? 18 : 22, w = Math.min(o.size === 128 ? 980 : 1500, innerWidth * 0.92); c = Math.max(1, Math.floor((w + gap) / (o.size + gap))); }
    return c * o.rows;
  }
  function gotoPage(n) { pageMap[group().id] = n; render(); }
  function renderPages(count, cur) {
    var nav = $('pages'); if (!nav) { nav = el('nav'); nav.id = 'pages'; grid.after(nav); }
    nav.textContent = ''; nav.hidden = count < 2; if (count < 2) return;
    for (var i = 0; i < count; i++) (function (n) { var b = el('button', n === cur ? 'on' : ''); b.type = 'button'; b.title = 'Seite ' + (n + 1) + ' von ' + count; b.addEventListener('click', function () { gotoPage(n); }); nav.appendChild(b); })(i);
  }
  var wheelT = 0;
  document.addEventListener('wheel', function (e) {
    if (!$('pages') || $('pages').hidden || e.ctrlKey || document.querySelector('dialog[open]')) return;
    if (!e.target.closest || !e.target.closest('#grid, #pages')) return;
    var pgs = $('pages').children.length, cur = pageMap[group().id] || 0, n = cur + (e.deltaY > 0 ? 1 : -1);
    if (n < 0 || n >= pgs || Date.now() - wheelT < 350) return; e.preventDefault(); wheelT = Date.now(); gotoPage(n);
  }, { passive: false });
  document.addEventListener('keydown', function (e) {
    if (!$('pages') || $('pages').hidden || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '')) return;
    var pgs = $('pages').children.length, cur = pageMap[group().id] || 0;
    if (e.key === 'ArrowRight' && cur < pgs - 1) gotoPage(cur + 1); else if (e.key === 'ArrowLeft' && cur > 0) gotoPage(cur - 1);
  });
  var rsT = 0; window.addEventListener('resize', function () { clearTimeout(rsT); rsT = setTimeout(function () { if (data && data.opts.rows && !data.opts.cols) render(); }, 200); });

  // Symbole der Seiten selbst holen und in der Kachel mitspeichern (so landen sie auch im Export). Gelingt es nicht, wird es nach 7 Tagen erneut versucht
  function normIcon(src) {
    return new Promise(function (ok, no) {
      var img = new Image();
      img.onload = function () {
        if (!img.naturalWidth) { no(); return; }
        var f = Math.min(1, 96 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * f)); c.height = Math.max(1, Math.round(img.naturalHeight * f));
        try { c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); var u = c.toDataURL('image/png'); if (u.length > 30000) u = c.toDataURL('image/webp', 0.8); if (u.length > 30000) no(); else ok(u); } catch (e) { no(); }
      };
      img.onerror = no; img.src = src;
    });
  }
  var iconRun = false;
  function ensureIcons() {
    if (iconRun || !window.raphtorAddon || !window.raphtorAddon.icon) return;
    var todo = [];
    data.groups.forEach(function (g) { g.tiles.forEach(function (t) { if (!t.image && !t.icon && (!t.iconTry || Date.now() - t.iconTry > 7 * 864e5)) todo.push(t); }); });
    if (!todo.length) return;
    iconRun = true; var i = 0, active = 0, changed = false;
    function next() {
      if (i >= todo.length && active === 0) { iconRun = false; if (changed) { save(); render(); } return; }
      while (active < 4 && i < todo.length) {
        (function (t) {
          active++;
          window.raphtorAddon.icon(t.url).then(function (src) { if (!src) throw new Error('keins'); return normIcon(src); })
            .then(function (u) { t.icon = u; t.iconTry = 0; changed = true; }, function () { t.iconTry = Date.now(); changed = true; })
            .then(function () { active--; next(); });
        })(todo[i++]);
      }
    }
    next();
  }

  // Symbol der Seite: Standardplatz, dann den Browser fragen (ab Raphtor 0.3.17), dann bekannte andere Plaetze
  var ICON_PATHS = ['/favicon.png', '/static/icons/favicon.ico', '/admin/img/favicons/favicon.ico', '/apple-touch-icon.png'];
  function loadIcon(src) {
    return new Promise(function (ok, no) {
      var img = new Image(); img.draggable = false;
      img.onload = function () { if (img.naturalWidth > 1) ok(img); else no(); };
      img.onerror = no;
      img.src = src;
    });
  }
  function siteIcon(th, url) {
    var origin = new URL(url).origin;
    loadIcon(origin + '/favicon.ico').catch(function () {
      var asked = window.raphtorAddon ? window.raphtorAddon.icon(url) : Promise.resolve(null);
      return asked.then(function (src) { if (!src) throw new Error('keins'); return loadIcon(src); });
    }).catch(function () {
      return ICON_PATHS.reduce(function (p, path) { return p.catch(function () { return loadIcon(origin + path); }); }, Promise.reject());
    }).then(function (img) {
      var f = el('div', 'fav'); f.appendChild(img); th.textContent = ''; th.appendChild(f);
    }, function () { /* Buchstabe bleibt */ });
  }

  // ---------------------------------------------------------------- Menue
  function menu(x, y, items) {
    var m = $('menu'); m.textContent = '';
    items.forEach(function (it) {
      if (!it) { m.appendChild(el('hr')); return; }
      if (typeof it === 'string') { m.appendChild(el('small', '', it)); return; }
      var b = el('button', '', it[0]); b.type = 'button';
      b.addEventListener('click', function () { m.hidden = true; it[1](); });
      m.appendChild(b);
    });
    m.hidden = false;
    m.style.left = Math.min(x, innerWidth - m.offsetWidth - 8) + 'px';
    m.style.top = Math.min(y, innerHeight - m.offsetHeight - 8) + 'px';
  }
  function remove(t) { var g = group(); g.tiles = g.tiles.filter(function (x) { return x !== t; }); commit(); }
  function moveTo(t, target) { var g = group(); g.tiles = g.tiles.filter(function (x) { return x !== t; }); target.tiles.push(t); commit(); }
  function tileMenu(x, y, t) {
    var items = [['Bearbeiten', function () { openTile(t); }], ['In neuem Tab öffnen', function () { window.open(t.url); }]];
    var others = data.groups.filter(function (g) { return g.id !== data.active; });
    if (others.length) { items.push(null, 'Verschieben nach'); others.forEach(function (g) { items.push([g.name, function () { moveTo(t, g); }]); }); }
    items.push(null, ['Löschen', function () { remove(t); }]);
    menu(x, y, items);
  }
  document.addEventListener('pointerdown', function (e) { if (!$('menu').contains(e.target)) $('menu').hidden = true; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') $('menu').hidden = true; });

  // ---------------------------------------------------------------- Verschieben (gedrueckt halten oder losziehen)
  function sortTile(a, item) {
    var timer = 0, down = false, drag = false, block = false, pid = 0, sx = 0, sy = 0, ox = 0, oy = 0, lx = 0, ly = 0, last = null, over = null;
    function follow() { a.style.transform = 'translate(' + (lx - sx - (a.offsetLeft - ox)) + 'px,' + (ly - sy - (a.offsetTop - oy)) + 'px) scale(1.05)'; }
    function lift() {
      clearTimeout(timer);
      if (!down || drag) return;
      drag = true; block = true; ox = a.offsetLeft; oy = a.offsetTop;
      a.classList.add('drag'); a.style.transition = 'transform .16s ' + EASE; a.style.transform = 'scale(1.05)';
    }
    function place(target) {
      var g = a.parentNode, tiles = Array.prototype.filter.call(g.children, function (x) { return x !== a; });
      var before = tiles.map(function (x) { var r = x.getBoundingClientRect(); return [r.left, r.top]; });
      var forward = a.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING;
      g.insertBefore(a, forward ? target.nextSibling : target);
      a.setPointerCapture(pid);
      var moved = tiles.filter(function (x, k) {
        x.style.transition = 'none'; x.style.transform = '';
        var r = x.getBoundingClientRect(), dx = before[k][0] - r.left, dy = before[k][1] - r.top;
        if (dx || dy) x.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
        return dx || dy;
      });
      g.offsetWidth; // Startlage uebernehmen, bevor die Bewegung beginnt
      moved.forEach(function (x) { x.style.transition = 'transform .24s ' + EASE; x.style.transform = ''; });
    }
    function under() {
      var base = (a.offsetParent || document.body).getBoundingClientRect(), x = lx - base.left, y = ly - base.top;
      return Array.prototype.filter.call(a.parentNode.children, function (t) {
        return t !== a && t.item && x >= t.offsetLeft && x <= t.offsetLeft + t.offsetWidth && y >= t.offsetTop && y <= t.offsetTop + t.offsetHeight;
      })[0] || null;
    }
    function groupUnder() {
      return Array.prototype.filter.call(document.querySelectorAll('.group'), function (b) {
        var r = b.getBoundingClientRect(); return b.dataset.id !== data.active && lx >= r.left && lx <= r.right && ly >= r.top && ly <= r.bottom;
      })[0] || null;
    }
    function end() {
      clearTimeout(timer); down = false;
      if (!drag) return;
      drag = false;
      var target = over && data.groups.filter(function (g) { return g.id === over.dataset.id; })[0];
      if (over) { over.classList.remove('drop'); over = null; }
      if (target) { moveTo(item, target); return; }
      a.classList.remove('drag'); a.style.zIndex = 10;
      a.style.transition = 'transform .24s ' + EASE; a.style.transform = '';
      var g = a.parentNode;
      var order = Array.prototype.filter.call(g.children, function (x) { return x.item; }).map(function (x) { return x.item; });
      var allT = group().tiles, part = allT.slice(pageStart, pageStart + order.length);
      if (order.length === part.length && part.every(function (x) { return order.indexOf(x) >= 0; })) { group().tiles = allT.slice(0, pageStart).concat(order, allT.slice(pageStart + order.length)); save(); }
      setTimeout(function () {
        block = false;
        if (drag) return;
        a.style.zIndex = '';
        Array.prototype.forEach.call(g.children, function (x) { x.style.transition = ''; x.style.transform = ''; });
      }, 260);
    }
    a.item = item;
    a.draggable = false;
    a.addEventListener('dragstart', function (e) { e.preventDefault(); });
    a.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || e.ctrlKey || e.shiftKey) return;
      down = true; block = false; last = null; pid = e.pointerId; sx = lx = e.clientX; sy = ly = e.clientY;
      a.setPointerCapture(pid);
      clearTimeout(timer); timer = setTimeout(lift, 300);
    });
    a.addEventListener('pointermove', function (e) {
      if (!down) return;
      lx = e.clientX; ly = e.clientY;
      if (!drag) { if (Math.abs(lx - sx) < 8 && Math.abs(ly - sy) < 8) return; lift(); }
      a.style.transition = 'none';
      var g = groupUnder();
      if (over && over !== g) over.classList.remove('drop');
      over = g; if (over) over.classList.add('drop');
      var target = under();
      if (target && target !== last) { place(target); last = under(); }
      else if (!target) last = null;
      follow();
    });
    a.addEventListener('pointerup', end);
    a.addEventListener('pointercancel', end);
    a.addEventListener('click', function (e) { if (block) { e.preventDefault(); block = false; } });
  }

  // ---------------------------------------------------------------- Dialoge
  function openDialog(id) { var d = $(id); if (d.open) d.close(); d.showModal(); }
  function openTile(t, title, url) {
    editing = t;
    $('th').textContent = t ? 'Kachel bearbeiten' : 'Kachel hinzufügen';
    $('tn').value = t ? t.title : title || '';
    $('tu').value = t ? t.url : url || '';
    $('ti').value = t ? t.image : '';
    $('tf').value = '';
    openDialog('tiledlg'); $('tn').focus();
  }
  function openGroup(g) {
    editGroup = g;
    $('gh').textContent = g ? 'Gruppe umbenennen' : 'Neue Gruppe';
    $('gn').value = g ? g.name : '';
    openDialog('groupdlg'); $('gn').focus();
  }
  // Bild verkleinern, damit es in den Speicher passt
  function shrink(file, max, done) {
    var r = new FileReader();
    r.onload = function () {
      var img = new Image();
      img.onload = function () {
        var f = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * f)); c.height = Math.max(1, Math.round(img.height * f));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        done(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = function () { toast('Das Bild lässt sich nicht lesen.'); };
      img.src = r.result;
    };
    r.readAsDataURL(file);
  }

  $('tf').addEventListener('change', function () { if (this.files[0]) shrink(this.files[0], 600, function (u) { $('ti').value = u; }); });
  $('tileform').addEventListener('submit', function (e) {
    e.preventDefault();
    var url = norm($('tu').value); if (!url) { toast('Bitte eine Webadresse eingeben.'); return; }
    var image = $('ti').value.trim(); if (image && !/^(https?:|data:image\/)/i.test(image)) image = norm(image);
    var v = { title: $('tn').value.trim() || hostName(url), url: url, image: image };
    if (editing && editing.url !== url) { editing.icon = ''; editing.iconTry = 0; }
    if (editing) Object.assign(editing, v); else { group().tiles.push(Object.assign({ id: uid() }, v)); pageMap[group().id] = 1e6; }
    editing = null; $('tiledlg').close(); commit();
  });
  $('groupform').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('gn').value.trim(); if (!name) return;
    if (editGroup) editGroup.name = name;
    else { var g = { id: uid(), name: name, tiles: [] }; data.groups.push(g); data.active = g.id; }
    editGroup = null; $('groupdlg').close(); commit();
  });
  document.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', function () { b.closest('dialog').close(); }); });

  // ---------------------------------------------------------------- Einstellungen
  $('gear').addEventListener('click', function () {
    var o = data.opts;
    $('osize').value = o.size; $('ocols').value = o.cols; $('orows').value = o.rows; $('obg').value = o.bg; $('osearch').checked = o.search; $('oclock').checked = o.clock; $('obgfile').value = '';
    openDialog('setdlg');
  });
  function setOpt(key, value) { data.opts[key] = value; save(); applyOpts(); }
  $('osize').addEventListener('change', function () { setOpt('size', Number(this.value)); });
  (function () { var oc = $('ocols'), or2 = $('orows'), i; oc.appendChild(new Option('Automatisch', 0)); for (i = 2; i <= 12; i++) oc.appendChild(new Option(String(i), i)); or2.appendChild(new Option('Alle auf einer Seite', 0)); for (i = 1; i <= 10; i++) or2.appendChild(new Option(String(i), i)); })();
  $('ocols').addEventListener('change', function () { setOpt('cols', Number(this.value)); pageMap = {}; render(); });
  $('orows').addEventListener('change', function () { setOpt('rows', Number(this.value)); pageMap = {}; render(); });
  $('obg').addEventListener('change', function () { setOpt('bg', this.value); if (this.value === 'image' && !data.opts.bgImage) $('obgfile').click(); });
  $('osearch').addEventListener('change', function () { setOpt('search', this.checked); });
  $('oclock').addEventListener('change', function () { setOpt('clock', this.checked); });
  $('obgfile').addEventListener('change', function () {
    if (this.files[0]) shrink(this.files[0], 1920, function (u) { data.opts.bg = 'image'; $('obg').value = 'image'; setOpt('bgImage', u); });
  });
  $('export').addEventListener('click', function () {
    var a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    a.download = 'speed-dial.json'; document.body.appendChild(a); a.click(); a.remove();
  });
  $('importbtn').addEventListener('click', function () { $('import').click(); });
  // Import: eigene Datei (ersetzt alles) oder fremde Listen (werden hinzugefuegt): JSON anderer Speed-Dial-Erweiterungen, Chrome-Lesezeichen (JSON und HTML), einfache Adresslisten
  var COLL = /^(children|dials|items|bookmarks|tiles|sites|links|entries|groups|folders|categories|roots|speeddials|speed_dials|data|list|urls)$/i;
  function nameOf(o) { var n = o.name || o.title || o.groupName || o.group_name || o.label || o.text; return typeof n === 'string' ? n.trim() : ''; }
  function urlOf(o) { var u = o.url || o.href || o.uri || o.link || o.address; return typeof u === 'string' && /^https?:\/\//i.test(u.trim()) ? u.trim() : ''; }
  function imgOf(o) { var i = o.image || o.thumbnail || o.thumb || o.icon || o.img || ''; if (typeof i !== 'string') return ''; return /^data:image\//i.test(i) && i.length < 60000 ? i : ''; }
  function walkJson(node, gname, out, depth) {
    if (depth > 12 || out.count > 2000) return;
    if (Array.isArray(node)) { node.forEach(function (x) { walkJson(x, gname, out, depth + 1); }); return; }
    if (!node || typeof node !== 'object') return;
    var u = urlOf(node), isFolder = node.type === 'folder' || Object.keys(node).some(function (k) { return COLL.test(k) && node[k] && typeof node[k] === 'object'; });
    if (u && !isFolder) { (out.map[gname] = out.map[gname] || []).push({ title: nameOf(node), url: u, image: imgOf(node) }); out.count++; return; }
    var g = gname, own = nameOf(node);
    if (isFolder && own && !/^(bookmark bar|bookmarks bar|lesezeichenleiste|other bookmarks|weitere lesezeichen|mobile bookmarks|roots)$/i.test(own)) g = own;
    Object.keys(node).forEach(function (k) { var v = node[k]; if (v && typeof v === 'object') walkJson(v, g, out, depth + 1); });
  }
  // Speed Dial 2 (Chrome-Erweiterung): { dials: [{ idgroup, position, title, url, thumbnail }], groups: [{ id, title, position }] }
  function parseDials(d, out) {
    var names = {}, gpos = {};
    (Array.isArray(d.groups) ? d.groups : []).forEach(function (g, i) { if (g && typeof g === 'object' && g.id != null) { names[String(g.id)] = nameOf(g) || 'Gruppe ' + g.id; var p = Number(g.position); gpos[String(g.id)] = isNaN(p) ? i : p; } });
    var pos = function (x) { var p = Number(x.position); return isNaN(p) ? 998 : p; };
    var key = function (x) { var v = x.idgroup != null ? x.idgroup : x.groupId != null ? x.groupId : x.group_id != null ? x.group_id : x.idGroup; return String(v == null ? 0 : v); };
    var dials = d.dials.filter(function (x) { return x && typeof x === 'object' && urlOf(x); });
    var keys = []; dials.forEach(function (x) { if (keys.indexOf(key(x)) < 0) keys.push(key(x)); });
    keys.sort(function (a, b) { return (gpos[a] == null ? 999 : gpos[a]) - (gpos[b] == null ? 999 : gpos[b]); });
    keys.forEach(function (k) {
      var nm = names[k] || (k === '0' ? 'Startseite' : 'Gruppe ' + k);
      dials.filter(function (x) { return key(x) === k; }).sort(function (a, b) { return pos(a) - pos(b) || (Number(a.id) || 0) - (Number(b.id) || 0); }).forEach(function (x) {
        if (out.count > 2000) return; (out.map[nm] = out.map[nm] || []).push({ title: nameOf(x), url: urlOf(x), image: imgOf(x) }); out.count++;
      });
    });
  }
  function parseImport(text) {
    var out = { map: {}, count: 0 }, t = text.replace(/^\uFEFF/, '').trim();
    if (/^[\[{]/.test(t)) { var j = JSON.parse(t); if (j && Array.isArray(j.dials) && j.dials.some(function (x) { return x && urlOf(x); })) parseDials(j, out); else walkJson(j, 'Importiert', out, 0); }
    else if (/<a\s[^>]*href/i.test(t)) {
      var doc = new DOMParser().parseFromString(t, 'text/html');
      Array.prototype.forEach.call(doc.querySelectorAll('a[href]'), function (a) {
        var u = (a.getAttribute('href') || '').trim(); if (!/^https?:\/\//i.test(u) || out.count > 2000) return;
        var dl = a.closest('dl'), h = dl && dl.previousElementSibling, g = 'Importiert';
        while (dl && !(h && /^H[1-6]$/.test(h.tagName))) { dl = dl.parentElement && dl.parentElement.closest('dl'); h = dl && dl.previousElementSibling; }
        if (h && /^H[1-6]$/.test(h.tagName)) { var n = h.textContent.trim(); if (n && !/^(bookmark bar|bookmarks bar|lesezeichenleiste|other bookmarks|weitere lesezeichen|bookmarks|lesezeichen)$/i.test(n)) g = n; }
        (out.map[g] = out.map[g] || []).push({ title: a.textContent.trim(), url: u, image: '' }); out.count++;
      });
    } else {
      (t.match(/https?:\/\/[^\s"'<>]+/g) || []).slice(0, 2000).forEach(function (u) { (out.map.Importiert = out.map.Importiert || []).push({ title: '', url: u, image: '' }); out.count++; });
    }
    return out;
  }
  function mergeImport(out) {
    var added = 0, groups = 0;
    Object.keys(out.map).forEach(function (name) {
      var g = data.groups.filter(function (x) { return x.name.toLowerCase() === name.slice(0, 30).toLowerCase(); })[0];
      if (!g) { g = { id: uid(), name: name.slice(0, 30) || 'Importiert', tiles: [] }; data.groups.push(g); groups++; }
      out.map[name].forEach(function (it) {
        var url = norm(it.url); if (!url || g.tiles.some(function (x) { return x.url === url; })) return;
        var t = makeTile(it.title, url, g.tiles.length); if (it.image) t.image = it.image; g.tiles.push(t); added++;
      });
    });
    return { added: added, groups: groups };
  }
  $('import').addEventListener('change', function () {
    var file = this.files[0]; this.value = '';
    if (!file) return;
    file.text().then(function (s) {
      var own = null; try { var d = JSON.parse(s.replace(/^\uFEFF/, '')); if (d && Array.isArray(d.groups) && d.groups.some(function (g) { return g && Array.isArray(g.tiles); })) own = d; } catch (e) { /* fremdes Format */ }
      var before = JSON.parse(JSON.stringify(data));
      if (own) { data = clean(own); if (!save()) { data = before; return; } render(); toast('Importiert.'); setTimeout(ensureIcons, 300); return; }
      var out = parseImport(s); if (!out.count) throw new Error('leer');
      var r = mergeImport(out); data = clean(data);
      if (!save()) { data = before; return; }
      render(); setTimeout(ensureIcons, 300); toast(r.added + ' Kacheln übernommen' + (r.groups ? ', ' + r.groups + ' neue Gruppe' + (r.groups > 1 ? 'n' : '') : '') + (out.count > r.added ? ' (' + (out.count - r.added) + ' schon vorhanden)' : '') + '.');
    }).catch(function () { toast('In dieser Datei habe ich keine Seiten gefunden.'); });
  });

  // ---------------------------------------------------------------- Suche, Uhr, Schnittstelle zum Browser
  $('search').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = $('q').value.trim(); if (!v) return;
    if (/^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(v)) location.href = norm(v);
    else location.href = 'https://www.google.com/search?q=' + encodeURIComponent(v);
  });
  function tick() { $('clock').textContent = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); }

  // Aufgerufen vom Browser: "Neue Kachel anlegen" im 3-Punkte-Menue
  window.__addTile = function (title, url) { if (data) openTile(null, title, url); };

  window.addEventListener('storage', function (e) { if (e.key === KEY) { var d = read(); if (d) { d.active = data.active; data = clean(d); render(); } } });

  function start(tiles) {
    data = clean({ groups: [{ id: uid(), name: 'Start', tiles: tiles }] });
    save(); render(); setTimeout(ensureIcons, 1500);
  }
  tick(); setInterval(tick, 10000);
  data = read();
  if (data) { render(); setTimeout(ensureIcons, 1500); }
  else {
    // Erster Start: die bisherigen Kacheln der eingebauten Startseite uebernehmen
    var defaults = DEFAULT_TILES.map(function (d, i) { return makeTile(d[0], d[1], i); });
    fetch('seed.json').then(function (r) { return r.json(); }).then(function (s) {
      var tiles = (s.tiles || []).map(function (t, i) { var u = norm(t.url); return u ? makeTile(t.title, u, i) : null; }).filter(Boolean);
      start(tiles.length ? tiles : defaults);
    }).catch(function () { start(defaults); });
  }
})();
