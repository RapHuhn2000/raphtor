// Lautstaerke-Leiste unter dem Bild-in-Bild-Fenster: zeigt und steuert die Lautstaerke des Videos in der Seite
var src = window.opener, $ = function (id) { return document.getElementById(id); }, seeking = false;
var ICON = {
  v0: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9zM16 9.5l5 5M21 9.5l-5 5" stroke="#fff" stroke-width="1.8" fill="#fff"/></svg>',
  v1: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9zM15.5 9a4 4 0 0 1 0 6" stroke="#fff" stroke-width="1.8" fill="#fff"/></svg>',
  v2: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" stroke="#fff" stroke-width="1.8" fill="#fff"/></svg>'
};
function send(m) { try { src.postMessage(m, '*'); } catch (e) {} }
function show(vol, muted) {
  var v = muted ? 0 : vol;
  $('mu').innerHTML = v === 0 ? ICON.v0 : v < 0.5 ? ICON.v1 : ICON.v2;
  if (!seeking) $('vol').value = String(Math.round(v * 100));
  $('vol').style.setProperty('--p', $('vol').value + '%'); $('pct').textContent = $('vol').value + '%';
}
window.addEventListener('message', function (e) { if (e.source === src && e.data && e.data.t === 'state') show(e.data.vol, e.data.muted); });
$('vol').addEventListener('input', function () { seeking = true; $('vol').style.setProperty('--p', $('vol').value + '%'); $('pct').textContent = $('vol').value + '%'; send({ t: 'vol', x: Number($('vol').value) / 100 }); });
$('vol').addEventListener('change', function () { seeking = false; });
$('mu').addEventListener('click', function () { send({ t: 'mute' }); });
if (window.raphtorPopup) window.raphtorPopup.onHover(function (on) { document.body.classList.toggle('hover', on); });
else document.body.classList.add('hover');
setInterval(function () { if (!src || src.closed) window.close(); }, 1500);
send({ t: 'hello' });
