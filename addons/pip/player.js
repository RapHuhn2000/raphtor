// Fenster fuer "Bild in Bild": zeigt das Bild, das die Seite herueberschickt (WebRTC lokal), und steuert das Video in der Seite.
var src = window.opener, pc = null, first = true, seeking = false, last = {};
var $ = function (id) { return document.getElementById(id); };
var v = $('v');
function send(m) { try { src.postMessage(m, '*'); } catch (e) {} }
function fmt(s) { if (!isFinite(s)) return 'LIVE'; s = Math.max(0, Math.floor(s)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); }
function ui(s) {
  last = s;
  $('pp').textContent = s.paused ? '▶' : '⏸';
  var vol = s.muted ? 0 : s.vol;
  $('mu').textContent = vol === 0 ? '🔇' : vol < 0.4 ? '🔈' : vol < 0.75 ? '🔉' : '🔊';
  if (!seeking) $('vol').value = String(Math.round(vol * 100));
  var can = isFinite(s.dur) && s.dur > 0;
  $('seek').disabled = $('b10').disabled = $('f10').disabled = !can;
  if (can && !seeking) $('seek').value = String(Math.round(s.cur / s.dur * 1000));
  $('tm').textContent = can ? fmt(s.cur) + ' / ' + fmt(s.dur) : (s.dur === Infinity ? 'LIVE' : '');
  $('ttl').textContent = s.title || '';
  document.title = s.title || 'Bild in Bild';
}
window.addEventListener('message', function (e) {
  if (e.source !== src) return;
  var m = e.data || {};
  if (m.t === 'offer') {
    pc = new RTCPeerConnection({ iceServers: [] });
    pc.onicecandidate = function (ev) { if (ev.candidate) send({ t: 'ice', c: ev.candidate.toJSON() }); };
    pc.ontrack = function (ev) { v.srcObject = ev.streams[0] || new MediaStream([ev.track]); v.play().catch(function () {}); $('msg').style.display = 'none'; };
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
$('b10').addEventListener('click', function () { cmd('jump', -10); });
$('f10').addEventListener('click', function () { cmd('jump', 10); });
$('next').addEventListener('click', function () { cmd('next'); });
$('prev').addEventListener('click', function () { cmd('prev'); });
$('mu').addEventListener('click', function () { cmd('mute'); });
$('vol').addEventListener('input', function () { seeking = true; cmd('vol', Number($('vol').value) / 100); });
$('vol').addEventListener('change', function () { seeking = false; });
$('seek').addEventListener('input', function () { seeking = true; if (isFinite(last.dur)) cmd('seek', Number($('seek').value) / 1000 * last.dur); });
$('seek').addEventListener('change', function () { seeking = false; });
v.addEventListener('dblclick', function () { cmd(last.paused ? 'play' : 'pause'); });
document.addEventListener('keydown', function (e) {
  if (e.code === 'Space') { e.preventDefault(); cmd(last.paused ? 'play' : 'pause'); }
  else if (e.key === 'ArrowLeft') cmd('jump', -10); else if (e.key === 'ArrowRight') cmd('jump', 10);
  else if (e.key === 'ArrowUp') { e.preventDefault(); cmd('vol', Math.min(1, (last.muted ? 0 : last.vol) + 0.05)); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); cmd('vol', Math.max(0, (last.muted ? 0 : last.vol) - 0.05)); }
  else if (e.key === 'm' || e.key === 'M') cmd('mute');
  else if (e.key === 'Escape') { cmd('close'); window.close(); }
});
// Leiste nur zeigen, solange die Maus im Fenster ist
function hov(on) { document.body.classList.toggle('hover', on); }
document.addEventListener('mouseenter', function () { hov(true); });
document.addEventListener('mousemove', function () { hov(true); });
document.addEventListener('mouseleave', function () { hov(false); });
window.addEventListener('blur', function () { /* Fokus verloren: Leiste bleibt vom Mauszeiger abhaengig */ });
