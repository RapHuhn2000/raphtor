'use strict';
// Raphtor von RapHuhn2000 - Hauptprozess
const { Notification, app, BaseWindow, WebContentsView, BrowserWindow, screen, ipcMain, session, Menu, shell, clipboard, dialog, nativeTheme, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const net = require('net');
const { pathToFileURL } = require('url');
const { spawn, execFile } = require('child_process');

// ------------------------------------------------------------------ Start-Argumente / Profile / privates Fenster
const ARGV = process.argv.slice(1);
const IS_PRIVATE = ARGV.includes('--private');
const profArg = ARGV.find((a) => a.startsWith('--profile='));
const PROFILE = profArg ? profArg.slice(10).replace(/[^\wäöüÄÖÜß -]/g, '').trim().slice(0, 30) : '';
const BASE_DIR = path.join(app.getPath('appData'), 'Raphtor');
const USER_DIR = IS_PRIVATE ? path.join(os.tmpdir(), 'raphtor-private-' + process.pid)
  : (PROFILE ? path.join(BASE_DIR, 'Profiles', PROFILE) : BASE_DIR);
app.setPath('userData', USER_DIR);

const store = require('./store');
const vault = require('./vault');
const psync = require('./sync');
const blocker = require('./blocker');
const filters = require('./filters');
const phish = require('./phish');
store.init(USER_DIR, IS_PRIVATE);

// Dunkelmodus erzwingen: Seiten mit Dark-Theme nutzen es, alle anderen werden automatisch abgedunkelt
nativeTheme.themeSource = 'dark';
app.commandLine.appendSwitch('enable-features', 'WebContentsForceDark:inversion_method/cielab_based/image_behavior/selective,PdfInk2');
app.commandLine.appendSwitch('force-dark-mode');
const START_URL = pathToFileURL(path.join(__dirname, 'start', 'start.html')).toString();
const APP_URL = pathToFileURL(__dirname).toString() + '/';
const pageUrl = (n, q) => pathToFileURL(path.join(__dirname, 'pages', n)).toString() + (q || '');
const ICON = path.join(__dirname, 'icon.ico');
const addons = require('./addons');
const claudeBridge = require('./claude').create({ store, version: app.getVersion(), isPrivate: ARGV.includes('--private'), tabs: () => tabs, wcOf: (t) => wcOf(t), activeId: () => activeId, blockedDirs: [USER_DIR, __dirname, path.dirname(process.execPath)], askHost: async (host) => { try { if (win && !win.isDestroyed()) { win.show(); win.focus(); } } catch (e) { /* egal */ } const r = await fancyDialog({ title: 'Claude möchte eine Seite bedienen', kicker: 'Claude-Verbindung', heading: 'Soll Claude „' + host + '“ bedienen dürfen?', text: 'Claude Code möchte auf dieser Seite lesen, klicken und tippen. Deine Passwörter bleiben immer gesperrt.', hint: 'Nur erlauben, wenn du das gerade selbst angefordert hast. Du kannst die Erlaubnis jederzeit im Add-on „Claude-Verbindung“ wieder entfernen.', buttons: [{ label: 'Erlauben', style: 'primary' }, { label: 'Ablehnen', style: 'ghost' }] }); return r === 0; }, home: { read: () => { const c = store.read('addon-data-speeddial.json', {}).home; return c && typeof c === 'object' ? c : null; }, write: (c) => { const d = store.read('addon-data-speeddial.json', {}); d.home = c; store.write('addon-data-speeddial.json', d); } }, resizeWindow: (w, h) => { if (win) win.setContentSize(w, h); }, activateTab: (id) => activateTab(id), createTab: (u, a) => createTab(u, a), closeTab: (id) => closeTab(id) });
addons.register();

// ------------------------------------------------------------------ Auftreten wie ein normaler Chromium-Browser
// Sonst halten Anmeldeseiten (z. B. web.de) den Browser fuer ein Programm ("Bot detected"). Wichtig ist, dass
// Seite, eingebettete Bereiche, Worker und Server ueberall dasselbe sehen: deshalb global und ohne Umschreiben je Tab.
const CHROME_MAJOR = process.versions.chrome.split('.')[0];
const ACCEPT_LANG = 'de,de-DE'; // dieselbe Reihenfolge, die navigator.languages meldet
const SEC_CH_UA = `"Chromium";v="${CHROME_MAJOR}", "Not:A-Brand";v="8"`;
// Gekuerzte Versionsnummer und ohne "Electron", wie bei Chrome
app.userAgentFallback = app.userAgentFallback.replace(/\s(Electron|mein-?browser|raphtor)\/\S+/gi, '').replace(/Chrome\/(\d+)\.[\d.]+/, 'Chrome/$1.0.0.0');
app.commandLine.appendSwitch('accept-lang', ACCEPT_LANG);

// ------------------------------------------------------------------ Einstellungen
const DEFAULTS = {
  blockProvider: 'adguard', piholeIp: '', blockEnabled: true, searchUrl: 'https://www.google.com/search?q=%s',
  accent: '#7c5cff', startBg: 'violet', design: 'violet', customDesign: null, animations: true, clearCookiesOnExit: false, keepCookieHosts: [], warnUnsafe: true, sleepMinutes: 20,
  restoreSession: true, startHome: false, newtabAddon: '', bgTabs: true, updateUrl: 'https://raw.githubusercontent.com/RapHuhn2000/raphtor/main/version.json', showBookmarksBar: false, neverSave: [], addonScripts: [], addonPerms: {}, addonAutoUpdate: true,
  spellcheck: true, spellLangs: ['de', 'en-US'], downloadDir: '', askDownload: false,
  warnPhish: true, searchSuggest: true, darkHint: true, darkOwn: [], darkAsked: [], perms: {}, devices: {}, blockOffHosts: [], filterLists: true, stripTracking: true, pmSync: false, hiddenEls: {}, autoUpdate: true, translateTo: 'de',
};
const THEMES = { violet: ['#3b2a7a', '#1a1530'], blue: ['#1d4a8a', '#0e1a2e'], green: ['#1f6a4f', '#0c1f1a'], sunset: ['#8a3a5a', '#1e1226'], black: ['#2a2a2a', '#050505'],
  kamin: ['#7a3418', '#2a1410'], tee: ['#4a5a2c', '#231c12'], sofa: ['#7a2a3e', '#240f18'], huette: ['#2c5a3c', '#0f1c15'], kupfer: ['#8a4a26', '#2a170e'], pflaume: ['#5a3a6e', '#1c1226'] };
// Designs: Name, Akzentfarbe, dunkelste Flaeche (Fensterhintergrund). Die uebrigen Farben stehen in ui/style.css ([data-design=...]).
const DESIGNS = {
  violet: { name: 'Raphtor Violett (bisher)', accent: '#7c5cff', deep: '#101014' },
  kamin: { name: 'Kaminfeuer – Glut und Orange', accent: '#ff9a3c', deep: '#1a0e0b' },
  tee: { name: 'Teestube – Honig und Moosgrün', accent: '#8fbf7a', deep: '#1b1610' },
  sofa: { name: 'Weinrotes Sofa – Beere und Gold', accent: '#f2b45a', deep: '#1f0c14' },
  huette: { name: 'Waldhütte – Tannengrün und Lampenlicht', accent: '#f0a04b', deep: '#101a15' },
  kupfer: { name: 'Kupferlampe – Terrakotta und Glanz', accent: '#e9855a', deep: '#1e120b' },
  pflaume: { name: 'Pflaume und Honig – Abendstimmung', accent: '#ffc857', deep: '#17101e' },
};
// Eigenes Design (vom Add-On "Design-Studio" gesetzt): nur geprueft gespeicherte Farben und eine feste Liste von Animationen
const HEX6 = /^#[0-9a-f]{6}$/i;
const DESIGN_VARS = ['--c-deep', '--c-tab', '--c-tabhover', '--c-panel', '--c-hover', '--c-input', '--c-menu', '--c-line', '--c-hover2', '--c-hover3', '--c-sel'];
const FX_TYPES = ['none', 'glow', 'flicker', 'drift', 'snow', 'stars', 'embers', 'rain', 'fireflies', 'aurora', 'bubbles', 'petals', 'comets', 'sparkle', 'waves', 'grid'];
const IMG_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/;
const IMG_MOTIONS = ['none', 'zoom', 'pan'];
function cleanCustom(o) {
  if (!o || typeof o !== 'object' || !o.vars || typeof o.vars !== 'object') return null;
  const vars = {};
  for (const k of DESIGN_VARS) { const v = o.vars[k]; if (typeof v !== 'string' || !HEX6.test(v)) return null; vars[k] = v.toLowerCase(); }
  if (typeof o.accent !== 'string' || !HEX6.test(o.accent)) return null;
  const bg = Array.isArray(o.bg) && o.bg.length === 2 && o.bg.every((c) => typeof c === 'string' && HEX6.test(c)) ? o.bg.map((c) => c.toLowerCase()) : [vars['--c-panel'], vars['--c-deep']];
  const f = o.fx && typeof o.fx === 'object' ? o.fx : {};
  const fx = { type: FX_TYPES.includes(f.type) ? f.type : 'glow', color: typeof f.color === 'string' && HEX6.test(f.color) ? f.color.toLowerCase() : o.accent.toLowerCase(),
    speed: Number.isFinite(f.speed) ? Math.max(0.3, Math.min(3, f.speed)) : 1, amount: Number.isFinite(f.amount) ? Math.max(0, Math.min(1, f.amount)) : 0.5 };
  let img = null;
  if (o.img && typeof o.img === 'object' && typeof o.img.data === 'string' && o.img.data.length <= 3000000 && IMG_RE.test(o.img.data)) {
    img = { data: o.img.data, blur: Number.isFinite(o.img.blur) ? Math.max(0, Math.min(40, o.img.blur)) : 0, dim: Number.isFinite(o.img.dim) ? Math.max(0, Math.min(0.85, o.img.dim)) : 0.3, motion: IMG_MOTIONS.includes(o.img.motion) ? o.img.motion : 'none',
      x: Number.isFinite(o.img.x) ? Math.max(0, Math.min(100, o.img.x)) : 50, y: Number.isFinite(o.img.y) ? Math.max(0, Math.min(100, o.img.y)) : 50, zoom: Number.isFinite(o.img.zoom) ? Math.max(1, Math.min(3, o.img.zoom)) : 1.12 };
  }
  return { img, name: String(o.name || 'Eigenes Design').replace(/[<>"]/g, '').slice(0, 40), accent: o.accent.toLowerCase(), vars, bg, fx };
}
const designOf = (id) => (id === 'custom' && settings.customDesign ? { name: settings.customDesign.name, accent: settings.customDesign.accent, deep: settings.customDesign.vars['--c-deep'] } : DESIGNS[id]);
const themeOf = (id) => (id === 'custom' && settings.customDesign ? settings.customDesign.bg : THEMES[id]);
const designDeep = () => (designOf(settings.design) || DESIGNS.violet).deep;
// Klick auf das Logo der Startseite oeffnet diese Adresse (in den Einstellungen aus- und umschaltbar)
const LOGO_URL_DEFAULT = 'https://hub.raphuhn2000.de/';
const isHttpUrl = (u) => typeof u === 'string' && /^https?:\/\/[^\s]+$/i.test(u) && u.length <= 300;
const logoTarget = () => (settings.logoLink === false ? '' : (isHttpUrl(settings.logoUrl) ? settings.logoUrl : LOGO_URL_DEFAULT));
let settings = { ...DEFAULTS };
function loadSettings() {
  const saved = store.read('settings.json', IS_PRIVATE ? store.read('settings.json', null, BASE_DIR) : null);
  settings = { ...DEFAULTS, ...(saved || {}) };
  settings.customDesign = settings.customDesign ? cleanCustom(settings.customDesign) : null;
  if (!settings.customDesign) { if (settings.design === 'custom') settings.design = 'violet'; if (settings.startBg === 'custom') settings.startBg = 'violet'; }
  if (saved && !saved.blockProvider && saved.piholeIp) settings.blockProvider = 'custom';
  if (!blocker.PROVIDERS[settings.blockProvider]) settings.blockProvider = 'adguard';
  settings.searchUrl = DEFAULTS.searchUrl; // immer Google
  if (!settings.updateUrl) settings.updateUrl = DEFAULTS.updateUrl; // Update-Adresse ist fest voreingestellt
}
const saveSettings = () => store.write('settings.json', settings);

// ------------------------------------------------------------------ Lesezeichen, Verlauf, Downloads
let bookmarks = [];
let history = [];
const downloads = [];
// Merkliste der fertigen Downloads (fuer den Download-Aufraeumer, ueberlebt Neustarts)
let dlFiles = null;
const DL_OLD_MS = 30 * 24 * 3600 * 1000;
function dlFilesGet() { if (!dlFiles) { dlFiles = IS_PRIVATE ? [] : store.read('dlfiles.json', []); if (!Array.isArray(dlFiles)) dlFiles = []; } return dlFiles; }
function dlFilesSave() { store.write('dlfiles.json', dlFilesGet().slice(-2000)); }
let histTimer = null;
const saveBookmarks = () => store.write('bookmarks.json', bookmarks);
function saveHistory() { clearTimeout(histTimer); histTimer = setTimeout(() => store.write('history.json', history), 1500); }
function addHistory(url, title) {
  if (IS_PRIVATE || !/^https?:/.test(url)) return;
  const h = history[0];
  if (h && h.url === url && Date.now() - h.t < 30000) { if (title) h.title = title; }
  else { history.unshift({ url, title: title || '', t: Date.now() }); if (history.length > 5000) history.length = 5000; }
  saveHistory();
}

// ------------------------------------------------------------------ Fenster & Tabs
let win = null;
let ui = null;
let ses = null;
let nextId = 1;
let activeId = null;
let findOpen = false;
let tabs = [];
const closedStack = [];
const allowedHosts = new Set();
const GROUPS = { red: 'Rot', blue: 'Blau', green: 'Grün', yellow: 'Gelb', purple: 'Lila' };

const activeTab = () => tabs.find((t) => t.id === activeId);
const wcOf = (t) => (t && t.view && !t.view.webContents.isDestroyed() ? t.view.webContents : null);
const isStartUrl = (u) => !u || u.startsWith(START_URL) || (u.startsWith(addons.SCHEME + ':') && addons.isNewtabUrl(u));
// Startseite: die eingebaute oder die eines Add-Ons
const homeUrl = () => (settings.newtabAddon && addons.pageUrl(settings.newtabAddon)) || START_URL;
const darkOfferOpen = () => { const t = activeTab(); return !!(t && t.darkOffer); };
const chromeH = () => 84 + (settings.showBookmarksBar ? 32 : 0) + (findOpen ? 40 : 0) + (darkOfferOpen() ? 40 : 0);
let omniBottom = 0; // untere Kante der Adressleisten-Vorschlaege (px, 0 = geschlossen)

// ---- Mehrere Fenster: jedes Fenster hat einen Kontext. Die Variablen win/ui/tabs/activeId/... gehoeren immer zum
// aktuellen Kontext; bei jedem Einstieg (IPC, Seiten-Ereignis, Menue) wird per useCtx() auf das richtige Fenster gewechselt.
const ctxs = [];
let cur = null;
const newCtx = () => ({ win: null, ui: null, activeId: null, findOpen: false, tabs: [], omniBottom: 0, volWin: null, appMenuOpen: false, appMenuMap: new Map(), pushTimer: null });
function syncCur() {
  if (!cur) return;
  cur.win = win; cur.ui = ui; cur.activeId = activeId; cur.findOpen = findOpen; cur.tabs = tabs; cur.omniBottom = omniBottom;
  cur.volWin = volWin; cur.appMenuOpen = appMenuOpen; cur.appMenuMap = appMenuMap; cur.pushTimer = pushTimer;
}
function useCtx(c) {
  if (!c || c === cur) return;
  syncCur(); cur = c;
  win = c.win; ui = c.ui; activeId = c.activeId; findOpen = c.findOpen; tabs = c.tabs; omniBottom = c.omniBottom;
  volWin = c.volWin; appMenuOpen = c.appMenuOpen; appMenuMap = c.appMenuMap; pushTimer = c.pushTimer;
}
function ctxOfWC(wc) {
  if (!wc) return null;
  syncCur();
  for (const c of ctxs) {
    try {
      if (c.ui && c.ui.webContents === wc) return c;
      if (c.volWin && !c.volWin.isDestroyed() && c.volWin.webContents === wc) return c;
      for (const t of c.tabs) if (t.view && t.view.webContents === wc) return c;
    } catch (e) { /* Fenster schon weg */ }
  }
  return null;
}
function focusedCtx() {
  const f = BaseWindow.getFocusedWindow();
  return ctxs.find((c) => c.win === f) || null;
}
// Fuer alle Fenster neu zeichnen (z. B. Lesezeichen, Werbeblocker-Zaehler)
function pushAll() {
  const keep = cur;
  for (const c of ctxs.slice()) { useCtx(c); push(); }
  useCtx(keep);
}

function displayUrl(u) {
  if (!u || isStartUrl(u)) return '';
  if (u.startsWith(APP_URL + 'pages/')) {
    const n = u.slice((APP_URL + 'pages/').length).split(/[?#]/)[0].replace('.html', '');
    return 'browser://' + ({ bookmarks: 'lesezeichen', history: 'verlauf', downloads: 'downloads', warning: 'warnung', settings: 'einstellungen', addons: 'add-ons' }[n] || n);
  }
  return u;
}
function navState(wc) {
  try { const h = wc.navigationHistory; return { back: h.canGoBack(), fwd: h.canGoForward() }; } catch (e) { return { back: false, fwd: false }; }
}
let pushTimer = null;
function push() {
  const c = cur; clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { if (!c || !ctxs.includes(c)) return; useCtx(c); doPush(); }, 25);
}
function doPush() {
  if (!ui || ui.webContents.isDestroyed()) return;
  const a = activeTab();
  ui.webContents.send('state', {
    active: activeId, blockedTotal: blocker.state.total, pageBlocked: a ? a.pageBlocked || 0 : 0, pageStripped: a ? a.pageStripped || 0 : 0, piholeOnline: blocker.state.online, providerLabel: blocker.label(),
    blockEnabled: settings.blockEnabled, isPrivate: IS_PRIVATE, profile: PROFILE, accent: settings.accent, design: settings.design, customDesign: settings.design === 'custom' && settings.customDesign ? { vars: settings.customDesign.vars } : null, animations: settings.animations !== false,
    showBar: settings.showBookmarksBar, bookmarks: settings.showBookmarksBar ? bookmarks : [],
    bookmarked: !!(a && bookmarks.some((b) => b.url === a.url)), findOpen, find: a ? a.find || null : null, darkOffer: a && a.darkOffer ? a.darkOffer.label : null,
    dlActive: downloads.some((d) => d.state === 'progressing'),
    dlList: downloads.slice(0, 5).map((d) => ({ id: d.id, name: d.name, state: d.state, received: d.received, total: d.total, danger: !!(d.warn && d.warn.level === 'danger') })),
    tabs: tabs.map((t) => {
      const w = wcOf(t); const n = w ? navState(w) : { back: false, fwd: false };
      return { id: t.id, title: isStartUrl(t.url) ? 'Startseite' : (t.title || displayUrl(t.url) || t.url), url: t.url, display: displayUrl(t.url),
        favicon: t.favicon, loading: t.loading, canBack: n.back, canForward: n.fwd, isStart: isStartUrl(t.url),
        pdf: !!t.isPdf, pinned: t.pinned, muted: t.muted, audible: t.audible, group: t.group, sleeping: t.sleeping, boost: t.boost || 1 };
    }),
  });
  saveSession();
}
let sessTimer = null;
function saveSession() {
  if (IS_PRIVATE) return;
  clearTimeout(sessTimer);
  sessTimer = setTimeout(() => {
    syncCur();
    const list = []; let active = 0;
    ctxs.forEach((c, ci) => {
      for (const t of c.tabs) {
        if (!t.url || t.url.startsWith('data:') || t.url.startsWith(APP_URL + 'pages/warning')) continue;
        if (ci === 0 && t.id === c.activeId) active = list.length;
        list.push(t);
      }
    });
    store.write('session.json', { tabs: list.map((t) => ({ url: t.url, pinned: t.pinned, group: t.group })), active });
  }, 800);
}

function layout() {
  if (!win || win.isDestroyed()) return;
  const b = win.getContentBounds();
  const ch = chromeH();
  ui.setBounds({ x: 0, y: 0, width: b.width, height: appMenuOpen ? b.height : Math.max(ch, omniBottom) });
  const t = activeTab();
  if (t && t.view) t.view.setBounds({ x: 0, y: ch, width: b.width, height: Math.max(0, b.height - ch) });
}

// Startargument: Webadresse oder lokale Datei (.html, .pdf ...) -> Adresse zum Öffnen
const OPEN_EXT = /\.(html?|xhtml|pdf|svg|txt|png|jpe?g|gif|webp|mp4|webm|mp3)$/i;
function argToUrl(argv) {
  for (const a of argv) {
    if (/^(https?|file):\/\//i.test(a)) return a;
    if (!a.startsWith('-') && OPEN_EXT.test(a)) { try { if (fs.existsSync(a)) return require('url').pathToFileURL(path.resolve(a)).href; } catch (e) { /* egal */ } }
  }
  return null;
}
function normalizeInput(text) {
  const t = String(text || '').trim();
  if (!t) return homeUrl();
  if (/^(https?|file|about|chrome|devtools|raphtor-addon):/i.test(t)) return t;
  const host = t.split(/[/:?#]/)[0];
  if (/^[\w-]+(\.[\w-]+)+(:\d+)?([/?#]\S*)?$/.test(t) || /^localhost(:\d+)?([/?#]\S*)?$/i.test(t)) {
    return (net.isIP(host) || host.toLowerCase() === 'localhost' ? 'http://' : 'https://') + t;
  }
  return settings.searchUrl.replace('%s', encodeURIComponent(t));
}

// Entfernt Googles Eigenwerbung ("Chrome herunterladen") und die Cookie-Abfrage auf Google-Seiten
const PROMO_KILLER = `(function(){
  if (window.__noPromo) return; window.__noPromo = 1;
  var no = /^(Chrome nicht nutzen|Nein danke|No thanks|Not now|Nicht jetzt|Alle ablehnen|Reject all)$/i;
  var promo = /Chrome herunterladen|Download Chrome|Get Chrome|Chrome nicht nutzen|den Browser von Google/i;
  function sweep() {
    document.querySelectorAll('button,a,[role=button]').forEach(function (b) { if (no.test((b.textContent || '').trim())) { try { b.click(); } catch (e) {} } });
    document.querySelectorAll('[role=dialog],[aria-modal=true],iframe').forEach(function (d) {
      if (d.tagName !== 'IFRAME' && promo.test(d.textContent || '')) d.style.setProperty('display', 'none', 'important');
    });
  }
  new MutationObserver(sweep).observe(document.documentElement, { childList: true, subtree: true });
  sweep();
})();`;

// Eigener Dunkelmodus der Seite: Suche (laeuft IN der Seite, daher als Funktion serialisiert)
function darkLib() {
  var RE_FLAG = /(dark\s*(mode|theme|appearance)|dunkel(modus|er modus|es design|e darstellung)?|nachtmodus|night\s*mode)/i;
  var RE_WORD = /^\s*(dark|dunkel|dark mode|dark theme|dunkler modus|dunkelmodus|dunkles design|dunkle darstellung|nachtmodus|night mode)\s*$/i;
  function lum(c) { var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(c); if (!m || (m[4] !== undefined && +m[4] === 0)) return null; return (0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3]) / 255; }
  function pageDark() { var l = lum(getComputedStyle(document.body).backgroundColor); if (l === null) l = lum(getComputedStyle(document.documentElement).backgroundColor); return l !== null && l < 0.35; }
  function visible(el) { return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); }
  function labelOf(el) {
    var t = (el.getAttribute('aria-label') || '') + ' ' + (el.title || '');
    if (el.id) { var l = document.querySelector('label[for="' + el.id.replace(/"/g, '') + '"]'); if (l) t += ' ' + l.textContent; }
    var p = el.closest('label'); if (p) t += ' ' + p.textContent;
    var by = el.getAttribute('aria-labelledby'); if (by) { var n = document.getElementById(by); if (n) t += ' ' + n.textContent; }
    t = t.trim();
    return t.length < 80 ? t : '';
  }
  function findDark() {
    var i, el, boxes = document.querySelectorAll('input[type=checkbox],[role=switch],[role=checkbox]');
    for (i = 0; i < boxes.length; i++) {
      el = boxes[i]; if (!RE_FLAG.test(labelOf(el))) continue;
      var on = el.tagName === 'INPUT' ? el.checked : el.getAttribute('aria-checked') === 'true';
      return on ? null : { el: el, label: labelOf(el) };
    }
    var rs = document.querySelectorAll('input[type=radio]');
    for (i = 0; i < rs.length; i++) {
      el = rs[i]; var lb = labelOf(el);
      if ((RE_WORD.test(lb) || /^(dark|dunkel|night)$/i.test(el.value || '')) && !el.checked) return { el: el, label: lb || el.value };
    }
    var bs = document.querySelectorAll('button,a,[role=button],[role=menuitem],[role=menuitemradio],[role=option]');
    for (i = 0; i < bs.length; i++) {
      el = bs[i]; var tx = ((el.getAttribute('aria-label') || el.textContent || '') + '').trim();
      if (tx.length <= 24 && RE_WORD.test(tx) && visible(el) && el.getAttribute('aria-checked') !== 'true' && el.getAttribute('aria-selected') !== 'true') return { el: el, label: tx };
    }
    return null;
  }
  return { pageDark: pageDark, findDark: findDark };
}
const DARK_FIND = `(function(){ return new Promise(function(res){ try {
  if (!/^https?:$/.test(location.protocol)) { res(null); return; }
  var L = (${darkLib.toString()})();
  var tries = 0;
  function go() { if (L.pageDark()) { res(null); return true; } var f = L.findDark(); if (f) { res({ label: String(f.label || '').slice(0, 40) }); return true; } return false; }
  if (go()) return;
  var iv = setInterval(function(){ if (go()) { clearInterval(iv); return; } if (++tries > 12) { clearInterval(iv); res(null); } }, 500);
} catch (e) { res(null); } }); })()`;
const DARK_CLICK = `(function(){ try { var L = (${darkLib.toString()})(); var f = L.findDark(); if (!f) return false; f.el.click(); return true; } catch (e) { return false; } })()`;

// Lautstaerke-Verstaerker: Audio/Video der Seite laeuft ueber einen Web-Audio-Gain (bis 400 %)
const boostJs = (g) => `(function(g){
  var B = window.__mbBoost;
  if (!B) {
    B = window.__mbBoost = { g: 1, els: new WeakMap(), ctx: null, t: 0 };
    B.hook = function (m) {
      if (B.els.has(m) || !(B.g > 1 || B.ctx)) return;
      try {
        var s = m.currentSrc || m.src || '';
        if (/^https?:/i.test(s) && new URL(s).origin !== location.origin && !m.crossOrigin) return; // wuerde sonst stumm
        if (!B.ctx) B.ctx = new (window.AudioContext || window.webkitAudioContext)();
        var src = B.ctx.createMediaElementSource(m), n = B.ctx.createGain();
        n.gain.value = B.g; src.connect(n); n.connect(B.ctx.destination); B.els.set(m, n);
      } catch (e) {}
    };
    B.scan = function () { document.querySelectorAll('video,audio').forEach(B.hook); };
    document.addEventListener('play', function (e) { var t = e.target; if (t && /^(VIDEO|AUDIO)$/.test(t.tagName)) { B.hook(t); if (B.ctx) B.ctx.resume(); } }, true);
    new MutationObserver(function () { clearTimeout(B.t); B.t = setTimeout(B.scan, 300); }).observe(document.documentElement, { childList: true, subtree: true });
  }
  B.g = g; B.scan(); if (B.ctx) B.ctx.resume();
  document.querySelectorAll('video,audio').forEach(function (m) { var n = B.els.get(m); if (n) n.gain.value = g; });
})(${Number(g) || 1});`;
function applyBoost(tab) {
  const wc = wcOf(tab);
  if (!wc || (!tab.boost || tab.boost === 1) && !tab.boostUsed) return;
  if (tab.boost && tab.boost !== 1) tab.boostUsed = true;
  try { for (const f of wc.mainFrame.framesInSubtree) f.executeJavaScript(boostJs(tab.boost || 1), true).catch(() => {}); } catch (e) { /* egal */ }
}
let volWin = null;
function closeVolPanel() { if (volWin && !volWin.isDestroyed()) volWin.close(); volWin = null; }
function showVolPanel(rect) {
  if (volWin && !volWin.isDestroyed()) { closeVolPanel(); return; } // Klick auf den Knopf schliesst das offene Fenster
  const t = activeTab(); if (!t || !win) return;
  const W = 250, H = 118;
  const cb = win.getContentBounds();
  const r = rect && Number.isFinite(rect.x) ? rect : { x: cb.width - 160, y: 46, width: 32, height: 32 };
  const x = Math.round(Math.min(cb.x + r.x + r.width / 2 - W / 2, cb.x + cb.width - W - 8));
  const y = Math.round(cb.y + r.y + r.height + 4);
  volWin = new BrowserWindow({ width: W, height: H, x, y, frame: false, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, show: false, hasShadow: true, backgroundColor: '#1b1830', parent: win, transparent: false,
    webPreferences: { preload: path.join(__dirname, 'preload-vol.js'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  volWin.removeMenu();
  volWin.loadFile(path.join(__dirname, 'ui', 'volume.html'));
  volWin.once('ready-to-show', () => { if (volWin && !volWin.isDestroyed()) volWin.show(); });
  volWin.on('blur', () => setTimeout(closeVolPanel, 120));
  volWin.on('closed', () => { volWin = null; });
}

const hostOf = (u) => { try { return new URL(u).hostname; } catch (e) { return ''; } };
// Chromiums automatische Abdunklung nur dort, wo die Seite keinen eigenen (vom Nutzer aktivierten) Dunkelmodus nutzt
// Seiten, die von sich aus schon dunkel sind: dort darf Chromium nicht zusaetzlich abdunkeln (sonst werden weisse Regler/Symbole unsichtbar)
const darkPages = new Set();
const DARK_PAGE = `(function(){try{if(!/^https?:$/.test(location.protocol))return false;var L=(${darkLib.toString()})();return L.pageDark();}catch(e){return false;}})()`;
function checkPageDark(wc) {
  const h = hostOf(wc.getURL()); if (!h) return;
  wc.executeJavaScript(DARK_PAGE).then((dark) => {
    if (wc.isDestroyed() || hostOf(wc.getURL()) !== h) return;
    if (dark && !darkPages.has(h)) { darkPages.add(h); applyAutoDark(wc, wc.getURL()); }
  }).catch(() => {});
}
function applyAutoDark(wc, u) {
  try {
    const h = hostOf(u || wc.getURL());
    const own = (settings.darkOwn || []).includes(h) || darkPages.has(h);
    wc.debugger.sendCommand('Emulation.setAutoDarkModeOverride', { enabled: !own }).catch(() => {});
  } catch (e) { /* egal */ }
}
// Beim ersten Besuch einer Seite nach einem eigenen Dunkelmodus suchen und dem Nutzer einen Hinweis zeigen
function offerDark(tab, wc) {
  const u = wc.getURL();
  if (!/^https?:/.test(u) || settings.darkHint === false) return;
  const host = hostOf(u);
  if (!host || (settings.darkOwn || []).includes(host) || (settings.darkAsked || []).includes(host)) return;
  wc.executeJavaScript(DARK_FIND).then((r) => {
    if (!r || wc.isDestroyed() || hostOf(wc.getURL()) !== host) return;
    settings.darkAsked = [...(settings.darkAsked || []), host]; saveSettings();
    tab.darkOffer = { host, label: r.label || 'Dunkelmodus' };
    layout(); push();
  }).catch(() => {});
}

// Vorgewärmter, leerer Seitenprozess: neue Tabs sind dadurch sofort da (der Prozessstart dauert sonst ~0,5 s)
let spareView = null, spareSes = null, spareTimer = null;
function viewPrefs() { return { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: true }; }
function warmSpare() {
  clearTimeout(spareTimer);
  spareTimer = setTimeout(() => {
    try {
      if (spareView && !spareView.webContents.isDestroyed()) return;
      if (!ses) return;
      spareView = new WebContentsView({ webPreferences: viewPrefs() }); spareSes = ses;
      spareView.webContents.loadURL('about:blank').catch(() => {});
    } catch (e) { spareView = null; }
  }, 700);
}
function takeView() {
  const v = spareView; spareView = null;
  if (v && spareSes === ses && !v.webContents.isDestroyed()) return v;
  if (v && !v.webContents.isDestroyed()) { try { v.webContents.close(); } catch (e) { /* egal */ } }
  return new WebContentsView({ webPreferences: viewPrefs() });
}
app.on('before-quit', () => { try { if (spareView && !spareView.webContents.isDestroyed()) spareView.webContents.close(); } catch (e) { /* egal */ } });
function createView(tab, given) {
  const view = given || takeView(); warmSpare();
  const wc = view.webContents;
  view.setBackgroundColor('#16161c'); // nie weiß aufblitzen
  tab.view = view;
  win.contentView.addChildView(view);
  view.setVisible(false);
  wc.setWebRTCIPHandlingPolicy('default_public_interface_only');
  wc.on('focus', () => { try { useCtx(tab.ctx); if (ui && !ui.webContents.isDestroyed()) ui.webContents.send('addr-done'); } catch (e) { /* egal */ } });
  // Dunkelmodus erzwingen: Chromiums automatische Abdunklung fuer jede Seite einschalten (Seiten mit eigenem Dunkel-Design bleiben unveraendert)
  try { wc.debugger.attach('1.3'); } catch (e) { /* egal */ }
  applyAutoDark(wc, '');

  // Alle Seiten-Ereignisse laufen im Kontext des Fensters, in dem der Tab gerade liegt
  const onWc = wc.on.bind(wc);
  wc.on = (ev, fn) => onWc(ev, (...a) => { useCtx(tab.ctx); return fn(...a); });
  // Neue Fenster werden Tabs. Die Verbindung zur öffnenden Seite (window.opener) bleibt erhalten,
  // sonst kann z. B. die Google-Anmeldung ihr Ergebnis nicht zurückgeben und bleibt schwarz.
  // Zusatzfenster von Add-Ons: dem Fenster melden, ob die Maus darin ist (ueber einer Ziehflaeche kommen keine Mausereignisse an)
  let popRatio = 0, popDock = false;
  wc.on('did-create-window', (win, details) => {
    if (!/^raphtor-addon:/i.test(details.url || '')) return;
    if (popDock) { popDock = false; dockToPip(win); return; }
    let last = null;
    if (popRatio) { try { win.setAspectRatio(popRatio); } catch (e) { /* egal */ } }
    const t = setInterval(() => {
      if (win.isDestroyed()) { clearInterval(t); return; }
      const p = screen.getCursorScreenPoint(), b = win.getBounds();
      const inside = p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height;
      if (inside !== last) { last = inside; try { win.webContents.send('popup-hover', inside); } catch (e) { /* egal */ } }
    }, 100);
    win.on('closed', () => clearInterval(t));
  });
  wc.setWindowOpenHandler(({ url: u, disposition, features }) => {
    useCtx(tab.ctx);
    // Add-Ons mit dem Recht "popup" duerfen ein kleines Zusatzfenster (immer im Vordergrund) mit einer eigenen Add-On-Seite oeffnen
    if (/^raphtor-addon:/i.test(u) && /raphtor-popup/.test(features || '')) {
      let ok = false, id = '';
      try { id = new URL(u).hostname; const mf = addons.manifest(id); const from = wc.getURL(); const own = from.startsWith(addons.SCHEME + '://' + id + '/'); ok = !!mf && addons.permsOf(mf).includes('popup') && grantedOf(id).includes('popup') && ((mf.type === 'pagescript' && scriptOn(id) && /^https?:/i.test(from)) || (mf.type === 'page' && own)); } catch (e) { ok = false; }
      if (!ok) return { action: 'deny' };
      const num = (k, d, lo, hi) => { const r = new RegExp(k + '=(\\d+)').exec(features); return Math.max(lo, Math.min(hi, r ? Number(r[1]) : d)); };
      const w = num('width', 480, 240, 1400), h = num('height', 270, 150, 900);
      const rm = /ratio=([\d.]+)/.exec(features || ''); popRatio = rm ? Math.max(0.4, Math.min(3, Number(rm[1]) || 0)) : 0;
      if (process.platform === 'win32' && /dock=pip/.test(features || '')) {
        // Leiste, die am Bild-in-Bild-Fenster des Browsers klebt (z. B. Lautstaerke); durchsichtig, ohne Fokus
        popDock = true;
        return { action: 'allow', overrideBrowserWindowOptions: {
          width: num('width', 300, 120, 600), height: num('height', 40, 24, 120), show: false, frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, maximizable: false, minimizable: false,
          fullscreenable: false, focusable: false, skipTaskbar: true, hasShadow: false, alwaysOnTop: true, icon: ICON, title: 'RaphtorDock', webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } } };
      }
      const wa = screen.getPrimaryDisplay().workArea;
      return { action: 'allow', overrideBrowserWindowOptions: {
        width: w, height: h, x: wa.x + wa.width - w - 24, y: wa.y + wa.height - h - 24, minWidth: 240, minHeight: 140, frame: false, resizable: true, maximizable: false, fullscreenable: false, alwaysOnTop: true,
        backgroundColor: '#000000', autoHideMenuBar: true, icon: ICON, title: 'Bild in Bild', webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } } };
    }
    // Mittelklick / Strg+Klick: je nach Einstellung nur im Hintergrund oeffnen
    const front = !(disposition === 'background-tab' && settings.bgTabs !== false);
    if (isExternalUrl(u)) { openExternalApp(u, wc.getURL()); return { action: 'deny' }; }
    if (!/^(https?:|about:blank)/i.test(u)) { createTab(u, front); return { action: 'deny' }; }
    return { action: 'allow', createWindow: (options) => {
      useCtx(tab.ctx);
      const view = new WebContentsView(options.webContents ? { webContents: options.webContents } : { webPreferences: viewPrefs() });
      claudeBridge.link(view.webContents, wc); // der Passwort-Safe behandelt beide wie einen Tab
      createTab(u, front, { view });
      return view.webContents;
    } };
  });
  wc.on('page-title-updated', (_e, t) => { tab.title = t; if (/^https?:/.test(tab.url)) addHistory(tab.url, t); push(); });
  wc.on('page-favicon-updated', (_e, f) => { tab.favicon = f[0] || faviconFor(wc.getURL()); if (f[0]) rememberFavicon(wc.getURL(), f[0]); push(); });
  wc.on('audio-state-changed', (e) => { tab.audible = e.audible; push(); });
  wc.on('found-in-page', (_e, r) => { tab.find = { active: r.activeMatchOrdinal, matches: r.matches }; push(); });
  wc.on('did-frame-finish-load', () => {
    if (tab.boost && tab.boost !== 1) applyBoost(tab);
    try { for (const f of wc.mainFrame.framesInSubtree) if (/(^|\.)google\.[a-z.]+$/.test(new URL(f.url).hostname)) f.executeJavaScript(PROMO_KILLER).catch(() => {}); } catch (e) { /* egal */ }
  });
  wc.on('dom-ready', () => { try { const u = wc.getURL(); if (/^https?:/.test(u)) { const css = (adsOffFor(u) ? '' : filters.cosmeticCss(u)) + '\n' + hiddenCss(u); if (css.trim()) wc.insertCSS(css).catch(() => {}); } } catch (e) { /* egal */ } });
  wc.on('did-finish-load', () => { detectPdf(tab, wc); offerDark(tab, wc); checkPageDark(wc); setTimeout(() => { if (!wc.isDestroyed()) checkPageDark(wc); }, 2500); });
  wc.on('did-start-navigation', (_e, u, inPlace, isMain) => { if (isMain && !inPlace) { tab.pageBlocked = 0; if (!tab.keepStripped) tab.pageStripped = 0; tab.keepStripped = false; } });
  wc.on('did-start-loading', () => { tab.loading = true; push(); });
  wc.on('did-stop-loading', () => { tab.loading = false; tab.url = wc.getURL() || tab.url; detectPdf(tab, wc); push(); });
  wc.on('did-navigate', (_e, u) => { tab.isPdf = false; tab.url = u; tab.favicon = faviconFor(u); tab.find = null; applyAutoDark(wc, u); if (tab.darkOffer && tab.darkOffer.host !== hostOf(u)) { tab.darkOffer = null; layout(); } addHistory(u, wc.getTitle()); push(); });
  wc.on('did-navigate-in-page', (_e, u) => { tab.url = u; push(); });
  const extNav = (e, u) => { if (isExternalUrl(u)) { e.preventDefault(); openExternalApp(u, wc.getURL()); } };
  wc.on('will-navigate', extNav);
  wc.on('will-redirect', extNav);
  wc.on('did-fail-load', (_e, code, desc, u, isMain) => {
    if (isMain && code === -302 && isExternalUrl(u)) { openExternalApp(u, tab.url); return; }
    if (isMain && code !== -3 && code !== -20) {
      // Fehlerseite mit Minispiel (Raptor-Snake); die Seite liest Adresse und Grund aus der Abfrage
      wc.loadURL(pageUrl('offline.html', '?u=' + encodeURIComponent(String(u)) + '&d=' + encodeURIComponent(desc + ' (' + code + ')')));
    }
  });
  wc.on('context-menu', (_e, p) => {
    const items = [];
    const sep = () => { if (items.length && items[items.length - 1].type !== 'separator') items.push({ type: 'separator' }); };
    if (p.isEditable && p.misspelledWord) {
      for (const s of (p.dictionarySuggestions || []).slice(0, 5)) items.push({ label: s, click: () => wc.replaceMisspelling(s) });
      if (!(p.dictionarySuggestions || []).length) items.push({ label: 'Keine Vorschläge', enabled: false });
      items.push({ label: `„${p.misspelledWord}“ zum Wörterbuch hinzufügen`, click: () => ses.addWordToSpellCheckerDictionary(p.misspelledWord) });
      sep();
    }
    if (p.linkURL && isStartUrl(wc.getURL())) items.push({ label: 'Kachel bearbeiten …', click: () => wc.executeJavaScript('window.__editTile && window.__editTile(' + JSON.stringify(p.linkURL) + ')').catch(() => {}) }, { type: 'separator' });
    if (p.linkURL) items.push({ label: 'Link in neuem Tab öffnen', click: () => createTab(p.linkURL, settings.bgTabs === false) },
      { label: 'Link in privatem Fenster öffnen', click: () => spawnSelf(['--private', p.linkURL]) },
      { label: 'Link speichern unter …', click: () => wc.downloadURL(p.linkURL) },
      { label: 'Link-Adresse kopieren', click: () => clipboard.writeText(p.linkURL) }, { type: 'separator' });
    if (p.mediaType === 'image' && p.srcURL) items.push({ label: 'Bild in neuem Tab öffnen', click: () => createTab(p.srcURL, settings.bgTabs === false) },
      { label: 'Bild speichern unter …', click: () => wc.downloadURL(p.srcURL) },
      { label: 'Bild kopieren', click: () => wc.copyImageAt(p.x, p.y) },
      { label: 'Bild-Adresse kopieren', click: () => clipboard.writeText(p.srcURL) }, { type: 'separator' });
    if (p.mediaType === 'video') items.push({ label: 'Bild-in-Bild', click: () => wc.executeJavaScript(`(function(){var v=document.elementFromPoint(${p.x},${p.y});v=(v&&v.tagName==='VIDEO')?v:document.querySelector('video');if(v&&v.requestPictureInPicture)v.requestPictureInPicture();})()`, true).catch(() => {}) }, { type: 'separator' });
    if (p.isEditable) items.push({ role: 'undo', label: 'Rückgängig' }, { role: 'redo', label: 'Wiederholen' }, { type: 'separator' },
      { role: 'cut', label: 'Ausschneiden' }, { role: 'copy', label: 'Kopieren' }, { role: 'paste', label: 'Einfügen' },
      { role: 'pasteAndMatchStyle', label: 'Als Text einfügen' }, { role: 'selectAll', label: 'Alles auswählen' });
    else if (p.selectionText) items.push({ role: 'copy', label: 'Kopieren' });
    if (p.selectionText) {
      const short = p.selectionText.trim().replace(/\s+/g, ' ');
      items.push({ label: `Mit Google suchen: „${short.length > 24 ? short.slice(0, 24) + '…' : short}“`, click: () => createTab(settings.searchUrl.replace('%s', encodeURIComponent(p.selectionText)), true) },
        { label: `Auswahl übersetzen (nach ${TR_LANGS[trLang()]})`, click: () => createTab(translateTextUrl(p.selectionText), true) });
    }
    if (!p.linkURL && !p.isEditable && !p.selectionText && p.mediaType !== 'image') {
      sep();
      items.push({ label: 'Element ausblenden …', click: () => pickElement(tab) });
      const nav = navState(wc);
      items.push({ label: 'Zurück', enabled: nav.back, click: () => wc.navigationHistory.goBack() },
        { label: 'Vor', enabled: nav.fwd, click: () => wc.navigationHistory.goForward() },
        { label: 'Neu laden', click: () => wc.reload() }, { type: 'separator' },
        { label: 'Auf der Seite suchen', accelerator: 'CmdOrCtrl+F', click: openFind },
        { label: 'Lesezeichen setzen / entfernen', click: toggleBookmark },
        { label: 'Seite speichern unter …', click: async () => {
          const r = await dialog.showSaveDialog(win, { defaultPath: path.join(settings.downloadDir || app.getPath('downloads'), (wc.getTitle() || 'Seite').replace(/[\\/:*?"<>|]/g, '_') + '.html'), filters: [{ name: 'Webseite', extensions: ['html'] }] });
          if (!r.canceled && r.filePath) wc.savePage(r.filePath, 'HTMLComplete').catch(() => {});
        } },
        { label: `Seite übersetzen (nach ${TR_LANGS[trLang()]})`, click: translateActivePage },
        { label: 'Drucken …', click: () => wc.print() },
        { label: 'Seiten-Adresse kopieren', click: () => clipboard.writeText(wc.getURL()) });
    }
    sep();
    items.push({ label: 'Element untersuchen', click: () => wc.inspectElement(p.x, p.y) });
    Menu.buildFromTemplate(items).popup({ window: win });
  });
  if (tab.muted) wc.setAudioMuted(true);
  return wc;
}

// Seiten-Symbole pro Webseite merken (bleiben nach Neustart, Ruhemodus und Seitenwechsel sichtbar)
let faviconCache = null, favTimer = null;
function faviconHost(u) { try { const p = new URL(u); return /^https?:$/.test(p.protocol) ? p.hostname : null; } catch (e) { return null; } }
function faviconFor(u) {
  const h = faviconHost(u); if (!h) return null;
  if (!faviconCache) faviconCache = IS_PRIVATE ? {} : store.read('favicons.json', {});
  return faviconCache[h] || null;
}
function rememberFavicon(u, icon) {
  const h = faviconHost(u); if (!h || !/^https?:\/\//.test(icon)) return;
  if (!faviconCache) faviconCache = IS_PRIVATE ? {} : store.read('favicons.json', {});
  if (faviconCache[h] === icon) return;
  faviconCache[h] = icon;
  if (IS_PRIVATE) return;
  const keys = Object.keys(faviconCache);
  if (keys.length > 500) delete faviconCache[keys[0]];
  clearTimeout(favTimer); favTimer = setTimeout(() => store.write('favicons.json', faviconCache), 3000);
}

// Vorschlaege fuer die Adressleiste: Lesezeichen + Verlauf (lokal) und Suchvorschlaege von Google
async function omniQuery(text) {
  const q = text.trim().toLowerCase();
  const out = [], seen = new Set();
  const add = (kind, label, url, sub) => { const k = kind + '|' + (url || label); if (seen.has(k)) return; seen.add(k); out.push({ kind, label, url, sub }); };
  if (!q) {
    for (const h of history) { if (out.length >= 6) break; add('history', h.title || h.url, h.url, h.url); }
    return out;
  }
  const hit = (s) => s && String(s).toLowerCase().includes(q);
  let n = 0;
  for (const b of bookmarks) { if (n >= 3) break; if (hit(b.url) || hit(b.title)) { add('bookmark', b.title || b.url, b.url, b.url); n++; } }
  let m = 0;
  for (const h of history) { if (m >= 4) break; if (hit(h.url) || hit(h.title)) { const before = out.length; add('history', h.title || h.url, h.url, h.url); if (out.length > before) m++; } }
  if (settings.searchSuggest !== false && !/^\w+:\/\//.test(q) && q.length >= 2 && ses) {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 2000);
    try {
      const r = await ses.fetch('https://suggestqueries.google.com/complete/search?client=firefox&hl=de&q=' + encodeURIComponent(text.trim()), { signal: ctl.signal });
      const j = await r.json();
      if (Array.isArray(j[1])) for (const s of j[1].slice(0, 5)) if (typeof s === 'string') add('search', s, null, null);
    } catch (e) { /* offline: nur lokale Vorschlaege */ } finally { clearTimeout(tm); }
  }
  return out.slice(0, 10);
}

// Symbol fuer eine Schnellzugriff-Kachel: Seite laden, <link rel=icon> suchen (z. B. Pi-hole unter /admin/img/...), als data-URL liefern
const tileIconCache = new Map();
async function fetchLimited(u, ms = 6000, max = 400000) {
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await ses.fetch(u, { signal: ctl.signal, redirect: 'follow' });
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    return buf.length > max ? null : { buf, type: (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase(), url: r.url };
  } catch (e) { return null; } finally { clearTimeout(tm); }
}
async function tileIcon(pageUrl) {
  let base; try { base = new URL(pageUrl); if (!/^https?:$/.test(base.protocol)) return null; } catch (e) { return null; }
  if (tileIconCache.has(pageUrl)) return tileIconCache.get(pageUrl);
  const cands = [];
  const html = await fetchLimited(pageUrl, 6000, 2000000);
  if (html && /html/.test(html.type || 'html')) {
    const text = html.buf.toString('utf8', 0, 200000);
    for (const m of text.matchAll(/<link\b[^>]*>/gi)) {
      const tag = m[0];
      if (!/rel\s*=\s*["'][^"']*icon[^"']*["']/i.test(tag)) continue;
      const h = /href\s*=\s*["']([^"']+)["']/i.exec(tag);
      if (h) { try { cands.push(new URL(h[1].replace(/&amp;/g, '&'), html.url || pageUrl).href); } catch (e) { /* egal */ } }
    }
  }
  cands.push(base.origin + '/favicon.ico');
  let out = null;
  for (const c of cands.slice(0, 5)) {
    const img = await fetchLimited(c, 5000);
    if (img && img.buf.length > 60 && (/^image\//.test(img.type) || /\.ico(\?|$)/i.test(c))) {
      out = 'data:' + (/^image\//.test(img.type) ? img.type : 'image/x-icon') + ';base64,' + img.buf.toString('base64');
      break;
    }
  }
  tileIconCache.set(pageUrl, out);
  return out;
}

// Programm-Links (steam://, discord://, zoommtg:// ...): wie Chrome nachfragen und das Programm starten.
// Nie fuer Adressen, die der Browser selbst versteht oder die gefaehrlich sind.
const EXT_SKIP = new Set(['http', 'https', 'about', 'blob', 'data', 'file', 'javascript', 'view-source', 'devtools', 'chrome', 'chrome-error', 'chrome-extension',
  'filesystem', 'ws', 'wss', 'ftp', 'raphtor-addon', 'vbscript', 'mhtml', 'ms-msdt', 'search-ms', 'search', 'ms-search', 'ie', 'shell', 'jar', 'ms-officecmd', 'ms-appinstaller']);
// Frage im Design des Browsers (statt Windows-Dialog); gleiche Rueckgabe wie dialog.showMessageBox: { response, checkboxChecked }
const askWins = new Map();
function themedBox(parent, o) {
  return new Promise((resolve) => {
    let w, done = false;
    const cancelId = typeof o.cancelId === 'number' ? o.cancelId : Math.max(0, (o.buttons || ['OK']).length - 1);
    const fin = (r) => { if (done) return; done = true; try { if (w && !w.isDestroyed()) { askWins.delete(w.webContents.id); w.destroy(); } } catch (e) { /* egal */ } resolve(r); };
    try {
      const par = parent && !parent.isDestroyed() ? parent : undefined;
      w = new BrowserWindow({ parent: par, modal: !!par, width: 440, height: 210, show: false, title: o.title || 'Raphtor', icon: ICON, backgroundColor: '#1b1830', useContentSize: true,
        resizable: false, minimizable: false, maximizable: false, fullscreenable: false, autoHideMenuBar: true,
        webPreferences: { preload: path.join(__dirname, 'preload-ask.js'), contextIsolation: true, sandbox: true } });
      w.removeMenu();
      askWins.set(w.webContents.id, { fin, cancelId });
      w.once('ready-to-show', () => { try { w.show(); } catch (e) { /* egal */ } });
      w.on('closed', () => { askWins.delete(w.webContents.id); fin({ response: cancelId, checkboxChecked: false }); });
      w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
      w.webContents.on('will-navigate', (e) => e.preventDefault());
      w.loadFile(path.join(__dirname, 'settings', 'ask.html'), { query: { o: (JSON.stringify({ title: o.title, message: o.message, detail: o.detail, buttons: o.buttons, defaultId: o.defaultId, cancelId, checkboxLabel: o.checkboxLabel, checkboxChecked: o.checkboxChecked })) } });
    } catch (e) { dialog.showMessageBox(parent && !parent.isDestroyed() ? parent : undefined, o).then(resolve, () => resolve({ response: cancelId, checkboxChecked: false })); }
  });
}
ipcMain.on('ask:done', (e, i, checked) => { const a = askWins.get(e.sender.id); if (a) a.fin({ response: i, checkboxChecked: !!checked }); });
ipcMain.on('ask:size', (e, h) => { try { const w = BrowserWindow.fromWebContents(e.sender); if (w && h > 40) w.setContentSize(440, Math.min(Math.max(Math.ceil(h), 150), 420)); } catch (er) { /* egal */ } });
const extPending = new Set();
function extScheme(u) { const m = /^([a-z][a-z0-9+.-]*):/i.exec(String(u || '').trim()); return m ? m[1].toLowerCase() : ''; }
function isExternalUrl(u) { const s = extScheme(u); return !!s && s.length > 1 && !EXT_SKIP.has(s); }
async function openExternalApp(u, fromUrl) {
  try {
    const s = extScheme(u); if (!isExternalUrl(u) || String(u).length > 2000) return false;
    const host = hostOf(fromUrl || '') || 'Diese Seite';
    const key = host + '|' + s;
    if (extPending.has(key)) return false;
    const saved = ((settings.extApps || {})[host] || {})[s];
    if (saved === 'block') return false;
    if (saved !== 'allow') {
      extPending.add(key);
      let r;
      try {
        r = await themedBox(win, { title: 'Programm öffnen', message: `${host} möchte ein Programm öffnen („${s}“).`,
          detail: String(u).length > 160 ? String(u).slice(0, 160) + ' …' : String(u), buttons: ['Programm öffnen', 'Abbrechen'], defaultId: 1, cancelId: 1,
          checkboxLabel: 'Für diese Seite merken', checkboxChecked: false });
      } finally { extPending.delete(key); }
      const ok = r.response === 0;
      if (r.checkboxChecked && !IS_PRIVATE) { settings.extApps = settings.extApps || {}; settings.extApps[host] = { ...(settings.extApps[host] || {}), [s]: ok ? 'allow' : 'block' }; saveSettings(); }
      if (!ok) return false;
    }
    await shell.openExternal(String(u));
    return true;
  } catch (e) { return false; }
}

// Neue Claude-Code-Sitzung mit eigenem Ordner (dadurch lokal statt in der Cloud)
function claudeLink(mode, folder) {
  if (mode === 'continue') return 'claude://code/continue?session=last&source=desktop_action';
  return 'claude://code/new?source=desktop_action' + (folder ? '&folder=' + encodeURIComponent(folder) : '');
}

function createTab(url, activate = true, opts = {}) {
  const id = nextId++;
  const tab = { id, view: null, title: '', url: '', favicon: null, loading: false, pinned: !!opts.pinned, muted: false, audible: false,
    group: opts.group || null, sleeping: false, lastActive: Date.now(), find: null, ctx: cur };
  let target = url ? normalizeInput(url) : homeUrl();
  if (isStartUrl(target)) target = homeUrl(); // gemerkte Startseiten-Tabs zeigen immer die aktuelle
  tab.favicon = faviconFor(target);
  if (opts.pinned) { const i = tabs.filter((t) => t.pinned).length; tabs.splice(i, 0, tab); } else tabs.push(tab);
  if (opts.lazy) { tab.sleeping = true; tab.url = target; }
  else if (opts.view) {
    // Seite lädt Chromium selbst; schließt sie sich (Anmeldung fertig), verschwindet auch der Tab
    tab.url = target;
    createView(tab, opts.view).once('destroyed', () => { try { useCtx(tab.ctx); if (tabs.includes(tab)) closeTab(tab.id); } catch (e) { /* Fenster schon weg */ } });
  } else { createView(tab).loadURL(target); }
  if (activate) activateTab(id); else push();
  return tab;
}

function wakeTab(tab) {
  if (!tab.sleeping) return;
  tab.sleeping = false;
  createView(tab).loadURL(isStartUrl(tab.url) ? homeUrl() : tab.url);
}
function sleepTab(tab) {
  const wc = wcOf(tab);
  if (!wc) return;
  tab.url = wc.getURL() || tab.url;
  win.contentView.removeChildView(tab.view);
  try { wc.close(); } catch (e) { /* schon zu */ }
  tab.view = null; tab.sleeping = true; tab.audible = false; tab.loading = false;
  push();
}

function activateTab(id) {
  const t = tabs.find((x) => x.id === id);
  if (!t) return;
  if (activeId !== id && findOpen) { findOpen = false; }
  wakeTab(t);
  activeId = id; t.lastActive = Date.now();
  for (const x of tabs) if (x.view) x.view.setVisible(x.id === id);
  layout();
  const w = wcOf(t); if (w) w.focus();
  push();
}

function closeTab(id) {
  const i = tabs.findIndex((t) => t.id === id);
  if (i < 0) return;
  const t = tabs[i];
  if (!isStartUrl(t.url) && t.url && !t.url.startsWith('data:')) { closedStack.push(t.url); if (closedStack.length > 20) closedStack.shift(); }
  tabs.splice(i, 1);
  if (t.view) { win.contentView.removeChildView(t.view); try { t.view.webContents.close(); } catch (e) { /* schon zu */ } }
  if (tabs.length === 0) { if (ctxs.length > 1) win.close(); else createTab(); return; }
  if (activeId === id) activateTab(tabs[Math.min(i, tabs.length - 1)].id);
  else push();
}

function cycleTab(dir) {
  if (tabs.length < 2) return;
  const i = tabs.findIndex((t) => t.id === activeId);
  activateTab(tabs[(i + dir + tabs.length) % tabs.length].id);
}
function setPinned(tab, v) {
  tab.pinned = v;
  tabs.splice(tabs.indexOf(tab), 1);
  const n = tabs.filter((t) => t.pinned).length;
  tabs.splice(v ? n : n, 0, tab);
  push();
}
function setGroup(tab, g) {
  tab.group = g;
  if (g) {
    tabs.splice(tabs.indexOf(tab), 1);
    let last = -1; tabs.forEach((t, i) => { if (t.group === g) last = i; });
    const pinnedN = tabs.filter((t) => t.pinned).length;
    tabs.splice(last >= 0 ? last + 1 : Math.max(pinnedN, tabs.length), 0, tab);
  }
  push();
}
function toggleBookmark() {
  const a = activeTab();
  if (!a || isStartUrl(a.url) || !/^https?:/.test(a.url)) return;
  const i = bookmarks.findIndex((b) => b.url === a.url);
  if (i >= 0) bookmarks.splice(i, 1); else bookmarks.push({ id: Date.now() + '' + Math.floor(Math.random() * 1000), title: a.title || a.url, url: a.url });
  saveBookmarks(); pushAll();
}
function openFind() { findOpen = true; layout(); push(); ui.webContents.send('focus-find'); }
function closeFind() {
  findOpen = false; layout();
  const w = wcOf(activeTab()); if (w) { w.stopFindInPage('clearSelection'); w.focus(); }
  push();
}
// ---- PDF bearbeiten: erkennt PDF-Tabs und oeffnet pdfedit/editor.html (liest und schreibt nur ueber pdfEditorCall)
function detectPdf(tab, wc) {
  const byUrl = /^https?:|^file:/i.test(tab.url || '') && /\.pdf([?#]|$)/i.test(tab.url || '');
  const set = (v) => { if (tab.isPdf !== v) { tab.isPdf = v; push(); } };
  if (byUrl) set(true);
  wc.executeJavaScript('document.contentType', true).then((t) => set(byUrl || String(t) === 'application/pdf')).catch(() => {});
}
function openPdfEditor(tab) {
  createTab(APP_URL + 'pdfedit/editor.html?src=' + encodeURIComponent(tab.url), true);
}
async function pdfEditorCall(name, a) {
  if (name === 'pdf:font') {
    // nur bekannte Windows-Schriften (Name -> Dateien: normal, fett, kursiv, fett kursiv)
    const FONTS = { 'Arial': ['arial', 'arialbd', 'ariali', 'arialbi'], 'Times New Roman': ['times', 'timesbd', 'timesi', 'timesbi'],
      'Courier New': ['cour', 'courbd', 'couri', 'courbi'], 'Calibri': ['calibri', 'calibrib', 'calibrii', 'calibriz'],
      'Verdana': ['verdana', 'verdanab', 'verdanai', 'verdanaz'], 'Georgia': ['georgia', 'georgiab', 'georgiai', 'georgiaz'] };
    const q = a[0] && typeof a[0] === 'object' ? a[0] : {};
    const list = FONTS[String(q.fam)] || FONTS.Arial;
    const file = list[q.bold ? (q.italic ? 3 : 1) : (q.italic ? 2 : 0)];
    try { return fs.readFileSync(path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts', file + '.ttf')); } catch (e) { return null; }
  }
  if (name === 'pdf:load') {
    const src = String(a[0] || '');
    let buf;
    if (/^file:/i.test(src)) buf = fs.readFileSync(require('url').fileURLToPath(src));
    else if (/^https?:/i.test(src)) { const r = await ses.fetch(src); if (!r.ok) throw new Error('Download fehlgeschlagen (' + r.status + ')'); buf = Buffer.from(await r.arrayBuffer()); }
    else throw new Error('Unbekannte Adresse');
    if (buf.length > 150 * 1048576) throw new Error('Die Datei ist zu groß (über 150 MB).');
    return buf;
  }
  // pdf:save
  const def = path.join(settings.downloadDir || app.getPath('downloads'), String(a[1] || 'dokument (bearbeitet).pdf').replace(/[\\/:*?"<>|]/g, '_'));
  const r = await dialog.showSaveDialog(win, { title: 'PDF speichern unter', defaultPath: def, filters: [{ name: 'PDF-Dokument', extensions: ['pdf'] }] });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, Buffer.from(a[0]));
  shell.showItemInFolder(r.filePath);
  return r.filePath;
}
function openInternal(name) {
  const existing = tabs.find((t) => t.url.startsWith(pageUrl(name)));
  if (existing) activateTab(existing.id); else createTab(pageUrl(name), true);
}

// ------------------------------------------------------------------ Sitzung, Datenschutz, Blocker
const isLocalHost = (h) => !h.includes('.') || h === 'localhost' || /^(127\.|10\.|192\.168\.|169\.254\.)/.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || /\.(local|lan|localhost)$/.test(h);
const siteKey = (h) => String(h || '').toLowerCase().replace(/^www\./, '');
// ---- Tracking-Parameter aus Adressen entfernen
const TRACK_PARAMS = new Set(['fbclid', 'gclid', 'gclsrc', 'dclid', 'msclkid', 'mc_eid', 'mc_cid', 'igshid', 'yclid', 'twclid', '_hsenc', '_hsmi', 'mkt_tok', 'vero_id', 'wickedid', 'oly_enc_id', 'oly_anon_id', 'ttclid', 'li_fat_id']);
function stripTrackingUrl(u) {
  try {
    const x = new URL(u); if (!x.search) return null;
    const yt = /(^|\.)(youtube\.com|youtu\.be)$/.test(x.hostname);
    let n = 0;
    for (const k of [...x.searchParams.keys()]) {
      const l = k.toLowerCase();
      if (l.startsWith('utm_') || TRACK_PARAMS.has(l) || (yt && l === 'si')) { x.searchParams.delete(k); n++; }
    }
    return n ? { url: x.toString(), n } : null;
  } catch (e) { return null; }
}
function tabOfWC(wc) {
  if (!wc) return null;
  syncCur();
  for (const c of ctxs) for (const t of c.tabs) { try { if (t.view && t.view.webContents === wc) return t; } catch (e) { /* weg */ } }
  return null;
}
// ---- Element ausblenden (vom Nutzer gewaehlt, pro Webseite gemerkt)
const PICKER_JS = `(function(){
 if(window.__rpPick) return window.__rpPick;
 window.__rpPick=new Promise(function(resolve){
  var box=document.createElement('div');
  box.style.cssText='position:fixed;z-index:2147483647;pointer-events:none;border:2px solid #ff4d6d;background:rgba(255,77,109,.18)';
  var tip=document.createElement('div');
  tip.style.cssText='position:fixed;z-index:2147483647;top:10px;left:50%;transform:translateX(-50%);background:#16161c;color:#fff;font:14px Segoe UI,sans-serif;padding:8px 14px;border-radius:8px;pointer-events:none;box-shadow:0 2px 10px #0008';
  tip.textContent='Klicke auf das Element, das ausgeblendet werden soll \u2013 Esc bricht ab';
  document.documentElement.appendChild(box);document.documentElement.appendChild(tip);
  var cur=null;
  function esc(s){return (window.CSS&&CSS.escape)?CSS.escape(s):s.replace(/[^a-zA-Z0-9_-]/g,'_');}
  function sel(el){
   var parts=[],n=el;
   while(n&&n.nodeType===1&&n!==document.documentElement){
    if(n.id&&!/[0-9]{4,}/.test(n.id)&&document.querySelectorAll('#'+esc(n.id)).length===1){parts.unshift('#'+esc(n.id));break;}
    var p=n.tagName.toLowerCase();
    var cl=[].slice.call(n.classList).filter(function(c){return !/[0-9]{3,}/.test(c);}).slice(0,2);
    if(cl.length)p+='.'+cl.map(esc).join('.');
    var par=n.parentElement;
    if(par){var same=[].filter.call(par.children,function(c){return c.tagName===n.tagName;});if(same.length>1)p+=':nth-of-type('+(same.indexOf(n)+1)+')';}
    parts.unshift(p);
    try{if(parts.length>=2&&document.querySelectorAll(parts.join(' > ')).length===1)break;}catch(e){}
    n=par;
   }
   return parts.join(' > ');
  }
  function off(){removeEventListener('mousemove',move,true);removeEventListener('click',click,true);removeEventListener('mousedown',stop,true);removeEventListener('mouseup',stop,true);removeEventListener('keydown',key,true);box.remove();tip.remove();window.__rpPick=null;}
  function move(e){var t=e.target;if(t===box||t===tip)return;cur=t;var r=t.getBoundingClientRect();box.style.left=r.left+'px';box.style.top=r.top+'px';box.style.width=r.width+'px';box.style.height=r.height+'px';}
  function stop(e){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();}
  function click(e){stop(e);var t=cur;off();resolve(t&&t!==document.body&&t!==document.documentElement?sel(t):null);}
  function key(e){if(e.key==='Escape'){stop(e);off();resolve(null);}}
  addEventListener('mousemove',move,true);addEventListener('click',click,true);addEventListener('mousedown',stop,true);addEventListener('mouseup',stop,true);addEventListener('keydown',key,true);
 });
 return window.__rpPick;
})()`;
function hiddenKey(url) { try { return siteKey(new URL(url).hostname); } catch (e) { return ''; } }
function hiddenCss(url) {
  const sels = (settings.hiddenEls || {})[hiddenKey(url)] || [];
  return sels.length ? sels.map((s) => s + '{display:none!important}').join('\n') : '';
}
async function pickElement(tab) {
  const wc = wcOf(tab); if (!wc || !/^https?:/.test(wc.getURL())) return;
  wc.focus();
  let sel = null;
  try { sel = await wc.executeJavaScript(PICKER_JS, true); } catch (e) { return; }
  if (typeof sel !== 'string' || !sel || sel.length > 400) return;
  const k = hiddenKey(wc.getURL()); if (!k) return;
  settings.hiddenEls = settings.hiddenEls || {};
  const list = settings.hiddenEls[k] || [];
  if (!list.includes(sel)) list.push(sel);
  settings.hiddenEls[k] = list.slice(-200); saveSettings();
  wc.insertCSS(sel + '{display:none!important}').catch(() => {});
}
function adsOffFor(url) {
  try { const h = siteKey(new URL(url).hostname); return (settings.blockOffHosts || []).some((x) => h === x || h.endsWith('.' + x)); } catch (e) { return false; }
}
function unsafeReason(urlStr) {
  let u; try { u = new URL(urlStr); } catch (e) { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const h = u.hostname.toLowerCase();
  if (allowedHosts.has(h)) return null;
  if (u.username || u.password || h.includes('xn--')) return 'phish';
  if (settings.warnPhish !== false && phish.lookalike(h)) return 'phish';
  if (settings.warnUnsafe && u.protocol === 'http:' && !isLocalHost(h)) return 'http';
  return null;
}
function uniqueName(dir, name) {
  const ext = path.extname(name), base = path.basename(name, ext);
  let n = name, i = 1;
  while (fs.existsSync(path.join(dir, n))) n = `${base} (${i++})${ext}`;
  return n;
}
// Heimnetz-Abfragen fuer Add-Ons: nur private Adressen (10.x, 172.16-31.x, 192.168.x, 169.254.x, 127.x, 100.64/10, IPv6 lokal)
const isPrivateIp = (ip) => {
  if (net.isIPv4(ip)) { const [a, b] = ip.split('.').map(Number); return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127); }
  if (net.isIPv6(ip)) { const x = ip.toLowerCase(); return x === '::1' || x.startsWith('fc') || x.startsWith('fd') || x.startsWith('fe80'); }
  return false;
};
const LAN_HEADERS = new Set(['content-type', 'accept', 'sid', 'x-ftl-sid', 'authorization']);
const NET_HEADERS = new Set(['content-type', 'accept', 'authorization']);
async function lanFetch(href, opts) {
  let u; try { u = new URL(String(href)); } catch (er) { throw new Error('Ungültige Adresse'); }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) throw new Error('Nur http(s)-Adressen ohne Anmeldedaten');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  let ips; try { ips = net.isIP(host) ? [host] : (await require('dns').promises.lookup(host, { all: true })).map((x) => x.address); } catch (er) { throw new Error('Adresse nicht gefunden'); }
  const priv = ips.filter(isPrivateIp);
  if (!priv.length) throw new Error('Nur Geräte im Heimnetz erlaubt');
  if (priv.length !== ips.length) { // Namen wie homeassistant.local liefern oft auch eine oeffentliche IPv6-Adresse mit: nur ueber http und direkt zur privaten Adresse
    if (u.protocol !== 'http:' || net.isIP(host)) throw new Error('Nur Geräte im Heimnetz erlaubt');
  }
  if (u.protocol === 'http:' && !net.isIP(host)) { const pick = priv.find((x) => net.isIPv4(x)) || priv.find((x) => !x.toLowerCase().startsWith('fe80')); if (pick) u.hostname = net.isIPv6(pick) ? '[' + pick + ']' : pick; }
  const o = opts && typeof opts === 'object' ? opts : {};
  const method = ['GET', 'POST', 'DELETE'].includes(String(o.method || 'GET').toUpperCase()) ? String(o.method || 'GET').toUpperCase() : 'GET';
  const headers = {}; if (o.headers && typeof o.headers === 'object') for (const [k, v] of Object.entries(o.headers)) if (LAN_HEADERS.has(k.toLowerCase())) headers[k] = String(v).slice(0, 500);
  const body = method === 'GET' || o.body == null ? undefined : String(o.body).slice(0, 100000);
  const r = await fetch(u.href, { method, headers, body, redirect: 'manual', signal: AbortSignal.timeout(10000) });
  const buf = Buffer.from(await r.arrayBuffer()); if (buf.length > 2097152) throw new Error('Antwort zu groß');
  return { status: r.status, text: buf.toString('utf8') };
}
// Webseiten (https) duerfen Geraete im Heimnetz (http) nur nach Freigabe fragen: Chromium sperrt das als "Mixed Content", deshalb laeuft die Anfrage ueber Raphtor (nur private Adressen)
const LAN_DROP = new Set(['host', 'content-length', 'connection', 'cookie', 'origin', 'referer', 'transfer-encoding', 'upgrade', 'via', 'proxy-authorization', 'te', 'keep-alive']);
async function pageLanFetch(e, req) {
  const top = e.sender.getURL(); let topHost = ''; try { const p = new URL(top); if (!/^https?:$/.test(p.protocol)) throw 0; topHost = p.hostname; } catch (er) { throw new Error('Nicht erlaubt'); }
  const q = req && typeof req === 'object' ? req : {};
  let u; try { u = new URL(String(q.url)); } catch (er) { throw new Error('Ungültige Adresse'); }
  if (u.protocol !== 'http:' || u.username || u.password) throw new Error('Nur http-Adressen im Heimnetz');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  let ips; try { ips = net.isIP(host) ? [host] : (await require('dns').promises.lookup(host, { all: true })).map((x) => x.address); } catch (er) { throw new Error('Adresse nicht gefunden'); }
  if (!ips.length || !ips.every(isPrivateIp)) throw new Error('Nur Geräte im Heimnetz erlaubt');
  if (!(await askPermissions(topHost, ['lan']))) throw new Error('Nicht erlaubt');
  const method = String(q.method || 'GET').toUpperCase(); if (!['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD'].includes(method)) throw new Error('Methode nicht erlaubt');
  const headers = {}; for (const [k, v] of Array.isArray(q.headers) ? q.headers : []) { const kk = String(k).toLowerCase(); if (!LAN_DROP.has(kk) && !kk.startsWith('sec-') && /^[a-z0-9!#$%&'*+.^_`|~-]+$/.test(kk)) headers[kk] = String(v).slice(0, 2000); }
  let body; if (method !== 'GET' && method !== 'HEAD' && q.body) { body = Buffer.from(q.body); if (body.length > 20 * 1024 * 1024) throw new Error('Daten zu groß'); }
  const r = await fetch(u.href, { method, headers, body, redirect: 'manual', signal: AbortSignal.timeout(30000) });
  const buf = Buffer.from(await r.arrayBuffer()); if (buf.length > 20 * 1024 * 1024) throw new Error('Antwort zu groß');
  const outH = []; r.headers.forEach((v, k) => { if (!['set-cookie', 'content-encoding', 'content-length', 'transfer-encoding'].includes(k)) outH.push([k, v]); });
  return { status: r.status, statusText: r.statusText || '', headers: outH, body: [101, 204, 205, 304].includes(r.status) ? null : buf };
}
function setupSession() {
  ses = session.fromPartition(IS_PRIVATE ? 'private' : 'persist:main');
  ses.setUserAgent(app.userAgentFallback, ACCEPT_LANG);
  applySpell();
  const testIndex = !app.isPackaged && ARGV.find((a) => a.startsWith('--addon-index='));
  addons.init({ dir: path.join(IS_PRIVATE ? BASE_DIR : USER_DIR, 'addons'), version: app.getVersion(), indexUrl: testIndex ? testIndex.slice(14) : '', fetch: (u, o) => require('electron').net.fetch(u, o) });
  ses.protocol.handle(addons.SCHEME, addons.handle);
  setTimeout(autoUpdateAddons, 20000); setInterval(autoUpdateAddons, 6 * 3600 * 1000);
  try { ses.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'preload-page.js') }); } catch (e) { /* alte Version */ }

  const SILENT_OK = ['fullscreen', 'clipboard-sanitized-write', 'pointerLock', 'serial'];
  ses.setPermissionRequestHandler((_wc, permission, cb, details) => {
    useCtx(ctxOfWC(_wc));
    if (SILENT_OK.includes(permission)) { cb(true); return; }
    const kinds = permKinds(permission, details);
    if (!kinds.length) { cb(false); return; }
    askPermissions(hostOf((details && details.requestingUrl) || _wc.getURL()), kinds).then(cb).catch(() => cb(false));
  });
  ses.setPermissionCheckHandler((_wc, permission, origin, details) => {
    if (SILENT_OK.includes(permission)) return true;
    const p = (settings.perms || {})[hostOf(origin || (details && details.requestingUrl) || '')] || {};
    if (permission === 'media') { // Pruefung (z. B. Geraetenamen lesen): Typ steht in mediaType, nicht mediaTypes
      const mt = details && details.mediaType;
      const need = mt === 'audio' ? ['microphone'] : mt === 'video' ? ['camera'] : ['camera', 'microphone'];
      return need.some((k) => p[k] === 'allow');
    }
    const kinds = permKinds(permission, details || {});
    return kinds.length > 0 && kinds.every((k) => p[k] === 'allow');
  });

  // Web Serial (z. B. ESP32-Flasher): Auswahlliste der COM-Ports wie in Chrome. Die Auswahl ist die Freigabe; sie gilt bis zum Beenden.
  // Webseiten (http/https) duerfen fragen; Add-On-Seiten nur mit dem Recht "serial"
  const serialOrigin = (u) => {
    try {
      const p = new URL(u);
      if (/^https?:$/.test(p.protocol)) return true;
      if (p.protocol === addons.SCHEME + ':') { const mf = addons.manifest(p.hostname); return !!mf && mf.type === 'page' && addons.permsOf(mf).includes('serial') && grantedOf(p.hostname).includes('serial'); }
    } catch (e) { /* ungueltig */ }
    return false;
  };
  ses.setDevicePermissionHandler((d) => d.deviceType === 'serial' && serialOrigin(d.origin || ''));
  ses.on('select-serial-port', (event, portList, wc, callback) => {
    event.preventDefault();
    const from = (wc && wc.getURL()) || '';
    if (!serialOrigin(from)) { callback(''); return; }
    const mfA = from.startsWith(addons.SCHEME + ':') ? addons.manifest(hostOf(from)) : null;
    const host = mfA ? mfA.name : hostOf(from);
    const ports = (portList || []).slice(0, 12);
    const buttons = ports.map((p) => ({ label: ((p.displayName || 'Serielles Gerät') + (p.portName ? ' (' + p.portName + ')' : '')).slice(0, 80), style: 'ghost' }));
    buttons.push({ label: 'Abbrechen', style: 'link' });
    fancyDialog({ title: 'Serieller Anschluss', kicker: 'Serieller Anschluss', heading: (host || 'Diese Seite') + ' möchte sich mit einem seriellen Anschluss verbinden',
      text: ports.length ? 'Wähle das Gerät aus:' : 'Es wurde kein Gerät gefunden. Gerät anschließen und es noch einmal versuchen.',
      hint: 'Die Seite kann dann Daten mit dem Gerät austauschen.', buttons })
      .then((i) => callback(i >= 0 && i < ports.length ? ports[i].portId : '')).catch(() => callback(''));
  });

  ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, async (details, callback) => {
    try {
      let host;
      try { host = new URL(details.url).hostname; } catch (e) { callback({}); return; }
      if (details.resourceType === 'mainFrame') {
        if (settings.stripTracking !== false && details.method === 'GET' && !adsOffFor(details.url)) {
          const st = stripTrackingUrl(details.url);
          if (st) { const tt = tabOfWC(details.webContents); if (tt) tt.pageStripped = (tt.pageStripped || 0) + st.n; callback({ redirectURL: st.url }); return; }
        }
        let reason = unsafeReason(details.url);
        if (!reason && !allowedHosts.has(host.toLowerCase()) && !adsOffFor(details.url) && await blocker.isBlocked(host)) reason = 'blocked';
        if (reason && details.webContents) {
          const wc = details.webContents;
          callback({ cancel: true });
          const brand = reason === 'phish' ? phish.lookalike(host) : null;
          setImmediate(() => { try { wc.loadURL(pageUrl('warning.html', '?reason=' + reason + (brand ? '&brand=' + encodeURIComponent(brand) : '') + '&url=' + encodeURIComponent(details.url))); } catch (e) { /* egal */ } });
          return;
        }
        callback({}); return;
      }
      let topUrl = ''; try { topUrl = details.webContents ? details.webContents.getURL() : (details.referrer || ''); } catch (e) { /* egal */ }
      if (settings.blockOffHosts.length && adsOffFor(topUrl)) { callback({}); return; }
      if (filters.shouldBlock(details.url, details.resourceType, topUrl)) { blocker.state.total++; const bt = tabOfWC(details.webContents); if (bt) bt.pageBlocked = (bt.pageBlocked || 0) + 1; push(); callback({ cancel: true }); return; }
      if (await blocker.isBlocked(host)) { blocker.state.total++; const bt = tabOfWC(details.webContents); if (bt) bt.pageBlocked = (bt.pageBlocked || 0) + 1; push(); callback({ cancel: true }); return; }
    } catch (e) { /* durchlassen */ }
    callback({});
  });

  ses.webRequest.onBeforeSendHeaders({ urls: ['http://*/*', 'https://*/*'] }, (details, callback) => {
    const h = details.requestHeaders;
    // Wie Chrome: die drei Grundangaben bei jeder verschluesselten Verbindung
    let u = null; try { u = new URL(details.url); } catch (e) { /* egal */ }
    if (u && (u.protocol === 'https:' || u.hostname === 'localhost' || u.hostname === '127.0.0.1')) {
      for (const k of Object.keys(h)) if (/^sec-ch-ua(-mobile|-platform)?$/i.test(k)) delete h[k];
      h['sec-ch-ua'] = SEC_CH_UA; h['sec-ch-ua-mobile'] = '?0'; h['sec-ch-ua-platform'] = '"Windows"';
      // "Google Chrome" nur gegenueber Google-Seiten angeben (Anmeldung), passend zur Angabe im Skript dort
      if (/^([a-z0-9-]+\.)*(google\.(com|de|at|ch)|youtube\.com)$/.test(u.hostname)) h['sec-ch-ua'] = `"Chromium";v="${CHROME_MAJOR}", "Google Chrome";v="${CHROME_MAJOR}", "Not:A-Brand";v="8"`;
    }
    h['DNT'] = '1';
    h['Sec-GPC'] = '1';
    h['Sec-CH-Prefers-Color-Scheme'] = 'dark'; // Seiten (Google, GitHub ...) liefern gleich ihr dunkles Design
    callback({ requestHeaders: h });
  });

  ses.on('will-download', (_e, item, dwc) => {
    const ctxAtStart = ctxOfWC(dwc) || cur;
    let dir = settings.downloadDir;
    try { if (!dir || !fs.statSync(dir).isDirectory()) dir = app.getPath('downloads'); } catch (e) { dir = app.getPath('downloads'); }
    const name = uniqueName(dir, item.getFilename() || 'download');
    const full = path.join(dir, name);
    const ask = settings.askDownload;
    if (ask) item.setSaveDialogOptions({ defaultPath: full }); else item.setSavePath(full);
    const d = { id: Date.now() + '' + Math.floor(Math.random() * 1000), name, path: full, total: item.getTotalBytes(), received: 0, state: 'progressing', item };
    const sync = () => { const p = item.getSavePath(); if (p) { d.path = p; d.name = path.basename(p); } };
    downloads.unshift(d);
    if (ctxAtStart && ctxs.includes(ctxAtStart)) { useCtx(ctxAtStart); try { ctxAtStart.ui.webContents.send('dl-fly'); } catch (e) { /* egal */ } }
    item.on('updated', () => { sync(); d.received = item.getReceivedBytes(); d.total = item.getTotalBytes(); if (ctxAtStart && ctxs.includes(ctxAtStart)) useCtx(ctxAtStart); push(); });
    item.once('done', (_ev, state) => {
      sync(); d.state = state === 'completed' ? 'completed' : state === 'cancelled' ? 'cancelled' : 'failed'; d.received = item.getReceivedBytes(); d.item = null;
      if (ask && state === 'cancelled' && !d.received) { const i = downloads.indexOf(d); if (i >= 0) downloads.splice(i, 1); } // Speichern-Dialog abgebrochen
      push();
      if (d.state === 'completed') { dlFilesGet().push({ path: d.path, t: Date.now(), size: d.received }); dlFilesSave(); guardDownload(d, ctxAtStart); }
      if (ctxAtStart && ctxs.includes(ctxAtStart)) { useCtx(ctxAtStart); push(); }
    });
    push();
  });
}

function applySpell() {
  if (!ses) return;
  try {
    ses.setSpellCheckerEnabled(!!settings.spellcheck);
    const avail = ses.availableSpellCheckerLanguages;
    const langs = (settings.spellLangs || []).filter((l) => avail.includes(l));
    ses.setSpellCheckerLanguages(langs.length ? langs : ['de'].filter((l) => avail.includes(l)));
  } catch (e) { /* egal */ }
}

const pubDl = (d) => ({ id: d.id, name: d.name, total: d.total, received: d.received, state: d.state, warn: d.warn || null });

// ---- Download-Waechter: Dateianfang (echter Typ) gegen Endung und Namen pruefen
const EXT_SAFE = new Set('jpg jpeg png gif webp bmp ico svg pdf txt rtf csv doc docx xls xlsx ppt pptx odt ods mp3 mp4 wav avi mkv mov flac ogg webm m4a zip rar 7z'.split(' '));
const EXT_RUN = new Set('exe msi bat cmd com scr pif ps1 psm1 vbs vbe js jse wsf wsh hta jar lnk reg cpl dll apk'.split(' '));
function sniffType(buf) {
  const h = (n) => buf.slice(0, n).toString('hex');
  if (h(2) === '4d5a') return 'programm';
  if (h(4) === '7f454c46') return 'programm';
  if (h(4) === '4c000000') return 'verknuepfung';
  if (h(2) === '2321') return 'skript';
  if (h(4) === '25504446') return 'pdf';
  if (h(4) === '89504e47' || h(3) === 'ffd8ff' || h(3) === '474946') return 'bild';
  if (h(4) === '504b0304') return 'zip';
  return '';
}
async function checkDownload(file) {
  const name = path.basename(file);
  const ext = path.extname(name).slice(1).toLowerCase();
  let buf = Buffer.alloc(0);
  try { const fd = await fs.promises.open(file, 'r'); try { const r = await fd.read(Buffer.alloc(16), 0, 16, 0); buf = r.buffer.slice(0, r.bytesRead); } finally { await fd.close(); } } catch (e) { return null; }
  const real = sniffType(buf);
  if (/\.(jpe?g|png|gif|webp|pdf|docx?|xlsx?|pptx?|txt|mp3|mp4|zip|rar|7z)\.(exe|scr|bat|cmd|com|js|vbs|ps1|msi|lnk|hta|jar)$/i.test(name))
    return { level: 'danger', text: 'Doppelte Endung: Die Datei tarnt sich als harmlose Datei, ist aber ein Programm.' };
  if (EXT_SAFE.has(ext) && ['programm', 'verknuepfung', 'skript'].includes(real))
    return { level: 'danger', text: 'Die Datei heißt .' + ext + ', ist aber in Wahrheit ein ' + (real === 'programm' ? 'Programm' : real === 'skript' ? 'Skript' : 'Verknüpfung') + '.' };
  if (EXT_RUN.has(ext)) return { level: 'info', text: 'Ausführbare Datei (.' + ext + ') – nur starten, wenn du der Quelle vertraust.' };
  return null;
}
async function guardDownload(d, c) {
  try {
    const w = await checkDownload(d.path);
    if (!w) return;
    d.warn = w;
    useCtx(c && ctxs.includes(c) ? c : cur); push();
    if (w.level !== 'danger') return;
    const { response } = await dialog.showMessageBox(win && !win.isDestroyed() ? win : undefined, { type: 'warning', title: 'Download-Wächter', message: 'Diese Datei ist verdächtig: ' + d.name,
      detail: w.text + '\n\nEmpfehlung: Datei löschen.', buttons: ['Datei löschen', 'Behalten'], defaultId: 0, cancelId: 1 });
    if (response === 0) { try { await fs.promises.unlink(d.path); d.state = 'removed'; d.warn = { level: 'danger', text: 'Vom Download-Wächter gelöscht.' }; } catch (e) { /* egal */ } push(); }
  } catch (e) { /* egal */ }
}

async function cleanupCookies() {
  if (IS_PRIVATE || !settings.clearCookiesOnExit || !ses) return;
  const keep = (settings.keepCookieHosts || []).map((h) => h.toLowerCase());
  try {
    const all = await ses.cookies.get({});
    for (const c of all) {
      const dom = String(c.domain || '').replace(/^\./, '').toLowerCase();
      if (keep.some((h) => dom === h || dom.endsWith('.' + h) || h.endsWith('.' + dom))) continue;
      await ses.cookies.remove((c.secure ? 'https' : 'http') + '://' + dom + (c.path || '/'), c.name).catch(() => {});
    }
    await ses.flushStorageData();
  } catch (e) { /* egal */ }
}

// ------------------------------------------------------------------ Update-Pruefung
const newer = (a, b) => {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((x[i] || 0) > (y[i] || 0)) return true; if ((x[i] || 0) < (y[i] || 0)) return false; }
  return false;
};
// ------------------------------------------------------------------ Uebersetzen (ueber Google Translate in neuem Tab)
const TR_LANGS = { de: 'Deutsch', en: 'Englisch', fr: 'Französisch', es: 'Spanisch', it: 'Italienisch', nl: 'Niederländisch', pl: 'Polnisch', pt: 'Portugiesisch', tr: 'Türkisch', ru: 'Russisch', ja: 'Japanisch', zh: 'Chinesisch' };
const trLang = () => (TR_LANGS[settings.translateTo] ? settings.translateTo : 'de');
const translatePageUrl = (u) => `https://translate.google.com/translate?sl=auto&tl=${trLang()}&u=${encodeURIComponent(u)}`;
const translateTextUrl = (t) => `https://translate.google.com/?sl=auto&tl=${trLang()}&text=${encodeURIComponent(String(t).slice(0, 4000))}&op=translate`;
function translateActivePage() {
  const a = activeTab(); const w = wcOf(a);
  const u = w ? w.getURL() : '';
  if (/^https?:/.test(u)) createTab(translatePageUrl(u), true);
  else dialog.showMessageBox(win, { type: 'info', message: 'Diese Seite lässt sich nicht übersetzen.', detail: 'Nur normale Webseiten (http/https) können übersetzt werden.', buttons: ['OK'] });
}

// ------------------------------------------------------------------ Fehlerbericht (lokal, wird nicht gesendet)
const LOG_FILE = path.join(USER_DIR, 'errors.log');
function logError(kind, err) {
  try {
    const msg = err && (err.stack || err.message) ? (err.stack || err.message) : String(err);
    fs.appendFileSync(LOG_FILE, `[${new Date().toISOString()}] ${kind}: ${String(msg).slice(0, 2000)}\n`);
    const st = fs.statSync(LOG_FILE);
    if (st.size > 300000) fs.writeFileSync(LOG_FILE, fs.readFileSync(LOG_FILE, 'utf8').slice(-150000)); // Log klein halten
  } catch (e) { /* egal */ }
}
process.on('uncaughtException', (e) => logError('Fehler im Hauptprozess', e));
process.on('unhandledRejection', (e) => logError('Unbehandelter Fehler', e));
app.on('render-process-gone', (_e, wc, d) => logError('Seite abgestürzt', `${d.reason} (Code ${d.exitCode})`));
app.on('child-process-gone', (_e, d) => logError('Hilfsprozess beendet', `${d.type}: ${d.reason} (Code ${d.exitCode})`));
function buildReport() {
  let log = '(noch keine Fehler aufgezeichnet)';
  try { const t = fs.readFileSync(LOG_FILE, 'utf8').trim().split('\n'); if (t.length && t[0]) log = t.slice(-80).join('\n'); } catch (e) { /* kein Log */ }
  const lines = [
    'Fehlerbericht – Raphtor', `Erstellt: ${new Date().toLocaleString('de-DE')}`, '',
    `Version: ${app.getVersion()}`, `Electron: ${process.versions.electron}  Chromium: ${process.versions.chrome}  Node: ${process.versions.node}`,
    `System: ${os.type()} ${os.release()} ${os.arch()}  RAM: ${Math.round(os.totalmem() / 1048576)} MB (frei ${Math.round(os.freemem() / 1048576)} MB)`,
    `Profil: ${IS_PRIVATE ? 'privat' : (PROFILE || 'Standard')}  Offene Tabs: ${tabs.length}`,
    `Einstellungen: Werbeblocker=${settings.blockProvider}/${settings.blockEnabled ? 'an' : 'aus'}, Rechtschreibung=${settings.spellcheck}, Ruhemodus=${settings.sleepMinutes} min, Auto-Update=${settings.autoUpdate}`,
    `Update-Status: ${upd.state}${upd.error ? ' – ' + upd.error : ''}`, '',
    'Letzte Fehler:', log, '',
    '(Dieser Bericht enthält keine Webadressen, Passwörter oder Verlauf.)',
  ];
  return lines.join('\n');
}
async function createErrorReport() {
  const text = buildReport();
  const def =path.join(app.getPath('desktop'), `Raphtor-Fehlerbericht-${new Date().toISOString().slice(0, 10)}.txt`);
  const r = await dialog.showSaveDialog(win, { title: 'Fehlerbericht speichern', defaultPath: def, filters: [{ name: 'Textdatei', extensions: ['txt'] }] });
  if (r.canceled || !r.filePath) return;
  try { fs.writeFileSync(r.filePath, text, 'utf8'); shell.showItemInFolder(r.filePath); }
  catch (e) { dialog.showMessageBox(win, { type: 'error', message: 'Bericht konnte nicht gespeichert werden.', detail: String(e.message || e), buttons: ['OK'] }); }
}

const REPO = 'RapHuhn2000/raphtor';
const upd = { state: 'idle', version: '', notes: '', assetUrl: '', size: 0, received: 0, file: '', error: '' };
const okAsset = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && /(^|\.)(github\.com|githubusercontent\.com)$/.test(x.hostname); } catch (e) { return false; } };
async function fetchLatest() {
  // 1. GitHub-Release (erkennt hochgeladene Updates automatisch), 2. version.json als Rückfall
  try {
    const r = await fetch('https://api.github.com/repos/' + REPO + '/releases/latest', { cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } });
    if (r.ok) {
      const j = await r.json();
      const assets = (j.assets || []).filter((x) => /\.exe$/i.test(x.name));
      const as = assets.find((x) => /setup/i.test(x.name)) || assets[0];
      const version = String(j.tag_name || '').replace(/^v/i, '');
      if (version) return { version, notes: String(j.body || ''), assetUrl: as ? as.browser_download_url : '', size: as ? as.size : 0, page: j.html_url };
    }
  } catch (e) { /* Rückfall */ }
  const r = await fetch(settings.updateUrl, { cache: 'no-store' });
  const j = await r.json();
  if (!j || !j.version) throw new Error('Keine Versionsangabe gefunden');
  return { version: String(j.version), notes: String(j.notes || ''), assetUrl: /\.exe$/i.test(j.installer || '') ? j.installer : '', size: 0, page: j.url };
}
async function checkUpdate(manual) {
  if (upd.state === 'checking' || upd.state === 'downloading') return;
  if (upd.state === 'ready' && upd.file && fs.existsSync(upd.file)) { if (manual) askInstall(); return; } // schon geladen
  const prev = upd.state;
  upd.state = 'checking'; upd.error = '';
  try {
    const j = await fetchLatest();
    if (newer(j.version, app.getVersion())) {
      Object.assign(upd, { state: 'available', version: j.version, notes: j.notes, assetUrl: j.assetUrl, size: j.size, page: j.page, received: 0 });
      if (settings.autoUpdate && okAsset(j.assetUrl)) { startUpdateDownload(true); return; } // leise im Hintergrund laden, danach fragen
      const response = await fancyDialog({ title: 'Update verfügbar', kicker: 'Update verfügbar', heading: `Version ${j.version}`, text: `Du hast Version ${app.getVersion()}.`,
        notes: String(j.notes || '').slice(0, 800), hint: 'Den Fortschritt siehst du unter Einstellungen → Updates.',
        buttons: [{ label: 'Jetzt herunterladen', style: 'primary' }, { label: 'Später', style: 'link' }] });
      if (response === 0) startUpdateDownload(true);
    } else {
      upd.state = 'current';
      if (manual) dialog.showMessageBox(win, { type: 'info', message: 'Du hast die aktuelle Version.', detail: 'Version ' + app.getVersion(), buttons: ['OK'] });
    }
  } catch (e) {
    upd.state = prev === 'ready' ? 'ready' : 'error'; upd.error = String(e.message || e);
    if (manual) dialog.showMessageBox(win, { type: 'error', message: 'Update-Prüfung fehlgeschlagen.', detail: upd.error, buttons: ['OK'] });
  }
}
async function startUpdateDownload(askWhenReady) {
  if (upd.state === 'downloading') return;
  if (!okAsset(upd.assetUrl)) { if (upd.page && /^https?:\/\//.test(upd.page)) shell.openExternal(upd.page); return; }
  upd.state = 'downloading'; upd.received = 0; upd.error = '';
  const file = path.join(os.tmpdir(), 'Raphtor-Setup-' + upd.version.replace(/[^\w.-]/g, '') + '.exe');
  try {
    const r = await fetch(upd.assetUrl);
    if (!r.ok || !r.body) throw new Error('Download fehlgeschlagen (HTTP ' + r.status + ')');
    upd.size = Number(r.headers.get('content-length')) || upd.size;
    const out = fs.createWriteStream(file);
    const reader = r.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!out.write(Buffer.from(value))) await new Promise((res) => out.once('drain', res));
      upd.received += value.length;
    }
    await new Promise((res, rej) => { out.on('error', rej); out.end(res); });
    if (upd.size && upd.received !== upd.size) throw new Error('Datei unvollständig');
    upd.file = file; upd.state = 'ready';
  } catch (e) {
    upd.state = 'error'; upd.error = String(e.message || e);
    try { fs.unlinkSync(file); } catch (er) { /* egal */ }
    return;
  }
  if (askWhenReady && win && !win.isDestroyed()) askInstall();
}
// Eigenes dunkles Dialogfenster (statt Windows-Standarddialog). opts: {title, kicker, heading, text, notes, hint, buttons:[{label, style}]}; Ergebnis: Nummer des Knopfs, -1 beim Schliessen
const dlgOpts = new Map();
ipcMain.handle('dlg:get', (e) => dlgOpts.get(e.sender.id) || {});
function fancyDialog(opts) {
  return new Promise((resolve) => {
    let done = false;
    const w = new BrowserWindow({ width: 460, height: 420, show: false, title: opts.title || 'Raphtor', backgroundColor: '#16161c', resizable: false, minimizable: false, maximizable: false,
      autoHideMenuBar: true, alwaysOnTop: true, icon: path.join(__dirname, 'icon.png'),
      titleBarStyle: 'hidden', titleBarOverlay: { color: '#16161c', symbolColor: '#ececf4', height: 34 },
      webPreferences: { preload: path.join(__dirname, 'preload-dialog.js'), contextIsolation: true, sandbox: true } });
    w.removeMenu();
    const id = w.webContents.id;
    const onChoose = (e, i) => { if (e.sender.id === id) finish(Number.isInteger(i) ? i : -1); };
    const onSize = (e, h) => { if (e.sender.id === id && Number.isFinite(h) && !w.isDestroyed()) { w.setContentSize(460, Math.min(Math.max(Math.round(h), 200), 640)); w.center(); w.show(); } };
    function finish(v) {
      if (done) return; done = true;
      ipcMain.removeListener('dlg:choose', onChoose); ipcMain.removeListener('dlg:size', onSize); dlgOpts.delete(id);
      resolve(v); if (!w.isDestroyed()) w.close();
    }
    dlgOpts.set(id, opts);
    ipcMain.on('dlg:choose', onChoose); ipcMain.on('dlg:size', onSize);
    w.on('closed', () => finish(-1));
    w.loadFile(path.join(__dirname, 'dialog', 'dialog.html'));
    setTimeout(() => { if (!done && !w.isDestroyed() && !w.isVisible()) w.show(); }, 3000);
  });
}
// Fragt nach dem Hintergrund-Download: sofort installieren, beim Beenden installieren oder spaeter
async function askInstall() {
  const response = await fancyDialog({ title: 'Update bereit', kicker: 'Update bereit', heading: `Version ${upd.version}`, text: 'Ist heruntergeladen und kann installiert werden.',
    notes: String(upd.notes || '').slice(0, 800), hint: 'Beim Installieren wird der Browser kurz geschlossen. Deine Tabs bleiben erhalten.',
    buttons: [{ label: 'Jetzt installieren', style: 'primary' }, { label: 'Beim Beenden installieren', style: 'ghost' }, { label: 'Später', style: 'link' }] });
  if (response === 0) installUpdate(); else if (response === 1) upd.installOnQuit = true;
}
function installUpdate() {
  if (upd.state !== 'ready' || !fs.existsSync(upd.file)) return false;
  upd.installOnQuit = false;
  // --auto: der Installer startet die Installation gleich (Fenster mit Fortschritt), ohne extra Klick
  try { spawn(upd.file, ['--auto'], { detached: true, stdio: 'ignore' }).unref(); app.quit(); }
  catch (e) { shell.openPath(upd.file).then(() => app.quit()); }
  return true;
}
// "Beim Beenden installieren": Installer startet, sobald der Browser zu ist
app.on('will-quit', () => {
  if (upd.installOnQuit && upd.state === 'ready' && upd.file && fs.existsSync(upd.file)) {
    upd.installOnQuit = false;
    try { spawn(upd.file, ['--auto'], { detached: true, stdio: 'ignore' }).unref(); } catch (e) { /* egal */ }
  }
});

// ------------------------------------------------------------------ Profile / privates Fenster
function spawnSelf(args) {
  const a = app.isPackaged ? args : [app.getAppPath(), ...args];
  spawn(process.execPath, a, { detached: true, stdio: 'ignore' }).unref();
}
function listProfiles() {
  try { return fs.readdirSync(path.join(BASE_DIR, 'Profiles'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name); } catch (e) { return []; }
}
function openPrompt() {
  const w = new BrowserWindow({ width: 400, height: 220, title: 'Neues Profil', icon: ICON, backgroundColor: '#16161c', resizable: false, minimizable: false, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload-settings.js'), contextIsolation: true, sandbox: true } });
  w.removeMenu();
  w.loadFile(path.join(__dirname, 'settings', 'prompt.html'));
}

// ------------------------------------------------------------------ Menues
function wcActive() { return wcOf(activeTab()); }
function zoom(d) { const w = wcActive(); if (w) w.setZoomLevel(d === 0 ? 0 : w.getZoomLevel() + d); }
// Berechtigungen pro Seite (Kamera, Mikrofon, Standort, Benachrichtigungen): fragen, merken, im Menue aenderbar
const PERM_LABELS = { camera: 'Kamera', microphone: 'Mikrofon', geolocation: 'Standort', notifications: 'Benachrichtigungen', lan: 'Geräte in deinem Heimnetz' };
function permKinds(permission, details) {
  if (permission === 'media') {
    const mt = (details && details.mediaTypes) || [];
    const k = [];
    if (mt.includes('video')) k.push('camera');
    if (mt.includes('audio')) k.push('microphone');
    return k;
  }
  return PERM_LABELS[permission] ? [permission] : [];
}
const permPending = new Map();
function askPermissions(host, kinds) {
  if (!host) return Promise.resolve(false);
  const saved = (settings.perms || {})[host] || {};
  if (kinds.some((k) => saved[k] === 'block')) return Promise.resolve(false);
  if (kinds.every((k) => saved[k] === 'allow')) return Promise.resolve(true);
  const key = host + '|' + kinds.join(',');
  if (permPending.has(key)) return permPending.get(key);
  const what = kinds.map((k) => PERM_LABELS[k]).join(' und ');
  const pr = themedBox(win, {
    title: 'Berechtigung', message: `${host} möchte auf ${what} zugreifen.`,
    buttons: ['Erlauben', 'Blockieren'], defaultId: 1, cancelId: 1,
    checkboxLabel: 'Entscheidung für diese Seite merken', checkboxChecked: !IS_PRIVATE,
  }).then((r) => {
    const ok = r.response === 0;
    if (r.checkboxChecked && !IS_PRIVATE) {
      settings.perms = settings.perms || {};
      settings.perms[host] = { ...(settings.perms[host] || {}) };
      for (const k of kinds) settings.perms[host][k] = ok ? 'allow' : 'block';
      saveSettings();
    }
    return ok;
  }).finally(() => permPending.delete(key));
  permPending.set(key, pr);
  return pr;
}
function setPerm(host, kind, val) {
  settings.perms = settings.perms || {};
  const p = { ...(settings.perms[host] || {}) };
  if (val) p[kind] = val; else delete p[kind];
  if (Object.keys(p).length) settings.perms[host] = p; else delete settings.perms[host];
  saveSettings();
}
// Kamera-/Mikrofon-Quelle: Geraeteliste aus dem UI-Fenster lesen, Wahl in settings.devices, Seiten uebernehmen sie per preload-page.js
let devCache = [];
function refreshDevices() {
  if (!ui || ui.webContents.isDestroyed()) return Promise.resolve();
  return ui.webContents.executeJavaScript(`navigator.mediaDevices.enumerateDevices().then(d=>d.filter(x=>x.kind==='audioinput'||x.kind==='videoinput').map(x=>({kind:x.kind,label:x.label,id:x.deviceId})))`)
    .then((l) => { devCache = Array.isArray(l) ? l : []; }).catch(() => {});
}
const DEV_KIND = { camera: 'videoinput', microphone: 'audioinput' };
const pickDevice = (dk, label) => () => { settings.devices = { ...(settings.devices || {}) }; if (label) settings.devices[dk] = label; else delete settings.devices[dk]; saveSettings(); };
function deviceItems(kind) {
  const dk = DEV_KIND[kind]; if (!dk) return [];
  const cur = (settings.devices || {})[dk] || '';
  const list = devCache.filter((d) => d.kind === dk && d.id !== 'default' && d.id !== 'communications');
  return [{ type: 'separator' }, { label: 'Quelle (gilt nach dem Neuladen der Seite)', enabled: false },
    { label: 'Standardgerät des Systems', type: 'radio', keepOpen: true, checked: !cur || !list.some((d) => d.label === cur), click: pickDevice(dk, '') },
    ...list.map((d) => ({ label: d.label || 'Unbenanntes Gerät', type: 'radio', keepOpen: true, checked: d.label === cur, click: pickDevice(dk, d.label) }))];
}
function permMenu(host) {
  const p = (settings.perms || {})[host] || {};
  const items = Object.keys(PERM_LABELS).map((k) => ({
    label: PERM_LABELS[k] + (DEV_KIND[k] ? ' / Quelle' : ''), enabled: !!host && !IS_PRIVATE,
    submenu: [['', 'Fragen'], ['allow', 'Erlauben'], ['block', 'Blockieren']].map(([v, l]) => ({
      label: l, type: 'radio', keepOpen: true, checked: (p[k] || '') === v, click: () => setPerm(host, k, v),
    })).concat(deviceItems(k)),
  }));
  // Quelle auch ohne Seiten-Berechtigung waehlbar (z. B. im privaten Fenster)
  items.forEach((it, i) => { const k = Object.keys(PERM_LABELS)[i]; if (DEV_KIND[k] && IS_PRIVATE) { it.enabled = true; it.submenu = deviceItems(k).slice(1); } });
  items.push({ type: 'separator' }, { label: 'Alle für diese Seite zurücksetzen', keepOpen: true, enabled: !!host && !!settings.perms && !!settings.perms[host], click: () => { delete settings.perms[host]; saveSettings(); } });
  return items;
}
function activeHost() { const a = activeTab(); try { return a ? new URL(a.url).hostname : ''; } catch (e) { return ''; } }

// ---- Eigenes Hauptmenue (im Browserfenster gezeichnet, damit es bei Berechtigungen/Quellen offen bleiben kann)
let appMenuOpen = false;
let appMenuMap = new Map();
const ACCEL_DE = { CmdOrCtrl: 'Strg', Ctrl: 'Strg', Shift: 'Umschalt', Alt: 'Alt' };
function menuModel(items, path) {
  return items.map((it, i) => {
    if (it.type === 'separator') return { t: 'sep' };
    const id = path + i;
    const m = { id, t: it.submenu ? 'sub' : (it.type || 'item'), label: it.label || '', enabled: it.enabled !== false, checked: !!it.checked, keep: !!it.keepOpen,
      accel: it.accelerator ? String(it.accelerator).split('+').map((x) => ACCEL_DE[x] || x).join('+') : '' };
    if (it.submenu) m.items = menuModel(it.submenu, id + '.'); else appMenuMap.set(id, it);
    return m;
  });
}
function appMenuPayload() { appMenuMap = new Map(); return menuModel(appMenuTemplate(), ''); }
async function openAppMenu() {
  if (!ui || ui.webContents.isDestroyed()) return;
  if (appMenuOpen) { closeAppMenu(); return; }
  await Promise.race([refreshDevices(), new Promise((r) => setTimeout(r, 400))]);
  appMenuOpen = true;
  ui.setBackgroundColor('#00000000'); // Seite bleibt hinter dem Menue sichtbar
  try { win.contentView.addChildView(ui); } catch (e) { /* egal */ }
  layout();
  ui.webContents.send('menu-show', appMenuPayload());
  ui.webContents.focus();
}
function closeAppMenu() {
  if (!appMenuOpen) return;
  appMenuOpen = false;
  if (ui && !ui.webContents.isDestroyed()) { ui.setBackgroundColor(IS_PRIVATE ? '#1d1030' : '#101014'); ui.webContents.send('menu-hide'); }
  layout();
}
function appMenuTemplate() {
  const host = activeHost();
  const keep = (settings.keepCookieHosts || []).includes(host);
  const profiles = listProfiles();
  return [
    { label: 'Neuer Tab', accelerator: 'CmdOrCtrl+T', click: () => createTab() },
    { label: 'Neues Fenster', accelerator: 'CmdOrCtrl+N', click: () => newWindow() },
    { label: 'Neues privates Fenster', accelerator: 'CmdOrCtrl+Shift+N', click: () => spawnSelf(['--private']) },
    { label: PROFILE ? `Profil: ${PROFILE}` : 'Profile', submenu: [
      { label: 'Standardprofil', type: 'radio', checked: !PROFILE, click: () => { if (PROFILE) spawnSelf([]); } },
      ...profiles.map((p) => ({ label: p, type: 'radio', checked: p === PROFILE, click: () => { if (p !== PROFILE) spawnSelf(['--profile=' + p]); } })),
      { type: 'separator' }, { label: 'Neues Profil …', click: openPrompt },
    ] },
    { type: 'separator' },
    { label: 'Neue Kachel anlegen …', enabled: !IS_PRIVATE, click: addTile },
    { label: 'Lesezeichen', click: () => openInternal('bookmarks.html') },
    { label: 'Lesezeichenleiste anzeigen', type: 'checkbox', accelerator: 'CmdOrCtrl+Shift+B', checked: settings.showBookmarksBar, click: toggleBar },
    { label: 'Verlauf', accelerator: 'CmdOrCtrl+H', click: () => openInternal('history.html') },
    { label: 'Downloads', accelerator: 'CmdOrCtrl+J', click: () => openInternal('downloads.html') },
    { label: 'Passwortmanager', accelerator: 'CmdOrCtrl+Shift+P', click: openPasswordManager },
    { label: 'Add-Ons', click: () => openInternal('addons.html') },
    { type: 'separator' },
    { label: 'Auf der Seite suchen', accelerator: 'CmdOrCtrl+F', click: openFind },
    { label: 'Cookies dieser Seite beim Beenden behalten', type: 'checkbox', checked: keep, enabled: !!host && !IS_PRIVATE, click: (mi) => {
      const set = new Set(settings.keepCookieHosts || []); if (mi.checked) set.add(host); else set.delete(host);
      settings.keepCookieHosts = [...set]; saveSettings();
    } },
    { label: host ? `Berechtigungen von ${host}` : 'Berechtigungen dieser Seite', submenu: permMenu(host), enabled: !!host },
    { label: 'Zoom', submenu: [{ label: 'Vergrößern', click: () => zoom(0.5) }, { label: 'Verkleinern', click: () => zoom(-0.5) }, { label: 'Zurücksetzen', click: () => zoom(0) }] },
    { type: 'separator' },
    { label: 'Einstellungen …', click: openSettingsWindow },
    { label: upd.state === 'ready' ? `Update ${upd.version} installieren …` : 'Nach Updates suchen', click: () => (upd.state === 'ready' ? askInstall() : checkUpdate(true)) },
    { label: 'Seite übersetzen', click: translateActivePage },
    ...(((activeTab() || {}).isPdf) ? [{ label: 'PDF bearbeiten', click: () => openPdfEditor(activeTab()) }] : []),
    { label: 'Fehlerbericht erstellen …', click: createErrorReport },
    { type: 'separator' },
    { label: 'Verknüpfung zu dieser Seite auf dem Desktop', click: () => makeShortcut('desktop') },
    { type: 'separator' },
    { label: 'Beenden', click: () => app.quit() },
  ];
}
// Neue Kachel auf der Startseite: von einer Webseite aus mit deren Name und Adresse vorausgefuellt
function addTile() {
  const act = wcActive();
  const url = act ? act.getURL() : '';
  const web = /^https?:/i.test(url);
  const call = 'window.__addTile && window.__addTile(' + JSON.stringify(web ? act.getTitle().slice(0, 60) : '') + ',' + JSON.stringify(web ? url : '') + ')';
  const show = (wc) => { wc.focus(); wc.executeJavaScript(call).catch(() => {}); };
  if (act && url && isStartUrl(url) && !act.isLoading()) { show(act); return; }
  const wc = wcOf(createTab());
  if (wc) wc.once('did-finish-load', () => show(wc));
}
function toggleBar() { settings.showBookmarksBar = !settings.showBookmarksBar; saveSettings(); layout(); push(); }

function buildTabMenu(tab) {
  const wc = wcOf(tab);
  return Menu.buildFromTemplate([
    { label: 'Neuer Tab', click: () => createTab() },
    { type: 'separator' },
    { label: tab.pinned ? 'Tab lösen' : 'Tab anheften', click: () => setPinned(tab, !tab.pinned) },
    { label: tab.muted ? 'Ton einschalten' : 'Tab stummschalten', click: () => { tab.muted = !tab.muted; if (wc) wc.setAudioMuted(tab.muted); push(); } },
    { label: 'Gruppe', submenu: [
      { label: 'Keine', type: 'radio', checked: !tab.group, click: () => setGroup(tab, null) },
      ...Object.entries(GROUPS).map(([k, v]) => ({ label: v, type: 'radio', checked: tab.group === k, click: () => setGroup(tab, k) })),
    ] },
    { label: 'Tab duplizieren', click: () => createTab(tab.url, true) },
    { label: 'Tab neu laden', enabled: !!wc, click: () => wc && wc.reload() },
    { type: 'separator' },
    { label: 'Tab schließen', click: () => closeTab(tab.id) },
    { label: 'Andere Tabs schließen', click: () => tabs.filter((t) => t.id !== tab.id && !t.pinned).forEach((t) => closeTab(t.id)) },
  ]);
}

function buildMenu() {
  const tpl = [{
    label: 'Browser', submenu: [
      { label: 'Neuer Tab', accelerator: 'CmdOrCtrl+T', click: () => createTab() },
      { label: 'Neues Fenster', accelerator: 'CmdOrCtrl+N', click: () => newWindow() },
      { label: 'Neues privates Fenster', accelerator: 'CmdOrCtrl+Shift+N', click: () => spawnSelf(['--private']) },
      { label: 'Tab schließen', accelerator: 'CmdOrCtrl+W', click: () => closeTab(activeId) },
      { label: 'Geschlossenen Tab öffnen', accelerator: 'CmdOrCtrl+Shift+T', click: () => { const u = closedStack.pop(); if (u) createTab(u, true); } },
      { label: 'Passwortmanager', accelerator: 'CmdOrCtrl+Shift+P', click: openPasswordManager },
      { label: 'Auf der Seite suchen', accelerator: 'CmdOrCtrl+F', click: openFind },
      { label: 'Lesezeichen setzen', accelerator: 'CmdOrCtrl+D', click: toggleBookmark },
      { label: 'Lesezeichenleiste', accelerator: 'CmdOrCtrl+Shift+B', click: toggleBar },
      { label: 'Verlauf', accelerator: 'CmdOrCtrl+H', click: () => openInternal('history.html') },
      { label: 'Downloads', accelerator: 'CmdOrCtrl+J', click: () => openInternal('downloads.html') },
      { label: 'Adressleiste', accelerator: 'CmdOrCtrl+L', click: () => ui.webContents.send('focus-address') },
      { label: 'Adressleiste (F6)', accelerator: 'F6', click: () => ui.webContents.send('focus-address') },
      { label: 'Neu laden', accelerator: 'CmdOrCtrl+R', click: () => wcActive() && wcActive().reload() },
      { label: 'Neu laden (F5)', accelerator: 'F5', click: () => wcActive() && wcActive().reload() },
      { label: 'Ohne Cache neu laden', accelerator: 'CmdOrCtrl+Shift+R', click: () => wcActive() && wcActive().reloadIgnoringCache() },
      { label: 'Zurück', accelerator: 'Alt+Left', click: () => { const w = wcActive(); if (w && navState(w).back) w.navigationHistory.goBack(); } },
      { label: 'Vor', accelerator: 'Alt+Right', click: () => { const w = wcActive(); if (w && navState(w).fwd) w.navigationHistory.goForward(); } },
      { label: 'Nächster Tab', accelerator: 'CmdOrCtrl+Tab', click: () => cycleTab(1) },
      { label: 'Vorheriger Tab', accelerator: 'CmdOrCtrl+Shift+Tab', click: () => cycleTab(-1) },
      { label: 'Vergrößern', accelerator: 'CmdOrCtrl+=', click: () => zoom(0.5) },
      { label: 'Vergrößern (Plus)', accelerator: 'CmdOrCtrl+Plus', click: () => zoom(0.5) },
      { label: 'Verkleinern', accelerator: 'CmdOrCtrl+-', click: () => zoom(-0.5) },
      { label: 'Zoom zurücksetzen', accelerator: 'CmdOrCtrl+0', click: () => zoom(0) },
      { label: 'Entwicklertools', accelerator: 'F12', click: () => wcActive() && wcActive().toggleDevTools() },
      { label: 'Vollbild', accelerator: 'F11', click: () => { win.setFullScreen(!win.isFullScreen()); } },
    ],
  }];
  // Tastenkuerzel wirken auf das Fenster, das gerade im Vordergrund ist
  const wrap = (items) => items.forEach((it) => {
    if (it.submenu) wrap(it.submenu);
    if (it.click) { const f = it.click; it.click = (...a) => { useCtx(focusedCtx()); return f(...a); }; }
  });
  wrap(tpl);
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}

// ------------------------------------------------------------------ Add-Ons
// Code in einer unsichtbaren Seite ausfuehren (um deren localStorage zu lesen oder zu schreiben)
async function inHiddenPage(url, js) {
  const view = new WebContentsView({ webPreferences: viewPrefs() });
  try {
    await view.webContents.loadURL(url);
    return await view.webContents.executeJavaScript(js);
  } finally { try { view.webContents.close(); } catch (e) { /* schon zu */ } }
}
// Daten eines Add-Ons: ueber seine manifest.json, dort laeuft kein Skript, das sie ueberschreiben koennte
const addonData = (id) => `${addons.SCHEME}://${id}/manifest.json`;
// Bisherige Kacheln der eingebauten Startseite (fuer Start-Add-On und Sicherung)
async function readStartTiles() {
  try { return JSON.parse(await inHiddenPage(START_URL, "localStorage.getItem('dial')")) || []; } catch (e) { return []; }
}
// Offene Startseiten-Tabs auf die neue Startseite umstellen
function reloadStartTabs() {
  for (const c of ctxs) for (const t of c.tabs) {
    if (!isStartUrl(t.url)) continue;
    const wc = wcOf(t);
    if (wc) wc.loadURL(homeUrl()); else t.url = homeUrl();
  }
}
async function activateAddon(id) {
  if (id && !addons.manifest(id)) return { error: 'Add-On ist nicht installiert' };
  if (id) addons.writeSeed(id, { tiles: await readStartTiles() });
  settings.newtabAddon = id; saveSettings(); reloadStartTabs();
  return true;
}
// Add-Ons still aktualisieren (nur wenn kein neues Recht noetig ist; sonst fragt die Add-On-Seite beim manuellen Aktualisieren)
let addonUpdating = false;
async function autoUpdateAddons() {
  if (IS_PRIVATE || settings.addonAutoUpdate === false || addonUpdating) return;
  addonUpdating = true;
  try {
    let changed = false;
    for (const a of await addons.catalog()) {
      const cur = addons.manifest(a.id);
      if (!cur || a.needsUpdate || !addons.newer(a.version, cur.version)) continue;
      if (!addons.permsOf(a).every((p) => grantedOf(a.id).includes(p))) continue;
      try { await addons.install(a.id); changed = true; if (settings.newtabAddon === a.id) reloadStartTabs(); } catch (e) { /* naechstes Mal */ }
    }
    if (changed) scriptCache = null;
  } catch (e) { /* offline */ } finally { addonUpdating = false; }
}
// Seiten-Skripte (Add-Ons vom Typ "pagescript"): Liste der eingeschalteten, gilt fuer neu geladene Seiten
const scriptOn = (id) => (settings.addonScripts || []).includes(id);
function setScript(id, on) {
  const s = new Set(settings.addonScripts || []); if (on) s.add(id); else s.delete(id);
  settings.addonScripts = [...s]; saveSettings(); scriptCache = null;
}
const grantPerms = (id, perms) => { settings.addonPerms = { ...(settings.addonPerms || {}), [id]: perms }; saveSettings(); };
const grantedOf = (id) => { const g = (settings.addonPerms || {})[id]; return Array.isArray(g) ? g : addons.permsOf(addons.manifest(id)); };
let scriptCache = null;
async function addonCall(name, id) {
  if (name === 'addons:list') {
    const have = addons.installed();
    let list = [], error = '';
    try { list = await addons.catalog(); } catch (e) { error = 'Das Add-On-Verzeichnis ist gerade nicht erreichbar.'; }
    const items = list.map((a) => {
      const m = have.find((x) => x.id === a.id);
      return { id: a.id, name: a.name, version: a.version, author: a.author, description: a.description, minVersion: a.minVersion, needsUpdate: a.needsUpdate,
        type: a.type, category: a.category || (m && m.category) || '', hasHelp: !!m && !!addons.helpOf(a.id), hasOptions: !!m && !!addons.optionsUrl(a.id), rights: addons.permsOf(a).map((p) => addons.PERMS[p]), installed: !!m, update: !!m && !a.needsUpdate && addons.newer(a.version, m.version), active: a.type === 'pagescript' ? scriptOn(a.id) : settings.newtabAddon === a.id };
    });
    for (const m of have) if (!items.some((x) => x.id === m.id)) items.push({ id: m.id, name: m.name, version: m.version, author: m.author || '', description: m.description || '', type: m.type, category: m.category || '', hasHelp: !!addons.helpOf(m.id), hasOptions: !!addons.optionsUrl(m.id), rights: addons.permsOf(m).map((p) => addons.PERMS[p]), installed: true, active: m.type === 'pagescript' ? scriptOn(m.id) : settings.newtabAddon === m.id });
    return { items, error, isPrivate: IS_PRIVATE };
  }
  if (IS_PRIVATE) return { error: 'Im privaten Fenster nicht möglich' };
  if (name === 'addons:script') { const mf = addons.manifest(id); if (!mf || mf.type !== 'pagescript') return { error: 'Add-On ist nicht installiert' }; setScript(id, !scriptOn(id)); return true; }
  if (name === 'addons:help') { const h = addons.helpOf(id); return h ? { help: h } : { error: 'Keine Anleitung vorhanden' }; }
  if (name === 'addons:options') { const u = addons.optionsUrl(id); if (!u) return { error: 'Dieses Add-On hat keine Einstellungen' }; createTab(u, true); return true; }
  if (name === 'addons:open') { const u = addons.pageUrl(id); if (!u || (addons.manifest(id) || {}).type !== 'page') return { error: 'Add-On ist nicht installiert' }; createTab(u, true); return true; }
  if (name === 'addons:activate') return activateAddon(id);
  if (name === 'addons:remove') {
    if (settings.newtabAddon === id) await activateAddon('');
    setScript(id, false);
    addons.remove(id);
    return true;
  }
  try {
    const info = (await addons.catalog()).find((a) => a.id === id);
    if (!info) return { error: 'Add-On nicht gefunden' };
    const update = !!addons.manifest(id);
    const newPerms = addons.permsOf(info);
    const more = newPerms.filter((p) => !grantedOf(id).includes(p));
    if (!update || more.length) {
      const r = await fancyDialog({ title: 'Add-On', kicker: 'Add-On installieren', heading: info.name, text: info.description,
        hint: (info.type === 'pagescript' ? 'Wird aus dem Add-On-Verzeichnis von Raphtor geladen und läuft in den Webseiten' + (info.matches.includes('*') ? ', die du öffnest' : ' ' + info.matches.join(', ')) + ' (nach dem Neuladen der Seite).' : info.type === 'page' ? 'Wird aus dem Add-On-Verzeichnis von Raphtor geladen und lässt sich unter Add-Ons öffnen.' : 'Wird aus dem Add-On-Verzeichnis von Raphtor geladen und als neue Startseite verwendet.') + (newPerms.length ? '\nRechte: ' + newPerms.map((p) => addons.PERMS[p]).join(', ') + '.' : '\nBraucht keine besonderen Rechte.'),
        buttons: [{ label: 'Installieren', style: 'primary' }, { label: 'Abbrechen', style: 'link' }] });
      if (r !== 0) return false;
    }
    await addons.install(id);
    grantPerms(id, newPerms);
    if (info.type === 'pagescript') { if (!update) setScript(id, true); scriptCache = null; return true; }
    if (info.type === 'page') return true;
    if (!update) return activateAddon(id);
    if (settings.newtabAddon === id) reloadStartTabs();
    return true;
  } catch (e) { return { error: String(e.message || e) }; }
}

// ------------------------------------------------------------------ Sicherung (zum Aufheben und von Hand wieder Einspielen)
const testFile = () => !app.isPackaged && (ARGV.find((a) => a.startsWith('--backup-file=')) || '').slice(14);
const BACKUP_FILTER = [{ name: 'Raphtor-Sicherung', extensions: ['raphtor-backup', 'json'] }];
async function buildBackup() {
  const addonList = [];
  for (const m of addons.installed()) {
    let storage = {};
    try { storage = JSON.parse(await inHiddenPage(addonData(m.id), 'JSON.stringify(Object.assign({}, localStorage))')); } catch (e) { /* ohne Daten */ }
    addonList.push({ id: m.id, version: m.version, storage });
  }
  let vaultData = null;
  try { vaultData = fs.readFileSync(path.join(USER_DIR, 'vault.bin')).toString('base64'); } catch (e) { /* kein Passwort-Tresor */ }
  return { app: 'Raphtor', type: 'backup', format: 1, version: app.getVersion(), created: new Date().toISOString(),
    settings, bookmarks, history, session: store.read('session.json', null), tiles: await readStartTiles(), addons: addonList, vault: vaultData };
}
async function createBackup() {
  let file = testFile();
  if (!file) {
    const r = await dialog.showSaveDialog(win, { title: 'Sicherung speichern', filters: BACKUP_FILTER,
      defaultPath: path.join(app.getPath('documents'), 'Raphtor-Sicherung-' + new Date().toISOString().slice(0, 10) + '.raphtor-backup') });
    if (r.canceled || !r.filePath) return { cancelled: true };
    file = r.filePath;
  }
  fs.writeFileSync(file, JSON.stringify(await buildBackup()));
  return { file };
}
async function restoreBackup() {
  let file = testFile();
  if (!file) {
    const r = await dialog.showOpenDialog(win, { title: 'Sicherung einspielen', filters: BACKUP_FILTER, properties: ['openFile'] });
    if (r.canceled || !r.filePaths[0]) return { cancelled: true };
    file = r.filePaths[0];
  }
  let b = null;
  try { b = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { /* unten gemeldet */ }
  if (!b || b.app !== 'Raphtor' || b.type !== 'backup' || b.format !== 1 || !b.settings) return { error: 'Das ist keine Raphtor-Sicherung.' };
  const ok = await fancyDialog({ title: 'Sicherung', kicker: 'Sicherung einspielen', heading: 'Stand vom ' + new Date(b.created).toLocaleDateString('de-DE'),
    text: 'Einstellungen, Lesezeichen, Verlauf, Tabs, Kacheln, Add-Ons und gespeicherte Passwörter werden durch den Stand der Sicherung ersetzt. Raphtor startet danach neu.',
    hint: 'Der jetzige Stand wird vorher als „vor-dem-Einspielen.raphtor-backup“ im Datenordner abgelegt.',
    buttons: [{ label: 'Einspielen und neu starten', style: 'primary' }, { label: 'Abbrechen', style: 'link' }] });
  if (ok !== 0) return { cancelled: true };
  fs.writeFileSync(path.join(USER_DIR, 'vor-dem-Einspielen.raphtor-backup'), JSON.stringify(await buildBackup()));

  const restored = { ...DEFAULTS, ...b.settings, updateUrl: DEFAULTS.updateUrl };
  // Start-Add-Ons: fehlende aus dem Verzeichnis nachladen, dann ihre Daten zurueckschreiben
  const missing = [];
  for (const a of Array.isArray(b.addons) ? b.addons : []) {
    try {
      if (!addons.manifest(a.id)) await addons.install(a.id);
      await inHiddenPage(addonData(a.id), 'localStorage.clear(); Object.entries(' + JSON.stringify(a.storage || {}) + ').forEach(([k, v]) => localStorage.setItem(k, v)); 1');
    } catch (e) { missing.push(String(a.id)); }
  }
  if (Array.isArray(b.tiles)) {
    await inHiddenPage(START_URL, "localStorage.setItem('dial', " + JSON.stringify(JSON.stringify(b.tiles)) + "); localStorage.setItem('dial-mig1', '1'); localStorage.setItem('dial-mig2', '1'); 1");
  }
  settings = restored; saveSettings();
  if (Array.isArray(b.bookmarks)) { bookmarks = b.bookmarks; saveBookmarks(); }
  if (Array.isArray(b.history)) { history = b.history; store.write('history.json', history); }
  if (typeof b.vault === 'string') { vault.lock(); fs.writeFileSync(path.join(USER_DIR, 'vault.bin'), Buffer.from(b.vault, 'base64')); }
  ses.flushStorageData();
  await new Promise((r) => setTimeout(r, 1500));
  // Nichts Altes mehr zurueckschreiben lassen: Zeitgeber stoppen, Sitzung zuletzt, dann sofort beenden
  clearTimeout(sessTimer); clearTimeout(histTimer);
  if (b.session) store.write('session.json', b.session);
  app.relaunch();
  app.exit(0);
  return { ok: true, missing };
}

function openSettingsWindow() { openInternal('settings.html'); } // Einstellungen oeffnen als Tab

// ------------------------------------------------------------------ Lesezeichen importieren / exportieren (Chrome-kompatibel)
const unEnt = (t) => String(t).replace(/<[^>]*>/g, '').replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (_m, g) => {
  if (g[0] === '#') { const n = g[1].toLowerCase() === 'x' ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
  return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[g.toLowerCase()];
}).trim();
const escHtml = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function parseBookmarkHtml(txt) {
  const out = []; const re = /<A\s[^>]*?HREF\s*=\s*"([^"]*)"[^>]*>([\s\S]*?)<\/A>/gi; let m;
  while ((m = re.exec(txt))) out.push({ url: unEnt(m[1]), title: unEnt(m[2]) });
  return out;
}
function chromeBookmarks() {
  const base = path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'User Data');
  const out = []; let dirs = []; try { dirs = fs.readdirSync(base).filter((d) => d === 'Default' || /^Profile \d+$/.test(d)); } catch (e) { return null; }
  const walk = (n) => { if (!n) return; if (n.type === 'url' && n.url) out.push({ url: String(n.url), title: String(n.name || '') }); (Array.isArray(n.children) ? n.children : []).forEach(walk); };
  let found = false;
  for (const d of dirs) { try { const j = JSON.parse(fs.readFileSync(path.join(base, d, 'Bookmarks'), 'utf8')); found = true; Object.values(j.roots || {}).forEach(walk); } catch (e) { /* Profil ohne Lesezeichen */ } }
  return found ? out : null;
}
function addBookmarks(list) {
  let added = 0, skipped = 0; const have = new Set(bookmarks.map((b) => b.url));
  for (const b of list.slice(0, 50000)) {
    const u = String(b.url || '').slice(0, 2000);
    if (!/^https?:\/\//i.test(u) || have.has(u)) { skipped++; continue; }
    have.add(u); added++;
    bookmarks.push({ id: Date.now() + '' + Math.floor(Math.random() * 1e6) + added, title: String(b.title || u).slice(0, 300), url: u });
  }
  if (added) { saveBookmarks(); push(); }
  return { added, skipped };
}
async function bookmarkTransfer(name, how) {
  try {
    if (name === 'bm:export') {
      const r = await dialog.showSaveDialog(win, { title: 'Lesezeichen exportieren', defaultPath: path.join(app.getPath('documents'), 'Raphtor-Lesezeichen.html'), filters: [{ name: 'Lesezeichen (HTML, für Chrome)', extensions: ['html'] }] });
      if (r.canceled || !r.filePath) return { canceled: true };
      const ts = Math.floor(Date.now() / 1000);
      const html = '<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n<DL><p>\n    <DT><H3 ADD_DATE="' + ts + '" LAST_MODIFIED="' + ts + '" PERSONAL_TOOLBAR_FOLDER="true">Raphtor</H3>\n    <DL><p>\n' +
        bookmarks.map((b) => '        <DT><A HREF="' + escHtml(b.url) + '" ADD_DATE="' + ts + '">' + escHtml(b.title || b.url) + '</A>\n').join('') + '    </DL><p>\n</DL><p>\n';
      fs.writeFileSync(r.filePath, html);
      return { file: r.filePath, count: bookmarks.length };
    }
    let list;
    if (how === 'chrome') { list = chromeBookmarks(); if (!list) return { error: 'Chrome-Lesezeichen wurden nicht gefunden. Exportiere sie in Chrome (Lesezeichen-Manager → ⋮ → Lesezeichen exportieren) und wähle die Datei.' }; }
    else {
      const r = await dialog.showOpenDialog(win, { title: 'Lesezeichen importieren', properties: ['openFile'], filters: [{ name: 'Lesezeichen (HTML)', extensions: ['html', 'htm'] }] });
      if (r.canceled || !r.filePaths[0]) return { canceled: true };
      if (fs.statSync(r.filePaths[0]).size > 50 * 1024 * 1024) return { error: 'Datei zu groß.' };
      list = parseBookmarkHtml(fs.readFileSync(r.filePaths[0], 'utf8'));
      if (!list.length) return { error: 'In der Datei wurden keine Lesezeichen gefunden.' };
    }
    return addBookmarks(list);
  } catch (e) { return { error: String(e.message || e) }; }
}

// ------------------------------------------------------------------ Passwortmanager
let pmWin = null;
// Symbole der Seiten fuer den Passwortmanager: nur im Arbeitsspeicher, solange das Fenster offen ist; nur oeffentliche Domains, nie Heimnetz-Adressen oder IPs
const PM_ICONS = new Map(), PM_Q = [];
let pmIconWorkers = 0;
const pmPublicHost = (h) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h) && !/^[0-9.]+$/.test(h) && !/\.(local|lan|home|internal|intranet|localdomain|localhost|box|fritz\.box|test|invalid|example)$/.test(h) && h.length <= 120;
const pmSiteHost = (s) => String(s || '').toLowerCase().trim().replace(/^[a-z]+:\/\//, '').replace(/[/?#].*$/, '').replace(/^[^@]*@/, '').replace(/:\d+$/, '');
async function pmGetImg(url, depth = 0) {
  const { net } = require('electron');
  let u; try { u = new URL(url); } catch (e) { return null; }
  if (u.protocol !== 'https:' || !pmPublicHost(u.hostname) || depth > 3) return null;
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 4500);
  try {
    const r = await net.fetch(u.href, { redirect: 'manual', signal: ac.signal, headers: { Accept: 'image/*,text/html;q=0.5' } });
    if (r.status >= 300 && r.status < 400) { const loc = r.headers.get('location'); return loc ? await pmGetImg(new URL(loc, u).href, depth + 1) : null; }
    if (r.status !== 200) return null;
    const ct = String(r.headers.get('content-type') || '').toLowerCase().split(';')[0].trim();
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length === 0 || buf.length > 90 * 1024) return null;
    if (/^image\/(png|x-icon|vnd\.microsoft\.icon|jpeg|gif|webp)$/.test(ct)) return 'data:' + ct + ';base64,' + buf.toString('base64');
    if (ct === 'text/html' && depth === 0) {
      const html = buf.toString('utf8', 0, 90 * 1024), m = /<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]*>/i.exec(html), h = m && /href=["']([^"']+)["']/i.exec(m[0]);
      if (h) return await pmGetImg(new URL(h[1], u).href, 1);
    }
    return null;
  } catch (e) { return null; } finally { clearTimeout(t); }
}
async function pmFindIcon(host) {
  const known = faviconFor('https://' + host);
  if (known) { const d = await pmGetImg(known); if (d) return d; }
  return (await pmGetImg('https://' + host + '/favicon.ico')) || (await pmGetImg('https://' + host + '/'));
}
function pmPumpIcons() {
  while (pmIconWorkers < 5 && PM_Q.length) {
    const host = PM_Q.shift(); pmIconWorkers++;
    pmFindIcon(host).then((d) => { PM_ICONS.set(host, d || ''); if (d && pmWin && !pmWin.isDestroyed()) pmWin.webContents.send('pm:icon', host, d); }).catch(() => PM_ICONS.set(host, '')).finally(() => { pmIconWorkers--; pmPumpIcons(); });
  }
}
let pmTimer = null;
let pending = null;     // wartendes "Passwort speichern"
let pwPrompting = false;
const declinedSave = new Set(); // "Nicht jetzt": bis zum Beenden nicht erneut fragen (Seite + Benutzer)
function pmTouch() {
  clearTimeout(pmTimer);
  if (vault.isUnlocked()) pmTimer = setTimeout(() => { vault.lock(); if (pmWin && !pmWin.isDestroyed()) pmWin.webContents.send('pm:locked'); }, 5 * 60 * 1000);
}
function openPasswordManager() {
  if (pmWin && !pmWin.isDestroyed()) { pmWin.focus(); return; }
  pmWin = new BrowserWindow({
    width: 820, height: 640, minWidth: 560, minHeight: 440, title: 'Passwortmanager', backgroundColor: '#16161c', autoHideMenuBar: true, icon: ICON,
    webPreferences: { preload: path.join(__dirname, 'preload-pm.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  pmWin.removeMenu();
  pmWin.loadFile(path.join(__dirname, 'password', 'pm.html'));
  pmWin.webContents.on('will-navigate', (e) => e.preventDefault());
  pmWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  pmWin.on('closed', () => { pmWin = null; PM_ICONS.clear(); });
}
// ---- Leiste am Bild-in-Bild-Fenster (Windows): das Fenster des Browsers wird mit einem kleinen Hilfsprogramm gefunden
const PIP_PS = `$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System; using System.Text; using System.Runtime.InteropServices;
public static class PipW {
  delegate bool EP(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EP cb, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
  public static string Find(uint pid) {
    string res = "none";
    EnumWindows((h, l) => {
      if (!IsWindowVisible(h)) return true;
      uint p; GetWindowThreadProcessId(h, out p); if (p != pid) return true;
      if ((GetWindowLong(h, -20) & 8) == 0) return true;
      StringBuilder c = new StringBuilder(64); GetClassName(h, c, 64); if (c.ToString() != "Chrome_WidgetWin_1") return true;
      StringBuilder t = new StringBuilder(128); GetWindowText(h, t, 128); if (t.ToString().StartsWith("RaphtorDock")) return true;
      RECT r; GetWindowRect(h, out r); int w = r.R - r.L, hh = r.B - r.T;
      if (w < 200 || hh < 100 || w > 1400) return true;
      res = r.L + "," + r.T + "," + r.R + "," + r.B; return false;
    }, IntPtr.Zero);
    return res;
  }
}
"@
[PipW]::SetProcessDPIAware() | Out-Null
$owner = [uint32]__PID__
while ($true) { [Console]::Out.WriteLine([PipW]::Find($owner)); [Console]::Out.Flush(); Start-Sleep -Milliseconds 150 }`;
let pipProc = null; const pipListeners = new Set();
function pipSubscribe(fn) {
  pipListeners.add(fn);
  if (!pipProc) {
    try {
      const enc = Buffer.from(PIP_PS.replace('__PID__', String(process.pid)), 'utf16le').toString('base64');
      const ps = require('child_process').spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', enc], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
      let buf = '';
      ps.stdout.on('data', (d) => {
        buf += d; let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          const m = /^(-?\d+),(-?\d+),(-?\d+),(-?\d+)$/.exec(line);
          const r = m ? { x: +m[1], y: +m[2], width: +m[3] - +m[1], height: +m[4] - +m[2] } : null;
          for (const f of [...pipListeners]) f(r);
        }
      });
      ps.on('exit', () => { if (pipProc === ps) pipProc = null; });
      ps.on('error', () => { if (pipProc === ps) pipProc = null; });
      pipProc = ps;
    } catch (e) { pipProc = null; }
  }
  return () => { pipListeners.delete(fn); if (!pipListeners.size && pipProc) { try { pipProc.kill(); } catch (e) { /* egal */ } pipProc = null; } };
}
app.on('will-quit', () => { try { pipProc && pipProc.kill(); } catch (e) { /* egal */ } });
function dockToPip(win) {
  let rect = null, shown = false, hover = null;
  const unsub = pipSubscribe((r) => {
    if (win.isDestroyed()) return;
    rect = r ? screen.screenToDipRect(null, r) : null;
    if (!rect) { if (shown) { shown = false; try { win.hide(); } catch (e) { /* egal */ } } return; }
    const b = win.getBounds(), wa = screen.getDisplayMatching(rect).workArea;
    let x = Math.round(rect.x + (rect.width - b.width) / 2), y = rect.y + rect.height + 4;
    if (y + b.height > wa.y + wa.height) y = rect.y - b.height - 4;
    x = Math.max(wa.x, Math.min(wa.x + wa.width - b.width, x)); y = Math.max(wa.y, y);
    if (x !== b.x || y !== b.y) win.setPosition(x, y);
    if (!shown) { shown = true; try { win.setAlwaysOnTop(true, 'screen-saver'); win.showInactive(); } catch (e) { /* egal */ } }
  });
  const t = setInterval(() => {
    if (win.isDestroyed()) { clearInterval(t); return; }
    const p = screen.getCursorScreenPoint(), b = win.getBounds();
    const hit = (q) => q && p.x >= q.x && p.x < q.x + q.width && p.y >= q.y && p.y < q.y + q.height;
    const inside = !!(shown && (hit(rect) || hit(b)));
    if (inside !== hover) { hover = inside; try { win.setIgnoreMouseEvents(!inside, { forward: true }); win.webContents.send('popup-hover', inside); } catch (e) { /* egal */ } }
  }, 100);
  win.on('closed', () => { clearInterval(t); unsub(); });
}
function flushPending() {
  if (pending && vault.isUnlocked()) {
    try { vault.upsert(pending.host, pending.user, pending.pass); } catch (e) { /* egal */ }
    pending = null;
    if (pmWin && !pmWin.isDestroyed()) pmWin.webContents.send('pm:refresh');
  }
}
const frameHost = (e) => { try { return new URL(e.senderFrame.url).hostname; } catch (er) { return ''; } };

function setupVaultIpc() {
  vault.init(IS_PRIVATE ? BASE_DIR : USER_DIR, app.getVersion());
  psync.init(vault, () => { if (pmWin && !pmWin.isDestroyed()) pmWin.webContents.send('pm:sync'); });
  vault.setLockHook(() => psync.stop());
  const syncAfterUnlock = () => { if (settings.pmSync && !IS_PRIVATE) psync.start().catch(() => {}); };
  const guard = (fn) => async (e, ...a) => {
    if (!pmWin || pmWin.isDestroyed() || e.sender !== pmWin.webContents) throw new Error('Nicht erlaubt');
    const r = await fn(...a); pmTouch(); return r;
  };
  ipcMain.handle('pm:status', guard(() => ({ exists: vault.exists(), unlocked: vault.isUnlocked() })));
  ipcMain.handle('pm:create', guard(async (pw, hint) => { await vault.create(pw, hint); flushPending(); syncAfterUnlock(); }));
  ipcMain.handle('pm:hint', guard(() => vault.getHint()));
  ipcMain.handle('pm:sethint', guard((t) => vault.setHint(t)));
  ipcMain.handle('pm:change', guard((oldPw, newPw) => vault.changePassword(oldPw, newPw)));
  ipcMain.handle('pm:unlock', guard(async (pw) => { await vault.unlock(pw); flushPending(); syncAfterUnlock(); }));
  // WLAN-Abgleich mit der Handy-App
  const syncInfo = () => ({ enabled: !!settings.pmSync && !IS_PRIVATE, priv: IS_PRIVATE, ...psync.status(), devices: vault.isUnlocked() ? vault.deviceList() : [] });
  ipcMain.handle('pm:syncstatus', (e) => { if (!pmWin || pmWin.isDestroyed() || e.sender !== pmWin.webContents) throw new Error('Nicht erlaubt'); return syncInfo(); }); // ohne pmTouch: das Abfragen soll die automatische Sperre nicht verlaengern
  ipcMain.handle('pm:syncset', guard(async (on) => {
    if (IS_PRIVATE) throw new Error('Im privaten Fenster nicht möglich');
    settings.pmSync = !!on; saveSettings();
    if (on && vault.isUnlocked()) await psync.start(); else psync.stop();
    return syncInfo();
  }));
  ipcMain.handle('pm:syncpair', guard(() => { psync.createPairing(); return syncInfo(); }));
  ipcMain.handle('pm:syncunpair', guard(() => { psync.cancelPairing(); return syncInfo(); }));
  ipcMain.handle('pm:syncremove', guard((id) => { vault.deviceRemove(String(id)); return syncInfo(); }));
  ipcMain.handle('pm:lock', guard(() => vault.lock()));
  ipcMain.handle('pm:list', guard(() => vault.list()));
  ipcMain.handle('pm:audit', guard(() => vault.audit()));
  ipcMain.handle('pm:icons', guard((sites) => {
    const out = {}; if (!Array.isArray(sites) || !vault.isUnlocked()) return out;
    for (const s of sites.slice(0, 400)) { const h = pmSiteHost(s); if (!pmPublicHost(h) || (out[h] !== undefined)) continue; if (PM_ICONS.has(h)) { if (PM_ICONS.get(h)) out[h] = PM_ICONS.get(h); } else if (!PM_Q.includes(h)) PM_Q.push(h); }
    pmPumpIcons(); return out;
  }));
  ipcMain.handle('pm:reveal', guard((id) => vault.reveal(String(id))));
  ipcMain.handle('pm:save', guard((en) => vault.save(en || {})));
  ipcMain.handle('pm:import', guard((rows) => vault.importMany(rows)));
  const stamp = () => new Date().toISOString().slice(0, 10);
  ipcMain.handle('pm:exportenc', guard(async (pw) => {
    const text = await vault.exportEncrypted(pw);
    const r = await dialog.showSaveDialog(pmWin, { title: 'Passwörter verschlüsselt exportieren', defaultPath: path.join(app.getPath('documents'), 'Raphtor-Passwoerter-' + stamp() + '.raphtor-pw'), filters: [{ name: 'Raphtor-Passwörter (verschlüsselt)', extensions: ['raphtor-pw'] }] });
    if (r.canceled || !r.filePath) return { canceled: true };
    fs.writeFileSync(r.filePath, text); return { file: r.filePath };
  }));
  ipcMain.handle('pm:exportcsv', guard(async () => {
    const a = await dialog.showMessageBox(pmWin, { type: 'warning', title: 'Unverschlüsselt exportieren', message: 'Alle Passwörter als Klartext-Datei speichern?', detail: 'Die CSV-Datei ist NICHT verschlüsselt (für den Import in Chrome u. a.). Jeder, der sie findet, kann alle Passwörter lesen. Lösche sie sofort nach dem Import.', buttons: ['Abbrechen', 'Unverschlüsselt speichern'], defaultId: 0, cancelId: 0 });
    if (a.response !== 1) return { canceled: true };
    const r = await dialog.showSaveDialog(pmWin, { title: 'Passwörter als CSV exportieren', defaultPath: path.join(app.getPath('documents'), 'Raphtor-Passwoerter-' + stamp() + '.csv'), filters: [{ name: 'CSV', extensions: ['csv'] }] });
    if (r.canceled || !r.filePath) return { canceled: true };
    fs.writeFileSync(r.filePath, vault.exportCsv()); return { file: r.filePath };
  }));
  ipcMain.handle('pm:importenc', guard(async (pw) => {
    const r = await dialog.showOpenDialog(pmWin, { title: 'Verschlüsselte Raphtor-Passwortdatei öffnen', properties: ['openFile'], filters: [{ name: 'Raphtor-Passwörter (verschlüsselt)', extensions: ['raphtor-pw'] }] });
    if (r.canceled || !r.filePaths[0]) return { canceled: true };
    const st = fs.statSync(r.filePaths[0]); if (st.size > 50 * 1024 * 1024) throw new Error('Datei zu groß');
    const rows = await vault.decryptExport(fs.readFileSync(r.filePaths[0], 'utf8'), pw);
    return { ...vault.importMany(rows), file: r.filePaths[0] };
  }));
  ipcMain.handle('pm:remove',guard((id) => vault.remove(String(id))));
  ipcMain.handle('pm:copy', guard((id) => {
    const p = vault.reveal(String(id));
    if (p == null) return false;
    clipboard.writeText(p);
    setTimeout(() => { if (clipboard.readText() === p) clipboard.clear(); }, 20000);
    return true;
  }));

  // Autofill: Passwoerter gehen nur an die Webseite, deren Adresse zum Eintrag passt
  ipcMain.handle('pw:query', (e) => {
    const host = frameHost(e);
    if (!host || !vault.exists()) return { state: 'none' };
    if (claudeBridge.blocksFill(e.sender)) return { state: 'blocked' }; // Claude bedient gerade diesen Tab
    if (!vault.isUnlocked()) return { state: 'locked' };
    pmTouch();
    const items = vault.findForHost(host);
    return items.length ? { state: 'ok', items } : { state: 'none' };
  });
  ipcMain.handle('pw:cred', (e, id) => { if (claudeBridge.blocksFill(e.sender) || !vault.isUnlocked()) return null; pmTouch(); const c = vault.getCred(String(id), frameHost(e)); if (c) claudeBridge.markFilled(e.sender); return c; });
  ipcMain.handle('page-lan', (e, req) => pageLanFetch(e, req));
  ipcMain.handle('pw:open', () => { openPasswordManager(); return true; });
  ipcMain.on('pw:capture', async (e, d) => {
    if (claudeBridge.blocksFill(e.sender)) return;
    const host = frameHost(e);
    if (!host || !d || typeof d.pass !== 'string' || !d.pass || d.pass.length > 500 || pwPrompting) return;
    const user = String(d.user || '').slice(0, 200);
    if ((settings.neverSave || []).includes(host) || declinedSave.has(host + '|' + user)) return;
    if (vault.isUnlocked()) {
      const known = vault.findForHost(host).some((i) => { const c = vault.getCred(i.id, host); return c && c.user === user && c.pass === d.pass; });
      if (known) return;
    }
    pwPrompting = true;
    try {
      const { response } = await dialog.showMessageBox(win, { type: 'question', title: 'Passwort speichern', message: `Passwort für ${host} speichern?`,
        detail: (user ? `Benutzer: ${user}\n` : '') + (vault.isUnlocked() ? '' : 'Dafür wird der Tresor entsperrt.'), buttons: ['Speichern', 'Nicht jetzt', 'Nie für diese Seite'], defaultId: 0, cancelId: 1 });
      if (response === 1) declinedSave.add(host + '|' + user);
      if (response === 2) { settings.neverSave = [...(settings.neverSave || []), host]; saveSettings(); }
      if (response === 0) { pending = { host, user, pass: d.pass }; if (vault.isUnlocked()) flushPending(); else openPasswordManager(); }
    } finally { pwPrompting = false; }
  });
}

// Seitensymbol als .ico (PNG eingebettet) für die Desktop-Verknüpfung; null, wenn nichts Brauchbares gefunden wird
async function faviconToIco(tab, name) {
  const cands = [tab.favicon];
  try { cands.push(new URL(tab.url).origin + '/favicon.ico'); } catch (e) { /* egal */ }
  for (const u of cands) {
    if (!u || !/^(https?:|data:)/i.test(u)) continue;
    try {
      const buf = Buffer.from(await (await require('electron').net.fetch(u)).arrayBuffer());
      const dir0 = path.join(USER_DIR, 'shortcut-icons'); fs.mkdirSync(dir0, { recursive: true });
      if (buf.length > 22 && buf.readUInt16LE(0) === 0 && buf.readUInt16LE(2) === 1) { const f0 = path.join(dir0, name + '.ico'); fs.writeFileSync(f0, buf); return f0; } // ist schon eine .ico
      let img = nativeImage.createFromBuffer(buf);
      if (img.isEmpty()) continue;
      img = img.resize({ width: 128, height: 128, quality: 'best' });
      const png = img.toPNG();
      const hd = Buffer.alloc(22);
      hd.writeUInt16LE(1, 2); hd.writeUInt16LE(1, 4);
      hd[6] = 128; hd[7] = 128; hd.writeUInt16LE(1, 10); hd.writeUInt16LE(32, 12); hd.writeUInt32LE(png.length, 14); hd.writeUInt32LE(22, 18);
      const dir = path.join(USER_DIR, 'shortcut-icons'); fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, name + '.ico'); fs.writeFileSync(file, Buffer.concat([hd, png]));
      return file;
    } catch (e) { /* nächster Versuch */ }
  }
  return null;
}
async function makeShortcut(where) {
  try {
    let icon = process.execPath, name = 'Raphtor', args = app.isPackaged ? '' : '"' + app.getAppPath() + '"', desc = 'Raphtor';
    if (where === 'desktop') {
      // Verknüpfung auf die aktuelle Seite: heißt wie die Seite und öffnet sie direkt
      const a = activeTab();
      if (a && /^https?:/i.test(a.url)) {
        let host = ''; try { host = new URL(a.url).hostname.replace(/^www\./, ''); } catch (e) { /* egal */ }
        name = String(a.title || host || 'Raphtor').replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim() || host || 'Raphtor';
        args = (app.isPackaged ? '' : '"' + app.getAppPath() + '" ') + '"' + a.url + '"';
        desc = a.url;
        icon = (await faviconToIco(a, name)) || process.execPath;
      }
    }
    const dir = where === 'desktop' ? app.getPath('desktop') : path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs');
    const lnk = path.join(dir, name + '.lnk');
    const ok = shell.writeShortcutLink(lnk, 'create', {
      target: process.execPath, args, cwd: path.dirname(process.execPath),
      description: desc, icon, iconIndex: 0, appUserModelId: app.isPackaged ? 'de.raphtor.app' : 'de.raphtor.app.entwicklung',
    });
    if (!ok) { dialog.showMessageBox(win, { type: 'error', message: 'Die Verknüpfung konnte nicht erstellt werden.', buttons: ['OK'] }); return; }
    if (where === 'desktop') dialog.showMessageBox(win, { type: 'info', message: 'Verknüpfung „' + name + '“ auf dem Desktop erstellt.', buttons: ['OK'] });
    else { shell.showItemInFolder(lnk); dialog.showMessageBox(win, { type: 'info', message: 'Raphtor liegt jetzt im Startmenü.', detail: 'Der Ordner wurde geöffnet. Rechtsklick auf „Raphtor“ → (Windows 11: „Weitere Optionen anzeigen“ →) „An Taskleiste anheften“. Windows erlaubt das Anheften nur dem Nutzer selbst.', buttons: ['OK'] }); }
  } catch (e) { dialog.showErrorBox('Verknüpfung', String(e.message || e)); }
}

// Eintrag "Auf dieser Seite aus" (pro Webseite, gespeichert in settings.blockOffHosts)
function siteBlockItems() {
  const a = activeTab(); let host = '';
  try { if (a && /^https?:/.test(a.url)) host = siteKey(new URL(a.url).hostname); } catch (e) { /* egal */ }
  if (!host) return [];
  const off = (settings.blockOffHosts || []).includes(host);
  return [{ label: `Auf ${host} ausschalten`, type: 'checkbox', checked: off, enabled: settings.blockEnabled, click: () => {
    const list = new Set(settings.blockOffHosts || []);
    if (off) list.delete(host); else list.add(host);
    settings.blockOffHosts = [...list]; saveSettings(); blocker.clearCache();
    const w = wcOf(a); if (w) w.reloadIgnoringCache();
    push();
  } }];
}
function pageStatItems() {
  const a = activeTab(); if (!a) return [];
  const out = [{ label: `Auf dieser Seite: ${a.pageBlocked || 0} Anfragen blockiert${a.pageStripped ? ', ' + a.pageStripped + ' Tracking-Parameter entfernt' : ''}`, enabled: false }];
  if (a && /^https?:/.test(a.url || '')) {
    const n = ((settings.hiddenEls || {})[hiddenKey(a.url)] || []).length;
    out.push({ type: 'separator' }, { label: 'Element auf dieser Seite ausblenden …', click: () => pickElement(a) });
    if (n) out.push({ label: `Ausgeblendete Elemente zurücksetzen (${n})`, click: () => { delete settings.hiddenEls[hiddenKey(a.url)]; saveSettings(); const w = wcOf(a); if (w) w.reloadIgnoringCache(); } });
  }
  return out;
}
function showShieldMenu() {
  const items = [
    { label: !settings.blockEnabled ? 'Werbeblocker ist aus' : (blocker.state.online ? `${blocker.label()} aktiv` : `${blocker.label()} nicht erreichbar`), enabled: false },
    { label: `${blocker.state.total} Anfragen in dieser Sitzung blockiert`, enabled: false },
    ...pageStatItems(),
    { type: 'separator' },
    { label: 'Werbeblocker aktiv', type: 'checkbox', checked: settings.blockEnabled, click: (mi) => { settings.blockEnabled = mi.checked; saveSettings(); blocker.clearCache(); push(); } },
    ...siteBlockItems(),
    { label: 'Werbeblocker auswählen …', click: openSettingsWindow },
    ...(settings.blockProvider === 'custom' ? [{ label: 'Pi-hole-Admin öffnen', click: () => createTab(`http://${settings.piholeIp}/admin`, true) }] : []),
    { label: 'Zähler zurücksetzen', click: () => { blocker.state.total = 0; push(); } },
  ];
  Menu.buildFromTemplate(items).popup({ window: win });
}

// ------------------------------------------------------------------ IPC
const prefsApi = { get: () => ({}), save: () => false };
function applyWindowBg() { const deep = IS_PRIVATE ? '#1d1030' : designDeep(); for (const w of BaseWindow.getAllWindows()) { try { w.setBackgroundColor(deep); w.setTitleBarOverlay({ color: deep, symbolColor: '#e8e8ee', height: 40 }); } catch (e) { /* Fenster schon zu */ } } }
function setupIpc() {
  ipcMain.on('ui-ready', () => push());
  ipcMain.on('new-tab', () => createTab());
  ipcMain.on('close-tab', (_e, id) => closeTab(id));
  ipcMain.on('switch-tab', (_e, id) => activateTab(id));
  // Tab per Ziehen verschieben (angeheftete bleiben vorn, normale dahinter)
  ipcMain.on('tab-move', (_e, id, to) => {
    const from = tabs.findIndex((t) => t.id === id);
    if (from < 0 || typeof to !== 'number') return;
    const tab = tabs[from];
    const pinnedN = tabs.filter((t) => t.pinned).length;
    to = Math.max(0, Math.min(tabs.length - 1, Math.round(to)));
    to = tab.pinned ? Math.min(to, pinnedN - 1) : Math.max(to, pinnedN);
    if (to === from) return;
    tabs.splice(from, 1); tabs.splice(to, 0, tab);
    push();
  });
  ipcMain.on('tear-start', (_e, id) => startTear(id));
  ipcMain.on('tear-end', () => endTear());
  ipcMain.on('tear-slot', (e, i) => { if (tearDrag && tearDrag.hover && e.sender === tearDrag.hover.ui.webContents && Number.isInteger(i)) tearDrag.slot = i; });
  ipcMain.on('tear-poke', () => { if (tearDrag && Date.now() - tearDrag.t0 > 400) endTear(); });
  ipcMain.on('tab-menu', (_e, id) => { const t = tabs.find((x) => x.id === id); if (t) buildTabMenu(t).popup({ window: win }); });
  ipcMain.on('pdf-edit', () => { const t = activeTab(); if (t && t.isPdf) openPdfEditor(t); });
  ipcMain.on('toggle-mute', (_e, id) => { const t = tabs.find((x) => x.id === id); if (t) { t.muted = !t.muted; const w = wcOf(t); if (w) w.setAudioMuted(t.muted); push(); } });
  ipcMain.on('omni-size', (_e, bottom) => {
    const v = Math.max(0, Math.min(Math.round(Number(bottom) || 0), 600));
    if (v === omniBottom) return;
    omniBottom = v;
    if (v && win && ui) { try { win.contentView.addChildView(ui); } catch (e) { /* egal */ } }
    layout();
  });
  ipcMain.handle('omni-query', async (_e, text) => omniQuery(String(text || '').slice(0, 200)));
  ipcMain.on('navigate', (_e, text) => { const t = activeTab(); const w = wcOf(t); if (w) { w.loadURL(normalizeInput(text)); w.focus(); } });
  ipcMain.on('back', () => { const w = wcActive(); if (w && navState(w).back) w.navigationHistory.goBack(); });
  ipcMain.on('forward', () => { const w = wcActive(); if (w && navState(w).fwd) w.navigationHistory.goForward(); });
  ipcMain.on('reload', () => { const w = wcActive(); if (w) w.reload(); });
  ipcMain.on('stop', () => { const w = wcActive(); if (w) w.stop(); });
  ipcMain.on('home', () => { const w = wcActive(); if (w) w.loadURL(homeUrl()); });
  ipcMain.on('shield-menu', showShieldMenu);
  ipcMain.on('ads-off', (e, h) => { e.returnValue = typeof h === 'string' && adsOffFor('https://' + h); });
  ipcMain.on('vol-menu',(e, rect) => { if (e.sender === ui.webContents) showVolPanel(rect); });
  ipcMain.handle('vol-get', (e) => (volWin && !volWin.isDestroyed() && e.sender === volWin.webContents && activeTab() ? activeTab().boost || 1 : 1));
  ipcMain.on('vol-set', (e, g) => {
    if (!volWin || volWin.isDestroyed() || e.sender !== volWin.webContents) return;
    const t = activeTab(); const v = Math.min(4, Math.max(1, Math.round(Number(g) * 20) / 20));
    if (!t || !Number.isFinite(v)) return;
    t.boost = v; applyBoost(t); push();
  });
  ipcMain.on('vol-close', (e) => { if (volWin && !volWin.isDestroyed() && e.sender === volWin.webContents) closeVolPanel(); });
  ipcMain.on('app-menu', (e) => { if (e.sender === ui.webContents) openAppMenu(); });
  ipcMain.on('menu-close', (e) => { if (e.sender === ui.webContents) closeAppMenu(); });
  ipcMain.on('menu-click', (e, id) => {
    if (e.sender !== ui.webContents || !appMenuOpen) return;
    const it = appMenuMap.get(String(id));
    if (!it || it.enabled === false || typeof it.click !== 'function') return;
    const mi = { checked: it.type === 'checkbox' ? !it.checked : true };
    if (it.keepOpen) { try { it.click(mi); } catch (err) { /* egal */ } ui.webContents.send('menu-update', appMenuPayload()); return; }
    closeAppMenu();
    setTimeout(() => { try { it.click(mi); } catch (err) { /* egal */ } }, 0);
  });
  ipcMain.on('media-prefs', (e) => { e.returnValue = settings.devices || {}; });
  ipcMain.on('bm-toggle', toggleBookmark);
  ipcMain.on('bm-open', (_e, id) => { const b = bookmarks.find((x) => x.id === id); const w = wcActive(); if (b && w) w.loadURL(b.url); });
  // Symbol fuer eine Kachel im Start-Add-On: wie auf der eingebauten Startseite, sonst das beim Besuch gemerkte
  ipcMain.handle('addon-theme', (e) => {
    if (!e.senderFrame || !e.senderFrame.url.startsWith(addons.SCHEME + ':')) return null;
    const d = designOf(settings.design) || DESIGNS.violet;
    return { bg: themeOf(settings.design) || THEMES.violet, accent: d.accent, deep: d.deep, design: settings.design, fx: settings.design === 'custom' && settings.customDesign ? settings.customDesign.fx : null, anim: settings.animations !== false, logoUrl: logoTarget(), showLogo: settings.logoShow !== false };
  });
  ipcMain.handle('addon-icon', async (e, url) => {
    if (!e.senderFrame || !e.senderFrame.url.startsWith(addons.SCHEME + ':')) return null;
    return (await tileIcon(String(url || ''))) || faviconFor(String(url || ''));
  });
  // Schnittstelle fuer Add-Ons (Seiten-Skripte und Add-On-Seiten); Rechte kommen aus der manifest.json und wurden beim Installieren bestaetigt
  const ADDON_DATA = (id) => 'addon-data-' + id + '.json';
  ipcMain.handle('addon-api', async (e, claimed, method, args) => {
    const url = e.senderFrame ? e.senderFrame.url : '';
    let id = '';
    if (url.startsWith(addons.SCHEME + ':')) id = hostOf(url);
    else if (/^https?:/i.test(url)) {
      id = String(claimed || '');
      const mf = addons.manifest(id);
      if (!mf || mf.type !== 'pagescript' || !scriptOn(id) || !addons.hostMatches(addons.matchesOf(mf), hostOf(url))) throw new Error('Nicht erlaubt');
    } else throw new Error('Nicht erlaubt');
    const mf = addons.manifest(id); if (!mf) throw new Error('Nicht erlaubt');
    const has = (p) => addons.permsOf(mf).includes(p) && grantedOf(id).includes(p);
    const a = Array.isArray(args) ? args : [];
    switch (method) {
      case 'info': return { version: app.getVersion(), id };
      case 'storage.get': { const d = store.read(ADDON_DATA(id), {}); return d[String(a[0]).slice(0, 100)] === undefined ? null : d[String(a[0]).slice(0, 100)]; }
      case 'storage.set': {
        const d = store.read(ADDON_DATA(id), {}); const v = JSON.stringify(a[1] === undefined ? null : a[1]);
        if (v.length > 262144) throw new Error('Wert zu groß');
        d[String(a[0]).slice(0, 100)] = JSON.parse(v);
        if (JSON.stringify(d).length > 1048576) throw new Error('Speicher voll');
        store.write(ADDON_DATA(id), d); return true;
      }
      case 'storage.remove': { const d = store.read(ADDON_DATA(id), {}); delete d[String(a[0]).slice(0, 100)]; store.write(ADDON_DATA(id), d); return true; }
      case 'openTab': { const u = String(a[0] || ''); if (!/^(https?:|raphtor-addon:)/i.test(u)) throw new Error('Nur Webadressen'); createTab(u, !a[1]); return true; }
      case 'icon': return (await tileIcon(String(a[0] || ''))) || faviconFor(String(a[0] || ''));
      case 'notify': { if (!has('notifications')) throw new Error('Recht fehlt'); if (Notification.isSupported()) new Notification({ title: String(a[0] || mf.name).slice(0, 100), body: String(a[1] || '').slice(0, 300), icon: ICON }).show(); return true; }
      case 'net.fetch': {
        if (!has('network')) throw new Error('Recht fehlt');
        let u; try { u = new URL(String(a[0])); } catch (er) { throw new Error('Ungültige Adresse'); }
        if (u.protocol !== 'https:' || !addons.hostMatches(addons.hostsOf(mf), u.hostname)) throw new Error('Adresse nicht erlaubt');
        const o = a[1] && typeof a[1] === 'object' ? a[1] : {};
        const method = String(o.method || 'GET').toUpperCase() === 'POST' ? 'POST' : 'GET';
        const headers = {}; if (o.headers && typeof o.headers === 'object') for (const [k, v] of Object.entries(o.headers)) if (NET_HEADERS.has(k.toLowerCase())) headers[k] = String(v).slice(0, 2000);
        const body = method === 'POST' && o.body != null ? String(o.body).slice(0, 100000) : undefined;
        const withAuth = Object.keys(headers).some((k) => k.toLowerCase() === 'authorization');
        const r = await fetch(u.href, { method, headers, body, redirect: withAuth ? 'manual' : 'follow', signal: AbortSignal.timeout(15000) }); // mit Zugangsdaten nie einer Weiterleitung folgen
        if (!withAuth && (!/^https:/.test(r.url) || !addons.hostMatches(addons.hostsOf(mf), hostOf(r.url)))) throw new Error('Weiterleitung nicht erlaubt');
        const buf = Buffer.from(await r.arrayBuffer()); if (buf.length > 2097152) throw new Error('Antwort zu groß');
        return { status: r.status, text: buf.toString('utf8') };
      }
      case 'lan.fetch': { if (!has('lan')) throw new Error('Recht fehlt'); return lanFetch(a[0], a[1]); }
      case 'bookmarks.list': if (!has('bookmarks')) throw new Error('Recht fehlt'); return bookmarks.slice(0, 5000).map((b) => ({ title: b.title, url: b.url }));
      case 'history.list': if (!has('history')) throw new Error('Recht fehlt'); return history.slice(0, Math.min(2000, Number(a[0]) || 200)).map((h) => ({ title: h.title, url: h.url, t: h.t }));
      case 'tabs.list': if (!has('tabs')) throw new Error('Recht fehlt'); return tabs.map((t) => ({ id: t.id, title: t.title, url: t.url, active: t === activeTab() }));
      case 'tabs.activate': { if (!has('tabs')) throw new Error('Recht fehlt'); const t = tabs.find((x) => x.id === Number(a[0])); if (!t) return false; activateTab(t.id); return true; }
      case 'design.get': {
        if (!has('design') || mf.type !== 'page') throw new Error('Recht fehlt');
        return { design: settings.design, custom: settings.customDesign, builtin: Object.fromEntries(Object.entries(DESIGNS).map(([k, v]) => [k, { name: v.name, accent: v.accent, deep: v.deep }])), vars: DESIGN_VARS, fx: FX_TYPES };
      }
      case 'design.apply': {
        if (!has('design') || mf.type !== 'page') throw new Error('Recht fehlt');
        const c = cleanCustom(a[0]); if (!c) throw new Error('Ungueltiges Design');
        settings.customDesign = c; prefsApi.save({ design: 'custom', startBg: 'custom', accent: c.accent }); applyWindowBg(); push(); return true;
      }
      case 'design.clear': {
        if (!has('design') || mf.type !== 'page') throw new Error('Recht fehlt');
        const id = String(a[0] || 'violet'); if (!DESIGNS[id]) throw new Error('Unbekannt');
        prefsApi.save({ design: id, startBg: id, accent: DESIGNS[id].accent }); applyWindowBg(); push(); return true;
      }
      case 'claude.status': case 'claude.set': case 'claude.newToken': case 'claude.connect': {
        // Die gewaehlte Startseite darf nur "verbinden" und den Status ohne Schluessel abfragen, wenn das Add-On Claude-Verbindung installiert und freigegeben ist
        const cm = addons.manifest('claude');
        if ((method === 'claude.connect' || method === 'claude.status') && mf.type === 'newtab' && settings.newtabAddon === id && e.senderFrame === e.sender.mainFrame && cm && cm.type === 'page' && addons.permsOf(cm).includes('claude') && grantedOf('claude').includes('claude')) {
          if (method === 'claude.status') { const s0 = claudeBridge.status(); return { enabled: !!s0.enabled, running: !!s0.running }; }
          const r0 = await claudeBridge.connect(); if (r0.ok && !process.env.RAPHTOR_TEST_NO_OPEN) { try { await shell.openExternal(claudeLink(a[0], r0.folder)); r0.opened = true; } catch (er) { r0.opened = false; } }
          return { ok: !!r0.ok, message: r0.message || '', opened: !!r0.opened };
        }
        if (!has('claude') || mf.type !== 'page') throw new Error('Recht fehlt');
        if (method === 'claude.status') return claudeBridge.status();
        if (method === 'claude.newToken') return claudeBridge.newToken();
        if (method === 'claude.connect') { const r = await claudeBridge.connect(); if (r.ok && !process.env.RAPHTOR_TEST_NO_OPEN) { try { await shell.openExternal(claudeLink(a[0], r.folder)); r.opened = true; } catch (er) { r.opened = false; } } return r; }
        const o = a[0] && typeof a[0] === 'object' ? a[0] : {}; return claudeBridge.set({ enabled: typeof o.enabled === 'boolean' ? o.enabled : undefined, hosts: Array.isArray(o.hosts) ? o.hosts.map(String) : undefined, allow: o.allow && typeof o.allow === 'object' ? o.allow : undefined, rules: typeof o.rules === 'string' ? o.rules : undefined, browser: typeof o.browser === 'string' ? o.browser : undefined, port: o.port !== undefined ? Number(o.port) : undefined, clearLog: o.clearLog === true });
      }
      case 'zoom.step': {
        if (!has('zoom')) throw new Error('Recht fehlt'); if (e.senderFrame !== e.sender.mainFrame) return false;
        const w = e.sender, d = Number(a[0]); w.setZoomLevel(d === 0 ? 0 : Math.max(-3, Math.min(5, Math.round((w.getZoomLevel() + (d > 0 ? 0.5 : -0.5)) * 2) / 2))); return w.getZoomLevel();
      }
      case 'capture.page': {
        if (!has('capture')) throw new Error('Recht fehlt'); if (e.senderFrame !== e.sender.mainFrame) throw new Error('Nur die Hauptseite');
        const img = await e.sender.capturePage(); const sz = img.getSize(); return { url: img.toDataURL(), w: sz.width, h: sz.height };
      }
      case 'clipboard.image': {
        if (!has('clipboard')) throw new Error('Recht fehlt'); const u = String(a[0] || ''); if (!/^data:image\/png;base64,/.test(u) || u.length > 40000000) throw new Error('Nur PNG-Bilder');
        const im = nativeImage.createFromDataURL(u); if (im.isEmpty()) throw new Error('Bild leer'); clipboard.writeImage(im); return true;
      }
      case 'clipboard.write': if (!has('clipboard')) throw new Error('Recht fehlt'); clipboard.writeText(String(a[0] || '').slice(0, 100000)); return true;
      default: throw new Error('Unbekannte Funktion');
    }
  });
  ipcMain.on('addon-scripts', (e) => {
    try {
      if (!/^https?:/i.test(e.senderFrame.url)) { e.returnValue = []; return; }
      if (!scriptCache) scriptCache = addons.scriptsFor(settings.addonScripts || []);
      const host = hostOf(e.senderFrame.url);
      e.returnValue = scriptCache.filter((s) => addons.hostMatches(s.matches, host)).map((s) => ({ id: s.id, js: s.js, css: s.css }));
    } catch (er) { e.returnValue = []; }
  });
  ipcMain.on('bm-tab', (_e, id) => { const b = bookmarks.find((x) => x.id === id); if (b) createTab(b.url, settings.bgTabs === false); });
  ipcMain.on('bm-menu', (_e, id) => {
    const b = bookmarks.find((x) => x.id === id); if (!b) return;
    Menu.buildFromTemplate([{ label: 'In neuem Tab öffnen', click: () => createTab(b.url, settings.bgTabs === false) }, { label: 'Entfernen', click: () => { bookmarks = bookmarks.filter((x) => x.id !== id); saveBookmarks(); push(); } }]).popup({ window: win });
  });
  ipcMain.on('open-downloads', () => openInternal('downloads.html'));
  ipcMain.on('find', (_e, text, forward, next) => {
    const w = wcActive(); if (!w) return;
    if (!text) { w.stopFindInPage('clearSelection'); const t = activeTab(); if (t) t.find = null; push(); return; }
    w.findInPage(text, { forward: forward !== false, findNext: !!next });
  });
  ipcMain.on('find-close', closeFind);
  // Download-Fenster am Pfeil: Aktionen und durchsichtiger Hintergrund waehrend der Flug-Animation
  ipcMain.on('dl-act', (_e, id, action) => {
    const d = downloads.find((x) => x.id === id); if (!d) return;
    if (action === 'open' && d.state === 'completed' && !(d.warn && d.warn.level === 'danger')) shell.openPath(d.path);
    if (action === 'show') shell.showItemInFolder(d.path);
    if (action === 'cancel' && d.item) { d.item.cancel(); push(); }
  });
  ipcMain.on('ui-transparent', (_e, on) => { if (ui && !ui.webContents.isDestroyed() && !appMenuOpen) ui.setBackgroundColor(on ? '#00000000' : (IS_PRIVATE ? '#1d1030' : '#101014')); });
  ipcMain.on('dark-offer', (_e, action) => {
    const t = activeTab(); if (!t || !t.darkOffer) return;
    const { host } = t.darkOffer; const w = wcOf(t);
    t.darkOffer = null;
    if (action === 'never') { settings.darkHint = false; saveSettings(); }
    if (action === 'yes' && w) {
      settings.darkOwn = [...(settings.darkOwn || []), host]; saveSettings();
      applyAutoDark(w, w.getURL());
      w.executeJavaScript(DARK_CLICK).catch(() => {});
    }
    layout(); push();
  });

  // interne Seiten (nur Dateien aus dem Programmordner)
  ipcMain.handle('int', async (e, name, ...a) => {
    const url = e.senderFrame ? e.senderFrame.url : '';
    if (!url.startsWith(APP_URL)) throw new Error('Nicht erlaubt');
    const find = (id) => downloads.find((d) => d.id === String(id));
    if (String(name).startsWith('addons:')) {
      if (!url.startsWith(pageUrl('addons.html'))) throw new Error('Nicht erlaubt');
      return addonCall(name, String(a[0] || ''));
    }
    if (name === 'backup:create' || name === 'backup:restore') {
      if (!url.startsWith(pageUrl('settings.html'))) throw new Error('Nicht erlaubt');
      if (IS_PRIVATE) return { error: 'Im privaten Fenster nicht möglich.' };
      try { return await (name === 'backup:create' ? createBackup() : restoreBackup()); } catch (e) { return { error: String(e.message || e) }; }
    }
    switch (name) {
      case 'pdf:load': case 'pdf:save': case 'pdf:font': {
        if (!url.startsWith(APP_URL + 'pdfedit/')) throw new Error('Nicht erlaubt');
        return pdfEditorCall(name, a);
      }
      case 'bm:import': case 'bm:export': {
        if (!url.startsWith(pageUrl('bookmarks.html'))) throw new Error('Nicht erlaubt');
        return bookmarkTransfer(name, a[0]);
      }
      case 'bm:list': return bookmarks;
      case 'bm:remove': bookmarks = bookmarks.filter((b) => b.id !== String(a[0])); saveBookmarks(); push(); return true;
      case 'history:list': return history.slice(0, 3000);
      case 'history:remove': history = history.filter((h) => h.t !== a[0]); saveHistory(); return true;
      case 'history:clear': history = []; saveHistory(); return true;
      case 'dl:list': return downloads.map(pubDl);
      case 'dl:open': {
        const d = find(a[0]);
        if (d && d.state === 'completed') {
          if (d.warn && d.warn.level === 'danger') {
            const r = await dialog.showMessageBox(win, { type: 'warning', message: 'Wirklich öffnen?', detail: d.warn.text, buttons: ['Abbrechen', 'Trotzdem öffnen'], defaultId: 0, cancelId: 0 });
            if (r.response !== 1) return true;
          }
          shell.openPath(d.path);
        }
        return true;
      }
      case 'dl:old': {
        const list = dlFilesGet(); const keep = []; const old = [];
        for (const f of list) {
          let st; try { st = await fs.promises.stat(f.path); } catch (er) { continue; } // Datei gibt es nicht mehr
          keep.push(f);
          if (Date.now() - f.t > DL_OLD_MS) old.push({ path: f.path, name: path.basename(f.path), size: st.size, t: f.t });
        }
        if (keep.length !== list.length) { dlFiles = keep; dlFilesSave(); }
        return { items: old.sort((x, y) => x.t - y.t), snoozed: (settings.dlCleanSnooze || 0) > Date.now() };
      }
      case 'dl:snooze': settings.dlCleanSnooze = Date.now() + 7 * 24 * 3600 * 1000; saveSettings(); return true;
      case 'dl:trash': {
        const want = new Set((Array.isArray(a[0]) ? a[0] : []).map(String));
        let n = 0;
        for (const f of dlFilesGet().filter((x) => want.has(x.path))) { try { await shell.trashItem(f.path); n++; } catch (er) { /* Datei weg oder gesperrt */ } }
        dlFiles = dlFilesGet().filter((x) => !want.has(x.path)); dlFilesSave();
        return n;
      }
      case 'dl:show': { const d = find(a[0]); if (d) shell.showItemInFolder(d.path); return true; }
      case 'dl:cancel': { const d = find(a[0]); if (d && d.item) d.item.cancel(); return true; }
      case 'dl:clear': for (let i = downloads.length - 1; i >= 0; i--) if (downloads[i].state !== 'progressing') downloads.splice(i, 1); push(); return true;
      case 'home': e.sender.loadURL(homeUrl()); return true;
      case 'proceed': {
        try { const u = new URL(String(a[0])); allowedHosts.add(u.hostname.toLowerCase()); if (/^https?:$/.test(u.protocol)) e.sender.loadURL(u.toString()); } catch (er) { /* egal */ }
        return true;
      }
      case 'settings:get': return prefsApi.get();
      case 'settings:save': return prefsApi.save(a[0]);
      case 'settings:test': return blocker.test(a[0]);
      case 'spell:langs': return { available: ses ? ses.availableSpellCheckerLanguages : [], active: settings.spellLangs };
      case 'dir:pick': {
        const r = await dialog.showOpenDialog(win, { title: 'Download-Ordner wählen', defaultPath: settings.downloadDir || app.getPath('downloads'), properties: ['openDirectory', 'createDirectory'] });
        return r.canceled || !r.filePaths[0] ? null : r.filePaths[0];
      }
      case 'dir:default': return app.getPath('downloads');
      case 'report:create': createErrorReport(); return true;
      case 'shortcut:start': makeShortcut('start'); return true;
      case 'tile:icon': return tileIcon(String(a[0] || ''));
      case 'default:open': shell.openExternal('ms-settings:defaultapps'); return true;
      case 'update:status': return { ...upd, current: app.getVersion() };
      case 'update:check': checkUpdate(true); return true;
      case 'update:download': startUpdateDownload(); return true;
      case 'update:install': return installUpdate();
      case 'theme': return { bg: themeOf(settings.startBg) || THEMES.violet, accent: settings.accent, design: settings.startBg, fx: settings.startBg === 'custom' && settings.customDesign ? settings.customDesign.fx : null, img: settings.startBg === 'custom' && settings.customDesign ? settings.customDesign.img : null, anim: settings.animations !== false, logoUrl: logoTarget(), logo: settings.logoShow !== false };
      default: throw new Error('Unbekannt');
    }
  });

  // Einstellungen (Einstellungs-Tab und Profil-Fenster)
  const getPrefs = () => ({
    blockProvider: settings.blockProvider, piholeIp: settings.piholeIp, blockEnabled: settings.blockEnabled, accent: settings.accent,
    startBg: settings.startBg, themes: Object.keys(THEMES).concat(settings.customDesign ? ['custom'] : []), design: settings.design, designs: settings.customDesign ? { ...DESIGNS, custom: { name: 'Eigenes: ' + settings.customDesign.name, accent: settings.customDesign.accent, deep: settings.customDesign.vars['--c-deep'] } } : DESIGNS, animations: settings.animations !== false, logoLink: settings.logoLink !== false, logoShow: settings.logoShow !== false, logoUrl: isHttpUrl(settings.logoUrl) ? settings.logoUrl : LOGO_URL_DEFAULT, clearCookiesOnExit: settings.clearCookiesOnExit, warnUnsafe: settings.warnUnsafe,
    sleepMinutes: settings.sleepMinutes, restoreSession: settings.restoreSession, startHome: settings.startHome, bgTabs: settings.bgTabs !== false, updateUrl: settings.updateUrl, version: app.getVersion(),
    spellcheck: settings.spellcheck, spellLangs: settings.spellLangs, downloadDir: settings.downloadDir, askDownload: settings.askDownload,
    warnPhish: settings.warnPhish, searchSuggest: settings.searchSuggest !== false, autoUpdate: settings.autoUpdate, addonAutoUpdate: settings.addonAutoUpdate !== false, translateTo: trLang(), trLangs: TR_LANGS, blockOffHosts: settings.blockOffHosts || [], filterLists: settings.filterLists !== false, stripTracking: settings.stripTracking !== false,
  });
  const savePrefs = (s) => {
    if (!s) return false;
    if (blocker.PROVIDERS[s.blockProvider]) settings.blockProvider = s.blockProvider;
    if (typeof s.piholeIp === 'string' && net.isIPv4(s.piholeIp.trim())) settings.piholeIp = s.piholeIp.trim();
    if (typeof s.blockEnabled === 'boolean') settings.blockEnabled = s.blockEnabled;
    if (typeof s.accent === 'string' && /^#[0-9a-f]{6}$/i.test(s.accent)) settings.accent = s.accent;
    if (themeOf(s.startBg)) settings.startBg = s.startBg;
    if (designOf(s.design) && s.design !== settings.design) { settings.design = s.design; applyWindowBg(); }
    if (typeof s.animations === 'boolean') settings.animations = s.animations;
    if (typeof s.logoLink === 'boolean') settings.logoLink = s.logoLink;
    if (typeof s.logoShow === 'boolean') { settings.logoShow = s.logoShow; reloadStartTabs(); }
    if (typeof s.logoUrl === 'string') { const lu = s.logoUrl.trim(); if (lu === '') settings.logoUrl = ''; else if (isHttpUrl(lu)) settings.logoUrl = lu; }
    if (typeof s.clearCookiesOnExit === 'boolean') settings.clearCookiesOnExit = s.clearCookiesOnExit;
    if (typeof s.warnUnsafe === 'boolean') settings.warnUnsafe = s.warnUnsafe;
    if (typeof s.restoreSession === 'boolean') settings.restoreSession = s.restoreSession;
    if (typeof s.startHome === 'boolean') settings.startHome = s.startHome;
    if (typeof s.bgTabs === 'boolean') settings.bgTabs = s.bgTabs;
    if (typeof s.spellcheck === 'boolean') settings.spellcheck = s.spellcheck;
    if (Array.isArray(s.spellLangs)) settings.spellLangs = s.spellLangs.filter((l) => /^[a-z]{2,3}(-[A-Z0-9]{2,4})?$/.test(l)).slice(0, 10);
    if (typeof s.askDownload === 'boolean') settings.askDownload = s.askDownload;
    if (typeof s.warnPhish === 'boolean') settings.warnPhish = s.warnPhish;
    if (typeof s.searchSuggest === 'boolean') settings.searchSuggest = s.searchSuggest;
    if (typeof s.autoUpdate === 'boolean') settings.autoUpdate = s.autoUpdate;
    if (typeof s.addonAutoUpdate === 'boolean') settings.addonAutoUpdate = s.addonAutoUpdate;
    if (typeof s.translateTo === 'string' && TR_LANGS[s.translateTo]) settings.translateTo = s.translateTo;
    if (typeof s.filterLists === 'boolean') settings.filterLists = s.filterLists;
    if (typeof s.stripTracking === 'boolean') settings.stripTracking = s.stripTracking;
    if (Array.isArray(s.blockOffHosts)) settings.blockOffHosts = s.blockOffHosts.filter((h) => /^[a-z0-9.-]+$/.test(h)).slice(0, 500);
    if (typeof s.downloadDir === 'string') settings.downloadDir = s.downloadDir === '' || (path.isAbsolute(s.downloadDir) && fs.existsSync(s.downloadDir)) ? s.downloadDir : settings.downloadDir;
    applySpell();
    if (Number.isFinite(s.sleepMinutes)) settings.sleepMinutes = Math.max(0, Math.min(720, Math.round(s.sleepMinutes)));
    if (typeof s.updateUrl === 'string' && (s.updateUrl === '' || /^https?:\/\//.test(s.updateUrl))) settings.updateUrl = s.updateUrl.trim();
    saveSettings(); blocker.reset(); push();
    return true;
  };
  ipcMain.handle('settings:get', getPrefs);
  ipcMain.handle('settings:save', (_e, s) => savePrefs(s));
  ipcMain.handle('settings:test', (_e, ip) => blocker.test(ip));
  prefsApi.get = getPrefs; prefsApi.save = savePrefs;
  ipcMain.handle('profile:create', (_e, name) => {
    const n = String(name || '').replace(/[^\wäöüÄÖÜß -]/g, '').trim().slice(0, 30);
    if (!n) return false;
    spawnSelf(['--profile=' + n]);
    BrowserWindow.getAllWindows().filter((w) => w.getTitle() === 'Neues Profil').forEach((w) => w.close());
    return true;
  });
}

// ------------------------------------------------------------------ Fenster erzeugen
function createWindow(o = {}) {
  const c = newCtx(); ctxs.push(c);
  const bg = IS_PRIVATE ? '#1d1030' : designDeep();
  const w = new BaseWindow({
    width: o.width || 1360, height: o.height || 860, ...(Number.isFinite(o.x) && Number.isFinite(o.y) ? { x: Math.round(o.x), y: Math.round(o.y) } : {}),
    minWidth: 640, minHeight: 420, title: IS_PRIVATE ? 'Raphtor – Privat' : (PROFILE ? `Raphtor – ${PROFILE}` : 'Raphtor'),
    backgroundColor: bg, icon: ICON, titleBarStyle: 'hidden',
    titleBarOverlay: { color: bg, symbolColor: '#e8e8ee', height: 40 },
  });
  const v = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload-ui.js'), contextIsolation: true, sandbox: true } });
  v.setBackgroundColor(bg);
  w.contentView.addChildView(v);
  v.webContents.loadFile(path.join(__dirname, 'ui', 'index.html'));
  w.setMenuBarVisibility(false);
  c.win = w; c.ui = v;
  useCtx(c);
  for (const ev of ['resize', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen', 'restore']) w.on(ev, () => { useCtx(c); layout(); });
  w.on('blur', () => { useCtx(c); closeAppMenu(); });
  w.on('closed', () => {
    const i = ctxs.indexOf(c); if (i >= 0) ctxs.splice(i, 1);
    for (const t of c.tabs) { try { if (t.view) t.view.webContents.close(); } catch (e) { /* schon zu */ } }
    try { v.webContents.close(); } catch (e) { /* schon zu */ }
    if (!ctxs.length) { app.quit(); return; }
    if (cur === c) { cur = null; useCtx(ctxs[0]); }
  });
  return c;
}
function newWindow() { createWindow(); createTab(); }
// Tab aus dem Fenster herausloesen und in einem neuen Fenster (gleiches Profil) oeffnen
function detachTab(id, sx, sy) {
  const i = tabs.findIndex((t) => t.id === id);
  if (i < 0 || tabs.length < 2) return;
  const tab = tabs[i];
  tabs.splice(i, 1);
  if (tab.view) { try { win.contentView.removeChildView(tab.view); } catch (e) { /* egal */ } }
  if (activeId === id) activateTab(tabs[Math.min(i, tabs.length - 1)].id); else push();
  createWindow({ x: sx - 220, y: sy - 18, width: 1100, height: 760 });
  tab.ctx = cur; tab.pinned = false;
  tabs.push(tab);
  if (tab.view) win.contentView.addChildView(tab.view);
  activateTab(tab.id);
}

// Tab herausziehen: das Fenster folgt dem Mauszeiger, beim Loslassen ueber der Tab-Leiste eines anderen Fensters wird der Tab dort eingefuegt
let tearDrag = null;
function hoverTarget(c, p) {
  return ctxs.find((o) => {
    if (o === c || !o.win || o.win.isDestroyed() || o.win.isMinimized() || !o.ui || o.ui.webContents.isDestroyed()) return false;
    const b = o.win.getBounds();
    return p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + 46;
  }) || null;
}
function tearHoverSend(o, msg) { try { if (o && o.ui && !o.ui.webContents.isDestroyed()) o.ui.webContents.send('tear-hover', msg); } catch (e) { /* egal */ } }
function tearOpacity(c, v) { try { if (c.win && !c.win.isDestroyed() && c.win.setOpacity) c.win.setOpacity(v); } catch (e) { /* egal */ } }
function stopTear() {
  if (!tearDrag) return;
  clearInterval(tearDrag.iv);
  if (tearDrag.hover) tearHoverSend(tearDrag.hover, null);
  tearOpacity(tearDrag.ctx, 1);
  tearDrag = null;
}
function startTear(id) {
  stopTear();
  const pt = screen.getCursorScreenPoint();
  if (tabs.length >= 2) detachTab(id, pt.x, pt.y);
  else if (win.isMaximized() || win.isFullScreen()) return;
  const c = cur;
  const b = c.win.getBounds();
  const off = { x: pt.x - b.x, y: pt.y - b.y };
  const t = c.tabs[0] || {};
  const info = { title: isStartUrl(t.url) ? 'Startseite' : (t.title || t.url || ''), favicon: t.favicon || null, start: isStartUrl(t.url) };
  const td = { ctx: c, id, t0: Date.now(), hover: null, slot: null, iv: null };
  td.iv = setInterval(() => {
    try {
      const p = screen.getCursorScreenPoint();
      c.win.setPosition(Math.round(p.x - off.x), Math.round(p.y - off.y));
      const h = hoverTarget(c, p);
      if (h !== td.hover) {
        if (td.hover) tearHoverSend(td.hover, null);
        td.hover = h; td.slot = null;
        tearOpacity(c, h ? 0 : 1); // ueber einer fremden Tab-Leiste: Fenster ausblenden, der Tab erscheint dort
      }
      if (h) { const cb = h.win.getContentBounds(); tearHoverSend(h, { x: p.x - cb.x, ...info }); }
    } catch (e) { logError('Fenster-Ziehen', String(e && e.stack)); stopTear(); }
  }, 8);
  tearDrag = td;
}
function endTear() {
  if (!tearDrag) return;
  const { ctx: c, id, hover: target, slot } = tearDrag; stopTear();
  if (!target || !ctxs.includes(target)) return;
  useCtx(c);
  if (tabs.length !== 1 || tabs[0].id !== id) return;
  const tab = tabs[0];
  tabs.length = 0;
  if (tab.view) { try { win.contentView.removeChildView(tab.view); } catch (e) { /* egal */ } }
  const oldWin = c.win;
  useCtx(target);
  tab.ctx = target; tab.pinned = false;
  const pinnedN = tabs.filter((t) => t.pinned).length;
  const at = Number.isInteger(slot) ? Math.max(pinnedN, Math.min(tabs.length, slot)) : tabs.length;
  tabs.splice(at, 0, tab);
  if (tab.view) win.contentView.addChildView(tab.view);
  activateTab(tab.id);
  oldWin.close();
  win.focus();
}

// ------------------------------------------------------------------ Start
if (!app.requestSingleInstanceLock()) { app.quit(); }
else {
  app.on('second-instance', (_e, argv) => {
    const url = argToUrl(argv.slice(1));
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
    if (url) createTab(url, true);
  });

  app.setAppUserModelId(app.isPackaged ? 'de.raphtor.app' : 'de.raphtor.app.entwicklung'); // Testlaeufe duerfen das Taskleisten-Symbol der echten App nicht beeinflussen
  // Zertifikatsfehler: nur bei Geräten im eigenen Netz (Router, NAS, Pi-hole ...) nachfragen, sonst wie bisher ablehnen.
  // Ein bestätigtes Zertifikat wird mit seinem Fingerabdruck gemerkt; ändert es sich, wird erneut gefragt.
  const certAsk = new Map(), certSession = new Set();
  app.on('certificate-error', (event, wc, url, error, cert, callback) => {
    event.preventDefault();
    let host = '';
    try { host = new URL(url).hostname.toLowerCase(); } catch (e) { callback(false); return; }
    if (!isLocalHost(host)) { callback(false); return; }
    const fp = cert && cert.fingerprint ? String(cert.fingerprint) : '';
    if (!fp) { callback(false); return; }
    if ((settings.trustedCerts || []).some((t) => t.host === host && t.fp === fp)) { callback(true); return; }
    const key = host + '|' + fp;
    if (certSession.has(key)) { callback(true); return; }
    if (!certAsk.has(key)) {
      certAsk.set(key, fancyDialog({
        title: 'Zertifikat', kicker: 'Unsichere Verbindung', heading: host,
        text: 'Dieses Gerät hat ein nicht vertrauenswürdiges Zertifikat (' + String(error).replace(/^net::/, '') + '). Aussteller: ' + (cert.issuerName || 'unbekannt') + '.',
        hint: 'Das ist bei Routern, NAS-Geräten, Proxmox oder einem Pi-hole im eigenen Netz üblich. Verbinde nur, wenn du dem Gerät vertraust.',
        buttons: [{ label: 'Verbinden und merken', style: 'primary' }, { label: 'Nur diesmal verbinden', style: 'ghost' }, { label: 'Abbrechen', style: 'link' }],
      }).then((r) => {
        if (r === 1) certSession.add(key);
        if (r === 0) { settings.trustedCerts = [...(settings.trustedCerts || []).filter((t) => t.host !== host), { host, fp }]; saveSettings(); }
        return r === 0 || r === 1;
      }).catch(() => false).finally(() => setTimeout(() => certAsk.delete(key), 3000)));
    }
    certAsk.get(key).then((ok) => callback(ok));
  });
  claudeBridge.load(); claudeBridge.start();
  let cleaned = false;
  app.on('before-quit', (e) => {
    claudeBridge.stop();
    if (cleaned) return;
    cleaned = true;
    if (!IS_PRIVATE && settings.clearCookiesOnExit) { e.preventDefault(); cleanupCookies().finally(() => app.quit()); }
  });
  app.on('will-quit', () => {
    if (IS_PRIVATE) spawn('cmd', ['/c', `ping 127.0.0.1 -n 4 >nul & rmdir /s /q "${USER_DIR}"`], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  });

  app.whenReady().then(() => {
    loadSettings();
    bookmarks = store.read('bookmarks.json', []);
    history = IS_PRIVATE ? [] : store.read('history.json', []);
    // Jeder IPC-Aufruf wird im Kontext des Fensters ausgefuehrt, aus dem er kommt
    for (const m of ['on', 'handle']) {
      const orig = ipcMain[m].bind(ipcMain);
      ipcMain[m] = (ch, fn) => orig(ch, (e, ...a) => { try { useCtx(ctxOfWC(e.sender)); } catch (err) { /* egal */ } return fn(e, ...a); });
    }
    setupSession();
    setupIpc();
    setupVaultIpc();
    blocker.init(() => settings, pushAll);
    filters.init({ dir: path.join(USER_DIR, 'filters'), enabled: () => settings.filterLists !== false, fetch: (u) => require('electron').net.fetch(u) }).catch(() => {});
    blocker.reset();
    setInterval(() => blocker.probe(), 30000);

    createWindow();
    win.maximize(); // immer maximiert starten (Taskleiste bleibt sichtbar)
    buildMenu();

    const startArg = argToUrl(ARGV);
    const session = IS_PRIVATE ? null : store.read('session.json', null);
    const saved = settings.restoreSession && (!startArg || settings.startHome) ? session : null;
    if (saved && Array.isArray(saved.tabs) && saved.tabs.length && settings.startHome) {
      // Tabs wiederherstellen (erst beim Anklicken laden) und davor eine frische Startseite zeigen.
      // Alte Startseiten-Tabs bleiben weg, sonst kaeme bei jedem Start einer dazu.
      saved.tabs.forEach((t) => { if (typeof t.url === 'string' && (t.pinned || !isStartUrl(t.url))) createTab(t.url, false, { pinned: !!t.pinned, group: GROUPS[t.group] ? t.group : null, lazy: true }); });
      createTab(startArg || null, true);
    } else if (saved && Array.isArray(saved.tabs) && saved.tabs.length) {
      saved.tabs.forEach((t, i) => { if (typeof t.url === 'string') createTab(t.url, false, { pinned: !!t.pinned, group: GROUPS[t.group] ? t.group : null, lazy: i !== saved.active }); });
      const idx = Math.min(Math.max(0, saved.active | 0), tabs.length - 1);
      if (tabs.length) activateTab(tabs[idx].id); else createTab();
    } else {
      // Mit der Startseite beginnen; angeheftete Tabs bleiben trotzdem erhalten
      for (const t of (session && Array.isArray(session.tabs) ? session.tabs : [])) {
        if (t.pinned && typeof t.url === 'string') createTab(t.url, false, { pinned: true, group: GROUPS[t.group] ? t.group : null, lazy: true });
      }
      createTab(startArg || null, true);
    }
    layout();

    setInterval(() => {
      if (!settings.sleepMinutes) return;
      const limit = settings.sleepMinutes * 60000;
      for (const c of ctxs.slice()) {
        useCtx(c);
        for (const t of tabs.slice()) if (t.id !== activeId && t.view && !t.audible && !t.loading && !isStartUrl(t.url) && Date.now() - t.lastActive > limit) sleepTab(t);
      }
    }, 60000);
    setTimeout(() => checkUpdate(false), 8000);
    setInterval(() => checkUpdate(false), 12 * 3600 * 1000);
  });

  app.on('window-all-closed', () => app.quit());
}


