// Raphtor-Add-On "Zoom mit Mausrad": Strg + Mausrad aendert den echten Seiten-Zoom des Browsers
var W = window, D = document;
if (W.top === W && !W.__raphtorZoom) {
  W.__raphtorZoom = true;
  var acc = 0, busy = false, toast = null, hideT = 0;
  var show = function (lvl) {
    var pct = Math.round(Math.pow(1.2, lvl) * 100);
    if (!toast) {
      toast = D.createElement('div');
      toast.style.cssText = 'all:initial;position:fixed;z-index:2147483647;top:14px;right:14px;padding:7px 14px;border-radius:10px;background:rgba(24,22,36,.92);color:#fff;font:600 15px system-ui,sans-serif;pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.4);transition:opacity .25s';
    }
    toast.textContent = pct + ' %';
    if (!toast.isConnected) (D.documentElement || D).appendChild(toast);
    toast.style.opacity = '1'; clearTimeout(hideT);
    hideT = setTimeout(function () { toast.style.opacity = '0'; setTimeout(function () { if (toast && toast.style.opacity === '0') toast.remove(); }, 300); }, 900);
  };
  var step = function (d) { if (busy) return; busy = true; raphtor.zoom.step(d).then(function (l) { if (typeof l === 'number') show(l); }).catch(function () {}).then(function () { busy = false; }); };
  W.addEventListener('wheel', function (e) {
    if (!e.ctrlKey) return;
    e.preventDefault(); e.stopImmediatePropagation();
    acc += e.deltaY;
    if (Math.abs(acc) >= 40) { step(acc < 0 ? 1 : -1); acc = 0; }
  }, { passive: false, capture: true });
}
