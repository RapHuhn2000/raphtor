'use strict';
const $ = (id) => document.getElementById(id);
const tabsEl = $('tabs');
const addr = $('addr');
let state = { tabs: [], active: null };

function dot() { const d = document.createElement('span'); d.className = 'dot'; return d; }

// Tabs per Maus verschieben (Reihenfolge in der Leiste)
let dragging = false, pendingState = null;
// Falls das Loslassen waehrend des Fensterziehens nicht ankommt: Bewegung ohne gedrueckte Taste meldet das Ende
let pokeAt = 0;
window.addEventListener('mousemove', (ev) => { if (ev.buttons === 0 && Date.now() - pokeAt > 80) { pokeAt = Date.now(); window.api.tearPoke(); } }, true);
// Zielposition des gezogenen Tabs anhand der Mitte (die Lücken-Verschiebung der anderen wird herausgerechnet)
function target(list, el, from) {
  const r0 = el.getBoundingClientRect(); const cx = r0.left + r0.width / 2;
  let to = 0;
  list.forEach((o, i) => {
    if (o === el) return;
    const r = o.getBoundingClientRect();
    const sh = o.style.transform ? parseFloat(o.style.transform.replace('translateX(', '')) : 0;
    if (cx > r.left - sh + r.width / 2) to = i + (i < from ? 1 : 0);
  });
  return Math.max(0, Math.min(list.length - 1, to));
}
function startDrag(e, el0, id) {
  const x0 = e.clientX, y0 = e.clientY; let moved = false; let tearing = false; let el = el0;
  let slots = [], from = 0, to = 0;
  const els = () => Array.from(tabsEl.children);
  const fresh = () => { const f = els().find((n) => n.dataset.id === String(id)); if (f) el = f; };
  document.body.classList.add('tabdrag'); // Fenster-Ziehzone aus, damit alle Mausbewegungen ankommen
  const begin = () => {
    fresh(); const list = els();
    slots = list.map((o) => { const r = o.getBoundingClientRect(); return { l: r.left, w: r.width }; });
    from = to = list.indexOf(el);
    moved = true; dragging = true; tabsEl.classList.add('dragging');
    el.style.zIndex = 5; el.style.opacity = '.92'; el.style.pointerEvents = 'none';
  };
  const gap = (list) => {
    const shift = slots[from].w + 2;
    list.forEach((o, i) => {
      if (i === from) return;
      o.style.transform = (from < to && i > from && i <= to) ? 'translateX(' + (-shift) + 'px)'
        : (from > to && i >= to && i < from) ? 'translateX(' + shift + 'px)' : '';
    });
  };
  const move = (ev) => {
    if (tearing) return;
    if (!moved) { if (Math.abs(ev.clientX - x0) < 5 && Math.abs(ev.clientY - y0) < 5) return; begin(); }
    const many = state.tabs.length > 1;
    const out = many && (ev.clientY < -10 || ev.clientY > 64);
    if (out || !many) {
      // Tab loest sich: Hauptprozess erzeugt/bewegt das Fenster passend zum Mauszeiger
      tearing = true; el.style.visibility = 'hidden'; window.api.tearStart(id); return;
    }
    const dx = ev.clientX - x0;
    el.style.transform = 'translateX(' + dx + 'px)'; // folgt der Maus sofort
    const c = slots[from].l + slots[from].w / 2 + dx;
    let best = 0, bd = 1e9;
    slots.forEach((s, i) => { const d = Math.abs(c - (s.l + s.w / 2)); if (d < bd) { bd = d; best = i; } });
    if (best !== to) { to = best; gap(els()); }
  };
  const up = () => {
    window.removeEventListener('mousemove', move, true); window.removeEventListener('mouseup', up, true);
    document.body.classList.remove('tabdrag');
    fresh();
    if (!moved) return;
    const list = els();
    dragging = false;
    tabsEl.classList.remove('dragging');
    list.forEach((o) => { o.style.transform = ''; });
    el.style.zIndex = ''; el.style.opacity = ''; el.style.pointerEvents = ''; el.style.visibility = '';
    if (tearing) window.api.tearEnd();
    else if (to !== from) window.api.moveTab(id, to);
    if (pendingState) { const p = pendingState; pendingState = null; render(p); }
  };
  window.addEventListener('mousemove', move, true); window.addEventListener('mouseup', up, true);
}

// Vorschau: ein anderes Fenster wird ueber diese Tab-Leiste gezogen -> Platz fuer den Tab machen
let ghost = null, ghostIdx = -1, ghostSlots = null;
function ghostPlace() { if (ghost) tabsEl.insertBefore(ghost, tabsEl.children[ghostIdx] || null); }
window.api.onTearHover((m) => {
  if (!m) { if (ghost) { ghost.remove(); ghost = null; ghostIdx = -1; } ghostSlots = null; return; }
  // Positionen der Tabs einmal messen, bevor die Luecke eingefuegt wird (sonst springt die Berechnung)
  if (!ghostSlots) ghostSlots = Array.from(tabsEl.children).filter((n) => n !== ghost).map((n) => { const r = n.getBoundingClientRect(); return r.left + r.width / 2; });
  let idx = 0;
  ghostSlots.forEach((cx, i) => { if (m.x > cx) idx = i + 1; });
  if (!ghost) {
    ghost = document.createElement('div'); ghost.className = 'tab ghost active';
    const ico = document.createElement('span'); ico.className = m.start ? 'house' : 'dot'; ghost.append(ico);
    const t = document.createElement('span'); t.className = 'title'; t.textContent = m.title || 'Neuer Tab'; ghost.append(t);
    ghost.style.width = '0px'; ghostIdx = idx; ghostPlace();
    requestAnimationFrame(() => { if (ghost) ghost.style.width = ''; });
    window.api.tearSlot(idx);
  } else if (idx !== ghostIdx) { ghostIdx = idx; ghostPlace(); window.api.tearSlot(idx); }
});

// ---- Download-Fenster am Pfeil (Hover) und Flug-Animation
let dlList = [], dlOpen = false, dlOver = false, dlTimer = 0, dlHold = 0, dlPinned = false;
function dlMb(b) { return (b / 1048576).toFixed(1) + ' MB'; }
function dlRender() {
  const p = $('dlpanel'); p.textContent = '';
  if (!dlList.length) { const e = document.createElement('div'); e.className = 'empty'; e.textContent = 'Noch keine Downloads.'; p.append(e); }
  dlList.forEach((n) => {
    const run = n.state === 'progressing', done = n.state === 'completed';
    const row = document.createElement('div'); row.className = 'row';
    const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = n.name; nm.title = n.name; row.append(nm);
    if (run) { const b = document.createElement('div'); b.className = 'bar'; const i = document.createElement('i'); if (n.total) i.style.width = Math.min(100, Math.round(n.received / n.total * 100)) + '%'; else i.className = 'ind'; b.append(i); row.append(b); }
    const sub = document.createElement('div'); sub.className = 'sub';
    const t = document.createElement('span');
    t.textContent = run ? dlMb(n.received) + (n.total ? ' von ' + dlMb(n.total) + ' (' + Math.round(n.received / n.total * 100) + ' %)' : '')
      : done ? 'Fertig – ' + dlMb(n.total || n.received) + (n.danger ? ' – ⚠ verdächtig' : '') : n.state === 'cancelled' ? 'Abgebrochen' : n.state === 'removed' ? 'Gelöscht' : 'Fehlgeschlagen';
    const sp = document.createElement('span'); sp.className = 'sp'; sub.append(t, sp);
    const btn = (label, act) => { const x = document.createElement('button'); x.textContent = label; x.addEventListener('click', () => window.api.dlAct(n.id, act)); sub.append(x); };
    if (run) btn('Abbrechen', 'cancel');
    if (done && !n.danger) btn('Öffnen', 'open');
    if (done) btn('Im Ordner', 'show');
    row.append(sub); p.append(row);
  });
  const all = document.createElement('div'); all.className = 'all'; all.textContent = 'Downloads öffnen'; all.addEventListener('click', () => { dlPinned = false; dlHide(); window.api.openDownloads(); }); p.append(all);
  const b = $('dl').getBoundingClientRect();
  p.style.top = Math.ceil($('toolbar').getBoundingClientRect().bottom + 4) + 'px';
  p.style.left = Math.max(8, Math.min(innerWidth - 368, Math.round(b.right - 360 + 24))) + 'px';
  window.api.omniSize(Math.ceil(p.getBoundingClientRect().bottom + 8));
}
function chromeBottom() {
  let bottom = 0;
  ['tabstrip', 'toolbar', 'bmbar', 'findbar', 'darkbar'].forEach((id) => { const e = $(id); if (e && getComputedStyle(e).display !== 'none') bottom = Math.max(bottom, e.getBoundingClientRect().bottom); });
  return Math.ceil(bottom);
}
function dlShow() {
  clearTimeout(dlTimer);
  if (!dlOpen) { dlOpen = true; document.body.classList.add('dlp-on'); $('chromebg').style.height = chromeBottom() + 'px'; window.api.uiTransparent(true); } // Seite bleibt ausserhalb des Fensters sichtbar
  dlRender();
}
function dlHide() { clearTimeout(dlTimer); if (!dlOpen) return; dlOpen = false; document.body.classList.remove('dlp-on'); window.api.omniSize(0); window.api.uiTransparent(false); }
function dlLater() { clearTimeout(dlTimer); dlTimer = setTimeout(() => { if (!dlOver && !dlHold && !dlPinned) dlHide(); }, 400); }
window.api.onDlFly(() => {
  const chip = $('dlchip'), b = $('dl').getBoundingClientRect();
  const sx = Math.round(innerWidth / 2 - 15), sy = 250;
  window.api.uiTransparent(true);
  $('chromebg').style.height = Math.ceil($('toolbar').getBoundingClientRect().bottom) + 'px';
  document.body.classList.add('fly-on'); window.api.omniSize(300);
  chip.style.display = 'block'; chip.style.transition = 'none'; chip.style.opacity = '1'; chip.style.transform = 'translate(' + sx + 'px,' + sy + 'px) scale(1)';
  void chip.offsetWidth;
  chip.style.transition = 'transform .7s cubic-bezier(.45,.05,.85,.35), opacity .7s ease-in';
  chip.style.transform = 'translate(' + Math.round(b.left + b.width / 2 - 15) + 'px,' + Math.round(b.top + b.height / 2 - 15) + 'px) scale(.45)';
  chip.style.opacity = '.35';
  setTimeout(() => {
    chip.style.display = 'none'; document.body.classList.remove('fly-on'); if (!dlOpen) window.api.uiTransparent(false);
    const d = $('dl'); d.classList.remove('bump'); void d.offsetWidth; d.classList.add('bump');
    // Fenster kurz oeffnen, damit man den Fortschritt sieht (schliesst sich von selbst, solange die Maus nicht darauf ist)
    dlHold++; dlShow(); setTimeout(() => { dlHold--; dlLater(); }, 3500);
  }, 720);
});

let knownTabs = null;
// Tab schliessen: kurz schrumpfen lassen, dann wirklich schliessen (ohne Animation sofort)
function closeAnimated(el, id) {
  const on = document.documentElement.dataset.anim !== 'off' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!on) { window.api.closeTab(id); return; }
  el.classList.add('leaving');
  setTimeout(() => window.api.closeTab(id), 130);
}

var customVars = false;
function render(s) {
  if (dragging) { pendingState = s; return; }
  state = s;
  document.documentElement.style.setProperty('--accent', s.accent || '#7c5cff');
  document.documentElement.dataset.design = s.design || 'violet';
  if (s.design === 'custom' && s.customDesign && s.customDesign.vars) { for (var dk in s.customDesign.vars) document.documentElement.style.setProperty(dk, s.customDesign.vars[dk]); customVars = true; }
  else if (customVars) { ['--c-deep', '--c-tab', '--c-tabhover', '--c-panel', '--c-hover', '--c-input', '--c-menu', '--c-line', '--c-hover2', '--c-hover3', '--c-sel'].forEach(function (k) { document.documentElement.style.removeProperty(k); }); customVars = false; }
  document.documentElement.dataset.anim = s.animations === false ? 'off' : 'on';
  document.body.classList.toggle('private', !!s.isPrivate);
  document.body.classList.toggle('bar-on', !!s.showBar);
  document.body.classList.toggle('find-on', !!s.findOpen);
  document.body.classList.toggle('dark-on', !!s.darkOffer);
  dlList = s.dlList || []; if (dlOpen) dlRender();
  if (s.darkOffer) $('darktext').textContent = 'Diese Seite hat einen eigenen Dunkelmodus („' + s.darkOffer + '“). Einschalten?';

  tabsEl.textContent = '';
  for (const t of s.tabs) {
    const el = document.createElement('div');
    el.className = 'tab' + (t.id === s.active ? ' active' : '') + (t.loading ? ' loading' : '') + (t.pinned ? ' pinned' : '')
      + (t.sleeping ? ' sleeping' : '') + (t.group ? ' g-' + t.group : '') + (knownTabs && !knownTabs.has(t.id) ? ' enter' : '');
    el.title = t.title; el.dataset.id = String(t.id);
    let ico;
    if (t.isStart) { ico = document.createElement('span'); ico.className = 'house'; }
    else if (t.favicon) { ico = document.createElement('img'); ico.src = t.favicon; ico.onerror = () => { ico.replaceWith(dot()); }; }
    else { ico = dot(); }
    el.append(ico);
    if (!t.pinned) {
      const title = document.createElement('span'); title.className = 'title'; title.textContent = t.title || t.url || 'Neuer Tab';
      el.append(title);
    }
    if (t.audible || t.muted) {
      const sp = document.createElement('span'); sp.className = 'speaker'; sp.textContent = t.muted ? '🔇' : '🔊'; sp.title = t.muted ? 'Ton einschalten' : 'Stummschalten';
      sp.addEventListener('mousedown', (e) => { e.stopPropagation(); e.preventDefault(); window.api.toggleMute(t.id); });
      el.append(sp);
    }
    if (!t.pinned) {
      const close = document.createElement('span'); close.className = 'close'; close.textContent = '×';
      close.addEventListener('mousedown', (e) => { e.stopPropagation(); e.preventDefault(); if (e.button === 0) closeAnimated(el, t.id); });
      el.append(close);
    }
    el.addEventListener('mousedown', (e) => {
      if (e.button === 1) { e.preventDefault(); closeAnimated(el, t.id); }
      else if (e.button === 0) { window.api.switchTab(t.id); startDrag(e, el, t.id); }
    });
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); window.api.tabMenu(t.id); });
    tabsEl.append(el);
  }
  knownTabs = new Set(s.tabs.map((t) => t.id)); // der erste Aufbau zeigt keine Einblend-Animation, nur spaeter neu hinzugekommene Tabs
  ghostPlace();

  const a = s.tabs.find((t) => t.id === s.active);
  if (a) {
    if (document.activeElement !== addr || !document.hasFocus()) { addr.value = a.display; }
    $('pdfedit').classList.toggle('show', !!a.pdf);
    const web = /^https?:/.test(a.url);
    $('lock').textContent = a.isStart || !a.display ? '' : (a.url.startsWith('https://') ? '🔒' : (web ? '⚠' : ''));
    $('back').disabled = !a.canBack;
    $('forward').disabled = !a.canForward;
    $('reload').textContent = a.loading ? '✕' : '⟳';
    $('reload').title = a.loading ? 'Laden abbrechen' : 'Neu laden (Strg+R)';
    $('star').style.visibility = web ? 'visible' : 'hidden';
  }
  $('star').textContent = s.bookmarked ? '★' : '☆';
  $('star').classList.toggle('on', !!s.bookmarked);
  $('dl').classList.toggle('active', !!s.dlActive);
  const boost = (a && a.boost) || 1;
  $('vol').textContent = boost > 1 ? Math.round(boost * 100) + '%' : '🔊';
  $('vol').classList.toggle('on', boost > 1);
  $('count').textContent = String(s.pageBlocked || 0);
  const sh = $('shield');
  sh.classList.toggle('off', !s.blockEnabled);
  sh.classList.toggle('warn', s.blockEnabled && !s.piholeOnline);
  sh.title = !s.blockEnabled ? 'Werbeblocker aus'
    : (s.piholeOnline ? s.providerLabel + ' aktiv – ' + (s.pageBlocked || 0) + ' auf dieser Seite blockiert (' + (s.blockedTotal || 0) + ' insgesamt)'
      : s.providerLabel + ' nicht erreichbar – es wird nichts blockiert');

  const bar = $('bmbar'); bar.textContent = '';
  (s.bookmarks || []).forEach((b) => {
    const el = document.createElement('div'); el.className = 'bm'; el.textContent = b.title || b.url; el.title = b.url;
    el.addEventListener('click', (e) => (e.ctrlKey ? window.api.bmTab(b.id) : window.api.bmOpen(b.id)));
    el.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); }); // kein Autoscroll
    el.addEventListener('auxclick', (e) => { if (e.button === 1) { e.preventDefault(); window.api.bmTab(b.id); } });
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); window.api.bmMenu(b.id); });
    bar.append(el);
  });
  if (s.showBar && !(s.bookmarks || []).length) { const h = document.createElement('div'); h.className = 'bmhint'; h.textContent = 'Lesezeichen erscheinen hier – Stern in der Adressleiste klicken.'; bar.append(h); }

  const f = s.find;
  $('findcount').textContent = f ? (f.matches ? f.active + ' / ' + f.matches : 'Nicht gefunden') : '';
}

$('newtab').addEventListener('click', () => window.api.newTab());
$('back').addEventListener('click', () => window.api.back());
$('forward').addEventListener('click', () => window.api.forward());
$('home').addEventListener('click', () => window.api.home());
// Mittlere Maustaste auf das Haus: Startseite in neuem Tab
$('home').addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
$('home').addEventListener('auxclick', (e) => { if (e.button === 1) { e.preventDefault(); window.api.newTab(); } });
$('shield').addEventListener('click', () => window.api.shieldMenu());
$('vol').addEventListener('click', () => { const r = $('vol').getBoundingClientRect(); window.api.volMenu({ x: r.x, y: r.y, width: r.width, height: r.height }); });
$('menu').addEventListener('click', () => window.api.appMenu());

// ---- Hauptmenue (Modell kommt aus main.js; Untermenues klappen auf, Berechtigungen/Quellen schliessen das Menue nicht)
const appmenu = $('appmenu');
let menuModel = [];
const menuOpenSubs = new Set();
function menuRows(items, into) {
  items.forEach((it) => {
    if (it.t === 'sep') { const d = document.createElement('div'); d.className = 'sp'; into.append(d); return; }
    const row = document.createElement('div'); row.className = 'mi' + (it.enabled ? '' : ' dis');
    const mk = document.createElement('span'); mk.className = 'mk';
    mk.textContent = it.t === 'checkbox' ? (it.checked ? '✓' : '') : it.t === 'radio' ? (it.checked ? '●' : '○') : '';
    const lb = document.createElement('span'); lb.className = 'lb'; lb.textContent = it.label;
    row.append(mk, lb);
    if (it.accel) { const a = document.createElement('span'); a.className = 'ac'; a.textContent = it.accel; row.append(a); }
    if (it.t === 'sub') {
      const open = menuOpenSubs.has(it.id);
      const ar = document.createElement('span'); ar.className = 'ar'; ar.textContent = open ? '▾' : '▸'; row.append(ar);
      row.addEventListener('click', () => { if (!it.enabled) return; if (open) menuOpenSubs.delete(it.id); else menuOpenSubs.add(it.id); menuPaint(); });
      into.append(row);
      if (open) { const box = document.createElement('div'); box.className = 'sub'; menuRows(it.items, box); into.append(box); }
    } else {
      row.addEventListener('click', () => { if (it.enabled) window.api.menuClick(it.id); });
      into.append(row);
    }
  });
}
function menuPaint() { const top = appmenu.scrollTop; appmenu.textContent = ''; menuRows(menuModel, appmenu); appmenu.scrollTop = top; }
window.api.onMenuShow((m) => {
  let bottom = 0;
  ['tabstrip', 'toolbar', 'bmbar', 'findbar', 'darkbar'].forEach((id) => { const e = $(id); if (e && getComputedStyle(e).display !== 'none') bottom = Math.max(bottom, e.getBoundingClientRect().bottom); });
  $('chromebg').style.height = Math.ceil(bottom) + 'px';
  menuModel = m; menuOpenSubs.clear(); appmenu.scrollTop = 0; menuPaint(); document.body.classList.add('menu-on'); });
window.api.onMenuUpdate((m) => { menuModel = m; menuPaint(); });
window.api.onMenuHide(() => document.body.classList.remove('menu-on'));
$('menuback').addEventListener('mousedown', (e) => { e.preventDefault(); window.api.menuClose(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('menu-on')) window.api.menuClose(); });
$('star').addEventListener('click', () => window.api.bmToggle());
// Klick auf den Pfeil: die letzten 5 Downloads bleiben offen; erst "Downloads oeffnen" oeffnet den Tab
$('dl').addEventListener('click', () => { if (dlOpen && dlPinned) { dlPinned = false; dlHide(); } else { dlPinned = true; dlShow(); } });
document.addEventListener('mousedown', (e) => { if (dlOpen && dlPinned && !e.target.closest('#dlpanel') && !e.target.closest('#dl')) { dlPinned = false; dlHide(); } }, true);
window.addEventListener('blur', () => { if (dlOpen && dlPinned) { dlPinned = false; dlHide(); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && dlOpen) { dlPinned = false; dlHide(); } });
$('dl').addEventListener('mouseenter', () => { dlOver = true; dlShow(); });
$('dl').addEventListener('mouseleave', () => { dlOver = false; dlLater(); });
$('dlpanel').addEventListener('mouseenter', () => { dlOver = true; });
$('dlpanel').addEventListener('mouseleave', () => { dlOver = false; dlLater(); });
$('reload').addEventListener('click', () => {
  const a = state.tabs.find((t) => t.id === state.active);
  if (a && a.loading) window.api.stop(); else window.api.reload();
});
// ---- Vorschlaege unter der Adressleiste
const omni = $('omni');
let omniItems = [], omniSel = -1, omniSeq = 0, omniTimer = null, typed = '';
function omniClose() {
  omniItems = []; omniSel = -1; omni.style.display = 'none'; omni.textContent = ''; window.api.omniSize(0);
}
function omniGo(it) { omniClose(); addr.blur(); window.api.navigate(it.url || it.label); }
function omniPaint() {
  omni.textContent = '';
  if (!omniItems.length) { omniClose(); return; }
  const r = $('addrwrap').getBoundingClientRect();
  omni.style.left = r.left + 'px'; omni.style.top = (r.bottom + 4) + 'px'; omni.style.width = r.width + 'px';
  omniItems.forEach((it, i) => {
    const row = document.createElement('div'); row.className = 'it' + (i === omniSel ? ' sel' : '');
    const ic = document.createElement('span'); ic.className = 'ic'; ic.textContent = it.kind === 'bookmark' ? '★' : it.kind === 'history' ? '🕘' : '🔍';
    const tx = document.createElement('span'); tx.className = 'tx'; tx.textContent = it.label;
    row.append(ic, tx);
    if (it.sub && it.sub !== it.label) { const sb = document.createElement('span'); sb.className = 'sb'; sb.textContent = it.sub.replace(/^https?:\/\/(www\.)?/, ''); row.append(sb); }
    row.addEventListener('mousedown', (e) => { e.preventDefault(); omniGo(it); });
    omni.append(row);
  });
  omni.style.display = 'block';
  window.api.omniSize(Math.ceil(r.bottom + 4 + omni.offsetHeight + 8));
}
async function omniUpdate() {
  const my = ++omniSeq;
  const list = await window.api.omniQuery(addr.value);
  if (my !== omniSeq || document.activeElement !== addr) return;
  omniItems = list; omniSel = -1; typed = addr.value; omniPaint();
}
addr.addEventListener('input', () => { clearTimeout(omniTimer); omniTimer = setTimeout(omniUpdate, 90); });
addr.addEventListener('blur', () => { omniSeq++; omniClose(); });
addr.addEventListener('keydown', (e) => {
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && omniItems.length) {
    e.preventDefault();
    omniSel = e.key === 'ArrowDown' ? (omniSel + 1) % omniItems.length : (omniSel <= 0 ? omniItems.length - 1 : omniSel - 1);
    addr.value = omniItems[omniSel].url || omniItems[omniSel].label; omniPaint();
  } else if (e.key === 'Enter') { omniSeq++; omniClose(); window.api.navigate(addr.value); addr.blur(); }
  else if (e.key === 'Escape') { if (omniItems.length) { addr.value = typed; omniClose(); } else { addr.blur(); render(state); } }
});
addr.addEventListener('focus', () => { addr.select(); clearTimeout(omniTimer); omniTimer = setTimeout(omniUpdate, 30); });

const fq = $('findq');
fq.addEventListener('input', () => window.api.find(fq.value, true, false));
fq.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') window.api.find(fq.value, !e.shiftKey, true);
  else if (e.key === 'Escape') window.api.findClose();
});
$('findnext').addEventListener('click', () => window.api.find(fq.value, true, true));
$('findprev').addEventListener('click', () => window.api.find(fq.value, false, true));
$('findclose').addEventListener('click', () => window.api.findClose());
$('darkyes').addEventListener('click', () => window.api.darkOffer('yes'));
$('darkno').addEventListener('click', () => window.api.darkOffer('no'));
$('darknever').addEventListener('click', () => window.api.darkOffer('never'));

$('pdfedit').addEventListener('click', () => window.api.pdfEdit());
window.api.onFocusAddress(() => { addr.focus(); addr.select(); });
// Adressleiste sicher verlassen, wenn die Seite den Fokus bekommt (sonst bleiben Vorschlagsliste und alter Text haengen)
function addrDone() { omniSeq++; clearTimeout(omniTimer); omniClose(); if (document.activeElement === addr) addr.blur(); if (state) render(state); }
window.api.onAddrDone(addrDone);
window.addEventListener('blur', () => { if (document.activeElement === addr || omniItems.length) addrDone(); });
setInterval(() => { if ((omniItems.length || document.activeElement === addr) && !document.hasFocus()) addrDone(); }, 400);
window.api.onFocusFind(() => { setTimeout(() => { fq.focus(); fq.select(); }, 30); });
window.api.onState(render);
window.api.ready();
