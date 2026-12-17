// Raptor Run: einfacher Endlos-Laeufer (springen, ducken, Highscore)
(function () {
  'use strict';
  var cv = document.getElementById('c'), ctx = cv.getContext('2d'), W = cv.width, H = cv.height, GROUND = H - 40;
  var best = 0; try { best = +localStorage.getItem('raptorRunBest') || 0; } catch (e) {}
  var st = 'ready', speed, score, dist, obstacles, nextGap, t = 0, clouds, flash = 0;
  var R = { x: 70, y: GROUND, vy: 0, duck: false, w: 44, h: 46 };

  function reset() { speed = 6; score = 0; dist = 0; obstacles = []; nextGap = 60; R.y = GROUND; R.vy = 0; R.duck = false; clouds = [{ x: 150, y: 50 }, { x: 450, y: 80 }, { x: 700, y: 40 }]; }
  function jump() { if (st === 'ready' || st === 'over') { if (st === 'over' && t < 20) return; reset(); st = 'run'; t = 0; } if (st === 'run' && R.y >= GROUND) R.vy = -12.2; }
  function spawn() {
    var r = Math.random(), o;
    if (score > 250 && r < 0.3) { var hi = Math.random() < 0.5; o = { type: 'bird', x: W + 20, y: hi ? GROUND - 62 : GROUND - 26, w: 40, h: 22, f: 0 }; }
    else { var n = 1 + (Math.random() < 0.35 ? 1 : 0) + (score > 400 && Math.random() < 0.2 ? 1 : 0), h = 30 + Math.random() * 22; o = { type: 'cactus', x: W + 20, y: GROUND, w: 16 * n + 4, h: h, n: n }; }
    obstacles.push(o); nextGap = 40 + Math.random() * 60 + speed * 8;
  }
  function hit(o) {
    var rh = R.duck ? 26 : R.h, rb = { l: R.x + 8, r: R.x + R.w - 6, t: R.y - rh + 4, b: R.y - 2 };
    var ob = o.type === 'bird' ? { l: o.x + 4, r: o.x + o.w - 4, t: o.y - o.h + 4, b: o.y - 2 } : { l: o.x + 3, r: o.x + o.w - 3, t: o.y - o.h + 3, b: o.y };
    return rb.l < ob.r && rb.r > ob.l && rb.t < ob.b && rb.b > ob.t;
  }
  function update() {
    t++;
    if (st !== 'run') return;
    speed += 0.0025; dist += speed; score = Math.floor(dist / 10);
    R.vy += 0.62; R.y += R.vy; if (R.y >= GROUND) { R.y = GROUND; R.vy = 0; }
    nextGap -= speed * 0.5; if (nextGap <= 0 && (!obstacles.length || obstacles[obstacles.length - 1].x < W - 260)) spawn();
    obstacles.forEach(function (o) { o.x -= speed; if (o.type === 'bird') o.f += 0.2; });
    obstacles = obstacles.filter(function (o) { return o.x > -80; });
    clouds.forEach(function (c) { c.x -= speed * 0.2; if (c.x < -60) { c.x = W + 40; c.y = 30 + Math.random() * 70; } });
    if (score > 0 && score % 100 === 0) flash = 10; if (flash) flash--;
    for (var i = 0; i < obstacles.length; i++) if (hit(obstacles[i])) { st = 'over'; t = 0; if (score > best) { best = score; try { localStorage.setItem('raptorRunBest', String(best)); } catch (e) {} } break; }
  }

  function drawRaptor() {
    var x = R.x, y = R.y, step = st === 'run' && R.y >= GROUND ? Math.floor(t / 5) % 2 : 0, d = R.duck && R.y >= GROUND;
    ctx.save(); ctx.translate(x, y);
    var hh = d ? 28 : 46;
    ctx.fillStyle = '#F6EBD9'; ctx.fillRect(2, -hh + (d ? 6 : 14), 26, d ? 14 : 22);           // Koerper
    ctx.fillStyle = '#C8553D'; [8, 15, 22].forEach(function (s) { ctx.beginPath(); ctx.moveTo(s, -hh + (d ? 6 : 14)); ctx.lineTo(s + 4, -hh + (d ? 0 : 6)); ctx.lineTo(s + 8, -hh + (d ? 6 : 14)); ctx.fill(); }); // Stacheln
    ctx.fillStyle = '#F6EBD9'; ctx.beginPath(); ctx.moveTo(2, -hh + 20); ctx.lineTo(-14, -hh + 28); ctx.lineTo(2, -hh + 30); ctx.fill();   // Schwanz
    ctx.fillRect(d ? 24 : 22, -hh + (d ? 2 : 0), d ? 20 : 22, d ? 12 : 14);                     // Kopf
    ctx.fillStyle = '#E9A23B'; ctx.beginPath(); ctx.arc((d ? 24 : 22) + 14, -hh + (d ? 7 : 5), 3, 0, 7); ctx.fill(); ctx.fillStyle = '#5B3A29'; ctx.fillRect((d ? 24 : 22) + 14, -hh + (d ? 5 : 3), 1.5, 4);
    ctx.fillStyle = '#5B3A29'; ctx.fillRect((d ? 24 : 22) + 8, -hh + (d ? 12 : 10), 14, 1.5);
    ctx.fillStyle = '#F6EBD9'; // Beine
    if (R.y < GROUND) { ctx.fillRect(8, -hh + (d ? 18 : 34), 6, hh - (d ? 18 : 34)); ctx.fillRect(18, -hh + (d ? 18 : 34), 6, hh - (d ? 18 : 34)); }
    else { ctx.fillRect(8, -hh + (d ? 18 : 34), 6, hh - (d ? 18 : 34) - (step ? 5 : 0)); ctx.fillRect(18, -hh + (d ? 18 : 34), 6, hh - (d ? 18 : 34) - (step ? 0 : 5)); }
    ctx.fillStyle = '#5B3A29'; ctx.fillRect(6, -2 - (step ? 5 : 0), 10, 3); ctx.fillRect(16, -2 - (step ? 0 : 5), 10, 3);
    ctx.restore();
  }
  function drawObstacle(o) {
    if (o.type === 'cactus') {
      ctx.fillStyle = '#3E7A4F'; for (var i = 0; i < o.n; i++) { var cx = o.x + 2 + i * 16, ch = o.h - i * 4; ctx.fillRect(cx + 4, o.y - ch, 7, ch); ctx.fillRect(cx, o.y - ch * 0.65, 5, 4); ctx.fillRect(cx, o.y - ch * 0.65 - 8, 4, 10); ctx.fillRect(cx + 11, o.y - ch * 0.5, 5, 4); ctx.fillRect(cx + 12, o.y - ch * 0.5 - 7, 4, 9); }
    } else {
      var w = Math.sin(o.f) * 8; ctx.fillStyle = '#a99bff'; ctx.fillRect(o.x + 10, o.y - 14, 22, 8); ctx.fillRect(o.x + 28, o.y - 12, 12, 5);
      ctx.beginPath(); ctx.moveTo(o.x + 14, o.y - 14); ctx.lineTo(o.x + 24, o.y - 14 - 14 + w); ctx.lineTo(o.x + 28, o.y - 14); ctx.fill();
      ctx.fillStyle = '#C8553D'; ctx.fillRect(o.x + 36, o.y - 11, 4, 2);
    }
  }
  function draw() {
    ctx.fillStyle = flash && flash % 4 < 2 ? '#2a2550' : '#1b1830'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.08)'; clouds.forEach(function (c) { ctx.fillRect(c.x, c.y, 46, 10); ctx.fillRect(c.x + 8, c.y - 8, 28, 10); });
    ctx.fillStyle = '#3a3560'; ctx.fillRect(0, GROUND, W, 2);
    ctx.fillStyle = '#2d2950'; for (var i = 0; i < 24; i++) { var gx = ((i * 41 - dist) % W + W) % W; ctx.fillRect(gx, GROUND + 8 + (i % 3) * 6, 10 + (i % 4) * 4, 2); }
    obstacles.forEach(drawObstacle); drawRaptor();
    ctx.fillStyle = '#ececf4'; ctx.font = 'bold 18px Consolas, monospace'; ctx.textAlign = 'right';
    ctx.fillText('HI ' + String(best).padStart(5, '0') + '   ' + String(score).padStart(5, '0'), W - 16, 28);
    ctx.textAlign = 'center';
    if (st === 'ready') { ctx.font = 'bold 22px sans-serif'; ctx.fillText('Raptor Run', W / 2, 92); ctx.font = '15px sans-serif'; ctx.fillStyle = '#b9b3d6'; ctx.fillText('Leertaste oder Tippen zum Starten', W / 2, 118); }
    if (st === 'over') { ctx.font = 'bold 26px sans-serif'; ctx.fillStyle = '#ffb3c0'; ctx.fillText('Rawr! Erwischt.', W / 2, 92); ctx.font = '15px sans-serif'; ctx.fillStyle = '#b9b3d6'; ctx.fillText('Leertaste oder Tippen für noch eine Runde' + (score >= best && score > 0 ? ' · neuer Highscore!' : ''), W / 2, 120); }
  }
  var acc = 0, last = performance.now();
  function loop(now) { requestAnimationFrame(loop); acc += Math.min(100, now - last); last = now; while (acc >= 16.67) { update(); acc -= 16.67; } draw(); }
  window.addEventListener('keydown', function (e) { if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); jump(); } else if (e.code === 'ArrowDown') { e.preventDefault(); R.duck = true; if (R.y < GROUND) R.vy += 4; } });
  window.addEventListener('keyup', function (e) { if (e.code === 'ArrowDown') R.duck = false; });
  cv.addEventListener('pointerdown', function (e) { e.preventDefault(); jump(); });
  reset(); requestAnimationFrame(loop);
})();
