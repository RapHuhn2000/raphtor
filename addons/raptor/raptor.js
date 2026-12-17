// Raphtor-Add-On "Raptor-Maskottchen": ein kleiner Raptor wandert ab und zu ueber den unteren Seitenrand.
var W = window, D = document;
if (W.top === W && !W.__raphtorRaptor) {
  W.__raphtorRaptor = true;
  var host = null, wrap = null, bubble = null, busy = false, sleeping = false, timer = 0, lastBig = 0;
  var LINES = ['Rawr! 🦖', 'Ich pass auf deine Tabs auf.', 'Noch ein Tab? Mutig.', 'Hast du heute schon was getrunken?', 'Klick mich ruhig, ich beiße nicht. Meistens.', 'Dieser Browser läuft mit Dino-Power.', 'Ich bin nur kurz spazieren.', 'Pssst – Alt+Shift+R schickt mich schlafen.'];
  var BYE = ['Tschüss, Tab! 👋', 'Und weg ist er.', 'Wieder ein Tab weniger. Aufgeräumt!', 'Ruhe in Frieden, Tab.', 'Platz für Neues!'];
  var MANY = ['Ganz schön viele Tabs … soll ich Hilfe holen?', 'So viele Tabs! Hast du die alle gelesen?'];
  var rnd = function (a, b) { return a + Math.random() * (b - a); }, pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };

  var SVG = '<svg viewBox="0 0 120 90" width="84" height="63" xmlns="http://www.w3.org/2000/svg"><g class="bob">'
    + '<path d="M6 50 L40 42 L40 64 Z" fill="#F6EBD9"/><path d="M6 50 L22 47 L22 53 Z" fill="#C8553D"/>'
    + '<g fill="#C8553D"><polygon points="34,38 38,24 46,35"/><polygon points="46,34 52,20 60,32"/><polygon points="58,34 66,21 72,34"/></g>'
    + '<ellipse cx="56" cy="52" rx="27" ry="18" fill="#F6EBD9"/><polygon points="74,40 84,28 92,36 80,58" fill="#F6EBD9"/>'
    + '<ellipse cx="92" cy="30" rx="19" ry="12" fill="#F6EBD9"/><path d="M104 34 C96 36 90 37 82 36" fill="none" stroke="#5B3A29" stroke-width="2" stroke-linecap="round"/>'
    + '<circle cx="90" cy="27" r="5" fill="#E9A23B"/><ellipse cx="90.5" cy="27" rx="1.4" ry="4" fill="#5B3A29"/><path d="M84 22 Q90 18 97 22" fill="none" stroke="#5B3A29" stroke-width="2" stroke-linecap="round"/>'
    + '<rect x="68" y="56" width="9" height="12" rx="4" fill="#F6EBD9" transform="rotate(-15 72 56)"/>'
    + '<g class="leg a"><rect x="48" y="62" width="9" height="22" rx="4" fill="#E6DCCB"/><rect x="46" y="81" width="14" height="6" rx="3" fill="#5B3A29"/></g>'
    + '<g class="leg b"><rect x="60" y="62" width="9" height="22" rx="4" fill="#F6EBD9"/><rect x="58" y="81" width="14" height="6" rx="3" fill="#5B3A29"/></g></g></svg>';
  var CSS = ':host{all:initial}.lane{position:fixed;left:0;right:0;bottom:0;height:110px;pointer-events:none;z-index:2147483646;overflow:hidden}'
    + '.r{position:absolute;bottom:2px;left:0;width:84px;height:63px;pointer-events:auto;cursor:pointer;will-change:transform}.r svg{display:block;overflow:visible}'
    + '.flip svg{transform:scaleX(-1)}.leg{transform-box:fill-box;transform-origin:50% 0}'
    + '.walk .leg.a{animation:stepa .38s ease-in-out infinite}.walk .leg.b{animation:stepb .38s ease-in-out infinite}.walk .bob{animation:bob .38s ease-in-out infinite}'
    + '@keyframes stepa{0%,100%{transform:rotate(-24deg)}50%{transform:rotate(24deg)}}@keyframes stepb{0%,100%{transform:rotate(24deg)}50%{transform:rotate(-24deg)}}@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}'
    + '.jump{animation:jump .5s ease-out}@keyframes jump{0%{margin-bottom:0}40%{margin-bottom:46px}100%{margin-bottom:0}}'
    + '.say{position:absolute;bottom:70px;max-width:230px;padding:7px 11px;border-radius:12px;background:#fff;color:#1b1830;font:600 13px/1.3 "Segoe UI",system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.35);opacity:0;transition:opacity .25s;white-space:normal;pointer-events:none}'
    + '.say.on{opacity:1}.say::after{content:"";position:absolute;bottom:-6px;left:22px;border:6px solid transparent;border-top-color:#fff;border-bottom:0}';

  function ensure() {
    if (host) return;
    host = D.createElement('div'); host.style.cssText = 'all:initial';
    var sh = host.attachShadow({ mode: 'closed' });
    var st = D.createElement('style'); st.textContent = CSS; sh.appendChild(st);
    var lane = D.createElement('div'); lane.className = 'lane';
    wrap = D.createElement('div'); wrap.className = 'r'; wrap.innerHTML = SVG; wrap.style.display = 'none';
    bubble = D.createElement('div'); bubble.className = 'say';
    lane.appendChild(wrap); lane.appendChild(bubble); sh.appendChild(lane);
    (D.body || D.documentElement).appendChild(host);
    wrap.addEventListener('click', function () { wrap.classList.remove('jump'); void wrap.offsetWidth; wrap.classList.add('jump'); say(pick(LINES), 2600); });
  }
  var sayT = 0;
  function place() { if (!bubble || !wrap) return; var x = parseFloat(wrap.dataset.x || '0'); bubble.style.left = Math.max(6, Math.min(innerWidth - 240, x - 10)) + 'px'; }
  function say(text, ms) { ensure(); place(); bubble.textContent = text; bubble.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(function () { bubble.classList.remove('on'); }, ms || 3000); }
  function setX(x) { wrap.dataset.x = x; wrap.style.transform = 'translateX(' + x + 'px)'; place(); }

  // Ueber den Rand laufen: optional bei einem Fuenftel stehenbleiben und etwas sagen
  function walk(text) {
    if (busy || sleeping || D.fullscreenElement || innerWidth < 500) return;
    busy = true; ensure();
    var left = Math.random() < 0.5, w = innerWidth, from = left ? w + 10 : -90, to = left ? -100 : w + 10, speed = 90, dur = Math.abs(to - from) / speed;
    wrap.style.display = 'block'; wrap.classList.toggle('flip', left); wrap.classList.add('walk'); wrap.style.transition = 'none'; setX(from);
    void wrap.offsetWidth;
    var mid = from + (to - from) * rnd(0.3, 0.6), t1 = Math.abs(mid - from) / speed;
    wrap.style.transition = 'transform ' + t1 + 's linear'; setX(mid);
    var tick = setInterval(function () { var r = wrap.getBoundingClientRect(); wrap.dataset.x = r.left; place(); }, 120);
    setTimeout(function () {
      wrap.classList.remove('walk'); clearInterval(tick); wrap.style.transition = 'none'; setX(mid);
      say(text || pick(LINES), 3200);
      setTimeout(function () {
        var tick2 = setInterval(function () { var r = wrap.getBoundingClientRect(); wrap.dataset.x = r.left; place(); }, 120);
        wrap.classList.add('walk'); wrap.style.transition = 'transform ' + (Math.abs(to - mid) / speed) + 's linear'; setX(to);
        setTimeout(function () { clearInterval(tick2); wrap.classList.remove('walk'); wrap.style.display = 'none'; busy = false; schedule(); }, Math.abs(to - mid) / speed * 1000 + 100);
      }, 3400);
    }, t1 * 1000 + 50);
  }
  function schedule() { clearTimeout(timer); if (sleeping) return; timer = setTimeout(function () { walk(); }, rnd(90, 240) * 1000); }

  // Tabs zaehlen: weniger als vorher = ein Tab wurde geschlossen
  function watchTabs() {
    setInterval(function () {
      if (D.visibilityState !== 'visible' || sleeping) return;
      raphtor.tabs.list().then(function (l) {
        var n = l.length;
        return raphtor.storage.get('n').then(function (prev) {
          raphtor.storage.set('n', { n: n, t: Date.now() });
          if (prev && Date.now() - prev.t < 20000) {
            if (n < prev.n) walk(pick(BYE));
            else if (n >= 15 && prev.n < 15 && Date.now() - lastBig > 600000) { lastBig = Date.now(); walk(pick(MANY)); }
          }
        });
      }).catch(function () {});
    }, 4000);
  }

  raphtor.storage.get('sleep').then(function (v) { sleeping = v === true; if (!sleeping) schedule(); }).catch(function () { schedule(); });
  watchTabs();
  D.addEventListener('keydown', function (e) {
    if (!e.altKey || e.ctrlKey || e.metaKey || (e.key !== 'r' && e.key !== 'R')) return;
    e.preventDefault(); e.stopPropagation();
    if (e.shiftKey) { sleeping = !sleeping; raphtor.storage.set('sleep', sleeping).catch(function () {}); if (sleeping) { clearTimeout(timer); ensure(); say('Zzz … gute Nacht. 💤', 2200); } else { say('Ich bin wieder da!', 2200); schedule(); } }
    else { sleeping = false; if (busy) say('Du hast gerufen? 🦖', 2600); else walk('Du hast gerufen? 🦖'); }
  }, true);
}
