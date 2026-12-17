// Fenster fuer "Bild in Bild": zeigt das Bild, das die Seite herueberschickt (WebRTC lokal), und steuert das Video in der Seite.
var src = window.opener, pc = null, first = true, seeking = false, last = {};
var $ = function (id) { return document.getElementById(id); };
var v = $('v');
function send(m) { try { src.postMessage(m, '*'); } catch (e) {} }
function fmt(s) { if (!isFinite(s)) return 'LIVE'; s = Math.max(0, Math.floor(s)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); }
var ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="M6 5h2.5v14H6zM20 5v14L9.5 12z"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M15.5 5H18v14h-2.5zM4 5l10.5 7L4 19z"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M5 3.6 12 10.6l7-7L20.4 5l-7 7 7 7-1.4 1.4-7-7-7 7L3.6 19l7-7-7-7z"/></svg>',
  v0: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9zM16 9.5l5 5M21 9.5l-5 5" stroke="#fff" stroke-width="1.8" fill="#fff"/></svg>',
  v1: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9zM15.5 9a4 4 0 0 1 0 6" stroke="#fff" stroke-width="1.8" fill="#fff"/></svg>',
  v2: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" stroke="#fff" stroke-width="1.8" fill="#fff"/></svg>'
};
$('prev').innerHTML = ICON.prev; $('next').innerHTML = ICON.next; $('x').innerHTML = ICON.x; $('pp').innerHTML = ICON.pause; $('mu').innerHTML = ICON.v2;
function fill(el) { el.style.setProperty('--p', (Number(el.value) / Number(el.max) * 100) + '%'); }
var first = true;
function audioUi() {
  var vol = v.muted ? 0 : v.volume;
  $('mu').innerHTML = vol === 0 ? ICON.v0 : vol < 0.5 ? ICON.v1 : ICON.v2;
  if (!seeking) $('vol').value = String(Math.round(vol * 100));
  fill($('vol'));
}
function audioSet() { cmd('audio', { vol: v.volume, muted: v.muted }); audioUi(); }
v.addEventListener('volumechange', audioUi);
function ui(s) {
  last = s;
  $('pp').innerHTML = s.paused ? ICON.play : ICON.pause;
  if (first) { first = false; v.volume = Math.max(0, Math.min(1, s.vol)); v.muted = !!s.muted; v.play().catch(function () {}); }
  var can = isFinite(s.dur) && s.dur > 0;
  $('seek').disabled = !can;
  if (can && !seeking) $('seek').value = String(Math.round(s.cur / s.dur * 1000));
  $('tm').textContent = can ? fmt(s.cur) + ' / ' + fmt(s.dur) : (s.dur === Infinity ? 'LIVE' : '');
  fill($('seek')); fill($('vol'));
  document.title = s.title || 'Bild in Bild';
}
window.addEventListener('message', function (e) {
  if (e.source !== src) return;
  var m = e.data || {};
  if (m.t === 'offer') {
    pc = new RTCPeerConnection({ iceServers: [] });
    pc.onicecandidate = function (ev) { if (ev.candidate) send({ t: 'ice', c: ev.candidate.toJSON() }); };
    pc.ontrack = function (ev) { try { ev.receiver.playoutDelayHint = 0.15; ev.receiver.jitterBufferTarget = 150; } catch (er) {} v.srcObject = ev.streams[0] || new MediaStream([ev.track]); v.play().catch(function () {}); $('msg').style.display = 'none'; };
    pc.setRemoteDescription({ type: 'offer', sdp: m.sdp }).then(function () { return pc.createAnswer(); })
      .then(function (a) { return pc.setLocalDescription(a).then(function () { send({ t: 'answer', sdp: a.sdp }); }); })
      .catch(function () { $('msg').textContent = 'Verbindung fehlgeschlagen'; });
  } else if (m.t === 'ice' && pc && m.c) { pc.addIceCandidate(m.c).catch(function () {}); }
  else if (m.t === 'state') ui(m);
  else if (m.t === 'close') window.close();
});
send({ t: 'hello' });
// Wenn die Seite weg ist, schliesst sich das Fenster
setInterval(function () { if (!src || src.closed) window.close(); }, 1000);

function cmd(a, x) { send({ t: 'cmd', a: a, x: x }); }
$('x').addEventListener('click', function () { cmd('close'); window.close(); });
$('pp').addEventListener('click', function () { cmd(last.paused ? 'play' : 'pause'); });
$('next').addEventListener('click', function () { cmd('next'); });
$('prev').addEventListener('click', function () { cmd('prev'); });
$('mu').addEventListener('click', function () { v.muted = !v.muted; if (!v.muted && v.volume === 0) v.volume = 0.5; audioSet(); });
$('vol').addEventListener('input', function () { fill($('vol')); seeking = true; v.volume = Number($('vol').value) / 100; v.muted = v.volume === 0; audioSet(); });
$('vol').addEventListener('change', function () { seeking = false; });
$('seek').addEventListener('input', function () { fill($('seek')); seeking = true; if (isFinite(last.dur)) cmd('seek', Number($('seek').value) / 1000 * last.dur); });
$('seek').addEventListener('change', function () { seeking = false; });
v.addEventListener('dblclick', function () { cmd(last.paused ? 'play' : 'pause'); });
document.addEventListener('keydown', function (e) {
  if (e.code === 'Space') { e.preventDefault(); cmd(last.paused ? 'play' : 'pause'); }
  else if (e.key === 'ArrowLeft') cmd('jump', -10); else if (e.key === 'ArrowRight') cmd('jump', 10);
  else if (e.key === 'ArrowUp') { e.preventDefault(); v.muted = false; v.volume = Math.min(1, Math.round((v.volume + 0.05) * 20) / 20); audioSet(); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); v.volume = Math.max(0, Math.round((v.volume - 0.05) * 20) / 20); v.muted = v.volume === 0; audioSet(); }
  else if (e.key === 'm' || e.key === 'M') { v.muted = !v.muted; audioSet(); }
  else if (e.key === 'Escape') { cmd('close'); window.close(); }
});
// Leiste nur zeigen, solange die Maus im Fenster ist. Das Fenster wird nativ verschoben (Ziehflaeche), dort kommen keine
// Mausereignisse an: deshalb meldet der Browser selbst, ob die Maus im Fenster ist (raphtorPopup.onHover).
function hov(on) { document.body.classList.toggle('hover', on); }
if (window.raphtorPopup) window.raphtorPopup.onHover(hov);
else { document.addEventListener('mouseenter', function () { hov(true); }); document.addEventListener('mousemove', function () { hov(true); }); document.addEventListener('mouseleave', function () { hov(false); }); }

// Groesse an die Seite melden (die Uebertragung passt sich an die Fenstergroesse an) und Ziehflaechen nach dem Vergroessern neu setzen
function reportSize() { send({ t: 'size', w: Math.round(window.innerWidth * (window.devicePixelRatio || 1)), h: Math.round(window.innerHeight * (window.devicePixelRatio || 1)) }); }
function refreshDrag() { ['drag', 'tdrag'].forEach(function (id) { var e = $(id); e.style.webkitAppRegion = 'no-drag'; requestAnimationFrame(function () { requestAnimationFrame(function () { e.style.webkitAppRegion = ''; }); }); }); }
var rsT = 0;
window.addEventListener('resize', function () { clearTimeout(rsT); rsT = setTimeout(function () { reportSize(); refreshDrag(); }, 150); });
setTimeout(reportSize, 500);
