// Raphtor-Add-On "Schnellnotizen": Alt+N oeffnet ein Notizfenster am rechten Rand, Alt+Umschalt+N merkt die Seite.
var W = window, D = document;
if (W.top === W && !W.__raphtorNotes) {
  W.__raphtorNotes = true;
  var host = null, sh = null, panel = null, toastEl = null, tab = 'notes', notes = [], later = [], curId = '', saveT = 0, toastT = 0;
  var CSS = ':host{all:initial}*{box-sizing:border-box}.p{position:fixed;top:0;right:0;bottom:0;width:min(400px,92vw);z-index:2147483647;display:flex;flex-direction:column;background:#17151f;color:#f1eff9;font:14px/1.4 "Segoe UI",system-ui,sans-serif;box-shadow:-8px 0 32px rgba(0,0,0,.5);border-left:1px solid rgba(255,255,255,.12);transform:translateX(105%);transition:transform .18s ease-out}.p.on{transform:none}'
    + '.top{display:flex;align-items:center;gap:6px;padding:10px 12px;border-bottom:1px solid rgba(255,255,255,.1)}.tb{flex:1;padding:7px 10px;border:0;border-radius:9px;background:rgba(255,255,255,.07);color:#cfcbe6;font:inherit;cursor:pointer}.tb.on{background:#6d4df2;color:#fff}.x{padding:6px 10px;border:0;background:transparent;color:#b9b5d3;font-size:18px;cursor:pointer}'
    + '.body{flex:1;min-height:0;display:flex;flex-direction:column}.bar{display:flex;gap:8px;padding:10px 12px}.bar button,.btn{padding:7px 12px;border:0;border-radius:9px;background:#6d4df2;color:#fff;font:inherit;cursor:pointer}.btn.g{background:rgba(255,255,255,.1)}'
    + '.list{overflow:auto;padding:0 12px 8px;max-height:34%;flex:none}.it{display:flex;gap:8px;align-items:center;padding:8px 10px;margin:4px 0;border-radius:9px;background:rgba(255,255,255,.06);cursor:pointer}.it:hover{background:rgba(255,255,255,.11)}.it.sel{outline:2px solid #6d4df2}.it .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.it .m{color:#8c88a8;font-size:12px;flex:none}.it .d{background:transparent;border:0;color:#a39fbf;cursor:pointer;font-size:16px;padding:0 4px}'
    + 'textarea{flex:1;min-height:120px;margin:4px 12px 12px;padding:10px;border:1px solid rgba(255,255,255,.14);border-radius:10px;background:#0f0e15;color:#f1eff9;font:14px/1.5 "Segoe UI",system-ui,sans-serif;resize:none;outline:0}textarea:focus{border-color:#6d4df2}'
    + '.empty{padding:16px;color:#8c88a8}.ll{overflow:auto;padding:0 12px 12px}.ll .it .t{white-space:normal}.hint{padding:6px 14px 12px;color:#8c88a8;font-size:12.5px}'
    + '.toast{position:fixed;right:18px;bottom:22px;z-index:2147483647;max-width:340px;padding:10px 14px;border-radius:12px;background:#fff;color:#1b1830;font:600 13px/1.35 "Segoe UI",system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.4);opacity:0;transform:translateY(8px);transition:opacity .2s,transform .2s;pointer-events:none}.toast.on{opacity:1;transform:none}';
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  var el = function (tag, cls, txt) { var e = D.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  var firstLine = function (t) { var l = String(t || '').split('\n').find(function (x) { return x.trim(); }); return l ? l.trim().slice(0, 60) : 'Neue Notiz'; };
  var stop = function (e) { e.stopPropagation(); };

  function ensure() {
    if (host) return; host = D.createElement('div'); host.style.cssText = 'all:initial'; sh = host.attachShadow({ mode: 'closed' });
    var st = D.createElement('style'); st.textContent = CSS; sh.appendChild(st);
    panel = el('div', 'p'); toastEl = el('div', 'toast'); sh.appendChild(panel); sh.appendChild(toastEl);
    ['keydown', 'keyup', 'keypress'].forEach(function (k) { panel.addEventListener(k, function (e) { if (e.key === 'Escape' && k === 'keydown') { close(); } stop(e); }); });
    (D.body || D.documentElement).appendChild(host);
  }
  function persist() { clearTimeout(saveT); saveT = setTimeout(function () { raphtor.storage.set('notes', notes).catch(function () { toast('Speichern hat nicht geklappt (Speicher voll?)'); }); }, 350); }
  function persistLater() { raphtor.storage.set('later', later).catch(function () { toast('Speichern hat nicht geklappt (Speicher voll?)'); }); }
  function toast(t) { ensure(); toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 2600); }
  async function loadAll() { try { var n = await raphtor.storage.get('notes'), l = await raphtor.storage.get('later'); notes = Array.isArray(n) ? n : []; later = Array.isArray(l) ? l : []; } catch (e) { notes = []; later = []; } }
  function isOpen() { return panel && panel.classList.contains('on'); }
  async function open(t) { ensure(); await loadAll(); if (t) tab = t; if (!curId || !notes.some(function (n) { return n.id === curId; })) curId = notes.length ? notes[0].id : ''; render(); panel.classList.add('on'); }
  function close() { if (panel) panel.classList.remove('on'); }

  function render() {
    panel.textContent = '';
    var top = el('div', 'top'), a = el('button', 'tb' + (tab === 'notes' ? ' on' : ''), 'Notizen (' + notes.length + ')'), b = el('button', 'tb' + (tab === 'later' ? ' on' : ''), 'Merkliste (' + later.length + ')'), x = el('button', 'x', '×');
    a.type = b.type = x.type = 'button'; x.title = 'Schließen (Esc)'; a.addEventListener('click', function () { tab = 'notes'; render(); }); b.addEventListener('click', function () { tab = 'later'; render(); }); x.addEventListener('click', close);
    top.appendChild(a); top.appendChild(b); top.appendChild(x); panel.appendChild(top);
    var body = el('div', 'body'); panel.appendChild(body);
    if (tab === 'notes') renderNotes(body); else renderLater(body);
  }
  function renderNotes(body) {
    var bar = el('div', 'bar'), add = el('button', '', '＋ Neue Notiz'); add.type = 'button';
    add.addEventListener('click', function () { var n = { id: uid(), t: '', u: Date.now() }; notes.unshift(n); curId = n.id; persist(); render(); var ta = panel.querySelector('textarea'); if (ta) ta.focus(); });
    bar.appendChild(add); body.appendChild(bar);
    if (!notes.length) { body.appendChild(el('div', 'empty', 'Noch keine Notiz. Mit „Neue Notiz“ legst du los.')); return; }
    var list = el('div', 'list');
    notes.forEach(function (n) {
      var r = el('div', 'it' + (n.id === curId ? ' sel' : '')), t = el('span', 't', firstLine(n.t)), m = el('span', 'm', new Date(n.u).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })), d = el('button', 'd', '🗑'); d.type = 'button'; d.title = 'Notiz löschen';
      r.appendChild(t); r.appendChild(m); r.appendChild(d); r.addEventListener('click', function () { curId = n.id; render(); });
      d.addEventListener('click', function (e) { e.stopPropagation(); if (n.t.trim() && !D.defaultView.confirm('Diese Notiz löschen?')) return; notes = notes.filter(function (z) { return z.id !== n.id; }); if (curId === n.id) curId = notes.length ? notes[0].id : ''; persist(); render(); });
      list.appendChild(r);
    });
    body.appendChild(list);
    var cur = notes.find(function (n) { return n.id === curId; }); if (!cur) return;
    var ta = D.createElement('textarea'); ta.value = cur.t; ta.placeholder = 'Schreib hier …'; ta.addEventListener('input', function () { cur.t = ta.value; cur.u = Date.now(); persist(); var sel = list.querySelector('.it.sel .t'); if (sel) sel.textContent = firstLine(cur.t); });
    body.appendChild(ta);
  }
  function renderLater(body) {
    var bar = el('div', 'bar'), add = el('button', '', '🔖 Diese Seite merken'); add.type = 'button'; add.addEventListener('click', function () { saveThis(true); }); bar.appendChild(add); body.appendChild(bar);
    if (!later.length) { body.appendChild(el('div', 'empty', 'Noch nichts gemerkt. Mit Alt + Umschalt + N merkst du dir die Seite, auf der du gerade bist.')); return; }
    var ll = el('div', 'll');
    later.forEach(function (l) {
      var r = el('div', 'it'), t = el('span', 't', l.title || l.url), m = el('span', 'm', hostOf(l.url)), d = el('button', 'd', '✓'); d.type = 'button'; d.title = 'Erledigt, entfernen';
      r.title = l.url; r.appendChild(t); r.appendChild(m); r.appendChild(d); r.addEventListener('click', function () { raphtor.openTab(l.url, false).catch(function () { location.href = l.url; }); });
      d.addEventListener('click', function (e) { e.stopPropagation(); later = later.filter(function (z) { return z.id !== l.id; }); persistLater(); render(); }); ll.appendChild(r);
    });
    body.appendChild(ll); body.appendChild(el('div', 'hint', 'Ein Klick öffnet die Seite in einem neuen Tab. Das Häkchen entfernt sie von der Liste.'));
  }
  function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  async function saveThis(stay) {
    if (!/^https?:/i.test(location.href)) { toast('Diese Seite lässt sich nicht merken.'); return; }
    await loadAll(); var u = location.href.split('#')[0];
    if (later.some(function (l) { return l.url === u; })) { toast('Diese Seite ist schon in deiner Merkliste.'); if (stay && isOpen()) render(); return; }
    later.unshift({ id: uid(), title: (D.title || hostOf(u)).slice(0, 120), url: u, ts: Date.now() }); later = later.slice(0, 200); persistLater(); toast('Gemerkt: ' + (D.title || hostOf(u)).slice(0, 50)); if (isOpen()) { tab = 'later'; render(); }
  }

  D.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen()) close(); }, true);
  D.addEventListener('keydown', function (e) {
    if (!e.altKey || e.ctrlKey || e.metaKey || (e.key !== 'n' && e.key !== 'N')) return;
    e.preventDefault(); e.stopPropagation();
    if (e.shiftKey) saveThis(false); else if (isOpen()) close(); else open('notes');
  }, true);
}
