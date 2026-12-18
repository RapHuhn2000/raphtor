(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var LABELS = { '--c-deep': 'Fensterrahmen', '--c-tab': 'Tabs', '--c-tabhover': 'Tab, Maus darüber', '--c-panel': 'Aktiver Tab und Leiste', '--c-hover': 'Knöpfe, Maus darüber', '--c-input': 'Adressfeld', '--c-menu': 'Menüs', '--c-line': 'Linien', '--c-hover2': 'Auswahl', '--c-hover3': 'Auswahl, kräftiger', '--c-sel': 'Markierung' };
  var VARS = Object.keys(LABELS);
  var FXN = { none: 'Keine', glow: 'Sanftes Leuchten', flicker: 'Flackern (wie Kaminfeuer)', drift: 'Treibende Farbflecken', snow: 'Schnee', stars: 'Sterne', embers: 'Glut', rain: 'Regen', fireflies: 'Glühwürmchen', aurora: 'Nordlicht', bubbles: 'Blasen', petals: 'Blütenblätter', comets: 'Sternschnuppen', sparkle: 'Funkeln', waves: 'Wellen', grid: 'Neon-Gitter' };
  var CANV = ['snow', 'stars', 'embers', 'rain', 'fireflies', 'bubbles', 'petals', 'comets', 'sparkle'];
  var d = null, mine = [], liveT = 0, info = null;

  function fromPreset(p) { var g = DColor.derive(p.base, p.accent, p.lum); return { name: p.name, accent: p.accent, vars: g.vars, bg: g.bg, fx: { type: p.fx.type, color: p.fx.color, speed: p.fx.speed, amount: p.fx.amount }, base: p.base, lum: p.lum }; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function strip(o) { return { name: o.name, accent: o.accent, vars: o.vars, bg: o.bg, fx: o.fx, img: o.img || null }; }

  // ---- Vorschau (Farben als CSS-Variablen + kleine Teilchen-Animation)
  var pv = $('pv'), pc = pv.getContext('2d'), ps = [], raf = 0, last = 0, PW = 0, PH = 0;
  function pvSize() { var r = window.devicePixelRatio || 1, b = pv.getBoundingClientRect(); PW = Math.max(1, b.width); PH = Math.max(1, b.height); pv.width = Math.round(PW * r); pv.height = Math.round(PH * r); pc.setTransform(r, 0, 0, r, 0, 0); }
  function mkp(t, init) {
    var p = { x: Math.random() * PW, y: init ? Math.random() * PH : -6, r: 1 + Math.random() * 2, v: 0.3 + Math.random() * 0.6, ph: Math.random() * 6.28, a: Math.random() * 6.28 };
    if (t === 'embers') { p.y = init ? Math.random() * PH : PH + 6; } if (t === 'rain') { p.r = 8 + Math.random() * 10; p.v = 5 + Math.random() * 4; } if (t === 'stars' || t === 'fireflies' || t === 'sparkle') p.y = Math.random() * PH;
    if (t === 'bubbles') { p.y = init ? Math.random() * PH : PH + 12; p.r = 3 + Math.random() * 8; }
    if (t === 'petals') { p.r = 3 + Math.random() * 3; p.x = Math.random() * (PW + 80) - 40; }
    if (t === 'comets') { p.r = 30 + Math.random() * 40; p.v = 4 + Math.random() * 3; p.x = Math.random() * PW * 1.2; p.y = init ? Math.random() * PH : -10; p.on = Math.random() * 120; }
    return p;
  }
  function pvBuild() {
    cancelAnimationFrame(raf); raf = 0; pc.clearRect(0, 0, PW, PH); var t = d.fx.type; if (CANV.indexOf(t) < 0) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var n = Math.round((t === 'stars' || t === 'sparkle' ? 20 : 10) + d.fx.amount * (t === 'comets' ? 4 : 60)); ps = []; for (var i = 0; i < n; i++) ps.push(mkp(t, true)); raf = requestAnimationFrame(pvFrame);
  }
  function pvFrame(ts) {
    raf = requestAnimationFrame(pvFrame); if (document.hidden || ts - last < 33) return; var dt = Math.min((ts - last) / 16.7, 3); last = ts; var t = d.fx.type, sp = d.fx.speed;
    pc.clearRect(0, 0, PW, PH); pc.fillStyle = d.fx.color; pc.strokeStyle = d.fx.color;
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i]; p.ph += 0.02 * sp * dt;
      if (t === 'snow') { p.y += p.v * sp * dt; p.x += Math.sin(p.ph) * 0.4 * dt; pc.globalAlpha = 0.6; pc.beginPath(); pc.arc(p.x, p.y, p.r, 0, 6.283); pc.fill(); if (p.y > PH + 6) ps[i] = mkp(t, false); }
      else if (t === 'embers') { p.y -= p.v * sp * dt; p.x += Math.sin(p.ph) * 0.5 * dt; pc.globalAlpha = Math.max(0, p.y / PH) * 0.8; pc.beginPath(); pc.arc(p.x, p.y, p.r * 0.8, 0, 6.283); pc.fill(); if (p.y < -6) ps[i] = mkp(t, false); }
      else if (t === 'rain') { p.y += p.v * sp * dt; pc.globalAlpha = 0.3; pc.beginPath(); pc.moveTo(p.x, p.y); pc.lineTo(p.x + p.r * 0.1, p.y - p.r); pc.stroke(); if (p.y > PH + 12) ps[i] = mkp(t, false); }
      else if (t === 'stars') { pc.globalAlpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(p.ph * 2)); pc.beginPath(); pc.arc(p.x, p.y, p.r * 0.6, 0, 6.283); pc.fill(); }
      else if (t === 'bubbles') { p.y -= p.v * sp * dt; p.x += Math.sin(p.ph) * 0.4 * dt; pc.globalAlpha = 0.5; pc.lineWidth = 1; pc.beginPath(); pc.arc(p.x, p.y, p.r, 0, 6.283); pc.stroke(); if (p.y < -15) ps[i] = mkp(t, false); }
      else if (t === 'petals') { p.y += p.v * sp * dt; p.x += (Math.sin(p.ph) * 0.7 + 0.4) * dt; p.a += 0.02 * dt; pc.globalAlpha = 0.65; pc.save(); pc.translate(p.x, p.y); pc.rotate(p.a); pc.scale(1, 0.55); pc.beginPath(); pc.arc(0, 0, p.r, 0, 6.283); pc.fill(); pc.restore(); if (p.y > PH + 10 || p.x > PW + 40) ps[i] = mkp(t, false); }
      else if (t === 'comets') { if (p.on > 0) { p.on -= dt; continue; } p.x -= p.v * sp * dt * 0.6; p.y += p.v * sp * dt * 0.6; var gr = pc.createLinearGradient(p.x, p.y, p.x + p.r * 0.7, p.y - p.r * 0.7); gr.addColorStop(0, d.fx.color); gr.addColorStop(1, 'rgba(255,255,255,0)'); pc.globalAlpha = 0.8; pc.strokeStyle = gr; pc.lineWidth = 1.4; pc.beginPath(); pc.moveTo(p.x, p.y); pc.lineTo(p.x + p.r * 0.7, p.y - p.r * 0.7); pc.stroke(); pc.strokeStyle = d.fx.color; if (p.y > PH + 10 || p.x < -60) { ps[i] = mkp(t, false); ps[i].on = 30 + Math.random() * 200; } }
      else if (t === 'sparkle') { var sv = Math.max(0, Math.sin(p.ph * 1.2)); pc.globalAlpha = sv; var q = p.r * (0.3 + sv) * 0.7; pc.beginPath(); pc.moveTo(p.x - q * 2, p.y); pc.lineTo(p.x, p.y - q * 0.25); pc.lineTo(p.x + q * 2, p.y); pc.lineTo(p.x, p.y + q * 0.25); pc.closePath(); pc.moveTo(p.x, p.y - q * 2); pc.lineTo(p.x + q * 0.25, p.y); pc.lineTo(p.x, p.y + q * 2); pc.lineTo(p.x - q * 0.25, p.y); pc.closePath(); pc.fill(); }
      else if (t === 'fireflies') { p.a += (Math.random() - 0.5) * 0.25 * dt; p.x = (p.x + Math.cos(p.a) * p.v * sp * dt + PW) % PW; p.y = (p.y + Math.sin(p.a) * p.v * sp * dt + PH) % PH; pc.globalAlpha = 0.15 + 0.7 * Math.max(0, Math.sin(p.ph * 1.5)); pc.shadowColor = d.fx.color; pc.shadowBlur = 8; pc.beginPath(); pc.arc(p.x, p.y, p.r, 0, 6.283); pc.fill(); pc.shadowBlur = 0; }
    }
    pc.globalAlpha = 1;
  }

  function paint() {
    var m = $('mock').style; VARS.forEach(function (k) { m.setProperty(k, d.vars[k]); });
    m.setProperty('--accent', d.accent); m.setProperty('--c1', d.bg[0]); m.setProperty('--c2', d.bg[1]); m.setProperty('--fx', d.fx.color); m.setProperty('--spd', d.fx.speed);
    var mp = $('mock').querySelector('.m-page'); mp.dataset.fx = d.fx.type;
    if (d.img && d.img.data) { mp.dataset.img = d.img.motion; mp.querySelector('.m-img > div').style.backgroundImage = 'url("' + d.img.data + '")'; m.setProperty('--ib', (d.img.blur / 4) + 'px'); m.setProperty('--idim', d.img.dim); m.setProperty('--ix', (d.img.x == null ? 50 : d.img.x) + '%'); m.setProperty('--iy', (d.img.y == null ? 50 : d.img.y) + '%'); m.setProperty('--iz', d.img.zoom || 1.12); } else { delete mp.dataset.img; }
    $('swatch').textContent = ''; [d.vars['--c-deep'], d.vars['--c-panel'], d.vars['--c-hover'], d.vars['--c-sel'], d.accent, d.bg[0], d.fx.color].forEach(function (c) { var i = document.createElement('i'); i.style.background = c; i.title = c; $('swatch').appendChild(i); });
    pvSize(); pvBuild();
  }
  function fill() {
    $('name').value = d.name; $('acc').value = d.accent; if (d.base) $('base').value = d.base; $('lum').value = d.lum == null ? 5 : d.lum;
    var cols = $('cols'); cols.textContent = '';
    VARS.forEach(function (k) { cols.appendChild(colorRow(LABELS[k], d.vars[k], function (v) { d.vars[k] = v; changed(); })); });
    cols.appendChild(colorRow('Akzentfarbe', d.accent, function (v) { d.accent = v; $('acc').value = v; changed(); }));
    cols.appendChild(colorRow('Startseite, Farbe 1', d.bg[0], function (v) { d.bg[0] = v; changed(); }));
    cols.appendChild(colorRow('Startseite, Farbe 2', d.bg[1], function (v) { d.bg[1] = v; changed(); }));
    $('bgname').textContent = d.img ? 'Bild geladen' : 'Kein Bild'; if (d.img) { $('bgblur').value = d.img.blur; $('bgdim').value = Math.round(d.img.dim * 100); $('bgmot').value = d.img.motion; $('bgzoom').value = Math.round((d.img.zoom || 1.12) * 100); }
    $('fxtype').value = d.fx.type; $('fxcol').value = d.fx.color; $('fxspd').value = Math.round(d.fx.speed * 10); $('fxamt').value = Math.round(d.fx.amount * 10);
    paint();
  }
  function colorRow(label, val, on) { var l = document.createElement('label'), s = document.createElement('span'), i = document.createElement('input'); s.textContent = label; i.type = 'color'; i.value = val; i.addEventListener('input', function () { on(i.value); }); l.appendChild(s); l.appendChild(i); return l; }
  function changed() { paint(); if ($('live').checked) { clearTimeout(liveT); liveT = setTimeout(apply, 450); } }
  function say(t) { $('msg').textContent = t; }

  async function apply() { try { await raphtor.design.apply(strip(d)); say('Angewendet. Du siehst es jetzt in Raphtor.'); refreshActive(); } catch (e) { say('Das hat nicht geklappt: ' + (e && e.message ? e.message : 'unbekannt')); } }
  async function refreshActive() { try { info = await raphtor.design.get(); var n = info.design === 'custom' && info.custom ? 'Eigenes Design: ' + info.custom.name : (info.builtin[info.design] ? info.builtin[info.design].name : info.design); $('active').textContent = 'Aktiv: ' + n; } catch (e) { $('active').textContent = 'Nicht verfügbar'; } }

  // ---- Listen
  function item(o, onPick, onDel, sel) {
    var b = document.createElement('div'); b.className = 'item' + (sel ? ' sel' : ''); b.tabIndex = 0;
    var sw = document.createElement('span'); sw.className = 'sw'; [o.vars['--c-deep'], o.vars['--c-panel'], o.accent].forEach(function (c) { var i = document.createElement('i'); i.style.background = c; sw.appendChild(i); });
    var nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = o.name; b.appendChild(sw); b.appendChild(nm);
    if (onDel) { var x = document.createElement('button'); x.className = 'del'; x.type = 'button'; x.textContent = '×'; x.title = 'Löschen'; x.addEventListener('click', function (e) { e.stopPropagation(); onDel(); }); b.appendChild(x); }
    b.addEventListener('click', onPick); b.addEventListener('keydown', function (e) { if (e.key === 'Enter') onPick(); }); return b;
  }
  var presetObjs = window.PRESETS.map(fromPreset);
  function lists() {
    var pl = $('presets'); pl.textContent = ''; presetObjs.forEach(function (p) { pl.appendChild(item(p, function () { d = clone(p); fill(); if ($('live').checked) apply(); }, null, d && d.name === p.name)); });
    var ml = $('mine'); ml.textContent = ''; $('nomine').hidden = mine.length > 0;
    mine.forEach(function (o, i) { ml.appendChild(item(o, function () { d = clone(o); fill(); if ($('live').checked) apply(); }, function () { mine.splice(i, 1); persist(); lists(); }, d && d.name === o.name)); });
  }
  async function persist() { try { await raphtor.storage.set('designs', mine); } catch (e) { say('Speichern hat nicht geklappt.'); } }
  async function load() { try { var m = await raphtor.storage.get('designs'); if (Array.isArray(m)) mine = m.filter(function (o) { return o && o.vars && o.accent; }).slice(0, 60); } catch (e) { /* leer */ } }

  // ---- Bedienung
  $('name').addEventListener('input', function () { d.name = $('name').value.trim() || 'Mein Design'; });
  $('gen').addEventListener('click', function () { var g = DColor.derive($('base').value, $('acc').value, Number($('lum').value)); d.vars = g.vars; d.bg = g.bg; d.accent = $('acc').value; d.base = $('base').value; d.lum = Number($('lum').value); fill(); changed(); });
  $('lum').addEventListener('input', function () { $('gen').click(); }); $('base').addEventListener('input', function () { $('gen').click(); }); $('acc').addEventListener('input', function () { $('gen').click(); });
  $('fxtype').addEventListener('change', function () { d.fx.type = $('fxtype').value; changed(); }); $('fxcol').addEventListener('input', function () { d.fx.color = $('fxcol').value; changed(); });
  $('fxspd').addEventListener('input', function () { d.fx.speed = Number($('fxspd').value) / 10; changed(); }); $('fxamt').addEventListener('input', function () { d.fx.amount = Number($('fxamt').value) / 10; changed(); });
  function imgSet() { if (!d.img) return; d.img.blur = Number($('bgblur').value); d.img.dim = Number($('bgdim').value) / 100; d.img.motion = $('bgmot').value; d.img.zoom = Number($('bgzoom').value) / 100; changed(); }
  ['bgblur', 'bgdim', 'bgzoom'].forEach(function (i) { $(i).addEventListener('input', imgSet); }); $('bgmot').addEventListener('change', imgSet);
  $('bgrm').addEventListener('click', function () { d.img = null; fill(); changed(); });
  $('bgfile').addEventListener('change', function () {
    var f = $('bgfile').files && $('bgfile').files[0]; if (!f) return; var rd = new FileReader();
    rd.onload = function () { var im = new Image(); im.onload = function () {
      var sc = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * sc)); c.height = Math.max(1, Math.round(im.height * sc)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      var q = 0.85, url = c.toDataURL('image/jpeg', q); while (url.length > 2800000 && q > 0.3) { q -= 0.1; url = c.toDataURL('image/jpeg', q); }
      if (url.length > 2800000) { say('Das Bild ist zu groß, bitte ein kleineres nehmen.'); return; }
      d.img = { data: url, blur: Number($('bgblur').value), dim: Number($('bgdim').value) / 100, motion: $('bgmot').value, x: 50, y: 50, zoom: Number($('bgzoom').value) / 100 }; $('bgname').textContent = 'Bild geladen'; changed(); say('Bild übernommen. Unschärfe, Abdunkeln und Bewegung stellst du hier ein.');
    }; im.onerror = function () { say('Dieses Bild kann ich nicht lesen.'); }; im.src = String(rd.result); };
    rd.readAsDataURL(f); $('bgfile').value = '';
  });
  // Bild im Vorschaufenster mit der Maus verschieben
  (function () {
    var mp = $('mock').querySelector('.m-page'), g = null;
    mp.addEventListener('pointerdown', function (e) { if (!d || !d.img) return; g = { x: e.clientX, y: e.clientY, ix: d.img.x == null ? 50 : d.img.x, iy: d.img.y == null ? 50 : d.img.y }; mp.classList.add('drag'); try { mp.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } e.preventDefault(); });
    mp.addEventListener('pointermove', function (e) { if (!g) return; var b = mp.getBoundingClientRect(); d.img.x = Math.max(0, Math.min(100, g.ix - (e.clientX - g.x) / b.width * 100)); d.img.y = Math.max(0, Math.min(100, g.iy - (e.clientY - g.y) / b.height * 100)); var m = $('mock').style; m.setProperty('--ix', d.img.x + '%'); m.setProperty('--iy', d.img.y + '%'); });
    function up() { if (!g) return; g = null; mp.classList.remove('drag'); changed(); }
    mp.addEventListener('pointerup', up); mp.addEventListener('pointercancel', up);
  })();
  $('apply').addEventListener('click', apply);
  $('reset').addEventListener('click', async function () { try { await raphtor.design.clear('violet'); say('Zurückgesetzt auf das Standard-Design.'); refreshActive(); } catch (e) { say('Das hat nicht geklappt.'); } });
  $('save').addEventListener('click', function () { var o = clone(strip(d)); o.name = d.name; var i = mine.findIndex(function (x) { return x.name === o.name; }); if (i >= 0) mine[i] = o; else mine.unshift(o); mine = mine.slice(0, 60); persist(); lists(); say('Gespeichert unter „' + o.name + '“.'); });
  $('copy').addEventListener('click', async function () { try { await raphtor.clipboard.write(JSON.stringify(strip(d))); say('Design-Text kopiert. Schick ihn weiter, der andere fügt ihn unter „Speichern und teilen“ ein.'); } catch (e) { say('Kopieren hat nicht geklappt.'); } });
  $('doimp').addEventListener('click', function () {
    try { var o = JSON.parse($('imp').value), hx = /^#[0-9a-f]{6}$/i; if (!o || !o.vars || !hx.test(o.accent)) throw 1; VARS.forEach(function (k) { if (!hx.test(o.vars[k])) throw 1; });
      var f = o.fx || {}; d = { name: String(o.name || 'Importiert').slice(0, 40), accent: o.accent, vars: o.vars, bg: Array.isArray(o.bg) && o.bg.length === 2 && o.bg.every(function (c) { return hx.test(c); }) ? o.bg : [o.vars['--c-panel'], o.vars['--c-deep']], fx: { type: FXN[f.type] ? f.type : 'glow', color: hx.test(f.color) ? f.color : o.accent, speed: Math.max(0.3, Math.min(3, Number(f.speed) || 1)), amount: Math.max(0, Math.min(1, isNaN(Number(f.amount)) ? 0.5 : Number(f.amount))) } };
      fill(); lists(); $('imp').value = ''; say('Design geladen. Mit „Anwenden“ übernimmst du es.'); } catch (e) { say('Das ist kein gültiger Design-Text.'); }
  });
  $('img').addEventListener('change', function () {
    var f = $('img').files && $('img').files[0]; if (!f) return; var rd = new FileReader();
    rd.onload = function () { var im = new Image(); im.onload = function () { var p = DColor.paletteOf(im); if (!p) { say('Im Bild habe ich keine Farben gefunden.'); return; } var g = DColor.derive(p.base, p.accent, p.lum); d.vars = g.vars; d.bg = g.bg; d.accent = p.accent; d.base = p.base; d.lum = p.lum; d.name = d.name === 'Mein Design' || !d.name ? 'Aus Bild' : d.name; fill(); changed(); say('Farben aus dem Bild übernommen. Feinschliff kannst du unten bei „Farben im Einzelnen“ machen.'); }; im.onerror = function () { say('Dieses Bild kann ich nicht lesen.'); }; im.src = String(rd.result); };
    rd.readAsDataURL(f); $('img').value = '';
  });
  window.addEventListener('resize', function () { if (d) { pvSize(); pvBuild(); } });
  Object.keys(FXN).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = FXN[k]; $('fxtype').appendChild(o); });

  (async function () { await load(); d = clone(presetObjs[0]); d.name = 'Mein Design'; try { var cur = await raphtor.design.get(); if (cur.design === 'custom' && cur.custom) { d = clone(cur.custom); d.lum = 5; } } catch (e) { /* Standard */ } fill(); lists(); refreshActive(); })();
})();
