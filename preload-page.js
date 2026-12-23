'use strict';
// Laeuft in jeder Webseite (isolierte Welt): Popup-Schutz, Cookie-Banner, YouTube-Werbung,
// Passwort-Autofill/-Speichern und die Schnittstelle fuer interne Seiten.
const { contextBridge, ipcRenderer, webFrame } = require('electron');

// Werbeblocker fuer diese Seite pausiert? (Schild-Menue -> "Auf <Seite> ausschalten")
let adsOff = false;
try { if (/^https?:$/.test(location.protocol)) adsOff = ipcRenderer.sendSync('ads-off', location.hostname) === true; } catch (e) { /* egal */ }

// ---------------------------------------------------------------- Geraete im Heimnetz (http) von https-Seiten aus: Chromium sperrt das als Mixed Content,
// deshalb laeuft fetch() zu privaten Adressen ueber Raphtor und fragt vorher nach (Berechtigung "Geraete in deinem Heimnetz")
if (location.protocol === 'https:') {
  try {
    const key = '__rl' + Math.random().toString(36).slice(2, 10);
    contextBridge.exposeInMainWorld(key, { go: (req) => ipcRenderer.invoke('page-lan', req) });
    const shim = function (key) {
      var of = window.fetch, B = window[key]; try { delete window[key]; } catch (e) { /* egal */ }
      if (!B || !of) return;
      var priv = function (u) { try { var x = new URL(u, location.href); if (x.protocol !== 'http:') return null; var h = x.hostname; if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(h) || /\.local$/i.test(h) || /^\[(fe80|fc|fd)/i.test(h)) return x; } catch (e) { /* egal */ } return null; };
      var nf = function () { return new TypeError('Failed to fetch'); };
      window.fetch = function (input, init) {
        var url; try { url = typeof input === 'string' ? input : (input && input.url) || String(input); } catch (e) { return of.apply(this, arguments); }
        var x = priv(url); if (!x) return of.apply(this, arguments);
        return (async function () {
          var rq; try { rq = new Request(input, init); } catch (e) { throw nf(); }
          var method = rq.method.toUpperCase(), body = null;
          if (method !== 'GET' && method !== 'HEAD') { try { body = await rq.arrayBuffer(); } catch (e) { throw nf(); } }
          var hs = []; rq.headers.forEach(function (v, k) { hs.push([k, v]); });
          var r; try { r = await B.go({ url: x.href, method: method, headers: hs, body: body && body.byteLength ? body : null }); } catch (e) { throw nf(); }
          return new Response(r.body, { status: r.status, statusText: r.statusText, headers: r.headers });
        })();
      };
    };
    webFrame.executeJavaScript('(' + shim.toString() + ')(' + JSON.stringify(key) + ');');
  } catch (e) { /* egal */ }
}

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
      // Proxy: die Funktionen sehen fuer die Seite weiter wie die eingebauten aus (Bot-Pruefungen)
      'var av=P.isConditionalMediationAvailable;if(av)P.isConditionalMediationAvailable=new Proxy(av,{apply:function(){return Promise.resolve(false);}});' +
      'var caps=P.getClientCapabilities;if(caps)P.getClientCapabilities=new Proxy(caps,{apply:function(f,t,a){return Reflect.apply(f,t,a).then(function(r){return Object.assign({},r,{conditionalGet:false,conditionalCreate:false});});}});' +
      'C.prototype.get=new Proxy(C.prototype.get,{apply:function(f,t,a){var o=a[0];' +
      'if(!o||o.mediation!=="conditional"||!o.publicKey)return Reflect.apply(f,t,a);' +
      'var s=o.signal;return new Promise(function(_,no){if(!s)return;' +
      'function stop(){no(s.reason||new DOMException("Aborted","AbortError"));}' +
      'if(s.aborted)stop();else s.addEventListener("abort",stop,{once:true});});}});' +
      '}catch(e){}})();');
  } catch (e) { /* egal */ }
}

// ---------------------------------------------------------------- Popup-Schutz (Hauptwelt der Seite)
try {
  webFrame.executeJavaScript('(function(){try{window.open=new Proxy(window.open,{apply:function(f,t,a){' +
    'if(navigator.userActivation&&navigator.userActivation.isActive)return Reflect.apply(f,t,a);return null;}});}catch(e){}})();');
} catch (e) { /* egal */ }

// ---------------------------------------------------------------- Google-Anmeldung: wie ein normaler Chrome auftreten
// Google lehnt Browser ab, deren JS-Angaben (userAgentData, window.chrome) nicht zum Chrome-Header passen.
if (location.protocol === 'https:' && /^([a-z0-9-]+\.)*(google\.(com|de|at|ch)|youtube\.com)$/.test(location.hostname)) {
  try {
    webFrame.executeJavaScript('(function(){try{' +
      'var u=navigator.userAgentData;if(u){var cv=(/Chrome\\/(\\d+)/.exec(navigator.userAgent)||[0,"156"])[1];' +
      'var B=[{brand:"Chromium",version:cv},{brand:"Google Chrome",version:cv},{brand:"Not:A-Brand",version:"8"}];' +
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

// ---------------------------------------------------------------- Twitch: Werbung im Videostrom ersetzen
// Twitch schneidet die Werbung serverseitig in den Stream; ein Werbeblocker sieht sie nicht. Waehrend einer
// Werbepause wird derselbe Kanal in einer anderen Player-Art angefragt (meist ohne Werbung). Klappt das nicht,
// wird die Werbung stumm geschaltet und abgedeckt.
if (!adsOff && /(^|\.)twitch\.tv$/.test(location.hostname)) {
  // laeuft im Video-Worker von Twitch (dort werden die Wiedergabelisten geladen)
  function twitchWorker() {
    var real = self.fetch, usher = null, resOf = {}, backup = null, state = 'ok';
    var bc = new BroadcastChannel('raphtor-tw');
    var TYPES = ['embed', 'popout'], tried = 0; // Twitch liefert sie mal mit, mal ohne Werbung
    function tell(s) { if (s !== state) { state = s; bc.postMessage(s); } }
    // Die Markierung bleibt nach der Werbung noch in der Liste; entscheidend ist, ob das neueste Stueck "live" ist
    function isAd(t) {
      if (t.indexOf('stitched') < 0) return false;
      var e = t.match(/#EXTINF:[^\r\n]*/g);
      return !e || !/,live\s*$/.test(e[e.length - 1]);
    }
    function parse(t) {
      var l = t.split('\n'), out = [];
      for (var i = 0; i < l.length; i++) {
        var m = /RESOLUTION=(\d+x\d+)/.exec(l[i]);
        if (m && l[i + 1] && l[i + 1].indexOf('http') === 0) out.push({ res: m[1], url: l[i + 1].trim() });
      }
      return out;
    }
    function text(u) { return real(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }); }
    function variant(type, res) {
      var u = new URL(usher), ch = u.pathname.split('/').pop().replace('.m3u8', '');
      var q = 'query{streamPlaybackAccessToken(channelName:' + JSON.stringify(ch) + ',params:{platform:"web",playerBackend:"mediaplayer",playerType:"' + type + '"}){value signature}}';
      return real('https://gql.twitch.tv/gql', { method: 'POST', headers: { 'Client-ID': 'kimne78kx3ncx6brgo4mv6wki5h1ko' }, body: JSON.stringify({ query: q }) })
        .then(function (r) { return r.json(); }).then(function (j) {
          var t = j.data.streamPlaybackAccessToken;
          // Nur die noetigen Angaben: mit den Sitzungsangaben des laufenden Players kommt die Werbung wieder mit
          var p = new URLSearchParams({ sig: t.signature, token: t.value, allow_source: 'true', fast_bread: 'true', player_backend: 'mediaplayer',
            supported_codecs: u.searchParams.get('supported_codecs') || 'avc1' });
          return text('https://usher.ttvnw.net/api/channel/hls/' + ch + '.m3u8?' + p);
        }).then(function (m) { var l = parse(m); var v = l.filter(function (x) { return x.res === res; })[0] || l[0]; return v ? v.url : null; });
    }
    function clean(res, i) {
      if (i >= TYPES.length) return Promise.resolve(null);
      return variant(TYPES[i], res).then(function (url) {
        if (!url) return null;
        return text(url).then(function (t) { if (isAd(t)) return null; backup = { url: url, res: res }; return t; });
      }).catch(function () { return null; }).then(function (t) { return t || clean(res, i + 1); });
    }
    self.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      if (url.indexOf('.m3u8') < 0) return real.apply(this, arguments);
      return real.apply(this, arguments).then(function (r) {
        if (!r.ok) return r;
        return r.clone().text().then(function (body) {
          if (url.indexOf('usher.ttvnw.net') >= 0) {
            usher = url; resOf = {}; backup = null;
            parse(body).forEach(function (v) { resOf[v.url] = v.res; });
            return r;
          }
          if (!isAd(body)) { backup = null; tell('ok'); return r; }
          if (!usher) { tell('ad'); return r; }
          var res = resOf[url];
          var cached = backup && backup.res === res ? text(backup.url).then(function (t) { return isAd(t) ? null : t; }).catch(function () { return null; }) : Promise.resolve(null);
          return cached.then(function (t) {
            // Neue Versuche nur alle 10 s, sonst haemmert der Player alle 2 s auf Twitch ein
            if (t || Date.now() - tried < 10000) return t;
            tried = Date.now(); return clean(res, 0);
          }).then(function (t) {
            if (!t) { tell('ad'); return r; }
            tell('swap');
            return new Response(t, { status: 200, headers: { 'Content-Type': 'application/vnd.apple.mpegurl' } });
          });
        }).catch(function () { return r; });
      });
    };
  }
  // laeuft in der Seite: haengt den Zusatz an den Video-Worker und schaltet notfalls stumm
  function twitchPage(code) {
    try {
      window.Worker = new Proxy(window.Worker, { construct: function (T, a) {
        try {
          var u = String(a[0]);
          if (u.indexOf('blob:') === 0) {
            var x = new XMLHttpRequest(); x.open('GET', u, false); x.send();
            a = [URL.createObjectURL(new Blob([code + '\n' + x.responseText], { type: 'text/javascript' })), a[1]];
          }
        } catch (e) { /* dann ohne Zusatz */ }
        return Reflect.construct(T, a);
      } });
      var muted = null, box = null, keepSound = false, input = 0;
      ['pointerdown', 'keydown'].forEach(function (n) { window.addEventListener(n, function (e) { if (e.isTrusted) input = Date.now(); }, true); });
      // Beim Stromwechsel schaltet der Twitch-Player selbst stumm; dann den Ton wiederherstellen (nicht nach einem Klick)
      document.addEventListener('volumechange', function (e) {
        if (keepSound && e.target.muted && Date.now() - input > 3000) e.target.muted = false;
      }, true);
      var ad = false, timer = 0;
      function cover() {
        var v = document.querySelector('video');
        if (ad && v) {
          if (!v.muted) { v.muted = true; muted = v; }
          if (!box && v.parentElement) {
            box = document.createElement('div');
            box.textContent = 'Werbung läuft – stumm geschaltet';
            box.style.cssText = 'position:absolute;inset:0;z-index:2000;display:flex;align-items:center;justify-content:center;background:#0d0d14;color:#e1def2;font:16px Segoe UI,sans-serif;';
            v.parentElement.appendChild(box);
          }
        } else if (!ad) {
          if (muted) { muted.muted = false; muted = null; }
          if (box) { box.remove(); box = null; }
        }
      }
      new BroadcastChannel('raphtor-tw').onmessage = function (e) {
        var v = document.querySelector('video');
        if (e.data === 'swap') keepSound = !v || !v.muted || muted === v; else if (e.data === 'ad') keepSound = false;
        else if (e.data === 'ok') setTimeout(function () { keepSound = false; }, 5000);
        else return;
        ad = e.data === 'ad';
        // Die Werbung kann starten, bevor es das Video-Element gibt: bis zum Ende nachfassen
        clearInterval(timer); if (ad) timer = setInterval(cover, 500);
        cover();
      };
    } catch (e) { /* egal */ }
  }
  try { webFrame.executeJavaScript('(' + twitchPage.toString() + ')(' + JSON.stringify('(' + twitchWorker.toString() + ')();') + ');'); } catch (e) { /* egal */ }
}

// ---------------------------------------------------------------- interne Seiten
if (location.protocol === 'file:') {
  contextBridge.exposeInMainWorld('app', { call: (name, ...args) => ipcRenderer.invoke('int', name, ...args) });
}

// Start-Add-Ons duerfen nur nach dem Symbol einer Kachel fragen
// Schnittstelle fuer Add-Ons (Rechte prueft der Browser anhand der manifest.json des Add-Ons)
function makeAddonApi(id) {
  const call = (m, ...a) => ipcRenderer.invoke('addon-api', id, m, a);
  return {
    info: () => call('info'),
    storage: { get: (k) => call('storage.get', String(k)), set: (k, v) => call('storage.set', String(k), v), remove: (k) => call('storage.remove', String(k)) },
    openTab: (url, background) => call('openTab', String(url), !!background),
    icon: (url) => call('icon', String(url)),
    bookmarks: { list: () => call('bookmarks.list') },
    history: { list: (n) => call('history.list', Number(n) || 200) },
    tabs: { list: () => call('tabs.list'), activate: (tabId) => call('tabs.activate', Number(tabId)) },
    notify: (title, body) => call('notify', String(title), String(body || '')),
    net: { fetch: (url, opts) => call('net.fetch', String(url), opts && typeof opts === 'object' ? { method: opts.method, headers: opts.headers, body: opts.body } : undefined) },
    lan: { fetch: (url, opts) => call('lan.fetch', String(url), opts && typeof opts === 'object' ? { method: opts.method, headers: opts.headers, body: opts.body } : undefined) },
    clipboard: { write: (t) => call('clipboard.write', String(t)), image: (u) => call('clipboard.image', String(u)) },
    design: { get: () => call('design.get'), apply: (d) => call('design.apply', d), clear: (id) => call('design.clear', id) },
    claude: { status: () => call('claude.status'), set: (o) => call('claude.set', o && typeof o === 'object' ? { enabled: o.enabled, hosts: o.hosts, allow: o.allow, rules: o.rules, browser: o.browser, port: o.port, clearLog: o.clearLog } : {}), newToken: () => call('claude.newToken'), connect: (mode) => call('claude.connect', mode === 'continue' ? 'continue' : 'new') },
    zoom: { step: (d) => call('zoom.step', Number(d) || 0) },
    capture: { page: () => call('capture.page') },
  };
}
if (location.protocol === 'raphtor-addon:') {
  contextBridge.exposeInMainWorld('raphtorAddon', { icon: (url) => ipcRenderer.invoke('addon-icon', String(url)), theme: () => ipcRenderer.invoke('addon-theme') });
  contextBridge.exposeInMainWorld('raphtor', makeAddonApi(''));
  contextBridge.exposeInMainWorld('raphtorPopup', { onHover: (cb) => { if (typeof cb === 'function') ipcRenderer.on('popup-hover', (_e, on) => cb(!!on)); } });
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
  // Eingeschaltete Add-Ons (Seiten-Skripte) laufen in einer eigenen, von der Seite getrennten Welt
  try {
    const list = ipcRenderer.sendSync('addon-scripts') || [];
    list.forEach((a, i) => {
      if (a.css) addCss(String(a.css));
      try { contextBridge.exposeInIsolatedWorld(2000 + i, 'raphtor', makeAddonApi(a.id)); } catch (e) { /* egal */ }
      try { webFrame.executeJavaScriptInIsolatedWorld(2000 + i, [{ code: '(function(){try{' + String(a.js) + '\n}catch(e){console.error("[Add-On ' + a.id + ']", e);}})();' }]); } catch (e) { /* ein fehlerhaftes Add-On darf die Seite nicht stoeren */ }
    });
  } catch (e) { /* egal */ }
  // Elemente mit Mischmodus "multiplizieren" (z. B. Amazon-Angebote: Bilder und Rabatt-Schrift) werden auf der abgedunkelten Seite fast schwarz: normal darstellen
  addCss('*{mix-blend-mode:normal!important}');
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
  function scopeOf(el) { if (el.form) return el.form; const n = el.getRootNode && el.getRootNode(); return n && n.querySelectorAll ? n : document; }
  // Feld, in dem der Benutzername steht (auch wenn das Passwortfeld erst im naechsten Schritt kommt, wie bei Google, Microsoft oder Amazon)
  const USER_HINT = /user|login|log-?in|e-?mail|mail|account|konto|benutzer|nutzer|anmeld|kennung|identifier|signin|sign-in|username|kundennummer|handle/i;
  const NOT_USER = /search|suche|query|coupon|gutschein|newsletter|captcha|zip|plz|city|stadt|phone|telefon|first|last|vorname|nachname|name$/i;
  function looksLikeUser(t) {
    if (!(t instanceof HTMLInputElement) || !TEXTLIKE.includes(t.type) || t.readOnly || t.disabled || !visible(t)) return false;
    const ac = (t.getAttribute('autocomplete') || '').toLowerCase();
    if (/\b(username|email|webauthn)\b/.test(ac)) return true;
    if (/\b(off|new-password|one-time-code|name|given-name|family-name|street-address|postal-code|tel)\b/.test(ac)) return false;
    const hint = [t.name, t.id, t.placeholder, t.getAttribute('aria-label'), t.type === 'email' ? 'email' : ''].join(' ');
    return USER_HINT.test(hint) && !NOT_USER.test([t.name, t.id].join(' ').replace(/user-?name|e-?mail/ig, ''));
  }
  function passwordFieldFor(el) {
    if (el.type === 'password') return el;
    return [...scopeOf(el).querySelectorAll('input[type=password]')].find(visible) || null;
  }
  function userFieldFor(pw) {
    const inputs = [...scopeOf(pw).querySelectorAll('input')];
    for (let i = inputs.indexOf(pw) - 1; i >= 0; i--) if (TEXTLIKE.includes(inputs[i].type) && visible(inputs[i])) return inputs[i];
    return null;
  }

  let bubble = null, bubbleField = null, bubbleSeq = 0;
  function hideBubble() { bubbleSeq++; if (bubble) { bubble.remove(); bubble = null; } bubbleField = null; }
  const isLoginField = (t) => t instanceof HTMLInputElement && (t.type === 'password' || (TEXTLIKE.includes(t.type) && (!!passwordFieldFor(t) || looksLikeUser(t))));
  const deepTarget = (e) => { try { const p = e.composedPath && e.composedPath(); return (p && p[0]) || e.target; } catch (x) { return e.target; } };
  const deepActive = () => { let a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a; };
  let pending = null; // Passwort fuer den zweiten Schritt (Benutzername zuerst, Passwort danach), nur kurz im Speicher
  const dismissed = new WeakSet();
  async function showBubble(field) {
    const pw = passwordFieldFor(field);
    if (!pw && !looksLikeUser(field)) return;
    const seq = ++bubbleSeq;
    let r;
    try { r = await ipcRenderer.invoke('pw:query'); } catch (e) { return; }
    if (seq !== bubbleSeq || deepActive() !== field) return; // inzwischen woanders hingeklickt
    if (!r || r.state === 'none') return;
    if (bubble) { bubble.remove(); bubble = null; }
    bubbleField = field;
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
    if (r.state === 'blocked') row('🔒 Claude benutzt diese Seite gerade. Kurz warten oder neu laden.', () => { dismissed.add(field); hideBubble(); });
    else if (r.state === 'locked') row('🔑 Tresor entsperren …', () => { hideBubble(); ipcRenderer.invoke('pw:open'); });
    else r.items.forEach((it) => row('🔑 ' + (it.user || '(ohne Benutzername)'), async () => {
      hideBubble();
      const c = await ipcRenderer.invoke('pw:cred', it.id);
      if (!c) return;
      dismissed.add(field);
      if (pw) {
        const u = pw === field ? userFieldFor(pw) : field;
        if (u && c.user) setVal(u, c.user);
        setVal(pw, c.pass); pending = null;
      } else { // nur der Benutzername ist da: das Passwort folgt, sobald dessen Feld erscheint
        if (c.user) setVal(field, c.user);
        pending = { pass: c.pass, until: Date.now() + 120000 };
      }
    }));
    sh.appendChild(box);
    document.documentElement.appendChild(hostEl);
    bubble = hostEl;
  }
  document.addEventListener('focusin', (e) => {
    const t = deepTarget(e);
    if (!(t instanceof HTMLInputElement)) return;
    dismissed.delete(t); if (isLoginField(t)) showBubble(t);
  }, true);
  // Klick in ein schon fokussiertes Feld oder Feld, das die Seite selbst fokussiert hat (Autofokus, Fenster): Angebot erneut zeigen
  document.addEventListener('mousedown', (e) => { const t = deepTarget(e); if (t instanceof HTMLInputElement && isLoginField(t) && !bubble) { dismissed.delete(t); setTimeout(() => { if (deepActive() === t) showBubble(t); }, 30); } }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && bubble) { const f = bubbleField; hideBubble(); if (f) dismissed.add(f); } }, true);
  // Nur schliessen, wenn der Fokus wirklich kein Anmeldefeld mehr hat (Seiten wie Proxmox wechseln den Fokus zwischen Feldern hin und her)
  document.addEventListener('focusout', () => setTimeout(() => { if (!isLoginField(document.activeElement)) hideBubble(); }, 250), true);
  const place = () => { if (!bubble || !bubbleField || !bubbleField.isConnected) return; const rc = bubbleField.getBoundingClientRect(); bubble.style.left = Math.max(4, rc.left) + 'px'; bubble.style.top = (rc.bottom + 4) + 'px'; };
  window.addEventListener('scroll', place, true);
  window.addEventListener('resize', place);
  setInterval(() => {
    if (bubble && (!bubbleField || !bubbleField.isConnected)) hideBubble(); else place();
    const a = deepActive();
    // Seite hat das Feld schon vor unserem Hinweis fokussiert (Autofokus) oder erst spaeter eingeblendet
    if (!bubble && a instanceof HTMLInputElement && !dismissed.has(a) && isLoginField(a) && document.hasFocus()) showBubble(a);
    if (pending) {
      if (Date.now() > pending.until) pending = null;
      else if (a instanceof HTMLInputElement && a.type === 'password' && !a.value) { setVal(a, pending.pass); pending = null; }
      else { const p = [...document.querySelectorAll('input[type=password]')].find((x) => visible(x) && !x.value); if (p && !p.disabled && document.hasFocus()) { setVal(p, pending.pass); pending = null; } }
    }
  }, 400);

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
