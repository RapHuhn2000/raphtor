// Gemeinsam genutzt: Zeichnung des Raptors (Maskottchen-Skript und Einstellungsseite)
var RD = (function () {
  var BODY = '<g class="bob">'
    + '<path d="M6 50 L40 42 L40 64 Z" fill="#F6EBD9"/><path d="M6 50 L22 47 L22 53 Z" fill="#C8553D"/>'
    + '<g fill="#C8553D"><polygon points="34,38 38,24 46,35"/><polygon points="46,34 52,20 60,32"/><polygon points="58,34 66,21 72,34"/></g>'
    + '<ellipse cx="56" cy="52" rx="27" ry="18" fill="#F6EBD9"/><polygon points="74,40 84,28 92,36 80,58" fill="#F6EBD9"/>'
    + '<ellipse cx="92" cy="30" rx="19" ry="12" fill="#F6EBD9"/><path class="mouth" d="M104 34 C96 36 90 37 82 36" fill="none" stroke="#5B3A29" stroke-width="2" stroke-linecap="round"/>'
    + '<g class="eye"><circle cx="90" cy="27" r="5" fill="#E9A23B"/><ellipse cx="90.5" cy="27" rx="1.4" ry="4" fill="#5B3A29"/></g>'
    + '<path class="closed" d="M85 27 Q90 31 95 27" fill="none" stroke="#5B3A29" stroke-width="2" stroke-linecap="round"/>'
    + '<path d="M84 22 Q90 18 97 22" fill="none" stroke="#5B3A29" stroke-width="2" stroke-linecap="round"/>'
    + '<g class="arm"><rect x="68" y="56" width="9" height="12" rx="4" fill="#F6EBD9" transform="rotate(-15 72 56)"/></g>'
    + '<g class="leg a"><rect x="48" y="62" width="9" height="22" rx="4" fill="#E6DCCB"/><rect x="46" y="81" width="14" height="6" rx="3" fill="#5B3A29"/></g>'
    + '<g class="leg b"><rect x="60" y="62" width="9" height="22" rx="4" fill="#F6EBD9"/><rect x="58" y="81" width="14" height="6" rx="3" fill="#5B3A29"/></g>'
    + '<path class="brow" d="M81 19 L98 25" fill="none" stroke="#5B3A29" stroke-width="3.2" stroke-linecap="round"/>'
    + '<g class="steam" fill="#fff"><circle class="s1" cx="74" cy="22" r="3"/><circle class="s2" cx="80" cy="18" r="2.4"/><circle class="s3" cx="69" cy="26" r="2.2"/></g>'
    + '@HAT@</g>';
  var HATS = {
    none: '',
    party: '<g class="hat"><polygon points="84,22 93,1 102,22" fill="#7c5cff"/><polygon points="88,15 98,15 100,20 86,20" fill="#ffd34d"/><circle cx="93" cy="1.5" r="3.4" fill="#ffd34d"/></g>',
    zylinder: '<g class="hat"><rect x="83" y="6" width="19" height="16" rx="1.5" fill="#262626"/><rect x="83" y="15" width="19" height="3.4" fill="#c8553d"/><rect x="77" y="20" width="31" height="4.5" rx="2" fill="#1a1a1a"/></g>',
    muetze: '<g class="hat"><path d="M82 22 C82 10 94 4 110 9 C106 11 104 14 103 22 Z" fill="#d63a3a"/><rect x="79" y="19" width="26" height="6" rx="3" fill="#fff"/><circle cx="110" cy="9" r="4.2" fill="#fff"/></g>',
    krone: '<g class="hat"><polygon points="82,23 82,9 88,16 93,6 98,16 104,9 104,23" fill="#f0c43a" stroke="#c99a1d" stroke-width="1"/><circle cx="93" cy="12" r="1.6" fill="#d63a3a"/></g>',
    brille: '<g class="hat"><rect x="84" y="22.5" width="14" height="8.5" rx="2.4" fill="#111"/><path d="M84 25 L74 23" stroke="#111" stroke-width="2" stroke-linecap="round"/><rect x="86" y="24" width="4" height="2" rx="1" fill="#ffffff55"/></g>'
  };
  var NAMES = { auto: 'Automatisch (Mütze im Dezember)', none: 'Keiner', party: 'Partyhut', zylinder: 'Zylinder', muetze: 'Weihnachtsmütze', krone: 'Krone', brille: 'Sonnenbrille' };
  function pick(kind) { if (kind === 'auto') return new Date().getMonth() === 11 ? 'muetze' : 'none'; return HATS[kind] !== undefined ? kind : 'none'; }
  function svg(kind) { return '<svg viewBox="0 -4 120 94" xmlns="http://www.w3.org/2000/svg">' + BODY.replace('@HAT@', HATS[pick(kind)]) + '</svg>'; }
  // Bewegungen der Teile: in einer Klasse am Rahmen (walk, wave, dance, sleep, hang, yawn, roar)
  var CSS = '.r svg{display:block;overflow:visible;width:100%;height:auto}.flip svg{transform:scaleX(-1)}.leg,.arm,.bob,.eye{transform-box:fill-box}.leg{transform-origin:50% 0}.arm{transform-origin:50% 0}.bob{transform-origin:50% 100%}.eye{transform-origin:50% 50%}.closed{display:none}.brow,.steam{display:none}.mad .brow,.mad .steam{display:block}.mad svg{filter:sepia(1) hue-rotate(-52deg) saturate(3.2) brightness(.95) drop-shadow(0 0 5px #ff2a1a)}.sick svg{filter:sepia(1) hue-rotate(52deg) saturate(2.6) brightness(.95)}.sick .eye{animation:spin .55s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}.sick .bob{animation:wobble 1.3s ease-in-out infinite}@keyframes wobble{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}.sick.walk .bob{animation:wobble .9s ease-in-out infinite}.mad .bob{animation:shake .11s linear infinite}@keyframes shake{0%,100%{transform:translateX(-1.5px)}50%{transform:translateX(1.5px)}}.mad .steam circle{animation:puff .9s ease-out infinite;transform-box:fill-box}.mad .steam .s2{animation-delay:.3s}.mad .steam .s3{animation-delay:.6s}@keyframes puff{0%{transform:translateY(0) scale(.6);opacity:.9}100%{transform:translateY(-16px) scale(1.5);opacity:0}}.mad.walk .bob,.mad.run .bob{animation:bob .38s ease-in-out infinite}'
    + '.eye{animation:blink 5.5s infinite}@keyframes blink{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.1)}}'
    + '.walk .leg.a{animation:stepa .38s ease-in-out infinite}.walk .leg.b{animation:stepb .38s ease-in-out infinite}.walk .bob{animation:bob .38s ease-in-out infinite}'
    + '@keyframes stepa{0%,100%{transform:rotate(-24deg)}50%{transform:rotate(24deg)}}@keyframes stepb{0%,100%{transform:rotate(24deg)}50%{transform:rotate(-24deg)}}@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}'
    + '.run.walk .leg.a{animation-duration:.19s}.run.walk .leg.b{animation-duration:.19s}.run.walk .bob{animation-duration:.19s}'
    + '.wave .arm{animation:wave .5s ease-in-out infinite alternate}@keyframes wave{from{transform:rotate(-70deg)}to{transform:rotate(-125deg)}}'
    + '.dance .bob{animation:dance .46s ease-in-out infinite alternate}.dance .leg.a{animation:stepa .23s ease-in-out infinite}.dance .leg.b{animation:stepb .23s ease-in-out infinite}.dance .arm{animation:wave .23s ease-in-out infinite alternate}'
    + '@keyframes dance{from{transform:rotate(-7deg) translateY(0)}to{transform:rotate(7deg) translateY(-5px)}}'
    + '.hang .leg.a{animation:dang 1.1s ease-in-out infinite alternate}.hang .leg.b{animation:dang 1.1s ease-in-out infinite alternate-reverse}@keyframes dang{from{transform:rotate(-14deg)}to{transform:rotate(14deg)}}.hang .arm{animation:wave .3s ease-in-out infinite alternate}'
    + '.sleep .eye{display:none}.sleep .closed{display:block}.sleep .bob{transform:translateY(7px) scaleY(.9)}.sleep .leg{transform:rotate(60deg)}'
    + '.yawn .bob{animation:yawn 1.8s ease-in-out}@keyframes yawn{0%,100%{transform:scale(1)}40%,60%{transform:scale(1.07,1.04)}}.yawn .mouth{stroke-width:5}'
    + '.roar .bob{animation:roar .5s ease-in-out 2}@keyframes roar{0%,100%{transform:scale(1)}50%{transform:scale(1.12,1.1) rotate(-3deg)}}.roar .mouth{stroke-width:6}';
  return { svg: svg, css: CSS, names: NAMES, pick: pick };
})();

// Raphtor-Add-On "Raptor-Maskottchen": ein kleiner Raptor, der ab und zu vorbeikommt, winkt, tanzt, Tipps gibt und auf Seiten reagiert.
var W = window, D = document;
if (W.top === W && !W.__raphtorRaptor) {
  W.__raphtorRaptor = true;
  var DEF = { level: 'normal', say: true, wave: true, dance: true, tip: true, time: true, tabs: true, sites: true, write: true, login: true, peek: true, anger: true, idle: true, drag: true, hat: 'auto', size: 'm', name: '', skip: [] };
  var cfg = Object.assign({}, DEF), cfgJson = '';
  var host = null, lane = null, wrap = null, bubble = null, busy = false, sleeping = false, asleep = false, timer = 0, gen = 0, lastBig = 0, tk = 0, lastAct = Date.now(), lastCall = 0, hatNow = '';
  var SZ = { s: 0.75, m: 1, l: 1.4 }, LEVEL = { ruhig: [240, 600], normal: [90, 240], aktiv: [40, 110], wirbelwind: [15, 45] };
  var LINES = ['Rawr! 🦖', 'Ich pass auf deine Tabs auf.', 'Noch ein Tab? Mutig.', 'Hast du heute schon was getrunken? 💧', 'Klick mich ruhig, ich beiße nicht. Meistens.', 'Dieser Browser läuft mit Dino-Power.', 'Ich bin nur kurz spazieren.', 'Pssst – Alt+Shift+R schickt mich schlafen.', 'Zieh mich ruhig mit der Maus hoch, das kitzelt.', 'Gerade gestreckt? Deine Schultern danken es dir.'];
  var BYE = ['Tschüss, Tab! 👋', 'Und weg ist er.', 'Wieder ein Tab weniger. Aufgeräumt!', 'Ruhe in Frieden, Tab.', 'Platz für Neues!'];
  var MANY = ['Ganz schön viele Tabs … soll ich Hilfe holen?', 'So viele Tabs! Hast du die alle gelesen?'];
  var TIPS = ['Strg + T öffnet einen neuen Tab, Strg + Umschalt + T holt den zuletzt geschlossenen zurück.', 'Mit Strg + L springst du direkt in die Adressleiste.', 'Strg + D merkt dir die Seite als Lesezeichen.', 'Strg + F sucht Text auf der Seite.', 'Mit F11 gehst du in den Vollbildmodus.', 'Strg + H zeigt deinen Verlauf, Strg + J deine Downloads.', 'Strg + Umschalt + N öffnet ein privates Fenster.', 'Mit Strg + Mausrad zoomst du die Seite.', 'Alt + Pfeil links geht eine Seite zurück.', 'Im Add-On „Screenshot“ kannst du den Bildschirm ausschneiden und beschriften.', 'Unter Add-Ons findest du mehr Spielereien für deinen Browser.', 'Im Design-Studio baust du dir dein eigenes Aussehen.'];
  var HELD = [['Hey, was soll das? 😠', 'Huch! Runter mit mir!'], ['Lass mich runter! 😡', 'Nicht schon wieder!'], ['LASS. MICH. RUNTER. 💢']];
  var DROPMAD = [['Hey! Das war nicht nett. 😠', 'Nochmal? Wirklich?'], ['Grrr! Lass das! 😡', 'Ich warne dich!'], ['JETZT REICHT’S! 💢', 'Ich bin weg! Tschüss!']];
  var SICK = ['Mir … wird … schlecht … 🤢', 'Aufhören! Alles dreht sich! 😵‍💫', 'Uuuh, mir ist ganz flau. 🤢'];
  var annoy = 0, lastDrop = 0;
  var DROP = ['Wuaah! 🙈', 'Huch! Wieder Boden unter den Füßen.', 'Sanft landen, bitte!', 'Das war ein Flug! ✈️'];
  var rnd = function (a, b) { return a + Math.random() * (b - a); }, pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var S = function () { return SZ[cfg.size] || 1; };

  var CSS = ':host{all:initial}.lane{position:fixed;inset:0;pointer-events:none;z-index:2147483646;overflow:hidden;--s:1}'
    + '.r{position:absolute;bottom:2px;left:0;width:calc(84px*var(--s));height:calc(63px*var(--s));pointer-events:auto;cursor:grab;will-change:transform;touch-action:none;user-select:none}.r.drag{cursor:grabbing}'
    + RD.css
    + '.jump{animation:jump .5s ease-out}@keyframes jump{0%{translate:0 0}40%{translate:0 -46px}100%{translate:0 0}}'
    + '.say{position:absolute;bottom:70px;max-width:250px;padding:8px 12px;border-radius:12px;background:#fff;color:#1b1830;font:600 13px/1.35 "Segoe UI",system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.35);opacity:0;transition:opacity .25s;white-space:normal;pointer-events:none}'
    + '.say.below::after{bottom:auto;top:-6px;border-top-color:transparent;border-top-width:0;border-bottom:6px solid #fff}.say.on{opacity:1}.say.ask{pointer-events:auto}.say::after{content:"";position:absolute;bottom:-6px;left:22px;border:6px solid transparent;border-top-color:#fff;border-bottom:0}'
    + '.btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.btns button{font:600 12px "Segoe UI",system-ui,sans-serif;color:#fff;background:#6d4df2;border:0;border-radius:8px;padding:5px 10px;cursor:pointer}.btns button.no{background:#e8e5f4;color:#3a3458}';

  function muted() { var h = location.hostname; return (cfg.skip || []).some(function (s) { s = String(s).trim().toLowerCase(); return s && (h === s || h.endsWith('.' + s)); }); }
  function ensure() {
    if (host) { applyLook(); return; }
    host = D.createElement('div'); host.style.cssText = 'all:initial';
    var sh = host.attachShadow({ mode: 'closed' });
    var st = D.createElement('style'); st.textContent = CSS; sh.appendChild(st);
    lane = D.createElement('div'); lane.className = 'lane';
    wrap = D.createElement('div'); wrap.className = 'r'; wrap.style.display = 'none';
    bubble = D.createElement('div'); bubble.className = 'say';
    lane.appendChild(wrap); lane.appendChild(bubble); sh.appendChild(lane);
    (D.body || D.documentElement).appendChild(host);
    applyLook(); dragSetup();
  }
  function applyLook() { lane.style.setProperty('--s', S()); var h = RD.pick(cfg.hat); if (h !== hatNow || !wrap.firstChild) { hatNow = h; wrap.innerHTML = RD.svg(cfg.hat); } }
  var sayT = 0, bottomPx = 2;
  function place() { if (!bubble || !wrap) return; var x = parseFloat(wrap.dataset.x || '0'); bubble.style.left = Math.max(6, Math.min(innerWidth - 262, x - 10)) + 'px'; var top = wrap.dataset.mode === 'top'; bubble.classList.toggle('below', top); if (top) { bubble.style.bottom = 'auto'; bubble.style.top = (66 * S() * 0.5 + 12) + 'px'; } else { bubble.style.top = 'auto'; bubble.style.bottom = (bottomPx + 68 * S()) + 'px'; } }
  function say(text, ms, buttons) {
    ensure(); place(); bubble.textContent = text; bubble.classList.toggle('ask', !!buttons); clearTimeout(sayT);
    if (buttons) { var row = D.createElement('div'); row.className = 'btns'; buttons.forEach(function (b) { var e = D.createElement('button'); e.type = 'button'; e.textContent = b.label; if (b.no) e.className = 'no'; e.addEventListener('click', function (ev) { ev.stopPropagation(); b.fn(); }); row.appendChild(e); }); bubble.appendChild(row); }
    bubble.classList.add('on'); if (ms) sayT = setTimeout(function () { bubble.classList.remove('on'); bubble.classList.remove('ask'); }, ms);
  }
  function hush() { clearTimeout(sayT); if (bubble) { bubble.classList.remove('on'); bubble.classList.remove('ask'); } }
  function setX(x) { wrap.dataset.x = x; wrap.style.transform = 'translateX(' + x + 'px)'; place(); }
  function later(my, ms, fn) { setTimeout(function () { if (my === gen) fn(); }, ms); }
  function tracker() { clearInterval(tk); tk = setInterval(function () { var r = wrap.getBoundingClientRect(); wrap.dataset.x = r.left; place(); }, 120); }
  var STATE = ['sick', 'mad', 'walk', 'run', 'wave', 'dance', 'sleep', 'hang', 'yawn', 'roar'];
  function pose(name) { STATE.forEach(function (s) { wrap.classList.remove(s); }); if (name) wrap.classList.add(name); }
  function hide() { clearInterval(tk); pose(''); hush(); if (wrap) { wrap.style.display = 'none'; wrap.style.bottom = '2px'; wrap.style.transition = 'none'; wrap.style.clipPath = ''; unrot(); wrap.dataset.mode = ''; } bottomPx = 2; busy = false; asleep = false; }

  // Vom aktuellen Standort zum naechsten Rand laufen und verschwinden
  function leave(my, fast) {
    var w = innerWidth, x = parseFloat(wrap.dataset.x || '0'), left = x < w / 2, to = left ? -100 : w + 10, speed = fast ? 320 : 90, dur = Math.abs(to - x) / speed;
    hush(); wrap.classList.toggle('flip', left); pose('walk'); if (fast) wrap.classList.add('run'); tracker(); void wrap.offsetWidth; wrap.style.transition = 'transform ' + dur + 's linear'; setX(to);
    later(my, dur * 1000 + 100, function () { hide(); schedule(); });
  }
  // Etwas tun, waehrend der Raptor steht
  function stand(my, act, done) {
    pose(''); var ms = 3400, t = act.text;
    if (act.type === 'wave') { pose('wave'); say(t || pick(['Hallo! 👋', 'Hey, ich bin’s!', 'Na, alles gut bei dir?']), 3200); }
    else if (act.type === 'dance') { pose('dance'); say(t || pick(['🎵 Tanzpause! 🎵', 'Dino-Disco! 🕺']), 4600); ms = 4800; }
    else if (act.type === 'tip') { var tip = t || pick(TIPS); say('Tipp: ' + tip, 5800); ms = 6000; }
    else if (act.type === 'yawn') { pose('yawn'); say(t || 'Gääähn … 🥱', 2600); ms = 2800; }
    else if (act.type === 'roar') { pose('roar'); say(t || 'RAWR! 🦖', 2000); ms = 2200; }
    else if (act.type === 'ask') { var once = false; var done0 = done; done = function () { if (once) return; once = true; done0(); };
       say(t, 0, act.buttons.map(function (b) { return { label: b.label, no: b.no, fn: function () { clearTimeout(sayT); b.fn(function (reply) { pose(b.pose || ''); say(reply, 3200); }); later(my, 3400, done); } }; })); later(my, 22000, function () { done(); }); return; }
    else { say(t || pick(LINES), 3200); }
    later(my, ms, done);
  }
  function walk(act) {
    act = act || { type: 'say' };
    if (act.type === 'peek' || act.type === 'peektop' || act.type === 'hide' || act.type === 'hideseek') return startPeek(act);
    if (busy || sleeping || asleep || D.fullscreenElement || innerWidth < 500 || muted()) return false;
    busy = true; var my = ++gen; ensure(); hush();
    var fin = function () { if (my === gen) { stand(my, act, function () { leave(my); }); } };
    var w = innerWidth, left = Math.random() < 0.5, from = left ? w + 10 : -90, to = left ? -100 : w + 10, speed = 90;
    wrap.style.display = 'block'; wrap.style.bottom = '2px'; bottomPx = 2; wrap.classList.toggle('flip', left); wrap.style.transition = 'none';
    if (act.quick) { var x = rnd(w * 0.15, w * 0.7); setX(x); wrap.classList.remove('flip'); wrap.classList.remove('jump'); void wrap.offsetWidth; wrap.classList.add('jump'); later(my, 500, fin); return true; }
    pose('walk'); setX(from); void wrap.offsetWidth;
    var mid = from + (to - from) * rnd(0.3, 0.6), t1 = Math.abs(mid - from) / speed;
    wrap.style.transition = 'transform ' + t1 + 's linear'; setX(mid); tracker();
    later(my, t1 * 1000 + 50, function () { clearInterval(tk); wrap.style.transition = 'none'; var r = wrap.getBoundingClientRect(); setX(r.left); fin(); });
    return true;
  }

  // Hervorschauen und Verstecken
  function unrot() { var sv = wrap && wrap.querySelector('svg'); if (sv) sv.style.transform = ''; }
  function dims() { return { w: 84 * S(), h: 66 * S(), box: 63 * S() }; }
  function startPeek(act) {
    if (busy || sleeping || asleep || D.fullscreenElement || innerWidth < 500 || muted()) return false;
    var k = act.type, cover = (k === 'hide' || k === 'hideseek') ? findCover() : null;
    busy = true; var my = ++gen; ensure(); hush(); var d = dims(), w = innerWidth;
    wrap.style.display = 'block'; wrap.style.transition = 'none'; wrap.style.clipPath = ''; unrot(); wrap.classList.remove('flip'); pose('');
    var shout = pick(['Buh! 👻', 'Du siehst mich nicht. 🫣', 'Psst … ich spiele Verstecken.', 'Hier ist niemand! 🙈', 'Huch, entdeckt?']);
    var after = function () { if (k === 'hideseek') later(my, 1300, function () { dash(my); }); else schedule(); };
    var done = function () { if (k !== 'hideseek') hide(); else { var gx = parseFloat(wrap.dataset.x || '0'); hide(); busy = true; wrap.dataset.x = gx; } after(); };
    if (cover) {
      var r = cover.r, x, B, mode = cover.mode;
      wrap.dataset.mode = 'cover';
      if (mode === 'top') {
        x = rnd(r.left + 8, Math.max(r.left + 9, r.right - d.w - 8)); var boxTop = r.top - 0.62 * d.h; B = innerHeight - boxTop - d.box; var Yv = boxTop + d.box - r.top, Yh = d.box + 60;
        setX(x); bottomPx = B - d.h * 0.4; wrap.style.bottom = bottomPx + 'px'; wrap.style.clipPath = 'inset(-60px -30px ' + Yh + 'px -30px)'; void wrap.offsetWidth;
        wrap.style.transition = 'bottom .35s ease-out, clip-path .35s ease-out'; bottomPx = B; wrap.style.bottom = B + 'px'; wrap.style.clipPath = 'inset(-60px -30px ' + Yv + 'px -30px)';
        later(my, 600, function () { say(shout, 2200); }); later(my, 3000, function () { wrap.style.transition = 'clip-path .3s ease-in, bottom .3s ease-in'; wrap.style.clipPath = 'inset(-60px -30px ' + Yh + 'px -30px)'; bottomPx = B - d.h * 0.4; wrap.style.bottom = bottomPx + 'px'; hush(); later(my, 380, done); });
      } else {
        var right = mode === 'right'; wrap.classList.toggle('flip', !right); var X = 0.5 * d.w; B = Math.max(2, innerHeight - r.bottom + 4); bottomPx = B; wrap.style.bottom = B + 'px';
        x = right ? r.right - X : r.left - X; setX(x);
        var hid = function (v) { return right ? 'inset(-60px -30px -20px ' + v + 'px)' : 'inset(-60px ' + v + 'px -20px -30px)'; };
        wrap.style.clipPath = hid(d.w + 30); void wrap.offsetWidth; wrap.style.transition = 'clip-path .35s ease-out'; wrap.style.clipPath = hid(X);
        later(my, 600, function () { say(shout, 2200); }); later(my, 3000, function () { wrap.style.transition = 'clip-path .3s ease-in'; wrap.style.clipPath = hid(d.w + 30); hush(); later(my, 380, done); });
      }
      return true;
    }
    if (k === 'peektop') {
      wrap.dataset.mode = 'top'; var xt = rnd(w * 0.15, w * 0.8), Bh = innerHeight - d.box + d.h, Bv = innerHeight - d.box + d.h * 0.55; var sv = wrap.querySelector('svg'); if (sv) sv.style.transform = 'rotate(180deg)'; setX(xt); bottomPx = Bh; wrap.style.bottom = Bh + 'px'; void wrap.offsetWidth;
      wrap.style.transition = 'bottom .35s ease-out'; bottomPx = Bv; wrap.style.bottom = Bv + 'px'; later(my, 600, function () { say(pick(['Ich schau mal, was ihr so treibt. 👀', 'Hinter den Tabs ist es gemütlich.', 'Buh! 👻']), 2400); });
      later(my, 3200, function () { hush(); wrap.style.transition = 'bottom .3s ease-in'; bottomPx = Bh; wrap.style.bottom = Bh + 'px'; later(my, 380, function () { hide(); schedule(); }); });
      return true;
    }
    // Von unten hervorschauen
    wrap.dataset.mode = 'peek'; var xb = rnd(w * 0.12, w * 0.85); wrap.classList.toggle('flip', Math.random() < 0.5); setX(xb); bottomPx = -d.h; wrap.style.bottom = bottomPx + 'px'; void wrap.offsetWidth;
    wrap.style.transition = 'bottom .35s ease-out'; bottomPx = -d.h * 0.42; wrap.style.bottom = bottomPx + 'px'; later(my, 550, function () { say(pick(['👀', 'Ich seh dich!', 'Kuckuck! 🐦', 'Nur kurz gucken …']), 1800); });
    later(my, 2800, function () { hush(); wrap.style.transition = 'bottom .3s ease-in'; bottomPx = -d.h; wrap.style.bottom = bottomPx + 'px'; later(my, 380, function () { hide(); schedule(); }); });
    return true;
  }
  // Ein Bild oder Video suchen, hinter dem er sich verstecken kann
  function findCover() {
    var d = dims(), list = [], els = D.querySelectorAll('img,video');
    for (var i = 0; i < els.length && i < 80; i++) {
      var e = els[i], r = e.getBoundingClientRect(); if (r.width < 110 || r.height < 70 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
      var cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) < 0.2) continue;
      var m = null; if (r.top >= d.h * 0.6 && r.top < innerHeight - d.h && r.left > -20 && r.right < innerWidth + 20) m = 'top'; else if (r.bottom <= innerHeight - 2 && r.bottom - r.top >= d.h * 0.8 && r.right <= innerWidth - d.w * 0.55) m = 'right'; else if (r.bottom <= innerHeight - 2 && r.left >= d.w * 0.55) m = 'left';
      if (m) list.push({ r: r, mode: m });
    }
    return list.length ? pick(list) : null;
  }
  // Schnell quer ueber den Rand rennen
  function dash(my) {
    if (my !== gen || !wrap) return; busy = true; var w = innerWidth, left = Math.random() < 0.5, from = left ? w + 10 : -100, to = left ? -110 : w + 10, dur = Math.abs(to - from) / 320;
    wrap.style.display = 'block'; wrap.style.bottom = '2px'; bottomPx = 2; wrap.dataset.mode = ''; wrap.style.clipPath = ''; wrap.classList.toggle('flip', left); pose('walk'); wrap.classList.add('run'); wrap.style.transition = 'none'; setX(from); void wrap.offsetWidth;
    wrap.style.transition = 'transform ' + dur + 's linear'; setX(to); tracker(); later(my, dur * 1000 + 100, function () { hide(); schedule(); });
  }
  function flee() { var my = ++gen; busy = true; hush(); wrap.style.clipPath = ''; unrot(); wrap.dataset.mode = ''; wrap.style.transition = 'bottom .3s ease-in'; bottomPx = 2; wrap.style.bottom = '2px'; say('Entdeckt! 🙈', 1200); later(my, 350, function () { leave(my, true); }); }

  // Was als Naechstes passiert
  function timeLine() {
    var d = new Date(), h = d.getHours(), m = d.getMonth(), day = d.getDate(), wd = d.getDay();
    if (m === 11 && day >= 24 && day <= 26) return 'Frohe Weihnachten! 🎄';
    if (m === 11 && day === 31) return 'Guten Rutsch ins neue Jahr! 🎆';
    if (m === 0 && day === 1) return 'Frohes neues Jahr! 🥳';
    if (h < 5) return 'Es ist schon ziemlich spät … brauchst du nicht Schlaf? 😴';
    if (h >= 11 && h < 14) return 'Mittagszeit! Schon was gegessen? 🍽️';
    if (h >= 16 && h < 19 && wd >= 1 && wd <= 5) return 'Feierabend in Sicht? 🎉';
    if (wd === 6 || wd === 0) return 'Wochenende! Schön, dass du dir Zeit nimmst.';
    if (h < 10) return 'Guten Morgen! ☕';
    return null;
  }
  function nextAct() {
    var pool = [];
    if (cfg.say) pool.push('say', 'say'); if (cfg.wave) pool.push('wave'); if (cfg.dance) pool.push('dance'); if (cfg.tip) pool.push('tip');
    if (cfg.peek) pool.push('peek', 'peektop', 'hide', 'hide', 'hideseek'); if (cfg.time && timeLine()) pool.push('time'); if (cfg.say) pool.push('yawn', 'roar');
    if (!pool.length) return null; var k = pick(pool);
    if (k === 'time') return { type: 'say', text: timeLine() };
    if (k === 'say' && cfg.name && Math.random() < 0.25) return { type: 'say', text: 'Hallo ' + cfg.name + '! 🦖' };
    return { type: k };
  }
  function schedule() { clearTimeout(timer); if (sleeping) return; var r = LEVEL[cfg.level] || LEVEL.normal; timer = setTimeout(function () { var a = nextAct(); if (a) walk(a); else schedule(); }, rnd(r[0], r[1]) * 1000); }

  // Ziehen und Klicken
  function dragSetup() {
    var g = null;
    wrap.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return; var r = wrap.getBoundingClientRect(); g = { px: e.clientX, py: e.clientY, ox: e.clientX - r.left, oy: r.bottom - e.clientY, moved: false, lx: e.clientX, ly: e.clientY, dx: 0, dy: 0, rev: [], sick: false }; try { wrap.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } e.preventDefault();
    });
    wrap.addEventListener('pointermove', function (e) {
      if (!g) return;
      if (!g.moved) { if (!cfg.drag || Math.hypot(e.clientX - g.px, e.clientY - g.py) < 5) return; g.moved = true; gen++; clearInterval(tk); hush(); wrap.style.transition = 'none'; wrap.classList.add('drag'); pose('hang'); if (Date.now() - lastDrop > 240000) annoy = 0; if (cfg.anger && annoy >= 1) { wrap.classList.add('mad'); say(pick(HELD[Math.min(annoy, 3) - 1]), 0); } }
      var now = Date.now(), ddx = e.clientX - g.lx, ddy = e.clientY - g.ly;
      if (Math.abs(ddx) >= 8) { var sx = ddx > 0 ? 1 : -1; if (g.dx && sx !== g.dx) g.rev.push(now); g.dx = sx; g.lx = e.clientX; }
      if (Math.abs(ddy) >= 8) { var sy = ddy > 0 ? 1 : -1; if (g.dy && sy !== g.dy) g.rev.push(now); g.dy = sy; g.ly = e.clientY; }
      g.rev = g.rev.filter(function (t) { return now - t < 1500; });
      if (cfg.anger && !g.sick && g.rev.length >= 5) { g.sick = true; wrap.classList.remove('mad'); wrap.classList.add('sick'); say(pick(SICK), 0); }
      var x = e.clientX - g.ox, b = Math.max(2, innerHeight - e.clientY - g.oy); bottomPx = b; wrap.style.bottom = b + 'px'; setX(x);
    });
    function up(e) {
      if (!g) return; var moved = g.moved, wasSick = g.sick; g = null; wrap.classList.remove('drag');
      if (moved) {
        var my = ++gen; busy = true; var lvl = cfg.anger ? annoy : 0; annoy++; lastDrop = Date.now(); wrap.style.transition = 'bottom .45s cubic-bezier(.3,1.5,.5,1)'; bottomPx = 2; wrap.style.bottom = '2px'; pose(wasSick ? 'sick' : lvl >= 1 ? 'mad' : '');
        place(); later(my, 450, function () {
          wrap.style.transition = 'none';
          if (wasSick) { say(pick(['🤢 Blergh …', 'Mir ist sooo schlecht … 🤮']), 2600); later(my, 2800, function () { say('Nie wieder Achterbahn. 🎢', 2400); }); later(my, 5400, function () { leave(my); }); }
          else if (lvl >= 1) { say(pick(DROPMAD[Math.min(lvl, 3) - 1]), lvl >= 3 ? 1800 : 2800); if (lvl >= 3) later(my, 1900, function () { leave(my, true); }); else later(my, 3000, function () { leave(my); }); }
          else { say(pick(DROP), 2800); later(my, 3000, function () { leave(my); }); }
        });
      } else { reaction(); }
    }
    wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
  }
  function reaction() {
    if (wrap.dataset.mode) { flee(); return; }
    var r = Math.random(), my = gen; wrap.classList.remove('jump'); void wrap.offsetWidth; wrap.classList.add('jump');
    if (r < 0.2) { pose('wave'); say('Hallo! 👋', 2400); } else if (r < 0.35) { pose('dance'); say('🎵', 2400); } else if (r < 0.5) { pose('roar'); say('RAWR! 🦖', 1800); } else say(pick(LINES), 2600);
    setTimeout(function () { if (my === gen && !asleep) pose(''); }, 2500);
  }

  // Einschlafen bei Ruhe
  function touch(e) { lastAct = Date.now(); if (asleep) wake(); else if (e && e.type === 'scroll' && wrap && wrap.dataset.mode === 'cover') { gen++; hide(); schedule(); } }
  function wake() { var my = ++gen; asleep = false; pose(''); say('Hm? Ich bin wach! 🦖', 2200); later(my, 2300, function () { leave(my); }); }
  function napCheck() {
    if (!cfg.idle || sleeping || busy || muted() || D.visibilityState !== 'visible' || D.fullscreenElement || Date.now() - lastAct < 4 * 60000) return;
    busy = true; asleep = true; var my = ++gen; ensure(); wrap.style.display = 'block'; wrap.style.transition = 'none'; wrap.style.bottom = '2px'; bottomPx = 2; wrap.classList.remove('flip'); setX(Math.max(10, innerWidth - 150)); pose('sleep'); say('Zzz … 💤', 0);
  }

  // Reaktionen auf Seiten: ohne Inhalte zu lesen, nur Art der Seite und Eingabefeld-Typ
  function cool(kind, mins) {
    return raphtor.storage.get('last').then(function (l) { l = l || {}; if (l[kind] && Date.now() - l[kind] < mins * 60000) return false; l[kind] = Date.now(); raphtor.storage.set('last', l).catch(function () {}); return true; }).catch(function () { return false; });
  }
  function saveCfg(patch) { Object.assign(cfg, patch); raphtor.storage.get('cfg').then(function (c) { raphtor.storage.set('cfg', Object.assign({}, c || {}, patch)); }).catch(function () {}); }
  var wroteAsked = false;
  D.addEventListener('input', function (e) {
    if (!cfg.write || wroteAsked || busy || sleeping) return; var t = e.target; if (!t || !t.tagName) return;
    var long = (t.tagName === 'TEXTAREA' && String(t.value || '').length > 90) || (t.isContentEditable && (t.innerText || '').length > 90);
    if (!long) return; wroteAsked = true;
    cool('write', 30).then(function (ok) { if (!ok) return; walk({ type: 'ask', quick: true, text: 'Es sieht so aus, als würdest du einen längeren Text schreiben. Brauchst du Hilfe dabei?', buttons: [
      { label: 'Ja, bitte', fn: function (r) { r('Sehr gerne! Leider habe ich nur kurze Arme … ich drück dir die Daumen. 🤞'); } },
      { label: 'Nein danke', no: true, fn: function (r) { r('Okay, ich bin da, falls du mich brauchst.'); } },
      { label: 'Nicht mehr fragen', no: true, fn: function (r) { saveCfg({ write: false }); r('Verstanden. Ich halte mich raus.'); } }] }); });
  }, true);
  D.addEventListener('focusin', function (e) {
    var t = e.target; if (!cfg.login || busy || sleeping || !t || t.type !== 'password') return;
    cool('login', 20).then(function (ok) { if (ok) walk({ type: 'say', quick: true, text: 'Dein Passwort geht mich nichts an. Ich schau weg! 🙈' }); });
  }, true);
  var SITES = [[/(^|\.)youtube\.com$/, 'yt', 45, 'Viel Spaß beim Gucken! 🍿'], [/(^|\.)github\.com$/, 'gh', 60, 'Ein Entwickler! Respekt. 👨‍💻'], [/(^|\.)wikipedia\.org$/, 'wiki', 60, 'Wikipedia … der Kaninchenbau wartet. 🐇'], [/(^|\.)(amazon|ebay)\.[a-z.]+$/, 'shop', 90, 'Brauchst du das wirklich? 🛒'], [/(^|\.)twitch\.tv$/, 'tw', 60, 'Chat, wir haben einen Dino im Browser! 🦖'], [/(^|\.)reddit\.com$/, 'rd', 60, 'Nur noch ein Beitrag, ja? 😉']];
  function siteCheck() {
    if (!cfg.sites || muted()) return; var h = location.hostname;
    SITES.forEach(function (s) { if (s[0].test(h)) setTimeout(function () { if (D.visibilityState !== 'visible' || busy || sleeping) return; cool(s[1], s[2]).then(function (ok) { if (ok && Math.random() < 0.6) walk({ type: 'say', text: s[3] }); }); }, 15000); });
  }

  // Einstellungen und Rufe von der Einstellungsseite uebernehmen, Tabs beobachten
  function sync() {
    raphtor.storage.get('cfg').then(function (c) { var j = JSON.stringify(c || {}); if (j !== cfgJson) { cfgJson = j; cfg = Object.assign({}, DEF, c || {}); if (host) applyLook(); if (muted() && busy) { gen++; hide(); } schedule(); } }).catch(function () {});
    raphtor.storage.get('call').then(function (c) {
      if (!c || !c.t || c.t <= lastCall) return; if (!lastCall) { lastCall = c.t; if (Date.now() - c.t > 15000) return; }
      lastCall = c.t; if (D.visibilityState !== 'visible') return;
      if (c.k === 'sleep') { sleeping = true; clearTimeout(timer); return; } if (c.k === 'wake') { sleeping = false; schedule(); return; }
      sleeping = false; if (asleep) { wake(); return; } walk({ type: (c.k === 'peek' || c.k === 'peektop' || c.k === 'hide' || c.k === 'hideseek') ? c.k : c.k === 'wave' ? 'wave' : c.k === 'dance' ? 'dance' : c.k === 'tip' ? 'tip' : c.k === 'roar' ? 'roar' : 'say', text: c.k === 'call' ? 'Du hast gerufen? 🦖' : undefined });
    }).catch(function () {});
  }
  function watchTabs() {
    setInterval(function () {
      sync(); if (D.visibilityState !== 'visible' || sleeping || !cfg.tabs) return;
      raphtor.tabs.list().then(function (l) {
        var n = l.length;
        return raphtor.storage.get('n').then(function (prev) {
          raphtor.storage.set('n', { n: n, t: Date.now() });
          if (prev && Date.now() - prev.t < 20000) {
            if (n < prev.n) walk({ type: 'say', text: pick(BYE), quick: false });
            else if (n >= 15 && prev.n < 15 && Date.now() - lastBig > 600000) { lastBig = Date.now(); walk({ type: 'say', text: pick(MANY) }); }
          }
        });
      }).catch(function () {});
    }, 4000);
    setInterval(napCheck, 10000);
  }

  ['mousemove', 'keydown', 'scroll', 'pointerdown', 'wheel'].forEach(function (ev) { D.addEventListener(ev, touch, { capture: true, passive: true }); });
  raphtor.storage.get('sleep').then(function (v) { sleeping = v === true; }).catch(function () {}).then(function () { return raphtor.storage.get('cfg'); }).then(function (c) { cfgJson = JSON.stringify(c || {}); cfg = Object.assign({}, DEF, c || {}); }).catch(function () {}).then(function () { if (!sleeping) schedule(); siteCheck(); });
  watchTabs();
  D.addEventListener('keydown', function (e) {
    if (!e.altKey || e.ctrlKey || e.metaKey || (e.key !== 'r' && e.key !== 'R')) return;
    e.preventDefault(); e.stopPropagation();
    if (e.shiftKey) { sleeping = !sleeping; raphtor.storage.set('sleep', sleeping).catch(function () {}); if (sleeping) { clearTimeout(timer); ensure(); say('Zzz … gute Nacht. 💤', 2200); } else { say('Ich bin wieder da!', 2200); schedule(); } }
    else { sleeping = false; if (asleep) { wake(); return; } if (busy) say('Du hast gerufen? 🦖', 2600); else walk({ type: 'say', text: 'Du hast gerufen? 🦖' }); }
  }, true);
}
