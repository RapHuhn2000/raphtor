'use strict';
const $ = (id) => document.getElementById(id);
const tabsEl = $('tabs');
const addr = $('addr');
let state = { tabs: [], active: null };

function dot() { const d = document.createElement('span'); d.className = 'dot'; return d; }

function render(s) {
  state = s;
  document.documentElement.style.setProperty('--accent', s.accent || '#7c5cff');
  document.body.classList.toggle('private', !!s.isPrivate);
  document.body.classList.toggle('bar-on', !!s.showBar);
  document.body.classList.toggle('find-on', !!s.findOpen);

  tabsEl.textContent = '';
  for (const t of s.tabs) {
    const el = document.createElement('div');
    el.className = 'tab' + (t.id === s.active ? ' active' : '') + (t.loading ? ' loading' : '') + (t.pinned ? ' pinned' : '')
      + (t.sleeping ? ' sleeping' : '') + (t.group ? ' g-' + t.group : '');
    el.title = t.title;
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
      else if (e.button === 0) { window.api.switchTab(t.id); }
    });
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); window.api.tabMenu(t.id); });
    tabsEl.append(el);
  }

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
$('shield').addEventListener('click', () => window.api.shieldMenu());
$('vol').addEventListener('click', () => { const r = $('vol').getBoundingClientRect(); window.api.volMenu({ x: r.x, y: r.y, width: r.width, height: r.height }); });
$('menu').addEventListener('click', () => window.api.appMenu());
$('star').addEventListener('click', () => window.api.bmToggle());
$('dl').addEventListener('click', () => window.api.openDownloads());
$('reload').addEventListener('click', () => {
  const a = state.tabs.find((t) => t.id === state.active);
  if (a && a.loading) window.api.stop(); else window.api.reload();
});
addr.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { window.api.navigate(addr.value); addr.blur(); }
  else if (e.key === 'Escape') { addr.blur(); render(state); }
});
addr.addEventListener('focus', () => addr.select());

const fq = $('findq');
fq.addEventListener('input', () => window.api.find(fq.value, true, false));
fq.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') window.api.find(fq.value, !e.shiftKey, true);
  else if (e.key === 'Escape') window.api.findClose();
});
$('findnext').addEventListener('click', () => window.api.find(fq.value, true, true));
$('findprev').addEventListener('click', () => window.api.find(fq.value, false, true));
$('findclose').addEventListener('click', () => window.api.findClose());

window.api.onFocusAddress(() => { addr.focus(); addr.select(); });
window.api.onFocusFind(() => { setTimeout(() => { fq.focus(); fq.select(); }, 30); });
window.api.onState(render);
window.api.ready();
