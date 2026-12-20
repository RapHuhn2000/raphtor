// Raphtor-Add-On "Gemeinsam schauen": synchronisiert Start, Pause, Spulen und Tempo zwischen Freunden.
// Uebertragen wird nur die Steuerung, verschluesselt (AES-GCM), ueber kostenlose oeffentliche Nostr-Relays (fluechtige Ereignisse).
// Der Schluessel steckt im Link hinter "#raphtor-party=" und wird an keinen Server geschickt.
(function () {
  var W = window, D = document;
  if (W.__raphtorParty || W !== W.top) return;
  W.__raphtorParty = true;
  var NETFLIX = /(^|\.)netflix\.com$/.test(location.hostname); // Netflix vertraegt direktes Spulen nicht
  var RELAYS = ['wss://nos.lol', 'wss://relay.primal.net', 'wss://relay.snort.social', 'wss://offchain.pub'];
  var KIND = 22345, HASH = /[#&]raphtor-party=([A-Za-z0-9_-]{22})/;
  var enc = new TextEncoder(), dec = new TextDecoder();

  // ------------------------------------------------------------ Signatur (BIP-340, fuer die Relays noetig)
  var P = BigInt('0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2f');
  var N = BigInt('0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141');
  var G = [BigInt('0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798'), BigInt('0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8'), BigInt(1)];
  var B0 = BigInt(0), B1 = BigInt(1), B2 = BigInt(2), B3 = BigInt(3), B4 = BigInt(4), B8 = BigInt(8);
  var mod = function (a, m) { var r = a % (m || P); return r >= B0 ? r : r + (m || P); };
  function dbl(p) { if (!p) return null; var X = p[0], Y = p[1], Z = p[2]; if (Y === B0) return null; var A = mod(X * X), B = mod(Y * Y), C = mod(B * B), Dd = mod(B2 * (mod((X + B) * (X + B)) - A - C)), E = mod(B3 * A), F = mod(E * E), X3 = mod(F - B2 * Dd); return [X3, mod(E * (Dd - X3) - B8 * C), mod(B2 * Y * Z)]; }
  function add(p, q) {
    if (!p) return q; if (!q) return p;
    var Z1 = mod(p[2] * p[2]), Z2 = mod(q[2] * q[2]), U1 = mod(p[0] * Z2), U2 = mod(q[0] * Z1), S1 = mod(p[1] * q[2] * Z2), S2 = mod(q[1] * p[2] * Z1);
    if (U1 === U2) return S1 === S2 ? dbl(p) : null;
    var H = mod(U2 - U1), I = mod(B4 * H * H), J = mod(H * I), r = mod(B2 * (S2 - S1)), V = mod(U1 * I), X3 = mod(r * r - J - B2 * V);
    return [X3, mod(r * (V - X3) - B2 * S1 * J), mod((mod((p[2] + q[2]) * (p[2] + q[2])) - Z1 - Z2) * H)];
  }
  function pow(b, e, m) { var r = B1; b = mod(b, m); while (e > B0) { if (e & B1) r = r * b % m; b = b * b % m; e >>= B1; } return r; }
  function mulG(k) { var r = null, a = G; while (k > B0) { if (k & B1) r = add(r, a); a = dbl(a); k >>= B1; } var zi = pow(r[2], P - B2, P), zi2 = mod(zi * zi); return [mod(r[0] * zi2), mod(r[1] * zi2 * zi)]; }
  var hex = function (u) { return Array.prototype.map.call(u, function (b) { return b.toString(16).padStart(2, '0'); }).join(''); };
  var num = function (u) { return BigInt('0x' + hex(u)); };
  var b32 = function (n) { var s = n.toString(16).padStart(64, '0'), u = new Uint8Array(32); for (var i = 0; i < 32; i++) u[i] = parseInt(s.substr(i * 2, 2), 16); return u; };
  var cat = function () { var a = Array.prototype.slice.call(arguments), n = 0; a.forEach(function (x) { n += x.length; }); var u = new Uint8Array(n), o = 0; a.forEach(function (x) { u.set(x, o); o += x.length; }); return u; };
  var sha = async function (u) { return new Uint8Array(await crypto.subtle.digest('SHA-256', u)); };
  var tagged = async function (tag, msg) { var t = await sha(enc.encode(tag)); return sha(cat(t, t, msg)); };
  async function makeSigner() {
    var d0 = mod(num(crypto.getRandomValues(new Uint8Array(32))), N - B1) + B1, pt = mulG(d0), d = pt[1] & B1 ? N - d0 : d0, px = b32(pt[0]);
    return {
      pub: hex(px),
      async sign(m) {
        var aux = await tagged('BIP0340/aux', crypto.getRandomValues(new Uint8Array(32))), t = b32(d); for (var i = 0; i < 32; i++) t[i] ^= aux[i];
        var k0 = mod(num(await tagged('BIP0340/nonce', cat(t, px, m))), N) || B1, R = mulG(k0), k = R[1] & B1 ? N - k0 : k0, rx = b32(R[0]);
        var e = mod(num(await tagged('BIP0340/challenge', cat(rx, px, m))), N);
        return hex(cat(rx, b32(mod(k + e * d, N))));
      }
    };
  }

  // ------------------------------------------------------------ Verbindung zu den Relays
  var b64 = function (u) { var s = ''; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
  var unb64 = function (s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  async function openNet(secret, onMsg, onLink) {
    var tag = hex(await sha(enc.encode('raphtor-party-room:' + secret))).slice(0, 40);
    var key = await crypto.subtle.importKey('raw', await sha(enc.encode('raphtor-party-key:' + secret)), 'AES-GCM', false, ['encrypt', 'decrypt']);
    var signer = await makeSigner(), socks = [], closed = false, seen = new Set(), queue = Promise.resolve();
    var up = function () { return socks.filter(function (s) { return s && s.readyState === 1; }).length; };
    function connect(i, wait) {
      if (closed) return;
      var ws = new WebSocket(RELAYS[i]); socks[i] = ws;
      ws.onopen = function () { wait = 1000; ws.send(JSON.stringify(['REQ', 'p', { kinds: [KIND], '#d': [tag], since: Math.floor(Date.now() / 1000) - 60 }])); onLink(up()); };
      ws.onclose = function () { onLink(up()); if (!closed) setTimeout(function () { connect(i, Math.min(30000, wait * 2)); }, wait); };
      ws.onmessage = async function (ev) {
        try {
          var m = JSON.parse(ev.data); if (m[0] !== 'EVENT' || !m[2] || seen.has(m[2].id)) return;
          seen.add(m[2].id); if (seen.size > 2000) seen.delete(seen.values().next().value);
          var raw = unb64(m[2].content), at = Date.now();
          var plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12));
          if (!closed) onMsg(JSON.parse(dec.decode(plain)), at);
        } catch (e) { /* fremde oder kaputte Nachricht */ }
      };
    }
    RELAYS.forEach(function (_u, i) { connect(i, 1000); });
    return {
      up: up,
      send: function (obj) {
        queue = queue.then(async function () {
          if (closed) return;
          var iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, enc.encode(JSON.stringify(obj))));
          var created = Math.floor(Date.now() / 1000), tags = [['d', tag]], content = b64(cat(iv, c));
          var id = await sha(enc.encode(JSON.stringify([0, signer.pub, created, KIND, tags, content])));
          var event = { id: hex(id), pubkey: signer.pub, created_at: created, kind: KIND, tags: tags, content: content, sig: await signer.sign(id) };
          seen.add(event.id);
          var frame = JSON.stringify(['EVENT', event]);
          socks.forEach(function (s) { if (s && s.readyState === 1) s.send(frame); });
        }).catch(function () {});
        return queue;
      },
      close: function () { queue.then(function () { closed = true; socks.forEach(function (s) { try { s.close(); } catch (e) {} }); }); }
    };
  }

  // ------------------------------------------------------------ Video und Seite
  function videos() { return Array.prototype.slice.call(D.querySelectorAll('video')); }
  function usable(v) { var r = v.getBoundingClientRect(); return r.width >= 240 && r.height >= 130 && (v.readyState > 0 || v.currentSrc) && !v.closest('ytd-video-preview,ytd-thumbnail,ytd-rich-item-renderer,#inline-player,[class*="preview"],[class*="Preview"]'); }
  function mainVideo() {
    if (/(^|\.)youtube\.com$/.test(location.hostname)) { var y = D.querySelector('#movie_player video'); if (y && /^\/(watch|shorts|live)/.test(location.pathname)) return y; }
    var c = videos().filter(usable);
    c.sort(function (a, b) { var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return rb.width * rb.height - ra.width * ra.height; });
    return c[0] || null;
  }
  var inAd = function () { return !!D.querySelector('#movie_player.ad-showing,#movie_player.ad-interrupting'); };
  function isLive(v) {
    if (v.duration === Infinity) return true;
    if (/(^|\.)twitch\.tv$/.test(location.hostname)) return !/^\/videos\//.test(location.pathname) && !/\/clip\//.test(location.pathname);
    var b = D.querySelector('#movie_player .ytp-live-badge'); return !!(b && b.offsetParent);
  }
  function cleanUrl(u) {
    var x = new URL(u || location.href);
    x.hash = x.hash.replace(HASH, '').replace(/^#?&?/, '');
    if (/(^|\.)youtube\.com$/.test(x.hostname)) ['t', 'start', 'pp', 'si', 'list', 'index'].forEach(function (k) { x.searchParams.delete(k); });
    return x.href;
  }
  function videoKey(u) { try { var x = new URL(u); if (/(^|\.)youtube\.com$/.test(x.hostname) && x.searchParams.get('v')) return 'yt:' + x.searchParams.get('v'); return x.hostname + x.pathname + x.search; } catch (e) { return u; } }
  var linkFor = function (u, secret) { var x = new URL(u); x.hash = (x.hash ? x.hash.slice(1) + '&' : '') + 'raphtor-party=' + secret; return x.href; };

  // ------------------------------------------------------------ Party
  var S = null; // laufende Party
  var input = 0;
  ['pointerdown', 'keydown', 'pointerup'].forEach(function (t) { W.addEventListener(t, function (e) { if (e.isTrusted && !(host && e.composedPath().indexOf(host) >= 0)) input = Date.now(); }, true); });
  var byUser = function () { return Date.now() - input < 1500; };
  var rnd = function (n) { return b64(crypto.getRandomValues(new Uint8Array(n))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  var mem = function (k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { return null; } };

  async function startParty(secret, creator) {
    if (S) return;
    if (!W.crypto || !crypto.subtle) { toast('Gemeinsam schauen geht nur auf https-Seiten.'); return; }
    if (NETFLIX) { toast('Netflix wird leider nicht unterstützt.'); return; }
    var me = mem('raphtorPartyId') || rnd(6);
    mem('raphtorPartyId', me); mem('raphtorParty', secret);
    var s = S = { secret: secret, me: me, name: '', peers: {}, st: null, heard: 0, joined: Date.now(), link: 0, chat: [], blocked: false, applied: 0, seeked: 0, seekTo: -1, expect: {}, ready: Date.now(), rateSet: 0, pending: false, key: videoKey(cleanUrl()), url: cleanUrl(), timers: [] };
    try { s.name = String((await raphtor.storage.get('name')) || '').slice(0, 24); } catch (e) {}
    if (!s.name) s.name = 'Gast ' + me.slice(0, 3);
    if (S !== s) return;
    if (creator) { var v = mainVideo(); s.st = { v: 1, by: me, url: s.url, playing: !!v && !v.paused, pos: v ? v.currentTime : 0, at: Date.now(), rate: v ? v.playbackRate : 1 }; }
    render();
    try { var old = await raphtor.storage.get('chat'); if (old && old.p === secret.slice(0, 8) && S === s && build()) { old.l.forEach(function (x) { line(x[0], x[1]); }); s.chat = old.l; open = !!old.o; render(); } } catch (e) {}
    s.net = await openNet(secret, onMessage, function (n) { var first = !s.link && n; s.link = n; if (first) { say({ t: 'hello' }); if (s.st && s.st.by === me) sendState(); } render(); });
    if (S !== s) { s.net.close(); return; }
    s.timers.push(setInterval(tick, 250), setInterval(beat, 2000), setInterval(function () { say({ t: 'here' }); prune(); }, 5000));
  }
  function leave(quiet) {
    if (!S) return; var s = S;
    s.timers.forEach(clearInterval); if (s.net) { s.net.send({ t: 'bye', from: s.me }); s.net.close(); }
    var v = mainVideo(); if (v && s.st) v.playbackRate = s.st.rate || 1;
    if (log) log.textContent = ''; if (!quiet) raphtor.storage.remove('chat');
    S = null; mem('raphtorParty', null); render(); if (!quiet) toast('Du hast die Party verlassen.');
  }
  function say(o) { if (S && S.net) { o.from = S.me; o.name = S.name; S.net.send(o); } }
  // Position und Zeitstempel gehoeren zusammen: beim Senden immer frisch vom eigenen Video ablesen
  function sendState() {
    if (!S || !S.st || S.st.by !== S.me) return; var v = mainVideo();
    if (v && v.readyState > 0 && !inAd() && videoKey(S.st.url) === S.key) { S.st.playing = !v.paused && !v.ended; S.st.pos = v.currentTime; S.st.at = Date.now(); }
    S.seq = Math.max(Date.now(), (S.seq || 0) + 1); // laufende Nummer: verspaetete Meldungen erkennen
    say({ t: 'state', st: S.st, k: S.seq });
  }
  function prune() { if (!S) return; var now = Date.now(); Object.keys(S.peers).forEach(function (id) { if (now - S.peers[id].seen > 16000) { delete S.peers[id]; } }); render(); }

  function onMessage(m, at) {
    var s = S; if (!s || !m || m.from === s.me || typeof m.from !== 'string') return;
    if (m.t === 'bye') { if (s.peers[m.from]) toast(s.peers[m.from].name + ' ist gegangen.'); delete s.peers[m.from]; if (s.st && s.st.by === m.from) s.heard = 0; render(); return; }
    var p = s.peers[m.from];
    if (!p) { p = s.peers[m.from] = { rtt: 1e9, off: null, name: '', seen: 0 }; setTimeout(function () { say({ t: 'ping', to: m.from, t0: Date.now() }); }, 50); setTimeout(function () { say({ t: 'ping', to: m.from, t0: Date.now() }); }, 1500); }
    var name = String(m.name || 'Gast').slice(0, 24); if (p.name !== name) { if (!p.name && Date.now() - s.joined > 4000) toast(name + ' ist dabei.'); p.name = name; render(); }
    p.seen = at;
    if (m.t === 'hello') { say({ t: 'here' }); if (s.st && s.st.by === s.me) sendState(); return; }
    if (m.t === 'ping' && m.to === s.me) { say({ t: 'pong', to: m.from, t0: m.t0, t1: at, t2: Date.now() }); return; }
    if (m.t === 'pong' && m.to === s.me) { var rtt = (at - m.t0) - (m.t2 - m.t1); if (rtt >= 0 && rtt < p.rtt) { p.rtt = rtt; p.off = ((m.t1 - m.t0) + (m.t2 - at)) / 2; } return; }
    if (m.t === 'chat') { addChat(name, String(m.text || '').slice(0, 300)); return; }
    if (m.t !== 'state' || !m.st || typeof m.st.url !== 'string' || !/^https:\/\//.test(m.st.url)) return;
    var n = m.st, c = s.st;
    var newer = !c || n.v > c.v || (n.v === c.v && n.by > c.by), same = c && n.v === c.v && n.by === c.by;
    if (!newer && !same) return;
    if (same && Number(m.k) <= (p.k || 0)) return;
    p.k = Number(m.k) || 0;
    // Zeitstempel in die eigene Uhr umrechnen (ohne Messung: Ankunftszeit minus geschaetzte Laufzeit)
    var local = p.off !== null ? n.at - p.off : at - 120;
    s.st = { v: Number(n.v) || 0, by: String(n.by), url: n.url, playing: !!n.playing, pos: Math.max(0, Number(n.pos) || 0), at: local, rate: Math.max(0.25, Math.min(3, Number(n.rate) || 1)) };
    s.heard = at;
    if (videoKey(s.st.url) !== s.key) {
      var other = new URL(s.st.url);
      if (other.hostname !== location.hostname) { if (s.ask !== s.st.url) { s.ask = s.st.url; s.askName = name; open = true; render(); toast(name + ' ist auf ' + other.hostname + ' gewechselt.'); } return; } // andere Webseite: nur auf Knopfdruck
      toast(name + ' wechselt das Video …'); go(); return;
    }
    s.ask = '';
    if (newer) { s.seeked = 0; apply(true); }
  }

  function go() { var s = S; if (!s || !s.st) return; var to = linkFor(s.st.url, s.secret); s.timers.forEach(clearInterval); s.timers = []; setTimeout(function () { location.href = to; }, 400); }

  // Zielposition jetzt (in Sekunden)
  function target() { var st = S.st; return st.playing ? st.pos + Math.max(0, Date.now() - st.at) / 1000 * st.rate : st.pos; }

  // Eigene Eingriffe merken: nur was wir NICHT selbst ausgeloest haben, wird an alle weitergegeben (auch Medientasten, Kopfhoerer, Bild-in-Bild)
  function expect(k) { if (S) S.expect[k] = Date.now() + 2000; }
  function expected(k) { var t = S.expect[k]; if (t && Date.now() < t) { S.expect[k] = 0; return true; } return false; }
  function setRate(v, r) { S.rateSet = r; v.playbackRate = r; }
  function tryPlay(v) {
    expect('play'); var pr = v.play(); if (pr && pr.catch) pr.then(function () { if (S && S.blocked) { S.blocked = false; render(); } }).catch(function (e) { if (S && e && e.name === 'NotAllowedError') { S.blocked = true; render(); } });
  }
  // Video an den gemeinsamen Stand angleichen; hard = neue Aktion eines Teilnehmers
  function apply(hard) {
    var s = S; if (!s || !s.st || s.st.by === s.me || videoKey(s.st.url) !== s.key) return;
    var v = mainVideo(); if (!v || v.readyState < 1 || inAd() || s.pending) return;
    var st = s.st, live = isLive(v), now = Date.now(), t = target(), diff = t - v.currentTime;
    s.applied = now;
    if (!st.playing) {
      if (!v.paused) { expect('pause'); v.pause(); }
      if (!live && Math.abs(diff) > 0.08) { s.seekTo = t; v.currentTime = t; }
      if (v.playbackRate !== st.rate) setRate(v, st.rate);
      return;
    }
    if (v.paused && !s.blocked && !v.ended) tryPlay(v);
    if (live) return;
    if (isFinite(v.duration) && t > v.duration - 0.5) return;
    var far = Math.abs(diff) > (hard ? 0.4 : 1.2);
    if (far && !v.seeking && (hard || now - s.seeked > 4000)) {
      var lead = v.paused ? 0 : 0.15; // Spulen kostet etwas Zeit: leicht voraus
      s.seeked = now; s.seekTo = t + lead; v.currentTime = s.seekTo; setRate(v, st.rate); return;
    }
    if (v.seeking || v.readyState < 3) return;
    var nudge = Math.abs(diff) < 0.035 ? 0 : Math.max(-0.08, Math.min(0.08, diff * 0.5));
    var rate = Math.round(st.rate * (1 + nudge) * 1000) / 1000;
    if (Math.abs(v.playbackRate - rate) > 0.004) setRate(v, rate);
  }

  // Eigene Aktion (Start, Pause, Spulen, Tempo) an alle weitergeben
  function act(v, extra) {
    var s = S, st = s.st;
    s.st = { v: (st ? st.v : 0) + 1, by: s.me, url: s.url, playing: !v.paused, pos: v.currentTime, at: Date.now(), rate: extra && extra.rate ? extra.rate : (st ? st.rate : 1) };
    sendState(); render();
  }
  function onMedia(e) {
    var s = S, v = e.target; if (!s || !s.net || v !== mainVideo()) return;
    var t = e.type, st = s.st;
    if ((t === 'play' || t === 'pause') && expected(t)) return; // von uns selbst
    if (inAd() || v.readyState < 1 || videoKey(cleanUrl()) !== s.key) return;
    // Direkt nach dem Beitreten oder Laden startet die Seite selbst: dann nur echte Klicks und Tasten zaehlen
    if (!byUser() && (!st || Date.now() - s.ready < 5000)) return;
    if (t === 'seeked') { if (isLive(v) || (s.seekTo >= 0 && Math.abs(v.currentTime - s.seekTo) < 0.3)) return; if (st && Math.abs(v.currentTime - target()) < 0.5) return; s.blocked = false; act(v); return; }
    if (t === 'ratechange') { var r = v.playbackRate; if (!st || Math.abs(r - (s.rateSet || st.rate)) < 0.005 || Math.abs(r - st.rate) <= st.rate * 0.09) return; act(v, { rate: r }); return; }
    if (v.ended || (st && st.playing === !v.paused)) return;
    if (byUser()) { s.blocked = false; act(v); return; }
    // Von aussen (Medientaste o. ae.): kurz warten, damit Werbe-Uebergaenge nicht als Pause zaehlen
    clearTimeout(s.pendingTimer); s.pending = true;
    var want = v.paused;
    s.pendingTimer = setTimeout(function () { if (S !== s) return; s.pending = false; if (v.paused === want && !v.ended && !inAd() && v === mainVideo()) { s.blocked = false; act(v); } }, 400);
  }
  ['play', 'pause', 'seeked', 'ratechange'].forEach(function (t) { D.addEventListener(t, onMedia, true); });
  // Laedt ein neues Video, stellt die Seite selbst Start und Position ein: das nicht weitergeben, danach sofort angleichen
  D.addEventListener('loadstart', function (e) { if (S && e.target === mainVideo()) { S.ready = Date.now(); S.seeked = 0; } }, true);
  D.addEventListener('canplay', function (e) { if (S && e.target === mainVideo() && Date.now() - S.ready < 8000) { S.seeked = 0; apply(true); } }, true);
  D.addEventListener('playing', function () { if (S && S.blocked) { S.blocked = false; render(); } }, true);

  function tick() {
    var s = S; if (!s) return;
    var url = cleanUrl(), key = videoKey(url);
    if (key !== s.key) { // Seite hat das Video gewechselt
      var mine = byUser() || Date.now() - input < 6000 || (s.st && s.st.by === s.me);
      if (mine && mainVideo()) { s.key = key; s.url = url; s.st = { v: (s.st ? s.st.v : 0) + 1, by: s.me, url: url, playing: true, pos: 0, at: Date.now(), rate: s.st ? s.st.rate : 1 }; var n = mainVideo(); s.st.pos = n.currentTime; sendState(); }
      return;
    }
    s.url = url;
    if (s.st && s.st.by !== s.me) apply(false);
    place();
  }
  function beat() {
    var s = S; if (!s || !s.net) return; var v = mainVideo(), now = Date.now();
    if (s.st && s.st.by === s.me) {
      if (!v || s.pending || inAd() || v.readyState < 1 || videoKey(s.st.url) !== s.key) return;
      sendState(); return;
    }
    // Uebernimmt, wenn vom Fuehrenden nichts mehr kommt: die kleinste Kennung gewinnt
    var lowest = Object.keys(s.peers).every(function (id) { return s.me < id; });
    if (lowest && v && v.readyState > 0 && now - (s.heard || s.joined) > 9000) act(v);
  }

  // ------------------------------------------------------------ Oberflaeche (nur textContent, wegen Trusted Types)
  var host = null, root = null, pill, panel, people, log, field, nameField, note, goBtn, startBtn, joinBtn, toastBox, open = false, hoverTimer = 0, toastTimer = 0;
  var CSS = ':host{all:initial}*{box-sizing:border-box;font-family:"Segoe UI",system-ui,sans-serif}[hidden]{display:none!important}'
    + '.b{position:fixed;z-index:2147483647;cursor:pointer;border:1px solid rgba(160,140,255,.7);border-radius:9px;background:rgba(20,18,36,.92);color:#fff;font-size:13px;font-weight:600;padding:7px 12px;box-shadow:0 2px 10px rgba(0,0,0,.5)}.b:hover{background:#2a2545}'
    + '.pill{left:14px;bottom:70px;opacity:.65}.pill:hover{opacity:1}.join{left:50%;top:40%;transform:translate(-50%,-50%);font-size:16px;padding:14px 22px;background:#7c5cff}'
    + '.panel{position:fixed;z-index:2147483647;left:14px;bottom:112px;width:300px;max-height:60vh;display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:14px;background:rgba(27,24,48,.97);color:#f2f2f8;font-size:13px;box-shadow:0 8px 30px rgba(0,0,0,.6);border:1px solid rgba(160,140,255,.35)}'
    + 'input{width:100%;height:32px;padding:0 10px;border-radius:8px;border:1px solid rgba(255,255,255,.15);background:#2a2545;color:#fff;font-size:13px;outline:0}input:focus{border-color:#7c5cff}'
    + '.row{display:flex;gap:6px}.row button{flex:1;height:32px;border:0;border-radius:8px;background:rgba(255,255,255,.12);color:#fff;cursor:pointer;font-size:12px}.row button.p{background:#7c5cff}'
    + '.log{overflow-y:auto;min-height:40px;max-height:160px;line-height:1.45;word-break:break-word}.log b{color:#b6a4ff}.muted{color:#b9b3d6;font-size:12px}'
    + '.toast{position:fixed;z-index:2147483647;left:50%;top:22px;transform:translateX(-50%);padding:8px 14px;border-radius:9px;background:rgba(20,18,36,.95);color:#fff;font-size:13px;pointer-events:none;border:1px solid rgba(160,140,255,.5)}';
  function el(tag, cls, text, parent) { var e = D.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; if (parent) parent.appendChild(e); return e; }
  function button(cls, text, parent, fn) { var b = el('button', cls, text, parent); b.type = 'button'; b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(); }); return b; }
  function build() {
    if (host) { place(); return true; }
    if (!D.documentElement) return false;
    host = D.createElement('div'); root = host.attachShadow({ mode: 'closed' });
    el('style', '', CSS, root);
    startBtn = button('b', '👥 Gemeinsam schauen', root, function () { begin(); });
    pill = button('b pill', '', root, function () { open = !open; render(); remember(); });
    joinBtn = button('b join', '▶ Zum Mitschauen klicken', root, function () { if (!S) return; S.blocked = false; input = 0; var v = mainVideo(); if (v) tryPlay(v); apply(true); render(); });
    panel = el('div', 'panel', '', root);
    people = el('div', '', '', panel); note = el('div', 'muted', '', panel);
    nameField = el('input', '', '', panel); nameField.maxLength = 24; nameField.placeholder = 'Dein Name';
    nameField.addEventListener('change', function () { if (!S) return; S.name = nameField.value.trim().slice(0, 24) || S.name; raphtor.storage.set('name', S.name); say({ t: 'here' }); render(); });
    log = el('div', 'log', '', panel);
    field = el('input', '', '', panel); field.maxLength = 300; field.placeholder = 'Nachricht, Enter zum Senden';
    field.addEventListener('keydown', function (e) { if (e.key !== 'Enter' || !field.value.trim() || !S) return; var t = field.value.trim().slice(0, 300); say({ t: 'chat', text: t }); addChat(S.name, t); field.value = ''; });
    var askRow = el('div', 'row', '', panel); goBtn = button('p', '', askRow, go);
    var row = el('div', 'row', '', panel);
    button('p', 'Link kopieren', row, copyLink); button('', 'Verlassen', row, function () { leave(); });
    toastBox = el('div', 'toast', '', root); toastBox.hidden = true; startBtn.hidden = true;
    ['keydown', 'keyup', 'keypress'].forEach(function (t) { root.addEventListener(t, function (e) { e.stopPropagation(); }); }); // Tasten im Chat loesen keine Seiten-Kurzbefehle aus
    D.documentElement.appendChild(host); render(); return true;
  }
  // Im Vollbild muss die Oberflaeche im Vollbild-Element liegen, sonst ist sie unsichtbar
  function place() { if (!host) return; var f = D.fullscreenElement, p = f && f.tagName !== 'VIDEO' ? f : D.documentElement; if (host.parentNode !== p) p.appendChild(host); }
  D.addEventListener('fullscreenchange', place);
  function render() {
    if (!root) { if (!S || !build()) return; }
    var s = S;
    pill.hidden = !s; panel.hidden = !s || !open; joinBtn.hidden = !s || !s.blocked;
    if (!s) return;
    var names = Object.keys(s.peers).map(function (id) { return s.peers[id].name; }).filter(Boolean);
    pill.textContent = '👥 ' + (names.length + 1) + (s.link ? '' : ' · verbinde …');
    people.textContent = 'Dabei: ' + [s.name + ' (du)'].concat(names).join(', ');
    note.textContent = !s.link ? 'Keine Verbindung zum Vermittler.' : (names.length ? 'Pause, Start und Spulen gelten für alle.' : 'Noch niemand da. Schick den Link an deine Freunde.');
    if (root.activeElement !== nameField) nameField.value = s.name;
    goBtn.parentNode.hidden = !s.ask; if (s.ask) goBtn.textContent = 'Öffnen: ' + new URL(s.ask).hostname;
  }
  function line(name, text) { var l = el('div', '', '', log); el('b', '', name + ': ', l); l.appendChild(D.createTextNode(text)); while (log.childNodes.length > 80) log.removeChild(log.firstChild); log.scrollTop = log.scrollHeight; }
  // Chat und offenes Fenster ueberstehen den Videowechsel (im Add-On-Speicher, fuer die Webseite nicht lesbar)
  function remember() { if (S) { try { raphtor.storage.set('chat', { p: S.secret.slice(0, 8), l: S.chat, o: open }); } catch (e) {} } }
  function addChat(name, text) {
    if (!S || !root) return; line(name, text); S.chat.push([name, text]); S.chat = S.chat.slice(-30); remember();
    if (!open) toast(name + ': ' + text.slice(0, 80));
  }
  function toast(text) { if (!build()) return; toastBox.textContent = text; toastBox.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastBox.hidden = true; }, 3500); }
  async function copyLink() {
    if (!S) return; var link = linkFor(cleanUrl(), S.secret);
    try { await raphtor.clipboard.write(link); toast('Link kopiert. Schick ihn deinen Freunden.'); } catch (e) { toast('Kopieren hat nicht geklappt: Adresse aus der Zeile oben nehmen.'); history.replaceState(history.state, '', link); }
  }
  async function begin() {
    if (S) { open = true; render(); return; }
    startBtn.hidden = true; open = true;
    await startParty(rnd(16), true);
    if (S) { render(); copyLink(); }
  }
  // Start-Knopf erscheint, wenn die Maus ueber einem Video ist
  var lastMove = 0;
  D.addEventListener('mousemove', function (e) {
    if (S || NETFLIX) return; var t = Date.now(); if (t - lastMove < 150) return; lastMove = t;
    var v = mainVideo(); if (!v) return; var r = v.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom || !build()) return;
    startBtn.style.left = Math.max(6, r.left + 12) + 'px'; startBtn.style.top = Math.max(6, r.top + 56) + 'px'; startBtn.hidden = false;
    clearTimeout(hoverTimer); hoverTimer = setTimeout(function () { startBtn.hidden = true; }, 2600);
  }, true);
  D.addEventListener('keydown', function (e) { if (e.altKey && !e.ctrlKey && (e.key === 'g' || e.key === 'G') && (S || mainVideo())) { e.preventDefault(); e.stopPropagation(); if (build()) begin(); } }, true);

  // Einladung in der Adresse (oder nach Videowechsel im selben Tab)
  function fromHash() {
    var m = HASH.exec(location.hash), secret = m ? m[1] : null;
    if (secret) { try { history.replaceState(history.state, '', cleanUrl()); } catch (e) {} }
    else secret = mem('raphtorParty');
    if (!secret) return;
    if (S && S.secret !== secret) leave(true);
    startParty(secret, false);
  }
  fromHash();
  W.addEventListener('hashchange', function () { if (HASH.test(location.hash)) fromHash(); });
})();
