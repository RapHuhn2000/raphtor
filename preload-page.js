'use strict';
// Laeuft in jeder Webseite (isolierte Welt): Popup-Schutz, Cookie-Banner, YouTube-Werbung,
// Passwort-Autofill/-Speichern und die Schnittstelle fuer interne Seiten.
const { contextBridge, ipcRenderer, webFrame } = require('electron');

// Werbeblocker fuer diese Seite pausiert? (Schild-Menue -> "Auf <Seite> ausschalten")
let adsOff = false;
try { if (/^https?:$/.test(location.protocol)) adsOff = ipcRenderer.sendSync('ads-off', location.hostname) === true; } catch (e) { /* egal */ }

// ---------------------------------------------------------------- Gewaehlte Kamera/Mikrofon-Quelle (Menue -> Berechtigungen)
if (/^https?:$/.test(location.protocol)) {
  try {
    const prefs = ipcRenderer.sendSync('media-prefs') || {};
    if (prefs.videoinput || prefs.audioinput) {
  // p = gewaehlte Geraetenamen; Geraete-IDs sind pro Seite verschieden, daher erst oeffnen, dann per Name das richtige Geraet suchen
  function shim(p) {
    try {
      var md = navigator.mediaDevices; if (!md || !md.getUserMedia) return;
      var o = md.getUserMedia.bind(md);
      var KINDS = [['audio', 'audioinput', 'getAudioTracks'], ['video', 'videoinput', 'getVideoTracks']];
      md.getUserMedia = function (c) {
        return o(c).then(function (s) {
          try {
            if (!c || typeof c !== 'object') return s;
            var want = KINDS.filter(function (k) { var t = s[k[2]]()[0]; return c[k[0]] && p[k[1]] && t && t.label !== p[k[1]] && !(c[k[0]] && c[k[0]].deviceId); });
            if (!want.length) return s;
            return md.enumerateDevices().then(function (devs) {
              var c2 = Object.assign({}, c), n = 0;
              want.forEach(function (k) {
                var d = devs.filter(function (x) { return x.kind === k[1] && x.label === p[k[1]]; })[0];
                if (!d) return;
                var v = c[k[0]] === true ? {} : Object.assign({}, c[k[0]]); v.deviceId = { exact: d.deviceId }; c2[k[0]] = v; n++;
              });
              if (!n) return s;
              s.getTracks().forEach(function (t) { t.stop(); });
              return o(c2).catch(function () { return o(c); });
            }).catch(function () { return s; });
          } catch (e) { return s; }
        });
      };
    } catch (e) { /* egal */ }
  }
  webFrame.executeJavaScript('(' + shim.toString() + ')(' + JSON.stringify(prefs) + ');');
    }
  } catch (e) { /* egal */ }
}

// ---------------------------------------------------------------- Passkeys: keine "stille" Anfrage (Hauptwelt der Seite)
// Seiten wie Google fragen beim Laden unauffaellig nach Passkeys (mediation "conditional"), die Chrome nur als
// Vorschlag im Eingabefeld zeigt. Hier gibt es diesen Vorschlag nicht, stattdessen ging jedes Mal das Windows-Fenster auf.
// Die Anfrage bleibt deshalb unbeantwortet; ein Klick auf "Mit Passkey anmelden" funktioniert weiterhin.
if (location.protocol === 'https:') {
  try {
    webFrame.executeJavaScript('(function(){try{' +
      'var P=window.PublicKeyCredential,C=window.CredentialsContainer;if(!P||!C)return;' +
      'P.isConditionalMediationAvailable=function(){return Promise.resolve(false);};' +
      'var caps=P.getClientCapabilities;if(caps)P.getClientCapabilities=function(){return caps.call(P).then(function(r){return Object.assign({},r,{conditionalGet:false,conditionalCreate:false});});};' +
      'var get=C.prototype.get;C.prototype.get=function(o){' +
      'if(!o||o.mediation!=="conditional"||!o.publicKey)return get.apply(this,arguments);' +
      'var s=o.signal;return new Promise(function(_,no){if(!s)return;' +
      'function stop(){no(s.reason||new DOMException("Aborted","AbortError"));}' +
      'if(s.aborted)stop();else s.addEventListener("abort",stop,{once:true});});};' +
      '}catch(e){}})();');
  } catch (e) { /* egal */ }
}

// ---------------------------------------------------------------- Popup-Schutz (Hauptwelt der Seite)
try {
  webFrame.executeJavaScript('(function(){try{var o=window.open;window.open=function(){' +
    'if(navigator.userActivation&&navigator.userActivation.isActive)return o.apply(this,arguments);return null;};}catch(e){}})();');
} catch (e) { /* egal */ }

// ---------------------------------------------------------------- Google-Anmeldung: wie ein normaler Chrome auftreten
// Google lehnt Browser ab, deren JS-Angaben (userAgentData, window.chrome) nicht zum Chrome-Header passen.
if (location.protocol === 'https:' && /^([a-z0-9-]+\.)*(google\.(com|de|at|ch)|youtube\.com)$/.test(location.hostname)) {
  try {
    webFrame.executeJavaScript('(function(){try{' +
      'var u=navigator.userAgentData;if(u){var cv=(/Chrome\\/(\\d+)/.exec(navigator.userAgent)||[0,"156"])[1];' +
      'var B=[{brand:"Chromium",version:cv},{brand:"Google Chrome",version:cv},{brand:"Not.A/Brand",version:"99"}];' +
      'var P=Object.getPrototypeOf(u);' +
      'Object.defineProperty(P,"brands",{configurable:true,get:function(){return B;}});' +
      'var og=P.getHighEntropyValues;P.getHighEntropyValues=function(h){return og.call(this,h).then(function(r){' +
      'r.brands=B;if(r.fullVersionList)r.fullVersionList=B.map(function(b){return{brand:b.brand,version:b.version+".0.0.0"};});return r;});};}' +
      'var c=window.chrome=window.chrome||{};' +
      'if(!c.app)c.app={isInstalled:false,InstallState:{DISABLED:"disabled",INSTALLED:"installed",NOT_INSTALLED:"not_installed"},RunningState:{CANNOT_RUN:"cannot_run",READY_TO_RUN:"ready_to_run",RUNNING:"running"}};' +
      'if(!c.runtime)c.runtime={};' +
      'if(!c.loadTimes)c.loadTimes=function(){return{requestTime:Date.now()/1000,startLoadTime:Date.now()/1000,commitLoadTime:Date.now()/1000,finishDocumentLoadTime:0,finishLoadTime:0,firstPaintTime:0,firstPaintAfterLoadTime:0,navigationType:"Other",wasFetchedViaSpdy:true,wasNpnNegotiated:true,npnNegotiatedProtocol:"h2",wasAlternateProtocolAvailable:false,connectionInfo:"h2"};};' +
      'if(!c.csi)c.csi=function(){return{startE:Date.now(),onloadT:Date.now(),pageT:performance.now(),tran:15};};' +
      '}catch(e){}})();');
  } catch (e) { /* egal */ }
}

// ---------------------------------------------------------------- YouTube: Werbe-Angaben aus den Player-Daten entfernen (bevor der Player sie sieht)
// Dann startet das Video sofort, statt erst Werbung zu laden und zu ueberspringen.
if (!adsOff && /(^|\.)youtube\.com$/.test(location.hostname)) {
  try {
    webFrame.executeJavaScript('(function(){try{' +
      'var K=["adPlacements","adSlots","playerAds"];' +
      'function prune(o){try{if(o&&typeof o==="object"){for(var i=0;i<K.length;i++){if(K[i] in o)delete o[K[i]];}' +
      'if(o.playerResponse)prune(o.playerResponse);}}catch(e){}return o;}' +
      'var op=JSON.parse;JSON.parse=function(){var r=op.apply(this,arguments);' +
      'if(r&&typeof r==="object"&&(r.adPlacements||r.playerAds||r.adSlots||r.playerResponse))prune(r);return r;};' +
      'var oj=Response.prototype.json;Response.prototype.json=function(){return oj.apply(this,arguments).then(function(r){return prune(r);});};' +
      'var v;Object.defineProperty(window,"ytInitialPlayerResponse",{configurable:true,get:function(){return v;},set:function(x){v=prune(x);}});' +
      '}catch(e){}})();');
    // Keine automatische Lautstaerke-Absenkung: YouTube drueckt laute Videos nach 1-2 s auf ca. 40-60 % (Lautheits-Angleich).
    // Die Lautstaerke des Videos folgt stattdessen genau dem YouTube-Regler (nur Anheben, nie unter den Reglerwert).
    webFrame.executeJavaScript('(function(){try{' +
      'var d=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,"volume");if(!d||!d.set)return;' +
      'Object.defineProperty(HTMLMediaElement.prototype,"volume",{configurable:true,enumerable:d.enumerable,get:d.get,set:function(v){' +
      'try{if(this.classList&&this.classList.contains("html5-main-video")){var mp=document.getElementById("movie_player");' +
      'if(mp&&typeof mp.getVolume==="function"){var u=mp.getVolume()/100;if(u>=0&&u<=1&&v<u)v=u;}}}catch(e){}' +
      'd.set.call(this,v);}});' +
      '}catch(e){}})();');
  } catch (e) { /* egal */ }
}

// ---------------------------------------------------------------- interne Seiten
if (location.protocol === 'file:') {
  contextBridge.exposeInMainWorld('app', { call: (name, ...args) => ipcRenderer.invoke('int', name, ...args) });
}

const host = location.hostname;
const isWeb = /^https?:$/.test(location.protocol);

function addCss(css) {
  const s = document.createElement('style');
  s.textContent = css;
  (document.head || document.documentElement).appendChild(s);
}

function whenRoot(fn) {
  if (document.documentElement) { fn(); return; }
  const mo = new MutationObserver(() => { if (document.documentElement) { mo.disconnect(); fn(); } });
  mo.observe(document, { childList: true });
}

if (isWeb) whenRoot(() => {
  // ------------------------------------------------------------ Cookie-Banner ausblenden + ablehnen
  const BANNER_SEL = [
    '#onetrust-banner-sdk', '#onetrust-consent-sdk', '#CybotCookiebotDialog', '#CybotCookiebotDialogBodyUnderlay', '.cc-window',
    '#cookie-banner', '#cookieBanner', '.cookie-banner', '.cookiebanner', '.cookie-notice', '#cookie-law-info-bar', '.fc-consent-root',
    'div[id^="sp_message_container"]', '.qc-cmp2-container', '#usercentrics-root', '#cmpbox', '.cmpbox', '#didomi-host',
    '#gdpr-cookie-message', '.truste_overlay', '#cookiescript_injected', '.osano-cm-window', '#cmp-app-container',
  ].join(',');
  addCss(BANNER_SEL + '{display:none!important}');
  // Die Seite sperrt das Scrollen, solange ihr (jetzt ausgeblendetes) Cookie-Banner offen ist: Sperre aufheben
  addCss('html.sp-message-open,body.sp-message-open,html.sp-message-open body,html.fc-dialog-open,body.fc-dialog-open,body.modal-open-cmp{overflow:auto!important;position:static!important;height:auto!important}');
  let unlockPending = false;
  const unlockScroll = () => {
    unlockPending = false;
    try {
      if (!document.querySelector(BANNER_SEL)) return;
      for (const el of [document.documentElement, document.body]) {
        if (!el) continue;
        const cs = getComputedStyle(el);
        if (cs.overflowY === 'hidden' || cs.overflowY === 'clip') el.style.setProperty('overflow', 'auto', 'important');
        if (cs.position === 'fixed' && el === document.body) el.style.setProperty('position', 'static', 'important');
      }
    } catch (e) { /* egal */ }
  };
  const askUnlock = () => { if (!unlockPending) { unlockPending = true; setTimeout(unlockScroll, 150); } };
  setInterval(unlockScroll, 1000);
  new MutationObserver(askUnlock).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'], childList: true, subtree: false });
  const watchBody = () => { if (document.body) new MutationObserver(askUnlock).observe(document.body, { attributes: true, attributeFilter: ['class', 'style'], childList: true }); else setTimeout(watchBody, 300); };
  watchBody();

  const REJECT = /^(alle ablehnen|ablehnen|nur notwendige( cookies)?( akzeptieren| zulassen)?|nur erforderliche( cookies)?|nur essenzielle( cookies)?|notwendige cookies akzeptieren|reject all|reject|decline( all)?|only necessary|necessary only|deny( all)?|refuse all)$/i;
  const BANNER_BOX = '[id*="cookie" i],[class*="cookie" i],[id*="consent" i],[class*="consent" i],[id*="onetrust" i],[id*="cmp" i],[class*="cmp" i],[role=dialog],[aria-modal=true]';
  let tries = 0;
  const rejectTimer = setInterval(() => {
    if (++tries > 20) { clearInterval(rejectTimer); return; }
    for (const b of document.querySelectorAll('button,a[role=button],[role=button],a.btn')) {
      if (REJECT.test((b.textContent || '').trim()) && b.closest(BANNER_BOX)) { try { b.click(); } catch (e) { /* egal */ } clearInterval(rejectTimer); return; }
    }
  }, 700);

  // ------------------------------------------------------------ YouTube-Werbung
  if (!adsOff && /(^|\.)youtube\.com$/.test(host)) {
    addCss('#masthead-ad,ytd-ad-slot-renderer,ytd-in-feed-ad-layout-renderer,ytd-display-ad-renderer,ytd-banner-promo-renderer,' +
      'ytd-promoted-sparkles-web-renderer,#player-ads,.ytp-ad-overlay-container,.ytp-ad-module,ytd-merch-shelf-renderer,' +
      'ytd-statement-banner-renderer,tp-yt-paper-dialog:has(ytd-enforcement-message-view-model){display:none!important}');
    let wasMuted = null;
    setInterval(() => {
      const player = document.querySelector('.html5-video-player');
      const video = document.querySelector('video.html5-main-video');
      if (!player || !video) return;
      if (player.classList.contains('ad-showing')) {
        if (wasMuted === null) wasMuted = video.muted;
        video.muted = true;
        const skip = document.querySelector('.ytp-skip-ad-button,.ytp-ad-skip-button,.ytp-ad-skip-button-modern,.ytp-ad-skip-button-container button');
        if (skip) { try { skip.click(); } catch (e) { /* egal */ } }
        if (isFinite(video.duration) && video.duration > 0) { try { video.currentTime = video.duration; } catch (e) { /* egal */ } }
        try { video.playbackRate = 16; } catch (e) { /* egal */ }
      } else if (wasMuted !== null) {
        video.muted = wasMuted; wasMuted = null;
        try { video.playbackRate = 1; } catch (e) { /* egal */ }
      }
    }, 100);
  }

  // ------------------------------------------------------------ Passwort-Autofill und -Speichern
  const TEXTLIKE = ['text', 'email', 'tel', ''];
  const visible = (el) => !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  function setVal(el, v) {
    const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    d.set.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function scopeOf(el) { return el.form || document; }
  function passwordFieldFor(el) {
    if (el.type === 'password') return el;
    return [...scopeOf(el).querySelectorAll('input[type=password]')].find(visible) || null;
  }
  function userFieldFor(pw) {
    const inputs = [...scopeOf(pw).querySelectorAll('input')];
    for (let i = inputs.indexOf(pw) - 1; i >= 0; i--) if (TEXTLIKE.includes(inputs[i].type) && visible(inputs[i])) return inputs[i];
    return null;
  }

  let bubble = null;
  function hideBubble() { if (bubble) { bubble.remove(); bubble = null; } }
  async function showBubble(field) {
    const pw = passwordFieldFor(field);
    if (!pw) return;
    let r;
    try { r = await ipcRenderer.invoke('pw:query'); } catch (e) { return; }
    if (!r || r.state === 'none') return;
    hideBubble();
    const hostEl = document.createElement('div');
    const rect = field.getBoundingClientRect();
    hostEl.style.cssText = 'position:fixed;z-index:2147483647;left:' + Math.max(4, rect.left) + 'px;top:' + (rect.bottom + 4) + 'px';
    const sh = hostEl.attachShadow({ mode: 'closed' });
    const box = document.createElement('div');
    box.style.cssText = 'background:#1b1830;color:#fff;font:13px "Segoe UI",sans-serif;border:1px solid #7c5cff;border-radius:10px;padding:4px;box-shadow:0 6px 24px #0009;min-width:210px';
    const row = (text, fn) => {
      const d = document.createElement('div');
      d.textContent = text;
      d.style.cssText = 'padding:8px 12px;border-radius:7px;cursor:pointer';
      d.onmouseenter = () => { d.style.background = '#33295e'; };
      d.onmouseleave = () => { d.style.background = ''; };
      d.onmousedown = (e) => { e.preventDefault(); fn(); };
      box.appendChild(d);
    };
    if (r.state === 'locked') row('🔑 Tresor entsperren …', () => { hideBubble(); ipcRenderer.invoke('pw:open'); });
    else r.items.forEach((it) => row('🔑 ' + (it.user || '(ohne Benutzername)'), async () => {
      hideBubble();
      const c = await ipcRenderer.invoke('pw:cred', it.id);
      if (!c) return;
      const u = userFieldFor(pw);
      if (u && c.user) setVal(u, c.user);
      setVal(pw, c.pass);
    }));
    sh.appendChild(box);
    document.documentElement.appendChild(hostEl);
    bubble = hostEl;
  }
  document.addEventListener('focusin', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement)) return;
    if (t.type === 'password' || (TEXTLIKE.includes(t.type) && passwordFieldFor(t))) showBubble(t);
  }, true);
  document.addEventListener('focusout', () => setTimeout(hideBubble, 150), true);
  window.addEventListener('scroll', hideBubble, true);

  let lastCapture = 0;
  function capture(root) {
    const pw = [...(root || document).querySelectorAll('input[type=password]')].find((p) => p.value);
    if (!pw || Date.now() - lastCapture < 1500) return;
    lastCapture = Date.now();
    const u = userFieldFor(pw);
    ipcRenderer.send('pw:capture', { user: u ? u.value : '', pass: pw.value });
  }
  document.addEventListener('submit', (e) => capture(e.target), true);
  document.addEventListener('click', (e) => {
    const b = e.target && e.target.closest && e.target.closest('button,input[type=submit]');
    if (b) capture(b.form || document);
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target && e.target.type === 'password') capture(e.target.form || document); }, true);
});
