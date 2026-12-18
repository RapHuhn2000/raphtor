// Animationen aus dem Design-Studio (Teilchen, Aurora, Wellen, Gitter ...), wie auf der eingebauten Startseite
(function () {
  'use strict';
  var host = document.body; if (!host || document.getElementById('fxc')) return;
  var box = document.createElement('div'); box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<canvas id="fxc"></canvas><div id="fxa"><i class="a1"></i><i class="a2"></i></div><div id="fxw"><i></i><i></i></div><div id="fxn"></div><div id="fxg"></div>';
  while (box.firstChild) host.insertBefore(box.firstChild, host.firstChild);
  var FX = (function () {
    var cv = document.getElementById('fxc'), cx = cv.getContext('2d'), ps = [], type = 'none', col = '#fff', spd = 1, amt = 0.5, raf = 0, last = 0, W = 0, H = 0;
    function size() { var r = window.devicePixelRatio || 1; W = innerWidth; H = innerHeight; cv.width = Math.round(W * r); cv.height = Math.round(H * r); cx.setTransform(r, 0, 0, r, 0, 0); }
    function mk(init) {
      var p = { x: Math.random() * W, y: init ? Math.random() * H : -10, r: 1 + Math.random() * 2.2, v: 0.4 + Math.random() * 0.8, ph: Math.random() * 6.28 };
      if (type === 'embers') { p.y = init ? Math.random() * H : H + 10; p.r = 0.8 + Math.random() * 1.8; p.v = 0.5 + Math.random(); }
      if (type === 'rain') { p.r = 8 + Math.random() * 14; p.v = 7 + Math.random() * 6; }
      if (type === 'stars' || type === 'sparkle') { p.y = Math.random() * H; p.r = type === 'sparkle' ? 1.5 + Math.random() * 2.5 : 0.5 + Math.random() * 1.4; }
      if (type === 'bubbles') { p.y = init ? Math.random() * H : H + 20; p.r = 4 + Math.random() * 14; p.v = 0.3 + Math.random() * 0.7; }
      if (type === 'petals') { p.x = Math.random() * (W + 200) - 100; p.r = 4 + Math.random() * 5; p.v = 0.5 + Math.random() * 0.8; p.a = Math.random() * 6.28; }
      if (type === 'comets') { p.x = Math.random() * W * 1.2; p.y = init ? Math.random() * H : -20; p.r = 40 + Math.random() * 70; p.v = 6 + Math.random() * 6; p.on = Math.random() * 400; }
      if (type === 'fireflies') { p.y = Math.random() * H; p.r = 1.5 + Math.random() * 2; p.v = 0.2 + Math.random() * 0.4; p.a = Math.random() * 6.28; }
      return p;
    }
    function build() { ps = []; var n = Math.round((type === 'stars' || type === 'sparkle' ? 40 : 18) + amt * (type === 'rain' ? 140 : type === 'comets' ? 6 : type === 'bubbles' ? 40 : 110)); for (var i = 0; i < n; i++) ps.push(mk(true)); }
    function frame(t) {
      raf = requestAnimationFrame(frame); if (document.hidden || t - last < 33) return; var dt = Math.min((t - last) / 16.7, 3); last = t;
      cx.clearRect(0, 0, W, H); cx.fillStyle = col; cx.strokeStyle = col;
      for (var i = 0; i < ps.length; i++) {
        var p = ps[i]; p.ph += 0.02 * spd * dt;
        if (type === 'snow') { p.y += p.v * spd * dt; p.x += Math.sin(p.ph) * 0.5 * dt; cx.globalAlpha = 0.55; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 6.283); cx.fill(); if (p.y > H + 10) ps[i] = mk(false); }
        else if (type === 'embers') { p.y -= p.v * spd * dt; p.x += Math.sin(p.ph) * 0.6 * dt; cx.globalAlpha = Math.max(0, Math.min(0.9, p.y / H)) * 0.8; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 6.283); cx.fill(); if (p.y < -10) ps[i] = mk(false); }
        else if (type === 'rain') { p.y += p.v * spd * dt; p.x -= p.v * spd * dt * 0.12; cx.globalAlpha = 0.28; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x + p.r * 0.12, p.y - p.r); cx.stroke(); if (p.y > H + 20) ps[i] = mk(false); }
        else if (type === 'stars') { cx.globalAlpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(p.ph * 2)); cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 6.283); cx.fill(); }
        else if (type === 'bubbles') { p.y -= p.v * spd * dt; p.x += Math.sin(p.ph) * 0.5 * dt; cx.globalAlpha = 0.5; cx.lineWidth = 1.2; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 6.283); cx.stroke(); cx.globalAlpha = 0.12; cx.fill(); if (p.y < -30) ps[i] = mk(false); }
        else if (type === 'petals') { p.y += p.v * spd * dt; p.x += (Math.sin(p.ph) * 0.9 + 0.5) * dt; p.a += 0.02 * dt; cx.globalAlpha = 0.65; cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.scale(1, 0.55); cx.beginPath(); cx.arc(0, 0, p.r, 0, 6.283); cx.fill(); cx.restore(); if (p.y > H + 20 || p.x > W + 60) ps[i] = mk(false); }
        else if (type === 'comets') { if (p.on > 0) { p.on -= dt; continue; } p.x -= p.v * spd * dt * 0.6; p.y += p.v * spd * dt * 0.6; var gr = cx.createLinearGradient(p.x, p.y, p.x + p.r * 0.7, p.y - p.r * 0.7); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(255,255,255,0)'); cx.globalAlpha = 0.8; cx.strokeStyle = gr; cx.lineWidth = 1.6; cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x + p.r * 0.7, p.y - p.r * 0.7); cx.stroke(); cx.strokeStyle = col; if (p.y > H + 20 || p.x < -100) { ps[i] = mk(false); ps[i].on = 60 + Math.random() * 500; ps[i].x = Math.random() * W * 1.2; } }
        else if (type === 'sparkle') { var s = Math.max(0, Math.sin(p.ph * 1.2)); cx.globalAlpha = s; var q = p.r * (0.4 + s); cx.beginPath(); cx.moveTo(p.x - q * 2, p.y); cx.lineTo(p.x, p.y - q * 0.25); cx.lineTo(p.x + q * 2, p.y); cx.lineTo(p.x, p.y + q * 0.25); cx.closePath(); cx.moveTo(p.x, p.y - q * 2); cx.lineTo(p.x + q * 0.25, p.y); cx.lineTo(p.x, p.y + q * 2); cx.lineTo(p.x - q * 0.25, p.y); cx.closePath(); cx.fill(); }
        else if (type === 'fireflies') { p.a += (Math.random() - 0.5) * 0.25 * dt; p.x += Math.cos(p.a) * p.v * spd * dt; p.y += Math.sin(p.a) * p.v * spd * dt; if (p.x < 0) p.x = W; if (p.x > W) p.x = 0; if (p.y < 0) p.y = H; if (p.y > H) p.y = 0;
          cx.globalAlpha = 0.15 + 0.7 * Math.max(0, Math.sin(p.ph * 1.5)); cx.shadowColor = col; cx.shadowBlur = 12; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 6.283); cx.fill(); cx.shadowBlur = 0; }
      }
      cx.globalAlpha = 1;
    }
    return { set: function (f, on) {
      cancelAnimationFrame(raf); raf = 0; cx.clearRect(0, 0, cv.width, cv.height);
      var canv = f && ['snow', 'stars', 'embers', 'rain', 'fireflies', 'bubbles', 'petals', 'comets', 'sparkle'].indexOf(f.type) >= 0 && on && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!canv) return; type = f.type; col = f.color; spd = f.speed; amt = f.amount; size(); build(); raf = requestAnimationFrame(frame);
    }, resize: function () { if (raf) { size(); build(); } } };
  })();

  window.addEventListener('resize', function () { FX.resize(); });
  function apply(t) {
    if (!t) return; var r = document.documentElement.style, rt = document.documentElement, f = t.fx || null;
    rt.dataset.anim = t.anim === false ? 'off' : 'on';
    if (f) { rt.dataset.fx = f.type; r.setProperty('--fx-color', f.color); r.setProperty('--fx-speed', f.speed); r.setProperty('--fx-amount', f.amount); }
    else { delete rt.dataset.fx; r.removeProperty('--fx-color'); r.removeProperty('--fx-speed'); r.removeProperty('--fx-amount'); }
    FX.set(f, t.anim !== false);
  }
  document.addEventListener('raphtor-theme', function (e) { apply(e.detail); });
  if (window.raphtorTheme) apply(window.raphtorTheme);
  else if (window.raphtorAddon && window.raphtorAddon.theme) window.raphtorAddon.theme().then(apply).catch(function () {});
})();
