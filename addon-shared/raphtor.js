(function () {
  // Gemeinsamer Teil fuer Add-On-Seiten: uebernimmt das Design des Browsers und zeigt (wenn nicht ausgeblendet) den Raptor.
  var api = window.raphtorAddon; if (!api || !api.theme) return;
  var me = document.currentScript, wantLogo = me && me.getAttribute('data-logo') === '1';
  api.theme().then(function (t) {
    if (!t) return;
    var r = document.documentElement; r.dataset.design = t.design || 'violet'; r.dataset.anim = t.anim === false ? 'off' : 'on';
    r.style.setProperty('--raphtor-c1', t.bg[0]); r.style.setProperty('--raphtor-c2', t.bg[1]);
    r.style.setProperty('--raphtor-accent', t.accent); r.style.setProperty('--raphtor-deep', t.deep);
    window.raphtorTheme = t; document.dispatchEvent(new CustomEvent('raphtor-theme', { detail: t }));
    if (wantLogo && !document.getElementById('raphtor-blobs')) { var bg = document.createElement('div'); bg.id = 'raphtor-blobs'; bg.setAttribute('aria-hidden', 'true'); bg.innerHTML = '<i class="b1"></i><i class="b2"></i><i class="b3"></i>'; (document.body || document.documentElement).appendChild(bg); }
    if (!wantLogo || t.showLogo === false || document.getElementById('raphtor-logo')) return;
    var d = document.createElement('div');
    d.innerHTML = '<svg id="raphtor-logo" viewBox="0 0 130 130" aria-hidden="true"><circle class="lg-ring" cx="65" cy="65" r="62"/><g transform="translate(11.7 26.5) scale(.82)"><g class="lg-bob">'
      + '<polygon class="lg-s s1" points="26,46 24,18 38,40"/><polygon class="lg-s s2" points="36,40 40,10 50,38"/><polygon class="lg-s s3" points="48,38 58,8 62,40"/><polygon class="lg-s s4" points="60,40 74,16 72,46"/>'
      + '<path class="lg-head" d="M16 58 C18 44 32 36 50 38 L88 46 C100 48 112 52 114 58 C114 64 110 68 104 70 L64 78 C58 86 44 90 32 86 C20 82 14 70 16 58 Z"/>'
      + '<path class="lg-mouth" d="M113 61 C96 64 78 66 62 68 C57 68.5 54 66 52 62"/><g class="lg-eye"><circle cx="50" cy="52" r="10"/><ellipse cx="50" cy="52" rx="2.8" ry="8.5"/></g>'
      + '<path class="lg-brow" d="M38 44 Q50 35 63 44"/></g></g></svg>';
    var lg = d.firstChild; (document.body || document.documentElement).appendChild(lg);
    if (t.logoUrl) { lg.setAttribute('role', 'link'); lg.setAttribute('tabindex', '0'); lg.setAttribute('aria-label', t.logoUrl);
      lg.onclick = function () { location.href = t.logoUrl; }; lg.onkeydown = function (e) { if (e.key === 'Enter') location.href = t.logoUrl; }; }
  });
})();
