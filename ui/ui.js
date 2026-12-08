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

function render(s) {
  if (dragging) { pendingState = s; return; }
  state = s;
  document.documentElement.style.setProperty('--accent', s.accent || '#7c5cff');
  document.body.classList.toggle('private', !!s.isPrivate);
  document.body.classList.toggle('bar-on', !!s.showBar);
  document.body.classList.toggle('find-on', !!s.findOpen);
  document.body.classList.toggle('dark-on', !!s.darkOffer);
  if (s.darkOffer) $('darktext').textContent = 'Diese Seite hat einen eigenen Dunkelmodus („' + s.darkOffer + '“). Einschalten?';

  tabsEl.textContent = '';
  for (const t of s.tabs) {
    const el = document.createElement('div');
    el.className = 'tab' + (t.id === s.active ? ' active' : '') + (t.loading ? ' loading' : '') + (t.pinned ? ' pinned' : '')
      + (t.sleeping ? ' sleeping' : '') + (t.group ? ' g-' + t.group : '');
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
      close.addEventListener('mousedown', (e) => { e.stopPropagation(); e.preventDefault(); if (e.button === 0) window.api.closeTab(t.id); });
      el.append(close);
    }
    el.addEventListener('mousedown', (e) => {
      if (e.button === 1) { e.preventDefault(); window.api.closeTab(t.id); }
      else if (e.button === 0) { window.api.switchTab(t.id); startDrag(e, el, t.id); }
    });
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); window.api.tabMenu(t.id); });
    tabsEl.append(el);
  }
  ghostPlace();

  const a = s.tabs.find((t) => t.id === s.active);
  if (a) {
    if (document.activeElement !== addr) { addr.value = a.display; }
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
  $('count').textContent = String(s.blockedTotal || 0);
  const sh = $('shield');
  sh.classList.toggle('off', !s.blockEnabled);
  sh.classList.toggle('warn', s.blockEnabled && !s.piholeOnline);
  sh.title = !s.blockEnabled ? 'Werbeblocker aus'
    : (s.piholeOnline ? s.providerLabel + ' aktiv – ' + (s.blockedTotal || 0) + ' blockiert'
      : s.providerLabel + ' nicht erreichbar – es wird nichts blockiert');

  const bar = $('bmbar'); bar.textContent = '';
  (s.bookmarks || []).forEach((b) => {
    const el = document.createElement('div'); el.className = 'bm'; el.textContent = b.title || b.url; el.title = b.url;
    el.addEventListener('click', () => window.api.bmOpen(b.id));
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
$('dl').addEventListener('click', () => window.api.openDownloads());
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

window.api.onFocusAddress(() => { addr.focus(); addr.select(); });
window.api.onFocusFind(() => { setTimeout(() => { fq.focus(); fq.select(); }, 30); });
window.api.onState(render);
window.api.ready();
